// Second-pass probes aimed at the TL fixes for F-02, F-03, F-04 and F-05. Run like the other probes (from imulab-backend).
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { httpFixture, networkAttempts, randomUUID, saveBody, profileRows, twoAthletes, profile } from "./helpers.mjs";
import { validateProfileSave } from "../../../imulab-backend/src/validation/profileSave.mjs";

test("QA second pass: fixes for F-02 to F-05", { timeout: 240000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });
  const put = (app, token, body) => app.request({ method: "PUT", token, path: "/profile", body });
  const get = (app, token) => app.request({ token, path: "/profile" });

  // Count, over EVERY table in imulab_private, the rows whose text form contains the marker.
  async function occurrences(marker) {
    const tables = (await store.admin.query("SELECT tablename FROM pg_tables WHERE schemaname='imulab_private' ORDER BY 1")).rows;
    const found = {};
    for (const { tablename } of tables) {
      const n = (await store.admin.query(`SELECT count(*)::int AS n FROM imulab_private.${tablename} t WHERE t::text LIKE $1`, [`%${marker}%`])).rows[0].n;
      if (n) found[tablename] = n;
    }
    return found;
  }

  await suite.test("F-02: after many reads no table holds more copies of the profile text than before; read receipts carry only a version", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    assert.equal((await put(app, tokenA, saveBody(0, { notes: "MARK-F02-ONE" }))).status, 200);
    const before = await occurrences("MARK-F02-ONE");
    for (let i = 0; i < 15; i += 1) {
      const r = await get(app, tokenA);
      assert.equal(r.status, 200); assert.equal(r.body.profile.notes, "MARK-F02-ONE");
    }
    assert.deepEqual(await occurrences("MARK-F02-ONE"), before);
    const receipts = (await store.admin.query("SELECT result FROM imulab_private.operations WHERE operation='profile.read'")).rows;
    assert.ok(receipts.length >= 15);
    assert.ok(receipts.every(row => Object.keys(row.result).join() === "version"));
    await app.close();
  });

  await suite.test("F-02: a read still reflects the latest committed profile and the version matches (no stale receipt served)", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    await put(app, tokenA, saveBody(0, { notes: "v1" }));
    assert.equal((await get(app, tokenA)).body.profile.notes, "v1");
    await put(app, tokenA, saveBody(1, { notes: "v2" }));
    const r = await get(app, tokenA);
    assert.deepEqual([r.body.version, r.body.profile.notes], [2, "v2"]);
    await app.close();
  });

  await suite.test("F-03: every legitimate path still works under the per-athlete row policy (three revisions, replay, history, two athletes)", async () => {
    const { app, tokenA, tokenB } = await twoAthletes(fixture);
    const key = randomUUID();
    assert.equal((await put(app, tokenA, saveBody(0, { notes: "r1" }, key))).status, 200);
    assert.equal((await put(app, tokenA, saveBody(0, { notes: "r1" }, key))).status, 200, "replay");
    assert.equal((await put(app, tokenA, saveBody(1, { notes: "r2" }))).status, 200);
    assert.equal((await put(app, tokenA, saveBody(2, { notes: "r3" }))).status, 200);
    assert.equal((await put(app, tokenB, saveBody(0, { notes: "b1" }))).status, 200);
    assert.equal((await put(app, tokenA, saveBody(2, { notes: "stale" }))).status, 409);
    assert.deepEqual((await profileRows(store)).map(r => [r.id, r.revision]), [["principal-a", 3], ["principal-b", 1]]);
    const history = (await store.admin.query("SELECT id, revision FROM imulab_private.record_history WHERE collection='athlete_profiles' ORDER BY id, revision")).rows;
    assert.deepEqual(history.map(r => `${r.id}:${r.revision}`), ["principal-a:1", "principal-a:2", "principal-a:3", "principal-b:1"]);
    assert.equal((await get(app, tokenB)).body.profile.notes, "b1");
    await app.close();
  });

  await suite.test("F-03: the runtime role cannot insert a profile row under another athlete's id even with a valid foreign key", async () => {
    const runtime = store.database.pool("core04_runtime", 1);
    const client = await runtime.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('imulab.environment','synthetic',true), set_config('imulab.principal_id','principal-a',true)");
      await assert.rejects(client.query(`INSERT INTO imulab_private.athlete_profiles(environment,id,data) VALUES ('synthetic','record-a',
        '{"id":"record-a","clientId":"record-a","profile":{}}')`), error => error.code === "42501");
    } finally { await client.query("ROLLBACK"); client.release(); }
  });

  await suite.test("F-04: NUL and lone surrogates are refused in every text field and list item; emoji and noncharacters are stored and returned", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    const bad = ["x\u0000", "\ud800", "\udc00", "a\udbffb"];
    for (const value of bad) {
      for (const patch of [{ notes: value }, { goalNotesOther: value }, { issuesFreeText: value }, { goals: [value] }, { mainIssues: ["ok", value] },
        { dietStyle: "other", dietStyleOther: value }]) {
        const r = await put(app, tokenA, saveBody(0, patch));
        assert.equal(r.status, 400, `${JSON.stringify(patch)} => ${r.status} ${r.text}`);
      }
    }
    // Escaped forms arrive as JSON text, not as JS strings.
    for (const raw of ['"\\u0000"', '"\\ud83d"', '"\\udc00x"']) {
      const body = `{"expectedVersion":0,"profile":{"goals":[],"mainIssues":[],"notes":${raw}}}`;
      assert.equal((await put(app, tokenA, body)).status, 400, raw);
    }
    assert.equal((await profileRows(store)).length, 0);
    const fine = "\u{1F3C3}‍♀️ ￿ ￾ \u0001 tab\t nl\n";
    const ok = await put(app, tokenA, saveBody(0, { notes: fine }));
    assert.equal(ok.status, 200, ok.text);
    assert.equal((await get(app, tokenA)).body.profile.notes, fine);
    await app.close();
  });

  await suite.test("F-04: validator rejects the same strings when sent without a profile field of that name being optional-empty", () => {
    assert.throws(() => validateProfileSave({ expectedVersion: 0, profile: { goals: ["\u0000"], mainIssues: [] } }));
    assert.doesNotThrow(() => validateProfileSave({ expectedVersion: 0, profile: { goals: ["\u{1F600}"], mainIssues: [] } }));
  });

  await suite.test("F-05: the worst case the field limits allow (every character JSON-escaped, 6 bytes each) fits and is stored; one byte-heavy case over 64 KiB is refused", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    const esc = "\u0001"; // serialises as \u0001, six bytes per character
    const full = { goals: Array.from({ length: 20 }, () => esc.repeat(100)), mainIssues: Array.from({ length: 20 }, () => esc.repeat(100)),
      goalNotesOther: esc.repeat(1000), issuesFreeText: esc.repeat(1000), notes: esc.repeat(2000), dietStyle: "other", dietStyleOther: esc.repeat(200) };
    const body = saveBody(0, full);
    assert.ok(Buffer.byteLength(body) > 49000 && Buffer.byteLength(body) <= 65536, `${Buffer.byteLength(body)} bytes`);
    const r = await put(app, tokenA, body);
    assert.equal(r.status, 200, r.text);
    assert.equal((await profileRows(store))[0].data.profile.notes.length, 2000);
    // Bytes beyond the ceiling are refused (padding with an extra unknown field would be 400 anyway, so use whitespace).
    const tooBig = await put(app, tokenA, `${saveBody(1, full)}${" ".repeat(20000)}`).catch(error => ({ status: `socket:${error.code}` }));
    assert.ok(tooBig.status === 413 || String(tooBig.status).startsWith("socket:"), `got ${tooBig.status}`);
    assert.equal((await profileRows(store))[0].revision, 1);
    await app.close();
  });
});
