import { networkAttempts } from "./http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { httpFixture } from "./application-http-fixture.mjs";

test("real profile HTTP with registered PostgreSQL, session authority and own-profile policy", { timeout: 120000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  // Real PostgreSQL 17.6 on a private socket, the real session authority, policy and HTTP routes.
  // The provider alone is synthetic. This is local database evidence, not managed or phone acceptance.

  function safe(response, status, code) {
    assert.equal(response.status, status, response.text);
    assert.equal(response.headers["cache-control"], "no-store");
    if (code) assert.equal(response.body.error.code, code);
  }
  const profile = (patch = {}) => ({ dateOfBirthIso: "1994-03-12", primarySport: "running", heightCm: 171, goals: ["endurance"], mainIssues: [], ...patch });
  const save = (expectedVersion, patch) => JSON.stringify({ expectedVersion, profile: profile(patch) });
  const rows = async () => (await store.admin.query("SELECT id, data ->> 'clientId' AS client_id, revision, data FROM imulab_private.athlete_profiles ORDER BY id")).rows;

  async function addAthleteB(input) {
    const subject = randomUUID(); const approvalId = randomUUID();
    await store.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-b',$1)",
      [{ id: "principal-b", name: "Synthetic B" }]);
    await store.admin.query(`INSERT INTO imulab_private.identity_bootstraps
      (environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
      VALUES ('synthetic',$1,'principal-b',$2,$3,'client-b','client','synthetic-approver',clock_timestamp())`, [approvalId, store.source.issuer, subject]);
    await store.bootstrap().bind({ approvalId, requestId: randomUUID() });
    return store.token(input.started, { sub: subject, session_id: randomUUID() });
  }
  const grant = async (who, ...capabilities) => {
    for (const capability of capabilities) {
      await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic',$1,$2)", [who, capability]);
    }
  };
  const open = () => fixture.open({ profile: { collection: "athleteProfiles" } });

  const scenario = (name, work) => suite.test(name, async () => {
    const input = await fixture.reset();
    await work(input);
    assert.equal((await store.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
    assert.deepEqual(networkAttempts, []);
    assert.equal(JSON.stringify(store.state.sql).includes(input.request.token), false);
  });
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });

  await scenario("sign-in activation, deny by default, then save, reopen across restart, stale and duplicate saves", async input => {
    let app = await open();
    const token = input.request.token;
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);
    safe(await app.request({ token, path: "/profile" }), 403, "ACCESS_DENIED");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(0) }), 403, "ACCESS_DENIED");
    assert.equal((await rows()).length, 0);

    await grant("principal-a", "profile.read", "profile.write");
    const empty = await app.request({ token, path: "/profile" });
    safe(empty, 200); assert.deepEqual(empty.body, { version: 0, profile: null, updatedAt: null });
    const first = await app.request({ method: "PUT", token, path: "/profile", body: save(0) });
    safe(first, 200); assert.equal(first.body.version, 1); assert.deepEqual(first.body.profile, profile());

    await app.close(); await store.restart(); app = await open();
    const reopened = await app.request({ token, path: "/profile" });
    safe(reopened, 200); assert.deepEqual(reopened.body, first.body);

    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(0) }), 409, "STALE_REVISION");
    const second = await app.request({ method: "PUT", token, path: "/profile", body: save(1, { heightCm: 172 }) });
    safe(second, 200); assert.equal(second.body.version, 2);
    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(1) }), 409, "STALE_REVISION");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(9) }), 409, "STALE_REVISION");
    assert.equal((await app.request({ token, path: "/profile" })).body.profile.heightCm, 172);
    const stored = await rows();
    assert.equal(stored.length, 1); assert.equal(stored[0].id, "principal-a"); assert.equal(stored[0].client_id, "principal-a"); assert.equal(stored[0].revision, 2);
    await app.close();
  });

  await scenario("athlete B is isolated from athlete A on read and write, and the body cannot choose a record", async input => {
    const tokenB = await addAthleteB(input);
    await grant("principal-a", "profile.read", "profile.write"); await grant("principal-b", "profile.read", "profile.write");
    const app = await open();
    safe(await app.request({ method: "POST", token: input.request.token, body: "{}" }), 200);
    safe(await app.request({ method: "POST", token: tokenB, body: "{}" }), 200);
    safe(await app.request({ method: "PUT", token: input.request.token, path: "/profile", body: save(0, { notes: "SYNTHETIC_PRIVATE_NOTE" }) }), 200);
    const seenByB = await app.request({ token: tokenB, path: "/profile" });
    safe(seenByB, 200); assert.deepEqual(seenByB.body, { version: 0, profile: null, updatedAt: null });
    assert.equal(seenByB.text.includes("SYNTHETIC_PRIVATE_NOTE"), false);
    for (const attack of [{ clientId: "principal-a" }, { id: "principal-a" }, { userId: "principal-a" }]) {
      const body = JSON.stringify({ expectedVersion: 0, profile: profile(), ...attack });
      safe(await app.request({ method: "PUT", token: tokenB, path: "/profile", body }), 400, "VALIDATION_FAILED");
    }
    safe(await app.request({ method: "PUT", token: tokenB, path: "/profile?id=principal-a", body: save(0) }), 401, "INVALID_CREDENTIAL");
    const savedB = await app.request({ method: "PUT", token: tokenB, path: "/profile", body: save(0, { goals: ["strength"] }) });
    safe(savedB, 200); assert.equal(savedB.body.version, 1);
    assert.deepEqual((await app.request({ token: input.request.token, path: "/profile" })).body.profile.notes, "SYNTHETIC_PRIVATE_NOTE");
    const stored = await rows();
    assert.deepEqual(stored.map(row => [row.id, row.client_id, row.revision]), [["principal-a", "principal-a", 1], ["principal-b", "principal-b", 1]]);
    assert.equal(stored[1].data.profile.goals[0], "strength");
    assert.equal(stored[0].data.profile.goals[0], "endurance");
    await app.close();
  });

  await scenario("a retried ambiguous save returns the original result and never double-applies", async input => {
    const tokenB = await addAthleteB(input);
    await grant("principal-a", "profile.read", "profile.write"); await grant("principal-b", "profile.read", "profile.write");
    const app = await open();
    const token = input.request.token;
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);
    safe(await app.request({ method: "POST", token: tokenB, body: "{}" }), 200);
    const key = randomUUID();
    const withKey = (expectedVersion, patch, idempotencyKey = key) => JSON.stringify({ expectedVersion, idempotencyKey, profile: profile(patch) });
    const operations = async () => (await store.admin.query("SELECT count(*)::int AS count FROM imulab_private.operations WHERE operation='profile.save'")).rows[0].count;

    const first = await app.request({ method: "PUT", token, path: "/profile", body: withKey(0) });
    safe(first, 200); assert.equal(first.body.version, 1);
    const retry = await app.request({ method: "PUT", token, path: "/profile", body: withKey(0) });
    safe(retry, 200); assert.deepEqual(retry.body, first.body);
    assert.equal((await rows())[0].revision, 1, "the retry did not apply twice");
    assert.equal(await operations(), 1);

    safe(await app.request({ method: "PUT", token, path: "/profile", body: withKey(0, { heightCm: 180 }) }), 409, "IDEMPOTENCY_CONFLICT");
    assert.equal((await rows())[0].data.profile.heightCm, 171);
    safe(await app.request({ method: "PUT", token, path: "/profile", body: withKey(0, {}, randomUUID()) }), 409, "STALE_REVISION");
    for (const bad of ["x", "3b241101e2bb42558caf4136c566a962", 5, null]) {
      safe(await app.request({ method: "PUT", token, path: "/profile", body: JSON.stringify({ expectedVersion: 1, idempotencyKey: bad, profile: profile() }) }), 400, "VALIDATION_FAILED");
    }

    const sameKeyOtherAthlete = await app.request({ method: "PUT", token: tokenB, path: "/profile", body: withKey(0, { goals: ["strength"] }) });
    safe(sameKeyOtherAthlete, 200); assert.equal(sameKeyOtherAthlete.body.profile.goals[0], "strength");
    assert.equal((await app.request({ token, path: "/profile" })).body.profile.goals[0], "endurance");

    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a' AND capability='profile.write'");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: withKey(0) }), 403, "ACCESS_DENIED");
    await grant("principal-a", "profile.write");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: withKey(0) }), 200);
    safe(await app.request({ method: "POST", path: "/auth/logout", token }), 200);
    safe(await app.request({ method: "PUT", token, path: "/profile", body: withKey(0) }), 401, "INVALID_CREDENTIAL");
    await app.close();
  });

  await scenario("logout and capability revocation deny the very next profile call", async input => {
    const tokenB = await addAthleteB(input);
    await grant("principal-a", "profile.read", "profile.write"); await grant("principal-b", "profile.read", "profile.write");
    const app = await open();
    const token = input.request.token;
    safe(await app.request({ method: "POST", token, body: "{}" }), 200);
    safe(await app.request({ method: "POST", token: tokenB, body: "{}" }), 200);
    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(0) }), 200);

    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a' AND capability='profile.write'");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(1) }), 403, "ACCESS_DENIED");
    safe(await app.request({ token, path: "/profile" }), 200);
    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a'");
    safe(await app.request({ token, path: "/profile" }), 403, "ACCESS_DENIED");

    await grant("principal-a", "profile.read");
    safe(await app.request({ token, path: "/profile" }), 200);
    safe(await app.request({ method: "POST", path: "/auth/logout", token }), 200);
    safe(await app.request({ token, path: "/profile" }), 401, "INVALID_CREDENTIAL");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(1) }), 401, "INVALID_CREDENTIAL");
    safe(await app.request({ token: tokenB, path: "/profile" }), 200);
    assert.equal((await rows()).find(row => row.id === "principal-a").revision, 1);
    await app.close();
  });
});
