// QA probe 10: what state a failed batch leaves the submitting session in (relevant to a dashboard that reuses connections).
import assert from "node:assert/strict";
import test from "node:test";
import { built, message, snapshot, stagingLike } from "./helpers.mjs";

test("QA10: after a failed preflight the same session is left in an aborted open transaction until it ends it", async () => {
  const { database, admin } = await stagingLike();
  try {
    await admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('staging','e1-app-client-b-v1','{\"id\":\"e1-app-client-b-v1\"}')");
    const c = await admin.connect();
    assert.match(await message(c.query((await built()).installSql)), /OP1_B_PRESENT/);
    const state = (await message(c.query("SELECT 1"))).slice(0, 60);
    const status = (await message(c.query("SELECT 1")));
    console.log("QA10 next statement on the same session:", state);
    const rollback = await c.query("COMMIT");
    console.log("QA10 COMMIT on aborted transaction returns:", rollback.command);
    assert.equal(rollback.command, "ROLLBACK", "COMMIT of an aborted transaction must roll back");
    assert.equal(await message(c.query("SELECT 1")), "OK");
    c.release();
    assert.equal(status === "OK", false);
    assert.equal((await snapshot(admin)).table_exists, false);
  } finally { await database.dispose(); }
});
