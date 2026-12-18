import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { startPostgres } from "../persistence/postgres.mjs";
import { syntheticFixture } from "../platform-e1/fixture.mjs";
import { verifyProbeJwt, sessionAnchorHookBodySha256 } from "../platform-e1/probe.mjs";
import { fingerprint } from "../../../src/persistence/repository.mjs";
import { createSessionAuthority } from "../../../src/auth/sessionAuthority.mjs";

export async function authorityFixture() {
  const database = await startPostgres({ migrationPrefix: ["0001_repository.sql", "0002_legacy_records.sql"] });
  try {
    let admin = database.pool("core04_migrator");
    let runtime = database.pool();
    await admin.query(await readFile(new URL("authority-fixture.sql", import.meta.url), "utf8"));
    await admin.query(await readFile(new URL("lifecycle-fixture.sql", import.meta.url), "utf8"));
    const signing = syntheticFixture();
    const subject = signing.expectedSub;
    const sessionId = signing.sampleClaims.session_id;
    const state = { sql: [], calls: [], commits: 0, releases: [], onSql: null, afterSql: null, onProvider: null, onConnect: null, onVerify: null };
    const source = { host: database.directory + "/sock", port: 5432, database: "postgres", environment: "synthetic",
      issuer: signing.issuer, hookBodySha256: sessionAnchorHookBodySha256 };
    const pool = { async connect() {
      if (state.onConnect) await state.onConnect();
      const raw = await runtime.connect();
      return {
        get connectionParameters() { return raw.connectionParameters; },
        on: (...args) => raw.on(...args), removeListener: (...args) => raw.removeListener(...args),
        release(broken) { state.releases.push(broken === true); raw.release(broken); },
        async query(sql, values) {
          state.sql.push({ sql, values });
          if (sql === "COMMIT") state.commits += 1;
          if (state.onSql) await state.onSql(sql, raw, values);
          const result = await raw.query(sql, values);
          if (state.afterSql) await state.afterSql(sql, raw, result);
          return result;
        },
      };
    } };
    const provider = { async check(token, details) {
      state.calls.push({ token, ...details });
      const overridden = await state.onProvider?.(token, details);
      return overridden ?? { status: "valid", subject };
    } };
    const verify = async (token, details) => {
      if (state.onVerify) return state.onVerify(token, details);
      return verifyProbeJwt(token, signing.publicJwks, subject, source.issuer, details.nowMs);
    };
    const policy = ({ actor, event, context }) => actor.subjectId === "principal-a" && actor.capabilities.includes("profile.read") &&
      (["begin", "commit"].includes(event.action) || event.action === "read" && event.resource.collection === "users" &&
        actor.assignments.some(entry => entry.capability === "profile.read" && entry.resource_id === event.resource.id) ||
        event.action === "replay" && context.records.length > 0 && context.records.every(record => record.collection === "users" &&
          actor.assignments.some(entry => entry.capability === "profile.read" && entry.resource_id === record.id)));
    const fixture = {
      database, source, pool, provider, verify, policy, state, signing, subject, sessionId,
      get admin() { return admin; },
      get runtime() { return runtime; },
      async restart() {
        await database.restart();
        admin = database.pool("core04_migrator");
        runtime = database.pool();
      },
      authority: patch => createSessionAuthority({ pool, source, verify, provider, policy,
        budgets: { requestMs: 5000, poolMs: 1000, authMs: 500, sqlMs: 3000 }, ...patch }),
      async now() { return Number((await admin.query("SELECT floor(extract(epoch FROM clock_timestamp())*1000)::bigint::text AS now_ms")).rows[0].now_ms); },
      async reset(options = {}) {
        state.sql.length = state.calls.length = state.releases.length = 0; state.commits = 0;
        state.onSql = state.afterSql = state.onProvider = state.onConnect = state.onVerify = null;
        const now = await fixture.now();
        const started = options.started ?? now - 5000;
        const activity = options.activity ?? started;
        const expires = options.expires ?? Math.floor(now / 1000) * 1000 + 900000;
        await admin.query(`TRUNCATE imulab_private.identity_principals, imulab_private.identity_sessions,
          imulab_private.identity_capabilities, imulab_private.identity_assignments,
          imulab_private.identity_cleanup, imulab_private.identity_audit;
          TRUNCATE imulab_private.subject_mappings, imulab_private.outbox, imulab_private.audit, imulab_private.operations,
          imulab_private.record_history, imulab_private.users CASCADE;
          UPDATE imulab_private.fences SET revision=1, enabled=true;
          INSERT INTO imulab_private.fences(environment,id) VALUES ('synthetic','identity:principal-a') ON CONFLICT DO NOTHING;
          INSERT INTO imulab_private.users(environment,id,data) VALUES
          ('synthetic','principal-a','{"id":"principal-a"}'),('synthetic','record-a','{"id":"record-a","value":"protected"}');`);
        await admin.query("INSERT INTO imulab_private.subject_mappings VALUES ('synthetic',$1,$2,'principal-a')", [source.issuer, subject]);
        await admin.query("INSERT INTO imulab_private.identity_principals VALUES ('synthetic','principal-a',$1,$2,'client','client-a',NULL,true)", [source.issuer, subject]);
        await admin.query("INSERT INTO imulab_private.identity_sessions VALUES ('synthetic',$1,$2,'principal-a',$3,$4,NULL,NULL)",
          [source.issuer, sessionId, new Date(started), new Date(activity)]);
        await admin.query(`INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','profile.read');
          INSERT INTO imulab_private.identity_assignments VALUES ('synthetic','principal-a','profile.read','record-a')`);
        const token = signing.signToken({ ...signing.sampleClaims, iat: expires / 1000 - 900, exp: expires / 1000,
          imulab_session_started_ms: started });
        return { request: { token, environment: "synthetic" }, operation: { operation: "authority-proof", key: randomUUID(), operationId: randomUUID(),
          fingerprint: fingerprint({ synthetic: true }), records: [{ collection: "users", id: "record-a" }] }, started, activity, expires };
      },
      async retained() {
        return { receipts: Number((await admin.query("SELECT count(*) AS count FROM imulab_private.operations")).rows[0].count),
          audits: Number((await admin.query("SELECT count(*) AS count FROM imulab_private.audit")).rows[0].count),
          session: (await admin.query("SELECT * FROM imulab_private.identity_sessions")).rows[0] };
      },
    };
    return fixture;
  } catch (error) { await database.dispose(); throw error; }
}
