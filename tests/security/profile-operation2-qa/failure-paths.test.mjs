// QA probes: what each failure leaves behind, using the real database functions and the real schedule on disposable PostgreSQL.
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { temporaryCredential } from "../../../imulab-backend/test/core/sessions/application-install/binding-database.mjs";
import { provisionRuntime, cleanupRuntime } from "../../../imulab-backend/test/core/sessions/profile-operation2/database.mjs";
import { initialBaseline, fixed, athletes } from "../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs";
import { finalStateMatches } from "../../../imulab-backend/test/core/sessions/profile-operation2/execute.mjs";
import { afterOperation1, ownerClient, faithfulRun, sleep } from "./helpers.mjs";

const loginEnabled = async admin => (await admin.query("SELECT rolcanlogin AS on, rolpassword IS NOT NULL AS has_password FROM pg_authid WHERE rolname=$1", [fixed.runtimeRole])).rows[0];
const provisioned = async ({ owner, target }, baseline = initialBaseline) => {
  const state = { touched: false, commitUnknown: false, connections: [] };
  const client = await ownerClient(owner);
  try { await provisionRuntime(client, temporaryCredential(), state, target, baseline); } finally { await client.release(); }
  return state;
};
const cleanup = async ({ owner, target }, state) => {
  const client = await ownerClient(owner);
  try { return await cleanupRuntime(client, state, target); } finally { await client.release(); }
};
const athleteRow = async (admin, key) => (await admin.query(`SELECT
  (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE subject_id=$1) AS sessions,
  (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE subject_id=$1 AND revoked_at IS NULL) AS active,
  (SELECT revision FROM imulab_private.fences WHERE id='identity:'||$1) AS fence,
  (SELECT revision FROM imulab_private.athlete_profiles WHERE id=$1) AS revision`, [athletes[key].subjectId])).rows[0];

test("QA-F1 (re-review): a stale backend holding the guard no longer keeps the login enabled, and a later attempt completes", { timeout: 60000 }, async () => {
  const world = await afterOperation1();
  const { database, admin, owner, target } = world;
  try {
    const state = { touched: false, commitUnknown: false, connections: [] };
    const raw = await owner.connect();
    const lost = { query(sql, values) {
      if (sql === "COMMIT") return raw.query(sql).then(() => { throw new Error("Synthetic lost acknowledgement"); });
      if (sql === "ROLLBACK") return Promise.reject(new Error("Connection gone"));
      return raw.query(sql, values);
    } };
    await assert.rejects(provisionRuntime(lost, temporaryCredential(), state, target, initialBaseline));
    assert.equal(state.touched, true); assert.equal(state.commitUnknown, true);
    assert.deepEqual(await loginEnabled(admin), { on: true, has_password: true });
    await assert.rejects(cleanup(world, state), { bindingCode: "TARGET_MISMATCH" });
    assert.deepEqual(await loginEnabled(admin), { on: false, has_password: false }, "disabled before the guard refused");
    assert.equal(state.passwordClearedAcknowledged, true); assert.equal(state.final, undefined);
    raw.release(true); await sleep(100);
    await cleanup(world, state);
    assert.equal(state.retainedVerified, true); assert.ok(state.final);
  } finally { await database.dispose(); }
});

test("QA-F2 (re-review): a session left active can be named in the next baseline, and the retry verifies; the wrong active count is refused", { timeout: 90000 }, async () => {
  const world = await afterOperation1();
  const { database, admin, target } = world;
  try {
    const state = await provisioned(world);
    await faithfulRun(database, target, initialBaseline, randomUUID(), { patch: { request(method, path, send) {
      if (path === "/profile" && method === "GET") throw new Error("Synthetic crash");
      if (path === "/auth/logout") throw new Error("Synthetic: no logout reaches the server");
      return send();
    } } });
    await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename=$1", [fixed.runtimeRole]); await sleep(100);
    state.connections = [];
    await cleanup(world, state);
    const row = await athleteRow(admin, "a");
    assert.equal(row.active, 1);
    const named = active => ({ a: { fence: row.fence, sessions: row.sessions, active, profileRevision: 0 }, b: initialBaseline.b });
    const client = await ownerClient(world.owner);
    try { await assert.rejects(provisionRuntime(client, temporaryCredential(), { connections: [] }, target, named(0)), { packageCode: "TARGET_MISMATCH" }); }
    finally { await client.release(); }
    const retry = await provisioned(world, named(1));
    const runId = randomUUID();
    const run = await faithfulRun(database, target, named(1), runId);
    assert.equal(run.evidence.failure, null, JSON.stringify(run.evidence));
    await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename=$1", [fixed.runtimeRole]); await sleep(100);
    await cleanup(world, retry);
    assert.equal(retry.final.a.active, 1);
    assert.equal(finalStateMatches(retry.final, named(1), runId), true, JSON.stringify(retry.final));
    assert.equal(finalStateMatches(retry.final, named(0), runId), false);
  } finally { await database.dispose(); }
});

test("QA-F3: cleanup with a run-owned backend still connected, as the non-superuser owner", { timeout: 60000 }, async () => {
  const world = await afterOperation1();
  const { database, admin } = world;
  try {
    const state = await provisioned(world);
    const runtime = database.pool(fixed.runtimeRole, 1);
    const held = await runtime.connect();
    state.connections = [(await held.query(`SELECT current_user AS role, current_database() AS database, pg_backend_pid() AS pid,
      (SELECT backend_start::text FROM pg_stat_activity WHERE pid=pg_backend_pid()) AS "backendStart", 'NOT_OBSERVED' AS application`)).rows[0]];
    let outcome = "resolved";
    try { await cleanup(world, state); } catch (error) { outcome = JSON.stringify({ packageCode: error.packageCode, code: error.code, message: error.code ? error.message : undefined }); }
    const visible = (await admin.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE usename=$1", [fixed.runtimeRole])).rows[0].n;
    console.log("QA-F3 outcome", outcome, "backends still alive", visible, "login", JSON.stringify(await loginEnabled(admin)));
    assert.equal((await loginEnabled(admin)).on, false, "login is disabled first in any case");
    held.release(true);
  } finally { await database.dispose(); }
});

test("QA-F3b: the same, with the owner holding pg_monitor and pg_signal_backend as the staging catalogue records: cleanup ends the backend and passes", { timeout: 60000 }, async () => {
  const world = await afterOperation1();
  const { database, admin } = world;
  try {
    await admin.query("GRANT pg_monitor, pg_signal_backend TO postgres");
    const state = await provisioned(world);
    const runtime = database.pool(fixed.runtimeRole, 1);
    const held = await runtime.connect();
    held.on("error", () => {});
    state.connections = [(await held.query(`SELECT current_user AS role, current_database() AS database, pg_backend_pid() AS pid,
      (SELECT backend_start::text FROM pg_stat_activity WHERE pid=pg_backend_pid()) AS "backendStart", 'NOT_OBSERVED' AS application`)).rows[0]];
    const observed = await cleanup(world, state);
    console.log("QA-F3b", JSON.stringify(observed));
    assert.deepEqual(observed, { disabled: 2, connections: 0, locks: 0 });
    held.release(true);
  } finally { await database.dispose(); }
});

test("QA-F4: B failing part-way: A's result stands, B signs out once through the application, and a retry naming the inventory succeeds", { timeout: 90000 }, async () => {
  const world = await afterOperation1();
  const { database, admin, target } = world;
  try {
    const state = await provisioned(world);
    let puts = 0;
    const runId = randomUUID();
    const run = await faithfulRun(database, target, initialBaseline, runId, { patch: { request(method, path, send) {
      if (method === "PUT" && ++puts === 3) return send().then(() => { throw new Error("Synthetic lost response"); }); // A used two PUT plus stale: 4th below
      return send();
    } } });
    console.log("QA-F4 first", JSON.stringify({ failure: run.evidence.failure, aFailure: run.evidence.a.failure, aSteps: run.evidence.a.steps, aCleanup: run.evidence.a.cleanup, b: run.evidence.b }));
    assert.equal(run.evidence.a.failure, "PROOF_FAILED", "third PUT is A's stale save");
    assert.equal(run.evidence.b, null);
    assert.equal(run.stats.signOuts, 1);
    // Now fail B only, in a second window, after A's revision 1 and session 1.
    await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename=$1", [fixed.runtimeRole]); await sleep(100);
    await cleanup(world, state);
    const a1 = await athleteRow(admin, "a"); const b0 = await athleteRow(admin, "b");
    const second = { a: { fence: a1.fence, sessions: a1.sessions, active: a1.active, profileRevision: a1.revision }, b: { fence: b0.fence, sessions: b0.sessions, active: b0.active, profileRevision: b0.revision ?? 0 } };
    const state2 = await provisioned(world, second);
    let bPuts = 0; const runB = randomUUID();
    const failing = await faithfulRun(database, target, second, runB, { patch: { request(method, path, send, body) {
      if (method === "PUT" && String(body?.profile?.notes).includes("athlete B") && ++bPuts === 1) return send().then(() => { throw new Error("Synthetic lost response"); });
      return send();
    } } });
    console.log("QA-F4 second", JSON.stringify({ failure: failing.evidence.failure, a: failing.evidence.a.steps.length, bSteps: failing.evidence.b.steps, bCleanup: failing.evidence.b.cleanup, signOuts: failing.stats.signOuts }));
    assert.equal(failing.evidence.a.failure, null);
    assert.equal(failing.evidence.b.cleanup, "FAILURE_LOGOUT_OBSERVED");
    assert.equal(failing.stats.signOuts, 2, "A once, B once");
    await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename=$1", [fixed.runtimeRole]); await sleep(100);
    await cleanup(world, state2);
    // The lost save did commit and B logged out, so the final state alone agrees: finalVerified is true here and only `primary` keeps the status at FAILED_RECONCILE.
    console.log("QA-F4 final state agrees despite the failed proof", finalStateMatches(state2.final, second, runB));
    const a2 = await athleteRow(admin, "a"); const b1 = await athleteRow(admin, "b");
    assert.equal(a2.active, 0); assert.equal(b1.active, 0); assert.equal(b1.revision, 1, "the lost save committed");
    const third = { a: { fence: a2.fence, sessions: a2.sessions, active: a2.active, profileRevision: a2.revision }, b: { fence: b1.fence, sessions: b1.sessions, active: b1.active, profileRevision: b1.revision } };
    const state3 = await provisioned(world, third);
    const runC = randomUUID();
    const passing = await faithfulRun(database, target, third, runC);
    assert.equal(passing.evidence.failure, null, JSON.stringify(passing.evidence));
    await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename=$1", [fixed.runtimeRole]); await sleep(100);
    await cleanup(world, state3);
    assert.equal(finalStateMatches(state3.final, third, runC), true, JSON.stringify(state3.final));
  } finally { await database.dispose(); }
});

test("QA-F5 (re-review): an unverified token is signed out once, within the logout cap, and a sign-out failure is reported as needing reconciliation", { timeout: 60000 }, async () => {
  const world = await afterOperation1();
  const { database, target } = world;
  try {
    await provisioned(world);
    const a = await faithfulRun(database, target, initialBaseline, randomUUID(), { patch: { failVerify: subject => subject === target.a.subjectId } });
    console.log("QA-F5 A", JSON.stringify({ cleanup: a.evidence.a.cleanup, b: a.evidence.b, signOuts: a.stats.signOuts, logins: a.logins, https: a.budget.snapshot() }));
    assert.equal(a.evidence.a.cleanup, "UNVERIFIED_LOGIN_SIGNED_OUT"); assert.equal(a.stats.signOuts, 1); assert.deepEqual(a.logins, ["a"]);
    const b = await faithfulRun(database, target, initialBaseline, randomUUID(), { patch: { failVerify: subject => subject === target.b.subjectId } });
    console.log("QA-F5 B after A passed", JSON.stringify({ aOk: b.evidence.a.failure === null, bCleanup: b.evidence.b.cleanup, signOuts: b.stats.signOuts, logout: b.budget.snapshot().logout }));
    assert.equal(b.evidence.b.cleanup, "UNVERIFIED_LOGIN_SIGNED_OUT"); assert.equal(b.stats.signOuts, 2); assert.ok(b.budget.snapshot().logout <= 2);
  } finally { await database.dispose(); }
});

test("QA-F6: the work deadline firing mid-run: the child's own cleanup still logs out on the cleanup signal", { timeout: 60000 }, async () => {
  const world = await afterOperation1();
  const { database, admin, target } = world;
  try {
    await provisioned(world);
    const controller = new AbortController();
    const run = await faithfulRun(database, target, initialBaseline, randomUUID(), { work: controller.signal, patch: { request(method, path, send) {
      if (method === "PUT") { const pending = send(); setTimeout(() => controller.abort(), 0); return pending; }
      return send();
    } } });
    console.log("QA-F6", JSON.stringify({ failure: run.evidence.failure, steps: run.evidence.a.steps, cleanup: run.evidence.a.cleanup, signOuts: run.stats.signOuts }));
    assert.notEqual(run.evidence.failure, null); assert.equal(run.evidence.b, null);
    assert.equal(run.evidence.a.cleanup, "FAILURE_LOGOUT_OBSERVED");
    assert.equal((await athleteRow(admin, "a")).active, 0);
  } finally { await database.dispose(); }
});

// How long the child's own cleanup takes after work stops, at the highest latency the run permits. The parent kills at 15 seconds.
for (const [name, match] of [["activation", (m, p) => m === "POST" && p === "/auth/session"], ["the save", (m, p) => m === "PUT"], ["the logout", (m, p) => p === "/auth/logout"]]) {
  test(`QA-F7: work stopping during ${name} at 100 ms per statement: time left for the parent's 15 second grace`, { timeout: 120000 }, async () => {
    const world = await afterOperation1();
    const { database, admin, target } = world;
    try {
      await provisioned(world);
      const controller = new AbortController(); let abortedAt;
      const run = await faithfulRun(database, target, initialBaseline, randomUUID(), { latencyMs: 100, providerMs: 300, work: controller.signal, patch: { request(method, path, send) {
        if (!abortedAt && match(method, path)) { const pending = send(); setTimeout(() => { abortedAt = performance.now(); controller.abort(); }, 1500); return pending; }
        return send();
      } } });
      const row = await athleteRow(admin, "a");
      const summary = { after: Math.round(performance.now() - abortedAt), failure: run.evidence.a.failure, steps: run.evidence.a.steps.length, cleanup: run.evidence.a.cleanup, active: row.active, sql: run.budget.snapshot().sql, logout: run.stats.requests.filter(r => r.path === "/auth/logout").map(r => ({ status: r.status, ms: r.ms })) };
      console.log(`QA-F7 ${name}`, JSON.stringify(summary), "saved", JSON.stringify((await admin.query("SELECT revision FROM imulab_private.athlete_profiles")).rows));
      assert.ok(summary.after < 15000, JSON.stringify(summary));
    } finally { await database.dispose(); }
  });
}
