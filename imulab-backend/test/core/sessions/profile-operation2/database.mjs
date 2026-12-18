import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { createSessionClock } from "../../../../src/auth/sessionClock.mjs";
import { acquireGuard } from "../application-install/binding-database.mjs";
import { validBackend } from "../application-install/binding-identity.mjs";
import { legacyMetadataDigestSql, tableDefinitionDigestSql } from "../profile-operation1/build-package.mjs";
import { hash, fail } from "./policy.mjs";

export async function ownerScope(client, target) {
  await client.query("SELECT set_config('imulab.environment',$1,true),set_config('imulab.principal_id','application-owner',true)", [target.environment]);
}

const catalogue = async (client, target) => (await client.query(`SELECT ${legacyMetadataDigestSql(target.owner)} AS legacy, ${tableDefinitionDigestSql()} AS definition,
  (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name,'checksum',checksum) ORDER BY version) FROM imulab_private.schema_migrations) AS ledger`)).rows[0];

function requireCatalogue(observed, target) {
  if (observed.legacy !== target.legacyDigest || observed.definition !== target.tableDigest ||
      JSON.stringify(observed.ledger) !== JSON.stringify(target.ledger.map((entry, index) => ({ name: entry.name, version: index + 1, checksum: entry.checksum })))) fail("TARGET_MISMATCH");
}

/** The binding Operation 1 left for one athlete. Hashed before and after the run: none of it may change. */
export async function retained(client, target, athlete) {
  const row = (await client.query(`SELECT
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.users entry WHERE environment=$1 AND id=$2) AS users,
    (SELECT jsonb_agg(to_jsonb(entry) ORDER BY revision) FROM imulab_private.record_history entry WHERE environment=$1 AND collection='users' AND id=$2) AS history,
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.identity_bootstraps entry WHERE environment=$1 AND (id=$3 OR subject_id=$2 OR external_subject=$4::uuid)) AS approval,
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.identity_principals entry WHERE environment=$1 AND (subject_id=$2 OR external_subject=$4::uuid)) AS principal,
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.subject_mappings entry WHERE environment=$1 AND (subject_id=$2 OR external_subject=$4::text)) AS mapping,
    (SELECT jsonb_agg(to_jsonb(entry)) FROM imulab_private.identity_audit entry WHERE environment=$1 AND subject_id=$2 AND action='bootstrap_approved') AS bootstrap_audit,
    (SELECT coalesce(jsonb_agg(capability ORDER BY capability),'[]') FROM imulab_private.identity_capabilities WHERE environment=$1 AND subject_id=$2) AS capabilities,
    (SELECT count(*)::int FROM imulab_private.identity_assignments WHERE environment=$1 AND subject_id=$2) AS assignments`,
  [target.environment, athlete.subjectId, athlete.approvalId, athlete.externalSubject])).rows[0];
  const identity = entry => entry.issuer === target.issuer && entry.external_subject === athlete.externalSubject && entry.subject_id === athlete.subjectId;
  if (!row || ["users", "history", "approval", "principal", "mapping", "bootstrap_audit"].some(key => row[key]?.length !== 1) ||
      row.assignments !== 0 || JSON.stringify(row.capabilities) !== JSON.stringify(target.capabilities) ||
      row.users[0].revision !== 1 || JSON.stringify(row.users[0].data) !== JSON.stringify({ id: athlete.subjectId }) ||
      row.history[0].revision !== 1 || JSON.stringify(row.history[0].data) !== JSON.stringify({ id: athlete.subjectId }) ||
      !identity(row.approval[0]) || row.approval[0].id !== athlete.approvalId || row.approval[0].approved_by !== athlete.approvedBy ||
      row.approval[0].client_id !== athlete.subjectId || row.approval[0].partner_id !== null || row.approval[0].role !== "client" ||
      !identity(row.principal[0]) || row.principal[0].role !== "client" || row.principal[0].client_id !== athlete.subjectId || row.principal[0].partner_id !== null ||
      row.principal[0].enabled !== true || row.principal[0].bootstrap_id !== athlete.approvalId ||
      row.bootstrap_audit[0].request_id !== athlete.requestId || row.bootstrap_audit[0].operator_role !== athlete.auditRole ||
      !identity(row.mapping[0])) fail("TARGET_MISMATCH");
  return hash(JSON.stringify(row));
}

async function counts(client, target, athlete) {
  return (await client.query(`SELECT
    (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE environment=$1 AND subject_id=$2) AS sessions,
    (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE environment=$1 AND subject_id=$2 AND revoked_at IS NULL) AS active,
    (SELECT count(*)::int FROM auth.sessions WHERE user_id=$3::uuid) AS provider_sessions,
    (SELECT revision FROM imulab_private.fences WHERE environment=$1 AND id='identity:'||$2 AND enabled) AS fence,
    (SELECT revision FROM imulab_private.athlete_profiles WHERE environment=$1 AND id=$2) AS profile_revision,
    (SELECT data->'profile' FROM imulab_private.athlete_profiles WHERE environment=$1 AND id=$2) AS profile`,
  [target.environment, athlete.subjectId, athlete.externalSubject])).rows[0];
}

export async function provisionRuntime(client, credential, state, target, baseline) {
  await acquireGuard(client);
  await client.query(typeof target.hookVerifySql === "string" ? target.hookVerifySql : readFileSync(target.hookVerifySql, "utf8"));
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL transaction_timeout='15000ms'; SET LOCAL lock_timeout='3000ms'");
    await ownerScope(client, target);
    requireCatalogue(await catalogue(client, target), target);
    state.retained = { a: await retained(client, target, target.a), b: await retained(client, target, target.b) };
    for (const key of ["a", "b"]) {
      const observed = await counts(client, target, target[key]); const expected = baseline[key];
      if (observed.sessions !== expected.sessions || observed.active !== expected.active || observed.provider_sessions !== 0 || observed.fence !== expected.fence ||
          (observed.profile_revision ?? 0) !== expected.profileRevision) fail("TARGET_MISMATCH");
    }
    const shared = (await client.query(`SELECT
      (SELECT count(*)::int FROM pg_stat_activity WHERE usename IN ($1,$2)) AS connections,
      (SELECT count(*)::int FROM pg_roles WHERE rolname IN ($1,$2) AND NOT rolcanlogin AND rolvaliduntil='-infinity'::timestamptz) AS disabled,
      (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='imulab_staging_session_claims.custom_access_token_hook(jsonb)'::regprocedure) AS hook`,
    [target.runtimeRole, target.operatorRole])).rows[0];
    if (shared.connections !== 0 || shared.disabled !== 2 || shared.hook !== target.hookBodySha256) fail("TARGET_MISMATCH");
    const expiry = (await client.query("SELECT (clock_timestamp()+interval '15 minutes')::text AS expiry")).rows[0].expiry;
    if (!/^SCRAM-SHA-256\$4096:[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{43}=:[A-Za-z0-9+/]{43}=$/.test(credential.verifier)) fail("TARGET_MISMATCH");
    state.touched = true;
    await client.query(`ALTER ROLE ${target.runtimeRole} LOGIN PASSWORD '${credential.verifier}' VALID UNTIL '${new Date(expiry).toISOString()}'`);
    state.commitUnknown = true; await client.query("COMMIT"); state.commitUnknown = false;
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
}

/** Median owner round trip. A slow link cannot finish inside the session request budget, so it is refused before anything changes. */
export async function measureRoundTrip(client, limitMs) {
  const samples = [];
  for (let index = 0; index < 5; index += 1) {
    const started = performance.now();
    await client.query("SELECT 1");
    samples.push(performance.now() - started);
  }
  const median = samples.sort((left, right) => left - right)[2];
  if (median > limitMs) fail("NETWORK_TOO_SLOW");
  return Math.round(median);
}

// Disabling the login comes first and takes no guard: it is idempotent, and a lost connection can hold the guard for some time.
export async function cleanupRuntime(client, state, target) {
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL transaction_timeout='15000ms'; SET LOCAL lock_timeout='3000ms'");
    await client.query(`ALTER ROLE ${target.runtimeRole} NOLOGIN PASSWORD NULL VALID UNTIL '-infinity'`);
    await client.query("COMMIT"); state.passwordClearedAcknowledged = true;
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
  for (const identity of state.connections) {
    if (!validBackend(identity) || identity.role !== target.runtimeRole) fail("CLEANUP_REQUIRED");
    await client.query(`SELECT pg_terminate_backend(pid,1000) FROM pg_stat_activity WHERE datname=$1 AND usename=$2
      AND pid=$3 AND backend_start=$4::timestamptz AND pid<>pg_backend_pid()`, [identity.database, identity.role, identity.pid, identity.backendStart]);
  }
  const observed = (await client.query(`SELECT
    (SELECT count(*)::int FROM pg_roles WHERE rolname IN ($1,$2) AND NOT rolcanlogin AND rolvaliduntil='-infinity'::timestamptz) AS disabled,
    (SELECT count(*)::int FROM pg_stat_activity WHERE usename IN ($1,$2)) AS connections,
    (SELECT count(*)::int FROM pg_locks JOIN pg_stat_activity ON pg_locks.pid=pg_stat_activity.pid WHERE usename IN ($1,$2)) AS locks`,
  [target.runtimeRole, target.operatorRole])).rows[0];
  if (observed.disabled !== 2 || observed.connections !== 0 || observed.locks !== 0) fail("CLEANUP_REQUIRED");
  await acquireGuard(client);
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await ownerScope(client, target);
    requireCatalogue(await catalogue(client, target), target);
    if (await retained(client, target, target.a) !== state.retained.a || await retained(client, target, target.b) !== state.retained.b) fail("CLEANUP_REQUIRED");
    state.retainedVerified = true;
    state.final = { a: await counts(client, target, target.a), b: await counts(client, target, target.b) };
  } finally { await client.query("ROLLBACK"); }
  return observed;
}

/** Session state for one athlete, read under that athlete's own row scope. */
export async function snapshot(pool, source, subjectId, sessionId, signal) {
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

/** What the runtime role sees of one profile row under a chosen principal. Row-level security decides, not this query's WHERE clause alone. */
export async function peekProfile(pool, source, principalId, recordId) {
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL transaction_timeout='5000ms'; SET LOCAL lock_timeout='3000ms'");
    await client.query("SELECT set_config('imulab.environment',$1,true),set_config('imulab.principal_id',$2,true)", [source.environment, principalId]);
    const row = (await client.query("SELECT revision, data->'profile' AS profile FROM imulab_private.athlete_profiles WHERE environment=$1 AND id=$2", [source.environment, recordId])).rows[0];
    return row ? { revision: row.revision, profile: row.profile } : null;
  } finally { await client.query("ROLLBACK").catch(() => { broken = true; }); client.release(broken); }
}
