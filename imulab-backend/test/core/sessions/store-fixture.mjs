import { randomUUID } from "node:crypto";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { startPostgres } from "../persistence/postgres.mjs";
import { grantIdentityOperator } from "../../../src/persistence/migrate.mjs";
import { createOperatorBootstrap } from "../../../src/auth/operatorBootstrap.mjs";
import { createSessionRuntime } from "../../../src/auth/sessionRuntime.mjs";
import { fingerprint } from "../../../src/persistence/repository.mjs";

export async function storeFixture() {
  const database = await startPostgres();
  try {
    let admin = database.pool("core04_migrator");
    let runtime = database.pool();
    let operator = database.pool("core05_operator");
    const state = { calls: [], sql: [], provider: null, cleanup: null, beforeSql: null, afterSql: null };
    const source = { mode: "local-test", host: `${database.directory}/sock`, port: 5432, database: "postgres", environment: "synthetic",
      projectRef: "abcdefghijklmnopqrst", issuer: "https://abcdefghijklmnopqrst.supabase.co/auth/v1",
      hookBodySha256: "52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046" };
    const budgets = { requestMs: 5000, poolMs: 1000, sqlMs: 1500, authMs: 500 };
    await admin.query("CREATE ROLE core05_operator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS");
    await grantIdentityOperator(admin, { role: "core05_operator", environment: source.environment, issuer: source.issuer });
    const pair = await generateKeyPair("ES256", { extractable: true });
    const key = { ...await exportJWK(pair.publicKey), alg: "ES256", kid: "store-synthetic", use: "sig" };
    const subject = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const sessionId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const wrap = kind => ({ async connect() {
      const raw = await (kind === "operator" ? operator : runtime).connect();
      return { get connectionParameters() { return raw.connectionParameters; },
        on: (...args) => raw.on(...args), removeListener: (...args) => raw.removeListener(...args), release: broken => raw.release(broken),
        async query(sql, values) {
          state.sql.push({ kind, sql, values });
          await state.beforeSql?.(kind, sql, raw, values);
          const result = await raw.query(sql, values);
          await state.afterSql?.(kind, sql, raw, result);
          return result;
        } };
    } });
    const pool = wrap("runtime"); const operatorPool = wrap("operator");
    const provider = { projectRef: source.projectRef, issuer: source.issuer, jwksUrl: `${source.issuer}/.well-known/jwks.json`,
      publishableKey: "sb_publishable_SYNTHETIC_STORE_ONLY", budgets: { requestMs: 400, responseBytes: 32768,
        headerBytes: 8192, jwksCacheMs: 60000, jwksCooldownMs: 20, jwksMaxKeys: 8 } };
    const transport = async (url, options) => {
      state.calls.push({ url, options });
      const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
      if (url === provider.jwksUrl) return json({ keys: [key] });
      if (url === `${source.issuer}/user`) return state.provider ? state.provider(options, json) : json({ id: subject, is_anonymous: false });
      if (url === `${source.issuer}/logout?scope=local`) return state.cleanup ? state.cleanup(options, json) : new Response(null, { status: 204 });
      throw new Error("Unapproved synthetic endpoint");
    };
    const policies = { "synthetic-read": ({ actor, event, context }) => actor.subjectId === "principal-a" && actor.capabilities.includes("profile.read") &&
      ["begin", "commit", "read", "replay"].includes(event.action) && context.records.length === 1 &&
      context.records[0].collection === "users" && context.records[0].id === "record-a" &&
      actor.assignments.some(entry => entry.capability === "profile.read" && entry.resource_id === "record-a") &&
      (event.resource === null || event.resource === undefined || event.resource.collection === "users" && event.resource.id === "record-a") };
    const fixture = { database, source, budgets, state, pool, operatorPool, provider, policies, transport, subject, sessionId,
      get admin() { return admin; }, get runtimePool() { return runtime; }, get operatorSql() { return operator; },
      app: patch => createSessionRuntime({ pool, source, budgets, provider, policies, runtimeRole: "core04_runtime", ...patch }, { transport }),
      bootstrap: patch => createOperatorBootstrap({ pool: operatorPool, source, budgets, operatorRole: "core05_operator", ...patch }),
      async restart() {
        await database.restart(); admin = database.pool("core04_migrator"); runtime = database.pool(); operator = database.pool("core05_operator");
      },
      async now() { return Number((await admin.query("SELECT floor(extract(epoch FROM clock_timestamp())*1000)::bigint::text AS now_ms")).rows[0].now_ms); },
      async token(started, claims = {}) {
        const issued = Math.floor(await fixture.now() / 1000);
        return new SignJWT({ iss: source.issuer, aud: "authenticated", sub: subject, session_id: sessionId, iat: issued, exp: issued + 900,
          role: "authenticated", aal: "aal1", is_anonymous: false, imulab_session_started_ms: started, ...claims })
          .setProtectedHeader({ alg: "ES256", kid: key.kid }).sign(pair.privateKey);
      },
      async reset({ approved = true } = {}) {
        state.calls.length = state.sql.length = 0; state.provider = state.cleanup = state.beforeSql = state.afterSql = null;
        await admin.query(`TRUNCATE imulab_private.users, imulab_private.subject_mappings, imulab_private.fences,
          imulab_private.operations, imulab_private.audit, imulab_private.record_history, imulab_private.identity_audit CASCADE;
          INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-a','{"id":"principal-a"}'),
          ('synthetic','record-a','{"id":"record-a","value":"protected"}'), ('other','principal-a','{"id":"principal-a"}')`);
        const approvalId = randomUUID(); const requestId = randomUUID();
        if (approved) await admin.query(`INSERT INTO imulab_private.identity_bootstraps
          (environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
          VALUES ('synthetic',$1,'principal-a',$2,$3,'client-a','client','synthetic-approver',clock_timestamp())`, [approvalId, source.issuer, subject]);
        const started = await fixture.now() - 1000;
        return { approvalId, requestId, started, request: { environment: "synthetic", token: await fixture.token(started) },
          operation: { operation: "synthetic-read", key: randomUUID(), operationId: randomUUID(), fingerprint: fingerprint({ synthetic: true }),
            records: [{ collection: "users", id: "record-a" }] } };
      },
      async bind(input) { return fixture.bootstrap().bind({ approvalId: input.approvalId, requestId: input.requestId }); },
      async allowRead() {
        await admin.query(`INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','profile.read');
          INSERT INTO imulab_private.identity_assignments VALUES ('synthetic','principal-a','profile.read','record-a')`);
      },
    };
    return fixture;
  } catch (error) { await database.dispose(); throw error; }
}
