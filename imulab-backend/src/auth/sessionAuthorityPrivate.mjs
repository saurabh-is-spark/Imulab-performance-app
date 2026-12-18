import { performance } from "node:perf_hooks";
import { RepositoryError } from "../persistence/errors.mjs";
import { createSessionClock } from "./sessionClock.mjs";

export const unavailable = () => Object.assign(new RepositoryError("AUTHENTICATION_UNAVAILABLE"), { status: 503 });
export const deny = (code = "INVALID_CREDENTIAL") => { throw new RepositoryError(code); };
const integer = value => Number.isSafeInteger(value) && value >= 0;
const uuid = value => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const safeCodes = new Set(["INVALID_CREDENTIAL", "AUTHENTICATION_UNAVAILABLE", "ACCESS_DENIED", "STALE_WORKER",
  "COMMIT_OUTCOME_UNKNOWN", "STORAGE_UNAVAILABLE", "TRANSACTION_CONFLICT", "EVENT_CONFLICT", "UNIQUE_CONFLICT",
  "REFERENCE_CONFLICT", "INVALID_RECORD", "INVALID_CONTEXT", "INVALID_INPUT", "INVALID_JSON", "INVALID_REVISION",
  "INVALID_COLLECTION", "INVALID_LEASE", "INVALID_RESERVATION", "STALE_REVISION", "IDEMPOTENCY_CONFLICT",
  "AGGREGATE_LOCK_REQUIRED", "AUTHORITY_BINDING_REQUIRED", "TRANSACTION_CLOSED", "UNSAFE_RUNTIME_ROLE",
  "CREDENTIAL_IMPORT_FORBIDDEN", "ALLOCATION_NOT_FOUND", "CAPACITY_CONFLICT"]);
export const epoch = value => {
  if (typeof value !== "string" || !/^(0|[1-9][0-9]*)$/.test(value) || !integer(Number(value))) throw unavailable();
  return Number(value);
};

export function createAuthorityRequest({ pool, source, verify, provider, budgets } = {}) {
  if (typeof pool?.connect !== "function" || typeof verify !== "function" || typeof provider?.check !== "function" ||
      !source || !/^[a-z][a-z0-9_-]{0,63}$/.test(source.environment ?? "") ||
      !/^[a-f0-9]{64}$/.test(source.hookBodySha256 ?? "") || typeof source.host !== "string" || !source.host ||
      typeof source.database !== "string" || !source.database || !Number.isInteger(source.port) || source.port < 1 || source.port > 65535 ||
      !budgets || !["requestMs", "poolMs", "authMs", "sqlMs"].every(name => Number.isInteger(budgets[name]) && budgets[name] > 0 && budgets[name] <= 2147483647)) throw unavailable();
  try {
    const issuer = new URL(source.issuer);
    if (issuer.protocol !== "https:" || issuer.pathname !== "/auth/v1" || issuer.href !== source.issuer ||
        issuer.username || issuer.password || issuer.search || issuer.hash) throw unavailable();
  } catch { throw unavailable(); }
  const binding = Object.freeze({ ...source });
  const limits = Object.freeze({ ...budgets });

  return async (request, task) => {
    if (typeof request?.token !== "string" || request.token.length > 16384 ||
        !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(request.token) || request.environment !== binding.environment) {
      throw Object.assign(new RepositoryError("INVALID_CREDENTIAL"), { status: 401 });
    }
    if (request.signal !== undefined && !(request.signal instanceof AbortSignal)) throw unavailable();
    const token = request.token;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    request.signal?.addEventListener("abort", cancel, { once: true });
    if (request.signal?.aborted) cancel();
    const endsAt = performance.now() + limits.requestMs;
    const timer = setTimeout(cancel, limits.requestMs);
    const connections = new Set();
    const states = new WeakMap();
    let original;
    let commitSent = false;
    let preDispatchError;
    let attempt = 0;
    let providerInvalid = false;
    const live = () => { if (controller.signal.aborted || performance.now() >= endsAt) throw unavailable(); };
    const remaining = () => Math.max(1, Math.ceil(endsAt - performance.now()));
    const wait = async (action, duration, onTimeout = () => {}) => {
      live();
      let timeout;
      let abort;
      const stopped = new Promise((resolve, reject) => {
        abort = () => { onTimeout(); reject(unavailable()); };
        controller.signal.addEventListener("abort", abort, { once: true });
        timeout = setTimeout(abort, Math.min(duration, remaining()));
      });
      try {
        const result = await Promise.race([Promise.resolve().then(() => { live(); return action(); }), stopped]);
        live();
        return result;
      } finally { clearTimeout(timeout); controller.signal.removeEventListener("abort", abort); }
    };
    const boundedPool = {
      async connect() {
        live();
        const acquiring = pool.connect();
        let raw;
        try { raw = await wait(() => acquiring, limits.poolMs); }
        catch { acquiring.then(late => late.release(true), () => {}); throw unavailable(); }
        let released = false;
        const release = (broken = false) => {
          if (released) return;
          released = true;
          connections.delete(client);
          controller.signal.removeEventListener("abort", discard);
          raw.removeListener("error", discard);
          raw.release(broken);
        };
        const discard = () => release(true);
        const client = {
          get connectionParameters() { return raw.connectionParameters; },
          release,
          async query(sql, values) {
            try { live(); if (released) throw unavailable(); }
            catch (error) { if (sql === "COMMIT") preDispatchError = error; throw error; }
            const sqlBudget = Math.min(limits.sqlMs, remaining());
            const timeoutSetting = ["statement_timeout", "lock_timeout", "idle_in_transaction_session_timeout"]
              .find(name => sql.startsWith(`SET LOCAL ${name} `));
            const settingBudget = timeoutSetting === "idle_in_transaction_session_timeout" ? remaining() : sqlBudget;
            const boundedSql = timeoutSetting ? `SET LOCAL ${timeoutSetting} = '${settingBudget}ms'` : sql;
            try {
              const result = await wait(() => {
                if (sql === "COMMIT") commitSent = true;
                return raw.query(boundedSql, values);
              }, limits.sqlMs, discard);
              if (sql === "BEGIN ISOLATION LEVEL SERIALIZABLE") {
                await wait(() => raw.query(`SET LOCAL transaction_timeout = '${remaining()}ms';
                  SET LOCAL statement_timeout = '${sqlBudget}ms'; SET LOCAL lock_timeout = '${sqlBudget}ms';
                  SET LOCAL idle_in_transaction_session_timeout = '${Math.min(limits.requestMs, remaining())}ms'`), limits.sqlMs, discard);
                states.set(client, { clock: createSessionClock({ client, source: binding, signal: controller.signal }), deadline: null });
              }
              if (sql === "COMMIT" || sql === "ROLLBACK") commitSent = false;
              return result;
            } catch (error) {
              if (sql === "COMMIT" && !commitSent) preDispatchError = error;
              if (sql === "COMMIT" && (["40001", "40P01"].includes(error?.code) || /^23[0-9A-Z]{3}$/.test(error?.code ?? "") && error.severity === "ERROR")) commitSent = false;
              throw error;
            }
          },
        };
        connections.add(client);
        controller.signal.addEventListener("abort", discard, { once: true });
        raw.on("error", discard);
        return client;
      },
    };
    const validateTime = (claims, nowMs) => {
      if (claims.startedAtMs > nowMs || claims.issuedAtMs - nowMs > 30000 || nowMs >= claims.expiresAtMs ||
          (claims.notBeforeMs !== null && nowMs < claims.notBeforeMs)) deny();
    };
    const authWait = async action => {
      const cancellation = new AbortController();
      const signal = AbortSignal.any([controller.signal, cancellation.signal]);
      try { return await wait(() => action(signal), limits.authMs, () => cancellation.abort()); }
      finally { cancellation.abort(); }
    };
    const credential = async client => {
      const clock = states.get(client).clock;
      const nowMs = await clock.read();
      let claims;
      try { claims = await authWait(signal => verify(token, { nowMs, issuer: binding.issuer, signal })); }
      catch (error) {
        if (error?.probeCode === "INVALID_CREDENTIAL" || error?.code === "INVALID_CREDENTIAL") deny();
        throw unavailable();
      }
      if (!claims || claims.iss !== binding.issuer || claims.aud !== "authenticated" || !uuid(claims.sub) || !uuid(claims.session_id) ||
          claims.role !== "authenticated" || claims.is_anonymous !== false || !["aal1", "aal2"].includes(claims.aal) ||
          !integer(claims.iat) || !integer(claims.exp) || claims.exp <= claims.iat || claims.exp - claims.iat > 900 ||
          !integer(claims.iat * 1000) || !integer(claims.exp * 1000) || !integer(claims.imulab_session_started_ms) ||
          claims.nbf !== undefined && (!integer(claims.nbf) || !integer(claims.nbf * 1000))) deny();
      const verified = Object.freeze({ subject: claims.sub, sessionId: claims.session_id, startedAtMs: claims.imulab_session_started_ms,
        issuedAtMs: claims.iat * 1000, expiresAtMs: claims.exp * 1000, notBeforeMs: claims.nbf === undefined ? null : claims.nbf * 1000, assurance: claims.aal });
      if (original && (verified.subject !== original.subject || verified.sessionId !== original.sessionId ||
          verified.startedAtMs !== original.startedAtMs || verified.expiresAtMs !== original.expiresAtMs)) deny();
      validateTime(verified, await clock.read());
      original ??= verified;
      return verified;
    };
    const current = async (claims, action) => {
      let reply;
      try { reply = await authWait(signal => provider.check(token, { signal, action, attempt })); }
      catch { throw unavailable(); }
      if (reply?.status === "invalid") { providerInvalid = true; deny(); }
      if (reply?.status !== "valid" || reply.subject !== claims.subject) throw unavailable();
    };
    const mapping = async (client, claims) => {
      const result = await client.query(`SELECT subject_id FROM imulab_private.subject_mappings
        WHERE environment=$1 AND issuer=$2 AND external_subject=$3`, [binding.environment, binding.issuer, claims.subject]);
      if (result.rowCount !== 1 || typeof result.rows[0].subject_id !== "string" || !result.rows[0].subject_id) deny();
      return result.rows[0].subject_id;
    };
    const prepare = async () => {
      const client = await boundedPool.connect();
      let broken = false;
      try {
        await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
        const claims = await credential(client);
        await current(claims, "initial");
        validateTime(claims, await states.get(client).clock.read());
        await client.query(`SELECT set_config('imulab.environment',$1,true), set_config('imulab.principal_id',$2,true),
          set_config('imulab.actor_kind','human',true)`, [binding.environment, claims.subject]);
        const principalId = await mapping(client, claims);
        validateTime(claims, await states.get(client).clock.read());
        return principalId;
      } finally {
        try { await client.query("ROLLBACK"); } catch { broken = true; }
        client.release(broken);
        if (broken) throw unavailable();
      }
    };

    const runtime = {
      binding, states, credential, current, mapping, prepare, validateTime, wait, remaining, live,
      pool: boundedPool,
      setAttempt(value) { attempt = value; },
      get claims() { return original; },
      get providerInvalid() { return providerInvalid; },
      get commitUncertain() { return commitSent; },
      canSettle(error) { return !commitSent && original && ["INVALID_CREDENTIAL", "ACCESS_DENIED"].includes(error?.code); },
      assertPrivate(value) { if (JSON.stringify(value)?.includes(token)) throw unavailable(); },
      async cleanup() {
        if (typeof provider.signOut !== "function") throw unavailable();
        return authWait(signal => provider.signOut(token, { signal }));
      },
    };
    try {
      return await wait(() => task(runtime), remaining());
    } catch (error) {
      const cause = preDispatchError ?? error;
      const code = commitSent ? "COMMIT_OUTCOME_UNKNOWN" : cause instanceof RepositoryError && safeCodes.has(cause.code) ? cause.code : "AUTHENTICATION_UNAVAILABLE";
      const safe = new RepositoryError(code);
      safe.status = code === "INVALID_CREDENTIAL" ? 401 : ["ACCESS_DENIED", "STALE_WORKER"].includes(code) ? 403 : 503;
      throw safe;
    } finally {
      clearTimeout(timer);
      request.signal?.removeEventListener("abort", cancel);
      controller.abort();
      for (const client of connections) client.release(true);
    }

  };
}
