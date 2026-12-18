// Shared helpers for the independent QA probes of Operation 2. Disposable local PostgreSQL only; no network, no staging, no credentials.
// Run from imulab-backend:
//   TMPDIR=/private/tmp CORE04_TOOL_ROOT=<tools> CORE04_POSTGRES_BIN=<bin> node --import ../imulab-client/test/transport/register.mjs --test --test-concurrency=1 ../tests/security/profile-operation2-qa/<file>
import "../../../imulab-backend/test/core/sessions/http-local-only.mjs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { once } from "node:events";
import { generateKeyPair, exportJWK, SignJWT, decodeJwt } from "../../../imulab-backend/node_modules/jose/dist/webapi/index.js";
import { startPostgres } from "../../../imulab-backend/test/core/persistence/postgres.mjs";
import { migrationFiles } from "../../../imulab-backend/src/persistence/migrate.mjs";
import { createApplicationServer } from "../../../imulab-backend/src/application.mjs";
import { createSupabaseProvider } from "../../../imulab-backend/src/auth/supabaseProvider.mjs";
import * as accepted from "../../../imulab-backend/test/core/sessions/application-install/accepted/persistence/migrate.mjs";
import { bounded } from "../../../imulab-backend/test/core/sessions/application-install/application-binding.mjs";
import { recordBackend } from "../../../imulab-backend/test/core/sessions/profile-operation2/execute.mjs";
import { budgets as managedBudgets, providerBudgets, hash } from "../../../imulab-backend/test/core/sessions/application-install/binding-policy.mjs";
import { buildOperation1, legacyMetadataDigestSql, readMigration4, staging } from "../../../imulab-backend/test/core/sessions/profile-operation1/build-package.mjs";
import { caps, fixed, athletes, stagingTarget, syntheticProfile } from "../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs";
import { dispatchBudget } from "../../../imulab-backend/test/core/sessions/profile-operation2/dispatch.mjs";
import { runSchedule } from "../../../imulab-backend/test/core/sessions/profile-operation2/schedule.mjs";
import { snapshot, peekProfile } from "../../../imulab-backend/test/core/sessions/profile-operation2/database.mjs";
import { socketRequest, createRuntimePool } from "../../../imulab-backend/test/core/sessions/profile-operation2/worker.mjs";

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Same shape as the package's own afterOperation1. */
export async function afterOperation1() {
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
  await admin.query("CREATE ROLE postgres LOGIN NOSUPERUSER CREATEDB CREATEROLE REPLICATION BYPASSRLS");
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

export const ownerClient = async owner => {
  const raw = await owner.connect();
  return { raw, query: (sql, values) => raw.query(sql, values), async release() { await raw.query("SELECT pg_advisory_unlock_all()"); raw.release(true); } };
};

/**
 * The real schedule through the package's createRuntimePool, with the parent's recordBackend, the managed budgets and pool options, and optional latency.
 * Only TLS (checkSocket) and the provider are substituted.
 */
export async function faithfulRun(database, target, baseline, runId, options = {}) {
  const { latencyMs = 0, providerMs = 0, loginMs = providerMs, patch = {}, remainingMs = caps.workMs - 1000, work: workOverride } = options;
  const { Pool, Client } = createRequire(join(realpathSync(process.env.CORE04_TOOL_ROOT), "package.json"))("pg");
  const budget = dispatchBudget(undefined, remainingMs);
  const total = AbortSignal.timeout(remainingMs);
  const work = workOverride ?? AbortSignal.timeout(remainingMs - caps.providerCleanupMs);
  const pair = await generateKeyPair("ES256", { extractable: true });
  const key = { ...await exportJWK(pair.publicKey), alg: "ES256", kid: "qa-synthetic", use: "sig" };
  const issuer = fixed.issuer;
  const signedOut = new Set();
  const stats = { checkouts: 0, physical: 0, signOuts: 0, requests: [], providerCalls: [] };
  const providerConfig = { projectRef: fixed.projectRef, issuer, jwksUrl: `${issuer}/.well-known/jwks.json`, publishableKey: "sb_publishable_SYNTHETIC_ONLY", budgets: providerBudgets };
  const transport = async (url, requestOptions) => {
    if (providerMs) await sleep(providerMs);
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
    if (url === providerConfig.jwksUrl) { budget.take("jwks"); return json({ keys: [key] }); }
    const token = requestOptions.headers.Authorization.slice(7);
    if (url === `${issuer}/user`) { budget.take("user"); return signedOut.has(token) ? json({ code: "session_not_found" }, 403) : json({ id: decodeJwt(token).sub, is_anonymous: false }); }
    if (url === `${issuer}/logout?scope=local`) { budget.take("logout"); stats.signOuts += 1; signedOut.add(token); return new Response(null, { status: 204 }); }
    throw new Error("Unapproved synthetic endpoint");
  };
  const source = { mode: "local-test", host: `${database.directory}/sock`, port: 5432, database: "postgres", environment: "staging",
    projectRef: fixed.projectRef, issuer, hookBodySha256: fixed.hookBodySha256 };
  const approval = { runId };
  const records = []; const pools = new Set();
  stats.connects = [];
  const Delayed = class extends Client {
    connect(callback) { stats.physical += 1; stats.connects.push(Math.round(performance.now() - started)); return super.connect(callback); }
    query(...args) { return latencyMs && typeof args.at(-1) !== "function" ? sleep(latencyMs).then(() => super.query(...args)) : super.query(...args); }
  };
  // The package's own pool wrapper, now exported. idleTimeoutMillis 5000 is poolOptions's value, which the wrapper overrides. Only TLS and the provider are substituted.
  const pool = createRuntimePool({ Pool, Client: Delayed, budget, total, approval, created: pools, checkSocket: () => {},
    options: { host: source.host, port: 5432, database: "postgres", user: fixed.runtimeRole, max: 1, connectionTimeoutMillis: 5000, idleTimeoutMillis: 5000, query_timeout: 3000 },
    emit: options.emit ?? (identity => recordBackend(records, identity)) });
  const started = performance.now();
  const observer = pool();
  const provider = createSupabaseProvider(providerConfig, { transport });
  const directory = `${database.directory}/http`; mkdirSync(directory, { mode: 0o700, recursive: true });
  const logins = []; const tokens = [];
  const evidence = await runSchedule({
    a: { subjectId: target.a.subjectId, externalSubject: target.a.externalSubject, baseVersion: baseline.a.profileRevision, profile: syntheticProfile("A", runId) },
    b: { subjectId: target.b.subjectId, externalSubject: target.b.externalSubject, baseVersion: baseline.b.profileRevision, profile: syntheticProfile("B", runId) },
    async login(who) {
      budget.take("login"); budget.snapshot(); logins.push(who);
      if (loginMs) await sleep(loginMs);
      if (patch.failLogin === who) throw new Error("Synthetic login refusal");
      const clockPool = database.pool("core04_migrator", 1);
      const now = Number((await clockPool.query("SELECT floor(extract(epoch FROM clock_timestamp())*1000)::bigint::text AS n")).rows[0].n);
      if (options.closeClockPool) await clockPool.end();
      const issued = Math.floor(now / 1000);
      const token = await new SignJWT({ iss: issuer, aud: "authenticated", sub: target[who].externalSubject, session_id: randomUUID(), iat: issued, exp: issued + 900,
        role: "authenticated", aal: "aal1", is_anonymous: false, imulab_session_started_ms: now - 1000 }).setProtectedHeader({ alg: "ES256", kid: key.kid }).sign(pair.privateKey);
      tokens.push(token);
      return token;
    },
    async verify(subjectId, token, signal) {
      if (patch.failVerify?.(subjectId)) throw new Error("Synthetic missing hook claim");
      const time = await snapshot(observer, source, subjectId, "00000000-0000-0000-0000-000000000000", signal);
      return provider.verify(token, { nowMs: time.now, issuer, signal });
    },
    sample: (subjectId, sessionId, signal) => snapshot(observer, source, subjectId, sessionId, signal),
    peek: (principalId, recordId) => { patch.beforePeek?.(principalId, recordId); return peekProfile(observer, source, principalId, recordId); },
    signOut: (token, signal) => provider.provider.signOut(token, { signal }),
    providerCheck: (token, signal) => provider.provider.check(token, { signal }),
    async open() {
      const applicationPool = pool();
      const server = createApplicationServer({ session: { pool: applicationPool, source, runtimeRole: fixed.runtimeRole, connectionUser: fixed.runtimeRole,
        budgets: managedBudgets, provider: providerConfig, profile: { collection: "athleteProfiles" } } }, { transport });
      const socketPath = join(directory, `app-${randomUUID()}.sock`);
      server.listen(socketPath); await once(server, "listening");
      const openedAt = performance.now();
      return {
        async request(method, path, token, signal, body) {
          const before = budget.snapshot(); const at = performance.now();
          const send = () => socketRequest(socketPath, budget, method, path, token, signal, body);
          const response = await (patch.request ? patch.request(method, path, send, body) : send());
          const after = budget.snapshot();
          stats.requests.push({ method, path, sql: after.sql - before.sql, user: after.user - before.user, ms: Math.round(performance.now() - at), status: response.status });
          return response;
        },
        async close() {
          const stoppedAt = new Promise(resolve => server.close(resolve)); server.closeAllConnections();
          await bounded(() => stoppedAt, 3000, total); await applicationPool.end();
          (stats.instances ??= []).push(Math.round(performance.now() - openedAt));
        },
      };
    },
  }, work, total);
  await observer.end().catch(() => {});
  for (const actual of pools) if (!actual.ended) await actual.end().catch(() => {});
  stats.elapsedMs = Math.round(performance.now() - started);
  return { evidence, budget, records, tokens, logins, stats };
}
