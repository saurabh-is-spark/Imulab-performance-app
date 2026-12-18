// Shared helpers for the independent QA probes of Operation 1. Disposable local PostgreSQL only; no network, no staging.
// Run from imulab-backend with CORE04_TOOL_ROOT and CORE04_POSTGRES_BIN set:
//   node --test --test-concurrency=1 ../tests/security/profile-operation1-qa/<file>
import { startPostgres } from "../../../imulab-backend/test/core/persistence/postgres.mjs";
import { migrationFiles } from "../../../imulab-backend/src/persistence/migrate.mjs";
import * as accepted from "../../../imulab-backend/test/core/sessions/application-install/accepted/persistence/migrate.mjs";
import { buildOperation1, legacyMetadataDigestSql, readMigration4, staging } from "../../../imulab-backend/test/core/sessions/profile-operation1/build-package.mjs";

export { staging, buildOperation1, readMigration4 };
export const local = Object.freeze({ ...staging, owner: "core04_migrator" });
export const first3 = migrationFiles.slice(0, 3);

export async function boundTo(admin, who, approvalId, requestId, p = local) {
  const c = await admin.connect();
  try {
    await c.query("BEGIN");
    await c.query(`SELECT set_config('imulab.environment', $1, true), set_config('imulab.principal_id', $2, true), set_config('imulab.request_id', $3, true)`, [p.environment, p.owner, requestId]);
    await c.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ($1,$2,jsonb_build_object('id',$2::text))", [p.environment, who.subjectId]);
    await c.query(`INSERT INTO imulab_private.identity_bootstraps(environment,id,subject_id,issuer,external_subject,client_id,partner_id,role,approved_by,approved_at)
      VALUES ($1,$2,$3,$4,$5,$3,NULL,'client','user:seed:qa',clock_timestamp())`, [p.environment, approvalId, who.subjectId, p.issuer, who.externalSubject]);
    await c.query("INSERT INTO imulab_private.subject_mappings(environment,issuer,external_subject,subject_id) VALUES ($1,$2,$3,$4)", [p.environment, p.issuer, who.externalSubject, who.subjectId]);
    await c.query(`INSERT INTO imulab_private.identity_principals(environment,subject_id,issuer,external_subject,client_id,partner_id,role,bootstrap_id)
      VALUES ($1,$2,$3,$4,$2,NULL,'client',$5)`, [p.environment, who.subjectId, p.issuer, who.externalSubject, approvalId]);
    await c.query("COMMIT");
  } catch (error) { await c.query("ROLLBACK").catch(() => {}); throw error; } finally { c.release(); }
}

/** A database shaped like staging today: migrations 1 to 3, the two reviewed roles, athlete A bound, nobody else. */
export async function stagingLike() {
  const database = await startPostgres({ migrationPrefix: first3 });
  const admin = database.pool("core04_migrator");
  for (const role of [staging.runtimeRole, staging.operatorRole]) {
    await admin.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS`);
  }
  await accepted.grantRuntime(admin, staging.runtimeRole);
  await accepted.grantIdentityOperator(admin, { role: staging.operatorRole, environment: staging.environment, issuer: staging.issuer });
  await boundTo(admin, staging.a, "0a0a0a0a-1111-4222-8333-444455556666", "0b0b0b0b-1111-4222-8333-444455556666");
  // The package pins the metadata digest of the pristine database; a probe that tampers afterwards must still be judged against it.
  pristineDigest = (await admin.query(`SELECT ${legacyMetadataDigestSql(local.owner)} AS digest`)).rows[0].digest;
  return { database, admin };
}

let pristineDigest;
export const built = async () => buildOperation1({ ...local, legacyMetadataDigest: pristineDigest }, await readMigration4());

export const snapshot = async admin => (await admin.query(`SELECT
  (SELECT count(*)::int FROM imulab_private.schema_migrations) AS ledger,
  (SELECT to_regclass('imulab_private.athlete_profiles') IS NOT NULL) AS table_exists,
  (SELECT count(*)::int FROM imulab_private.users) AS users,
  (SELECT count(*)::int FROM imulab_private.identity_bootstraps) AS bootstraps,
  (SELECT count(*)::int FROM imulab_private.subject_mappings) AS mappings,
  (SELECT count(*)::int FROM imulab_private.identity_principals) AS principals,
  (SELECT count(*)::int FROM imulab_private.identity_capabilities) AS capabilities,
  (SELECT count(*)::int FROM imulab_private.identity_audit) AS audit,
  (SELECT count(*)::int FROM imulab_private.fences) AS fences,
  (SELECT sum(revision)::int FROM imulab_private.fences) AS fence_revisions,
  (SELECT count(*)::int FROM imulab_private.record_history) AS history`)).rows[0];

export const fenceRevision = async (admin, subject) =>
  (await admin.query("SELECT revision FROM imulab_private.fences WHERE environment='staging' AND id=$1", [`identity:${subject}`])).rows[0]?.revision;

/** Resolves to "OK" or the error message, so probes can record exactly what the database said. */
export const message = promise => promise.then(() => "OK", error => String(error.message));

/** Splits a SQL batch into statements, aware of -- comments, single quotes and dollar quoting. */
export function splitStatements(sql) {
  const out = []; let current = ""; let i = 0;
  while (i < sql.length) {
    if (sql.startsWith("--", i)) { const end = sql.indexOf("\n", i); i = end === -1 ? sql.length : end; continue; }
    if (sql[i] === "'") { let j = i + 1; while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1; current += sql.slice(i, j + 1); i = j + 1; continue; }
    const tag = /^\$[A-Za-z0-9_]*\$/.exec(sql.slice(i, i + 40));
    if (tag) { const end = sql.indexOf(tag[0], i + tag[0].length); current += sql.slice(i, end + tag[0].length); i = end + tag[0].length; continue; }
    if (sql[i] === ";") { if (current.trim()) out.push(`${current.trim()};`); current = ""; i += 1; continue; }
    current += sql[i]; i += 1;
  }
  if (current.trim()) out.push(`${current.trim()};`);
  return out;
}
