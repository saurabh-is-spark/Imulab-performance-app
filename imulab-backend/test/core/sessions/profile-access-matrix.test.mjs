import { networkAttempts } from "./http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { httpFixture } from "./application-http-fixture.mjs";

// Access-control matrix for /profile against real PostgreSQL 17.6, the real session authority, policy and routes.
// Every denied case must also leave athlete A's stored profile byte-for-byte unchanged.
test("profile access-control matrix: anonymous, forged, expired, wrong athlete, wrong role, revoked, bad routes", { timeout: 180000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const SECRET_NOTE = "SYNTHETIC_PRIVATE_NOTE";
  const profile = (patch = {}) => ({ dateOfBirthIso: "1994-03-12", primarySport: "running", goals: ["endurance"], mainIssues: [], ...patch });
  const save = (expectedVersion, patch) => JSON.stringify({ expectedVersion, profile: profile(patch) });
  const rows = async () => (await store.admin.query("SELECT id, revision, data FROM imulab_private.athlete_profiles ORDER BY id")).rows;
  const rowA = async () => JSON.stringify((await rows()).find(row => row.id === "principal-a") ?? null);
  const grant = async (who, ...capabilities) => {
    for (const capability of capabilities) await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic',$1,$2)", [who, capability]);
  };
  const open = () => fixture.open({ profile: { collection: "athleteProfiles" } });

  async function addPrincipal(input, id, role, extra = {}) {
    const subject = randomUUID(); const approvalId = randomUUID();
    await store.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic',$1,$2)", [id, { id, name: id }]);
    await store.admin.query(`INSERT INTO imulab_private.identity_bootstraps
      (environment,id,subject_id,issuer,external_subject,client_id,partner_id,role,approved_by,approved_at)
      VALUES ('synthetic',$1,$2,$3,$4,$5,$6,$7,'synthetic-approver',clock_timestamp())`,
    [approvalId, id, store.source.issuer, subject, extra.clientId ?? null, extra.partnerId ?? null, role]);
    await store.bootstrap().bind({ approvalId, requestId: randomUUID() });
    return store.token(input.started, { sub: subject, session_id: randomUUID() });
  }
  function safe(response, status, code) {
    assert.equal(response.status, status, `${response.status} ${response.text}`);
    assert.equal(response.headers["cache-control"], "no-store");
    if (code) {
      assert.equal(response.body.error.code, code);
      assert.equal(response.body.error.requestId, response.headers["x-request-id"]);
    }
    for (const secret of [SECRET_NOTE, "Bearer ", "private@example.invalid", "principal-a", "SYNTHETIC_PRIVATE"]) {
      if (code) assert.equal(response.text.includes(secret), false, `leaked ${secret}`);
    }
  }
  const denied = (response, ...statuses) => {
    assert.ok(statuses.includes(response.status), `unexpected ${response.status} ${response.text}`);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal(response.text.includes(SECRET_NOTE), false);
  };

  const scenario = (name, work) => suite.test(name, async () => {
    const input = await fixture.reset();
    await grant("principal-a", "profile.read", "profile.write");
    const app = await open();
    safe(await app.request({ method: "POST", token: input.request.token, body: "{}" }), 200);
    const first = await app.request({ method: "PUT", token: input.request.token, path: "/profile", body: save(0, { notes: SECRET_NOTE }) });
    safe(first, 200);
    const baseline = await rowA();
    await work({ input, app, token: input.request.token, baseline });
    assert.equal(await rowA(), baseline, "denied requests must not change athlete A's stored profile");
    await app.close();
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

  const both = async (app, options, check) => {
    check(await app.request({ ...options, path: "/profile" }), "GET");
    check(await app.request({ ...options, method: "PUT", path: "/profile", body: save(1, { notes: "attacker" }) }), "PUT");
  };

  await scenario("anonymous and malformed credentials", async ({ app, token }) => {
    await both(app, {}, response => safe(response, 401, "INVALID_CREDENTIAL"));
    for (const header of ["Bearer", "Bearer ", "Bearer not-a-jwt", "Bearer a.b", "Bearer a.b.c d", "Basic YTpi", `Token ${token}`, token]) {
      await both(app, { headers: { Authorization: header } }, response => safe(response, 401, "INVALID_CREDENTIAL"));
    }
    await both(app, { headers: ["Authorization", `Bearer ${token}`, "Authorization", `Bearer ${token}`] }, response => safe(response, 401, "INVALID_CREDENTIAL"));
    for (const extra of [{ Cookie: `session=${token}` }, { "X-Access-Token": token }, { "X-Auth-Token": token }, { "Proxy-Authorization": `Bearer ${token}` }]) {
      await both(app, { token, headers: extra }, response => safe(response, 401, "INVALID_CREDENTIAL"));
    }
    safe(await app.request({ path: `/profile?access_token=${token}` }), 401, "INVALID_CREDENTIAL");
    safe(await app.request({ token, path: "/profile?x=1" }), 401, "INVALID_CREDENTIAL");
  });

  await scenario("forged, expired, unbound and substituted tokens", async ({ input, app, token }) => {
    const segments = token.split(".");
    const claims = JSON.parse(Buffer.from(segments[1], "base64url"));
    const tamper = patch => [segments[0], Buffer.from(JSON.stringify({ ...claims, ...patch })).toString("base64url"), segments[2]].join(".");
    const now = Math.floor(await store.now() / 1000);
    const tokens = [tamper({ sub: randomUUID() }), tamper({ role: "service_role" }), `${segments[0]}.${segments[1]}.`, `${segments[0]}.${segments[1]}.AAAA`,
      await store.token(input.started, { iat: now - 901, exp: now - 1 }), await store.token(input.started, { sub: randomUUID() }),
      await store.token(input.started, { role: "admin" }), await store.token(input.started + 1),
      await store.token(input.started, { iss: "https://zyxwvutsrqponmlkjihg.supabase.co/auth/v1" }),
      await store.token(input.started, { aud: "anon" }), await store.token(input.started, { is_anonymous: true }),
      await store.token(input.started, { session_id: randomUUID() })];
    for (const forged of tokens) await both(app, { token: forged }, response => safe(response, 401, "INVALID_CREDENTIAL"));
    safe(await app.request({ token, path: "/profile" }), 200);
  });

  await scenario("another athlete can neither read nor write athlete A's profile", async ({ input, app, baseline }) => {
    const tokenB = await addPrincipal(input, "principal-b", "client", { clientId: "client-b" });
    await grant("principal-b", "profile.read", "profile.write");
    safe(await app.request({ method: "POST", token: tokenB, body: "{}" }), 200);
    const seen = await app.request({ token: tokenB, path: "/profile" });
    safe(seen, 200); assert.deepEqual(seen.body, { version: 0, profile: null, updatedAt: null });
    for (const extra of [{ clientId: "principal-a" }, { id: "principal-a" }, { userId: "principal-a" }, { subjectId: "principal-a" }, { role: "admin" }]) {
      safe(await app.request({ method: "PUT", token: tokenB, path: "/profile", body: JSON.stringify({ expectedVersion: 1, profile: profile(), ...extra }) }), 400, "VALIDATION_FAILED");
      safe(await app.request({ method: "PUT", token: tokenB, path: "/profile", body: JSON.stringify({ expectedVersion: 1, profile: { ...profile(), ...extra } }) }), 400, "VALIDATION_FAILED");
    }
    for (const path of ["/profile?id=principal-a", "/profile?clientId=principal-a", "/profile/principal-a", "/users/principal-a"]) {
      denied(await app.request({ token: tokenB, path }), 401, 404);
    }
    const written = await app.request({ method: "PUT", token: tokenB, path: "/profile", body: save(0, { goals: ["strength"] }) });
    safe(written, 200); assert.equal(written.body.version, 1);
    assert.equal((await rows()).length, 2, "B owns exactly one row of its own");
    assert.equal(await rowA(), baseline);
    assert.equal((await app.request({ token: input.request.token, path: "/profile" })).body.profile.notes, SECRET_NOTE);
  });

  await scenario("capabilities and roles", async ({ input, app, token }) => {
    // Without capabilities, read-only, write-only.
    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a'");
    await both(app, { token }, response => safe(response, 403, "ACCESS_DENIED"));
    await grant("principal-a", "profile.read");
    safe(await app.request({ token, path: "/profile" }), 200);
    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(1) }), 403, "ACCESS_DENIED");
    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a'");
    await grant("principal-a", "profile.write");
    safe(await app.request({ token, path: "/profile" }), 403, "ACCESS_DENIED");
    // Unrelated and look-alike capabilities do not help.
    await store.admin.query("DELETE FROM imulab_private.identity_capabilities WHERE subject_id='principal-a'");
    for (const capability of ["profile.all", "profile.readonly", "admin.all", "presentation.only", "profile.read.other"]) await grant("principal-a", capability);
    await both(app, { token }, response => safe(response, 403, "ACCESS_DENIED"));
    // Partner and admin principals hold both capabilities but are not athletes.
    await grant("principal-a", "profile.read", "profile.write");
    const tokenPartner = await addPrincipal(input, "partner-p", "partner", { partnerId: "partner-p" });
    const tokenAdmin = await addPrincipal(input, "admin-q", "admin");
    for (const [who, bearer] of [["partner-p", tokenPartner], ["admin-q", tokenAdmin]]) {
      await grant(who, "profile.read", "profile.write");
      denied(await app.request({ method: "POST", token: bearer, body: "{}" }), 200);
      await both(app, { token: bearer }, response => safe(response, 403, "ACCESS_DENIED"));
    }
    safe(await app.request({ token, path: "/profile" }), 200);
  });

  await scenario("disabled principal, revoked session and logout", async ({ input, app, token }) => {
    await store.admin.query("UPDATE imulab_private.identity_principals SET enabled=false WHERE subject_id='principal-a'");
    await both(app, { token }, response => denied(response, 401, 403));
    // A denial from a disabled principal ends that session for good; re-enabling does not restore it.
    await store.admin.query("UPDATE imulab_private.identity_principals SET enabled=true WHERE subject_id='principal-a'");
    safe(await app.request({ token, path: "/profile" }), 401, "INVALID_CREDENTIAL");
    await both(app, { token }, response => safe(response, 401, "INVALID_CREDENTIAL"));
    const issued = Math.floor(await store.now() / 1000) + 1;
    const replacement = await store.token(input.started, { iat: issued, exp: issued + 900 });
    await both(app, { token: replacement }, response => safe(response, 401, "INVALID_CREDENTIAL"));
  });

  await scenario("a disabled identity fence and a normal logout both end access", async ({ app, token }) => {
    await store.admin.query("UPDATE imulab_private.fences SET enabled=false WHERE id='identity:principal-a'");
    await both(app, { token }, response => denied(response, 401, 403));
    await store.admin.query("UPDATE imulab_private.fences SET enabled=true WHERE id='identity:principal-a'");
  });

  await scenario("logout revokes the session", async ({ app, token }) => {
    safe(await app.request({ token, path: "/profile" }), 200);
    safe(await app.request({ method: "POST", path: "/auth/logout", token }), 200);
    await both(app, { token }, response => safe(response, 401, "INVALID_CREDENTIAL"));
  });

  await scenario("methods, paths and bodies", async ({ app, token }) => {
    for (const method of ["POST", "PATCH", "DELETE", "HEAD", "TRACE"]) {
      const response = await app.request({ method, token, path: "/profile", body: method === "HEAD" || method === "TRACE" ? undefined : "{}" });
      assert.equal(response.status, 405, method);
      assert.match(response.headers.allow ?? "", /GET, PUT/);
    }
    // Unknown paths fall to the strict login rate group, so each batch gets its own server.
    for (const path of ["/profile/", "/profiles", "/profile/principal-a", "/PROFILE", "//profile", "/%70rofile", "/profile%2F", "/profile;x=1", "/Profile"]) {
      const probe = await open();
      denied(await probe.request({ token, path }), 401, 404);
      denied(await probe.request({ token, method: "PUT", path, body: save(1) }), 401, 404);
      await probe.close();
    }
    safe(await app.request({ method: "PUT", token, path: "/profile", body: save(1), headers: { "Content-Type": "text/plain" } }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: "{" }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: "[]" }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: "{}" }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: JSON.stringify({ expectedVersion: 1, profile: profile(), constructor: {} }) }), 400, "VALIDATION_FAILED");
    safe(await app.request({ method: "PUT", token, path: "/profile", body: '{"expectedVersion":1,"profile":{"goals":[],"mainIssues":[]},"__proto__":{"role":"admin"}}' }), 400, "VALIDATION_FAILED");
    safe(await app.request({ token, path: "/profile", method: "GET", body: '{"id":"principal-a"}' }), 400, "VALIDATION_FAILED");
    safe(await app.request({ token, path: "/profile", headers: { "Content-Encoding": "gzip" } }), 400, "VALIDATION_FAILED");
    const big = await app.request({ method: "PUT", token, path: "/profile", body: save(1, { notes: "x".repeat(20000) }) }).catch(error => ({ status: 0, error }));
    assert.ok([0, 400, 413].includes(big.status), `${big.status}`);
  });
});
