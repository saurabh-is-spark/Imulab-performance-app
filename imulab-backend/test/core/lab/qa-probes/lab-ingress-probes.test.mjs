// Independent QA probes for the CORE-06 / LAB-04 / LAB-05 candidate (2 November 2026). These do not change source.
// Probes marked `todo` document confirmed defects or contract gaps: they run, fail as expected and do not fail the run.
import { networkAttempts } from "../../sessions/http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { httpFixture } from "../../sessions/application-http-fixture.mjs";
import { readLabIntegrations } from "../../../../src/lab/config.mjs";
import { verifyLabCredential } from "../../../../src/auth/labIngress.mjs";
import { createLabIngestPolicies } from "../../../../src/auth/labPolicy.mjs";
import { createOwnBloodPolicies } from "../../../../src/auth/bloodPolicy.mjs";
import { matchRoute, admissionGroup } from "../../../../src/routes/table.mjs";

const SECRET = "qa-probe-callback-secret-0123456789-abcdefghijklmnop";
const ACCESSION = "IMU-QA-0001";

test("QA probes: policy objects in isolation", () => {
  const lab = createLabIngestPolicies({ labId: "alderley" })["lab.ingest.results"];
  const service = { kind: "service", serviceId: "lab-ingress", capability: "lab.ingest", integrationId: "alderley", labId: "alderley" };
  const context = { operation: "lab.ingest.results", principalId: "integration:alderley" };
  // A human-shaped actor never satisfies the lab policy; a service actor never satisfies the blood policy.
  assert.equal(lab({ actor: { subjectId: "principal-a", role: "client", capabilities: ["lab.ingest"] }, event: { action: "begin" }, context }), false);
  const blood = createOwnBloodPolicies()["blood.list"];
  assert.equal(blood({ actor: service, event: { action: "begin" }, context: { operation: "blood.list", principalId: "integration:alderley" } }), false);
  // The "own record" test is a substring test, not a prefix test. It is unreachable today because the accession
  // grammar excludes ":" but it would accept a record of another laboratory whose id merely contains ":alderley:".
  assert.equal(lab({ actor: service, event: { action: "insert", resource: { collection: "samples", id: "sample:otherlab:x:alderley:y" } }, context }), true);
  // Reads and finds are not confined to the lab's own records (patients by any id, samples/orders by any id).
  assert.equal(lab({ actor: service, event: { action: "read", resource: { collection: "samples", id: "sample:otherlab:x" } }, context }), true);
  assert.equal(lab({ actor: service, event: { action: "find", resource: { collection: "patients", criteria: { id: "patient-a" } } }, context }), true);
  // Route table: a 405 on a path that mixes protected and unavailable routes advertises the unavailable method.
  assert.deepEqual(matchRoute("PUT", "/clients/a/panels").allowed, ["GET", "POST"]);
  // Service routes with any well-formed lab segment are admitted in the standard bucket; the 404 comes from inside the handler.
  assert.equal(admissionGroup("POST", "/integrations/anything/webhooks/results"), "standard");
  assert.equal(admissionGroup("GET", "/nope"), "refused", "refusals have their own bucket (F4)");
});

test("QA probes: lab ingress over real PostgreSQL", { timeout: 240000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const integrations = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET });
  const open = (patch = {}) => fixture.open({ profile: { collection: "athleteProfiles" }, blood: true, lab: { integrations }, ...patch });
  const safe = (response, status, code) => {
    assert.equal(response.status, status, response.text);
    if (code) assert.equal(response.body.error.code, code, response.text);
    return response;
  };
  const results = (sampleID, processedAt, rows, extra = {}) => ({ sampleID, processedAt, sampleTakenAt: "2026-02-01T08:10:00Z",
    patientDetails: { firstName: "Synthetic", lastName: "Athlete", sex: "F", dateOfBirth: "1994-03-12" },
    biomarkerResults: rows.map(([biomarkerId, biomarkerName, result, unit, rule]) => ({ biomarkerId, biomarkerName, result, unit, interpretationRule: rule })), ...extra });
  const deliver = (app, body, { kind = "results", secret = SECRET, headers = {}, path } = {}) => app.request({ method: "POST",
    path: path ?? `/integrations/alderley/webhooks/${kind}`, body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { ...(secret === null ? {} : { "x-lab-webhook-secret": secret }), ...headers } });
  const count = async (table, where = "true") => (await store.admin.query(`SELECT count(*)::int AS count FROM imulab_private.${table} WHERE ${where}`)).rows[0].count;
  const sampleRow = async id => (await store.admin.query("SELECT revision, data FROM imulab_private.samples WHERE environment='synthetic' AND id=$1", [id])).rows[0];

  async function seed() {
    const input = await fixture.reset();
    await store.admin.query(`TRUNCATE imulab_private.patients, imulab_private.orders, imulab_private.samples, imulab_private.marker_results,
      imulab_private.raw_payloads, imulab_private.lab_quarantine, imulab_private.inbox, imulab_private.inbox_collisions CASCADE`);
    await store.admin.query(`INSERT INTO imulab_private.fences(environment, id) VALUES ('synthetic', 'integration:alderley') ON CONFLICT DO NOTHING`);
    await store.admin.query(`INSERT INTO imulab_private.patients(environment,id,data) VALUES ('synthetic','patient-a',$1)`,
      [{ id: "patient-a", clientId: "principal-a", firstName: "Synthetic", lastName: "Athlete" }]);
    await store.admin.query(`INSERT INTO imulab_private.orders(environment,id,data) VALUES ('synthetic','order-a',$1)`,
      [{ id: "order-a", clientId: "principal-a", patientId: "patient-a", labId: "alderley", externalSampleId: ACCESSION,
        panelName: "ProEdge", testPanelCode: "FERR+VITD", price: 0, status: "ordered", sampleTakenAt: "2026-02-01T08:10:00Z" }]);
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','blood.read')");
    return input;
  }
  const scenario = (name, work, options = {}) => suite.test(name, options, async () => {
    const input = await seed();
    await work(input);
    assert.equal((await store.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
    assert.deepEqual(networkAttempts, []);
    assert.equal(JSON.stringify(store.state.sql).includes(SECRET), false, "the callback secret never reaches SQL");
  });
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });

  await scenario("C: what an anonymous caller learns from the lab routes, and request-shape edge cases", async () => {
    const body = results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]]);
    const app = await open();
    // Oracle: 401 means the laboratory is configured, 503 means known but unconfigured, 404 means no adapter.
    safe(await deliver(app, body, { secret: null }), 401, "UNAUTHENTICATED");
    safe(await deliver(app, body, { secret: null, path: "/integrations/garmin/webhooks/results" }), 404, "NOT_FOUND");
    safe(await deliver(app, body, { secret: null, path: "/integrations/Alderley/webhooks/results" }), 404, "NOT_FOUND");
    // A correct secret with a cookie is refused; a query string on the service route is ignored.
    safe(await deliver(app, body, { headers: { Cookie: "a=b" } }), 401, "UNAUTHENTICATED");
    safe(await deliver(app, body, { path: "/integrations/alderley/webhooks/results?x=1" }), 200);
    // Oversized body is refused after verification, within the handler limit.
    // The server answers 413 and closes; a client still writing the body usually sees EPIPE before the reply.
    const big = JSON.stringify({ ...body, pad: "x".repeat(262144) });
    const oversized = await deliver(app, big).catch(error => error);
    assert.ok(oversized?.code === "EPIPE" || oversized?.code === "ECONNRESET" || oversized?.status === 413, String(oversized?.code ?? oversized?.status));
    assert.equal(await count("raw_payloads"), 1, "only the query-string delivery above was stored");
    // Chunked transfer with no content-length is accepted for a verified caller.
    const chunked = await new Promise((resolve, reject) => {
      const outgoing = http.request({ socketPath: app.socketPath, method: "POST", path: "/integrations/alderley/webhooks/status", agent: false,
        headers: { Host: "local", "x-lab-webhook-secret": SECRET, "Content-Type": "application/json" } }, response => {
        const chunks = []; response.on("data", chunk => chunks.push(chunk));
        response.on("end", () => { const text = Buffer.concat(chunks).toString(); resolve({ status: response.statusCode, text, body: text ? JSON.parse(text) : null }); });
      });
      outgoing.on("error", reject);
      outgoing.write(JSON.stringify({ sampleid: ACCESSION, statuscode: "1", status: "Ordered", labreceivetime: "2026-02-02T07:00:00Z" }));
      outgoing.end();
    });
    safe(chunked, 200);
    await app.close();
    // Unconfigured laboratory: every caller, with or without a secret, sees 503.
    const unconfigured = await fixture.open({ profile: { collection: "athleteProfiles" }, blood: true });
    safe(await deliver(unconfigured, body, { secret: null }), 503, "CAPABILITY_UNAVAILABLE");
    safe(await deliver(unconfigured, body), 503, "CAPABILITY_UNAVAILABLE");
    await unconfigured.close();
  });

  await scenario("C: the sending-address allowlist is judged on the socket peer address only", async () => {
    // The suite's network guard forbids TCP listeners, so the verifier is probed directly with request shapes.
    const integration = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET, ALDERLEY_CALLBACK_IPS: "62.64.230.90" }).alderley;
    const request = (remoteAddress, headers = {}) => ({ rawHeaders: Object.entries({ "x-lab-webhook-secret": SECRET, ...headers }).flat(),
      headers: { "x-lab-webhook-secret": SECRET, ...headers }, socket: { remoteAddress } });
    assert.equal(verifyLabCredential(request("62.64.230.90"), integration), true);
    assert.equal(verifyLabCredential(request("::ffff:62.64.230.90"), integration), true, "IPv4-mapped peer is unwrapped");
    // Behind a reverse proxy or load balancer the peer is the proxy; forwarding headers are (rightly) ignored,
    // so every vendor delivery is refused until the operator removes the allowlist or terminates TLS on this host.
    assert.equal(verifyLabCredential(request("10.0.0.7", { "x-forwarded-for": "62.64.230.90" }), integration), false);
    assert.equal(verifyLabCredential(request(undefined), integration), false, "Unix socket peers have no address and are denied");
    // Without an allowlist the secret alone admits any peer.
    assert.equal(verifyLabCredential(request("10.0.0.7"), readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET }).alderley), true);
  });

  await scenario("D (F1 fixed): a multi-sample delivery is answered per sample; a retry replays the committed ones", async () => {
    const app = await open();
    const good = results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]]);
    const badAccession = results("IMU QA/0002", "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]]);
    const first = safe(await deliver(app, [good, badAccession]), 200);
    assert.deepEqual(first.body.decisions.map(entry => [entry.decision, entry.code ?? null]), [["applied", null], ["rejected", "INVALID_INPUT"]]);
    assert.equal(await count("samples"), 1); assert.equal(await count("inbox"), 1);
    const retry = safe(await deliver(app, [good, badAccession]), 200);
    assert.deepEqual(retry.body.decisions.map(entry => entry.decision), ["applied", "rejected"]);
    assert.equal(await count("samples"), 1); assert.equal(await count("marker_results"), 1);
    // A single-sample body keeps the plain error status so the vendor sees the failure directly.
    safe(await deliver(app, badAccession), 400, "INVALID_INPUT");
    // More than fifty batches are refused before any write; fifty-one valid-looking samples write nothing.
    const many = Array.from({ length: 51 }, (_, index) => results(`IMU-QA-${1000 + index}`, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]]));
    safe(await deliver(app, many), 400, "VALIDATION_FAILED");
    assert.equal(await count("lab_quarantine"), 0);
    // An empty marker set for a known order is retained and quarantined (F2); the sample is untouched.
    const empty = safe(await deliver(app, results(ACCESSION, "2026-02-05T09:00:00Z", [])), 200);
    assert.deepEqual(empty.body.decisions.map(entry => [entry.decision, entry.reason]), [["quarantined", "invalid_markers"]]);
    assert.equal(await count("inbox"), 2); assert.equal(await count("raw_payloads"), 2); assert.equal(await count("lab_quarantine"), 1);
    assert.equal((await sampleRow(`sample:alderley:${ACCESSION}`)).data.reportState, "final", "the sample is untouched");
    await app.close();
  });

  await scenario("D (F2 fixed): one unrepresentable analyte quarantines the delivery with its raw payload retained", async () => {
    const app = await open();
    const longName = "Some Newly Added Marker With A Very Long Descriptive Name That The Laboratory Chose For Its Report Line";
    const body = results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"], ["ZZZ9", longName, "1.2", "x", "0-5"]]);
    const first = safe(await deliver(app, body), 200);
    assert.deepEqual(first.body.decisions.map(entry => [entry.decision, entry.reason]), [["quarantined", "invalid_markers"]]);
    assert.equal(await count("samples"), 0); assert.equal(await count("inbox"), 1); assert.equal(await count("raw_payloads"), 1); assert.equal(await count("lab_quarantine"), 1);
    assert.deepEqual(safe(await deliver(app, body), 200).body.decisions.map(entry => entry.decision), ["quarantined"], "a retry replays the receipt");
    await app.close();
  });

  await scenario("D/E: the panel shows duplicate keys and merged B12 identities (F3 open, lab code retained); nonnumeric values are null (F7 fixed)", async input => {
    const app = await open();
    const token = input.request.token;
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);
    const body = results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"], ["FERR", "Ferritin", "43", "ug/L", "30-400"],
      ["AB12", "Active B12", "80", "pmol/L", "25-165"], ["B12", "Vitamin B12", "400", "ng/L", "200-900"], ["HSCRP", "hs-CRP", "<0.3", "mg/L", "<3"], ["TSH", "TSH", "HAEM", "mU/L", "0.3-4.2"]]);
    safe(await deliver(app, body), 200);
    const list = safe(await app.request({ token, path: "/clients/principal-a/panels" }), 200);
    const markers = list.body[0].markers.map(marker => [marker.key, marker.value, marker.numeric, marker.rawResult]);
    assert.equal(markers.filter(([key]) => key === "ferritin").length, 2, "both ferritin rows are current");
    assert.equal(markers.filter(([key]) => key === "b12").length, 2, "active and total B12 share one analyte identity");
    assert.deepEqual(markers.find(([key]) => key === "hscrp").slice(1), [null, false, "<0.3"], "a bounded value is null with the comparator in rawResult");
    assert.deepEqual(markers.find(([key]) => key === "tsh").slice(1), [null, false, "HAEM"]);
    const codes = (await store.admin.query("SELECT data ->> 'sourceAnalyteCode' AS code FROM imulab_private.marker_results WHERE data ->> 'markerKey' = 'b12' ORDER BY 1")).rows.map(row => row.code);
    assert.deepEqual(codes, ["AB12", "B12"], "the laboratory's own analyte codes are retained so the identities can be split later");
    // Receipts and audit rows hold no results.
    const receipts = (await store.admin.query("SELECT result FROM imulab_private.operations WHERE operation LIKE 'blood.%'")).rows;
    assert.ok(receipts.length >= 1);
    for (const row of receipts) assert.deepEqual(Object.keys(row.result).sort(), ["count", "found"]);
    const leaked = (await store.admin.query(`SELECT count(*)::int AS count FROM imulab_private.operations WHERE result::text ILIKE '%ferritin%' OR result::text ILIKE '%ug/L%'`)).rows[0].count;
    assert.equal(leaked, 0);
    // Every read inserts one immutable receipt and one audit row (amplification, counts only).
    const before = await count("operations", "operation = 'blood.list'");
    for (let index = 0; index < 5; index += 1) safe(await app.request({ token, path: "/clients/principal-a/panels" }), 200);
    assert.equal(await count("operations", "operation = 'blood.list'"), before + 5);
    // The verified mapping says principal-a's client id is "client-a"; the route only accepts the subject id.
    safe(await app.request({ token, path: "/clients/client-a/panels" }), 404, "NOT_FOUND");
    await app.close();
  });

  await scenario("D: status callbacks apply in arrival order and the vendor time is not used for ordering", async () => {
    const app = await open();
    const status = (statuscode, text, time) => deliver(app, { sampleid: ACCESSION, statuscode, status: text, labreceivetime: time }, { kind: "status" });
    safe(await status("2", "Pending", "2026-02-02T08:00:00Z"), 200);
    assert.equal((await sampleRow(`sample:alderley:${ACCESSION}`)).data.status, "pending_sample");
    // An "ordered" notice that was sent earlier but arrives later regresses the sample.
    safe(await status("1", "Ordered", "2026-02-02T07:00:00Z"), 200);
    assert.equal((await sampleRow(`sample:alderley:${ACCESSION}`)).data.status, "ordered");
    // Same status, same vendor time, different body: collision.
    safe(await deliver(app, { sampleid: ACCESSION, statuscode: "1", status: "Ordered", labreceivetime: "2026-02-02T07:00:00Z", note: "x" }, { kind: "status" }), 409, "EVENT_CONFLICT");
    // Results complete the sample; a later status notice changes nothing; results are unaffected by the status history.
    safe(await deliver(app, results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 200);
    const complete = await sampleRow(`sample:alderley:${ACCESSION}`);
    assert.equal(complete.data.status, "complete");
    safe(await status("2", "Pending", "2026-02-03T08:00:00Z"), 200);
    assert.equal((await sampleRow(`sample:alderley:${ACCESSION}`)).revision, complete.revision, "no write after completion");
    await app.close();
  });

  await scenario("D: the same accession at another laboratory is never attached; same instant written differently collides", async () => {
    await store.admin.query(`INSERT INTO imulab_private.orders(environment,id,data) VALUES ('synthetic','order-other',$1)`,
      [{ id: "order-other", clientId: "principal-a", patientId: "patient-a", labId: "otherlab", externalSampleId: "IMU-QA-0009", panelName: "Other", price: 0, status: "ordered" }]);
    const app = await open();
    const stranger = safe(await deliver(app, results("IMU-QA-0009", "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 200);
    assert.deepEqual([stranger.body.decisions[0].decision, stranger.body.decisions[0].reason], ["quarantined", "unknown_accession"]);
    assert.equal(await count("samples"), 0);
    safe(await deliver(app, results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 200);
    // 10:00+01:00 is the same instant as 09:00Z: identity matches, content differs, so it is a recorded collision, not a replay.
    safe(await deliver(app, results(ACCESSION, "2026-02-02T10:00:00+01:00", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 409, "EVENT_CONFLICT");
    assert.equal(await count("inbox_collisions"), 1);
    // Missing result time is refused before any write.
    safe(await deliver(app, results(ACCESSION, undefined, [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 400, "INVALID_INPUT");
    await app.close();
  });

  await scenario("A (F4 fixed): anonymous probes of unknown paths are bounded on their own and do not lock out sign-in", async input => {
    const app = await open();
    for (let index = 0; index < 60; index += 1) safe(await app.request({ path: `/nope-${index}` }), 404, "NOT_FOUND");
    const probe = await app.request({ path: "/nope-60" });
    assert.equal(probe.status, 429, probe.text);
    const activation = await app.request({ method: "POST", token: input.request.token, body: "{}" });
    assert.equal(activation.status, 200, activation.text);
    // Service routes are not in that bucket: a verified delivery still goes through.
    safe(await deliver(app, results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 200);
    await app.close();
  });

  await scenario("E/F: row-level security on the lab tables is environment-only; isolation rests on application policy", async () => {
    const app = await open();
    safe(await deliver(app, results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 200);
    await app.close();
    const client = await store.runtimePool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('imulab.environment','synthetic',true), set_config('imulab.principal_id','principal-b',true), set_config('imulab.actor_kind','human',true)");
      const seen = await client.query("SELECT count(*)::int AS count FROM imulab_private.samples");
      const markers = await client.query("SELECT count(*)::int AS count FROM imulab_private.marker_results");
      assert.equal(seen.rows[0].count, 1, "athlete B's principal sees athlete A's sample at the database layer");
      assert.equal(markers.rows[0].count, 1);
      await client.query("SELECT set_config('imulab.principal_id','integration:alderley',true)");
      const users = await client.query("SELECT count(*)::int AS count FROM imulab_private.users");
      const profiles = await client.query("SELECT count(*)::int AS count FROM imulab_private.athlete_profiles");
      assert.ok(users.rows[0].count >= 1, "the service principal can read users at the database layer");
      assert.equal(profiles.rows[0].count, 0, "athlete profiles are hidden from the service principal by their own policy");
      // The runtime role has UPDATE on lab_quarantine (consistent with the legacy record tables) and no DELETE.
      const privileges = await client.query(`SELECT privilege_type FROM information_schema.role_table_grants
        WHERE table_schema='imulab_private' AND table_name='lab_quarantine' AND grantee=current_user ORDER BY 1`);
      assert.deepEqual(privileges.rows.map(row => row.privilege_type), ["INSERT", "SELECT", "UPDATE"]);
      await client.query("ROLLBACK");
    } finally { client.release(); }
  });
});
