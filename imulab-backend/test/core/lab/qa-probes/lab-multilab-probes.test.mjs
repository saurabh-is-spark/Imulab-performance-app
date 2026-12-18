import { networkAttempts } from "../../sessions/http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { httpFixture } from "../../sessions/application-http-fixture.mjs";
import { readLabIntegrations } from "../../../../src/lab/config.mjs";
import { readLabOrderConfig, createOrderSender, ORDER_TRANSPORTS, SAMPLE_ID } from "../../../../src/lab/orderTransport.mjs";
import { assertLabTable, KNOWN_LABS } from "../../../../src/lab/labs.mjs";
import { ORDER_CATALOG } from "../../../../src/lab/orderCatalog.mjs";
import { createOwnOrderPolicies, createLabOrderDispatchPolicy } from "../../../../src/auth/orderPolicy.mjs";
import { createLabIngestPolicies } from "../../../../src/auth/labPolicy.mjs";
import { orderablePanels, validateOrderPlace } from "../../../../src/validation/orderPlace.mjs";
import { fingerprint } from "../../../../src/persistence/repository.mjs";
import { createApplicationServer } from "../../../../src/application.mjs";
import { createApplicationSession } from "../../../../src/auth/applicationSession.mjs";

// Independent QA probes for LAB-07 (ordering for more than one laboratory). They assert OBSERVED behaviour,
// including defects, so a fix flips the matching assertion; each defect probe names its finding in
// docs/release/LAB07_MULTI_LAB_QA_REVIEW_20261104.md.

const SECRET = "synthetic-callback-secret-0123456789-abcdefghijklmnop";
const API_KEY = "synthetic-order-key-0123456789abcdef";
const NORTH_KEY = "synthetic-north-key-fedcba9876543210";
const ORDERS_URL = "https://orders.synthetic.invalid/dev/orders/imulab";
const NORTH_URL = "https://orders.north.synthetic.invalid/v2/orders";
const ENV = { ALDERLEY_ORDERS_URL: ORDERS_URL, ALDERLEY_API_KEY: API_KEY, ALDERLEY_SAMPLE_PREFIX: "IMUSYN" };
const ENV2 = { ...ENV, NORTHLAB_ORDERS_URL: NORTH_URL, NORTHLAB_API_KEY: NORTH_KEY, NORTHLAB_SAMPLE_PREFIX: "IMUNTH" };
const NORTH = { labId: "northlab", integrationId: "northlab", envPrefix: "NORTHLAB" };
const LABS = [...KNOWN_LABS, NORTH];
const CATALOG2 = { ...ORDER_CATALOG, Northern: { panelName: "Northern", labId: "northlab", testPanelCode: "FERR+VITD", price: 0 } };

// A synthetic second laboratory, as in the author's test: different payload shape, bearer header, answer codes.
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
const TRANSPORTS = { ...ORDER_TRANSPORTS, northlab: northTransport };

test("LAB-07 QA: laboratory table shape", () => {
  assert.throws(() => assertLabTable([]), /non-empty/);
  assert.throws(() => assertLabTable([{ labId: "Alderley", integrationId: "alderley", envPrefix: "ALDERLEY" }]), /Invalid laboratory table/);
  assert.throws(() => assertLabTable([{ labId: "alderley", integrationId: "alderley", envPrefix: "alderley" }]), /Invalid laboratory table/);
  assert.throws(() => assertLabTable([...KNOWN_LABS, { labId: "alderley", integrationId: "x", envPrefix: "X" }]), /Invalid laboratory table/);
  // (F1, fixed) Two laboratories sharing one integration principal would share one fence and one audit identity: refused.
  assert.throws(() => assertLabTable([...KNOWN_LABS, { labId: "northlab", integrationId: "alderley", envPrefix: "NORTHLAB" }]), /Invalid laboratory table/);
  // (F2, fixed) Two laboratories sharing one environment prefix would read the same address, key and sample namespace: refused.
  const shared = [...KNOWN_LABS, { labId: "northlab", integrationId: "northlab", envPrefix: "ALDERLEY" }];
  assert.throws(() => assertLabTable(shared), /Invalid laboratory table/);
  assert.throws(() => readLabOrderConfig(ENV, shared), /Invalid laboratory table/);
  // A prefix that extends another is not a collision: ALDERLEY2_* never configures alderley.
  const extended = [...KNOWN_LABS, { labId: "alderley2", integrationId: "alderley2", envPrefix: "ALDERLEY2" }];
  const only2 = readLabOrderConfig({ ALDERLEY2_ORDERS_URL: ORDERS_URL, ALDERLEY2_API_KEY: API_KEY, ALDERLEY2_SAMPLE_PREFIX: "IMUTWO" }, extended);
  assert.deepEqual(Object.keys(only2), ["alderley2"]);
});

test("LAB-07 QA: configuration readers name the variable, never the value", () => {
  const leak = "https://operator:hunter2secret@orders.synthetic.invalid/x";
  for (const bad of [{ ...ENV2, NORTHLAB_ORDERS_URL: leak }, { ...ENV2, NORTHLAB_ORDERS_URL: "http://plain.invalid/x" }, { ...ENV2, NORTHLAB_API_KEY: "changeme" },
    { ...ENV2, NORTHLAB_API_KEY: "has white space in it which is refused" }, { ...ENV2, NORTHLAB_SAMPLE_PREFIX: "imunth" }, { ...ENV2, NORTHLAB_ORDERS_URL: "" }]) {
    let message = null;
    try { readLabOrderConfig(bad, LABS); } catch (error) { message = error.message; }
    assert.match(message, /^NORTHLAB_/, "the failing laboratory's own variable is named");
    assert.equal(/hunter2|white space|imunth|changeme|plain\.invalid/.test(message), false, "no value in the message");
    assert.equal(message.includes(API_KEY) || message.includes(NORTH_KEY), false);
  }
  // Alderley alone is unaffected by a broken second laboratory only when that laboratory is wholly absent.
  assert.deepEqual(Object.keys(readLabOrderConfig(ENV, LABS)), ["alderley"]);
  // Integrations: a placeholder secret makes the laboratory absent (closed), never open; an invalid IP list refuses start even without a secret.
  assert.deepEqual(Object.keys(readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET, NORTHLAB_WEBHOOK_SECRET: "replace_me" }, LABS)), ["alderley"]);
  assert.throws(() => readLabIntegrations({ NORTHLAB_CALLBACK_IPS: "10.0.0.1,not-an-ip" }, LABS), { message: "NORTHLAB_CALLBACK_IPS must list IPv4 addresses." });
  const integrations = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET, NORTHLAB_WEBHOOK_SECRET: `${SECRET}-north`, NORTHLAB_CALLBACK_IPS: "10.0.0.1" }, LABS);
  assert.equal(integrations.northlab.secret, `${SECRET}-north`); assert.deepEqual(integrations.alderley.allowedIps, []);
});

test("LAB-07 QA: the sender confines keys, survives a bad transport and bounds every answer (F3 fixed)", async () => {
  const config = readLabOrderConfig(ENV2, LABS);
  let thrown = null;
  try { createOrderSender({ config }); } catch (error) { thrown = error; }
  assert.match(thrown.message, /northlab/); assert.equal(thrown.message.includes(NORTH_KEY), false);
  // A transport missing one function is no transport.
  assert.throws(() => createOrderSender({ config, transports: { ...ORDER_TRANSPORTS, northlab: { payload: () => ({}), request: () => ({}) } } }), /northlab/);
  const calls = [];
  const make = (classify, request = northTransport.request) => createOrderSender({ config, timeoutMs: 500,
    transports: { ...ORDER_TRANSPORTS, northlab: { ...northTransport, classify, request } },
    fetchImpl: async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify({ detail: "north says no", echo: JSON.parse(init.body) }), { status: 422 }); } });
  const payload = { id: "IMUNTH-ABCDEFGHJKLM", tests: ["FERR"], subject: { given: "Synthetic", family: "A", sex: "female", born: "1994-03-12" }, collected: "2026-11-04T08:00:00Z" };
  // Nothing on the sender exposes a key; an unknown laboratory is a retry answer with no call.
  const sender = make(northTransport.classify);
  assert.equal(JSON.stringify(sender).includes(NORTH_KEY) || JSON.stringify(sender).includes(API_KEY), false);
  assert.deepEqual(await sender.send("eurofins", payload), { outcome: "retry", status: null, message: "Laboratory ordering is not configured." });
  assert.equal(calls.length, 0);
  assert.throws(() => sender.payload("eurofins", {}), /not configured/);
  assert.equal(sender.samplePrefix("eurofins"), null);
  // classify returning a bad shape, throwing, or a request builder throwing: all retry, no throw escapes, no key in the answer.
  assert.deepEqual(await make(() => ({ outcome: "ordered" })).send("northlab", payload), { outcome: "retry", status: 422, message: "The laboratory's answer could not be read." });
  assert.deepEqual(await make(() => null).send("northlab", payload), { outcome: "retry", status: 422, message: "The laboratory's answer could not be read." });
  const threw = await make(() => { throw new Error(`boom ${NORTH_KEY}`); }).send("northlab", payload);
  assert.deepEqual(threw, { outcome: "retry", status: null, message: "The laboratory could not be reached." }, "(N1) a throwing classify is reported as unreachable");
  assert.deepEqual(await make(northTransport.classify, () => { throw new Error("no request"); }).send("northlab", payload), { outcome: "retry", status: null, message: "The laboratory could not be reached." });
  assert.equal(calls.filter(call => call.url === NORTH_URL).length, 3);
  for (const call of calls) assert.equal(JSON.stringify(call.init.body).includes(NORTH_KEY), false, "key never in a body");
  // (F3, fixed) The sender bounds every answer: a non-string message becomes empty, an over-long one is cut to 200 printable
  // characters, status must be an integer and vendorSampleId a short string; a transport cannot echo the vendor's body.
  const echoed = await make((status, body) => ({ outcome: "rejected", status, message: body })).send("northlab", payload);
  assert.deepEqual(echoed, { outcome: "rejected", status: 422, message: "" });
  const long = await make((status) => ({ outcome: "rejected", status: "422", message: `${"x".repeat(10000)}\u0007` })).send("northlab", payload);
  assert.deepEqual(long, { outcome: "rejected", status: 422, message: "x".repeat(200) });
  const accepted = await make(() => ({ outcome: "accepted", status: 200, message: "ok", vendorSampleId: { id: NORTH_KEY } })).send("northlab", payload);
  assert.deepEqual(accepted, { outcome: "accepted", status: 200, message: "ok", vendorSampleId: null });
  // Alderley's own transport still bounds its message (unchanged LAB-06 behaviour).
  assert.equal(ORDER_TRANSPORTS.alderley.classify(422, { message: `${"y".repeat(300)}\u0007` }).message.length, 200);
});

test("LAB-07 QA: policies per laboratory, in isolation and composed", () => {
  const own = createOwnOrderPolicies({ profileCollection: "athleteProfiles", labIds: ["alderley", "northlab"] });
  const athlete = { role: "client", subjectId: "principal-a", capabilities: ["blood.order"] };
  const placeCtx = { operation: "lab.order.place", principalId: "principal-a", records: [] };
  const ev = (action, resource) => ({ action, resource });
  const insert = id => own["lab.order.place"]({ actor: athlete, event: ev("insert", { collection: "orders", id }), context: placeCtx });
  assert.equal(insert("order:northlab:X"), true); assert.equal(insert("order:alderley:X"), true);
  assert.equal(insert("order:eurofins:X"), false); assert.equal(insert("order:northlabx:X"), false); assert.equal(insert("order:northlab"), false);
  assert.equal(insert("order:Northlab:X"), false);
  assert.throws(() => createOwnOrderPolicies({ profileCollection: "athleteProfiles", labIds: [] }), /Invalid order policy/);
  assert.throws(() => createOwnOrderPolicies({ profileCollection: "athleteProfiles", labIds: ["Bad"] }), /Invalid order policy/);
  assert.throws(() => createOwnOrderPolicies({ profileCollection: "athleteProfiles" }), /Invalid order policy/);
  // Dispatch: a northlab principal cannot read, update or insert alderley records, and vice versa, under either laboratory's policy.
  const dispatch = { alderley: createLabOrderDispatchPolicy({ labId: "alderley" }), northlab: createLabOrderDispatchPolicy({ labId: "northlab" }) };
  const ingest = { alderley: createLabIngestPolicies({ labId: "alderley" }), northlab: createLabIngestPolicies({ labId: "northlab" }) };
  const actor = labId => ({ kind: "service", serviceId: "lab-orders", capability: "lab.order", integrationId: labId, labId });
  const sctx = labId => ({ operation: "lab.order.dispatch", principalId: `integration:${labId}`, records: [] });
  for (const [me, other] of [["northlab", "alderley"], ["alderley", "northlab"]]) {
    for (const [action, resource] of [["read", { collection: "orders", id: `order:${other}:X` }], ["update", { collection: "orders", id: `order:${other}:X` }],
      ["insert", { collection: "rawPayloads", id: `raw:${other}:order:X:1` }], ["insert", { collection: "rawPayloads", id: `raw:${other}:order:X:1:ack` }]]) {
      assert.equal(dispatch[me]["lab.order.dispatch"]({ actor: actor(me), event: ev(action, resource), context: sctx(me) }), false, `${me} policy, ${action} ${resource.id}`);
      assert.equal(dispatch[other]["lab.order.dispatch"]({ actor: actor(me), event: ev(action, resource), context: sctx(me) }), false, `${other} policy, ${me} actor`);
    }
    assert.equal(dispatch[me]["lab.order.dispatch"]({ actor: actor(me), event: ev("update", { collection: "orders", id: `order:${me}:X` }), context: sctx(me) }), true);
    assert.equal(ingest[other]["lab.ingest.results"]({ actor: { ...actor(me), serviceId: "lab-ingress", capability: "lab.ingest" }, event: ev("begin"), context: { operation: "lab.ingest.results", principalId: `integration:${me}` } }), false);
  }
  // Composition as application.mjs:36-45 does it (a copy; the function is not exported). The policy that answers is the actor's
  // laboratory's; an actor whose laboratory contributed nothing is refused. With a shared integrationId (F1) the actor's labId
  // still selects the policy, so records stay confined even though the fence and audit principal are shared.
  const byOperation = new Map();
  for (const { labId, policies } of [{ labId: "alderley", policies: dispatch.alderley }, { labId: "northlab", policies: dispatch.northlab }, { labId: "alderley", policies: ingest.alderley }]) {
    for (const [name, policy] of Object.entries(policies)) { if (!byOperation.has(name)) byOperation.set(name, new Map()); byOperation.get(name).set(labId, policy); }
  }
  const composed = Object.fromEntries([...byOperation].map(([name, labs]) => [name, input => { const policy = labs.get(input?.actor?.labId); return policy ? policy(input) : false; }]));
  assert.deepEqual(Object.keys(composed).sort(), ["lab.ingest.results", "lab.ingest.status", "lab.order.dispatch"]);
  assert.equal(composed["lab.order.dispatch"]({ actor: actor("northlab"), event: ev("read", { collection: "orders", id: "order:alderley:X" }), context: sctx("northlab") }), false);
  assert.equal(composed["lab.order.dispatch"]({ actor: actor("northlab"), event: ev("read", { collection: "orders", id: "order:northlab:X" }), context: sctx("northlab") }), true);
  assert.equal(composed["lab.order.dispatch"]({ actor: actor("eurofins"), event: ev("begin"), context: sctx("eurofins") }), false);
  assert.equal(composed["lab.order.dispatch"]({ actor: { ...actor("northlab"), labId: undefined }, event: ev("begin"), context: sctx("northlab") }), false);
  assert.equal(composed["lab.ingest.results"]({ actor: { ...actor("northlab"), capability: "lab.ingest" }, event: ev("begin"), context: { operation: "lab.ingest.results", principalId: "integration:northlab" } }), false, "northlab has no ingest policy, so it is refused rather than given alderley's");
  assert.equal(composed["lab.order.dispatch"]({ actor: { ...actor("northlab"), integrationId: "alderley" }, event: ev("read", { collection: "orders", id: "order:alderley:X" }), context: sctx("alderley") }), false, "shared principal, northlab actor: still refused alderley records");
});

test("LAB-07 QA: catalogue and body validation", () => {
  assert.throws(() => orderablePanels({}), /Invalid order catalogue/);
  assert.throws(() => orderablePanels({ ...ORDER_CATALOG, Northern: { panelName: "Northern", testPanelCode: "FERR" } }), /Invalid order catalogue/, "no laboratory");
  assert.throws(() => orderablePanels({ ...ORDER_CATALOG, Northern: { panelName: "North", labId: "northlab", testPanelCode: "FERR" } }), /Invalid order catalogue/, "name mismatch");
  assert.throws(() => orderablePanels({ ...ORDER_CATALOG, Northern: { panelName: "Northern", labId: "Northlab", testPanelCode: "FERR" } }), /Invalid order catalogue/, "bad lab id");
  assert.deepEqual([...orderablePanels(CATALOG2)].sort(), ["Northern", "PerformanceBaseline", "PowerForm", "ProEdge", "StrongState"]); // PerformanceBaseline added 10 November
  assert.throws(() => validateOrderPlace({ panel: "Northern", idempotencyKey: randomUUID() }), /invalid|body/i, "the default shape does not know the second laboratory's panel");
  assert.equal(validateOrderPlace({ panel: "Northern", idempotencyKey: randomUUID() }, { panels: orderablePanels(CATALOG2) }).panel, "Northern");
  assert.throws(() => validateOrderPlace({ panel: "__proto__", idempotencyKey: randomUUID() }, { panels: orderablePanels(CATALOG2) }));
  assert.throws(() => validateOrderPlace({ panel: "constructor", idempotencyKey: randomUUID() }, { panels: orderablePanels(CATALOG2) }));
});

test("LAB-07 QA: substitute transports and catalogue are refused outside local tests", () => {
  const sender = { send() {}, labIds: () => ["alderley"], payload() {}, integrationId: () => "alderley", configured: () => true, samplePrefix: () => "IMUSYN" };
  const authority = { withTransaction() {} };
  const base = { source: { mode: "production", environment: "synthetic" }, profile: { collection: "athleteProfiles" } };
  assert.throws(() => createApplicationSession({ ...base, orders: { authority, sender, catalog: CATALOG2 } }), /AUTHENTICATION_UNAVAILABLE/);
  assert.throws(() => createApplicationSession({ ...base, orders: { authority, sender, transports: TRANSPORTS } }), /AUTHENTICATION_UNAVAILABLE/, "no such key at this layer");
  assert.throws(() => createApplicationSession({ ...base, orders: { authority, sender: { send() {} } } }), /AUTHENTICATION_UNAVAILABLE/, "a sender without labIds is refused");
  const config = readLabOrderConfig(ENV2, LABS);
  for (const orders of [{ config, catalog: CATALOG2 }, { config, transports: TRANSPORTS }, { config, fetchImpl: async () => null }]) {
    assert.throws(() => createApplicationServer({ session: { source: { mode: "production" }, budgets: { requestMs: 1000 }, lab: { orders } } }), /only accepted in local tests/);
  }
});

test("LAB-07 QA probes over HTTP", { timeout: 300000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const integrations = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET }, LABS);
  const calls = [];
  const queue = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, headers: { ...init.headers }, body });
    const next = queue.shift();
    if (next?.throw) throw new Error("synthetic network failure");
    if (next) return new Response(next.body === undefined ? "" : JSON.stringify(next.body), { status: next.status });
    if (url === NORTH_URL) return new Response(JSON.stringify({ id: body.id }), { status: 200 });
    return new Response(JSON.stringify({ status: 201, message: "Order created succesfully", sampleID: body.sampleID }), { status: 201 });
  };
  const open = (config, { transports = TRANSPORTS, catalog = CATALOG2, labIntegrations = integrations } = {}) =>
    fixture.open({ profile: { collection: "athleteProfiles" }, blood: true, lab: { integrations: labIntegrations, orders: { config, fetchImpl, transports, catalog } } });
  const place = (app, token, body, client = "principal-a") => app.request({ method: "POST", token, path: `/clients/${client}/orders`, body: JSON.stringify(body) });
  const list = (app, token, client = "principal-a") => app.request({ token, path: `/clients/${client}/orders` });
  const count = async (table, where = "true") => (await store.admin.query(`SELECT count(*)::int AS count FROM imulab_private.${table} WHERE ${where}`)).rows[0].count;
  const stored = async id => (await store.admin.query("SELECT data FROM imulab_private.orders WHERE environment='synthetic' AND id=$1", [id])).rows[0]?.data;
  const principalsFor = async orderId => (await store.admin.query("SELECT DISTINCT principal_id FROM imulab_private.operations WHERE operation='lab.order.dispatch' AND fingerprint=$1",
    [fingerprint({ operation: "lab.order.dispatch", orderId })])).rows.map(row => row.principal_id);
  const expireBackoff = id => store.admin.query(`UPDATE imulab_private.orders SET data = jsonb_set(data, '{submission,notBefore}', '"2020-01-01T00:00:00.000Z"') || jsonb_build_object('revision', revision + 1), revision = revision + 1 WHERE id=$1`, [id]);
  const female = { dateOfBirthIso: "1994-03-12", biologicalSex: "female", primarySport: "running" };
  const setProfile = (id, profile) => store.admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic',$1,$2)",
    [id, { id, clientId: id, profile, updatedAt: "2026-02-01T00:00:00Z" }]);
  const fence = (id, enabled) => store.admin.query("UPDATE imulab_private.fences SET enabled = $2 WHERE environment='synthetic' AND id=$1", [id, enabled]);

  async function seed() {
    const input = await fixture.reset();
    calls.length = 0; queue.length = 0;
    await store.admin.query(`TRUNCATE imulab_private.patients, imulab_private.orders, imulab_private.samples, imulab_private.marker_results,
      imulab_private.raw_payloads, imulab_private.lab_quarantine, imulab_private.inbox, imulab_private.inbox_collisions, imulab_private.athlete_profiles CASCADE`);
    await store.admin.query(`INSERT INTO imulab_private.fences(environment, id) VALUES ('synthetic', 'integration:alderley'), ('synthetic', 'integration:northlab') ON CONFLICT (environment, id) DO UPDATE SET enabled = true`);
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','blood.read'), ('synthetic','principal-a','blood.order')");
    await setProfile("principal-a", female);
    return input;
  }
  // A second athlete, seeded the way the author's cross-athlete test does it.
  async function secondAthlete(input) {
    const subject = randomUUID(); const approvalId = randomUUID();
    await store.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-b',$1)", [{ id: "principal-b", displayName: "Synthetic B" }]);
    await store.admin.query(`INSERT INTO imulab_private.identity_bootstraps (environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
      VALUES ('synthetic',$1,'principal-b',$2,$3,'client-b','client','synthetic-approver',clock_timestamp())`, [approvalId, store.source.issuer, subject]);
    await store.bootstrap().bind({ approvalId, requestId: randomUUID() });
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-b','blood.order'), ('synthetic','principal-b','blood.read')");
    await setProfile("principal-b", female);
    return store.token(input.started, { sub: subject, session_id: randomUUID() });
  }
  const activate = async (app, token) => { const response = await app.request({ method: "POST", token, body: "{}" }); assert.equal(response.status, 200, response.text); };
  const probe = (name, work) => suite.test(name, async () => {
    const input = await seed();
    await work(input);
    assert.deepEqual(networkAttempts, []);
    const sql = JSON.stringify(store.state.sql);
    assert.equal(sql.includes(API_KEY) || sql.includes(NORTH_KEY), false, "no key in any SQL");
  });
  suite.after(() => fixture.dispose());

  await probe("M1 each laboratory's dispatch runs as its own principal; Alderley's wire format is unchanged beside a second laboratory; no key crosses", async input => {
    const token = input.request.token; const app = await open(readLabOrderConfig(ENV2, LABS));
    await activate(app, token);
    const north = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID(), sampleTakenAt: "2026-11-04T08:00:00Z" });
    assert.equal(north.status, 201, north.text); assert.equal(north.body.state, "ordered");
    const alderley = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID(), sampleTakenAt: "2026-11-04T08:00:00Z" });
    assert.equal(alderley.status, 201, alderley.text); assert.equal(alderley.body.state, "ordered");
    assert.equal(calls.length, 2);
    const [northCall, alderleyCall] = calls;
    assert.equal(alderleyCall.url, ORDERS_URL);
    assert.deepEqual(Object.keys(alderleyCall.headers).sort(), ["accept", "content-type", "x-api-key"]);
    assert.equal(alderleyCall.headers["x-api-key"], API_KEY); assert.equal(alderleyCall.headers["content-type"], "application/json");
    assert.deepEqual(alderleyCall.body, { sampleID: alderley.body.externalSampleId, testPanel: "AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1", firstName: "Synthetic", lastName: "A", Gender: "F", DOB: "12/03/1994", sampleTaken: "2026-11-04T08:00:00Z" });
    assert.equal(JSON.stringify(alderleyCall).includes(NORTH_KEY), false); assert.equal(JSON.stringify(northCall).includes(API_KEY), false);
    assert.equal(JSON.stringify(northCall.headers).includes("x-api-key"), false);
    // The dispatch receipts prove which principal acted on which order.
    assert.deepEqual(await principalsFor(north.body.id), ["integration:northlab"]);
    assert.deepEqual(await principalsFor(alderley.body.id), ["integration:alderley"]);
    assert.equal(await count("raw_payloads", "id LIKE 'raw:northlab:order:%' AND data ->> 'labId' = 'northlab'"), 2);
    assert.equal(await count("raw_payloads", "id LIKE 'raw:alderley:order:%' AND data ->> 'labId' = 'alderley'"), 2);
    assert.equal(await count("orders", "lab_id = 'northlab' AND accession_id LIKE 'IMUNTH-%'"), 1);
    assert.equal(await count("orders", "lab_id = 'alderley' AND accession_id LIKE 'IMUSYN-%'"), 1);
    // No key, no patient field and no vendor body in any response or receipt.
    const listed = await list(app, token);
    assert.equal(listed.status, 200); assert.equal(/Synthetic|1994|"F"|key-/.test(listed.text), false);
    assert.equal(await count("operations", `operation LIKE 'lab.order%' AND (result::text LIKE '%${NORTH_KEY}%' OR result::text LIKE '%${API_KEY}%' OR result::text LIKE '%1994-03-12%')`), 0);
    // northlab has no ingest integration here (orders only); ordering for it still works, and its callback route is closed.
    const callback = await app.request({ method: "POST", path: "/integrations/northlab/webhooks/results", body: "{}", headers: { "x-lab-webhook-secret": SECRET } });
    assert.ok([404, 503].includes(callback.status), callback.text);
    await app.close();
  });

  await probe("M2 (claim check) a closed northlab fence stops northlab only: another athlete still orders from Alderley meanwhile", async input => {
    const token = input.request.token; const tokenB = await secondAthlete(input);
    await fence("integration:northlab", false);
    const app = await open(readLabOrderConfig(ENV2, LABS));
    await activate(app, token); await activate(app, tokenB);
    const north = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(north.status, 201, north.text); assert.equal(north.body.state, "pending"); assert.equal(calls.length, 0);
    const alderley = await place(app, tokenB, { panel: "ProEdge", idempotencyKey: randomUUID() }, "principal-b");
    assert.equal(alderley.status, 201, alderley.text); assert.equal(alderley.body.state, "ordered");
    assert.equal(calls.length, 1); assert.equal(calls[0].url, ORDERS_URL);
    assert.deepEqual(await principalsFor(alderley.body.id), ["integration:alderley"]);
    assert.deepEqual(await principalsFor(north.body.id), [], "nothing was committed as northlab behind its closed fence");
    // The list of athlete A does not resend north while its fence is closed, and never calls Alderley for it.
    await expireBackoff(north.body.id);
    assert.equal((await list(app, token)).body.find(order => order.id === north.body.id).state, "pending"); assert.equal(calls.length, 1);
    await fence("integration:northlab", true);
    assert.equal((await list(app, token)).body.find(order => order.id === north.body.id).state, "ordered"); assert.equal(calls.length, 2); assert.equal(calls[1].url, NORTH_URL);
    await app.close();
  });

  await probe("M3 (F1, fixed) two laboratories cannot share one integration principal; closing Alderley's fence leaves northlab ordering", async input => {
    const token = input.request.token;
    assert.throws(() => readLabOrderConfig(ENV2, [...KNOWN_LABS, { ...NORTH, integrationId: "alderley" }]), /Invalid laboratory table/);
    await fence("integration:alderley", false);
    const app = await open(readLabOrderConfig(ENV2, LABS));
    await activate(app, token);
    const north = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(north.status, 201, north.text); assert.equal(north.body.state, "ordered"); assert.equal(calls.length, 1, "northlab's own fence is open and Alderley's closed fence does not touch it");
    assert.deepEqual(await principalsFor(north.body.id), ["integration:northlab"]);
    await fence("integration:alderley", true);
    await app.close();
  });

  await probe("M4 (F4) a laboratory removed from configuration leaves its open order 'waiting to send' for ever and blocks the athlete", async input => {
    const token = input.request.token;
    let app = await open(readLabOrderConfig(ENV2, LABS));
    await activate(app, token);
    queue.push({ status: 503, body: null });
    const north = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(north.body.state, "pending"); assert.equal(calls.length, 1);
    await app.close();
    // Restart with northlab no longer configured for orders. The order is listed truthfully as its stored state, never dispatched.
    app = await open(readLabOrderConfig(ENV, LABS));
    await activate(app, token);
    await expireBackoff(north.body.id);
    const listed = await list(app, token);
    assert.equal(listed.status, 200); assert.deepEqual(listed.body.map(order => [order.id, order.labId, order.state, order.message]), [[north.body.id, "northlab", "pending", "Waiting to send to the laboratory."]]);
    assert.equal(calls.length, 1, "not dispatched: no sender for its laboratory");
    assert.equal(await count("operations", "operation = 'lab.order.dispatch'"), 2, "no new dispatch receipt");
    // Its panel cannot be ordered (503, nothing stored) and any other panel is blocked by the open order, with no route to cancel.
    const refused = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(refused.status, 503); assert.equal(refused.body.error.code, "CAPABILITY_UNAVAILABLE");
    const blocked = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() });
    assert.equal(blocked.status, 409); assert.equal(blocked.body.error.code, "ORDER_IN_PROGRESS");
    assert.equal(await count("orders"), 1);
    await app.close();
  });

  await probe("M5 an unconfigured laboratory's panel and an unknown panel leave nothing behind", async input => {
    const token = input.request.token; const app = await open(readLabOrderConfig(ENV, LABS));
    await activate(app, token);
    const before = { operations: await count("operations"), audit: await count("audit") };
    const unconfigured = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(unconfigured.status, 503); assert.equal(unconfigured.body.error.code, "CAPABILITY_UNAVAILABLE");
    const unknown = await place(app, token, { panel: "Eurofins Basic", idempotencyKey: randomUUID() });
    assert.equal(unknown.status, 400); assert.equal(unknown.body.error.code, "VALIDATION_FAILED");
    assert.equal(await count("orders"), 0); assert.equal(calls.length, 0);
    assert.equal(await count("operations"), before.operations, "no transaction was opened"); assert.equal(await count("audit"), before.audit);
    // With the shipped catalogue only, the second laboratory's panel is simply unknown (400), even if that laboratory is configured.
    const shipped = await open(readLabOrderConfig(ENV2, LABS), { catalog: ORDER_CATALOG });
    assert.equal((await place(shipped, token, { panel: "Northern", idempotencyKey: randomUUID() })).status, 400);
    await shipped.close(); await app.close();
  });

  await probe("M6 (N2) order records whose identifier and labId disagree are hidden from the athlete but still count as an open order", async input => {
    const token = input.request.token; const app = await open(readLabOrderConfig(ENV2, LABS));
    await activate(app, token);
    const base = { clientId: "principal-a", patientId: null, panelName: "ProEdge", testPanelCode: "FERR", price: 0, status: "pending", createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z",
      patient: { firstName: "Synthetic", lastName: "A", sex: "F", dateOfBirth: "1994-03-12" }, sampleTakenAt: "2026-11-01T00:00:00Z", idempotencyKey: randomUUID(),
      submission: { state: "pending", attempts: 0, leaseUntil: null, notBefore: null, lastAttemptAt: null, lastOutcome: null } };
    // None of these can be written through the API (the place policy admits only `order:<configured lab>:` and the code builds id and labId from one value).
    const crafted = [["order:alderley:IMUSYN-AAAAAAAAAAAA", "northlab", "IMUSYN-AAAAAAAAAAAA"], ["order:ALDERLEY:IMUSYN-BBBBBBBBBBBB", "alderley", "IMUSYN-BBBBBBBBBBBB"],
      ["legacy-ord-1", "alderley", "IMUSYN-CCCCCCCCCCCC"], ["order:alderley", "alderley", "IMUSYN-DDDDDDDDDDDD"]];
    for (const [id, labId, externalSampleId] of crafted) {
      await store.admin.query("INSERT INTO imulab_private.orders(environment,id,data) VALUES ('synthetic',$1,$2)", [id, { ...base, id, labId, externalSampleId }]);
    }
    const listed = await list(app, token);
    assert.equal(listed.status, 200); assert.deepEqual(listed.body, [], "all four are filtered out of the view");
    assert.equal(calls.length, 0, "none was dispatched as any laboratory");
    const blocked = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() });
    assert.equal(blocked.status, 409); assert.equal(blocked.body.error.code, "ORDER_IN_PROGRESS", "yet the invisible records block a new order");
    await app.close();
  });

  await probe("M7 (F3 over HTTP, fixed) a transport whose classify echoes the vendor body cannot put patient data into the response or the record", async input => {
    const token = input.request.token;
    const echoing = { ...northTransport, classify: (status, body) => status === 422 ? { outcome: "rejected", status, message: body } : northTransport.classify(status, body) };
    const app = await open(readLabOrderConfig(ENV2, LABS), { transports: { ...ORDER_TRANSPORTS, northlab: echoing } });
    await activate(app, token);
    queue.push({ status: 422, body: { detail: "rejected", received: { subject: { given: "Synthetic", born: "1994-03-12" } } } });
    const north = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(north.status, 201, north.text); assert.equal(north.body.state, "failed");
    assert.equal(north.body.detail, "", "the echoed body is reduced to an empty message");
    assert.equal(/1994|Synthetic/.test(north.text), false);
    assert.equal((await stored(north.body.id)).submission.lastOutcome.message, "");
    assert.equal(await count("raw_payloads", "data -> 'payload' -> 'message' -> 'received' IS NOT NULL"), 0, "nothing echoed into the order_ack raw record");
    await app.close();
  });

  await probe("M8 a configured laboratory with no ingest integration and one with no order configuration are each refused on the side they lack", async input => {
    const token = input.request.token;
    // northlab: orders yes, ingest no (M1). alderley: ingest yes, orders no here.
    const config = readLabOrderConfig({ NORTHLAB_ORDERS_URL: NORTH_URL, NORTHLAB_API_KEY: NORTH_KEY, NORTHLAB_SAMPLE_PREFIX: "IMUNTH" }, LABS);
    assert.deepEqual(Object.keys(config), ["northlab"]);
    const app = await open(config);
    await activate(app, token);
    const alderley = await place(app, token, { panel: "ProEdge", idempotencyKey: randomUUID() });
    assert.equal(alderley.status, 503); assert.equal(alderley.body.error.code, "CAPABILITY_UNAVAILABLE");
    const north = await place(app, token, { panel: "Northern", idempotencyKey: randomUUID() });
    assert.equal(north.status, 201, north.text); assert.equal(north.body.state, "ordered");
    assert.deepEqual(await principalsFor(north.body.id), ["integration:northlab"]);
    assert.equal(await count("orders"), 1); assert.equal(calls.length, 1); assert.equal(calls[0].url, NORTH_URL);
    await app.close();
  });
});
