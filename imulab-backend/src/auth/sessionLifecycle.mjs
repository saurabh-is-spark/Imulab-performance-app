import { randomInt, randomUUID } from "node:crypto";
import { RepositoryError } from "../persistence/errors.mjs";
import { createAuthorityRequest, deny, epoch, unavailable } from "./sessionAuthorityPrivate.mjs";
import { sessionDeadline } from "./sessionClock.mjs";

export function sessionTransitions(runtime) {
  const { binding, states, credential, current, mapping } = runtime;
  const requestId = randomUUID();
  const transaction = async work => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      runtime.setAttempt(attempt);
      const client = await runtime.pool.connect();
      let broken = false;
      try {
        await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
        const result = await work(client);
        await client.query(result.commit ? "COMMIT" : "ROLLBACK");
        return result.value;
      } catch (error) {
        if (runtime.commitUncertain) { broken = true; throw new RepositoryError("COMMIT_OUTCOME_UNKNOWN"); }
        try { await client.query("ROLLBACK"); } catch { broken = true; throw unavailable(); }
        if (!["40001", "40P01"].includes(error?.code)) throw error;
        if (attempt === 3) throw new RepositoryError("TRANSACTION_CONFLICT");
      } finally { client.release(broken); }
      await runtime.wait(() => new Promise(resolve => setTimeout(resolve, randomInt(5, 26) * attempt)), runtime.remaining());
    }
  };
  const load = async (client, claims) => {
    const role = await client.query(`SELECT rolsuper, rolbypassrls,
      pg_has_role(oid, (SELECT nspowner FROM pg_namespace WHERE nspname='imulab_private'), 'MEMBER') AS owns_schema
      FROM pg_roles WHERE rolname=current_user`);
    if (role.rowCount !== 1 || Object.values(role.rows[0]).some(Boolean)) deny("UNSAFE_RUNTIME_ROLE");
    await client.query(`SELECT set_config('imulab.environment',$1,true), set_config('imulab.principal_id',$2,true),
      set_config('imulab.actor_kind','human',true)`, [binding.environment, claims.subject]);
    const principalId = await mapping(client, claims);
    const fence = (await client.query(`UPDATE imulab_private.fences SET revision=revision
      WHERE environment=$1 AND id=$2 RETURNING enabled`, [binding.environment, `identity:${principalId}`])).rows[0];
    if (!fence) deny();
    const principal = (await client.query(`SELECT enabled FROM imulab_private.identity_principals
      WHERE environment=$1 AND issuer=$2 AND external_subject=$3 AND subject_id=$4`,
    [binding.environment, binding.issuer, claims.subject, principalId])).rows[0];
    if (!principal) deny();
    const session = (await client.query(`SELECT subject_id, revoked_at, revocation_reason,
      floor(extract(epoch FROM provider_created_at)*1000)::bigint::text AS started_ms,
      floor(extract(epoch FROM last_activity_at)*1000)::bigint::text AS activity_ms
      FROM imulab_private.identity_sessions WHERE environment=$1 AND issuer=$2 AND session_id=$3 FOR UPDATE`,
    [binding.environment, binding.issuer, claims.sessionId])).rows[0];
    if (session && (session.subject_id !== principalId || epoch(session.started_ms) !== claims.startedAtMs)) deny();
    const activityMs = session ? epoch(session.activity_ms) : claims.startedAtMs;
    const deadline = sessionDeadline({ startedAtMs: claims.startedAtMs, lastActivityAtMs: activityMs,
      tokenExpiresAtMs: Number.MAX_SAFE_INTEGER });
    return { claims, principalId, session, activityMs, deadline, enabled: principal.enabled === true && fence.enabled === true };
  };
  const now = async (client, state) => {
    const nowMs = await states.get(client).clock.read();
    if (state.activityMs > nowMs) throw unavailable();
    return nowMs;
  };
  const audit = async (client, state, action, nowMs) => {
    const id = randomUUID();
    await client.query(`INSERT INTO imulab_private.identity_audit
      (environment,id,subject_id,session_id,request_id,action,occurred_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [binding.environment, id, state.principalId, state.claims.sessionId, requestId, action, new Date(nowMs).toISOString()]);
    return id;
  };
  const revoke = async (client, state, reason, nowMs) => {
    if (!state.session || state.session.revoked_at !== null) return null;
    const result = await client.query(`UPDATE imulab_private.identity_sessions SET revoked_at=$4, revocation_reason=$5
      WHERE environment=$1 AND issuer=$2 AND session_id=$3 AND subject_id=$6 AND revoked_at IS NULL RETURNING session_id`,
    [binding.environment, binding.issuer, state.claims.sessionId, new Date(nowMs).toISOString(), reason, state.principalId]);
    if (result.rowCount !== 1) throw unavailable();
    const fence = await client.query(`UPDATE imulab_private.fences SET revision=revision+1
      WHERE environment=$1 AND id=$2 RETURNING revision`, [binding.environment, `identity:${state.principalId}`]);
    if (fence.rowCount !== 1) throw unavailable();
    return audit(client, state, reason === "expired" ? "session_expired" : "session_revoked", nowMs);
  };
  const terminalReason = (state, nowMs) => nowMs >= state.deadline ? "expired" : !state.enabled ? "principal_disabled"
    : runtime.providerInvalid && nowMs < state.claims.expiresAtMs ? "provider_revoked" : null;
  const settle = async () => {
    const claims = runtime.claims;
    if (!claims) return;
    return transaction(async client => {
      const state = await load(client, claims);
      if (!state.session || state.session.revoked_at !== null) return { commit: false };
      const nowMs = await now(client, state);
      const reason = terminalReason(state, nowMs);
      if (!reason) return { commit: false };
      await revoke(client, state, reason, nowMs);
      return { commit: true };
    });
  };
  const activate = async () => {
    const result = await transaction(async client => {
      const claims = await credential(client);
      await current(claims, "activation-initial");
      const state = await load(client, claims);
      if (!state.enabled || state.session?.revoked_at) deny();
      let nowMs = await now(client, state);
      runtime.validateTime(claims, nowMs);
      const created = !state.session;
      if (created) {
        await client.query(`INSERT INTO imulab_private.identity_sessions
          (environment,issuer,session_id,subject_id,provider_created_at,last_activity_at)
          VALUES ($1,$2,$3,$4,$5,$5)`,
        [binding.environment, binding.issuer, claims.sessionId, state.principalId, new Date(claims.startedAtMs).toISOString()]);
        state.session = { revoked_at: null };
      }
      if (nowMs >= state.deadline) {
        await revoke(client, state, "expired", nowMs);
        return { commit: true, value: { denied: true } };
      }
      if (created) await audit(client, state, "session_activated", nowMs);
      try {
        await credential(client);
        await current(claims, "activation-final");
      } catch (error) {
        if (error?.code !== "INVALID_CREDENTIAL") throw error;
        nowMs = await now(client, state);
        const reason = terminalReason(state, nowMs);
        if (!reason) throw error;
        await revoke(client, state, reason, nowMs);
        return { commit: true, value: { denied: true } };
      }
      nowMs = await now(client, state);
      if (nowMs >= state.deadline) {
        await revoke(client, state, "expired", nowMs);
        return { commit: true, value: { denied: true } };
      }
      runtime.validateTime(claims, nowMs);
      return { commit: created, value: { active: true, sessionId: claims.sessionId } };
    });
    if (result.denied) deny();
    return result;
  };
  const logout = async () => {
    const result = await transaction(async client => {
      const claims = await credential(client);
      const state = await load(client, claims);
      if (!state.session) deny();
      const auditId = await revoke(client, state, "logout", await now(client, state));
      return { commit: auditId !== null, value: { auditId, claims } };
    });
    if (!result.auditId) return { revoked: true, cleanup: "not_attempted" };
    let cleanup = "failed";
    try { if ((await runtime.cleanup())?.status === "succeeded") cleanup = "succeeded"; } catch {}
    await transaction(async client => {
      const state = await load(client, result.claims);
      if (!state.session?.revoked_at) throw unavailable();
      await client.query(`INSERT INTO imulab_private.identity_cleanup(environment,id,logout_id,state,recorded_at)
        VALUES ($1,$2,$3,$4,$5)`, [binding.environment, randomUUID(), result.auditId, cleanup, new Date(await now(client, state)).toISOString()]);
      return { commit: true };
    });
    return { revoked: true, cleanup };
  };
  return Object.freeze({ activate, logout, settle });
}

export function createSessionLifecycle(configuration = {}) {
  const execute = createAuthorityRequest(configuration);
  const run = (request, action) => execute(request, async runtime => {
    const transitions = sessionTransitions(runtime);
    try { return await transitions[action](); }
    catch (error) {
      if (runtime.canSettle(error)) await transitions.settle();
      throw error;
    }
  });
  return Object.freeze({ activate: request => run(request, "activate"), logout: request => run(request, "logout") });
}
