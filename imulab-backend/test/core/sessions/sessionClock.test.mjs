import { networkAttempts } from "../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createSessionClock, sessionDeadline } from "../../../src/auth/sessionClock.mjs";
import { startPostgres } from "../persistence/postgres.mjs";

const source = { host: "synthetic.invalid", port: 5432, database: "synthetic" };
const secret = "SYNTHETIC_CLOCK_PRIVATE_MARKER";
const row = (nowMs, patch = {}) => ({ now_ms: String(nowMs), database_name: source.database,
  backend_pid: 42, transaction_id: "100", isolation: "serializable", ...patch });
function fixture(rows) {
  let calls = 0;
  const client = { connectionParameters: { ...source }, release() {}, async query() {
    const result = rows[calls++];
    if (result instanceof Error) throw result;
    return { rowCount: 1, rows: [result] };
  } };
  return { client, calls: () => calls, clock: createSessionClock({ client, source }) };
}
const unavailable = error => {
  assert.equal(error.code, "AUTHENTICATION_UNAVAILABLE");
  assert.equal(error.status, 503);
  assert.equal(error.message, "AUTHENTICATION_UNAVAILABLE");
  assert.equal(JSON.stringify(error).includes(secret), false);
  return true;
};

test("session clock: explicit checked-out source binding is required", () => {
  assert.throws(() => createSessionClock(), unavailable);
  assert.throws(() => createSessionClock(null), unavailable);
  const { client } = fixture([]);
  for (const patch of [{ host: "other.invalid" }, { database: "other" }, { port: 6543 }, { host: "" }, { port: "5432" }]) {
    assert.throws(() => createSessionClock({ client, source: { ...source, ...patch } }), unavailable);
  }
});

test("session clock: canonical milliseconds and connection uncertainty fail safely", async () => {
  for (const entry of [new Error(secret), null, row(0, { now_ms: "-1" }), row(0, { now_ms: "1.5" }),
    row(0, { now_ms: 100 }), row(0, { now_ms: "NaN" }), row(Number.MAX_SAFE_INTEGER + 1),
    row(0, { database_name: secret }), row(0, { isolation: "read committed" }), row(0, { transaction_id: "" })]) {
    const setup = fixture([entry, row(100)]);
    await assert.rejects(setup.clock.read(), unavailable);
    await assert.rejects(setup.clock.read(), unavailable);
    assert.equal(setup.calls(), 1);
  }
});

test("session clock: equal readings allow, backwards time poisons this attempt", async () => {
  const setup = fixture([row(100), row(100), row(99), row(101)]);
  assert.equal(await setup.clock.read(), 100);
  assert.equal(await setup.clock.read(), 100);
  await assert.rejects(setup.clock.read(), unavailable);
  await assert.rejects(setup.clock.read(), unavailable);
  assert.equal(setup.calls(), 3);
});

test("session clock: backend, transaction and configured connection changes cannot reuse time", async () => {
  for (const patch of [{ backend_pid: 43 }, { transaction_id: "101" }]) {
    const setup = fixture([row(100), row(101, patch)]);
    await setup.clock.read();
    await assert.rejects(setup.clock.read(), unavailable);
  }
  const setup = fixture([row(100), row(101)]);
  await setup.clock.read();
  setup.client.connectionParameters.host = "other.invalid";
  await assert.rejects(setup.clock.read(), unavailable);
  assert.equal(setup.calls(), 1);
});

test("session clock: cancellation and concurrent late answers cannot revive an attempt", async () => {
  for (const cancel of [true, false]) {
    let reply;
    const controller = new AbortController();
    const client = { connectionParameters: source, release() {}, query: () => new Promise(resolve => { reply = resolve; }) };
    const clock = createSessionClock({ client, source, signal: controller.signal });
    const pending = clock.read();
    if (cancel) controller.abort();
    else await assert.rejects(clock.read(), unavailable);
    reply({ rowCount: 1, rows: [row(100)] });
    await assert.rejects(pending, unavailable);
    await assert.rejects(clock.read(), unavailable);
  }
});

test("session clock: exact token, 12h and 30m equality denies without a tolerance", async () => {
  const startedAtMs = 100000;
  for (const [lastActivityAtMs, tokenExpiresAtMs, expected] of [
    [startedAtMs + 43200000 - 1, startedAtMs + 50000000, startedAtMs + 43200000],
    [startedAtMs, startedAtMs + 50000000, startedAtMs + 1800000],
    [startedAtMs, startedAtMs + 900000, startedAtMs + 900000],
  ]) {
    const deadline = sessionDeadline({ startedAtMs, lastActivityAtMs, tokenExpiresAtMs });
    assert.equal(deadline, expected);
    const setup = fixture([row(deadline - 1), row(deadline), row(deadline + 1)]);
    assert.equal(await setup.clock.assertBefore(deadline), deadline - 1);
    await assert.rejects(setup.clock.assertBefore(deadline), { code: "INVALID_CREDENTIAL", status: 401 });
    await assert.rejects(setup.clock.assertBefore(deadline), { code: "INVALID_CREDENTIAL", status: 401 });
  }
});

test("session clock: abort between the read and deadline continuation still denies", async () => {
  const controller = new AbortController();
  const client = { connectionParameters: source, release() {}, async query() {
    queueMicrotask(() => queueMicrotask(() => controller.abort()));
    return { rowCount: 1, rows: [row(100)] };
  } };
  const clock = createSessionClock({ client, source, signal: controller.signal });
  await assert.rejects(clock.assertBefore(101), unavailable);
  await assert.rejects(clock.read(), unavailable);
});

test("session clock: activity renewal cannot alter the retained pre-renewal deadline", async () => {
  const input = { startedAtMs: 0, lastActivityAtMs: 100, tokenExpiresAtMs: 50000000 };
  const deadline = sessionDeadline(input);
  input.lastActivityAtMs = 1800000;
  assert.ok(sessionDeadline(input) > deadline);
  await assert.rejects(fixture([row(deadline)]).clock.assertBefore(deadline), { code: "INVALID_CREDENTIAL", status: 401 });
});

test("session clock: malformed or overflowing trusted deadline inputs are uncertainty, not revocation", async () => {
  for (const input of [undefined, null, {}, { startedAtMs: 0, lastActivityAtMs: -1, tokenExpiresAtMs: 10 },
    { startedAtMs: 10, lastActivityAtMs: 9, tokenExpiresAtMs: 20 },
    { startedAtMs: "0", lastActivityAtMs: 0, tokenExpiresAtMs: 10 },
    { startedAtMs: Number.MAX_SAFE_INTEGER, lastActivityAtMs: Number.MAX_SAFE_INTEGER, tokenExpiresAtMs: Number.MAX_SAFE_INTEGER }]) {
    assert.throws(() => sessionDeadline(input), unavailable);
  }
  const setup = fixture([row(100)]);
  await assert.rejects(setup.clock.assertBefore(NaN), unavailable);
  assert.equal(setup.calls(), 0);
});

test("session clock: fresh real PostgreSQL time after waits and before commit; no Mac clock", { timeout: 30000 }, async context => {
  const database = await startPostgres();
  context.after(async () => {
    await database.dispose();
    assert.equal(existsSync(database.directory), false);
    assert.deepEqual(networkAttempts, []);
    context.diagnostic("Disposable cluster/socket removed; zero external network attempts");
  });
  const pool = database.pool();
  const client = await pool.connect();
  const blocker = await pool.connect();
  try {
    assert.equal((await client.query("SHOW server_version_num")).rows[0].server_version_num, "170006");
    assert.equal((await client.query("SHOW listen_addresses")).rows[0].listen_addresses, "");
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    await client.query("SET LOCAL statement_timeout='2s'");
    await client.query("SET LOCAL lock_timeout='2s'");
    const clock = createSessionClock({ client, source: { host: client.connectionParameters.host, port: 5432, database: "postgres" } });
    const before = await clock.read();
    const transactionStart = (await client.query("SELECT transaction_timestamp() AS stamp")).rows[0].stamp.getTime();
    const originalNow = Date.now;
    Date.now = () => { throw new Error("Mac wall clock must not be read"); };
    try {
      await client.query("SELECT pg_sleep(0.025)");
      assert.ok(await clock.read() > before);
      await blocker.query("BEGIN");
      await blocker.query("SELECT pg_advisory_xact_lock(731005)");
      const lockedAt = await clock.read();
      const waiting = client.query("SELECT pg_advisory_xact_lock(731005)");
      let observedWait = false;
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const result = await blocker.query("SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1", [client.processID]);
        if (result.rows[0]?.wait_event_type === "Lock") { observedWait = true; break; }
        await delay(2);
      }
      assert.equal(observedWait, true);
      await blocker.query("SELECT pg_sleep(0.025)");
      await blocker.query("COMMIT");
      await waiting;
      const afterLock = await clock.read();
      assert.ok(afterLock > lockedAt);
      assert.equal((await client.query("SELECT transaction_timestamp() AS stamp")).rows[0].stamp.getTime(), transactionStart);
      const originalDeadline = before + 1;
      await assert.rejects(clock.assertBefore(originalDeadline), { code: "INVALID_CREDENTIAL", status: 401 });
      await client.query("ROLLBACK");
      await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
      const retryClock = createSessionClock({ client, source: { host: client.connectionParameters.host, port: 5432, database: "postgres" } });
      await assert.rejects(clock.read(), unavailable);
      const fresh = await retryClock.read();
      await retryClock.assertBefore(fresh + 5000);
      await client.query("COMMIT");
    } finally { Date.now = originalNow; }
    context.diagnostic(`Actual ${database.version}; supplied SERIALIZABLE client; fresh post-wait/pre-COMMIT observations`);
  } finally {
    await blocker.query("ROLLBACK").catch(() => {});
    await client.query("ROLLBACK").catch(() => {});
    blocker.release();
    client.release();
  }
});
