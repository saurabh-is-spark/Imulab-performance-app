import { networkAttempts } from "../sessions/http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { httpFixture } from "../sessions/application-http-fixture.mjs";
import { readLabIntegrations } from "../../../src/lab/config.mjs";
import { readLabOrderConfig, mintSampleId, orderPayload, SAMPLE_ID, createOrderSender, ORDER_TRANSPORTS } from "../../../src/lab/orderTransport.mjs";
import { KNOWN_LABS } from "../../../src/lab/labs.mjs";
import { ORDER_CATALOG } from "../../../src/lab/orderCatalog.mjs";

const SECRET = "synthetic-callback-secret-0123456789-abcdefghijklmnop";
const API_KEY = "synthetic-order-key-0123456789abcdef";
const ORDERS_URL = "https://orders.synthetic.invalid/dev/orders/imulab";
const ENV = { ALDERLEY_ORDERS_URL: ORDERS_URL, ALDERLEY_API_KEY: API_KEY, ALDERLEY_SAMPLE_PREFIX: "IMUSYN" };

/** A scripted stand-in for the vendor: answers come from a queue, every call is recorded, nothing touches a network. */
function vendor() {
  const calls = [];
  const queue = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, method: init.method, headers: { ...init.headers }, body });
    const next = queue.shift() ?? { status: 201, body: { status: 201, message: "Order created succesfully", sampleID: body.sampleID } };
    if (next.throw) throw new Error("synthetic network failure: host unreachable");
    if (next.hang) await new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true }));
    return new Response(next.body === undefined ? "" : JSON.stringify(next.body), { status: next.status });
  };
  return { calls, queue, fetchImpl };
}

test("LAB-06 configuration and payload: nothing is defaulted, guessed or sent in another header", () => {
  assert.deepEqual(readLabOrderConfig({}), {});
  assert.throws(() => readLabOrderConfig({ ...ENV, ALDERLEY_API_KEY: "replace_me" }), /placeholder/);
  assert.throws(() => readLabOrderConfig({ ...ENV, ALDERLEY_API_KEY: "short" }), /placeholder/);
  assert.throws(() => readLabOrderConfig({ ...ENV, ALDERLEY_ORDERS_URL: "http://orders.synthetic.invalid/orders" }), /https/);
  assert.throws(() => readLabOrderConfig({ ...ENV, ALDERLEY_SAMPLE_PREFIX: "" }), /PREFIX/);
  assert.throws(() => readLabOrderConfig({ ...ENV, ALDERLEY_SAMPLE_PREFIX: "imu-syn" }), /PREFIX/);
  assert.throws(() => readLabOrderConfig({ ALDERLEY_API_KEY: API_KEY }), /ORDERS_URL/);
  const config = readLabOrderConfig(ENV);
  assert.deepEqual(Object.keys(config.alderley).sort(), ["apiKey", "integrationId", "labId", "ordersUrl", "samplePrefix"]);
  const ids = new Set(Array.from({ length: 200 }, () => mintSampleId("IMUSYN")));
  assert.equal(ids.size, 200);
  for (const id of ids) { assert.match(id, SAMPLE_ID); assert.ok(id.length <= 64); assert.ok(!/[^A-Z0-9-]/.test(id)); }
  const patient = { firstName: "Synthetic", lastName: "Athlete", sex: "F", dateOfBirth: "1994-03-12" };
  assert.deepEqual(orderPayload({ externalSampleId: "IMUSYN-ABCDEFGHJKLM", testPanelCode: "FERR+VITD", patient, sampleTakenAt: "2026-02-01T08:10:00Z" }),
    { sampleID: "IMUSYN-ABCDEFGHJKLM", testPanel: "FERR+VITD", firstName: "Synthetic", lastName: "Athlete", Gender: "F", DOB: "12/03/1994", sampleTaken: "2026-02-01T08:10:00Z" });
  assert.throws(() => orderPayload({ externalSampleId: "IMUSYN-ABCDEFGHJKLM", testPanelCode: "FERR", patient: { ...patient, sex: null }, sampleTakenAt: "2026-02-01T08:10:00Z" }));
  assert.throws(() => orderPayload({ externalSampleId: "IMUSYN-ABCDEFGHJKLM", testPanelCode: "FERR", patient: { ...patient, dateOfBirth: null }, sampleTakenAt: "2026-02-01T08:10:00Z" }));
  assert.throws(() => orderPayload({ externalSampleId: "IMU000000001", testPanelCode: "FERR", patient, sampleTakenAt: "2026-02-01T08:10:00Z" }), /sample identifier/);
  assert.throws(() => orderPayload({ externalSampleId: "IMUSYN-ABCDEFGHJKLM", testPanelCode: "FERR", patient, sampleTakenAt: "2026-02-01T08:10:00" }), /UTC/);
});

test("LAB-06 over HTTP: reserve, send once, record the truth, recover from lost answers and crashes, link to results", { timeout: 240000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const integrations = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET });
  const config = readLabOrderConfig(ENV);
  const open = (lab, patch = {}) => fixture.open({ profile: { collection: "athleteProfiles" }, blood: true, lab: { integrations, orders: { config, fetchImpl: lab.fetchImpl } }, ...patch });
  const safe = (response, status, code) => {
    assert.equal(response.status, status, response.text);
    assert.equal(response.headers["cache-control"], "no-store");
    if (code) assert.equal(response.body.error.code, code);
    return response;
  };
  const place = (app, token, body, headers = {}) => app.request({ method: "POST", token, path: "/clients/principal-a/orders", body: JSON.stringify(body), headers });
  const list = (app, token, clientId = "principal-a") => app.request({ token, path: `/clients/${clientId}/orders` });
  const count = async (table, where = "true") => (await store.admin.query(`SELECT count(*)::int AS count FROM imulab_private.${table} WHERE ${where}`)).rows[0].count;
  const stored = async id => (await store.admin.query("SELECT revision, data FROM imulab_private.orders WHERE environment='synthetic' AND id=$1", [id])).rows[0];
  const sql = () => JSON.stringify(store.state.sql);
  // Backoff is real time; tests move the clock by expiring the stored notBefore, as an operator never would.
  const expireBackoff = id => store.admin.query(`UPDATE imulab_private.orders SET data = jsonb_set(data, '{submission,notBefore}', '"2020-01-01T00:00:00.000Z"') || jsonb_build_object('revision', revision + 1), revision = revision + 1 WHERE id=$1`, [id]);

  async function seed({ profile = true } = {}) {
    const input = await fixture.reset();
    await store.admin.query(`TRUNCATE imulab_private.patients, imulab_private.orders, imulab_private.samples, imulab_private.marker_results,
      imulab_private.raw_payloads, imulab_private.lab_quarantine, imulab_private.inbox, imulab_private.inbox_collisions, imulab_private.athlete_profiles CASCADE`);
    await store.admin.query(`INSERT INTO imulab_private.fences(environment, id) VALUES ('synthetic', 'integration:alderley') ON CONFLICT (environment, id) DO UPDATE SET enabled = true`);
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','blood.read'), ('synthetic','principal-a','blood.order')");
    if (profile) await store.admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','principal-a',$1)",
      [{ id: "principal-a", clientId: "principal-a", profile: { dateOfBirthIso: "1994-03-12", biologicalSex: "female", primarySport: "running" }, updatedAt: "2026-02-01T00:00:00Z" }]);
    return input;
  }
  const scenario = (name, work, options = {}) => suite.test(name, async () => {
    const lab = vendor();
    const input = await seed(options);
    await work(input, lab);
    assert.equal((await store.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
    assert.deepEqual(networkAttempts, []);
    assert.equal(sql().includes(API_KEY), false, "the order API key never reaches SQL");
    for (const call of lab.calls) {
      assert.equal(call.url, ORDERS_URL); assert.equal(call.method, "POST");
      assert.deepEqual(Object.keys(call.headers).sort(), ["accept", "content-type", "x-api-key"], "the key travels in x-api-key only");
      assert.equal(call.headers["x-api-key"], API_KEY);
      assert.deepEqual(Object.keys(call.body).sort(), ["DOB", "Gender", "firstName", "lastName", "sampleID", "sampleTaken", "testPanel"], "exactly the pack's seven fields");
    }
  });
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });

  await scenario("not configured, not granted, not yours, not valid: refused before any record or vendor call", async (input, lab) => {
    const token = input.request.token;
    const unconfigured = await fixture.open({ profile: { collection: "athleteProfiles" }, blood: true, lab: { integrations } });
    safe(await unconfigured.request({ method: "POST", token, body: "{}" }), 200);
    safe(await place(unconfigured, token, { panel: "ProEdge", idempotencyKey: randomUUID() }), 503, "CAPABILITY_UNAVAILABLE");
    safe(await list(unconfigured, token), 503, "CAPABILITY_UNAVAILABLE");
    await unconfigured.close();
    // A substitute vendor transport is a local-test affordance only.
    await assert.rejects(fixture.open({ profile: { collection: "athleteProfiles" }, source: { ...store.source, mode: "managed" }, lab: { orders: { config, fetchImpl: lab.fetchImpl } } }), /local tests/);

    const app = await open(lab);
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);
    const before = await count("orders");
    safe(await place(app, undefined, { panel: "ProEdge", idempotencyKey: randomUUID() }), 401, "INVALID_CREDENTIAL");
    safe(await place(app, token, { panel: "ProEdge" }), 400, "VALIDATION_FAILED");
    safe(await place(app, token, { panel: "Everything", idempotencyKey: randomUUID() }), 400, "VALIDATION_FAILED");
    safe(await place(app, token, { panel: "ProEdge", idempotencyKey: "not-a-uuid-not-a-uuid-not-a-uuid-not" }), 400, "VALIDATION_FAILED");
    safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID(), sampleTakenAt: "2020-01-01T00:00:00Z" }), 400, "VALIDATION_FAILED");
    safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID(), clientId: "principal-b" }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "POST", token, path: "/clients/principal-a/orders", body: "{}", headers: { "Content-Type": "text/plain" } }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "POST", token, path: "/clients/principal-a/orders?x=1", body: "{}" }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "POST", token, path: "/clients/principal-b/orders", body: JSON.stringify({ panel: "ProEdge", idempotencyKey: randomUUID() }) }), 404, "NOT_FOUND");
    safe(await list(app, token, "principal-b"), 404, "NOT_FOUND");
    safe(await app.request({ method: "POST", token, path: "/clients/principal-a/panels", body: "{}" }), 503, "CAPABILITY_UNAVAILABLE");
    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a' AND capability='blood.order'");
    safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() }), 403, "ACCESS_DENIED");
    safe(await list(app, token), 403, "ACCESS_DENIED");
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','blood.order')");
    // Without a date of birth and sex on file the laboratory cannot be given a truthful order; nothing is invented.
    const reusedKey = randomUUID();
    const incomplete = safe(await place(app, token, { panel: "ProEdge", idempotencyKey: reusedKey }), 409, "PROFILE_INCOMPLETE");
    assert.deepEqual(incomplete.body.error.missing, ["sex", "dateOfBirth"]);
    assert.equal(await count("orders"), before);
    assert.equal(lab.calls.length, 0);
    // An answer the laboratory's M/F field cannot carry is named as such, not as an omission (QA F3); an unsendable name likewise (QA F1).
    await store.admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','principal-a',$1)",
      [{ id: "principal-a", clientId: "principal-a", profile: { dateOfBirthIso: "1994-03-12", biologicalSex: "prefer_not_to_say" }, updatedAt: "2026-02-01T00:00:00Z" }]);
    assert.deepEqual(safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() }), 409, "PROFILE_INCOMPLETE").body.error.missing, ["sex_unsupported"]);
    await store.admin.query(`UPDATE imulab_private.athlete_profiles SET data = jsonb_set(data, '{profile,biologicalSex}', '"female"') || jsonb_build_object('revision', revision + 1), revision = revision + 1 WHERE id='principal-a'`);
    await store.admin.query(`UPDATE imulab_private.users SET data = data || '{"displayName": "Synthetic St. Clair"}', revision = revision + 1 WHERE environment='synthetic' AND id='principal-a'`);
    assert.deepEqual(safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() }), 409, "PROFILE_INCOMPLETE").body.error.missing, ["name"]);
    await store.admin.query(`UPDATE imulab_private.users SET data = data || '{"displayName": "Synthetic A"}', revision = revision + 1 WHERE environment='synthetic' AND id='principal-a'`);
    assert.equal(await count("orders"), before);
    // The refusal was never stored under the key: once the profile is complete the same key places the order (QA F2).
    assert.equal(safe(await place(app, token, { panel: "ProEdge", idempotencyKey: reusedKey }), 201).body.state, "ordered");
    assert.equal(lab.calls.length, 1);
    await app.close();
  }, { profile: false });

  await scenario("place once: reserved before the send, one vendor call, replayed on retry, read back without patient details", async (input, lab) => {
    const token = input.request.token;
    const app = await open(lab);
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);
    const key = randomUUID();
    const placed = safe(await place(app, token, { panel: "ProEdge", idempotencyKey: key, sampleTakenAt: "2026-11-03T08:00:00Z" }), 201);
    const order = placed.body;
    assert.equal(order.state, "ordered"); assert.equal(order.attempts, 1); assert.equal(order.labId, "alderley"); assert.equal(order.panelName, "ProEdge");
    assert.match(order.externalSampleId, SAMPLE_ID); assert.equal(order.id, `order:alderley:${order.externalSampleId}`);
    assert.deepEqual(Object.keys(order).sort(), ["attempts", "createdAt", "detail", "externalSampleId", "id", "labId", "lastAttemptAt", "message", "panelName", "state", "updatedAt"]);
    assert.equal(/Synthetic|1994|female|"F"|idempotencyKey|apiKey/.test(placed.text), false, "no patient detail, key or credential in the answer");
    assert.equal(lab.calls.length, 1);
    assert.deepEqual(lab.calls[0].body, { sampleID: order.externalSampleId, testPanel: "AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1", firstName: "Synthetic", lastName: "A", Gender: "F", DOB: "12/03/1994", sampleTaken: "2026-11-03T08:00:00Z" });
    const row = await stored(order.id);
    assert.equal(row.data.clientId, "principal-a"); assert.equal(row.data.status, "ordered"); assert.equal(row.data.submission.confirmedBy, "vendor_created"); assert.equal(row.data.price, 0);
    assert.equal(await count("raw_payloads", "data ->> 'kind' = 'order'"), 1); assert.equal(await count("raw_payloads", "data ->> 'kind' = 'order_ack'"), 1);
    // The history shows the reservation before the send: pending, then sending, then ordered.
    const history = (await store.admin.query("SELECT data ->> 'status' AS status, data -> 'submission' ->> 'state' AS state FROM imulab_private.record_history WHERE collection='orders' AND id=$1 ORDER BY revision", [order.id])).rows;
    assert.deepEqual(history.map(entry => entry.state), ["pending", "sending", "ordered"]);

    // The same key again, even concurrently, is the same order and no second vendor call.
    const retries = await Promise.all([1, 2, 3].map(() => place(app, token, { panel: "ProEdge", idempotencyKey: key, sampleTakenAt: "2026-11-03T08:00:00Z" })));
    for (const retry of retries) { safe(retry, 201); assert.equal(retry.body.id, order.id); assert.equal(retry.body.state, "ordered"); }
    assert.equal(lab.calls.length, 1); assert.equal(await count("orders"), 1);
    // The same key with a different request is a conflict, not a second order.
    safe(await place(app, token, { panel: "StrongState", idempotencyKey: key }), 409, "IDEMPOTENCY_CONFLICT");
    assert.equal(await count("orders"), 1);

    const listed = safe(await list(app, token), 200);
    assert.deepEqual(listed.body, [order]);
    assert.equal(/Synthetic|1994|"F"/.test(listed.text), false);
    // Another athlete sees nothing of it and cannot order for principal-a.
    const subject = randomUUID(); const approvalId = randomUUID();
    await store.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-b',$1)", [{ id: "principal-b", displayName: "Synthetic B" }]);
    await store.admin.query(`INSERT INTO imulab_private.identity_bootstraps (environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
      VALUES ('synthetic',$1,'principal-b',$2,$3,'client-b','client','synthetic-approver',clock_timestamp())`, [approvalId, store.source.issuer, subject]);
    await store.bootstrap().bind({ approvalId, requestId: randomUUID() });
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-b','blood.order'), ('synthetic','principal-b','blood.read')");
    const tokenB = await store.token(input.started, { sub: subject, session_id: randomUUID() });
    safe(await app.request({ method: "POST", token: tokenB, body: "{}" }), 200);
    safe(await list(app, tokenB, "principal-a"), 404, "NOT_FOUND");
    safe(await app.request({ method: "POST", token: tokenB, path: "/clients/principal-a/orders", body: JSON.stringify({ panel: "ProEdge", idempotencyKey: randomUUID() }) }), 404, "NOT_FOUND");
    assert.deepEqual(safe(await list(app, tokenB, "principal-b"), 200).body, []);
    assert.equal(lab.calls.length, 1);

    // Results for the ordered sample attach to this athlete and are readable only by them.
    const deliver = body => app.request({ method: "POST", path: "/integrations/alderley/webhooks/results", body: JSON.stringify(body), headers: { "x-lab-webhook-secret": SECRET } });
    const delivered = safe(await deliver({ sampleID: order.externalSampleId, processedAt: "2026-11-05T09:00:00Z", patientDetails: { firstName: "Synthetic", lastName: "A", sex: "F", dateOfBirth: "1994-03-12" },
      biomarkerResults: [{ biomarkerId: "FERR", biomarkerName: "Ferritin", result: "42", unit: "ug/L", interpretationRule: "30-400" }] }), 200);
    assert.equal(delivered.body.decisions[0].decision, "applied");
    const panels = safe(await app.request({ token, path: "/clients/principal-a/panels" }), 200).body;
    assert.equal(panels.length, 1); assert.equal(panels[0].id, `sample:alderley:${order.externalSampleId}`); assert.equal(panels[0].name, "ProEdge");
    assert.deepEqual(safe(await app.request({ token: tokenB, path: "/clients/principal-b/panels" }), 200).body, []);
    await app.close();
  });

  await scenario("a vendor rejection is failed, never ordered; a transport failure stays pending and a resend settles it", async (input, lab) => {
    const token = input.request.token;
    const app = await open(lab);
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);
    lab.queue.push({ status: 400, body: { status: 400, message: "Invalid testPanel <script>alert(1)</script>" } });
    const rejected = safe(await place(app, token, { panel: "PowerForm", idempotencyKey: randomUUID() }), 201).body;
    assert.equal(rejected.state, "failed"); assert.equal(rejected.attempts, 1);
    assert.equal(rejected.detail, "Invalid testPanel <script>alert(1)</script>".slice(0, 200));
    assert.equal((await stored(rejected.id)).data.status, "failed");
    // A failed order is closed, so a new one may be placed.
    lab.queue.push({ throw: true });
    const pending = safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() }), 201).body;
    assert.equal(pending.state, "pending"); assert.equal(pending.attempts, 1); assert.equal(pending.detail, null);
    assert.equal((await stored(pending.id)).data.status, "pending");
    assert.equal((await stored(pending.id)).data.submission.lastOutcome.message, "The laboratory could not be reached.");
    // While an order is open no second order starts; nothing is sent for the refusal.
    safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() }), 409, "ORDER_IN_PROGRESS");
    assert.equal(lab.calls.length, 2);
    // The vendor answers the resend with "already exists": the first send did arrive, so the order is ordered, confirmed by the vendor.
    // Until the backoff has passed, listing shows the state and sends nothing (QA F6).
    assert.equal(safe(await list(app, token), 200).body.find(entry => entry.id === pending.id).state, "pending");
    assert.equal(lab.calls.length, 2);
    assert.equal((await stored(pending.id)).data.submission.notBefore > new Date().toISOString(), true);
    await expireBackoff(pending.id);
    lab.queue.push({ status: 409, body: { status: 409, message: `Order with SampleID ${pending.externalSampleId} already exists` } });
    const after = safe(await list(app, token), 200).body;
    const settled = after.find(entry => entry.id === pending.id);
    assert.equal(settled.state, "ordered"); assert.equal(settled.attempts, 2);
    assert.equal((await stored(pending.id)).data.submission.confirmedBy, "vendor_duplicate");
    assert.equal(lab.calls.length, 3);
    assert.equal(lab.calls[2].body.sampleID, pending.externalSampleId, "the resend carries the reserved identifier, never a new one");
    assert.deepEqual(after.map(entry => entry.state).sort(), ["failed", "ordered"]);
    assert.equal(await count("orders"), 2);
    // A 429 or 5xx is also retryable and never a failure.
    lab.queue.push({ status: 503, body: null });
    const slow = safe(await place(app, token, { panel: "StrongState", idempotencyKey: randomUUID() }), 201).body;
    assert.equal(slow.state, "pending");
    await expireBackoff(slow.id);
    lab.queue.push({ status: 429, body: { message: "Too many requests" } });
    assert.equal(safe(await list(app, token), 200).body.find(entry => entry.id === slow.id).state, "pending");
    // A wrong key or address at the vendor is our configuration fault, never a rejection of the athlete's order (QA F4).
    await expireBackoff(slow.id);
    lab.queue.push({ status: 401, body: { message: "Forbidden" } });
    assert.equal(safe(await list(app, token), 200).body.find(entry => entry.id === slow.id).state, "pending");
    assert.match((await stored(slow.id)).data.submission.lastOutcome.message, /credentials or address/);
    await expireBackoff(slow.id);
    assert.equal(safe(await list(app, token), 200).body.find(entry => entry.id === slow.id).state, "ordered");
    assert.equal(lab.calls.length, 7);
    // "Already exists" on a first attempt proves nothing about this server's sends: the order fails and the identifier is abandoned (QA F5).
    lab.queue.push({ status: 409, body: { status: 409, message: "Order with SampleID already exists" } });
    const taken = safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() }), 201).body;
    assert.equal(taken.state, "failed"); assert.equal(taken.detail, "This sample identifier is already in use at the laboratory.");
    assert.equal((await stored(taken.id)).data.submission.confirmedBy, undefined);
    await app.close();
  });

  await scenario("a crash between send and record, a switched-off fence, and a restart all leave the truth recoverable", async (input, lab) => {
    const token = input.request.token;
    let app = await open(lab);
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);
    // A laboratory that never answers is cut off inside the request budget; the order is pending, not failed, and the athlete still gets an answer.
    lab.queue.push({ hang: true });
    const crashed = safe(await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() }), 201).body;
    assert.equal(crashed.state, "pending"); assert.equal(crashed.attempts, 1); assert.equal(lab.calls.length, 1);
    assert.equal((await stored(crashed.id)).data.submission.lastOutcome.message, "The laboratory did not answer in time.");
    // The process dies after a resend reached the vendor and before the answer was recorded: the lease is held, so nobody resends yet.
    await store.admin.query(`UPDATE imulab_private.orders SET data = data || jsonb_build_object('submission', data -> 'submission' || jsonb_build_object('state', 'sending', 'attempts', 2, 'leaseUntil', $2::text), 'revision', revision + 1), revision = revision + 1 WHERE id=$1`,
      [crashed.id, new Date(Date.now() + 60000).toISOString()]);
    assert.equal(safe(await list(app, token), 200).body[0].state, "sending", "a live lease is respected");
    assert.equal(lab.calls.length, 1);
    // Once the lease has expired the next request resends; the vendor's duplicate answer confirms the earlier send arrived.
    await store.admin.query(`UPDATE imulab_private.orders SET data = jsonb_set(data, '{submission,leaseUntil}', '"2020-01-01T00:00:00.000Z"') || jsonb_build_object('revision', revision + 1), revision = revision + 1 WHERE id=$1`, [crashed.id]);
    lab.queue.push({ status: 409, body: { status: 409, message: "Order with SampleID already exists" } });
    const recovered = safe(await list(app, token), 200).body[0];
    assert.equal(recovered.state, "ordered"); assert.equal(recovered.attempts, 3); assert.equal(lab.calls.length, 2);
    assert.equal(lab.calls[1].body.sampleID, crashed.externalSampleId);

    // The integration fence is the operator's off switch for sending too: the order is kept, nothing is sent.
    await store.admin.query("UPDATE imulab_private.fences SET enabled=false WHERE environment='synthetic' AND id='integration:alderley'");
    const held = safe(await place(app, token, { panel: "StrongState", idempotencyKey: randomUUID() }), 201).body;
    assert.equal(held.state, "pending"); assert.equal(held.attempts, 0); assert.equal(lab.calls.length, 2);
    assert.equal(safe(await list(app, token), 200).body.find(entry => entry.id === held.id).attempts, 0);
    await store.admin.query("UPDATE imulab_private.fences SET enabled=true WHERE environment='synthetic' AND id='integration:alderley'");

    await app.close(); await store.restart(); app = await open(lab);
    const afterRestart = safe(await list(app, token), 200).body;
    const sent = afterRestart.find(entry => entry.id === held.id);
    assert.equal(sent.state, "ordered"); assert.equal(sent.attempts, 1); assert.equal(lab.calls.length, 3);
    assert.equal(afterRestart.find(entry => entry.id === crashed.id).state, "ordered");
    assert.equal(await count("raw_payloads", "data ->> 'kind' = 'order'"), 3);
    assert.equal(await count("raw_payloads", "data ->> 'kind' = 'order_ack'"), 3);
    assert.equal(sql().includes("1994-03-12") || sql().includes("12/03/1994"), true, "patient details are stored on the order and payload records, as the laboratory needs them");
    await app.close();
  });
});

/**
 * A second laboratory is a table row, an order transport and catalogue entries. Nothing in the order flow,
 * the policies or the configuration readers names a laboratory, so "northlab" here, with a different payload
 * shape, authentication header, answer codes, sample namespace and fence, orders beside Alderley in one server.
 */
const NORTH_URL = "https://orders.north.synthetic.invalid/v2/orders";
const NORTH_KEY = "synthetic-north-key-fedcba9876543210";
const LABS = [...KNOWN_LABS, { labId: "northlab", integrationId: "northlab", envPrefix: "NORTHLAB" }];
const ENV2 = { ...ENV, NORTHLAB_ORDERS_URL: NORTH_URL, NORTHLAB_API_KEY: NORTH_KEY, NORTHLAB_SAMPLE_PREFIX: "IMUNTH" };
const northTransport = Object.freeze({
  payload: ({ externalSampleId, testPanelCode, patient, sampleTakenAt }) => {
    if (!SAMPLE_ID.test(externalSampleId ?? "") || !["M", "F"].includes(patient?.sex)) throw new TypeError("Invalid north order.");
    return { id: externalSampleId, tests: testPanelCode.split("+"), subject: { given: patient.firstName, family: patient.lastName, sex: patient.sex === "F" ? "female" : "male", born: patient.dateOfBirth }, collected: sampleTakenAt };
  },
  request: (lab, payload) => ({ url: lab.ordersUrl, headers: { "content-type": "application/json", authorization: `Bearer ${lab.apiKey}` }, body: JSON.stringify(payload) }),
  classify: (status, body) => status === 200 ? { outcome: "accepted", status, message: "", vendorSampleId: body?.id ?? null }
    : status === 409 ? { outcome: "duplicate", status, message: "" } : status === 422 ? { outcome: "rejected", status, message: String(body?.detail ?? "").slice(0, 200) }
    : { outcome: "retry", status, message: "north unavailable" },
});
const CATALOG2 = { ...ORDER_CATALOG, Northern: { panelName: "Northern", labId: "northlab", testPanelCode: "FERR+VITD", price: 0 } };

test("multi-laboratory configuration: every laboratory reads its own variables and must have a transport", () => {
  const config = readLabOrderConfig(ENV2, LABS);
  assert.deepEqual(Object.keys(config).sort(), ["alderley", "northlab"]);
  assert.equal(config.northlab.samplePrefix, "IMUNTH"); assert.equal(config.northlab.integrationId, "northlab");
  assert.deepEqual(Object.keys(readLabOrderConfig(ENV, LABS)), ["alderley"], "an unconfigured laboratory is simply absent");
  assert.throws(() => readLabOrderConfig({ ...ENV2, NORTHLAB_SAMPLE_PREFIX: "" }, LABS), /NORTHLAB_SAMPLE_PREFIX/);
  assert.throws(() => readLabOrderConfig({ ...ENV2, NORTHLAB_API_KEY: "replace_me" }, LABS), /NORTHLAB_API_KEY/);
  assert.throws(() => readLabOrderConfig(ENV2, [...LABS, { labId: "northlab", integrationId: "x", envPrefix: "DUP" }]), /laboratory table/);
  assert.throws(() => createOrderSender({ config }), /No order transport for laboratory "northlab"/);
  const sender = createOrderSender({ config, transports: { ...ORDER_TRANSPORTS, northlab: northTransport }, fetchImpl: async () => new Response("{}", { status: 200 }) });
  assert.deepEqual(sender.labIds().sort(), ["alderley", "northlab"]);
  assert.equal(sender.integrationId("northlab"), "northlab"); assert.equal(sender.integrationId("other"), null);
  assert.throws(() => sender.payload("other", {}), /not configured/);
});

test("multi-laboratory over HTTP: two laboratories order side by side, each behind its own fence", { timeout: 240000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const integrations = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET, NORTHLAB_WEBHOOK_SECRET: SECRET }, LABS);
  assert.deepEqual(Object.keys(integrations).sort(), ["alderley", "northlab"]);
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, headers: { ...init.headers }, body: JSON.parse(init.body) });
    if (url === NORTH_URL) return new Response(JSON.stringify({ id: calls.at(-1).body.id }), { status: 200 });
    return new Response(JSON.stringify({ status: 201, message: "Order created succesfully", sampleID: calls.at(-1).body.sampleID }), { status: 201 });
  };
  const open = config => fixture.open({ profile: { collection: "athleteProfiles" }, blood: true,
    lab: { integrations, orders: { config, fetchImpl, transports: { ...ORDER_TRANSPORTS, northlab: northTransport }, catalog: CATALOG2 } } });
  const place = (app, token, body) => app.request({ method: "POST", token, path: "/clients/principal-a/orders", body: JSON.stringify(body) });
  const list = (app, token) => app.request({ token, path: "/clients/principal-a/orders" });
  const count = async (table, where = "true") => (await store.admin.query(`SELECT count(*)::int AS count FROM imulab_private.${table} WHERE ${where}`)).rows[0].count;
  suite.after(async () => { await fixture.dispose(); assert.deepEqual(networkAttempts, []); });

  async function seed() {
    const input = await fixture.reset();
    await store.admin.query(`TRUNCATE imulab_private.patients, imulab_private.orders, imulab_private.samples, imulab_private.marker_results,
      imulab_private.raw_payloads, imulab_private.lab_quarantine, imulab_private.inbox, imulab_private.inbox_collisions, imulab_private.athlete_profiles CASCADE`);
    await store.admin.query(`INSERT INTO imulab_private.fences(environment, id) VALUES ('synthetic', 'integration:alderley'), ('synthetic', 'integration:northlab') ON CONFLICT (environment, id) DO UPDATE SET enabled = true`);
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','blood.read'), ('synthetic','principal-a','blood.order')");
    await store.admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','principal-a',$1)",
      [{ id: "principal-a", clientId: "principal-a", profile: { dateOfBirthIso: "1994-03-12", biologicalSex: "female", primarySport: "running" }, updatedAt: "2026-02-01T00:00:00Z" }]);
    return input;
  }
  const activate = async (app, token) => { const response = await app.request({ method: "POST", token, body: "{}" }); assert.equal(response.status, 200, response.text); };

  await suite.test("a panel whose laboratory is not configured is unavailable, with no record", async () => {
    const token = (await seed()).request.token;
    const app = await open(readLabOrderConfig(ENV, LABS));
    await activate(app, token);
    const response = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(response.status, 503, response.text); assert.equal(response.body.error.code, "CAPABILITY_UNAVAILABLE");
    assert.equal(await count("orders"), 0); assert.equal(calls.length, 0);
    await app.close();
  });

  await suite.test("each laboratory gets its own payload, header, namespace and record prefix", async () => {
    const token = (await seed()).request.token;
    const app = await open(readLabOrderConfig(ENV2, LABS));
    await activate(app, token);
    const north = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID(), sampleTakenAt: "2026-11-04T08:00:00Z" });
    assert.equal(north.status, 201, north.text);
    assert.equal(north.body.state, "ordered"); assert.equal(north.body.labId, "northlab"); assert.match(north.body.externalSampleId, /^IMUNTH-[A-Z2-9]{12}$/);
    assert.equal(north.body.id, `order:northlab:${north.body.externalSampleId}`);
    assert.equal(calls.length, 1); assert.equal(calls[0].url, NORTH_URL);
    assert.deepEqual(Object.keys(calls[0].headers).sort(), ["authorization", "content-type"]); assert.equal(calls[0].headers.authorization, `Bearer ${NORTH_KEY}`);
    assert.deepEqual(calls[0].body, { id: north.body.externalSampleId, tests: ["FERR", "VITD"], subject: { given: "Synthetic", family: "A", sex: "female", born: "1994-03-12" }, collected: "2026-11-04T08:00:00Z" });
    const alderley = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID(), sampleTakenAt: "2026-11-04T08:00:00Z" });
    assert.equal(alderley.status, 201, alderley.text); assert.equal(alderley.body.state, "ordered"); assert.equal(alderley.body.labId, "alderley");
    assert.match(alderley.body.externalSampleId, /^IMUSYN-/);
    assert.equal(calls.length, 2); assert.equal(calls[1].url, ORDERS_URL); assert.equal(calls[1].headers["x-api-key"], API_KEY);
    assert.deepEqual(Object.keys(calls[1].body).sort(), ["DOB", "Gender", "firstName", "lastName", "sampleID", "sampleTaken", "testPanel"]);
    const listed = await list(app, token);
    assert.equal(listed.status, 200); assert.deepEqual(listed.body.map(order => order.labId), ["alderley", "northlab"]);
    assert.equal(await count("raw_payloads", "id LIKE 'raw:northlab:order:%'"), 2);
    assert.equal(await count("raw_payloads", "id LIKE 'raw:alderley:order:%'"), 2);
    assert.equal(await count("operations", "operation = 'lab.order.dispatch' AND result ? 'attempt'"), 2, "one dispatch receipt per laboratory");
    assert.equal(await count("record_history", "id LIKE 'order:northlab:%'") >= 1, true);
    await app.close();
  });

  await suite.test("a switched-off fence holds that laboratory's order; it is sent once the fence reopens", async () => {
    const token = (await seed()).request.token;
    await store.admin.query("UPDATE imulab_private.fences SET enabled = false WHERE environment='synthetic' AND id='integration:northlab'");
    const app = await open(readLabOrderConfig(ENV2, LABS));
    await activate(app, token);
    const before = calls.length;
    const north = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(north.status, 201, north.text); assert.equal(north.body.state, "pending"); assert.equal(calls.length, before, "nothing sent behind a closed fence");
    // The open north order blocks this athlete's next order (one open order per athlete, LAB-06). That Alderley keeps
    // ordering for another athlete while northlab's fence is closed is proved by QA probe M2 in lab-multilab-probes.test.mjs.
    const blocked = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() });
    assert.equal(blocked.status, 409); assert.equal(blocked.body.error.code, "ORDER_IN_PROGRESS");
    await store.admin.query("UPDATE imulab_private.fences SET enabled = true WHERE environment='synthetic' AND id='integration:northlab'");
    const listed = await list(app, token);
    assert.equal(listed.body.find(order => order.id === north.body.id).state, "ordered"); assert.equal(calls.at(-1).url, NORTH_URL);
    const alderley = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() });
    assert.equal(alderley.status, 201, alderley.text); assert.equal(alderley.body.state, "ordered"); assert.equal(calls.at(-1).url, ORDERS_URL);
    await app.close();
  });
});
