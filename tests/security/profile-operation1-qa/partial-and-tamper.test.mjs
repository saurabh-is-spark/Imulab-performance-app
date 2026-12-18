// QA probes 6 to 7: truncated or statement-by-statement submission, and single-character tampering of constants.
import assert from "node:assert/strict";
import test from "node:test";
import { built, message, snapshot, splitStatements, stagingLike } from "./helpers.mjs";

test("QA6a: cutting the batch after any statement (no COMMIT) leaves nothing behind", async () => {
  const { database, admin } = await stagingLike();
  try {
    const statements = splitStatements((await built()).installSql);
    assert.equal(statements.at(-1), "COMMIT;");
    const before = await snapshot(admin);
    for (let n = 1; n < statements.length; n += 1) {
      const c = await database.pool("core04_migrator", 1).connect();
      for (const s of statements.slice(0, n)) await c.query(s);
      c.release(true); // destroys the connection without COMMIT
      await new Promise(r => setTimeout(r, 30));
    }
    assert.deepEqual(await snapshot(admin), before);
    assert.equal((await admin.query("SELECT count(*)::int n FROM pg_stat_activity WHERE state LIKE 'idle in transaction%'")).rows[0].n, 0);
  } finally { await database.dispose(); }
});

test("QA6b: statement by statement on one connection, errors ignored, keeps the transaction aborted and rolls back", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('staging','e1-app-client-b-v1','{\"id\":\"e1-app-client-b-v1\"}')");
    const before = await snapshot(admin);
    const c = await admin.connect(); const errors = [];
    for (const s of splitStatements((await built()).installSql)) errors.push(await message(c.query(s)));
    c.release();
    assert.ok(errors.some(e => /OP1_B_PRESENT/.test(e)));
    assert.deepEqual(await snapshot(admin), before);
  } finally { await database.dispose(); }
});

test("QA6c: if a client drops BEGIN and continues past errors, the preflight no longer protects (why one unchanged batch matters)", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('staging','e1-app-client-b-v1','{\"id\":\"e1-app-client-b-v1\"}')");
    const c = await admin.connect();
    for (const s of splitStatements((await built()).installSql).filter(s => !/^(BEGIN|COMMIT)/.test(s))) await message(c.query(s));
    c.release();
    const after = await snapshot(admin);
    console.log("QA6c partial state after preflight failure with autocommit and errors ignored:", JSON.stringify(after));
    assert.equal(after.table_exists, true, "documented hazard: DDL persisted although the preflight failed");
  } finally { await database.dispose(); }
});

test("QA7: one flipped character in each preflight constant is stopped, or is shown to make the check vacuous", async () => {
  const first = await stagingLike(); await first.database.dispose(); // captures the pristine digest the package is built against
  const b = await built();
  const start = b.installSql.indexOf("DO $preflight$"); const end = b.installSql.indexOf("END $preflight$");
  const block = b.installSql.slice(start, end);
  const flip = ch => (ch === "0" ? "1" : ch === "a" ? "b" : ch === "z" ? "y" : /[0-9]/.test(ch) ? "0" : /[a-f]/.test(ch) ? "0" : "x");
  const constants = new Set(block.match(/'[^']{3,}'/g).map(s => s.slice(1, -1)).filter(s => /[a-z0-9]{4,}/.test(s) && !/^OP1_/.test(s)));
  const results = [];
  for (const constant of constants) {
    const index = block.indexOf(`'${constant}'`);
    const at = index + 1 + Math.min(constant.length - 1, Math.max(0, constant.search(/[a-z0-9]/)));
    const tampered = b.installSql.slice(0, start) + block.slice(0, at) + flip(block[at]) + block.slice(at + 1) + b.installSql.slice(end);
    const { database, admin } = await stagingLike();
    try {
      const before = await snapshot(admin);
      const outcome = await message(admin.query(tampered));
      const after = await snapshot(admin);
      results.push({ constant: constant.slice(0, 40), outcome: outcome === "OK" ? "PASSED" : outcome.slice(0, 40), unchanged: JSON.stringify(before) === JSON.stringify(after) });
    } finally { await database.dispose(); }
  }
  console.table(results);
  for (const r of results) if (r.outcome !== "PASSED") assert.equal(r.unchanged, true, `${r.constant}: failed run changed state`);
  // A constant used by several checks (for example athlete A's identifier) only weakens one of them when one occurrence is altered,
  // the others still stop the batch; only constants that appear once are expected to stop it on their own.
  const once = new Set([...constants].filter(c => block.split(`'${c}'`).length - 1 === 1));
  const positives = results.filter(r => /^(postgres|core04|170006|[0-9]:|https:|e1-app-client-a|d9cba|imulab_session|imulab_identity|client|staging|identity:)/.test(r.constant) && [...once].some(c => c.slice(0, 40) === r.constant));
  // Negative checks (B absent, table absent, request id unused) are vacuous when their own constant is altered; the
  // inserts, unique constraints and the in-script proof are then the only protection. Recorded, not asserted.
  assert.ok(positives.length >= 2, `only ${positives.length} single-use positive constants`);
  for (const r of positives) assert.notEqual(r.outcome, "PASSED", `positive-check constant ${r.constant} did not stop the batch when tampered`);
});
