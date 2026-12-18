// QA probes: the real execute() and the real worker.mjs in its own process, end to end on disposable PostgreSQL through module hooks (e2e/).
// Substituted: database host and TLS, source inspection, staging digests, the provider behind https.request. Run with core dumps off, since the worker's checkHost is real.
import assert from "node:assert/strict";
import test from "node:test";
import { register } from "node:module";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

register("./e2e/hooks.mjs", import.meta.url);
const { execute } = await import("../../../imulab-backend/test/core/sessions/profile-operation2/execute.mjs");
const { afterOperation1, sleep } = await import("./helpers.mjs");
const { initialBaseline, fixed, athletes, schemaVersion, scope, caps, hash } = await import("../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs");

const source = { commit: "a".repeat(40), filesSha256: "b".repeat(64), dependenciesSha256: "c".repeat(64), nodeSha256: "d".repeat(64), nodeVersion: process.version, packageSha256: "e".repeat(64), pinsSha256: "f".repeat(64), configurationSha256: "1".repeat(64) };
const passwords = () => ({ ownerPassword: "Synthetic-owner", passwordA: "Synthetic-A-password", passwordB: "Synthetic-B-password" });
const login = async admin => (await admin.query("SELECT rolcanlogin AS on, rolpassword IS NOT NULL AS password FROM pg_authid WHERE rolname=$1", [fixed.runtimeRole])).rows[0];
const row = async (admin, key) => (await admin.query(`SELECT (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE subject_id=$1) AS sessions,
  (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE subject_id=$1 AND revoked_at IS NULL) AS active,
  (SELECT revision FROM imulab_private.athlete_profiles WHERE id=$1) AS revision`, [athletes[key].subjectId])).rows[0];

async function scenario({ child = {}, onOwnerQuery, during } = {}) {
  const world = await afterOperation1();
  const runId = randomUUID();
  const target = { ...world.target, hookVerifySql: "SELECT 1" };
  globalThis.__QA = { directory: world.database.directory, target, source, onOwnerQuery, child: { directory: world.database.directory, source, debug: Boolean(process.env.QA_DEBUG), ...child } };
  const now = Date.now();
  const approval = { schemaVersion, scope, runId, issuedAtMs: now - 1000, expiresAtMs: now + 600000, source, caps, baseline: initialBaseline,
    operator: { projectRef: fixed.projectRef, hookBodySha256: fixed.hookBodySha256, evidenceSha256: "1".repeat(64), observedAtMs: now - 2000, hookEnabled: true, baselineObserved: true, safeguardsVerified: true, cleanupReady: true, approvedBy: "qa-local" } };
  const text = JSON.stringify(approval);
  const started = performance.now();
  const stop = during ? during(world) : undefined;
  const report = await execute(approval, text, hash(text), passwords());
  const elapsed = Math.round(performance.now() - started);
  await stop?.();
  return { world, report, elapsed };
}
const brief = ({ report, elapsed }) => JSON.stringify({ status: report.status, primary: report.primary, cleanup: report.cleanup, denied: report.runtimeCredentialDenied, cleared: report.passwordClearedAcknowledged,
  retained: report.retainedBindingVerified, finalVerified: report.finalVerified, ownerConnections: report.ownerConnections, ownerSql: report.ownerSql, roundTripMs: report.roundTripMs, childStopped: report.childStopped, commitUnknown: report.provisioningCommitUnknown, elapsed,
  a: report.proof?.evidence.a.cleanup, aSteps: report.proof?.evidence.a.steps.length, b: report.proof?.evidence.b?.steps.length });

test("QA-E1: real execute(), the real worker: success, login off, no profile in the report", { timeout: 60000 }, async () => {
  const run = await scenario();
  try {
    console.log("QA-E1", brief(run));
    assert.equal(run.report.status, "OBSERVED_PENDING_OPERATOR", brief(run));
    assert.deepEqual(await login(run.world.admin), { on: false, password: false });
    assert.equal(run.report.ownerConnections, 3, "work, cleanup, denial");
    assert.equal(JSON.stringify(run.report).includes("Synthetic athlete"), false);
  } finally { await run.world.database.dispose(); }
});

test("QA-E2: guard held by a stale session into cleanup: the login goes off at once, the loop retries, and success is only reported after full verification", { timeout: 90000 }, async () => {
  let holder; let firstDisabled;
  const run = await scenario({ during: world => {
    let stopping = false;
    const task = (async () => {
      while (!stopping && !(await login(world.admin)).on) await sleep(20);
      const raw = await world.owner.connect();
      holder = raw;
      while (!stopping && !(await raw.query("SELECT pg_try_advisory_lock(19482026,5) AS locked")).rows[0].locked) await sleep(20);
      const taken = performance.now();
      while (!stopping && performance.now() - taken < 9000) { if (!firstDisabled && !(await login(world.admin)).on && taken) firstDisabled = Math.round(performance.now() - taken); await sleep(50); }
      await raw.query("SELECT pg_advisory_unlock_all()"); raw.release();
    })();
    return async () => { stopping = true; await task; };
  } });
  try {
    console.log("QA-E2", brief(run), "login off after guard taken ms", firstDisabled, "diag", JSON.stringify(run.report.ownerDiagnostics));
    assert.equal(run.report.status, "OBSERVED_PENDING_OPERATOR", brief(run));
    assert.ok(run.report.ownerConnections > 3);
    assert.equal(run.report.cleanup, null);
  } finally { await run.world.database.dispose(); }
});

test("QA-E3: guard never released: the window ends with a failed status, the login off, the report honest", { timeout: 120000 }, async () => {
  const run = await scenario({ during: world => {
    let stopping = false;
    const task = (async () => {
      while (!stopping && !(await login(world.admin)).on) await sleep(20);
      const raw = await world.owner.connect();
      while (!stopping && !(await raw.query("SELECT pg_try_advisory_lock(19482026,5) AS locked")).rows[0].locked) await sleep(20);
      while (!stopping) await sleep(100);
      await raw.query("SELECT pg_advisory_unlock_all()"); raw.release();
    })();
    return async () => { stopping = true; await task; };
  } });
  try {
    console.log("QA-E3", brief(run));
    assert.equal(run.report.status, "FAILED_RECONCILE");
    assert.equal(run.report.cleanup, "TARGET_MISMATCH");
    assert.deepEqual(await login(run.world.admin), { on: false, password: false });
    assert.equal(run.report.passwordClearedAcknowledged, true); assert.equal(run.report.runtimeCredentialDenied, false);
    assert.ok(run.elapsed < 45000, String(run.elapsed));
  } finally { await run.world.database.dispose(); }
});

for (const [name, match, expectTouched] of [["before anything changes", (sql, when) => sql === "SELECT 1" && when === "before", false],
  ["as the login statement is sent", (sql, when) => /LOGIN PASSWORD/.test(sql) && when === "before", true],
  ["right after the provisioning commit", (sql, when) => sql === "COMMIT" && when === "after", true]]) {
  test(`QA-E4: Ctrl-C ${name}`, { timeout: 90000 }, async () => {
    let fired = false;
    const run = await scenario({ onOwnerQuery(sql, when) { if (!fired && match(sql, when)) { fired = true; process.emit("SIGINT"); } } });
    try {
      const a = await row(run.world.admin, "a");
      console.log(`QA-E4 ${name}`, brief(run), JSON.stringify(a));
      assert.equal(fired, true); assert.equal(run.report.status, "FAILED_RECONCILE"); assert.equal(run.report.primary, "CANCELLED");
      assert.deepEqual(await login(run.world.admin), { on: false, password: false });
      assert.equal(run.report.passwordClearedAcknowledged, expectTouched);
      assert.equal(a.active, 0);
    } finally { await run.world.database.dispose(); }
  });
}

test("QA-E5: Ctrl-C during athlete A: the child logs out through the pipe, B never starts", { timeout: 90000 }, async () => {
  const run = await scenario({ child: { providerMs: 40 }, during: world => {
    let stopping = false;
    const task = (async () => { while (!stopping) { if ((await row(world.admin, "a")).revision === 1) { process.emit("SIGINT"); return; } await sleep(20); } })();
    return async () => { stopping = true; await task; };
  } });
  try {
    const a = await row(run.world.admin, "a"); const b = await row(run.world.admin, "b");
    console.log("QA-E5", brief(run), JSON.stringify({ a, b }));
    assert.equal(run.report.primary, "CANCELLED"); assert.equal(run.report.status, "FAILED_RECONCILE");
    assert.equal(a.active, 0); assert.equal(b.sessions, 0); assert.equal(run.report.proof.evidence.b, null);
    assert.deepEqual(await login(run.world.admin), { on: false, password: false });
  } finally { await run.world.database.dispose(); }
});

test("QA-E6 (N1): the real worker finishes and exits at once with the parent holding the pipe, so the receipt is kept", { timeout: 60000 }, async () => {
  const run = await scenario();
  try {
    console.log("QA-E6", brief(run), JSON.stringify(run.report.proof.dispatch));
    assert.equal(run.report.status, "OBSERVED_PENDING_OPERATOR", brief(run));
    assert.ok(run.elapsed < 20000, String(run.elapsed)); assert.notEqual(run.report.proof, null);
    assert.equal(run.report.proof.dispatch.http, 18);
  } finally { await run.world.database.dispose(); }
});

test("QA-E7: a failing run with the real worker also exits at once, and the worker's real logout runs", { timeout: 60000 }, async () => {
  // Row security turned off once A has saved, so B's ROW_POLICY_HIDES_OTHER fails and the failure path runs through the real main lines.
  const run = await scenario({ during: world => {
    let stopping = false;
    const task = (async () => { while (!stopping && (await row(world.admin, "a")).revision !== 1) await sleep(5);
      if (stopping) return;
      await world.admin.query("ALTER TABLE imulab_private.athlete_profiles DISABLE ROW LEVEL SECURITY"); })();
    return async () => { stopping = true; await task; };
  } });
  try {
    console.log("QA-E7", brief(run), JSON.stringify({ a: await row(run.world.admin, "a"), b: await row(run.world.admin, "b") }));
    assert.equal(run.report.status, "FAILED_RECONCILE"); assert.equal(run.report.primary, "PROOF_FAILED");
    assert.notEqual(run.report.proof, null, "the receipt survived the failure, so the child exited rather than being killed at the deadline");
    assert.equal(run.report.proof.evidence.b.steps.at(-1), "BODY_SELECTOR_REFUSED");
    assert.equal(run.report.cleanup, "TARGET_MISMATCH", "the changed table is also caught by the catalogue check in cleanup, which retries to the end of the window");
  } finally { await run.world.database.dispose(); }
});
