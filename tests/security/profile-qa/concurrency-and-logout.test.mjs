// QA probes 1 and 2: concurrent saves by one athlete, and a save racing a logout.
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { httpFixture, networkAttempts, randomUUID, saveBody, profileRows, grant } from "./helpers.mjs";
import { twoAthletes } from "./helpers.mjs";

test("QA concurrency: parallel saves and a save racing logout", { timeout: 240000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });
  const put = (app, token, body) => app.request({ method: "PUT", token, path: "/profile", body });

  await suite.test("8 parallel first saves with different keys: exactly one wins, no duplicate rows or receipts", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) =>
      put(app, tokenA, saveBody(0, { notes: `writer-${i}` }, randomUUID()))));
    const statuses = results.map(r => r.status).sort();
    assert.equal(statuses.filter(s => s === 200).length, 1, `statuses ${statuses}`);
    assert.ok(statuses.every(s => s === 200 || s === 409), `only 200 or 409 allowed, saw ${statuses}`);
    const rows = await profileRows(store);
    assert.equal(rows.length, 1); assert.equal(rows[0].revision, 1);
    const winner = results.find(r => r.status === 200).body.profile.notes;
    assert.equal(rows[0].data.profile.notes, winner, "the stored profile is the one the winner was told about");
    const ops = (await store.admin.query("SELECT count(*)::int AS n FROM imulab_private.operations WHERE operation='profile.save'")).rows[0].n;
    assert.equal(ops, 1);
    await app.close();
  });

  await suite.test("6 parallel identical retries (same key and body): all succeed with the same body, applied once", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 6 }, () => put(app, tokenA, saveBody(0, {}, key))));
    assert.ok(results.every(r => r.status === 200), results.map(r => `${r.status} ${r.text}`).join("\n"));
    for (const r of results) assert.deepEqual(r.body, results[0].body); // key order differs between a fresh reply and a replay (jsonb), values do not
    const rows = await profileRows(store);
    assert.equal(rows.length, 1); assert.equal(rows[0].revision, 1);
    await app.close();
  });

  await suite.test("parallel saves from A and B never cross: each row holds only its owner's notes", async () => {
    const { app, tokenA, tokenB } = await twoAthletes(fixture);
    const jobs = [];
    for (let i = 0; i < 5; i += 1) {
      jobs.push(put(app, tokenA, saveBody(0, { notes: "A-ONLY" }, randomUUID())));
      jobs.push(put(app, tokenB, saveBody(0, { notes: "B-ONLY" }, randomUUID())));
    }
    await Promise.all(jobs);
    const rows = await profileRows(store);
    assert.deepEqual(rows.map(r => [r.id, r.data.profile.notes, r.data.clientId]),
      [["principal-a", "A-ONLY", "principal-a"], ["principal-b", "B-ONLY", "principal-b"]]);
    await app.close();
  });

  await suite.test("save racing logout (6 rounds): outcome is 200 or 401 only, DB agrees with the reply, and the session is dead afterwards", async () => {
    for (let round = 0; round < 6; round += 1) {
      const { app, tokenA } = await twoAthletes(fixture);
      const [saved, loggedOut] = await Promise.all([
        put(app, tokenA, saveBody(0, { notes: `round-${round}` }, randomUUID())),
        app.request({ method: "POST", path: "/auth/logout", token: tokenA, body: "{}" }),
      ]);
      assert.equal(loggedOut.status, 200, loggedOut.text);
      assert.ok([200, 401].includes(saved.status), `round ${round}: save returned ${saved.status} ${saved.text}`);
      const rows = await profileRows(store);
      assert.equal(rows.length, saved.status === 200 ? 1 : 0, `round ${round}: reply ${saved.status} but ${rows.length} row(s)`);
      // After logout has answered, nothing may succeed, whatever the race did.
      for (const attempt of [put(app, tokenA, saveBody(rows.length, { notes: "after" }, randomUUID())),
        app.request({ token: tokenA, path: "/profile" })]) {
        assert.equal((await attempt).status, 401);
      }
      assert.equal((await profileRows(store)).length, rows.length);
      await app.close();
    }
  });

  await suite.test("capability revoked while a save is held inside its transaction: no acknowledged write after the revoke committed", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    let released; const gate = new Promise(resolve => { released = resolve; });
    let armed = true;
    store.state.beforeSql = async (kind, sql) => {
      if (armed && kind === "runtime" && /INSERT INTO imulab_private\.athlete_profiles/.test(sql)) { armed = false; await gate; }
    };
    const pending = put(app, tokenA, saveBody(0, { notes: "in-flight" }, randomUUID()));
    for (let i = 0; i < 100 && armed; i += 1) await new Promise(r => setTimeout(r, 20));
    assert.equal(armed, false, "save never reached the insert");
    const revoke = store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a' AND capability='profile.write'")
      .then(() => ({ committedAt: Date.now() }));
    await new Promise(r => setTimeout(r, 300));
    released();
    const result = await pending;
    const revoked = await revoke;
    store.state.beforeSql = null;
    const rows = await profileRows(store);
    assert.equal(rows.length, result.status === 200 ? 1 : 0, `status ${result.status}, rows ${rows.length}`);
    assert.ok([200, 403, 503].includes(result.status), `unexpected ${result.status} ${result.text}`);
    assert.ok(revoked.committedAt > 0);
    // Whatever the interleaving, the next write is refused.
    assert.equal((await put(app, tokenA, saveBody(rows.length, { notes: "after" }, randomUUID()))).status, 403);
    await app.close();
  });
});
