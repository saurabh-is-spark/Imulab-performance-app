import { networkAttempts } from "../http-local-only.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import https from "node:https";
import { EventEmitter } from "node:events";
import { createSupabaseProvider } from "../../../../src/auth/supabaseProvider.mjs";
import { loadMigrations } from "../../../../src/persistence/migrate.mjs";
import { retainedContinuation, cleanEnvironment } from "../application-install/binding-policy.mjs";
import { httpFixture } from "../application-http-fixture.mjs";
import { snapshot, provisionRuntime, cleanupRuntime } from "./database.mjs";
import { startPostgres } from "../../persistence/postgres.mjs";
import { runSchedule, cleanupDecision } from "./schedule.mjs";
import { dispatchBudget, guardHttps, requestKind, providerLogin } from "./dispatch.mjs";
import { validate, claim, outcome, scope, caps, fixed, hash, configuration } from "./policy.mjs";
import { privatePacket } from "./worker.mjs";
import { receipt, credentialDenial, exchangeChild, workCancellation } from "./execute.mjs";
import { createSocketDirectory, removeSocketDirectory, socketDirectory, budgetedClient } from "./local-resources.mjs";

const source = Object.freeze({ commit: "a".repeat(40), filesSha256: "b".repeat(64), dependenciesSha256: "c".repeat(64),
  nodeSha256: "d".repeat(64), nodeVersion: process.version, packageSha256: "e".repeat(64),
  configurationSha256: hash(JSON.stringify(configuration())), contractSha256: "f".repeat(64) });
const approved = () => ({ schemaVersion: "core-application-managed-approval-v1", scope, runId: randomUUID(), issuedAtMs: Date.now(),
  expiresAtMs: Date.now() + 300000, source, caps, operator: { projectRef: fixed.projectRef, hookBodySha256: fixed.hookBodySha256,
    evidenceSha256: "1".repeat(64), observedAtMs: Date.now() - 1000, hookEnabled: true, baselineEmpty: true, safeguardsVerified: true,
    cleanupReady: true, approvedBy: "synthetic-local-test" } });

test("distinct approval, exact pins, held/old rejection and synthetic one-use retirement", () => {
  const approval = approved();
  const check = value => { const text = JSON.stringify(value); return validate(text, hash(text), source); };
  assert.deepEqual(check(approval), approval);
  for (const patch of [{ schemaVersion: "core-application-binding-direct-approval-v2" }, { scope: "TEMPORARY_STAGING_DB_BOOTSTRAP_ONLY" },
    { runId: "5ab11197-73b8-4dff-8ea2-5f3954b9a302" }, { issuedAtMs: null }, { expiresAtMs: Date.now() + 1000 },
    { source: { ...source, packageSha256: "0".repeat(64) } }, { caps: { ...caps, login: 2 } },
    { operator: { ...approval.operator, cleanupReady: false } }, { operator: { ...approval.operator, observedAtMs: 0 } }]) {
    assert.throws(() => check({ ...approval, ...patch }));
  }
  const directory = mkdtempSync(join(tmpdir(), "app-claims-"));
  try {
    const digest = hash(JSON.stringify(approval)); const ledger = join(directory, "synthetic-ledger");
    const claimed = claim(approval, digest, ledger);
    assert.throws(() => claim(approval, digest, ledger));
    outcome(claimed, { status: "FAILED_RECONCILE" });
    assert.equal(JSON.parse(readFileSync(join(ledger, `retired-${approval.runId}.json`))).scope, scope);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("native HTTPS guard budgets every permitted endpoint before dispatch and refuses fallback", () => {
  let now = 0; const budget = dispatchBudget(() => now); let dispatched = 0;
  const previous = https.request; https.request = () => { dispatched += 1; return "native-marker"; };
  const restore = guardHttps(budget);
  const options = { hostname: `${fixed.projectRef}.supabase.co`, protocol: "https:", servername: `${fixed.projectRef}.supabase.co`,
    port: 443, method: "POST", path: "/auth/v1/token?grant_type=password", rejectUnauthorized: true, agent: false };
  try {
    assert.equal(https.request(options), "native-marker"); assert.equal(dispatched, 1);
    assert.throws(() => https.request(options), { packageCode: "BUDGET_EXHAUSTED" }); assert.equal(dispatched, 1);
    for (const patch of [{ hostname: "other.invalid" }, { path: "/auth/v1/logout?scope=global" }, { rejectUnauthorized: false }]) {
      assert.throws(() => requestKind({ ...options, ...patch }));
    }
    for (let index = 0; index < 20; index += 1) budget.take("user");
    assert.throws(() => budget.take("user")); now = caps.workMs;
    assert.throws(() => budget.take("logout"), { packageCode: "DEADLINE" });
    budget.cleanup(); budget.take("logout"); assert.throws(() => budget.take("logout")); assert.throws(() => budget.take("jwks"));
  } finally { restore(); https.request = previous; }
  assert.deepEqual(networkAttempts, []);
});

test("private packet excludes owner and strict receipt never admits raw credentials", () => {
  const directory = createSocketDirectory();
  try {
    const packet = { approvalText: "synthetic", approvalHash: "a".repeat(64), runtimePassword: "A".repeat(43), passwordA: "Synthetic-A-password", remainingMs: 60000, directory };
    assert.deepEqual(privatePacket(JSON.stringify(packet)), packet);
    for (const patch of [{ ownerPassword: "forbidden" }, { remainingMs: 100000 }, { passwordA: "short" }, { directory: tmpdir() }]) {
      assert.throws(() => privatePacket(JSON.stringify({ ...packet, ...patch })));
    }
    assert.throws(() => receipt(Buffer.from(JSON.stringify({ raw: packet.passwordA })), [packet.passwordA]));
    assert.throws(() => receipt(Buffer.from('{"status":"FAILED_RECONCILE"}')));
  } finally { removeSocketDirectory(directory); }
  assert.equal(existsSync(directory), false);
});

test("parent-owned resource cleanup and physical connection cap refuse before dispatch", async () => {
  const directory = createSocketDirectory();
  assert.equal(socketDirectory(directory), directory);
  removeSocketDirectory(directory); removeSocketDirectory(directory);
  assert.equal(existsSync(directory), false);
  let dispatched = 0;
  class Client { connect(callback) { dispatched += 1; queueMicrotask(() => callback(null)); } }
  const budget = dispatchBudget(); const controller = new AbortController();
  const Counted = budgetedClient(Client, budget, controller.signal);
  const connect = () => new Promise((resolve, reject) => new Counted().connect(error => error ? reject(error) : resolve()));
  for (let index = 0; index < 8; index += 1) await connect();
  await assert.rejects(connect(), { packageCode: "BUDGET_EXHAUSTED" });
  assert.equal(dispatched, 8); assert.equal(budget.snapshot().connections, 8);
  controller.abort(); await assert.rejects(connect(), { packageCode: "DEADLINE" });
  assert.equal(dispatched, 8);
});

test("actual private child exchange excludes owner, rejects secret output and reaps cancellation", { timeout: 10000 }, async () => {
  for (const mode of ["safe", "owner", "leak", "hang"]) {
    const directory = createSocketDirectory(); const controller = new AbortController();
    const state = { connections: [] };
    const packet = { approvalText: "synthetic-not-approved", approvalHash: "a".repeat(64), runtimePassword: "A".repeat(43),
      passwordA: "Synthetic.password.only", remainingMs: 20000, directory, ...(mode === "owner" ? { ownerPassword: "Synthetic.owner.forbidden" } : {}) };
    const child = spawn(process.execPath, [fileURLToPath(new URL("child-fixture.mjs", import.meta.url)), mode],
      { env: cleanEnvironment, stdio: ["ignore", "pipe", "pipe", "pipe", "pipe"] });
    let diagnostic = "";
    child.stderr.on("data", chunk => { const text = chunk.toString(); if (/^FIXTURE_[A-Z_]+\n$/.test(text)) diagnostic = text.trim(); });
    if (mode === "hang") child.stdio[4].once("data", () => controller.abort());
    try {
      const pending = exchangeChild(child, packet, controller.signal, state, {}, AbortSignal.timeout(3000))
        .catch(error => { throw new Error(diagnostic || "CHILD_EXCHANGE_FAILED", { cause: error }); });
      if (mode === "safe") assert.equal((await pending).evidence.failure, "PROOF_FAILED");
      else await assert.rejects(pending);
      assert.equal(state.childStopped, true);
      assert.equal(state.connections.length, mode === "owner" ? 0 : 1);
    } finally { child.kill("SIGKILL"); removeSocketDirectory(directory); }
    assert.equal(existsSync(directory), false);
  }
});

test("fresh credential denial accepts only authentication refusal and releases success once", async () => {
  for (const result of ["28P01", "28000", "ETIMEDOUT", "connected"]) {
    let released = 0; let ended = 0; let connects = 0;
    const pool = { async connect() {
      connects += 1;
      if (result !== "connected") throw Object.assign(new Error("Synthetic only"), { code: result });
      return { release: () => { released += 1; } };
    }, async end() { ended += 1; } };
    const pending = credentialDenial(pool, AbortSignal.timeout(1000));
    if (["28P01", "28000"].includes(result)) assert.equal(await pending, true);
    else await assert.rejects(pending);
    assert.equal(connects, 1); assert.equal(ended, 1); assert.equal(released, result === "connected" ? 1 : 0);
  }
});

test("operator interruption cancels work without cancelling the independent cleanup signal", () => {
  for (const name of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    const emitter = new EventEmitter(); const cancellation = workCancellation(emitter);
    const cleanup = new AbortController();
    emitter.emit(name);
    assert.equal(cancellation.signal.aborted, true); assert.equal(cleanup.signal.aborted, false);
    cancellation.dispose(); assert.deepEqual(emitter.eventNames(), []);
  }
});

test("login parser bounds and wipes private buffers on success, malformed body and dispatch failure", async () => {
  const original = https.request;
  try {
    for (const scenario of ["success", "wrong-subject", "overflow", "dispatch-error", "response-error"]) {
      let body; let responseBytes; let calls = 0;
      https.request = (options, callback) => {
        calls += 1;
        if (scenario === "dispatch-error") throw new Error("Synthetic dispatch failure");
        const request = new EventEmitter(); request.destroy = () => {};
        request.end = (value, complete) => {
          body = value; complete();
          queueMicrotask(() => {
            const response = new EventEmitter(); response.statusCode = 200;
            response.headers = { "content-type": "application/json" }; response.destroy = () => {};
            callback(response);
            responseBytes = scenario === "overflow" ? Buffer.alloc(65537, 65) : Buffer.from(JSON.stringify({ access_token: "synthetic-token",
              refresh_token: "synthetic-discarded-refresh", user: { id: scenario === "wrong-subject" ? randomUUID() : fixed.externalSubject } }));
            response.emit("data", responseBytes);
            if (scenario === "response-error") response.emit("error", new Error("Synthetic partial reply"));
            else response.emit("end");
          });
        };
        return request;
      };
      const pending = providerLogin(configuration(), "Synthetic.password.only", AbortSignal.timeout(1000));
      if (scenario === "success") assert.equal(await pending, "synthetic-token");
      else await assert.rejects(pending);
      assert.equal(calls, 1);
      if (body) assert.ok(body.every(value => value === 0));
      if (responseBytes) assert.ok(responseBytes.every(value => value === 0));
    }
  } finally { https.request = original; }
  assert.deepEqual(networkAttempts, []);
});

test("real SQL cleanup contains runtime before failed retained-state proof and read-only inventory is executable", { timeout: 30000 }, async context => {
  const database = await startPostgres(); let owner; let runtime;
  try {
    const admin = database.pool("core04_migrator");
    await admin.query(`CREATE ROLE postgres LOGIN SUPERUSER;
      CREATE ROLE imulab_session_runtime LOGIN NOINHERIT PASSWORD 'synthetic-only-runtime';
      CREATE ROLE imulab_identity_operator NOLOGIN NOINHERIT VALID UNTIL '-infinity';
      CREATE SCHEMA auth; CREATE TABLE auth.sessions(user_id uuid);
      CREATE SCHEMA imulab_staging_session_claims;
      CREATE FUNCTION imulab_staging_session_claims.custom_access_token_hook(jsonb) RETURNS jsonb LANGUAGE sql AS 'SELECT $1'`);
    const before = (await admin.query("SELECT to_jsonb(pg_roles) AS role FROM pg_roles WHERE rolname='imulab_identity_operator'")).rows[0].role;
    owner = await database.pool("postgres").connect();
    runtime = await database.pool(fixed.runtimeRole).connect(); runtime.on("error", () => {});
    const identity = (await runtime.query(`SELECT current_user AS role,current_database() AS database,pg_backend_pid() AS pid,
      (SELECT backend_start::text FROM pg_stat_activity WHERE pid=pg_backend_pid()) AS "backendStart",'NOT_OBSERVED' AS application`)).rows[0];
    const state = { connections: [identity], retained: "deliberately-missing-local-binding", metadata: "not-used" };
    await assert.rejects(cleanupRuntime(owner, state), { packageCode: "TARGET_MISMATCH" });
    assert.equal(state.passwordClearedAcknowledged, true);
    const contained = (await admin.query(`SELECT NOT rolcanlogin AS disabled,rolpassword IS NULL AS cleared,rolvaliduntil='-infinity'::timestamptz AS expired
      FROM pg_authid WHERE rolname='imulab_session_runtime'`)).rows[0];
    assert.deepEqual(contained, { disabled: true, cleared: true, expired: true });
    assert.deepEqual((await admin.query("SELECT to_jsonb(pg_roles) AS role FROM pg_roles WHERE rolname='imulab_identity_operator'")).rows[0].role, before);
    runtime.release(true); runtime = undefined;
    assert.equal(await credentialDenial(database.pool(fixed.runtimeRole), AbortSignal.timeout(3000)), true);
    await owner.query("SELECT pg_advisory_unlock(19482026,5)");
    const results = await owner.query(readFileSync(new URL("inventory.sql", import.meta.url), "utf8"));
    const inventory = results.find(result => result.rows[0]?.receipt)?.rows[0].receipt;
    assert.equal(inventory.schemaVersion, "core-application-managed-inventory-v1");
    assert.equal(inventory.provider_sessions, 0); assert.equal(inventory.restricted_connections, 0);
    assert.equal(inventory.restricted_locks, 0); assert.equal(inventory.guard_locks, 0);
    assert.equal(inventory.exact_bootstrap, 0);
    assert.equal(inventory.hook_disabled, "DASHBOARD_RECEIPT_REQUIRED");
  } finally {
    runtime?.release(true); owner?.release(true); await database.dispose();
    assert.equal(existsSync(database.directory), false); assert.deepEqual(networkAttempts, []);
    context.diagnostic("Local superuser/provider-schema stand-ins only; runtime contained, operator unchanged, database removed; no managed inventory");
  }
});

test("uncertain activation/logout cleanup decisions never replay possible signout", () => {
  assert.equal(cleanupDecision({ verified: false, logoutAttempted: false, snapshot: { session: null } }), "RECONCILE_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: false }), "RECONCILE_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: true, snapshot: { session: { revoked: false } } }), "RECONCILE_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: false, snapshot: { session: { revoked: true } } }), "RECONCILE_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: false, snapshot: { session: null } }), "PROVIDER_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: false, snapshot: { session: { revoked: false } } }), "APPLICATION_LOGOUT_ONCE");
});

test("schedule failure reconciliation uses durable state and never replays uncertain logout", async () => {
  for (const scenario of ["wrong-subject", "activation-absent", "activation-committed", "activation-unknown", "logout-unknown"]) {
    let active = false; let samples = 0; let logoutCalls = 0; let signouts = 0; let closes = 0;
    const anchor = 1000000; const externalSubject = randomUUID(); const sessionId = randomUUID();
    const response = { user: { id: "synthetic", role: "client", displayName: "", capabilities: [] }, expiresAt: new Date(anchor + 900000).toISOString() };
    const evidence = await runSchedule({ subjectId: "synthetic", externalSubject,
      login: async () => "synthetic-token",
      verify: async () => ({ sub: scenario === "wrong-subject" ? randomUUID() : externalSubject, session_id: sessionId, imulab_session_started_ms: anchor, exp: (anchor + 900000) / 1000 }),
      async sample() {
        samples += 1;
        if (scenario === "activation-unknown" && samples > 1) throw new Error("Unknown durable state");
        return { now: anchor + 1000, session: active ? { started: anchor, activity: anchor, revoked: false } : null };
      },
      signOut: async () => { signouts += 1; return { status: "succeeded" }; },
      providerCheck: async () => ({ status: "invalid" }),
      open: async () => ({ close: async () => { closes += 1; }, async request(method, path) {
        if (path === "/auth/logout") {
          logoutCalls += 1;
          if (scenario === "logout-unknown") throw new Error("Possibly sent signout");
          return { status: 200, body: { revoked: true, cleanup: "succeeded" } };
        }
        if (method === "POST") {
          active = scenario !== "activation-absent";
          if (scenario !== "logout-unknown") throw new Error("Activation response unavailable");
        }
        return { status: 200, body: response };
      } }),
    }, AbortSignal.timeout(1000), AbortSignal.timeout(1000));
    assert.notEqual(evidence.failure, null);
    assert.equal(signouts, scenario === "activation-absent" ? 1 : 0);
    assert.equal(logoutCalls, ["activation-committed", "logout-unknown"].includes(scenario) ? 1 : 0);
    if (scenario === "wrong-subject") { assert.equal(samples, 0); assert.equal(evidence.signedAnchor, null); assert.equal(closes, 0); }
    else assert.ok(closes > 0);
    assert.equal(evidence.cleanup, scenario === "activation-absent" ? "ABSENT_APPLICATION_PROVIDER_DENIAL_OBSERVED" :
      scenario === "activation-committed" ? "FAILURE_LOGOUT_OBSERVED" : "RECONCILIATION_REQUIRED");
  }
});

test("catalogue drift fails before any temporary credential change", async () => {
  const sql = [];
  const client = { async query(statement) {
    sql.push(statement);
    if (statement.includes("pg_try_advisory_lock")) return { rows: [{ role: "postgres", database: "postgres", version: "170006", locked: true }] };
    if (statement.includes("AS digest, metadata")) return { rows: [{ digest: "0".repeat(64) }] };
    return { rows: [] };
  } };
  const state = {};
  await assert.rejects(provisionRuntime(client, { verifier: "unused" }, state), { packageCode: "TARGET_MISMATCH" });
  assert.equal(state.touched, undefined); assert.equal(sql.some(statement => statement.startsWith("ALTER ROLE")), false);
  assert.ok(sql.some(statement => statement.includes("Unexpected direct or effective hook privileges")));
});

test("accepted catalogue uses migration ordinals and provisions only runtime after every guard", async () => {
  const statements = [];
  let providerSessions = 0; let bootstrapOperator = fixed.operatorRole;
  const migrations = await loadMigrations();
  const identity = { subject_id: fixed.subjectId, issuer: fixed.issuer, external_subject: fixed.externalSubject,
    client_id: fixed.subjectId, partner_id: null, role: "client" };
  const metadata = { roles: [fixed.runtimeRole, fixed.operatorRole].map(name => ({ name, login: false, super: false, createdb: false,
    createrole: false, inherit: false, replication: false, bypassrls: false, config: null })), unexpected_memberships: [],
    ledger: migrations.map((entry, index) => ({ name: entry.name, checksum: entry.checksum, version: index + 1 })) };
  const client = { async query(statement) {
    statements.push(statement);
    if (statement.includes("pg_try_advisory_lock")) return { rows: [{ role: "postgres", database: "postgres", version: "170006", locked: true }] };
    if (statement.includes("AS digest, metadata")) return { rows: [{ digest: fixed.installedDigest, metadata }] };
    if (statement.includes("AS original_approval")) return { rows: [{ users: [{ revision: 1, data: { id: fixed.subjectId } }],
      history: [{ revision: 1, data: { id: fixed.subjectId } }], approval: [identity],
      bootstrap_audit: [{ request_id: "079e261b-2a44-42cc-bc3d-57411937e1df", operator_role: bootstrapOperator }],
      principal: [{ ...identity, enabled: true, bootstrap_id: retainedContinuation.approvalId }], mapping: [identity], original_approval: 1, capabilities: 0, assignments: 0 }] };
    if (statement.includes("AS sessions")) return { rows: [{ sessions: 0, provider_sessions: providerSessions, connections: 0, fence: 1, expired: 2, hook: fixed.hookBodySha256 }] };
    if (statement.includes("AS expiry")) return { rows: [{ expiry: new Date(Date.now() + 900000).toISOString() }] };
    return { rows: [] };
  } };
  const verifier = `SCRAM-SHA-256$4096:${"A".repeat(22)}==$${"A".repeat(43)}=:${"A".repeat(43)}=`;
  const state = {};
  await provisionRuntime(client, { verifier }, state);
  assert.equal(state.touched, true); assert.equal(state.commitUnknown, false);
  const changes = statements.filter(statement => statement.startsWith("ALTER ROLE"));
  assert.equal(changes.length, 1); assert.match(changes[0], /^ALTER ROLE imulab_session_runtime LOGIN PASSWORD /);
  assert.equal(statements.at(-1), "COMMIT");
  assert.ok(statements.findIndex(statement => statement.includes("AS digest, metadata")) < statements.indexOf(changes[0]));
  for (const reason of ["provider-session", "original-audit"]) {
    statements.length = 0;
    providerSessions = reason === "provider-session" ? 1 : 0;
    bootstrapOperator = reason === "original-audit" ? "unexpected-role" : fixed.operatorRole;
    const refused = {};
    await assert.rejects(provisionRuntime(client, { verifier }, refused), { packageCode: "TARGET_MISMATCH" });
    assert.equal(refused.touched, undefined); assert.equal(statements.some(statement => statement.startsWith("ALTER ROLE")), false);
  }
});

test("bounded package schedule uses real HTTP/provider adapter/PostgreSQL and positive signed expiry evidence", { timeout: 30000 }, async context => {
  const fixture = await httpFixture(); const store = fixture.store;
  try {
    const input = await fixture.reset();
    await store.admin.query("UPDATE imulab_private.users SET revision=revision+1,data=$1 WHERE environment='synthetic' AND id='principal-a'", [{ id: "principal-a" }]);
    const budget = dispatchBudget(); const original = store.transport;
    let signedOut = false;
    store.transport = (url, options) => {
      budget.take(url.endsWith("jwks.json") ? "jwks" : url.endsWith("/user") ? "user" : "logout");
      return original(url, options);
    };
    store.state.provider = (options, json) => signedOut ? json({ code: "session_not_found" }, 403) : json({ id: store.subject, is_anonymous: false });
    store.state.cleanup = () => { signedOut = true; return new Response(null, { status: 204 }); };
    const clients = new Set();
    store.state.beforeSql = (kind, sql, raw) => { budget.take("sql"); if (!clients.has(raw.processID)) { clients.add(raw.processID); budget.take("connections"); } };
    const provider = createSupabaseProvider(store.provider, { transport: store.transport });
    const signal = AbortSignal.timeout(20000);
    const evidence = await runSchedule({ subjectId: "principal-a", externalSubject: store.subject,
      login: async () => { budget.take("login"); return input.request.token; },
      async verify(token) {
        const observed = await snapshot(store.pool, store.source, store.sessionId, "principal-a", signal);
        return provider.verify(token, { nowMs: observed.now, issuer: store.source.issuer, signal });
      },
      sample: sessionId => snapshot(store.pool, store.source, sessionId, "principal-a", signal),
      signOut: token => provider.provider.signOut(token, { signal }), providerCheck: token => provider.provider.check(token, { signal }),
      async open() {
        const app = await fixture.open();
        return { close: app.close, request: async (method, path, token) => { budget.take("http"); return app.request({ method, path, token }); } };
      },
    }, signal, signal);
    assert.equal(evidence.failure, null, JSON.stringify(evidence)); assert.equal(evidence.denial, true); assert.equal(evidence.projections.length, 3);
    assert.equal(evidence.signedAnchor.startedAtMs, input.started);
    assert.ok(evidence.projections.every(projection => projection.durableAnchor === input.started && projection.expectedExpiry === projection.receivedExpiry));
    const report = { schemaVersion: "core-application-managed-child-v1", evidence, dispatch: budget.snapshot(), poolsClosed: true };
    assert.deepEqual(receipt(Buffer.from(JSON.stringify(report)), [input.request.token]), report);
    context.diagnostic(JSON.stringify({ dispatch: budget.snapshot(), projectionCount: 3, signedAnchorMatches: true }));
    assert.equal((await store.admin.query("SELECT revocation_reason FROM imulab_private.identity_sessions")).rows[0].revocation_reason, "logout");
    assert.equal((await store.admin.query("SELECT count(*)::int AS count FROM imulab_private.operations")).rows[0].count, 3);
  } finally {
    await fixture.dispose(); assert.equal(existsSync(store.database.directory), false); assert.deepEqual(networkAttempts, []);
    context.diagnostic("Disposable PostgreSQL/private HTTP sockets removed; no managed/external requests; login and transport are local doubles");
  }
});

test("additive private two-field form and narrow legacy entry compatibility through actual PTY", () => {
  const module = new URL("../../platform-e1/terminal-input.mjs", import.meta.url).href;
  for (const [method, attempts, expected] of [
    ["readApplicationCredentials", ["Synthetic.Owner-password", "tiny", "Synthetic.A-password"], { ownerPassword: "Synthetic.Owner-password", passwordA: "Synthetic.A-password" }],
    ["readOwnerPassword", ["Synthetic.Owner-password"], "Synthetic.Owner-password"],
    ["readTerminalCredentials", ["sb_publishable_SyntheticKey", "Synthetic.A-password", "Synthetic.B-password"],
      { publishableKey: "sb_publishable_SyntheticKey", passwordA: "Synthetic.A-password", passwordB: "Synthetic.B-password" }],
  ]) {
    const result = spawnSync("/usr/bin/python3", [fileURLToPath(new URL("terminal-fixture.py", import.meta.url))],
      { encoding: "utf8", timeout: 10000, input: JSON.stringify({ node: process.execPath, module, method, attempts }) });
    assert.equal(result.status, 0, result.stderr);
    const observed = JSON.parse(result.stdout);
    assert.equal(observed.hidden, true); assert.equal(observed.restored, true);
    assert.ok(observed.output.includes(hash(JSON.stringify(expected))));
    for (const value of attempts) assert.equal(observed.output.includes(value), false);
    if (method === "readApplicationCredentials") { assert.match(observed.output, /Account A password/); assert.doesNotMatch(observed.output, /Account B password|publishable key/); }
  }
});
