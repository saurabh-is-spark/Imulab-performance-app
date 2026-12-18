// QA probes 8 to 11: client-side races around renewal, sign-out and account switch. No database or network.
// Needs the client resolver hook:  node --import ../imulab-client/test/transport/register.mjs --test <file>   (from imulab-backend)
// `todo` tests document a confirmed defect and do not fail the run.
import assert from "node:assert/strict";
import test from "node:test";

const client = "../../../imulab-client";
const { createAuthenticatedClient } = await import(`${client}/lib/authenticatedClient.ts`);
const { createProfileApi } = await import(`${client}/services/profileApi.ts`);
const { createServerProfileStore } = await import(`${client}/services/serverProfile.ts`);
const { createSessionRenewal } = await import(`${client}/services/sessionRenewal.ts`);
const holder = await import(`${client}/services/sessionToken.ts`);

const jwt = name => `${name}.payload.sig`;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const tick = (ms = 5) => new Promise(r => setTimeout(r, ms));
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

function reset() {
  holder.setSessionRefresher(null); holder.setUnauthorizedHandler(null); holder.setSessionToken(null);
}

test("QA client: a late 401 for athlete A never touches athlete B's session or token", async () => {
  reset();
  const seen = []; let unauthorized = 0;
  const gateA = deferred();
  const fetchImpl = async (url, init) => {
    const token = init.headers.Authorization.slice(7);
    seen.push(`${init.method} ${url} ${token}`);
    if (token === jwt("tokenA")) { await gateA.promise; return json(401, {}); }
    return json(200, { version: 0, profile: null, updatedAt: null });
  };
  let refreshes = 0;
  holder.setUnauthorizedHandler(() => { unauthorized += 1; });
  holder.setSessionRefresher(async () => { refreshes += 1; return jwt("renewedForWhoever"); });
  const api = createProfileApi(createAuthenticatedClient({ baseUrl: "https://api.example.invalid", getToken: holder.getSessionToken,
    onUnauthorized: holder.notifyUnauthorized, refresh: holder.refreshSessionToken, getEpoch: holder.getSessionEpoch, fetchImpl }));
  holder.advanceSessionEpoch(); holder.setSessionToken(jwt("tokenA"));
  const inFlightA = api.save(0, { goals: [], mainIssues: [], notes: "A-private" }, "3b241101-e2bb-4255-8caf-4136c566a962");
  await tick();
  // A signs out and B signs in while A's save is still in flight.
  holder.advanceSessionEpoch(); holder.setSessionToken(null);
  holder.advanceSessionEpoch(); holder.setSessionToken(jwt("tokenB"));
  gateA.resolve();
  await assert.rejects(inFlightA, error => error.code === "SESSION_EXPIRED");
  assert.equal(refreshes, 0, "no renewal was performed on A's behalf");
  assert.equal(unauthorized, 0, "B's session was not ended by A's 401");
  assert.equal(holder.getSessionToken(), jwt("tokenB"));
  assert.equal(seen.filter(line => line.endsWith(jwt("tokenB"))).length, 0, "A's body was never sent with B's token");
  reset();
});

test("QA client: renewal that completes after the epoch moved stores nothing and returns nothing", async () => {
  reset();
  const provider = deferred(); const stored = [];
  let refreshToken = "refresh-A";
  const renew = createSessionRenewal({
    refresh: () => provider.promise, getRefreshToken: () => refreshToken, getEpoch: holder.getSessionEpoch,
    accept: async (access, refresh) => { stored.push([access, refresh]); },
  });
  const pending = renew();
  await tick();
  holder.advanceSessionEpoch(); refreshToken = null; // sign-out
  provider.resolve({ accessToken: jwt("lateA"), refreshToken: "rotated-A" });
  await assert.rejects(pending, /session changed/i);
  assert.deepEqual(stored, []);
  reset();
});

// DEFECT F-06 (minor): the renewal in flight for athlete A is shared with athlete B, because the in-flight promise is
// only reset when the refresher is replaced (mount), not when the session changes. B's expired-token request joins
// A's doomed renewal and fails with UNAVAILABLE instead of renewing with B's own refresh token.
test("QA client: athlete B's expired token is renewed even if A's renewal was in flight at sign-in", async () => {
  reset();
  const providerA = deferred(); const tokenFor = { A: jwt("tokenA"), B: jwt("tokenB") };
  let current = "A"; let refreshOf = { A: "refresh-A", B: "refresh-B" };
  const renew = createSessionRenewal({
    refresh: async refresh => (refresh === "refresh-A" ? providerA.promise : { accessToken: jwt("tokenB2"), refreshToken: "refresh-B2" }),
    getRefreshToken: () => refreshOf[current], getEpoch: holder.getSessionEpoch,
    accept: async access => { tokenFor[current] = access; holder.setSessionToken(access); },
  });
  holder.setSessionRefresher(renew);
  const calls = [];
  const fetchImpl = async (url, init) => {
    const token = init.headers.Authorization.slice(7);
    calls.push(token);
    return token === jwt("tokenB2") ? json(200, { version: 0, profile: null, updatedAt: null }) : json(401, {});
  };
  const api = createProfileApi(createAuthenticatedClient({ baseUrl: "https://api.example.invalid", getToken: holder.getSessionToken,
    onUnauthorized: holder.notifyUnauthorized, refresh: holder.refreshSessionToken, getEpoch: holder.getSessionEpoch, fetchImpl }));
  holder.advanceSessionEpoch(); holder.setSessionToken(tokenFor.A);
  const a = api.read().catch(error => error);
  await tick();
  holder.advanceSessionEpoch(); holder.setSessionToken(null); current = "B";
  holder.advanceSessionEpoch(); holder.setSessionToken(tokenFor.B);
  const b = api.read().catch(error => error);
  await tick();
  providerA.resolve({ accessToken: jwt("lateA"), refreshToken: "rotated-A" });
  await a;
  const outcome = await b;
  assert.equal(outcome.code, undefined, `B's read failed with ${outcome.code}; calls: ${calls.join(", ")}`);
  reset();
});

// DEFECT F-07 (minor): a save that finishes after sign-out repopulates the profile cache and its retry state.
test("QA client: a save finishing after sign-out leaves no cached profile behind", async () => {
  const gate = deferred(); let reads = 0;
  const saved = { version: 1, profile: { goals: ["x"], mainIssues: [], notes: "A-private" }, updatedAt: "2026-10-31T00:00:00.000Z" };
  const api = { read: async () => { reads += 1; return { version: 0, profile: null, updatedAt: null }; }, save: async () => { await gate.promise; return saved; } };
  const store = createServerProfileStore(api, { now: () => 1000 });
  const pending = store.save("principal-a", { goals: ["x"], mainIssues: [], notes: "A-private" });
  await tick();
  store.clear(); // sign-out
  gate.resolve();
  await pending;
  const before = reads;
  const again = await store.read("principal-a");
  assert.equal(reads, before + 1, "the read after sign-out should go to the server, not to memory");
  assert.ok(again);
});

test("QA client: a timed-out save is retried with the same key and version; a different draft gets a new key", async () => {
  const keys = []; const versions = []; let fail = true;
  const api = { read: async () => ({ version: 0, profile: null, updatedAt: null }),
    save: async (version, local, key) => { keys.push(key); versions.push(version); if (fail) { fail = false; throw Object.assign(new Error("x"), { code: "UNAVAILABLE" }); }
      return { version: 1, profile: { goals: [], mainIssues: [] }, updatedAt: "2026-10-31T00:00:00.000Z" }; } };
  let n = 0;
  const store = createServerProfileStore(api, { newKey: () => `3b241101-e2bb-4255-8caf-4136c566a96${(n += 1)}` });
  await assert.rejects(store.save("a", { goals: [], mainIssues: [] }));
  await store.save("a", { goals: [], mainIssues: [] });
  assert.equal(keys[0], keys[1]); assert.equal(versions[0], versions[1]);
  // A different athlete's identical content never reuses A's pending key.
  fail = true;
  await assert.rejects(store.save("a", { goals: ["changed"], mainIssues: [] }));
  await store.save("b", { goals: ["changed"], mainIssues: [] });
  assert.notEqual(keys[2], keys[3]);
});
