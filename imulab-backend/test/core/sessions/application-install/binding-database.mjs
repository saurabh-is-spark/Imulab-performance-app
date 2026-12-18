import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { fixed, retainedContinuation, validateContinuation, stop } from "./binding-policy.mjs";
import { validBackend } from "./binding-identity.mjs";

export function temporaryCredential(password = randomBytes(32).toString("base64url"), salt = randomBytes(16)) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(password) || !Buffer.isBuffer(salt) || salt.length !== 16) stop("APPROVAL_INVALID");
  const salted = pbkdf2Sync(password, salt, 4096, 32, "sha256");
  const clientKey = createHmac("sha256", salted).update("Client Key").digest();
  const storedKey = createHash("sha256").update(clientKey).digest("base64");
  const serverKey = createHmac("sha256", salted).update("Server Key").digest("base64");
  salted.fill(0); clientKey.fill(0);
  return { password, verifier: `SCRAM-SHA-256$4096:${salt.toString("base64")}$${storedKey}:${serverKey}` };
}

export async function acquireGuard(client) {
  const result = (await client.query("SELECT current_user AS role, current_database() AS database, current_setting('server_version_num') AS version, pg_try_advisory_lock(19482026,5) AS locked")).rows[0];
  if (result?.role !== "postgres" || result.database !== fixed.database || result.version !== "170006" || result.locked !== true) stop("TARGET_MISMATCH");
}

export async function ownerPreflight(client, approval) {
  const roles = (await client.query(`SELECT rolname, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolinherit, rolreplication, rolbypassrls,
    EXISTS(SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid OR roleid=pg_roles.oid AND member<>'postgres'::regrole) AS memberships,
    pg_has_role(oid,(SELECT nspowner FROM pg_namespace WHERE nspname='imulab_private'),'MEMBER') AS owns_schema,
    rolconfig IS NOT NULL AS configured
    FROM pg_roles WHERE rolname IN ($1,$2) ORDER BY rolname`, [fixed.runtimeRole, fixed.operatorRole])).rows;
  if (roles.length !== 2 || roles.some(row => Object.entries(row).some(([key, value]) => key !== "rolname" && value !== false))) stop("TARGET_MISMATCH");
  const state = (await client.query(`SELECT
    EXISTS(SELECT 1 FROM imulab_private.users WHERE environment=$1 AND id=$2) AS users,
    EXISTS(SELECT 1 FROM imulab_private.identity_bootstraps WHERE environment=$1 AND (subject_id=$2 OR external_subject=$3)) AS approvals,
    EXISTS(SELECT 1 FROM pg_stat_activity WHERE usename IN ($4,$5)) AS connections`,
  [fixed.environment, fixed.subjectId, fixed.externalSubject, fixed.runtimeRole, fixed.operatorRole])).rows[0];
  if (approval?.continuation) {
    validateContinuation(approval);
    if (state.connections || !state.users || !state.approvals) stop("TARGET_OCCUPIED");
    await verifyContinuation(client, approval);
  } else if (Object.values(state).some(value => value !== false)) stop("TARGET_OCCUPIED");
}

export async function verifyContinuation(client, approval) {
  validateContinuation(approval);
  const known = retainedContinuation;
  const observed = (await client.query(`SELECT
    (SELECT count(*)::int FROM imulab_private.users WHERE environment=$1 AND id=$2
      AND revision=1 AND data=jsonb_build_object('id',$2::text)) AS users,
    (SELECT count(*)::int FROM imulab_private.record_history WHERE environment=$1 AND collection='users' AND id=$2) AS history,
    (SELECT count(*)::int FROM imulab_private.record_history WHERE environment=$1 AND collection='users' AND id=$2
      AND revision=1 AND data=jsonb_build_object('id',$2::text)) AS exact_history,
    (SELECT count(*)::int FROM imulab_private.identity_bootstraps WHERE environment=$1
      AND (subject_id=$2 OR external_subject=$3::uuid OR id=$4::uuid)) AS approvals,
    (SELECT count(*)::int FROM imulab_private.identity_bootstraps WHERE environment=$1 AND id=$4 AND subject_id=$2
      AND issuer=$5 AND external_subject=$3::uuid AND client_id=$2 AND partner_id IS NULL AND role='client'
      AND approved_by=$6 AND approved_at=$7::timestamptz) AS exact_approval,
    (SELECT count(*)::int FROM imulab_private.subject_mappings WHERE environment=$1 AND (subject_id=$2 OR external_subject=$3::text)) AS mappings,
    (SELECT count(*)::int FROM imulab_private.identity_principals WHERE environment=$1
      AND (subject_id=$2 OR external_subject=$3::uuid OR bootstrap_id=$4)) AS principals,
    (SELECT count(*)::int FROM imulab_private.fences WHERE environment=$1 AND id='identity:'||$2) AS fences,
    (SELECT count(*)::int FROM imulab_private.identity_audit WHERE environment=$1 AND (subject_id=$2 OR request_id=$8)) AS audit,
    (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE environment=$1 AND subject_id=$2) AS sessions,
    (SELECT count(*)::int FROM pg_roles WHERE rolname IN ($9,$10) AND NOT rolcanlogin AND rolvaliduntil='-infinity'::timestamptz) AS expired`,
  [fixed.environment, fixed.subjectId, fixed.externalSubject, known.approvalId, fixed.issuer, known.approvedBy,
    known.approvedAt, approval.mapping.requestId, fixed.runtimeRole, fixed.operatorRole])).rows[0];
  const expected = { users: 1, history: 1, exact_history: 1, approvals: 1, exact_approval: 1,
    mappings: 0, principals: 0, fences: 0, audit: 0, sessions: 0, expired: 2 };
  if (!observed || Object.keys(expected).some(key => observed[key] !== expected[key])) stop("TARGET_OCCUPIED");
}

export async function setOwnerScope(client, approval) {
  await client.query("SELECT set_config('imulab.environment',$1,true), set_config('imulab.principal_id','binding-owner',true), set_config('imulab.request_id',$2,true)",
    [fixed.environment, approval.mapping.requestId]);
}

export async function provision(client, approval, credentials, state) {
  state.phase = "OWNER_GUARD";
  await acquireGuard(client);
  state.phase = "OWNER_PREFLIGHT";
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL lock_timeout='3000ms'; SET LOCAL transaction_timeout='15000ms'; SET LOCAL idle_in_transaction_session_timeout='15000ms'");
    await setOwnerScope(client, approval);
    await ownerPreflight(client, approval);
    const time = (await client.query("SELECT clock_timestamp()::text AS started, (clock_timestamp()+interval '15 minutes')::text AS expiry")).rows[0];
    if (!Number.isFinite(Date.parse(time?.expiry)) || !Number.isFinite(Date.parse(time?.started))) stop("TARGET_MISMATCH");
    state.started = time.started; state.touched = true; state.phase = "PROVISIONING";
    for (const [role, credential] of [[fixed.runtimeRole, credentials.runtime], [fixed.operatorRole, credentials.operator]]) {
      if (!/^SCRAM-SHA-256\$4096:[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{43}=:[A-Za-z0-9+/]{43}=$/.test(credential.verifier)) stop("APPROVAL_INVALID");
      await client.query(`ALTER ROLE ${role} LOGIN PASSWORD '${credential.verifier}' VALID UNTIL '${new Date(time.expiry).toISOString()}'`);
    }
    if (!approval.continuation) {
      await client.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ($1,$2,$3)",
        [fixed.environment, fixed.subjectId, JSON.stringify({ id: fixed.subjectId })]);
      await client.query(`INSERT INTO imulab_private.identity_bootstraps
        (environment,id,subject_id,issuer,external_subject,client_id,partner_id,role,approved_by,approved_at)
        VALUES ($1,$2,$3,$4,$5,$3,NULL,'client',$6,clock_timestamp())`,
      [fixed.environment, approval.mapping.approvalId, fixed.subjectId, fixed.issuer, fixed.externalSubject, approval.mapping.approvedBy]);
    }
    state.phase = "PROVISION_COMMIT";
    state.commitSent = true;
    await client.query("COMMIT"); state.commitSent = false; state.provisionCommitted = true;
  } catch (error) {
    if (state.commitSent) stop("COMMIT_OUTCOME_UNKNOWN");
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  }
}

export async function readBinding(client, approval) {
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await setOwnerScope(client, approval);
    const result = (await client.query(`SELECT
      (SELECT count(*)::int FROM imulab_private.subject_mappings WHERE environment=$1 AND issuer=$2 AND external_subject=$3 AND subject_id=$4) AS mappings,
      (SELECT count(*)::int FROM imulab_private.identity_principals WHERE environment=$1 AND issuer=$2 AND external_subject=$3::uuid
        AND subject_id=$4 AND client_id=$4 AND partner_id IS NULL AND role='client' AND enabled AND bootstrap_id=$5) AS principals,
      (SELECT count(*)::int FROM imulab_private.fences WHERE environment=$1 AND id='identity:'||$4 AND enabled AND revision=1) AS fences,
      (SELECT count(*)::int FROM imulab_private.identity_audit WHERE environment=$1 AND subject_id=$4 AND action='bootstrap_approved'
        AND request_id=$6 AND operator_role=$7) AS audit,
      (SELECT count(*)::int FROM imulab_private.identity_sessions WHERE environment=$1 AND subject_id=$4) AS sessions`,
    [fixed.environment, fixed.issuer, fixed.externalSubject, fixed.subjectId, approval.mapping.approvalId, approval.mapping.requestId, fixed.operatorRole])).rows[0];
    if (JSON.stringify(result) !== JSON.stringify({ mappings: 1, principals: 1, fences: 1, audit: 1, sessions: 0 })) stop("PROOF_FAILED");
    return result;
  } finally { await client.query("ROLLBACK"); }
}

export function cleanupEvidence() {
  return { phase: "NOT_STARTED", credentialsDisabled: false, passwordsClearedAcknowledged: false,
    commitSent: false, commitAcknowledged: false, terminationChecks: 0, remainingRoleBackends: null,
    credentialConnectionsDenied: 0, notProvisioned: true };
}

export async function cleanup(client, approval, state, evidence = cleanupEvidence()) {
  if (!state.touched) return evidence;
  evidence.notProvisioned = false; evidence.phase = "CLEANUP_GUARD";
  await acquireGuard(client);
  evidence.phase = "CREDENTIAL_DISABLE";
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL lock_timeout='3000ms'; SET LOCAL transaction_timeout='15000ms'");
    await setOwnerScope(client, approval);
    const other = (await client.query(`SELECT EXISTS(SELECT 1 FROM imulab_private.identity_bootstraps
      WHERE environment=$1 AND subject_id=$2 AND id<>$3) AS other`, [fixed.environment, fixed.subjectId, approval.mapping.approvalId])).rows[0].other;
    if (other) stop("CLEANUP_REQUIRED");
    for (const role of [fixed.runtimeRole, fixed.operatorRole]) await client.query(`ALTER ROLE ${role} NOLOGIN PASSWORD NULL VALID UNTIL '-infinity'`);
    evidence.phase = "CLEANUP_COMMIT"; evidence.commitSent = true;
    await client.query("COMMIT");
    evidence.commitSent = false; evidence.commitAcknowledged = true;
    evidence.credentialsDisabled = true; evidence.passwordsClearedAcknowledged = true;
    evidence.phase = "EXACT_BACKEND_TERMINATION";
    for (const connection of state.connections ?? []) {
      if (!validBackend(connection)) stop("CLEANUP_REQUIRED");
      const terminated = await client.query(`SELECT pg_terminate_backend(pid,1000) AS terminated FROM pg_stat_activity
        WHERE datname=$1 AND usename=$2 AND pid=$3 AND backend_start=$4::timestamptz AND pid<>pg_backend_pid()`,
      [connection.database, connection.role, connection.pid, connection.backendStart]);
      evidence.terminationChecks += 1;
      if (terminated.rows.some(row => row.terminated !== true)) stop("CLEANUP_REQUIRED");
    }
    evidence.phase = "CLEANUP_OBSERVATION";
    const observed = (await client.query(`SELECT
      (SELECT count(*)::int FROM pg_roles WHERE rolname IN ($1,$2) AND NOT rolcanlogin) AS disabled,
      (SELECT count(*)::int FROM pg_stat_activity WHERE usename IN ($1,$2)) AS remaining`, [fixed.runtimeRole, fixed.operatorRole])).rows[0];
    evidence.remainingRoleBackends = observed.remaining;
    if (observed.disabled !== 2 || observed.remaining !== 0) stop("CLEANUP_REQUIRED");
    evidence.phase = "CREDENTIAL_DENIAL";
    return evidence;
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
}
