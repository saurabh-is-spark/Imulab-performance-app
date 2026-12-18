import assert from "node:assert/strict";
import test from "node:test";
import { createAuthenticatedClient, ClientRequestError } from "../../lib/authenticatedClient.ts";
import { createProfileApi, toServerProfile } from "../../services/profileApi.ts";
import { createSessionApi } from "../../services/sessionApi.ts";

const tokenA = "aaaa.aaaa.aaaa";
const tokenB = "bbbb.bbbb.bbbb";
const base = "https://api.synthetic.invalid";

function recorder(handler) {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return handler(url, init, calls.length); };
  return { calls, fetchImpl };
}
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const failure = async (promise, code) => assert.rejects(promise, error => error instanceof ClientRequestError && error.code === code);

test("never sends a protected request without a well-formed current credential", async () => {
  const { calls, fetchImpl } = recorder(() => json(200, {}));
  for (const token of [null, undefined, "", "not-a-jwt", "a.b", "a.b.c d", "Bearer a.b.c"]) {
    const client = createAuthenticatedClient({ baseUrl: base, getToken: () => token, fetchImpl });
    await failure(client.request("/profile"), "AUTH_REQUIRED");
  }
  assert.equal(calls.length, 0);
});

test("reads the token at call time and sends it only as a bearer header to the configured origin", async () => {
  let token = tokenA;
  const { calls, fetchImpl } = recorder(() => json(200, { ok: true }));
  const client = createAuthenticatedClient({ baseUrl: `${base}/`, getToken: () => token, fetchImpl });
  await client.request("/profile");
  token = tokenB;
  await client.request("/profile", { method: "PUT", body: { a: 1 } });
  assert.deepEqual(calls.map(call => call.init.headers.Authorization), [`Bearer ${tokenA}`, `Bearer ${tokenB}`]);
  for (const { url, init } of calls) {
    assert.equal(url, `${base}/profile`);
    assert.equal(init.redirect, "error");
    assert.equal(url.includes("aaaa") || url.includes("bbbb"), false);
  }
  assert.equal(calls[1].init.body, JSON.stringify({ a: 1 }));
  assert.equal(calls[1].init.headers["Content-Type"], "application/json");
});

test("rejects paths that could redirect the credential and invalid origins", async () => {
  const { calls, fetchImpl } = recorder(() => json(200, {}));
  const client = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, fetchImpl });
  for (const path of ["https://evil.invalid/x", "//evil.invalid/x", "profile", "/profile?x=1", "/profile#x", "/a b", "/../x\\y"]) {
    await failure(client.request(path), "REJECTED");
  }
  assert.equal(calls.length, 0);
  for (const baseUrl of ["", "ftp://x", "https://user:pw@host", "https://host/path", "https://host?x=1"]) {
    assert.throws(() => createAuthenticatedClient({ baseUrl, getToken: () => tokenA }), TypeError);
  }
});

test("preserves 401, 403 and 409, clears the session on 401, and never turns failure into success", async () => {
  let cleared = 0;
  const statuses = { 401: "SESSION_EXPIRED", 403: "ACCESS_DENIED", 409: "CONFLICT", 400: "REJECTED", 404: "REJECTED", 500: "UNAVAILABLE", 503: "UNAVAILABLE" };
  for (const [status, code] of Object.entries(statuses)) {
    const { fetchImpl } = recorder(() => json(Number(status), { error: { code: "STALE_REVISION", message: tokenA } }));
    const client = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, fetchImpl, onUnauthorized: () => { cleared += 1; } });
    await assert.rejects(client.request("/profile"), error => {
      assert.ok(error instanceof ClientRequestError);
      assert.equal(error.code, code);
      assert.equal(error.status, Number(status));
      assert.equal(`${error.message}${error.stack}${JSON.stringify(error)}`.includes(tokenA), false);
      return true;
    });
  }
  assert.equal(cleared, 1);
  const conflict = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA,
    fetchImpl: recorder(() => json(409, { error: { code: "STALE_REVISION" } })).fetchImpl });
  await assert.rejects(conflict.request("/profile"), error => error.serverCode === "STALE_REVISION");
  const odd = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA,
    fetchImpl: recorder(() => json(409, { error: { code: "<script>" } })).fetchImpl });
  await assert.rejects(odd.request("/profile"), error => error.serverCode === null);
});

test("network failure, invalid JSON and timeout are unavailable, with no leaked detail", async () => {
  const boom = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA,
    fetchImpl: async () => { throw new Error(`failed ${tokenA} ${base}`); } });
  await assert.rejects(boom.request("/profile"), error => error.code === "UNAVAILABLE" && !`${error.message}${error.stack}`.includes(tokenA));
  const bad = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, fetchImpl: async () => new Response("<html>", { status: 200 }) });
  await failure(bad.request("/profile"), "UNAVAILABLE");
  const slow = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, timeoutMs: 20,
    fetchImpl: (url, init) => new Promise((resolve, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted")))) });
  await failure(slow.request("/profile"), "UNAVAILABLE");
});

test("profile API sends only the server allowlist and surfaces conflicts", async () => {
  const local = { clientId: "athlete-a", createdAt: "x", updatedAt: "y", completedAt: "z", age: 30, femaleHealth: { cyclePattern: "regular" },
    wearablePreferences: { connectWearables: true }, dateOfBirthIso: "1994-03-12", heightCm: 171, goals: ["endurance"], mainIssues: ["sleep"],
    notes: undefined, weightKg: null };
  assert.deepEqual(toServerProfile(local), { dateOfBirthIso: "1994-03-12", heightCm: 171, goals: ["endurance"], mainIssues: ["sleep"] });
  assert.deepEqual(toServerProfile({}), { goals: [], mainIssues: [] });

  const { calls, fetchImpl } = recorder((url, init, count) =>
    count === 1 ? json(200, { version: 0, profile: null, updatedAt: null })
      : count === 2 ? json(200, { version: 1, profile: toServerProfile(local), updatedAt: "2026-10-30T12:00:00.000Z" })
        : count === 3 ? json(409, { error: { code: "STALE_REVISION" } }) : json(200, { version: "1", profile: null }));
  const api = createProfileApi(createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, fetchImpl }));
  assert.deepEqual(await api.read(), { version: 0, profile: null, updatedAt: null });
  assert.equal((await api.save(0, local)).version, 1);
  assert.deepEqual(JSON.parse(calls[1].init.body), { expectedVersion: 0, profile: toServerProfile(local) });
  await assert.rejects(api.save(0, local), error => error.code === "CONFLICT" && error.serverCode === "STALE_REVISION");
  await failure(api.read(), "UNAVAILABLE");
});

test("sign-in uses the provider, activates the server session and maps failures without leaking", async () => {
  const provider = "https://project.synthetic.invalid";
  const make = handler => {
    const r = recorder(handler);
    return { ...r, api: createSessionApi({ apiBaseUrl: base, supabaseUrl: provider, supabaseAnonKey: "anon-public", fetchImpl: r.fetchImpl }) };
  };
  const ok = make(url => url.startsWith(provider) ? json(200, { access_token: tokenA, refresh_token: "r" })
    : json(200, { user: { id: "athlete-a", role: "client", displayName: "A", capabilities: ["profile.read"] }, expiresAt: "2026-10-30T13:00:00.000Z" }));
  const result = await ok.api.signIn("a@synthetic.invalid", "synthetic-password");
  assert.equal(result.ok, true);
  assert.equal(result.accessToken, tokenA);
  assert.equal(ok.calls[0].url, `${provider}/auth/v1/token?grant_type=password`);
  assert.equal(ok.calls[0].init.headers.apikey, "anon-public");
  assert.equal(ok.calls[1].url, `${base}/auth/session`);
  assert.equal(ok.calls[1].init.headers.Authorization, `Bearer ${tokenA}`);
  assert.equal(JSON.stringify(result).includes("synthetic-password"), false);

  assert.deepEqual(await make(() => json(400, { error: "invalid_grant" })).api.signIn("a@synthetic.invalid", "x"), { ok: false, reason: "invalid_credentials" });
  assert.deepEqual(await make(() => json(500, {})).api.signIn("a@synthetic.invalid", "x"), { ok: false, reason: "unavailable" });
  assert.deepEqual(await make(() => json(200, { access_token: "nope" })).api.signIn("a@synthetic.invalid", "x"), { ok: false, reason: "unavailable" });
  const denied = make(url => url.startsWith(provider) ? json(200, { access_token: tokenA }) : json(403, {}));
  assert.deepEqual(await denied.api.signIn("a@synthetic.invalid", "x"), { ok: false, reason: "invalid_credentials" });
  const down = make(url => { if (url.startsWith(provider)) return json(200, { access_token: tokenA }); throw new Error("offline"); });
  assert.deepEqual(await down.api.signIn("a@synthetic.invalid", "x"), { ok: false, reason: "unavailable" });

  const out = make(() => json(200, {}));
  assert.equal(await out.api.signOut(tokenA), true);
  assert.equal(out.calls[0].url, `${base}/auth/logout`);
  assert.equal(await make(() => json(401, {})).api.signOut(tokenA), false);
  assert.equal(await out.api.signOut("bad"), false);
  assert.throws(() => createSessionApi({ apiBaseUrl: base, supabaseUrl: "http://insecure.invalid", supabaseAnonKey: "k" }), TypeError);
  assert.throws(() => createSessionApi({ apiBaseUrl: base, supabaseUrl: provider, supabaseAnonKey: " " }), TypeError);
});

test("server profile store caches briefly, saves against the known version and clears on conflict or sign-out", async () => {
  const { createServerProfileStore, localFromServer } = await import("../../services/serverProfile.ts");
  let clock = 0;
  const calls = [];
  const state = { version: 0, profile: null, updatedAt: null, fail: null };
  const api = {
    async read() { calls.push("read"); return { version: state.version, profile: state.profile, updatedAt: state.updatedAt }; },
    async save(expected, local) {
      calls.push(`save:${expected}`);
      if (state.fail) throw state.fail;
      state.version = expected + 1; state.profile = { goals: local.goals, mainIssues: [] }; state.updatedAt = "2026-10-30T12:00:00.000Z";
      return { version: state.version, profile: state.profile, updatedAt: state.updatedAt };
    },
  };
  const store = createServerProfileStore(api, { now: () => clock, ttlMs: 1000 });

  await store.read("athlete-a"); await store.read("athlete-a");
  assert.deepEqual(calls, ["read"]);
  clock = 1000; await store.read("athlete-a");
  assert.deepEqual(calls, ["read", "read"]);
  await store.read("athlete-b");
  assert.equal(calls.length, 3, "another account never reuses the cache");

  await store.save("athlete-b", { goals: ["a"] });
  await store.save("athlete-b", { goals: ["b"] });
  assert.deepEqual(calls.slice(3), ["save:0", "save:1"], "second save reuses the version from the first");

  state.fail = new ClientRequestError("CONFLICT", 409, "STALE_REVISION");
  await assert.rejects(store.save("athlete-b", { goals: ["c"] }), error => error.code === "CONFLICT");
  state.fail = null;
  await store.save("athlete-b", { goals: ["d"] });
  assert.equal(calls.at(-2), "read", "after a conflict the next save re-reads the version");
  store.clear();
  await store.read("athlete-b");
  assert.equal(calls.at(-1), "read");

  const saved = { version: 2, updatedAt: "2026-10-30T12:00:00.000Z", profile: { goals: ["x"], mainIssues: [], heightCm: 170 } };
  const local = { femaleHealth: { cyclePattern: "regular" }, wearablePreferences: { connectWearables: false }, heightCm: 999, notes: "stale", completedAt: "old", createdAt: "c" };
  assert.deepEqual(localFromServer(saved, local), { femaleHealth: { cyclePattern: "regular" }, wearablePreferences: { connectWearables: false },
    goals: ["x"], mainIssues: [], heightCm: 170, createdAt: "c", updatedAt: saved.updatedAt, completedAt: saved.updatedAt });
  assert.equal(localFromServer({ version: 0, profile: null, updatedAt: null }, null), null);
  assert.equal(localFromServer({ version: 0, profile: null, updatedAt: null }, { goals: [], completedAt: "unpushed" }).completedAt, undefined);
});

test("an ambiguous save is retried with the same key and version, and every other path starts fresh", async () => {
  const { createServerProfileStore, newIdempotencyKey } = await import("../../services/serverProfile.ts");
  const keys = [];
  let counter = 0;
  const calls = [];
  const behaviour = { fail: null };
  const api = {
    async read() { calls.push("read"); return { version: 0, profile: null, updatedAt: null }; },
    async save(expected, local, key) {
      calls.push(`save:${expected}:${key}`);
      if (behaviour.fail) throw behaviour.fail;
      return { version: expected + 1, profile: { goals: local.goals, mainIssues: [] }, updatedAt: "2026-10-30T12:00:00.000Z" };
    },
  };
  const store = createServerProfileStore(api, { newKey: () => { counter += 1; keys.push(`k${counter}`); return `k${counter}`; } });

  behaviour.fail = new ClientRequestError("UNAVAILABLE");
  await assert.rejects(store.save("athlete-a", { goals: ["a"], mainIssues: [] }), error => error.code === "UNAVAILABLE");
  behaviour.fail = null;
  await store.save("athlete-a", { goals: ["a"], mainIssues: [], notes: undefined, femaleHealth: { cyclePattern: "regular" } });
  assert.deepEqual(calls, ["read", "save:0:k1", "save:0:k1"], "same content: no re-read, same key, same version");

  behaviour.fail = new ClientRequestError("UNAVAILABLE");
  await assert.rejects(store.save("athlete-a", { goals: ["b"], mainIssues: [] }));
  await assert.rejects(store.save("athlete-a", { goals: ["changed"], mainIssues: [] }));
  assert.equal(keys.length, 3, "changed content gets a new key");
  assert.deepEqual(calls.slice(-2), ["read", "save:0:k3"], "a new save re-reads the version and uses a new key");

  behaviour.fail = new ClientRequestError("CONFLICT", 409, "STALE_REVISION");
  await assert.rejects(store.save("athlete-a", { goals: ["changed"], mainIssues: [] }), error => error.code === "CONFLICT");
  behaviour.fail = null;
  const before = keys.length;
  await store.save("athlete-a", { goals: ["changed"], mainIssues: [] });
  assert.equal(keys.length, before + 1, "after a definite failure the retry is a new save");

  behaviour.fail = new ClientRequestError("UNAVAILABLE");
  await assert.rejects(store.save("athlete-a", { goals: ["c"], mainIssues: [] }));
  store.clear();
  behaviour.fail = null;
  const mark = keys.length;
  await store.save("athlete-a", { goals: ["c"], mainIssues: [] });
  assert.equal(keys.length, mark + 1, "sign-out drops a pending save");

  behaviour.fail = new ClientRequestError("UNAVAILABLE");
  await assert.rejects(store.save("athlete-a", { goals: ["d"], mainIssues: [] }));
  behaviour.fail = null;
  const other = keys.length;
  await store.save("athlete-b", { goals: ["d"], mainIssues: [] });
  assert.equal(keys.length, other + 1, "another account never reuses a pending save");

  const seen = new Set();
  for (let i = 0; i < 200; i += 1) {
    const key = newIdempotencyKey();
    assert.match(key, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    seen.add(key);
  }
  assert.equal(seen.size, 200);
});

const tokenC = "cccc.cccc.cccc";

test("a 401 renews the token once and retries; a failed or unavailable renewal never retries or leaks", async () => {
  let current = tokenA;
  let cleared = 0; let renewals = 0;
  const seen = [];
  const make = (handler, refresh) => createAuthenticatedClient({ baseUrl: base, getToken: () => current,
    onUnauthorized: () => { cleared += 1; }, refresh,
    fetchImpl: async (url, init) => { seen.push(init.headers.Authorization); return handler(init.headers.Authorization, init); } });

  const ok = make(auth => auth === `Bearer ${tokenC}` ? json(200, { ok: true }) : json(401, {}),
    async () => { renewals += 1; current = tokenC; return tokenC; });
  assert.deepEqual(await ok.request("/profile", { method: "PUT", body: { a: 1 } }), { ok: true });
  assert.deepEqual(seen, [`Bearer ${tokenA}`, `Bearer ${tokenC}`]);
  assert.equal(renewals, 1); assert.equal(cleared, 0);

  seen.length = 0; current = tokenA;
  const stillRejected = make(() => json(401, {}), async () => { renewals += 1; return tokenC; });
  await failure(stillRejected.request("/profile"), "SESSION_EXPIRED");
  assert.equal(seen.length, 2, "exactly one retry");
  assert.equal(cleared, 1);

  seen.length = 0;
  const cannotRenew = make(() => json(401, {}), async () => null);
  await failure(cannotRenew.request("/profile"), "SESSION_EXPIRED");
  assert.equal(seen.length, 1); assert.equal(cleared, 2);

  seen.length = 0;
  const unavailable = make(() => json(401, {}), async () => { throw new Error(`down ${tokenA}`); });
  await assert.rejects(unavailable.request("/profile"), error => error.code === "UNAVAILABLE" && !`${error.message}${error.stack}`.includes(tokenA));
  assert.equal(seen.length, 1); assert.equal(cleared, 2, "an unavailable renewal does not sign the user out");

  const sameToken = make(() => json(401, {}), async () => tokenA);
  seen.length = 0;
  await failure(sameToken.request("/profile"), "SESSION_EXPIRED");
  assert.equal(seen.length, 1, "an unchanged token is not retried");
  const malformed = make(() => json(401, {}), async () => "not-a-token");
  await failure(malformed.request("/profile"), "SESSION_EXPIRED");

  for (const status of [403, 409, 500]) {
    let called = 0;
    const other = make(() => json(status, {}), async () => { called += 1; return tokenC; });
    await assert.rejects(other.request("/profile"));
    assert.equal(called, 0, `no renewal on ${status}`);
  }
});

test("concurrent callers share one renewal and a failed renewal can be retried later", async () => {
  const { setSessionRefresher, refreshSessionToken } = await import("../../services/sessionToken.ts");
  assert.equal(await refreshSessionToken(), null, "no refresher means no renewal");
  let runs = 0; let release;
  setSessionRefresher(() => { runs += 1; return new Promise(resolve => { release = () => resolve(tokenC); }); });
  const results = Promise.all([refreshSessionToken(), refreshSessionToken(), refreshSessionToken()]);
  release();
  assert.deepEqual(await results, [tokenC, tokenC, tokenC]);
  assert.equal(runs, 1);
  const again = refreshSessionToken();
  release();
  assert.equal(await again, tokenC);
  assert.equal(runs, 2, "a finished renewal does not block the next one");
  setSessionRefresher(async () => { throw new Error("unavailable"); });
  await assert.rejects(refreshSessionToken());
  setSessionRefresher(async () => tokenC);
  assert.equal(await refreshSessionToken(), tokenC);
  setSessionRefresher(null);
});

test("provider token renewal distinguishes a rejected refresh token from an unavailable provider", async () => {
  const provider = "https://project.synthetic.invalid";
  const make = handler => {
    const r = recorder(handler);
    return { ...r, api: createSessionApi({ apiBaseUrl: base, supabaseUrl: provider, supabaseAnonKey: "anon-public", fetchImpl: r.fetchImpl }) };
  };
  const good = make(() => json(200, { access_token: tokenC, refresh_token: "rotated-refresh-token_2" }));
  assert.deepEqual(await good.api.refresh("old-refresh-token_1"), { accessToken: tokenC, refreshToken: "rotated-refresh-token_2" });
  assert.equal(good.calls[0].url, `${provider}/auth/v1/token?grant_type=refresh_token`);
  assert.equal(good.calls[0].init.headers.apikey, "anon-public");
  assert.deepEqual(JSON.parse(good.calls[0].init.body), { refresh_token: "old-refresh-token_1" });
  assert.equal(good.calls[0].init.redirect, "error");

  for (const status of [400, 401, 403, 422]) assert.equal(await make(() => json(status, {})).api.refresh("old-refresh-token_1"), "invalid");
  for (const status of [429, 500, 503]) assert.equal(await make(() => json(status, {})).api.refresh("old-refresh-token_1"), "unavailable");
  assert.equal(await make(() => { throw new Error("offline"); }).api.refresh("old-refresh-token_1"), "unavailable");
  assert.equal(await make(() => json(200, { access_token: "bad", refresh_token: "r-1" })).api.refresh("old-refresh-token_1"), "unavailable");
  assert.equal(await make(() => json(200, { access_token: tokenC })).api.refresh("old-refresh-token_1"), "unavailable", "a missing rotated token is not usable");
  const rejectedLocally = make(() => json(200, {}));
  for (const bad of ["", "has space", "x".repeat(513), "a/b"]) assert.equal(await rejectedLocally.api.refresh(bad), "invalid");
  assert.equal(rejectedLocally.calls.length, 0, "malformed refresh tokens never leave the device");

  const signedIn = make(url => url.startsWith(provider) ? json(200, { access_token: tokenA, refresh_token: "first-refresh-token" })
    : json(200, { user: { id: "athlete-a", role: "client", displayName: "A", capabilities: [] }, expiresAt: "2026-10-30T13:00:00.000Z" }));
  const outcome = await signedIn.api.signIn("a@synthetic.invalid", "synthetic-password");
  assert.equal(outcome.ok, true); assert.equal(outcome.refreshToken, "first-refresh-token");
  const noRefresh = make(url => url.startsWith(provider) ? json(200, { access_token: tokenA })
    : json(200, { user: { id: "athlete-a", role: "client", displayName: "A", capabilities: [] }, expiresAt: "2026-10-30T13:00:00.000Z" }));
  assert.equal((await noRefresh.api.signIn("a@synthetic.invalid", "x")).refreshToken, null);
});

test("cache cleaner runs every clearer, reports only names and never throws", async () => {
  const { createCacheCleaner } = await import("../../lib/cacheCleaner.ts");
  const ran = [];
  const clearAll = createCacheCleaner({
    a: async id => { ran.push(`a:${id}`); },
    b: async () => { ran.push("b"); throw new Error("secret detail athlete-a"); },
    c: id => { ran.push(`c:${id}`); return Promise.resolve(); },
  });
  const result = await clearAll("athlete-a");
  assert.deepEqual(result, { failed: ["b"] });
  assert.deepEqual(ran.sort(), ["a:athlete-a", "b", "c:athlete-a"]);
  assert.equal(JSON.stringify(result).includes("secret"), false);
  assert.deepEqual(await createCacheCleaner({})("athlete-a"), { failed: [] });
});

test("a request never outlives its session: no renewal, retry or sign-out under another epoch", async () => {
  let epoch = 1; let cleared = 0; let renewals = 0; const seen = [];
  const make = (handler, refresh) => createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, getEpoch: () => epoch,
    onUnauthorized: () => { cleared += 1; }, refresh: refresh ?? (async () => { renewals += 1; return tokenC; }),
    fetchImpl: async (url, init) => { seen.push(init.headers.Authorization); return handler(init.headers.Authorization); } });

  // Unchanged epoch behaves as before: renew once, retry once.
  const same = make(auth => auth === `Bearer ${tokenC}` ? json(200, { ok: true }) : json(401, {}));
  assert.deepEqual(await same.request("/profile"), { ok: true });
  assert.equal(renewals, 1);

  // The session changes while the first request is in flight (another account signs in): the 401 stands.
  seen.length = 0; renewals = 0;
  const switched = make(() => { epoch += 1; return json(401, {}); });
  await failure(switched.request("/profile"), "SESSION_EXPIRED");
  assert.equal(renewals, 0, "no renewal under a different session");
  assert.equal(cleared, 0, "the new session is not signed out");
  assert.equal(seen.length, 1, "no retry");

  // The session changes while renewal is running: the old request is not retried with the new token.
  seen.length = 0;
  const duringRenewal = make(() => json(401, {}), async () => { epoch += 1; return tokenC; });
  await failure(duringRenewal.request("/profile", { method: "PUT", body: { a: 1 } }), "SESSION_EXPIRED");
  assert.equal(seen.length, 1);
  assert.equal(cleared, 0);

  // A real expiry in an unchanged session still clears it once.
  const expired = make(() => json(401, {}), async () => null);
  await failure(expired.request("/profile"), "SESSION_EXPIRED");
  assert.equal(cleared, 1);
});

test("renewal stores the rotated tokens first and refuses to apply a late result to a different session", async () => {
  const { createSessionRenewal } = await import("../../services/sessionRenewal.ts");
  const make = (overrides = {}) => {
    const state = { epoch: 1, accepted: [], refresh: "r1" };
    const deps = { refresh: async () => ({ accessToken: tokenC, refreshToken: "r2" }), getRefreshToken: () => state.refresh,
      getEpoch: () => state.epoch, accept: async (access, refresh) => { state.accepted.push([access, refresh]); }, ...overrides };
    return { state, renew: createSessionRenewal(deps) };
  };
  const ok = make();
  assert.equal(await ok.renew(), tokenC);
  assert.deepEqual(ok.state.accepted, [[tokenC, "r2"]]);

  const none = make({ getRefreshToken: () => null });
  assert.equal(await none.renew(), null);
  assert.equal(await make({ refresh: async () => "invalid" }).renew(), null);
  await assert.rejects(make({ refresh: async () => "unavailable" }).renew());

  const signedOut = make();
  signedOut.renew = createSessionRenewal({ refresh: async () => { signedOut.state.epoch += 1; return { accessToken: tokenC, refreshToken: "r2" }; },
    getRefreshToken: () => "r1", getEpoch: () => signedOut.state.epoch, accept: async () => { signedOut.state.accepted.push("x"); } });
  await assert.rejects(signedOut.renew(), /changed/);
  assert.deepEqual(signedOut.state.accepted, [], "a late result is never stored after sign-out");

  const midStore = make();
  midStore.renew = createSessionRenewal({ refresh: async () => ({ accessToken: tokenC, refreshToken: "r2" }), getRefreshToken: () => "r1",
    getEpoch: () => midStore.state.epoch, accept: async () => { midStore.state.epoch += 1; } });
  await assert.rejects(midStore.renew(), /changed/);

  const { advanceSessionEpoch, getSessionEpoch } = await import("../../services/sessionToken.ts");
  const before = getSessionEpoch();
  assert.equal(advanceSessionEpoch(), before + 1);
  assert.equal(getSessionEpoch(), before + 1);
});

test("profile limits mirror the server and never echo what was entered", async () => {
  const { profileLimitProblems } = await import("../../lib/profileLimits.ts");
  const now = () => Date.parse("2026-10-30T00:00:00Z");
  const ok = { dateOfBirthIso: "1994-03-12", heightCm: 171.5, weightKg: 62, goals: ["endurance"], mainIssues: [], notes: "fine" };
  assert.deepEqual(profileLimitProblems(ok, now), []);
  assert.deepEqual(profileLimitProblems({ goals: [], mainIssues: [] }, now), []);
  const cases = [
    [{ heightCm: 49.9 }, "Height"], [{ heightCm: 261 }, "Height"], [{ heightCm: "170" }, "Height"], [{ weightKg: 19 }, "Weight"], [{ weightKg: 401 }, "Weight"],
    [{ trainingDaysPerWeek: 8 }, "Training"], [{ trainingDaysPerWeek: 2.5 }, "Training"], [{ sessionMinutes: 601 }, "Session"],
    [{ dateOfBirthIso: "1994-02-30" }, "Date of birth"], [{ dateOfBirthIso: "2026-10-31" }, "Date of birth"], [{ dateOfBirthIso: "1899-12-31" }, "Date of birth"],
    [{ goals: Array(21).fill("a") }, "goals"], [{ goals: [""] }, "goals"], [{ mainIssues: ["x".repeat(101)] }, "issues"],
    [{ notes: "x".repeat(2001) }, "Notes can"], [{ goalNotesOther: "x".repeat(1001) }, "goals and issues"], [{ issuesFreeText: "x".repeat(1001) }, "goals and issues"],
    [{ dietStyleOther: "x".repeat(201), dietStyle: "other" }, "Diet"], [{ dietStyleOther: "ok", dietStyle: "vegan" }, "Other"],
  ];
  for (const [patch, expected] of cases) {
    const problems = profileLimitProblems({ ...ok, ...patch }, now);
    assert.ok(problems.some(message => message.includes(expected)), `${JSON.stringify(patch).slice(0, 40)} -> ${problems.join("|")}`);
    assert.equal(problems.join(" ").includes("x".repeat(20)), false);
  }
  assert.ok(profileLimitProblems({ ...ok, heightCm: 999, weightKg: 1, notes: "x".repeat(3000) }, now).length >= 3, "all problems are reported together");
});

test("a stalled response body times out instead of hanging the caller", async () => {
  const stalled = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, timeoutMs: 25,
    fetchImpl: async (url, init) => ({ status: 200, ok: true, text: () => new Promise((resolve, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted")))) }) });
  const started = Date.now();
  await failure(stalled.request("/profile"), "UNAVAILABLE");
  assert.ok(Date.now() - started < 2000);
});

test("only the session that sent a request can end itself on a 401 from the legacy HTTP path", async () => {
  const { endsSessionOn401, advanceSessionEpoch, getSessionEpoch } = await import("../../services/sessionToken.ts");
  const epoch = getSessionEpoch();
  assert.equal(endsSessionOn401(true, 401, epoch), true);
  assert.equal(endsSessionOn401(false, 401, epoch), false, "a wrong sign-in password sends no credential");
  for (const status of [200, 403, 404, 409, 500]) assert.equal(endsSessionOn401(true, status, epoch), false);
  advanceSessionEpoch();
  assert.equal(endsSessionOn401(true, 401, epoch), false, "a late 401 from an earlier session cannot end the new one");
});

test("a renewal started for one session is never joined by another", async () => {
  const { setSessionRefresher, refreshSessionToken, advanceSessionEpoch } = await import("../../services/sessionToken.ts");
  let runs = 0; const releases = [];
  setSessionRefresher(() => { runs += 1; const n = runs; return new Promise(resolve => releases.push(() => resolve(`${n}`))); });
  const forA = refreshSessionToken();
  const joined = refreshSessionToken();
  advanceSessionEpoch();
  const forB = refreshSessionToken();
  assert.equal(runs, 2, "the new session starts its own renewal");
  releases[1](); releases[0]();
  assert.equal(await forB, "2");
  assert.equal(await forA, "1");
  assert.equal(await joined, "1", "callers of the same session still share one renewal");
  setSessionRefresher(null);
});

test("a save or read that finishes after the session ended leaves nothing cached", async () => {
  const { createServerProfileStore } = await import("../../services/serverProfile.ts");
  let epoch = 1; let release;
  const api = {
    async read() { return { version: 1, profile: { goals: ["a"], mainIssues: [] }, updatedAt: "2026-10-30T12:00:00.000Z" }; },
    save: (expected, local) => new Promise(resolve => { release = () => resolve({ version: expected + 1, profile: { goals: local.goals, mainIssues: [] }, updatedAt: "2026-10-30T12:00:00.000Z" }); }),
  };
  const calls = []; const wrapped = { read: async () => { calls.push("read"); return api.read(); }, save: api.save };
  const store = createServerProfileStore(wrapped, { getEpoch: () => epoch, newKey: () => "k1" });
  const saving = store.save("athlete-a", { goals: ["b"], mainIssues: [] });
  await new Promise(resolve => setTimeout(resolve, 5));
  epoch += 1; store.clear();
  release();
  assert.equal((await saving).version, 2);
  calls.length = 0;
  await store.read("athlete-a");
  assert.deepEqual(calls, ["read"], "the cache was not refilled after the session changed");
});

test("a fetch or body read that ignores the abort signal still ends at the deadline", async () => {
  const noHeaders = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, timeoutMs: 25, fetchImpl: () => new Promise(() => {}) });
  const started = Date.now();
  await failure(noHeaders.request("/profile"), "UNAVAILABLE");
  const noBody = createAuthenticatedClient({ baseUrl: base, getToken: () => tokenA, timeoutMs: 25,
    fetchImpl: async () => ({ status: 200, ok: true, text: () => new Promise(() => {}) }) });
  await failure(noBody.request("/profile"), "UNAVAILABLE");
  assert.ok(Date.now() - started < 2000);
});
