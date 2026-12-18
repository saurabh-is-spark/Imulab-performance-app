import { networkAttempts } from "../sessions/http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { httpFixture } from "../sessions/application-http-fixture.mjs";
import { readLabIntegrations } from "../../../src/lab/config.mjs";

const SECRET = "synthetic-callback-secret-0123456789-abcdefghijklmnop";
const ACCESSION = "IMU-SYN-0001";

test("LAB-04/05: authenticated Alderley ingress into durable records, read back by the owning athlete only", { timeout: 180000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  // Real PostgreSQL, the real route table, service authority, lab policy, Alderley parser and blood routes.
  // The callback body is shaped from the vendor's published fields; it is synthetic, not a vendor-approved wire sample.

  const integrations = readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET });
  const open = (patch = {}) => fixture.open({ profile: { collection: "athleteProfiles" }, blood: true, lab: { integrations }, ...patch });
  const safe = (response, status, code) => {
    assert.equal(response.status, status, response.text);
    assert.equal(response.headers["cache-control"], "no-store");
    if (code) assert.equal(response.body.error.code, code);
    return response;
  };
  const results = (sampleID, processedAt, rows) => JSON.stringify({ sampleID, processedAt, sampleTakenAt: "2026-02-01T08:10:00Z",
    patientDetails: { firstName: "Synthetic", lastName: "Athlete", sex: "F", dateOfBirth: "1994-03-12" },
    biomarkerResults: rows.map(([biomarkerId, biomarkerName, result, unit, rule]) => ({ biomarkerId, biomarkerName, result, unit, interpretationRule: rule })) });
  const deliver = (app, body, { kind = "results", secret = SECRET, headers = {} } = {}) => app.request({ method: "POST",
    path: `/integrations/alderley/webhooks/${kind}`, body, headers: { ...(secret === null ? {} : { "x-lab-webhook-secret": secret }), ...headers } });
  const count = async (table, where = "true") => (await store.admin.query(`SELECT count(*)::int AS count FROM imulab_private.${table} WHERE ${where}`)).rows[0].count;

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
  async function addAthleteB(input) {
    const subject = randomUUID(); const approvalId = randomUUID();
    await store.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-b',$1)", [{ id: "principal-b" }]);
    await store.admin.query(`INSERT INTO imulab_private.identity_bootstraps (environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
      VALUES ('synthetic',$1,'principal-b',$2,$3,'client-b','client','synthetic-approver',clock_timestamp())`, [approvalId, store.source.issuer, subject]);
    await store.bootstrap().bind({ approvalId, requestId: randomUUID() });
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-b','blood.read')");
    return store.token(input.started, { sub: subject, session_id: randomUUID() });
  }
  const scenario = (name, work) => suite.test(name, async () => {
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

  await scenario("configuration: a missing or placeholder secret leaves the laboratory unavailable, never open", async () => {
    assert.deepEqual(readLabIntegrations({}), {});
    assert.deepEqual(readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: "replace-me" }), {});
    assert.deepEqual(readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: "short" }), {});
    assert.throws(() => readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET, ALDERLEY_CALLBACK_IPS: "not-an-ip" }));
    assert.deepEqual(readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET, ALDERLEY_CALLBACK_IPS: "62.64.230.90" }).alderley.allowedIps, ["62.64.230.90"]);
    const app = await fixture.open({ profile: { collection: "athleteProfiles" }, blood: true });
    safe(await deliver(app, results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 503, "CAPABILITY_UNAVAILABLE");
    await app.close();
  });

  await scenario("credential: no secret, wrong secret, user credentials or an unknown laboratory are refused before the body is parsed", async input => {
    const app = await open();
    const body = results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]]);
    const before = store.state.sql.length;
    safe(await deliver(app, body, { secret: null }), 401, "UNAUTHENTICATED");
    safe(await deliver(app, body, { secret: `${SECRET}x` }), 401, "UNAUTHENTICATED");
    safe(await deliver(app, body, { secret: SECRET.slice(0, -1) }), 401, "UNAUTHENTICATED");
    safe(await deliver(app, body, { headers: { Authorization: `Bearer ${input.request.token}` } }), 401, "UNAUTHENTICATED");
    safe(await app.request({ method: "POST", path: "/integrations/alderley/webhooks/results", body, headers: ["x-lab-webhook-secret", SECRET, "x-lab-webhook-secret", SECRET, "Content-Type", "application/json", "Content-Length", String(Buffer.byteLength(body))] }), 401, "UNAUTHENTICATED");
    safe(await deliver(app, "not json"), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "POST", path: "/integrations/alderley/webhooks/results", body, headers: { "x-lab-webhook-secret": SECRET, "Content-Type": "text/plain" } }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "POST", path: "/integrations/otherlab/webhooks/results", body, headers: { "x-lab-webhook-secret": SECRET } }), 404, "NOT_FOUND");
    safe(await app.request({ method: "GET", path: "/integrations/alderley/webhooks/results", headers: { "x-lab-webhook-secret": SECRET } }), 405, "METHOD_NOT_ALLOWED");
    assert.equal(store.state.sql.length, before, "no refused callback reaches the database");
    assert.equal(await count("raw_payloads"), 0);
    await app.close();
    // A configured sending-address allowlist cannot be satisfied over a local socket, so it denies.
    const pinned = await open({ lab: { integrations: readLabIntegrations({ ALDERLEY_WEBHOOK_SECRET: SECRET, ALDERLEY_CALLBACK_IPS: "62.64.230.90" }) } });
    safe(await deliver(pinned, body), 401, "UNAUTHENTICATED");
    await pinned.close();
  });

  await scenario("a switched-off integration fence denies the delivery even with the right secret", async () => {
    await store.admin.query("UPDATE imulab_private.fences SET enabled=false WHERE environment='synthetic' AND id='integration:alderley'");
    const app = await open();
    safe(await deliver(app, results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 403, "ACCESS_DENIED");
    assert.equal(await count("raw_payloads"), 0);
    await app.close();
  });

  await scenario("delivery, replay, collision, unknown accession, correction, stale revision, and athlete read-back across restart", async input => {
    let app = await open();
    const token = input.request.token;
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);

    const first = results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"], ["VITD", "Vitamin D", "61", "nmol/L", "50-200"]]);
    const applied = safe(await deliver(app, first), 200);
    assert.deepEqual(applied.body.decisions.map(entry => [entry.externalSampleId, entry.decision, entry.reportState, entry.observationCount]), [[ACCESSION, "applied", "final", 2]]);
    assert.equal(/Ferritin|ug\/L|Synthetic/.test(applied.text), false, "the acknowledgement never echoes results or patient details");
    assert.equal(await count("samples"), 1); assert.equal(await count("marker_results"), 2); assert.equal(await count("raw_payloads"), 1); assert.equal(await count("inbox"), 1);

    // An identical retry replays the stored receipt: the vendor sees the same answer and nothing is written twice.
    const replay = safe(await deliver(app, first), 200);
    assert.deepEqual(replay.body.decisions, applied.body.decisions);
    assert.equal(await count("marker_results"), 2); assert.equal(await count("raw_payloads"), 1); assert.equal(await count("inbox"), 1);

    const collision = results(ACCESSION, "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "43", "ug/L", "30-400"], ["VITD", "Vitamin D", "61", "nmol/L", "50-200"]]);
    safe(await deliver(app, collision), 409, "EVENT_CONFLICT");
    assert.equal(await count("inbox_collisions"), 1); assert.equal(await count("marker_results"), 2);

    const stranger = safe(await deliver(app, results("IMU-UNKNOWN-9", "2026-02-02T09:00:00Z", [["FERR", "Ferritin", "42", "ug/L", "30-400"]])), 200);
    assert.deepEqual(stranger.body.decisions.map(entry => [entry.decision, entry.reason]), [["quarantined", "unknown_accession"]]);
    assert.equal(await count("lab_quarantine", "data ->> 'status' = 'open'"), 1); assert.equal(await count("samples"), 1);

    // The athlete sees exactly the current observation set; another athlete sees nothing of it.
    const list = safe(await app.request({ token, path: "/clients/principal-a/panels" }), 200);
    assert.equal(list.body.length, 1);
    const panel = list.body[0];
    assert.equal(panel.clientId, "principal-a"); assert.equal(panel.reportState, "final"); assert.deepEqual(panel.review, { status: "unreviewed" });
    assert.deepEqual(panel.markers.map(marker => [marker.key, marker.value, marker.unit, marker.numeric]), [["ferritin", 42, "ug/L", true], ["vitamin_d", 61, "nmol/L", true]]);
    const single = safe(await app.request({ token, path: `/clients/principal-a/panels/${panel.id}` }), 200);
    assert.deepEqual(single.body, panel);
    safe(await app.request({ token, path: `/clients/principal-a/panels/${panel.id}?x=1` }), 400, "VALIDATION_FAILED");
    safe(await app.request({ token, path: "/clients/principal-a/panels/not-a-panel" }), 404, "NOT_FOUND");
    safe(await app.request({ token, path: "/clients/principal-b/panels" }), 404, "NOT_FOUND");
    safe(await app.request({ path: "/clients/principal-a/panels" }), 401, "INVALID_CREDENTIAL");
    const tokenB = await addAthleteB(input);
    safe(await app.request({ method: "POST", token: tokenB, body: "{}" }), 200);
    safe(await app.request({ token: tokenB, path: "/clients/principal-a/panels" }), 404, "NOT_FOUND");
    safe(await app.request({ token: tokenB, path: `/clients/principal-a/panels/${panel.id}` }), 404, "NOT_FOUND");
    safe(await app.request({ token: tokenB, path: `/clients/principal-b/panels/${panel.id}` }), 404, "NOT_FOUND");
    assert.deepEqual(safe(await app.request({ token: tokenB, path: "/clients/principal-b/panels" }), 200).body, []);
    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a' AND capability='blood.read'");
    safe(await app.request({ token, path: "/clients/principal-a/panels" }), 403, "ACCESS_DENIED");
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','blood.read')");

    // A later result time is a correction with the complete set; the earlier observations stay in storage.
    const corrected = safe(await deliver(app, results(ACCESSION, "2026-02-03T10:00:00Z", [["FERR", "Ferritin", "48", "ug/L", "30-400"], ["VITD", "Vitamin D", "61", "nmol/L", "50-200"]])), 200);
    assert.deepEqual(corrected.body.decisions.map(entry => [entry.decision, entry.reportState]), [["applied", "corrected"]]);
    assert.equal(await count("marker_results"), 4); assert.equal(await count("samples"), 1);
    const afterCorrection = safe(await app.request({ token, path: "/clients/principal-a/panels" }), 200).body[0];
    assert.equal(afterCorrection.reportState, "corrected");
    assert.deepEqual(afterCorrection.markers.map(marker => [marker.key, marker.value]), [["ferritin", 48], ["vitamin_d", 61]]);
    const stale = safe(await deliver(app, results(ACCESSION, "2026-02-01T12:00:00Z", [["FERR", "Ferritin", "40", "ug/L", "30-400"]])), 200);
    assert.deepEqual(stale.body.decisions.map(entry => [entry.decision, entry.reason]), [["ignored", "stale_revision"]]);
    assert.equal(await count("marker_results"), 4);
    // A status message after completion changes nothing; an unknown status is quarantined.
    safe(await deliver(app, JSON.stringify({ sampleid: ACCESSION, statuscode: "3", status: "Complete", labreceivetime: "2026-02-02T08:00:00Z" }), { kind: "status" }), 200);
    const unknownStatus = safe(await deliver(app, JSON.stringify({ sampleid: "IMU-UNKNOWN-9", statuscode: "1", status: "Received", labreceivetime: "2026-02-02T08:00:00Z" }), { kind: "status" }), 200);
    assert.equal(unknownStatus.body.decisions[0].decision, "quarantined");
    assert.equal(await count("lab_quarantine"), 2);

    await app.close(); await store.restart(); app = await open();
    const reopened = safe(await app.request({ token, path: "/clients/principal-a/panels" }), 200).body;
    assert.deepEqual(reopened, [afterCorrection]);
    const stored = (await store.admin.query("SELECT data FROM imulab_private.samples WHERE id=$1", [panel.id])).rows[0].data;
    assert.equal(stored.deliveries.length, 2); assert.equal(stored.deliveries[0].supersededBy, stored.deliveries[1].deliveryKey);
    assert.equal(JSON.stringify(store.state.sql).includes("Synthetic"), true, "raw payload retained server side");
    await app.close();
  });
});
