import { networkAttempts } from "./http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { httpFixture } from "./application-http-fixture.mjs";

// Real client modules (sign-in, transport, renewal, profile store) against the real backend routes and
// PostgreSQL 17.6, in one process. Only the identity provider is a synthetic stand-in. React screens and
// device storage are not involved. Run with the client resolver hook:
//   node --import ../imulab-client/test/transport/register.mjs --test --test-concurrency=1 <this file>
const client = "../../../../imulab-client";
const { createAuthenticatedClient } = await import(`${client}/lib/authenticatedClient.ts`);
const { createProfileApi } = await import(`${client}/services/profileApi.ts`);
const { createServerProfileStore } = await import(`${client}/services/serverProfile.ts`);
const { createSessionApi } = await import(`${client}/services/sessionApi.ts`);
const holder = await import(`${client}/services/sessionToken.ts`);
const { createSessionRenewal } = await import(`${client}/services/sessionRenewal.ts`);

test("client journey: sign in, save, ambiguous retry, expiry renewal, reopen, logout, and account isolation", { timeout: 180000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const PROVIDER = "https://project.synthetic.invalid";
  const API = "http://api.synthetic.invalid";
  const grant = async (who, ...capabilities) => {
    for (const capability of capabilities) await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic',$1,$2)", [who, capability]);
  };
  const rows = async () => (await store.admin.query("SELECT id, revision, data FROM imulab_private.athlete_profiles ORDER BY id")).rows;

  suite.after(async () => {
    holder.setSessionRefresher(null); holder.setUnauthorizedHandler(null); holder.setSessionToken(null);
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
  });

  await suite.test("end to end", async () => {
    const input = await fixture.reset();
    await grant("principal-a", "profile.read", "profile.write");

    // Athlete B, bootstrapped the same way the existing isolation test does.
    const subjectB = randomUUID(); const sessionB = randomUUID(); const approvalId = randomUUID();
    await store.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-b',$1)", [{ id: "principal-b", name: "Synthetic B" }]);
    await store.admin.query(`INSERT INTO imulab_private.identity_bootstraps
      (environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
      VALUES ('synthetic',$1,'principal-b',$2,$3,'client-b','client','synthetic-approver',clock_timestamp())`, [approvalId, store.source.issuer, subjectB]);
    await store.bootstrap().bind({ approvalId, requestId: randomUUID() });
    await grant("principal-b", "profile.read", "profile.write");

    // Synthetic identity provider: passwords, short-lived access tokens, rotating refresh tokens.
    const accounts = new Map([
      ["a@synthetic.invalid", { password: "synthetic-a", sub: store.subject, session: store.sessionId }],
      ["b@synthetic.invalid", { password: "synthetic-b", sub: subjectB, session: sessionB }],
    ]);
    const refreshTokens = new Map(); let refreshCounter = 0;
    const mint = async (account, lifetime) => {
      const issued = Math.floor(await store.now() / 1000) + (account.bump = (account.bump ?? 0) + 1) - 1;
      return store.token(input.started, { sub: account.sub, session_id: account.session, iat: issued, exp: issued + lifetime });
    };
    const issue = async (account, lifetime) => {
      const refresh = `refresh-token-${(refreshCounter += 1)}`;
      refreshTokens.set(refresh, account);
      return { access_token: await mint(account, lifetime), refresh_token: refresh };
    };
    const calls = { api: [], provider: [] };
    const hooks = { dropNextPutResponse: false, accessLifetime: 900, beforeApiResponse: null, beforeApiRequest: null, beforeProviderRefresh: null };
    const app = await fixture.open({ profile: { collection: "athleteProfiles" } });
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    const fetchImpl = async (url, init) => {
      if (url.startsWith(PROVIDER)) {
        const grantType = new URL(url).searchParams.get("grant_type");
        const body = JSON.parse(init.body);
        calls.provider.push(grantType);
        if (grantType === "password") {
          const account = accounts.get(body.email);
          return account && account.password === body.password ? json(200, await issue(account, hooks.accessLifetime)) : json(400, { error: "invalid_grant" });
        }
        if (hooks.beforeProviderRefresh) { const hook = hooks.beforeProviderRefresh; hooks.beforeProviderRefresh = null; await hook(); }
        const account = refreshTokens.get(body.refresh_token);
        if (!account) return json(400, { error: "invalid_grant" });
        refreshTokens.delete(body.refresh_token);
        return json(200, await issue(account, 900));
      }
      assert.ok(url.startsWith(API), `unexpected host ${url}`);
      const token = init.headers.Authorization.slice("Bearer ".length);
      if (hooks.beforeApiRequest) { const hook = hooks.beforeApiRequest; hooks.beforeApiRequest = null; const replaced = await hook(); if (replaced) return replaced; }
      calls.api.push(`${init.method} ${url.slice(API.length)}`);
      const response = await app.request({ method: init.method, token, path: url.slice(API.length), body: init.body });
      if (hooks.beforeApiResponse) { const hook = hooks.beforeApiResponse; hooks.beforeApiResponse = null; const replaced = await hook(response); if (replaced) return replaced; }
      if (init.method === "PUT" && hooks.dropNextPutResponse) { hooks.dropNextPutResponse = false; throw new Error("connection lost after the server answered"); }
      return json(response.status, response.body);
    };

    // The same wiring AuthContext and serverSession.ts perform, minus React and device storage.
    const sessionApi = createSessionApi({ apiBaseUrl: API, supabaseUrl: PROVIDER, supabaseAnonKey: "anon-public", fetchImpl, timeoutMs: 5000 });
    const device = { refreshToken: null, unauthorized: 0 };
    holder.setUnauthorizedHandler(() => { device.unauthorized += 1; holder.setSessionToken(null); });
    // The real renewal module, wired the way AuthContext wires it.
    holder.setSessionRefresher(createSessionRenewal({
      refresh: refreshToken => sessionApi.refresh(refreshToken),
      getRefreshToken: () => device.refreshToken,
      getEpoch: holder.getSessionEpoch,
      accept: async (accessToken, refreshToken) => { device.refreshToken = refreshToken; holder.setSessionToken(accessToken); },
    }));
    const newProfileStore = () => createServerProfileStore(createProfileApi(createAuthenticatedClient({
      baseUrl: API, getToken: holder.getSessionToken, onUnauthorized: holder.notifyUnauthorized, refresh: holder.refreshSessionToken, getEpoch: holder.getSessionEpoch, fetchImpl, timeoutMs: 5000 })));
    const signIn = async (email, password) => {
      const outcome = await sessionApi.signIn(email, password);
      if (outcome.ok) { holder.advanceSessionEpoch(); holder.setSessionToken(outcome.accessToken); device.refreshToken = outcome.refreshToken; }
      return outcome;
    };
    const local = patch => ({ dateOfBirthIso: "1994-03-12", primarySport: "running", heightCm: 171, goals: ["endurance"], mainIssues: [], ...patch });

    // 1. Wrong password is refused; the right one signs in and activates the server session.
    assert.deepEqual(await signIn("a@synthetic.invalid", "wrong"), { ok: false, reason: "invalid_credentials" });
    assert.equal(holder.getSessionToken(), null);
    hooks.accessLifetime = 4;
    const signedIn = await signIn("a@synthetic.invalid", "synthetic-a");
    assert.equal(signedIn.ok, true); assert.equal(signedIn.user.id, "principal-a"); assert.equal(signedIn.user.role, "client");

    // 2. Empty profile, then a save whose reply is lost; the retry must not double-apply.
    let profiles = newProfileStore();
    assert.deepEqual(await profiles.read("principal-a"), { version: 0, profile: null, updatedAt: null });
    hooks.dropNextPutResponse = true;
    await assert.rejects(profiles.save("principal-a", local()), error => error.code === "UNAVAILABLE");
    assert.equal((await rows())[0].revision, 1, "the server applied the first attempt");
    const saved = await profiles.save("principal-a", local());
    assert.equal(saved.version, 1, "the retry returned the original result");
    assert.equal((await rows())[0].revision, 1, "and did not apply twice");
    assert.equal((await store.admin.query("SELECT count(*)::int AS count FROM imulab_private.operations WHERE operation='profile.save'")).rows[0].count, 1);

    // 3. The access token expires; the next call renews once and succeeds without signing the athlete out.
    await delay(4500);
    const beforeRefresh = calls.provider.filter(grantType => grantType === "refresh_token").length;
    const stale = holder.getSessionToken();
    const changed = await profiles.save("principal-a", local({ heightCm: 172 }));
    assert.equal(changed.version, 2);
    assert.notEqual(holder.getSessionToken(), stale, "the token was replaced");
    assert.equal(calls.provider.filter(grantType => grantType === "refresh_token").length, beforeRefresh + 1);
    assert.equal(device.unauthorized, 0);

    // 4. Close and reopen: a brand-new store and a fresh sign-in see the saved profile.
    holder.setSessionToken(null); device.refreshToken = null; profiles = newProfileStore();
    await assert.rejects(profiles.read("principal-a"), error => error.code === "AUTH_REQUIRED");
    hooks.accessLifetime = 900;
    assert.equal((await signIn("a@synthetic.invalid", "synthetic-a")).ok, true);
    const reopened = await profiles.read("principal-a");
    assert.equal(reopened.version, 2); assert.equal(reopened.profile.heightCm, 172);

    // 5. Stale version from another device is a conflict, never an overwrite.
    await store.admin.query(`UPDATE imulab_private.athlete_profiles SET revision=3, data=jsonb_set(data, '{revision}', '3') WHERE id='principal-a'`);
    await assert.rejects(profiles.save("principal-a", local({ heightCm: 190 })), error => error.code === "CONFLICT");
    assert.equal((await rows())[0].data.profile.heightCm, 172);

    // 6. Logout revokes the session on the server; the old token and its refresh token are dead.
    const oldToken = holder.getSessionToken(); const oldRefresh = device.refreshToken;
    assert.equal(await sessionApi.signOut(oldToken), true);
    refreshTokens.delete(oldRefresh);
    await assert.rejects(profiles.read("principal-a"), error => error.code === "SESSION_EXPIRED");
    assert.equal(device.unauthorized, 1);
    assert.equal(holder.getSessionToken(), null);
    holder.setSessionToken(oldToken);
    await assert.rejects(newProfileStore().read("principal-a"), error => error.code === "SESSION_EXPIRED", "a revoked token cannot be reused");
    holder.setSessionToken(null); device.refreshToken = null;

    // 7. Athlete B on the same device sees nothing of A and cannot change A's profile.
    profiles = newProfileStore();
    assert.equal((await signIn("b@synthetic.invalid", "synthetic-b")).user.id, "principal-b");
    assert.deepEqual(await profiles.read("principal-b"), { version: 0, profile: null, updatedAt: null });
    const savedB = await profiles.save("principal-b", local({ goals: ["strength"], heightCm: 160 }));
    assert.equal(savedB.version, 1);
    const stored = await rows();
    assert.deepEqual(stored.map(row => [row.id, row.data.profile.heightCm]), [["principal-a", 172], ["principal-b", 160]]);
    assert.equal(JSON.stringify(stored[1]).includes("principal-a"), false);
    assert.equal(calls.api.some(entry => entry.includes("principal")), false, "no request names a record");

    // 8. Athlete A's request is in flight when B signs in on the same device: it must not run as B, renew B's
    //    token, or sign B out.
    holder.setSessionToken(null); device.refreshToken = null;
    accounts.get("a@synthetic.invalid").session = randomUUID(); // a real provider starts a new session at each sign-in
    assert.equal((await signIn("a@synthetic.invalid", "synthetic-a")).ok, true);
    profiles = newProfileStore();
    assert.equal((await profiles.read("principal-a")).version, 3);
    const unauthorizedBefore = device.unauthorized;
    const refreshesBefore = calls.provider.filter(grantType => grantType === "refresh_token").length;
    const heightOf = async id => (await rows()).find(row => row.id === id).data.profile.heightCm;
    // 8a. The server rejects A's request (never applied) while B signs in on the same device.
    hooks.beforeApiRequest = async () => {
      assert.equal((await signIn("b@synthetic.invalid", "synthetic-b")).user.id, "principal-b");
      return json(401, { error: { code: "INVALID_CREDENTIAL" } });
    };
    await assert.rejects(profiles.save("principal-a", local({ heightCm: 150 })), error => error.code === "SESSION_EXPIRED");
    assert.equal(device.unauthorized, unauthorizedBefore, "B was not signed out by A's failure");
    assert.equal(calls.provider.filter(grantType => grantType === "refresh_token").length, refreshesBefore, "no renewal was attempted for A's stale request");
    assert.ok(holder.getSessionToken(), "B's session is still current");
    assert.equal(await heightOf("principal-a"), 172, "A's data was not rewritten");
    assert.equal(await heightOf("principal-b"), 160, "B's data was not touched by A's request");
    assert.equal((await newProfileStore().read("principal-b")).profile.heightCm, 160);

    // 8b. A's access token is rejected, and B signs in while A's renewal is running: A's request must not be
    //     retried with B's token.
    holder.setSessionToken(null); device.refreshToken = null;
    accounts.get("a@synthetic.invalid").session = randomUUID();
    assert.equal((await signIn("a@synthetic.invalid", "synthetic-a")).ok, true);
    profiles = newProfileStore();
    assert.equal((await profiles.read("principal-a")).profile.heightCm, 172);
    const apiBefore = calls.api.length;
    hooks.beforeApiRequest = async () => json(401, { error: { code: "INVALID_CREDENTIAL" } });
    hooks.beforeProviderRefresh = async () => {
      assert.equal((await signIn("b@synthetic.invalid", "synthetic-b")).user.id, "principal-b");
    };
    await assert.rejects(profiles.save("principal-a", local({ heightCm: 149 })), error => error.code === "UNAVAILABLE");
    assert.deepEqual(calls.api.slice(apiBefore), ["POST /auth/session"], "only B's own activation was sent; A's save was never re-sent under B's token");
    assert.equal(await heightOf("principal-a"), 172);
    assert.equal(await heightOf("principal-b"), 160);
    assert.equal(device.unauthorized, unauthorizedBefore, "B stays signed in");
    assert.ok(holder.getSessionToken());
    assert.equal((await newProfileStore().read("principal-b")).profile.heightCm, 160);

    await app.close();
    assert.equal((await store.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
    assert.equal(JSON.stringify(store.state.sql).includes(oldToken), false, "tokens never reach SQL");
  });
});
