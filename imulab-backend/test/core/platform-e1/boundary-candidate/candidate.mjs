import { performance } from "node:perf_hooks";
import { createRepository } from "../../../../src/persistence/repository.mjs";
import { RepositoryError } from "../../../../src/persistence/errors.mjs";

const unavailable = () => new RepositoryError("AUTHENTICATION_UNAVAILABLE");
const deny = (code = "INVALID_CREDENTIAL") => { throw new RepositoryError(code); };

export function createCandidate({ pool, verify, provider, now, mode = "online", barrier = async () => {},
  providerTimeoutMs = 100, totalTimeoutMs = 2000 }) {
  if (!["online", "bridge"].includes(mode) || !Number.isSafeInteger(providerTimeoutMs) || providerTimeoutMs < 1 ||
      !Number.isSafeInteger(totalTimeoutMs) || totalTimeoutMs < 1) throw new Error("Invalid local candidate configuration");

  return async function run(input, work) {
    const controller = new AbortController();
    const deadline = performance.now() + totalTimeoutMs;
    const timer = setTimeout(() => controller.abort(), totalTimeoutMs);
    const state = new WeakMap();
    let attempt = 0;
    let commitSent = false;
    let commitPreflightError;
    const remaining = () => Math.max(1, Math.ceil(deadline - performance.now()));
    const live = () => {
      if (controller.signal.aborted || performance.now() >= deadline) throw unavailable();
    };
    const wait = async (operation, signal = controller.signal) => {
      if (signal.aborted) throw unavailable();
      let abort;
      const cancelled = new Promise((resolve, reject) => {
        abort = () => reject(unavailable());
        signal.addEventListener("abort", abort, { once: true });
      });
      try { return await Promise.race([Promise.resolve().then(operation), cancelled]); }
      finally { signal.removeEventListener("abort", abort); }
    };
    const checkpoint = (name, details) => wait(() => barrier(name, details));
    const credential = () => {
      live();
      let claims;
      try { claims = verify(input.token, now()); }
      catch (error) {
        if (error?.probeCode === "INVALID_CREDENTIAL") deny();
        throw unavailable();
      }
      if (!Number.isSafeInteger(claims.imulab_session_started_ms) || claims.imulab_session_started_ms < 0 ||
          claims.imulab_session_started_ms > now()) deny();
      return claims;
    };
    const online = async (claims, action) => {
      live();
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(Math.min(providerTimeoutMs, remaining()))]);
      let reply;
      try { reply = await wait(() => provider.check(input.token, { signal, action, attempt }), signal); }
      catch { throw unavailable(); }
      live();
      if (reply?.status === "invalid") deny();
      if (reply?.status !== "valid" || reply.subject !== claims.sub || reply.sessionId !== claims.session_id) throw unavailable();
    };
    const boundedPool = {
      async connect() {
        live();
        const acquiring = pool.connect();
        let raw;
        try { raw = await wait(() => acquiring); }
        catch (error) { acquiring.then((late) => late.release(true), () => {}); throw error; }
        let released = false;
        const release = (broken = false) => {
          if (released) return;
          released = true;
          raw.removeListener("error", lost);
          controller.signal.removeEventListener("abort", cancel);
          raw.release(broken);
        };
        const lost = () => controller.abort();
        const cancel = () => release(true);
        raw.on("error", lost);
        controller.signal.addEventListener("abort", cancel, { once: true });
        const client = {
          async query(sql, values) {
            live();
            if (released) throw unavailable();
            if (sql === "COMMIT") {
              try {
                await checkpoint("beforeCommit", { raw, attempt });
                await assertTransaction(client);
                credential();
                if (now() >= state.get(client).expiresAt) deny();
              } catch (error) { commitPreflightError = error; throw error; }
            }
            if (sql === "COMMIT") commitSent = true;
            let result;
            try { result = await wait(() => raw.query(sql, values)); }
            catch (error) {
              if (["40001", "40P01"].includes(error?.code)) {
                commitSent = false;
                await checkpoint("serializationFailure", { code: error.code, attempt });
              }
              throw error;
            }
            if (sql === "BEGIN ISOLATION LEVEL SERIALIZABLE") {
              await raw.query(`SET LOCAL transaction_timeout = '${remaining()}ms'`);
              await checkpoint("beforeSnapshot", { raw, attempt });
            }
            if (sql.startsWith("SELECT set_config('imulab.environment'")) {
              await checkpoint("afterSnapshot", { raw, attempt });
            }
            if (sql === "COMMIT") await checkpoint("afterCommit", { raw, attempt });
            if (sql === "COMMIT" || sql === "ROLLBACK") commitSent = false;
            return result;
          },
          release,
        };
        state.set(client, { raw, transaction: null, expiresAt: 0 });
        return client;
      },
    };
    const assertTransaction = async (client) => {
      const entry = state.get(client);
      const row = (await client.query("SELECT txid_current()::text AS identity, current_setting('transaction_isolation') AS isolation")).rows[0];
      if (row.isolation !== "serializable" || (entry.transaction !== null && entry.transaction !== row.identity)) throw unavailable();
      entry.transaction = row.identity;
    };
    const repository = createRepository({
      pool: boundedPool,
      async refreshContext(original, details) {
        attempt = details.attempt;
        const claims = credential();
        await online(claims, "initial");
        credential();
        return { ...original, claims };
      },
      async authorize(client, context, { action }) {
        await assertTransaction(client);
        const claims = credential();
        if (claims.session_id !== context.claims.session_id || claims.sub !== context.claims.sub) deny();
        const parameters = [context.environment, claims.iss, claims.sub, claims.session_id];
        const principal = (await client.query(`SELECT principal_id, enabled, capability, assignment
          FROM boundary_candidate.principals WHERE environment=$1 AND issuer=$2 AND subject=$3`, parameters.slice(0, 3))).rows[0];
        const session = (await client.query(`SELECT subject, started_ms, activity_ms, state
          FROM boundary_candidate.sessions WHERE environment=$1 AND issuer=$2 AND subject=$3 AND session_id=$4`, parameters)).rows[0];
        if (mode === "online") await online(claims, action);
        else {
          const metadata = (await client.query("SELECT * FROM boundary_candidate.provider_session($1,$2)", [claims.session_id, claims.sub])).rows[0];
          if (!metadata || metadata.created_at === null || metadata.created_at.getTime() !== claims.imulab_session_started_ms) deny();
        }
        await assertTransaction(client);
        await checkpoint("afterObservation", { raw: state.get(client).raw, attempt, action });
        await assertTransaction(client);
        credential();
        const trustedNow = now();
        if (!session || session.subject !== claims.sub || session.state !== "active" ||
            Number(session.started_ms) !== claims.imulab_session_started_ms ||
            trustedNow >= Number(session.started_ms) + 43200000 || trustedNow >= Number(session.activity_ms) + 1800000) deny();
        if (!principal?.enabled || principal.principal_id !== context.principalId || !principal.capability ||
            !principal.assignment || claims.aal !== "aal2") deny("ACCESS_DENIED");
        if (action === "replay") deny("ACCESS_DENIED");
        if (action === "commit") {
          state.get(client).expiresAt = Math.min(claims.exp * 1000, Number(session.started_ms) + 43200000, Number(session.activity_ms) + 1800000);
          await client.query(`UPDATE boundary_candidate.sessions SET activity_ms=$5
            WHERE environment=$1 AND issuer=$2 AND session_id=$4 AND subject=$3`, [...parameters, trustedNow]);
        }
        return true;
      },
    });
    try {
      const { token, ...context } = input;
      return await wait(() => repository.withTransaction(context, work));
    } catch (error) {
      const cause = commitPreflightError ?? error;
      const code = commitSent ? "COMMIT_OUTCOME_UNKNOWN" : cause instanceof RepositoryError ? cause.code : "AUTHENTICATION_UNAVAILABLE";
      const safe = new RepositoryError(code);
      safe.status = code === "INVALID_CREDENTIAL" ? 401 : ["ACCESS_DENIED", "STALE_WORKER"].includes(code) ? 403 : 503;
      throw safe;
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  };
}
