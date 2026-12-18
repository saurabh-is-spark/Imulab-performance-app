import { networkAttempts } from "../../sessions/http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { httpFixture } from "../../sessions/application-http-fixture.mjs";
import { readLabIntegrations } from "../../../../src/lab/config.mjs";
import { readLabOrderConfig } from "../../../../src/lab/orderTransport.mjs";
import { createOwnOrderPolicies, createLabOrderDispatchPolicy } from "../../../../src/auth/orderPolicy.mjs";

// Independent QA probes for LAB-06. They assert OBSERVED behaviour, including defects, so a fix flips the
// matching assertion; each defect probe names its finding in docs/release/LAB06_ORDERS_QA_REVIEW_20261102.md.

const SECRET = "synthetic-callback-secret-0123456789-abcdefghijklmnop";
const API_KEY = "synthetic-order-key-0123456789abcdef";
const ENV = { ALDERLEY_ORDERS_URL: "https://orders.synthetic.invalid/dev/orders/imulab", ALDERLEY_API_KEY: API_KEY, ALDERLEY_SAMPLE_PREFIX: "IMUSYN" };

function vendor({ delayMs = 0 } = {}) {
  const calls = [];
  const queue = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ headers: { ...init.headers }, body });
    const next = queue.shift() ?? { status: 201, body: { status: 201, message: "Order created succesfully", sampleID: body.sampleID } };
    if (delayMs) await new Promise(resolve => setTimeout(resolve, delayMs));
    if (next.throw) throw new Error("synthetic network failure");
    return new Response(next.body === undefined ? "" : JSON.stringify(next.body), { status: next.status });
  };
  return { calls, queue, fetchImpl };
}

test("LAB-06 QA: policy objects in isolation", () => {
  // Since the multi-laboratory change the policy is told which laboratories are configured; it admits only their prefixes.
  const own = createOwnOrderPolicies({ profileCollection: "athleteProfiles", labIds: ["alderley"] });
  const dispatch = createLabOrderDispatchPolicy({ labId: "alderley" });
  const athlete = { role: "client", subjectId: "principal-a", capabilities: ["blood.order"] };
  const placeCtx = { operation: "lab.order.place", principalId: "principal-a", records: [] };
  const ev = (action, resource) => ({ action, resource });
  // The athlete cannot update orders or write payloads, cannot read another athlete's profile or search their orders.
  assert.equal(own["lab.order.place"]({ actor: athlete, event: ev("update", { collection: "orders", id: "order:alderley:X" }), context: placeCtx }), false);
  assert.equal(own["lab.order.place"]({ actor: athlete, event: ev("insert", { collection: "rawPayloads", id: "raw:alderley:order:X:1" }), context: placeCtx }), false);
  assert.equal(own["lab.order.place"]({ actor: athlete, event: ev("read", { collection: "athleteProfiles", id: "principal-b" }), context: placeCtx }), false);
  assert.equal(own["lab.order.place"]({ actor: athlete, event: ev("find", { collection: "orders", criteria: { client_id: "principal-b" } }), context: placeCtx }), false);
  assert.equal(own["lab.order.place"]({ actor: athlete, event: ev("find", { collection: "orders", criteria: { client_id: "principal-a", lab_id: "alderley" } }), context: placeCtx }), false);
  assert.equal(own["lab.order.list"]({ actor: athlete, event: ev("read", { collection: "orders", id: "order:alderley:X" }), context: { ...placeCtx, operation: "lab.order.list" } }), false);
  // Fixed after review: the place policy admits inserts only under this laboratory's own order prefix; content is still the application's duty.
  assert.equal(own["lab.order.place"]({ actor: athlete, event: ev("insert", { collection: "orders", id: "order:otherlab:X" }), context: placeCtx }), false);
  assert.equal(own["lab.order.place"]({ actor: athlete, event: ev("insert", { collection: "orders", id: "order:alderley:X" }), context: placeCtx }), true);
  // A service actor never satisfies the athlete policy.
  const service = { kind: "service", serviceId: "lab-orders", capability: "lab.order", integrationId: "alderley", labId: "alderley" };
  assert.equal(own["lab.order.place"]({ actor: service, event: ev("begin"), context: placeCtx }), false);
  const sctx = { operation: "lab.order.dispatch", principalId: "integration:alderley", records: [] };
  assert.equal(dispatch["lab.order.dispatch"]({ actor: service, event: ev("update", { collection: "orders", id: "order:alderley:X" }), context: sctx }), true);
  for (const [action, resource] of [["update", { collection: "orders", id: "order:otherlab:X" }], ["read", { collection: "users", id: "principal-a" }],
    ["read", { collection: "athleteProfiles", id: "principal-a" }], ["insert", { collection: "samples", id: "sample:alderley:X" }],
    ["insert", { collection: "rawPayloads", id: "raw:alderley:X" }], ["insert", { collection: "orders", id: "order:alderley:X" }],
    ["find", { collection: "orders", criteria: { lab_id: "alderley" } }]]) {
    assert.equal(dispatch["lab.order.dispatch"]({ actor: service, event: ev(action, resource), context: sctx }), false, `${action} ${resource.collection}`);
  }
  assert.equal(dispatch["lab.order.dispatch"]({ actor: { ...service, capability: "lab.ingest" }, event: ev("begin"), context: sctx }), false);
  assert.equal(dispatch["lab.order.dispatch"]({ actor: athlete, event: ev("begin"), context: sctx }), false);
});

test("LAB-06 QA probes over HTTP", { timeout: 300000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const integrations = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET });
  const config = readLabOrderConfig(ENV);
  const open = lab => fixture.open({ profile: { collection: "athleteProfiles" }, blood: true, lab: { integrations, orders: { config, fetchImpl: lab.fetchImpl } } });
  const place = (app, token, body) => app.request({ method: "POST", token, path: "/clients/principal-a/orders", body: JSON.stringify(body) });
  const list = (app, token) => app.request({ token, path: "/clients/principal-a/orders" });
  const count = async (table, where = "true") => (await store.admin.query(`SELECT count(*)::int AS count FROM imulab_private.${table} WHERE ${where}`)).rows[0].count;
  const stored = async id => (await store.admin.query("SELECT data FROM imulab_private.orders WHERE environment='synthetic' AND id=$1", [id])).rows[0]?.data;
  const setProfile = async profile => {
    const data = { id: "principal-a", clientId: "principal-a", profile, updatedAt: "2026-02-01T00:00:00Z" };
    const updated = await store.admin.query("UPDATE imulab_private.athlete_profiles SET data=$1, revision=revision+1 WHERE environment='synthetic' AND id='principal-a'", [data]);
    if (!updated.rowCount) await store.admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','principal-a',$1)", [data]);
  };
  const setName = name => store.admin.query(`UPDATE imulab_private.users SET data = data || jsonb_build_object('displayName', $1::text), revision = revision + 1
    WHERE environment='synthetic' AND id='principal-a'`, [name]);
  const female = { dateOfBirthIso: "1994-03-12", biologicalSex: "female" };
  const expireBackoff = id => store.admin.query(`UPDATE imulab_private.orders SET data = jsonb_set(data, '{submission,notBefore}', '"2020-01-01T00:00:00.000Z"') || jsonb_build_object('revision', revision + 1), revision = revision + 1 WHERE id=$1`, [id]);

  async function seed({ profile = female } = {}) {
    const input = await fixture.reset();
    await store.admin.query(`TRUNCATE imulab_private.patients, imulab_private.orders, imulab_private.samples, imulab_private.marker_results,
      imulab_private.raw_payloads, imulab_private.lab_quarantine, imulab_private.inbox, imulab_private.inbox_collisions, imulab_private.athlete_profiles CASCADE`);
    await store.admin.query(`INSERT INTO imulab_private.fences(environment, id) VALUES ('synthetic', 'integration:alderley') ON CONFLICT (environment, id) DO UPDATE SET enabled = true`);
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','blood.read'), ('synthetic','principal-a','blood.order')");
    if (profile) await setProfile(profile);
    return input;
  }
  const probe = (name, work, options) => suite.test(name, async () => {
    const input = await seed(options);
    await work(input);
    assert.deepEqual(networkAttempts, []);
    assert.equal(JSON.stringify(store.state.sql).includes(API_KEY), false);
  });
  suite.after(() => fixture.dispose());

  await probe("P1 concurrent FIRST placement with one key: one order, one vendor call", async input => {
    const token = input.request.token; const lab = vendor({ delayMs: 50 }); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    const key = randomUUID();
    const answers = await Promise.all(Array.from({ length: 6 }, () => place(app, token, { panel: "ProEdge", idempotencyKey: key })));
    const statuses = answers.map(answer => `${answer.status}:${answer.body.error?.code ?? answer.body.state}`);
    console.log("P1 statuses", statuses.join(" "));
    assert.equal(await count("orders"), 1);
    assert.equal(lab.calls.length, 1);
    const ids = new Set(answers.filter(answer => answer.status === 201).map(answer => answer.body.id));
    assert.equal(ids.size, 1);
    await app.close();
  });

  await probe("P2 concurrent placement with different keys: one open order, the rest ORDER_IN_PROGRESS or a storage retry", async input => {
    const token = input.request.token; const lab = vendor({ delayMs: 50 }); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    lab.queue.push({ throw: true }, { throw: true }, { throw: true }, { throw: true });
    const answers = await Promise.all(Array.from({ length: 4 }, () => place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })));
    console.log("P2 statuses", answers.map(answer => `${answer.status}:${answer.body.error?.code ?? answer.body.state}`).join(" "));
    assert.equal(await count("orders"), 1);
    await app.close();
  });

  await probe("P3 concurrent lists on a due order: the vendor is called once", async input => {
    const token = input.request.token; const lab = vendor({ delayMs: 200 }); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    lab.queue.push({ throw: true });
    const order = (await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })).body;
    assert.equal(order.state, "pending");
    await expireBackoff(order.id);
    const before = lab.calls.length;
    const answers = await Promise.all(Array.from({ length: 5 }, () => list(app, token)));
    console.log("P3 statuses", answers.map(answer => answer.status).join(" "), "vendor calls", lab.calls.length - before);
    assert.equal(lab.calls.length - before, 1);
    assert.equal((await stored(order.id)).submission.state, "ordered");
    await app.close();
  });

  // P4 to P10 asserted the behaviour QA found; they now assert the fixed behaviour (TL dispositions, 2 November 2026).

  await probe("P4 (F2, fixed) a PROFILE_INCOMPLETE refusal is not stored under the key; the same key places the order once the profile is complete", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    const key = randomUUID();
    assert.equal((await place(app, token, { panel: "ProEdge", idempotencyKey: key })).body.error.code, "PROFILE_INCOMPLETE");
    assert.equal((await store.admin.query("SELECT count(*)::int AS count FROM imulab_private.operations WHERE operation='lab.order.place' AND key=$1", [key])).rows[0].count, 0);
    await setProfile(female);
    const again = await place(app, token, { panel: "ProEdge", idempotencyKey: key });
    assert.equal(again.status, 201); assert.equal(again.body.state, "ordered");
    assert.equal(lab.calls.length, 1);
    await app.close();
  }, { profile: null });

  await probe("P5 (F2, fixed) an ORDER_IN_PROGRESS refusal is not replayed once the open order settles", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    lab.queue.push({ throw: true });
    const pending = (await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })).body;
    const key = randomUUID();
    assert.equal((await place(app, token, { panel: "StrongState", idempotencyKey: key })).body.error.code, "ORDER_IN_PROGRESS");
    await expireBackoff(pending.id);
    assert.equal((await list(app, token)).body[0].state, "ordered");
    const again = await place(app, token, { panel: "StrongState", idempotencyKey: key });
    assert.equal(again.status, 201); assert.equal(again.body.state, "ordered");
    await app.close();
  });

  await probe("P6 (F3, fixed) intersex and prefer_not_to_say are refused as unsupported by the laboratory's field, not as incomplete", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    for (const biologicalSex of ["intersex", "prefer_not_to_say"]) {
      await setProfile({ ...female, biologicalSex });
      const refused = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() });
      assert.equal(refused.status, 409); assert.deepEqual(refused.body.error.missing, ["sex_unsupported"]);
    }
    assert.equal(await count("orders"), 0); assert.equal(lab.calls.length, 0);
    await app.close();
  });

  await probe("P7 (F1, fixed) a name the payload grammar refuses is refused before anything is stored", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await setName("Synthetic St. Clair");
    await app.request({ method: "POST", token, body: "{}" });
    const refused = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() });
    assert.equal(refused.status, 409); assert.deepEqual(refused.body.error.missing, ["name"]);
    assert.equal(lab.calls.length, 0); assert.equal(await count("orders"), 0);
    await setName("Synthetic");
    assert.deepEqual((await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })).body.error.missing, ["name"]);
    assert.equal(await count("orders"), 0);
    await app.close();
  });

  await probe("P8 (F4, fixed) a vendor 401, 403 or 404 is a configuration fault: the order stays pending, never failed", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    lab.queue.push({ status: 401, body: { message: "Unauthorized" } });
    const first = (await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })).body;
    assert.equal(first.state, "pending"); assert.equal(first.detail, null);
    assert.match((await stored(first.id)).submission.lastOutcome.message, /credentials or address/);
    for (const status of [403, 404]) {
      await expireBackoff(first.id);
      lab.queue.push({ status, body: null });
      assert.equal((await list(app, token)).body[0].state, "pending");
    }
    assert.equal(lab.calls.length, 3);
    await app.close();
  });

  await probe("P9 (F5, fixed) a 409 on the very first attempt is failed, not ordered; only a resend can be confirmed by a duplicate", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    lab.queue.push({ status: 409, body: { status: 409, message: "Order with SampleID already exists" } });
    const order = (await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })).body;
    assert.equal(order.state, "failed"); assert.equal(order.attempts, 1);
    assert.equal((await stored(order.id)).submission.confirmedBy, undefined);
    lab.queue.push({ throw: true }, { status: 409, body: { status: 409, message: "Order with SampleID already exists" } });
    const resent = (await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })).body;
    assert.equal(resent.state, "pending");
    await expireBackoff(resent.id);
    const settled = (await list(app, token)).body.find(entry => entry.id === resent.id);
    assert.equal(settled.state, "ordered"); assert.equal(settled.attempts, 2);
    assert.equal((await stored(resent.id)).submission.confirmedBy, "vendor_duplicate");
    await app.close();
  });

  await probe("P10 (F6, fixed) a persistently unavailable laboratory is not called again until the backoff has passed", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    lab.queue.push(...Array.from({ length: 6 }, () => ({ status: 503, body: null })));
    const order = (await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })).body;
    for (let index = 0; index < 5; index += 1) await list(app, token);
    assert.equal(lab.calls.length, 1, "no call while the backoff holds");
    await expireBackoff(order.id);
    await list(app, token);
    assert.equal(lab.calls.length, 2);
    const notBefore = Date.parse((await stored(order.id)).submission.notBefore) - Date.now();
    assert.ok(notBefore > 100000 && notBefore <= 120000, "second failure waits about two minutes");
    await app.close();
  });

  await probe("P11 route refusals: 405 with Allow, query on GET refused, POST panels 503, other athlete path 404", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    for (const method of ["PUT", "DELETE", "PATCH"]) {
      const refused = await app.request({ method, token, path: "/clients/principal-a/orders", body: "{}" });
      assert.equal(refused.status, 405); assert.equal(refused.headers.allow, "GET, POST");
    }
    assert.equal((await app.request({ token, path: "/clients/principal-a/orders?state=ordered" })).status, 400);
    assert.equal((await app.request({ method: "POST", token, path: "/clients/principal-a/panels", body: "{}" })).status, 503);
    assert.equal((await app.request({ token, path: "/clients/principal-a/orders/order:alderley:X" })).status, 404);
    assert.equal(lab.calls.length, 0);
    await app.close();
  });

  await probe("P12 what is stored: patient details on the order, every history revision, the outbound payload and the dispatch receipt", async input => {
    const token = input.request.token; const lab = vendor(); const app = await open(lab);
    await app.request({ method: "POST", token, body: "{}" });
    const order = (await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() })).body;
    assert.equal(await count("record_history", `collection='orders' AND id='${order.id}' AND data -> 'patient' ->> 'dateOfBirth' = '1994-03-12'`), 3);
    assert.equal(await count("raw_payloads", "data -> 'payload' ->> 'DOB' = '12/03/1994'"), 1);
    // (F7, fixed) No transaction receipt carries patient text; the lease receipt records only the attempt number.
    // (The session read's receipt holds the display name; that is accepted CORE-05 behaviour, outside this review.)
    assert.equal(await count("operations", "operation LIKE 'lab.order%' AND (result::text LIKE '%1994-03-12%' OR result::text LIKE '%Synthetic%' OR result::text LIKE '%12/03/1994%')"), 0);
    assert.deepEqual((await store.admin.query("SELECT result FROM imulab_private.operations WHERE operation='lab.order.dispatch' AND result ? 'attempt'")).rows.map(row => row.result), [{ proceed: true, attempt: 1 }]);
    assert.equal(await count("audit", "action LIKE 'lab.order%'") >= 3, true);
    await app.close();
  });
});
