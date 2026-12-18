import { networkAttempts } from "../../core/sessions/http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { httpFixture } from "../../core/sessions/application-http-fixture.mjs";
import { readLabIntegrations } from "../../../src/lab/config.mjs";
import { readLabOrderConfig, orderPayload } from "../../../src/lab/orderTransport.mjs";
import { ORDER_CATALOG, ORDERABLE_PANELS, PERFORMANCE_BASELINE_CODES, catalogEntry } from "../../../src/lab/orderCatalog.mjs";
import { alderleyAdapter, ALDERLEY_MARKER_MAP } from "../../../src/lab/adapters/alderley.mjs";
import { MARKER_DEFINITIONS, displayNameForMarker, getMarkerDefinition, resolveMarkerKey } from "../../../src/lab/markerCatalog.mjs";
import { buildPerformanceBaselinePayloads } from "../../../src/lab/performanceBaselineSeed.mjs";
import { validateOrderPlace, orderablePanels } from "../../../src/validation/orderPlace.mjs";
import { createOwnOrderPolicies } from "../../../src/auth/orderPolicy.mjs";
import { requireText } from "../../../src/persistence/records.mjs";
import { panelFromRecords } from "../../../src/lab/project.mjs";
import { run } from "../first-order/first-synthetic-order.mjs";

// Independent QA probes for the 10 November candidates 7162385 (APOB, ZN, CU) and b58f6ff (PerformanceBaseline
// panel). They assert OBSERVED behaviour, including the defects, so a fix flips the matching assertion; each
// defect probe names its finding in docs/release/LAB08_CODES_PANEL_QA_REVIEW_20261110.md.

const SECRET = "synthetic-callback-secret-0123456789-abcdefghijklmnop";
const API_KEY = "synthetic-order-key-0123456789abcdef";
const ORDERS_URL = "https://orders.synthetic.invalid/dev/orders/imulab";
const ENV = { ALDERLEY_ORDERS_URL: ORDERS_URL, ALDERLEY_API_KEY: API_KEY, ALDERLEY_SAMPLE_PREFIX: "IMUSYN" };
const PATIENT = { firstName: "IMULAB", lastName: "SYNTHETIC", sex: "F", dateOfBirth: "1990-01-01" };
const NEW = [["APOB", "apob", "Apolipoprotein B"], ["ZN", "zinc", "Zinc"], ["CU", "copper", "Copper"]];
const PANEL_288 = catalogEntry("PerformanceBaseline").testPanelCode;
const UNCHANGED = {
  ProEdge: "AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1",
  StrongState: "FERR+VITD+ALT+ALP+GGT+HBA1+HDL+LDL+CHOL+TRIG",
  PowerForm: "AB12+B12+ALT+ALP+ALB+GGT+HBA1",
};

test("LAB-08 QA: the three definitions follow the catalogue shape and the catalogue stays collision free", () => {
  const systems = new Set(MARKER_DEFINITIONS.map(def => def.system));
  for (const [, key, name] of NEW) {
    const def = getMarkerDefinition(key);
    assert.deepEqual(Object.keys(def).sort(), ["aliases", "key", "name", "system"]);
    assert.equal(def.name, name);
    assert.ok(systems.has(def.system));
  }
  assert.equal(getMarkerDefinition("apob").system, "Cardiovascular Health & Cholesterol");
  assert.equal(getMarkerDefinition("zinc").system, "Vitamin & Nutrient Status");
  assert.equal(getMarkerDefinition("copper").system, "Vitamin & Nutrient Status");
  assert.equal(MARKER_DEFINITIONS.length, 70, "67 before 7162385 plus three");
  // No key, name or alias resolves to two different markers (the alias map silently overwrites otherwise).
  const seen = new Map();
  for (const def of MARKER_DEFINITIONS) {
    for (const term of [def.key, def.name.toLowerCase(), ...def.aliases]) {
      assert.ok(!seen.has(term) || seen.get(term) === def.key, `"${term}" claimed by ${seen.get(term)} and ${def.key}`);
      seen.set(term, def.key);
    }
  }
  // (N3) Every adapter row maps to a catalogue key and no lab code appears twice: a later duplicate would be inert.
  assert.deepEqual(ALDERLEY_MARKER_MAP.filter(row => !getMarkerDefinition(row.markerKey)), []);
  assert.equal(new Set(ALDERLEY_MARKER_MAP.map(row => row.labCode)).size, ALDERLEY_MARKER_MAP.length, 72);
  assert.equal(resolveMarkerKey("Apolipoprotein B"), "apob");
  assert.equal(resolveMarkerKey("apo b"), "apob");
  assert.equal(resolveMarkerKey("Zinc"), "zinc");
  assert.equal(resolveMarkerKey("Copper"), "copper");
});

test("LAB-08 QA: the lab code wins over the name, and nonnumeric results for the new markers persist as null with their range", () => {
  const [ingest] = alderleyAdapter.parseResults({ sampleID: "IMUSYN-QAPROBE22222", biomarkerResults: [
    { biomarkerId: "ZN", biomarkerName: "Magnesium", result: "14.2", unit: "µmol/L", interpretation: "N", interpretationRule: "11.0 - 18.0" },
    { biomarkerId: " cu ", biomarkerName: "", result: "<0.3", unit: "µmol/L", interpretation: "", interpretationRule: "11.0 - 22.0" },
    { biomarkerId: "APOB", biomarkerName: "Apo B", result: "NAS", unit: "g/L", interpretation: "", interpretationRule: "<1.30" },
    { biomarkerId: "XX1", biomarkerName: "Zinc", result: "1", unit: "u", interpretation: "N", interpretationRule: "" },
  ] });
  assert.deepEqual(ingest.markers.map(m => [m.markerKey, m.sourceAnalyteCode, m.valueNumeric, m.status, m.referenceRange]), [
    ["zinc", "ZN", 14.2, "optimal", "11.0 - 18.0"],
    ["copper", " cu ", null, "borderline", "11.0 - 22.0"],
    ["apob", "APOB", null, "borderline", "<1.30"],
    ["zinc", "XX1", 1, "optimal", undefined],
  ]);
  // Client-facing projection: catalogue display name, nonnumeric is null never zero, raw text kept.
  const sample = { id: "s1", clientId: "c1", panelName: "PerformanceBaseline", currentObservationIds: ["o1", "o2"], labId: "alderley" };
  const rows = [
    { id: "o1", markerKey: "apob", name: "Apo B", valueRaw: "NAS", valueNumeric: null, unit: "g/L", status: "borderline", referenceRange: "<1.30" },
    { id: "o2", markerKey: "copper", name: "", valueRaw: "16.8", valueNumeric: 16.8, unit: "µmol/L", status: "optimal", referenceRange: "11.0 - 22.0" },
  ];
  const panel = panelFromRecords(sample, rows);
  assert.deepEqual(panel.markers.map(m => [m.key, m.name, m.value, m.numeric, m.rawResult, m.referenceRange]),
    [["apob", "Apolipoprotein B", null, false, "NAS", "<1.30"], ["copper", "Copper", 16.8, true, "16.8", "11.0 - 22.0"]]);
  assert.equal(displayNameForMarker("zinc", "x"), "Zinc");
  // (N1) Before 7162385 the name fallback already produced "zinc" and "copper"; only ApoB changes key, from the
  // name-derived "apolipoprotein_b" to "apob". No persisted ApoB observation exists in this evaluation copy.
  assert.equal(resolveMarkerKey("Apolipoprotein B"), "apob");
});

test("LAB-08 QA: the 288-character panel passes every validator on the reviewed order path and the first-order tool; other panels are unchanged", async () => {
  assert.equal(PANEL_288.length, 288);
  assert.equal(PERFORMANCE_BASELINE_CODES.length, 65);
  assert.equal(new Set(PERFORMANCE_BASELINE_CODES).size, 65);
  assert.ok(Object.isFrozen(PERFORMANCE_BASELINE_CODES) && Object.isFrozen(ORDER_CATALOG.PerformanceBaseline));
  assert.deepEqual(ORDERABLE_PANELS, ["PerformanceBaseline", "ProEdge", "StrongState", "PowerForm"]);
  for (const [name, code] of Object.entries(UNCHANGED)) assert.equal(catalogEntry(name).testPanelCode, code, `${name} byte-identical`);
  // Every panel code is a known Alderley code; every seed code of the full baseline is in the panel in seed order.
  const known = new Set(ALDERLEY_MARKER_MAP.map(row => row.labCode));
  assert.deepEqual(PERFORMANCE_BASELINE_CODES.filter(code => !known.has(code)), []);
  const full = buildPerformanceBaselinePayloads().find(p => p.sampleID === "IMUDEMOPE0003");
  assert.deepEqual(full.biomarkerResults.map(row => row.biomarkerId), [...PERFORMANCE_BASELINE_CODES]);
  // Validators: panel name enum, outbound grammar (1 to 500 of [A-Z0-9+]), record text bound (512).
  assert.deepEqual(orderablePanels(ORDER_CATALOG), ORDERABLE_PANELS);
  assert.equal(validateOrderPlace({ panel: "PerformanceBaseline", idempotencyKey: randomUUID() }).panel, "PerformanceBaseline");
  const payload = orderPayload({ externalSampleId: "IMUSYN-QAPROBE22222", testPanelCode: PANEL_288, patient: PATIENT, sampleTakenAt: "2026-11-10T09:00:00Z" });
  assert.equal(payload.testPanel, PANEL_288, "not truncated or altered");
  assert.deepEqual(Object.keys(payload), ["sampleID", "testPanel", "firstName", "lastName", "Gender", "DOB", "sampleTaken"]);
  assert.equal(requireText(PANEL_288), PANEL_288);
  const at = n => Array.from({ length: n }, () => "A").join("");
  assert.equal(orderPayload({ externalSampleId: "IMUSYN-QAPROBE22222", testPanelCode: at(500), patient: PATIENT, sampleTakenAt: "2026-11-10T09:00:00Z" }).testPanel.length, 500);
  assert.throws(() => orderPayload({ externalSampleId: "IMUSYN-QAPROBE22222", testPanelCode: at(501), patient: PATIENT, sampleTakenAt: "2026-11-10T09:00:00Z" }), /Invalid test panel code/);
  assert.throws(() => orderPayload({ externalSampleId: "IMUSYN-QAPROBE22222", testPanelCode: "RBC+hb", patient: PATIENT, sampleTakenAt: "2026-11-10T09:00:00Z" }), /Invalid test panel code/);
  // First-order tool, dry run: accepts --panel PerformanceBaseline, prints the full string, sends nothing.
  const lines = []; let fetched = 0;
  const result = await run(["--sample-id", "IMUSYN-QAPROBE22222", "--panel", "PerformanceBaseline", "--sample-taken", "2026-11-10T09:00:00Z"],
    { env: ENV, fetchImpl: async () => { fetched += 1; throw new Error("must not be called"); }, write: () => { throw new Error("must not write"); }, log: line => lines.push(String(line)) });
  assert.equal(result.sent, false); assert.equal(fetched, 0);
  const text = lines.join("\n");
  assert.match(text, /DRY RUN/); assert.ok(text.includes(`"testPanel": "${PANEL_288}"`)); assert.equal(text.includes(API_KEY), false);
  // (F1, fixed by TL after review) The prototype router's name lookup now reads the order catalogue: the new
  // panel resolves to its own codes, the three legacy names are unchanged, and an unknown name yields null
  // (the handler then answers 400) instead of PowerForm's codes.
  assert.equal(alderleyAdapter.defaultTestPanel("PerformanceBaseline"), PANEL_288);
  assert.equal(alderleyAdapter.defaultTestPanel("PowerForm"), UNCHANGED.PowerForm);
  assert.equal(alderleyAdapter.defaultTestPanel("proedge"), UNCHANGED.ProEdge);
  assert.equal(alderleyAdapter.defaultTestPanel("Blood Test"), null);
  assert.equal(alderleyAdapter.defaultTestPanel(""), null);
});

test("LAB-08 QA: placing the new panel needs only the existing blood.order grant; the policy knows no panel", () => {
  const policies = createOwnOrderPolicies({ profileCollection: "athleteProfiles", labIds: ["alderley"] });
  const context = { operation: "lab.order.place", principalId: "principal-a", records: [] };
  const insert = { action: "insert", resource: { collection: "orders", id: "order:alderley:IMUSYN-QAPROBE22222" } };
  const granted = { role: "client", subjectId: "principal-a", capabilities: ["blood.order"] };
  assert.equal(policies["lab.order.place"]({ actor: granted, event: insert, context }), true);
  assert.equal(policies["lab.order.place"]({ actor: { ...granted, capabilities: ["blood.read"] }, event: insert, context }), false);
  assert.equal(policies["lab.order.place"]({ actor: { ...granted, role: "partner" }, event: insert, context }), false);
  assert.equal(policies["lab.order.place"]({ actor: granted, event: { action: "update", resource: { collection: "orders", id: insert.resource.id } }, context }), false);
});

test("LAB-08 QA probes over HTTP", { timeout: 300000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const integrations = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET });
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, headers: { ...init.headers }, body });
    return new Response(JSON.stringify({ status: 201, message: "Order created succesfully", sampleID: body.sampleID }), { status: 201 });
  };
  // The shipped catalogue and transports: nothing substituted.
  const open = () => fixture.open({ profile: { collection: "athleteProfiles" }, blood: true, lab: { integrations, orders: { config: readLabOrderConfig(ENV), fetchImpl } } });
  const place = (app, token, body) => app.request({ method: "POST", token, path: "/clients/principal-a/orders", body: JSON.stringify(body) });
  const female = { dateOfBirthIso: "1994-03-12", biologicalSex: "female", primarySport: "running" };
  async function seed(capabilities) {
    const input = await fixture.reset();
    calls.length = 0;
    await store.admin.query(`TRUNCATE imulab_private.patients, imulab_private.orders, imulab_private.samples, imulab_private.marker_results,
      imulab_private.raw_payloads, imulab_private.lab_quarantine, imulab_private.inbox, imulab_private.inbox_collisions, imulab_private.athlete_profiles CASCADE`);
    await store.admin.query("INSERT INTO imulab_private.fences(environment, id) VALUES ('synthetic', 'integration:alderley') ON CONFLICT (environment, id) DO UPDATE SET enabled = true");
    for (const capability of capabilities) await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a',$1)", [capability]);
    await store.admin.query("INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','principal-a',$1)",
      [{ id: "principal-a", clientId: "principal-a", profile: female, updatedAt: "2026-02-01T00:00:00Z" }]);
    return input;
  }
  const activate = async (app, token) => { const response = await app.request({ method: "POST", token, body: "{}" }); assert.equal(response.status, 200, response.text); };
  suite.after(() => fixture.dispose());

  await suite.test("H1 PerformanceBaseline is placed and sent with the full 288-character testPanel; record, raw payload and response carry it untruncated", async () => {
    const input = await seed(["blood.read", "blood.order"]);
    const token = input.request.token; const app = await open();
    await activate(app, token);
    const placed = await place(app, token, { panel: "PerformanceBaseline", idempotencyKey: randomUUID(), sampleTakenAt: "2026-11-10T09:00:00Z" });
    assert.equal(placed.status, 201, placed.text);
    assert.equal(placed.body.state, "ordered"); assert.equal(placed.body.panelName, "PerformanceBaseline");
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].body, { sampleID: placed.body.externalSampleId, testPanel: PANEL_288, firstName: "Synthetic", lastName: "A", Gender: "F", DOB: "12/03/1994", sampleTaken: "2026-11-10T09:00:00Z" });
    assert.deepEqual(Object.keys(calls[0].headers).sort(), ["accept", "content-type", "x-api-key"]);
    const order = (await store.admin.query("SELECT data FROM imulab_private.orders WHERE environment='synthetic' AND id=$1", [placed.body.id])).rows[0].data;
    assert.equal(order.testPanelCode, PANEL_288); assert.equal(order.price, 0); assert.equal(order.submission.state, "ordered");
    const raw = (await store.admin.query("SELECT data FROM imulab_private.raw_payloads WHERE data ->> 'kind' = 'order'")).rows.map(row => row.data);
    assert.equal(raw.length, 1); assert.equal(raw[0].payload.testPanel, PANEL_288);
    // The athlete's view never carries the code string, patient fields or the key.
    assert.equal(placed.text.includes("RBC+HB"), false); assert.equal(/1994|"F"|key-/.test(placed.text), false);
    // The first order is settled, so a second placement is allowed and sends the same string again; an unknown panel name is 400 as before.
    const again = await place(app, token, { panel: "PerformanceBaseline", idempotencyKey: randomUUID() });
    assert.equal(again.status, 201, again.text); assert.equal(calls.length, 2); assert.equal(calls[1].body.testPanel, PANEL_288);
    const unknown = await place(app, token, { panel: "Performance Baseline", idempotencyKey: randomUUID() });
    assert.equal(unknown.status, 400, unknown.text); assert.equal(calls.length, 2);
    await app.close();
    assert.deepEqual(networkAttempts, []);
    assert.equal(JSON.stringify(store.state.sql).includes(API_KEY), false, "no key in any SQL");
  });

  await suite.test("H2 without blood.order the new panel is refused like every other panel; nothing is stored or sent", async () => {
    const input = await seed(["blood.read"]);
    const token = input.request.token; const app = await open();
    await activate(app, token);
    const refused = await place(app, token, { panel: "PerformanceBaseline", idempotencyKey: randomUUID() });
    assert.equal(refused.status, 403, refused.text); assert.equal(refused.body.error.code, "ACCESS_DENIED");
    assert.equal(calls.length, 0);
    assert.equal((await store.admin.query("SELECT count(*)::int AS count FROM imulab_private.orders")).rows[0].count, 0);
    await app.close();
    assert.deepEqual(networkAttempts, []);
  });
});
