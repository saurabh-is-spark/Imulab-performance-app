import { RepositoryError } from "../persistence/errors.mjs";

const milliseconds = (value) => Number.isSafeInteger(value) && value >= 0;
const unavailable = () => Object.assign(new RepositoryError("AUTHENTICATION_UNAVAILABLE"), { status: 503 });

export function sessionDeadline(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw unavailable();
  const { startedAtMs, lastActivityAtMs, tokenExpiresAtMs } = input;
  if (![startedAtMs, lastActivityAtMs, tokenExpiresAtMs].every(milliseconds) || lastActivityAtMs < startedAtMs ||
      startedAtMs > Number.MAX_SAFE_INTEGER - 43200000 || lastActivityAtMs > Number.MAX_SAFE_INTEGER - 1800000) throw unavailable();
  return Math.min(tokenExpiresAtMs, startedAtMs + 43200000, lastActivityAtMs + 1800000);
}

export function createSessionClock(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw unavailable();
  const { client, source, signal } = input;
  if (!client || typeof client.query !== "function" || typeof client.release !== "function" || !source ||
      typeof source.host !== "string" || !source.host || typeof source.database !== "string" || !source.database ||
      !Number.isInteger(source.port) || source.port < 1 || source.port > 65535 ||
      (signal !== undefined && !(signal instanceof AbortSignal))) throw unavailable();
  const expected = Object.freeze({ host: source.host, port: source.port, database: source.database });
  let identity;
  let previousMs;
  let reading = false;
  let failed = false;
  const bound = () => {
    const connection = client.connectionParameters;
    return connection && connection.host === expected.host && connection.port === expected.port && connection.database === expected.database;
  };
  if (!bound()) throw unavailable();
  const read = async () => {
    if (failed || reading || signal?.aborted || !bound()) { failed = true; throw unavailable(); }
    reading = true;
    try {
      const result = await client.query(`SELECT
        floor(extract(epoch FROM pg_catalog.clock_timestamp()) * 1000)::bigint::text AS now_ms,
        pg_catalog.current_database() AS database_name, pg_catalog.pg_backend_pid() AS backend_pid,
        pg_catalog.txid_current()::text AS transaction_id,
        pg_catalog.current_setting('transaction_isolation') AS isolation`);
      const row = result?.rows?.[0];
      if (failed || signal?.aborted || !bound() || result?.rowCount !== 1 || result.rows.length !== 1 ||
          !row || row.database_name !== expected.database || row.isolation !== "serializable" ||
          !Number.isSafeInteger(row.backend_pid) || row.backend_pid < 1 ||
          typeof row.transaction_id !== "string" || !/^[1-9][0-9]*$/.test(row.transaction_id) ||
          typeof row.now_ms !== "string" || !/^(0|[1-9][0-9]*)$/.test(row.now_ms)) throw unavailable();
      const nowMs = Number(row.now_ms);
      if (!milliseconds(nowMs) || (previousMs !== undefined && nowMs < previousMs) ||
          (identity && (row.backend_pid !== identity.backend || row.transaction_id !== identity.transaction))) throw unavailable();
      identity = { backend: row.backend_pid, transaction: row.transaction_id };
      previousMs = nowMs;
      return nowMs;
    } catch {
      failed = true;
      throw unavailable();
    } finally { reading = false; }
  };
  return Object.freeze({
    read,
    async assertBefore(deadlineMs) {
      if (!milliseconds(deadlineMs)) throw unavailable();
      const nowMs = await read();
      if (failed || signal?.aborted) { failed = true; throw unavailable(); }
      if (nowMs >= deadlineMs) throw Object.assign(new RepositoryError("INVALID_CREDENTIAL"), { status: 401 });
      return nowMs;
    },
  });
}
