import { createSessionClock } from "../../../../src/auth/sessionClock.mjs";
import { readFileSync } from "node:fs";
import { loadMigrations } from "../../../../src/persistence/migrate.mjs";
import { retainedContinuation } from "../application-install/binding-policy.mjs";
import { acquireGuard } from "../application-install/binding-database.mjs";
import { metadataSql } from "../application-install/build-package.mjs";
import { validBackend } from "../application-install/binding-identity.mjs";
import { fixed, hash, fail } from "./policy.mjs";

export async function ownerScope(client) {
  await client.query("SELECT set_config('imulab.environment',$1,true),set_config('imulab.principal_id','application-owner',true)", [fixed.environment]);
}

export async function retained(client) {
  const known = retainedContinuation;
  const row = (await client.query(`SELECT
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.users entry WHERE environment=$1 AND id=$2) AS users,
    (SELECT jsonb_agg(to_jsonb(entry) ORDER BY revision) FROM imulab_private.record_history entry WHERE environment=$1 AND collection='users' AND id=$2) AS history,
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.identity_bootstraps entry WHERE environment=$1 AND (id=$3 OR subject_id=$2 OR external_subject=$4::uuid)) AS approval,
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.identity_principals entry WHERE environment=$1 AND (subject_id=$2 OR external_subject=$4::uuid)) AS principal,
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.subject_mappings entry WHERE environment=$1 AND (subject_id=$2 OR external_subject=$4::text)) AS mapping,
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.identity_audit entry WHERE environment=$1 AND subject_id=$2 AND action='bootstrap_approved') AS bootstrap_audit,
    (SELECT count(*)::int FROM imulab_private.identity_bootstraps WHERE environment=$1 AND id=$3 AND approved_by=$5 AND approved_at=$6::timestamptz) AS original_approval,
    (SELECT count(*)::int FROM imulab_private.identity_capabilities WHERE environment=$1 AND subject_id=$2) AS capabilities,
    (SELECT count(*)::int FROM imulab_private.identity_assignments WHERE environment=$1 AND subject_id=$2) AS assignments`,
  [fixed.environment, fixed.subjectId, known.approvalId, fixed.externalSubject, known.approvedBy, known.approvedAt])).rows[0];
  if (!row || ["users", "history", "approval", "principal", "mapping", "bootstrap_audit"].some(key => row[key]?.length !== 1) ||
      row.original_approval !== 1 || row.capabilities !== 0 || row.assignments !== 0 ||
      row.users[0].revision !== 1 || JSON.stringify(row.users[0].data) !== JSON.stringify({ id: fixed.subjectId }) ||
      row.history[0].revision !== 1 || JSON.stringify(row.history[0].data) !== JSON.stringify({ id: fixed.subjectId }) ||
      row.approval[0].subject_id !== fixed.subjectId || row.approval[0].issuer !== fixed.issuer || row.approval[0].external_subject !== fixed.externalSubject ||
      row.approval[0].client_id !== fixed.subjectId || row.approval[0].partner_id !== null || row.approval[0].role !== "client" ||
      row.principal[0].subject_id !== fixed.subjectId ||
      row.principal[0].role !== "client" || row.principal[0].client_id !== fixed.subjectId || row.principal[0].partner_id !== null ||
      row.principal[0].enabled !== true || row.principal[0].bootstrap_id !== known.approvalId ||
      row.principal[0].issuer !== fixed.issuer || row.principal[0].external_subject !== fixed.externalSubject ||
      row.bootstrap_audit[0].request_id !== "079e261b-2a44-42cc-bc3d-57411937e1df" || row.bootstrap_audit[0].operator_role !== fixed.operatorRole ||
      row.mapping[0].issuer !== fixed.issuer || row.mapping[0].external_subject !== fixed.externalSubject || row.mapping[0].subject_id !== fixed.subjectId) fail("TARGET_MISMATCH");
  return hash(JSON.stringify(row));
}

export async function provisionRuntime(client, credential, state) {
  await acquireGuard(client);
  await client.query(readFileSync(new URL("../../platform-e1/managed-hook-candidate/verify.sql", import.meta.url), "utf8"));
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL transaction_timeout='15000ms'; SET LOCAL lock_timeout='3000ms'");
    await ownerScope(client);
    const catalogue = (await client.query(`SELECT encode(sha256(convert_to(metadata::text,'UTF8')),'hex') AS digest, metadata FROM (${metadataSql}) proof`)).rows[0];
    if (catalogue.digest !== fixed.installedDigest) fail("TARGET_MISMATCH");
    const metadata = catalogue.metadata;
    const migrations = await loadMigrations();
    if (metadata.roles?.length !== 2 || metadata.unexpected_memberships?.length ||
        metadata.roles.some(role => role.login || role.super || role.createdb || role.createrole || role.inherit || role.replication || role.bypassrls || role.config !== null) ||
        metadata.ledger?.length !== migrations.length || migrations.some((entry, index) =>
          metadata.ledger[index].version !== index + 1 || ["name", "checksum"].some(key => entry[key] !== metadata.ledger[index][key]))) {
      fail("TARGET_MISMATCH");
    }
    state.metadata = hash(JSON.stringify(metadata));
    state.retained = await retained(client);
    const baseline = (await client.query(`SELECT
      (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE environment=$1 AND subject_id=$2) AS sessions,
      (SELECT count(*)::int FROM auth.sessions WHERE user_id=$5::uuid) AS provider_sessions,
      (SELECT count(*)::int FROM pg_stat_activity WHERE usename IN ($3,$4)) AS connections,
      (SELECT count(*)::int FROM imulab_private.fences WHERE environment=$1 AND id='identity:'||$2 AND enabled AND revision=1) AS fence,
      (SELECT count(*)::int FROM pg_roles WHERE rolname IN ($3,$4) AND rolvaliduntil='-infinity'::timestamptz) AS expired,
      (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc
        WHERE oid='imulab_staging_session_claims.custom_access_token_hook(jsonb)'::regprocedure) AS hook`,
    [fixed.environment, fixed.subjectId, fixed.runtimeRole, fixed.operatorRole, fixed.externalSubject])).rows[0];
    if (baseline.sessions !== 0 || baseline.provider_sessions !== 0 || baseline.connections !== 0 || baseline.fence !== 1 || baseline.expired !== 2 || baseline.hook !== fixed.hookBodySha256) fail("TARGET_MISMATCH");
    const expiry = (await client.query("SELECT (clock_timestamp()+interval '15 minutes')::text AS expiry")).rows[0].expiry;
    if (!/^SCRAM-SHA-256\$4096:[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{43}=:[A-Za-z0-9+/]{43}=$/.test(credential.verifier)) fail("TARGET_MISMATCH");
    state.touched = true;
    await client.query(`ALTER ROLE imulab_session_runtime LOGIN PASSWORD '${credential.verifier}' VALID UNTIL '${new Date(expiry).toISOString()}'`);
    state.commitUnknown = true; await client.query("COMMIT"); state.commitUnknown = false;
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
}

export async function cleanupRuntime(client, state) {
  await acquireGuard(client);
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL transaction_timeout='15000ms'; SET LOCAL lock_timeout='3000ms'");
    await client.query("ALTER ROLE imulab_session_runtime NOLOGIN PASSWORD NULL VALID UNTIL '-infinity'");
    await client.query("COMMIT"); state.passwordClearedAcknowledged = true;
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
  for (const identity of state.connections) {
    if (!validBackend(identity) || identity.role !== fixed.runtimeRole) fail("CLEANUP_REQUIRED");
    await client.query(`SELECT pg_terminate_backend(pid,1000) FROM pg_stat_activity WHERE datname=$1 AND usename=$2
      AND pid=$3 AND backend_start=$4::timestamptz AND pid<>pg_backend_pid()`, [identity.database, identity.role, identity.pid, identity.backendStart]);
  }
  const observed = (await client.query(`SELECT
    (SELECT count(*)::int FROM pg_roles WHERE rolname IN ($1,$2) AND NOT rolcanlogin AND rolvaliduntil='-infinity'::timestamptz) AS disabled,
    (SELECT count(*)::int FROM pg_stat_activity WHERE usename IN ($1,$2)) AS connections,
    (SELECT count(*)::int FROM pg_locks JOIN pg_stat_activity ON pg_locks.pid=pg_stat_activity.pid WHERE usename IN ($1,$2)) AS locks`,
  [fixed.runtimeRole, fixed.operatorRole])).rows[0];
  if (observed.disabled !== 2 || observed.connections !== 0 || observed.locks !== 0) fail("CLEANUP_REQUIRED");
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await ownerScope(client);
    if (await retained(client) !== state.retained || hash(JSON.stringify((await client.query(metadataSql)).rows[0].metadata)) !== state.metadata) fail("CLEANUP_REQUIRED");
    state.retainedVerified = true;
  } finally { await client.query("ROLLBACK"); }
  return observed;
}

export async function snapshot(pool, source, sessionId, subjectId, signal) {
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL transaction_timeout='5000ms'; SET LOCAL lock_timeout='3000ms'");
    await client.query("SELECT set_config('imulab.environment',$1,true),set_config('imulab.principal_id',$2,true)", [source.environment, subjectId]);
    const now = await createSessionClock({ client, source, signal }).read();
    const result = await client.query(`SELECT subject_id, revoked_at IS NOT NULL AS revoked,
      floor(extract(epoch FROM provider_created_at)*1000)::bigint::text AS started,
      floor(extract(epoch FROM last_activity_at)*1000)::bigint::text AS activity
      FROM imulab_private.identity_sessions WHERE environment=$1 AND issuer=$2 AND session_id=$3`, [source.environment, source.issuer, sessionId]);
    if (result.rowCount > 1) fail("TARGET_MISMATCH");
    const row = result.rows[0];
    if (row && row.subject_id !== subjectId) fail("TARGET_MISMATCH");
    return { now, session: row ? { started: Number(row.started), activity: Number(row.activity), revoked: row.revoked } : null };
  } finally { await client.query("ROLLBACK").catch(() => { broken = true; }); client.release(broken); }
}
