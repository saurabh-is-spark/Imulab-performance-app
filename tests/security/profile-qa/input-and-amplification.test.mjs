// QA probes 4 and 5: values the validator accepts but storage rejects, body-size ceiling, and read amplification.
// Tests marked `todo` document confirmed defects: they run, report as TODO and do not fail the run.
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { httpFixture, networkAttempts, saveBody, profileRows, twoAthletes, profile } from "./helpers.mjs";
import { validateProfileSave } from "../../../imulab-backend/src/validation/profileSave.mjs";

test("QA input handling and storage amplification", { timeout: 240000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });
  const put = (app, token, body) => app.request({ method: "PUT", token, path: "/profile", body });

  // F-04 (fixed): U+0000 and lone surrogates cannot be stored by PostgreSQL jsonb; they are invalid input (400).
  for (const [label, value] of [["NUL character", "a\u0000b"], ["lone surrogate", "a\ud800b"]]) {
    await suite.test(`${label} in notes is rejected as invalid input (400), not as a retryable storage outage`, async () => {
      const { app, tokenA } = await twoAthletes(fixture);
      assert.throws(() => validateProfileSave({ expectedVersion: 0, profile: profile({ goals: [], notes: value }) }), "the validator refuses what storage cannot hold");
      const r = await put(app, tokenA, saveBody(0, { notes: value }));
      assert.equal(r.status, 400, `got ${r.status} ${r.text}`);
      assert.equal((await profileRows(store)).length, 0);
      await app.close();
    });
  }

  // F-05 (fixed): a profile within every per-field limit must fit the route's body ceiling.
  await suite.test("a profile inside all documented field limits (multi-byte text) is not refused as too large", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    const full = { goals: Array.from({ length: 20 }, (_, i) => `${"目".repeat(99)}${i % 10}`), mainIssues: Array.from({ length: 20 }, () => "痛".repeat(100)),
      goalNotesOther: "字".repeat(1000), issuesFreeText: "字".repeat(1000), notes: "字".repeat(2000), dietStyle: "other", dietStyleOther: "字".repeat(200) };
    const body = saveBody(0, full);
    assert.ok(Buffer.byteLength(body) > 16384, `body is ${Buffer.byteLength(body)} bytes`);
    assert.doesNotThrow(() => validateProfileSave(JSON.parse(body)), "validator accepts it");
    const r = await put(app, tokenA, body);
    assert.equal(r.status, 200, `got ${r.status} ${r.text}`);
    await app.close();
  });

  // F-02 (fixed): a GET leaves no immutable copy of the profile.
  await suite.test("reading a profile does not persist further immutable copies of it", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    assert.equal((await put(app, tokenA, saveBody(0, { notes: "PRIVATE-NOTE" }))).status, 200);
    const count = async sql => (await store.admin.query(sql)).rows[0].n;
    const before = { ops: await count("SELECT count(*)::int AS n FROM imulab_private.operations"), audit: await count("SELECT count(*)::int AS n FROM imulab_private.audit") };
    for (let i = 0; i < 25; i += 1) assert.equal((await app.request({ token: tokenA, path: "/profile" })).status, 200);
    const copies = await count("SELECT count(*)::int AS n FROM imulab_private.operations WHERE operation='profile.read' AND result::text LIKE '%PRIVATE-NOTE%'");
    const grew = { ops: await count("SELECT count(*)::int AS n FROM imulab_private.operations") - before.ops,
      audit: await count("SELECT count(*)::int AS n FROM imulab_private.audit") - before.audit };
    assert.equal(copies, 0, `${copies} immutable receipt rows now hold the profile text (ops +${grew.ops}, audit +${grew.audit} for 25 reads)`);
    await app.close();
  });

  // Control: a failed or denied request leaves no receipt or row behind.
  await suite.test("denied and invalid requests leave no profile, receipt or history behind", async () => {
    const { app, tokenA, tokenB } = await twoAthletes(fixture);
    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-b'");
    const before = (await store.admin.query("SELECT (SELECT count(*) FROM imulab_private.operations)::int AS o, (SELECT count(*) FROM imulab_private.record_history WHERE collection='athlete_profiles')::int AS h")).rows[0];
    assert.equal((await put(app, tokenB, saveBody(0))).status, 403);
    assert.equal((await put(app, tokenA, "{}")).status, 400);
    assert.equal((await put(app, tokenA, saveBody(3))).status, 409);
    const after = (await store.admin.query("SELECT (SELECT count(*) FROM imulab_private.operations)::int AS o, (SELECT count(*) FROM imulab_private.record_history WHERE collection='athlete_profiles')::int AS h")).rows[0];
    assert.deepEqual(after, before);
    assert.equal((await profileRows(store)).length, 0);
    await app.close();
  });

  // The error body must never echo the profile, the token, or SQL text.
  await suite.test("error bodies carry no token, profile text or SQL", async () => {
    const { app, tokenA } = await twoAthletes(fixture);
    await put(app, tokenA, saveBody(0, { notes: "ECHO-CHECK" }));
    for (const r of [await put(app, tokenA, saveBody(0, { notes: "ECHO-CHECK" })), await put(app, tokenA, saveBody(0, { heightCm: 5000, notes: "ECHO-CHECK" })),
      await put(app, "x.y.z", saveBody(0))]) {
      assert.ok(r.status >= 400);
      for (const bad of ["ECHO-CHECK", tokenA, "SELECT", "imulab_private", "athlete_profiles"]) assert.equal(r.text.includes(bad), false, bad);
    }
    await app.close();
  });
});
