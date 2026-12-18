import { networkAttempts } from "../http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, cpSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { generateKeyPair, exportJWK, SignJWT, decodeJwt } from "jose";
import { startPostgres } from "../../persistence/postgres.mjs";
import { migrationFiles } from "../../../../src/persistence/migrate.mjs";
import { createApplicationServer } from "../../../../src/application.mjs";
import { createSupabaseProvider } from "../../../../src/auth/supabaseProvider.mjs";
import { sessionDeadline } from "../../../../src/auth/sessionClock.mjs";
import * as accepted from "../application-install/accepted/persistence/migrate.mjs";
import { temporaryCredential } from "../application-install/binding-database.mjs";
import { root } from "../application-install/binding-policy.mjs";
import { buildOperation1, legacyMetadataDigestSql, readMigration4, staging, tableDefinitionDigestSql, loadPins, STAGING_LEGACY_METADATA_DIGEST } from "../profile-operation1/build-package.mjs";
import { caps, fixed, hash, scope, schemaVersion, validate, claim, outcome, athletes, stagingTarget, initialBaseline, validBaseline, syntheticProfile,
  observedPins, requirePins, digestTree, configuration, capabilities, ledger, code } from "./policy.mjs";
import { dispatchBudget, requestKind } from "./dispatch.mjs";
import { runSchedule, cleanupDecision, expectedSteps, sameContent } from "./schedule.mjs";
import { provisionRuntime, cleanupRuntime, snapshot, peekProfile, measureRoundTrip } from "./database.mjs";
import { receipt, finalStateMatches, credentialDenial, recordBackend, exchangeChild } from "./execute.mjs";
import { privatePacket, socketRequest, budgetedClient, createRuntimePool } from "./worker.mjs";
import { createSocketDirectory, removeSocketDirectory } from "../application-managed/local-resources.mjs";
import * as recovery from "./recovery.mjs";

const here = file => new URL(file, import.meta.url);
const sessionExpiry = () => sessionDeadline({ startedAtMs: 1000, lastActivityAtMs: 1000, tokenExpiresAtMs: 2000000 });
const source = Object.freeze({ commit: "a".repeat(40), filesSha256: "b".repeat(64), dependenciesSha256: "c".repeat(64), nodeSha256: "d".repeat(64),
  nodeVersion: process.version, packageSha256: "e".repeat(64), pinsSha256: "f".repeat(64), configurationSha256: hash(JSON.stringify(configuration())) });
const approved = () => ({ schemaVersion, scope, runId: randomUUID(), issuedAtMs: Date.now(), expiresAtMs: Date.now() + 300000, source, caps, baseline: initialBaseline,
  operator: { projectRef: fixed.projectRef, hookBodySha256: fixed.hookBodySha256, evidenceSha256: "1".repeat(64), observedAtMs: Date.now() - 1000,
    hookEnabled: true, baselineObserved: true, safeguardsVerified: true, cleanupReady: true, approvedBy: "synthetic-local-test" } });

/** A database in the state Operation 1 left on staging: owner shaped like staging's postgres role, migration 4 installed by the real install script. */
async function afterOperation1() {
  const database = await startPostgres({ migrationPrefix: migrationFiles.slice(0, 3) });
  const admin = database.pool("core04_migrator");
  for (const role of [staging.runtimeRole, staging.operatorRole]) {
    await admin.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS VALID UNTIL '-infinity'`);
  }
  await accepted.grantRuntime(admin, staging.runtimeRole);
  await accepted.grantIdentityOperator(admin, { role: staging.operatorRole, environment: staging.environment, issuer: staging.issuer });
  const a = { ...athletes.a, approvedBy: "user:seed:rehearsal", auditRole: "core04_migrator" };
  const scoped = await admin.connect();
  try {
    await scoped.query("BEGIN");
    await scoped.query("SELECT set_config('imulab.environment','staging',true), set_config('imulab.principal_id','core04_migrator',true), set_config('imulab.request_id',$1,true)", [a.requestId]);
    await scoped.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('staging',$1,jsonb_build_object('id',$1::text))", [a.subjectId]);
    await scoped.query(`INSERT INTO imulab_private.identity_bootstraps(environment,id,subject_id,issuer,external_subject,client_id,partner_id,role,approved_by,approved_at)
      VALUES ('staging',$1,$2,$3,$4,$2,NULL,'client',$5,clock_timestamp())`, [a.approvalId, a.subjectId, staging.issuer, a.externalSubject, a.approvedBy]);
    await scoped.query("INSERT INTO imulab_private.subject_mappings(environment,issuer,external_subject,subject_id) VALUES ('staging',$1,$2,$3)", [staging.issuer, a.externalSubject, a.subjectId]);
    await scoped.query(`INSERT INTO imulab_private.identity_principals(environment,subject_id,issuer,external_subject,client_id,partner_id,role,bootstrap_id)
      VALUES ('staging',$1,$2,$3,$1,NULL,'client',$4)`, [a.subjectId, staging.issuer, a.externalSubject, a.approvalId]);
    await scoped.query("COMMIT");
  } catch (error) { await scoped.query("ROLLBACK").catch(() => {}); throw error; } finally { scoped.release(); }
  await admin.query("CREATE ROLE postgres LOGIN NOSUPERUSER CREATEDB CREATEROLE REPLICATION BYPASSRLS IN ROLE pg_monitor, pg_signal_backend");
  // On staging postgres created these roles, which gives it ADMIN over them and nothing more.
  for (const role of [staging.runtimeRole, staging.operatorRole]) await admin.query(`GRANT ${role} TO postgres WITH ADMIN TRUE, INHERIT FALSE, SET FALSE`);
  await admin.query(`DO $$ DECLARE r record; BEGIN
    ALTER SCHEMA imulab_private OWNER TO postgres;
    FOR r IN SELECT c.oid::regclass::text AS name, c.relkind FROM pg_class c WHERE c.relnamespace='imulab_private'::regnamespace AND c.relkind IN ('r','S','v','m','p') LOOP
      EXECUTE format('ALTER %s %s OWNER TO postgres', CASE r.relkind WHEN 'S' THEN 'SEQUENCE' WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW' ELSE 'TABLE' END, r.name);
    END LOOP;
    FOR r IN SELECT p.oid::regprocedure::text AS name FROM pg_proc p WHERE p.pronamespace='imulab_private'::regnamespace LOOP
      EXECUTE format('ALTER FUNCTION %s OWNER TO postgres', r.name);
    END LOOP;
  END $$`);
  // Stand-ins for what Supabase provides on staging.
  await admin.query(`CREATE SCHEMA auth; CREATE TABLE auth.sessions(user_id uuid);
    CREATE TABLE auth.users(id uuid, email_confirmed_at timestamptz, banned_until timestamptz, deleted_at timestamptz);
    GRANT USAGE ON SCHEMA auth TO postgres; GRANT SELECT ON auth.sessions, auth.users TO postgres;
    INSERT INTO auth.users VALUES ('${athletes.a.externalSubject}',now(),NULL,NULL),('${athletes.b.externalSubject}',now(),NULL,NULL);
    CREATE SCHEMA imulab_staging_session_claims;
    CREATE FUNCTION imulab_staging_session_claims.custom_access_token_hook(jsonb) RETURNS jsonb LANGUAGE sql AS 'SELECT $1';
    GRANT USAGE ON SCHEMA imulab_staging_session_claims TO postgres`);
  const owner = database.pool("postgres");
  const digest = (await owner.query(`SELECT ${legacyMetadataDigestSql("postgres")} AS digest`)).rows[0].digest;
  await owner.query(buildOperation1({ ...staging, legacyMetadataDigest: digest }, await readMigration4()).installSql);
  const target = { ...stagingTarget, a, hookVerifySql: "SELECT 1", hookBodySha256: hash("SELECT $1"), legacyDigest: digest };
  return { database, admin, owner, target };
}

const ownerClient = async owner => {
  const raw = await owner.connect();
  // The run closes this connection, which frees the guard lock some time later. Freed here first, so a refusal below can only come from the check under test.
  return { query: (sql, values) => raw.query(sql, values), async release() { await raw.query("SELECT pg_advisory_unlock_all()"); raw.release(true); } };
};

test("staging target pins equal what the Operation 1 verifier checked on staging", () => {
  assert.equal(stagingTarget.legacyDigest, STAGING_LEGACY_METADATA_DIGEST);
  assert.equal(stagingTarget.tableDigest, loadPins().tableDefinitionDigest);
  assert.equal(ledger[3].checksum, loadPins().migration4Sha256);
  for (const key of ["a", "b"]) {
    assert.equal(athletes[key].subjectId, staging[key].subjectId); assert.equal(athletes[key].externalSubject, staging[key].externalSubject);
  }
  assert.equal(athletes.b.approvalId, staging.b.approvalId); assert.equal(athletes.b.requestId, staging.b.requestId); assert.equal(athletes.b.approvedBy, staging.b.approvedBy);
  assert.deepEqual([...capabilities], [...staging.capabilities]);
});

test("the package's source pins equal this tree and any difference refuses", () => {
  const pins = JSON.parse(readFileSync(here("pins.json"), "utf8"));
  assert.deepEqual(requirePins(observedPins(), pins), observedPins());
  for (const key of Object.keys(pins)) assert.throws(() => requirePins(observedPins(), { ...pins, [key]: "0".repeat(64) }), { packageCode: "SOURCE_MISMATCH" });
  assert.throws(() => requirePins(observedPins(), { ...pins, extra: "0".repeat(64) }), { packageCode: "SOURCE_MISMATCH" });
  const { src, ...missing } = pins;
  assert.throws(() => requirePins(observedPins(), missing), { packageCode: "SOURCE_MISMATCH" });

  // One changed byte in a copy of the source tree changes its digest, and a symbolic link refuses outright.
  const directory = mkdtempSync(join(tmpdir(), "op2-tree-"));
  try {
    cpSync(join(root, "imulab-backend/src"), join(directory, "src"), { recursive: true });
    assert.equal(digestTree(join(directory, "src")), pins.src);
    writeFileSync(join(directory, "src/application.mjs"), `${readFileSync(join(directory, "src/application.mjs"), "utf8")} `);
    assert.notEqual(digestTree(join(directory, "src")), pins.src);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("approval: exact pins, old runs and bad baselines are refused, and it can be claimed only once", () => {
  const approval = approved();
  const check = value => { const text = JSON.stringify(value); return validate(text, hash(text), source); };
  assert.deepEqual(check(approval), approval);
  for (const patch of [{ schemaVersion: "core-application-managed-approval-v1" }, { scope: "ONE_BOUND_A_APPLICATION_SESSION" }, { runId: "5ab11197-73b8-4dff-8ea2-5f3954b9a302" },
    { issuedAtMs: null }, { issuedAtMs: Date.now() + 60000 }, { expiresAtMs: Date.now() + 1000 }, { expiresAtMs: Date.now() + 1000000 },
    { source: { ...source, packageSha256: "0".repeat(64) } }, { source: { ...source, extra: "x" } }, { caps: { ...caps, login: 3 } },
    { baseline: { a: initialBaseline.a } }, { baseline: { ...initialBaseline, b: { ...initialBaseline.b, fence: 1 } } },
    { baseline: { ...initialBaseline, a: { ...initialBaseline.a, sessions: -1 } } }, { baseline: { ...initialBaseline, a: { ...initialBaseline.a, sessions: 1.5 } } },
    { operator: { ...approval.operator, cleanupReady: false } }, { operator: { ...approval.operator, hookEnabled: false } },
    { operator: { ...approval.operator, observedAtMs: 0 } }, { operator: { ...approval.operator, projectRef: "abcdefghijklmnopqrst" } }]) {
    assert.throws(() => check({ ...approval, ...patch }), { packageCode: /APPROVAL_INVALID|SOURCE_MISMATCH/ }, JSON.stringify(Object.keys(patch)));
  }
  const directory = mkdtempSync(join(tmpdir(), "op2-claims-"));
  try {
    const digest = hash(JSON.stringify(approval)); const claimLedger = join(directory, "synthetic-ledger");
    const claimed = claim(approval, digest, claimLedger);
    assert.throws(() => claim(approval, digest, claimLedger));
    outcome(claimed, { status: "FAILED_RECONCILE" });
    assert.equal(JSON.parse(readFileSync(join(claimLedger, `retired-${approval.runId}.json`))).scope, scope);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("the budget and request guard refuse anything outside the permitted endpoints and counts", () => {
  let now = 0; const budget = dispatchBudget(() => now);
  const options = { hostname: `${fixed.projectRef}.supabase.co`, protocol: "https:", servername: `${fixed.projectRef}.supabase.co`, port: 443,
    method: "POST", path: "/auth/v1/token?grant_type=password", rejectUnauthorized: true, agent: false };
  assert.equal(requestKind(options), "login");
  for (const patch of [{ hostname: "other.invalid" }, { path: "/auth/v1/logout?scope=global" }, { path: "/auth/v1/signup" }, { rejectUnauthorized: false }, { agent: undefined }]) {
    assert.throws(() => requestKind({ ...options, ...patch }), { packageCode: "TARGET_MISMATCH" });
  }
  budget.take("login"); budget.take("login"); assert.throws(() => budget.take("login"), { packageCode: "BUDGET_EXHAUSTED" });
  assert.throws(() => budget.take("other"), { packageCode: "BUDGET_EXHAUSTED" });
  now = caps.workMs; assert.throws(() => budget.take("user"), { packageCode: "DEADLINE" });
});

test("the private packet never admits the owner password and needs both athletes", () => {
  const directory = createSocketDirectory();
  try {
    const packet = { approvalText: "synthetic", approvalHash: "a".repeat(64), runtimePassword: "A".repeat(43), passwordA: "Synthetic-A-password", passwordB: "Synthetic-B-password", remainingMs: 60000, directory };
    assert.deepEqual(privatePacket(JSON.stringify(packet)), packet);
    const { passwordB, ...withoutB } = packet;
    for (const value of [{ ...packet, ownerPassword: "forbidden" }, withoutB, { ...packet, remainingMs: caps.workMs + 1 }, { ...packet, passwordB: "short" }, { ...packet, directory: tmpdir() }]) {
      assert.throws(() => privatePacket(JSON.stringify(value)));
    }
  } finally { removeSocketDirectory(directory); }
});

const passed = (key, projections) => ({ signedAnchor: { sessionId: randomUUID(), startedAtMs: 1000, tokenExpiresAtMs: 901000 },
  projections: Array.from({ length: projections }, () => ({ beforeNow: 2000, beforeActivity: 1000, expectedExpiry: 901000, receivedExpiry: 901000, durableAnchor: 1000, durableActivity: 2000 })),
  steps: [...expectedSteps[key]], cleanup: "PROVIDER_LOGOUT_OBSERVED_INDEPENDENT_INVENTORY_REQUIRED", failure: null });
const goodReceipt = () => ({ schemaVersion: "profile-operation2-child-v1", poolsClosed: true,
  dispatch: { https: 30, login: 2, jwks: 2, user: 24, logout: 2, sql: 500, connections: 5, http: 18 }, evidence: { a: passed("a", 2), b: passed("b", 1), failure: null } });
const parse = value => receipt(Buffer.from(JSON.stringify(value)));

test("the receipt is refused if a check was skipped, a count is wrong or a secret leaked", () => {
  const valid = goodReceipt(); assert.deepEqual(parse(valid), valid);
  const mutate = change => { const value = goodReceipt(); change(value); return value; };
  for (const bad of [
    mutate(v => { v.evidence.a.steps.pop(); }), mutate(v => { v.evidence.b.steps = v.evidence.b.steps.filter(s => s !== "OTHER_UNCHANGED"); }),
    mutate(v => { v.evidence.b.steps[5] = "OTHER_UNCHANGED"; }), mutate(v => { v.evidence.a.projections.pop(); }), mutate(v => { v.evidence.b = null; }),
    mutate(v => { v.dispatch.login = 1; v.dispatch.https = 29; }), mutate(v => { v.dispatch.https = 31; }), mutate(v => { v.dispatch.http = 17; }), mutate(v => { v.dispatch.sql = caps.childSql + 1; }),
    mutate(v => { v.poolsClosed = false; }), mutate(v => { v.evidence.a.extra = "x"; }), mutate(v => { v.evidence.a.failure = "PROOF_FAILED"; }),
    mutate(v => { v.evidence.b.projections[0].receivedExpiry = 1; }), { status: "FAILED_RECONCILE" },
  ]) assert.throws(() => parse(bad), { packageCode: "CHILD_FAILED" });
  const secret = "Synthetic.secret.value";
  // A duplicate key leaves the parsed shape valid, so only the byte scan can refuse this one.
  const duplicate = Buffer.from(`{"schemaVersion":"${secret}",${JSON.stringify(goodReceipt()).slice(1)}`);
  assert.equal(receipt(duplicate).schemaVersion, "profile-operation2-child-v1");
  assert.throws(() => receipt(duplicate, [secret]), { packageCode: "CHILD_FAILED" });
  // An honest failure in A with B never started is a valid report of failure, not a pass.
  const stopped = mutate(v => { v.evidence.a = { signedAnchor: null, projections: [], steps: [], cleanup: "RECONCILIATION_REQUIRED", failure: "PROOF_FAILED" }; v.evidence.b = null; v.evidence.failure = "PROOF_FAILED"; });
  assert.equal(parse(stopped).evidence.failure, "PROOF_FAILED");
});

test("cleanup decisions never replay a possibly sent signout", () => {
  assert.equal(cleanupDecision({ verified: false, logoutAttempted: false, snapshot: { session: null } }), "RECONCILE_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: false }), "RECONCILE_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: true, snapshot: { session: { revoked: false } } }), "RECONCILE_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: false, snapshot: { session: { revoked: true } } }), "RECONCILE_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: false, snapshot: { session: null } }), "PROVIDER_ONLY");
  assert.equal(cleanupDecision({ verified: true, logoutAttempted: false, snapshot: { session: { revoked: false } } }), "APPLICATION_LOGOUT_ONCE");
});

test("the owner's final view must agree with the run", () => {
  const runId = randomUUID();
  const row = label => ({ sessions: 1, active: 0, provider_sessions: 0, fence: 5, profile_revision: 1, profile: syntheticProfile(label, runId) });
  const good = () => ({ a: row("A"), b: row("B") });
  assert.equal(finalStateMatches(good(), initialBaseline, runId), true);
  for (const change of [v => { v.a.profile_revision = 2; }, v => { v.b.profile_revision = 0; }, v => { v.a.profile = syntheticProfile("B", runId); }, v => { v.b.profile.notes = "changed"; },
    v => { v.a.sessions = 2; }, v => { v.b.active = 1; }, v => { v.a.provider_sessions = 1; }, v => { v.b.fence = 3; }]) {
    const value = good(); change(value);
    assert.equal(finalStateMatches(value, initialBaseline, runId), false);
  }
  assert.equal(finalStateMatches(good(), initialBaseline, randomUUID()), false);
});

test("two synthetic profiles never carry the same content", () => {
  const runId = randomUUID();
  assert.equal(sameContent(syntheticProfile("A", runId), syntheticProfile("B", runId)), false);
  assert.ok(validBaseline(initialBaseline));
});

/** The real application, session authority, policies and HTTP routes against the post-Operation-1 database. Only the provider is synthetic. */
async function rehearsal(database, target, baseline, runId, patch = {}) {
  const budget = dispatchBudget(undefined, caps.workMs);
  const pair = await generateKeyPair("ES256", { extractable: true });
  const key = { ...await exportJWK(pair.publicKey), alg: "ES256", kid: "op2-synthetic", use: "sig" };
  const issuer = fixed.issuer;
  const signedOut = new Set();
  const providerConfig = { projectRef: fixed.projectRef, issuer, jwksUrl: `${issuer}/.well-known/jwks.json`, publishableKey: "sb_publishable_SYNTHETIC_ONLY",
    budgets: { requestMs: 800, responseBytes: 32768, headerBytes: 8192, jwksCacheMs: 60000, jwksCooldownMs: 20, jwksMaxKeys: 8 } };
  const transport = async (url, options) => {
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
    if (url === providerConfig.jwksUrl) { budget.take("jwks"); return json({ keys: [key] }); }
    const token = options.headers.Authorization.slice(7);
    if (url === `${issuer}/user`) { budget.take("user"); return signedOut.has(token) ? json({ code: "session_not_found" }, 403) : json({ id: decodeJwt(token).sub, is_anonymous: false }); }
    if (url === `${issuer}/logout?scope=local`) { budget.take("logout"); signedOut.add(token); return new Response(null, { status: 204 }); }
    throw new Error("Unapproved synthetic endpoint");
  };
  const runtimeSource = { mode: "local-test", host: `${database.directory}/sock`, port: 5432, database: "postgres", environment: "staging",
    projectRef: fixed.projectRef, issuer, hookBodySha256: fixed.hookBodySha256 };
  const connections = [];
  const { Pool, Client } = createRequire(join(process.env.CORE04_TOOL_ROOT, "package.json"))("pg");
  // The worker's own pool wrapper, identity statements and limits, and the parent's own record of backends.
  const pool = createRuntimePool({ Pool, Client, budget, total: AbortSignal.timeout(150000), approval: { runId },
    options: { host: `${database.directory}/sock`, port: 5432, database: "postgres", user: fixed.runtimeRole, password: "local-trust-only", application_name: `imulab-bind-${runId}`,
      max: 1, connectionTimeoutMillis: 5000, query_timeout: 3000 },
    checkSocket: () => {}, emit: identity => recordBackend(connections, identity) });
  const observer = pool();
  const provider = createSupabaseProvider(providerConfig, { transport });
  const directory = `${database.directory}/http`; mkdirSync(directory, { mode: 0o700, recursive: true });
  const tokens = [];
  const logins = [];
  const evidence = await runSchedule({
    a: { subjectId: target.a.subjectId, externalSubject: target.a.externalSubject, baseVersion: baseline.a.profileRevision, profile: syntheticProfile("A", runId) },
    b: { subjectId: target.b.subjectId, externalSubject: target.b.externalSubject, baseVersion: baseline.b.profileRevision, profile: syntheticProfile("B", runId) },
    async login(who) {
      budget.take("login"); logins.push(who);
      if (patch.failLogin === who) throw new Error("Synthetic login refusal");
      const now = Number((await database.pool("core04_migrator", 1).query("SELECT floor(extract(epoch FROM clock_timestamp())*1000)::bigint::text AS n")).rows[0].n);
      const issued = Math.floor(now / 1000);
      const token = await new SignJWT({ iss: issuer, aud: "authenticated", sub: target[who].externalSubject, session_id: randomUUID(), iat: issued, exp: issued + 900,
        role: "authenticated", aal: "aal1", is_anonymous: false, imulab_session_started_ms: now - 1000 }).setProtectedHeader({ alg: "ES256", kid: key.kid }).sign(pair.privateKey);
      tokens.push(token);
      return token;
    },
    async verify(subjectId, token, signal) {
      if (patch.failVerify) throw new Error("Synthetic verification refusal");
      const time = await snapshot(observer, runtimeSource, subjectId, "00000000-0000-0000-0000-000000000000", signal);
      return provider.verify(token, { nowMs: time.now, issuer, signal });
    },
    sample: (subjectId, sessionId, signal) => snapshot(observer, runtimeSource, subjectId, sessionId, signal),
    peek: (principalId, recordId) => peekProfile(observer, runtimeSource, principalId, recordId),
    signOut: (token, signal) => provider.provider.signOut(token, { signal }),
    providerCheck: (token, signal) => provider.provider.check(token, { signal }),
    async open() {
      const applicationPool = pool();
      const server = createApplicationServer({ session: { pool: applicationPool, source: runtimeSource, runtimeRole: fixed.runtimeRole,
        budgets: { requestMs: 5000, poolMs: 1000, sqlMs: 1500, authMs: 800 }, provider: providerConfig, profile: { collection: "athleteProfiles" } } }, { transport });
      const socketPath = join(directory, `app-${randomUUID()}.sock`);
      server.listen(socketPath); await once(server, "listening");
      return { request: (method, path, token, signal, body) => patch.request
        ? patch.request(method, path, () => socketRequest(socketPath, budget, method, path, token, signal, body))
        : socketRequest(socketPath, budget, method, path, token, signal, body),
      async close() { const stopped = new Promise(resolve => server.close(resolve)); server.closeAllConnections(); await stopped; await applicationPool.end(); } };
    },
  }, AbortSignal.timeout(60000), AbortSignal.timeout(90000));
  await observer.end();
  return { evidence, budget, connections, tokens, logins };
}

test("full local rehearsal: provision, real A and B schedule, cleanup, inventory, drift and retry", { timeout: 180000 }, async context => {
  const { database, admin, owner, target } = await afterOperation1();
  try {
    assert.equal((await owner.query(`SELECT ${tableDefinitionDigestSql()} AS digest`)).rows[0].digest, stagingTarget.tableDigest);

    // Every baseline drift stops before the temporary login exists.
    const generated = temporaryCredential();
    const loginEnabled = async () => (await admin.query("SELECT rolcanlogin AS on FROM pg_roles WHERE rolname=$1", [fixed.runtimeRole])).rows[0].on;
    const refuses = async (baseline, adjustedTarget = target) => {
      const client = await ownerClient(owner); const state = {};
      try { await assert.rejects(provisionRuntime(client, generated, state, adjustedTarget, baseline), { packageCode: "TARGET_MISMATCH" }); assert.equal(state.touched, undefined); }
      finally { await client.release(); }
      assert.equal(await loginEnabled(), false);
    };
    await refuses({ ...initialBaseline, a: { ...initialBaseline.a, fence: 4 } });
    await refuses({ ...initialBaseline, b: { ...initialBaseline.b, sessions: 1 } });
    await refuses({ ...initialBaseline, b: { ...initialBaseline.b, profileRevision: 1 } });
    await refuses(initialBaseline, { ...target, legacyDigest: "0".repeat(64) });
    await refuses(initialBaseline, { ...target, tableDigest: "0".repeat(64) });
    await refuses(initialBaseline, { ...target, hookBodySha256: "0".repeat(64) });
    await refuses(initialBaseline, { ...target, ledger: target.ledger.slice(0, 3) });
    await refuses(initialBaseline, { ...target, capabilities: ["profile.read"] });
    await refuses(initialBaseline, { ...target, b: { ...target.b, approvedBy: "someone-else" } });
    await admin.query(`INSERT INTO auth.sessions VALUES ('${athletes.b.externalSubject}')`);
    await refuses(initialBaseline);
    await admin.query("TRUNCATE auth.sessions");
    // Provision the temporary login, exactly as the run does.
    const state = { touched: false, commitUnknown: false, connections: [] };
    let client = await ownerClient(owner);
    try { await provisionRuntime(client, generated, state, target, initialBaseline); } finally { await client.release(); }
    assert.equal(state.touched, true); assert.equal(state.commitUnknown, false); assert.equal(await loginEnabled(), true);
    const runId = randomUUID();
    const { evidence, budget, connections, tokens, logins } = await rehearsal(database, target, initialBaseline, runId);
    assert.equal(evidence.failure, null, JSON.stringify(evidence));
    assert.deepEqual(logins, ["a", "b"]);
    assert.deepEqual(evidence.a.steps, [...expectedSteps.a]); assert.deepEqual(evidence.b.steps, [...expectedSteps.b]);
    const report = { schemaVersion: "profile-operation2-child-v1", evidence, dispatch: budget.snapshot(), poolsClosed: true };
    assert.deepEqual(receipt(Buffer.from(JSON.stringify(report)), tokens), report);
    assert.equal(JSON.stringify(report).includes("Synthetic athlete"), false, "the receipt carries no profile content");
    context.diagnostic(`rehearsal counts ${JSON.stringify(budget.snapshot())}`);
    assert.equal(connections.length, budget.snapshot().connections);

    // Cleanup ends a backend the run left open, as the owner role with staging's memberships.
    const live = await database.pool(fixed.runtimeRole, 1).connect(); live.on("error", () => {});
    const leftOpen = (await live.query(`SELECT current_user AS role, current_database() AS database, pg_backend_pid() AS pid,
      (SELECT backend_start::text FROM pg_stat_activity WHERE pid=pg_backend_pid()) AS "backendStart", 'NOT_OBSERVED' AS application`)).rows[0];
    state.connections = [...connections, leftOpen];
    client = await ownerClient(owner);
    try { await cleanupRuntime(client, state, target); } finally { await client.release(); live.release(true); }
    assert.equal(state.passwordClearedAcknowledged, true); assert.equal(state.retainedVerified, true);
    assert.equal(finalStateMatches(state.final, initialBaseline, runId), true, JSON.stringify(state.final));
    assert.equal(await loginEnabled(), false);
    assert.equal((await admin.query("SELECT rolpassword IS NULL AS cleared, rolvaliduntil='-infinity'::timestamptz AS expired FROM pg_authid WHERE rolname=$1", [fixed.runtimeRole])).rows[0].cleared, true);
    assert.equal(await credentialDenial(database.pool(fixed.runtimeRole), AbortSignal.timeout(3000)), true);

    // Row facts the proposal states.
    const rows = (await admin.query("SELECT id, revision, data->>'clientId' AS client FROM imulab_private.athlete_profiles ORDER BY id")).rows;
    assert.deepEqual(rows, [{ id: target.a.subjectId, revision: 1, client: target.a.subjectId }, { id: target.b.subjectId, revision: 1, client: target.b.subjectId }]);
    const sessions = (await admin.query("SELECT subject_id, revocation_reason FROM imulab_private.identity_sessions ORDER BY subject_id")).rows;
    assert.deepEqual(sessions.map(row => row.revocation_reason), ["logout", "logout"]);
    context.diagnostic(`final ${JSON.stringify({ a: { fence: state.final.a.fence }, b: { fence: state.final.b.fence } })}`);

    // The read-only inventory runs as the owner and reports the same facts.
    client = await ownerClient(owner);
    const results = await client.query(readFileSync(here("inventory.sql"), "utf8")); await client.release();
    const inventory = results.find(result => result.rows?.[0]?.receipt).rows[0].receipt;
    assert.deepEqual(inventory.ledger_versions, [1, 2, 3, 4]);
    assert.equal(inventory.restricted_connections, 0); assert.equal(inventory.guard_locks, 0);
    for (const label of ["A", "B"]) {
      const entry = inventory.athletes[label];
      assert.equal(entry.provider_user_ok, 1); assert.equal(entry.provider_sessions, 0); assert.equal(entry.sessions, 1); assert.equal(entry.active_sessions, 0);
      assert.equal(entry.profile_revision, 1); assert.equal(entry.profile_history, 1); assert.deepEqual(entry.capabilities, [...capabilities]);
    }
    context.diagnostic(`operations ${JSON.stringify(inventory.athletes.A.operations)}`);

    // A first-run baseline is now refused, and a retry naming the observed state is accepted and saves version 2.
    await refuses(initialBaseline);
    const retry = { a: { fence: state.final.a.fence, sessions: 1, active: 0, profileRevision: 1 }, b: { fence: state.final.b.fence, sessions: 1, active: 0, profileRevision: 1 } };
    const again = { touched: false, commitUnknown: false, connections: [] };
    client = await ownerClient(owner);
    try { await provisionRuntime(client, temporaryCredential(), again, target, retry); } finally { await client.release(); }
    const secondRun = randomUUID();
    const second = await rehearsal(database, target, retry, secondRun);
    assert.equal(second.evidence.failure, null, JSON.stringify(second.evidence));
    again.connections = second.connections;
    client = await ownerClient(owner);
    try { await cleanupRuntime(client, again, target); } finally { await client.release(); }
    assert.equal(finalStateMatches(again.final, retry, secondRun), true, JSON.stringify(again.final));
    assert.equal(again.final.a.profile_revision, 2);
    assert.deepEqual(networkAttempts, []);
  } finally { await database.dispose(); assert.equal(existsSync(database.directory), false); }
});

test("a failure part-way is contained, a session left active can still be retried, and a held guard cannot keep the login enabled", { timeout: 120000 }, async () => {
  const { database, admin, owner, target } = await afterOperation1();
  try {
    const state = { connections: [] };
    let client = await ownerClient(owner);
    try { await provisionRuntime(client, temporaryCredential(), state, target, initialBaseline); } finally { await client.release(); }

    const refusedLogin = await rehearsal(database, target, initialBaseline, randomUUID(), { failLogin: "a" });
    assert.equal(refusedLogin.evidence.b, null); assert.deepEqual(refusedLogin.logins, ["a"]);
    assert.equal(refusedLogin.evidence.failure, "PROOF_FAILED");

    // A token that fails verification, as when the hook was left off, is signed out once.
    const unverified = await rehearsal(database, target, initialBaseline, randomUUID(), { failVerify: true });
    assert.equal(unverified.evidence.a.cleanup, "UNVERIFIED_LOGIN_SIGNED_OUT"); assert.equal(unverified.evidence.b, null);
    assert.equal(unverified.budget.snapshot().logout, 1);

    // The lost response is to a save that committed: A logs out once and B never starts.
    const lost = await rehearsal(database, target, initialBaseline, randomUUID(), { request(method, path, send) {
      return method === "PUT" ? send().then(() => { throw new Error("Synthetic lost response"); }) : send();
    } });
    assert.notEqual(lost.evidence.failure, null); assert.equal(lost.evidence.b, null); assert.deepEqual(lost.logins, ["a"]);
    assert.equal(lost.evidence.a.cleanup, "FAILURE_LOGOUT_OBSERVED");
    assert.deepEqual((await admin.query("SELECT revocation_reason FROM imulab_private.identity_sessions WHERE subject_id=$1", [target.a.subjectId])).rows.map(row => row.revocation_reason), ["logout"]);
    assert.equal((await admin.query("SELECT revision FROM imulab_private.athlete_profiles WHERE id=$1", [target.a.subjectId])).rows[0].revision, 1);
    assert.equal((await admin.query("SELECT count(*)::int AS n FROM imulab_private.athlete_profiles WHERE id=$1", [target.b.subjectId])).rows[0].n, 0);

    client = await ownerClient(owner);
    try { await cleanupRuntime(client, state, target); } finally { await client.release(); }
    const afterA = { a: { fence: state.final.a.fence, sessions: 1, active: 0, profileRevision: 1 }, b: { fence: state.final.b.fence, sessions: 0, active: 0, profileRevision: 0 } };

    // A failing B still signs out once, after A has finished.
    const again = { connections: [] };
    client = await ownerClient(owner);
    try { await provisionRuntime(client, temporaryCredential(), again, target, afterA); } finally { await client.release(); }
    let puts = 0;
    const failingB = await rehearsal(database, target, afterA, randomUUID(), { request(method, path, send) {
      if (method === "PUT" && ++puts === 4) throw new Error("Synthetic failure in B");
      return send();
    } });
    assert.equal(failingB.evidence.a.failure, null); assert.notEqual(failingB.evidence.b.failure, null);
    assert.equal(failingB.evidence.b.cleanup, "FAILURE_LOGOUT_OBSERVED"); assert.equal(failingB.budget.snapshot().logout, 2);

    // A session left active, as after a crash, is named in the next baseline and does not block the retry.
    client = await ownerClient(owner);
    try { await cleanupRuntime(client, again, target); } finally { await client.release(); }
    const third = { connections: [] };
    const afterB = { a: { fence: again.final.a.fence, sessions: 2, active: 0, profileRevision: 2 }, b: { fence: again.final.b.fence, sessions: 1, active: 0, profileRevision: 0 } };
    client = await ownerClient(owner);
    try { await provisionRuntime(client, temporaryCredential(), third, target, afterB); } finally { await client.release(); }
    const crashed = await rehearsal(database, target, afterB, randomUUID(), { request(method, path, send) {
      if (path === "/profile" || path === "/auth/logout") throw new Error("Synthetic crash");
      return send();
    } });
    assert.equal(crashed.evidence.a.cleanup, "RECONCILIATION_REQUIRED");
    client = await ownerClient(owner);
    try { await cleanupRuntime(client, third, target); } finally { await client.release(); }
    assert.equal(third.final.a.active, 1);
    const withActive = { a: { fence: third.final.a.fence, sessions: 3, active: 1, profileRevision: 2 }, b: afterB.b };

    const stale = await ownerClient(owner); const refused = {};
    try { await assert.rejects(provisionRuntime(stale, temporaryCredential(), refused, target, { ...withActive, a: { ...withActive.a, active: 0 } }), { packageCode: "TARGET_MISMATCH" }); assert.equal(refused.touched, undefined); }
    finally { await stale.release(); }
    const fourth = { connections: [] };
    client = await ownerClient(owner);
    try { await provisionRuntime(client, temporaryCredential(), fourth, target, withActive); } finally { await client.release(); }
    const runId = randomUUID();
    const recovered = await rehearsal(database, target, withActive, runId);
    assert.equal(recovered.evidence.failure, null, JSON.stringify(recovered.evidence));

    // A guard still held by a lost connection refuses verification, but the login is already off.
    const holder = await owner.connect();
    await holder.query("SELECT pg_advisory_lock(19482026,5)");
    client = await ownerClient(owner);
    try { await assert.rejects(cleanupRuntime(client, fourth, target), error => error.bindingCode === "TARGET_MISMATCH"); }
    finally { await client.release(); }
    assert.equal(fourth.passwordClearedAcknowledged, true);
    assert.equal((await admin.query("SELECT rolcanlogin AS on FROM pg_roles WHERE rolname=$1", [fixed.runtimeRole])).rows[0].on, false);
    await holder.query("SELECT pg_advisory_unlock_all()"); holder.release(true);
    client = await ownerClient(owner);
    try { await cleanupRuntime(client, fourth, target); } finally { await client.release(); }
    assert.equal(finalStateMatches(fourth.final, withActive, runId), true, JSON.stringify(fourth.final));
    assert.deepEqual(networkAttempts, []);
  } finally { await database.dispose(); }
});

const exchangePacket = directory => ({ approvalText: "synthetic-not-approved", approvalHash: "a".repeat(64), runtimePassword: "A".repeat(43),
  passwordA: "Synthetic.A.password", passwordB: "Synthetic.B.password", remainingMs: 20000, directory });
function startFixture(mode) {
  const child = spawn(process.execPath, [fileURLToPath(here("child-fixture.mjs")), mode], { env: { PATH: "/usr/bin:/bin" }, detached: true, stdio: ["ignore", "pipe", "pipe", "pipe", "pipe", "pipe"] });
  const seen = { stderr: "" };
  child.stderr.on("data", chunk => { seen.stderr += chunk; });
  return { child, seen };
}

test("the real child exchange: no owner password, secret output and too many backends refused, cancellation asks first and kills only after the grace", { timeout: 20000 }, async () => {
  const directory = createSocketDirectory();
  try {
    const run = async (mode, { cancelAfterMs, timeoutMs = 10000, graceMs = 200 } = {}) => {
      const { child, seen } = startFixture(mode);
      const cancel = new AbortController(); const state = { connections: [] };
      if (cancelAfterMs !== undefined) child.stdio[4].once("data", () => setTimeout(() => cancel.abort(), cancelAfterMs));
      try {
        const value = await exchangeChild(child, exchangePacket(directory), AbortSignal.timeout(timeoutMs), state, {}, AbortSignal.timeout(15000), { cancelled: cancel.signal, graceMs });
        return { value, state, seen };
      } catch (error) { return { error, state, seen }; }
      finally { child.kill("SIGKILL"); }
    };
    const safe = await run("safe");
    assert.equal(safe.value.evidence.failure, "PROOF_FAILED"); assert.equal(safe.state.childStopped, true);
    assert.equal(safe.seen.stderr.includes("FIXTURE_NO_OWNER"), true); assert.equal(safe.state.connections.length, 1);
    assert.equal((await run("leak")).error.packageCode, "CHILD_FAILED");
    assert.equal((await run("too-many")).error.packageCode, "CHILD_FAILED");

    // A normal end: the child must exit by itself while the parent still holds the control pipe, or every run would wait for the deadline.
    const finishing = Date.now();
    const finished = await run("finished");
    assert.equal(finished.value.evidence.failure, "PROOF_FAILED"); assert.equal(finished.state.childStopped, true);
    assert.ok(Date.now() - finishing < 5000, "exits without waiting for the deadline");

    const graceful = await run("graceful", { cancelAfterMs: 10 });
    assert.equal(graceful.value.evidence.failure, "PROOF_FAILED"); assert.equal(graceful.state.childStopped, true);

    const started = Date.now();
    const hung = await run("hang", { cancelAfterMs: 10 });
    assert.notEqual(hung.error, undefined); assert.equal(hung.state.childStopped, true);
    assert.ok(Date.now() - started >= 200, "killed only after the grace");
  } finally { removeSocketDirectory(directory); }
});

test("the parent and child share one connection limit", () => {
  const records = []; const identity = pid => ({ role: fixed.runtimeRole, database: "postgres", application: "NOT_OBSERVED", pid, backendStart: "2026-10-31 12:00:00+00" });
  for (let pid = 1; pid <= caps.childConnections; pid += 1) recordBackend(records, identity(pid));
  recordBackend(records, { ...identity(1), application: "RUN_LABEL" });
  assert.equal(records.length, caps.childConnections); assert.equal(records[0].application, "RUN_LABEL");
  assert.throws(() => recordBackend(records, identity(caps.childConnections + 1)), { packageCode: "CHILD_FAILED" });
  assert.throws(() => recordBackend([], { ...identity(1), role: "postgres" }), { packageCode: "CHILD_FAILED" });
});

test("failure codes keep their meaning, and a slow network is refused before anything changes", async () => {
  assert.equal(code({ bindingCode: "DEADLINE" }), "DEADLINE"); assert.equal(code({ bindingCode: "SOURCE_MISMATCH" }), "SOURCE_MISMATCH");
  assert.equal(code({ operatorCode: "CLEAN_STARTUP_REQUIRED" }), "HOST_NOT_CLEAN"); assert.equal(code({ operatorCode: "TERMINAL_INPUT_CANCELLED" }), "INPUT_CANCELLED");
  assert.equal(code({ packageCode: "CANCELLED" }), "CANCELLED"); assert.equal(code(new Error("other")), "PROOF_FAILED");
  const delayed = ms => ({ query: () => new Promise(resolve => { setTimeout(resolve, ms); }) });
  await assert.rejects(measureRoundTrip(delayed(30), 5), { packageCode: "NETWORK_TOO_SLOW" });
  assert.ok(await measureRoundTrip(delayed(1), 500) >= 0);
});

test("a retry's first read must be the athlete's own, and the approval window covers the whole run", async () => {
  const run = approved();
  const text = value => JSON.stringify(value);
  const tooShort = { ...run, expiresAtMs: Date.now() + caps.workMs + caps.cleanupMs - 1000 };
  assert.throws(() => validate(text(tooShort), hash(text(tooShort)), source), { packageCode: "APPROVAL_INVALID" });
  assert.equal(validBaseline({ ...initialBaseline, a: { fence: 3, sessions: 0, active: 1, profileRevision: 0 } }), false);
  const runId = randomUUID(); let opened = 0;
  const evidence = await runSchedule({
    a: { subjectId: "a", externalSubject: "11111111-1111-4111-8111-111111111111", baseVersion: 1, profile: syntheticProfile("A", runId) },
    b: { subjectId: "b", externalSubject: "22222222-2222-4222-8222-222222222222", baseVersion: 1, profile: syntheticProfile("B", runId) },
    login: async () => "token",
    verify: async () => ({ sub: "11111111-1111-4111-8111-111111111111", session_id: "33333333-3333-4333-8333-333333333333", imulab_session_started_ms: 1000, exp: 2000 }),
    sample: async () => ({ now: 2000, session: opened++ === 0 ? null : { started: 1000, activity: 1500, revoked: false } }),
    signOut: async () => ({ status: "succeeded" }), providerCheck: async () => ({ status: "invalid" }), peek: async () => null,
    open: async () => ({ close: async () => {}, async request(method, path) {
      if (path === "/auth/session") return { status: 200, body: { user: { id: "a", role: "client", displayName: "", capabilities: [...capabilities] }, expiresAt: new Date(sessionExpiry()).toISOString() } };
      if (path === "/auth/logout") return { status: 200, body: { revoked: true, cleanup: "succeeded" } };
      return { status: 200, body: { version: 1, updatedAt: "2026-10-31T00:00:00Z", profile: syntheticProfile("B", runId) } };
    } }),
  }, AbortSignal.timeout(1000), AbortSignal.timeout(1000));
  assert.deepEqual(evidence.a.steps, []); assert.equal(evidence.a.failure, "PROOF_FAILED"); assert.equal(evidence.b, null);
});

test("the connection cap refuses before dispatch", async () => {
  let dispatched = 0;
  class Client { connect(callback) { dispatched += 1; queueMicrotask(() => callback(null)); } }
  const budget = dispatchBudget(); const controller = new AbortController();
  const Counted = budgetedClient(Client, budget, controller.signal);
  const connect = () => new Promise((resolve, reject) => new Counted().connect(error => error ? reject(error) : resolve()));
  for (let index = 0; index < caps.childConnections; index += 1) await connect();
  await assert.rejects(connect(), { packageCode: "BUDGET_EXHAUSTED" });
  assert.equal(dispatched, caps.childConnections);
  controller.abort(); await assert.rejects(connect(), { packageCode: "DEADLINE" });
});

test("hidden entry takes three fields through a real terminal and never echoes them", () => {
  const attempts = ["Synthetic.Owner-password", "tiny", "Synthetic.A-password", "Synthetic.B-password"];
  const result = spawnSync("/usr/bin/python3", [fileURLToPath(new URL("../application-managed/terminal-fixture.py", import.meta.url))],
    { encoding: "utf8", timeout: 10000, input: JSON.stringify({ node: process.execPath, module: here("terminal-input.mjs").href, method: "readProfileRunCredentials", attempts }) });
  assert.equal(result.status, 0, result.stderr);
  const observed = JSON.parse(result.stdout);
  assert.equal(observed.hidden, true); assert.equal(observed.restored, true);
  assert.ok(observed.output.includes(hash(JSON.stringify({ ownerPassword: attempts[0], passwordA: attempts[2], passwordB: attempts[3] }))));
  for (const value of attempts) assert.equal(observed.output.includes(value), false);
  assert.match(observed.output, /Athlete B password/);
});

test("recovery covers one named athlete only and refuses a clean account or an unconsumed primary run", () => {
  const primary = { runId: randomUUID(), sourceCommit: "a".repeat(40), approvalSha256: "2".repeat(64), failure: "FAILED_RECONCILE", resultSha256: "3".repeat(64) };
  const evidence = (who = "b", residualSessions = 1) => ({ schemaVersion: "profile-operation2-recovery-evidence-v1", primary, projectRef: fixed.projectRef, athlete: who, externalSubject: athletes[who].externalSubject,
    observedAtMs: Date.now() - 1000, residualSessions, childStopped: true, runtimeContained: true, hookDisabled: true,
    applicationStateSha256: "4".repeat(64), inventoryReceiptSha256: "5".repeat(64), settingsReceiptSha256: "6".repeat(64), observedBy: "synthetic-local-test" });
  const approval = (patch = {}, evidenceText = JSON.stringify(evidence())) => ({ schemaVersion: "profile-operation2-recovery-approval-v1", scope: recovery.scope, runId: randomUUID(), athlete: "b",
    issuedAtMs: Date.now(), expiresAtMs: Date.now() + 300000, source, caps: recovery.caps, primary, evidenceSha256: hash(evidenceText), approvedBy: "synthetic-local-test", ...patch });
  const check = (value, evidenceText = JSON.stringify(evidence())) => { const text = JSON.stringify(value); return recovery.validate(text, hash(text), evidenceText, source); };
  assert.equal(check(approval()).approval.athlete, "b");
  assert.throws(() => check(approval({ athlete: "c" })), { recoveryCode: "APPROVAL_INVALID" });
  assert.throws(() => check(approval({ athlete: "a" })), { recoveryCode: "EVIDENCE_INVALID" });
  const clean = JSON.stringify(evidence("b", 0));
  assert.throws(() => check(approval({}, clean), clean), { recoveryCode: "ALREADY_CLEAN" });
  const wrong = JSON.stringify({ ...evidence(), externalSubject: athletes.a.externalSubject });
  assert.throws(() => check(approval({}, wrong), wrong), { recoveryCode: "EVIDENCE_INVALID" });
  // Against the ledger the primary run really writes.
  const directory = mkdtempSync(join(tmpdir(), "op2-primary-"));
  try {
    const run = approved(); const digest = hash(JSON.stringify(run)); const ledgerPath = join(directory, "ledger");
    const claimed = claim(run, digest, ledgerPath);
    const reference = { runId: run.runId, sourceCommit: run.source.commit, approvalSha256: digest, failure: "LOST_RECEIPT", resultSha256: null };
    recovery.requireConsumedPrimary(reference, ledgerPath);
    assert.throws(() => recovery.requireConsumedPrimary({ ...reference, approvalSha256: "7".repeat(64) }, ledgerPath), error => error.recoveryCode === "PRIMARY_MISMATCH" || error.operatorCode);
    assert.throws(() => recovery.requireConsumedPrimary({ ...reference, sourceCommit: "8".repeat(40) }, ledgerPath), { recoveryCode: "PRIMARY_MISMATCH" });
    const report = { status: "FAILED_RECONCILE" };
    outcome(claimed, report);
    assert.throws(() => recovery.requireConsumedPrimary(reference, ledgerPath), { recoveryCode: "PRIMARY_MISMATCH" });
    recovery.requireConsumedPrimary({ ...reference, failure: "FAILED_RECONCILE", resultSha256: hash(JSON.stringify(report)) }, ledgerPath);
    chmodSync(ledgerPath, 0o755);
    assert.throws(() => recovery.requireConsumedPrimary(reference, ledgerPath), { recoveryCode: "PRIMARY_MISMATCH" });
  } finally { rmSync(directory, { recursive: true, force: true }); }
  assert.throws(() => recovery.verifyRecoveryToken("not.a.token", { keys: [] }, athletes.a.externalSubject), { recoveryCode: "INVALID_CREDENTIAL" });
  assert.deepEqual(networkAttempts, []);
});
