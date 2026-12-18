// Second-pass probes for the client fixes F-01, F-06, F-07, F-09 (and the F-04 phone limit). No database or network.
// Run from imulab-backend with the client resolver hook, like client-session-races.test.mjs.
import assert from "node:assert/strict";
import test from "node:test";

const client = "../../../imulab-client";
const { createAuthenticatedClient } = await import(`${client}/lib/authenticatedClient.ts`);
const { createServerProfileStore } = await import(`${client}/services/serverProfile.ts`);
const { createSessionRenewal } = await import(`${client}/services/sessionRenewal.ts`);
const { profileLimitProblems } = await import(`${client}/lib/profileLimits.ts`);
const holder = await import(`${client}/services/sessionToken.ts`);

const jwt = name => `${name}.p.s`;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const tick = (ms = 5) => new Promise(r => setTimeout(r, ms));
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const reset = () => { holder.setSessionRefresher(null); holder.setUnauthorizedHandler(null); holder.setSessionToken(null); };

test("F-01: endsSessionOn401 only fires for the session that sent the request, for every interleaving of epoch moves", () => {
  reset();
  const sent = holder.getSessionEpoch();
  assert.equal(holder.endsSessionOn401(true, 401, sent), true);
  assert.equal(holder.endsSessionOn401(false, 401, sent), false, "no credential sent");
  assert.equal(holder.endsSessionOn401(true, 403, sent), false);
  assert.equal(holder.endsSessionOn401(true, 200, sent), false);
  for (const moves of [1, 2, 3]) {
    const start = holder.getSessionEpoch();
    for (let i = 0; i < moves; i += 1) holder.advanceSessionEpoch(); // sign-out, sign-in, lock ... any sequence
    assert.equal(holder.endsSessionOn401(true, 401, start), false, `${moves} epoch move(s)`);
  }
});

test("F-06: concurrent requests of the same session share one renewal; a new session never joins an old one, and an old renewal cannot install a token", async () => {
  reset();
  const gates = []; const accepted = [];
  let session = "A";
  const renew = createSessionRenewal({
    refresh: async refreshToken => { const g = deferred(); gates.push({ refreshToken, g }); return g.promise; },
    getRefreshToken: () => `refresh-${session}`, getEpoch: holder.getSessionEpoch,
    accept: async access => { accepted.push(access); holder.setSessionToken(access); },
  });
  holder.setSessionRefresher(renew);
  holder.advanceSessionEpoch(); holder.setSessionToken(jwt("A0"));
  const a1 = holder.refreshSessionToken().catch(e => e); const a2 = holder.refreshSessionToken().catch(e => e);
  await tick();
  assert.equal(gates.length, 1, "same session: one provider call");
  // Sign out A, sign in B, B needs a renewal while A's is still pending.
  holder.advanceSessionEpoch(); holder.setSessionToken(null); session = "B";
  holder.advanceSessionEpoch(); holder.setSessionToken(jwt("B0"));
  const b1 = holder.refreshSessionToken().catch(e => e); const b2 = holder.refreshSessionToken().catch(e => e);
  await tick();
  assert.equal(gates.length, 2, "B started its own renewal and B's two callers shared it");
  assert.deepEqual(gates.map(x => x.refreshToken), ["refresh-A", "refresh-B"]);
  // A's provider answers late: must not install anything or alter B.
  gates[0].g.resolve({ accessToken: jwt("A-late"), refreshToken: "ra2" });
  const [ra1, ra2] = await Promise.all([a1, a2]);
  assert.ok(ra1 instanceof Error && ra2 instanceof Error);
  assert.deepEqual(accepted, []);
  assert.equal(holder.getSessionToken(), jwt("B0"));
  gates[1].g.resolve({ accessToken: jwt("B1"), refreshToken: "rb2" });
  assert.deepEqual(await Promise.all([b1, b2]), [jwt("B1"), jwt("B1")]);
  assert.deepEqual(accepted, [jwt("B1")]);
  // Ordering A -> B -> A again: A's first (stale) renewal still cannot act in the third session.
  reset();
});

test("F-06: A, then B, then A signs in again while A's first renewal is in flight: the old result is discarded", async () => {
  reset();
  const gate = deferred(); const accepted = [];
  holder.setSessionRefresher(createSessionRenewal({ refresh: () => gate.promise, getRefreshToken: () => "refresh-A", getEpoch: holder.getSessionEpoch,
    accept: async access => { accepted.push(access); } }));
  holder.advanceSessionEpoch(); holder.setSessionToken(jwt("A0"));
  const first = holder.refreshSessionToken().catch(e => e);
  await tick();
  holder.advanceSessionEpoch(); holder.advanceSessionEpoch(); holder.advanceSessionEpoch(); holder.setSessionToken(jwt("A1")); // same account, new session
  gate.resolve({ accessToken: jwt("A-old"), refreshToken: "x" });
  assert.ok((await first) instanceof Error);
  assert.deepEqual(accepted, []);
  assert.equal(holder.getSessionToken(), jwt("A1"));
  reset();
});

test("F-07: a read or save that finishes after sign-out, or after sign-out and sign-in as the same user, is not cached or remembered for retry", async () => {
  let epoch = 1; const reads = []; const gates = [];
  const api = { read: async () => { reads.push(1); return { version: 0, profile: null, updatedAt: null }; },
    save: async () => { const g = deferred(); gates.push(g); return g.promise; } };
  const store = createServerProfileStore(api, { now: () => 1000, getEpoch: () => epoch });
  const saved = { version: 1, profile: { goals: [], mainIssues: [] }, updatedAt: "2026-10-31T00:00:00.000Z" };
  // Epoch moves without clear() (lock/unlock path): result must not be cached.
  const p1 = store.save("u", { goals: [], mainIssues: [] });
  await tick(); epoch += 2; gates[0].resolve(saved); await p1;
  const before = reads.length; await store.read("u");
  assert.equal(reads.length, before + 1, "epoch change prevented caching");
  // Failure after the session changed must not leave a retry key for the new session.
  const p2 = store.save("u", { goals: ["z"], mainIssues: [] });
  await tick(); epoch += 1; store.clear(); gates[1].reject(Object.assign(new Error("net"), { code: "UNAVAILABLE" }));
  await assert.rejects(p2);
  const keysSeen = []; api.save = async (v, l, key) => { keysSeen.push(key); return saved; };
  await store.save("u", { goals: ["z"], mainIssues: [] });
  await store.save("u", { goals: ["z"], mainIssues: [] });
  assert.equal(new Set(keysSeen).size, 2, "no key carried over from the finished session; two logical saves use two keys");
  // A read racing clear().
  const slow = deferred(); api.read = async () => slow.promise;
  store.clear(); const r = store.read("w"); await tick(); store.clear(); slow.resolve({ version: 3, profile: null, updatedAt: null }); await r;
  let hit = 0; api.read = async () => { hit += 1; return { version: 4, profile: null, updatedAt: null }; };
  assert.equal((await store.read("w")).version, 4); assert.equal(hit, 1);
});

test("F-09: a stalled response body ends as UNAVAILABLE at the timeout when fetch honours abort; a fetch that ignores abort still hangs (documented)", async suite => {
  reset();
  holder.advanceSessionEpoch(); holder.setSessionToken(jwt("A0"));
  const stalled = signal => new Response(new ReadableStream({ start(controller) { signal.addEventListener("abort", () => controller.error(new Error("aborted"))); } }),
    { status: 200, headers: { "content-type": "application/json" } });
  const aware = createAuthenticatedClient({ baseUrl: "https://api.example.invalid", getToken: holder.getSessionToken, timeoutMs: 80,
    fetchImpl: async (url, init) => stalled(init.signal) });
  const started = Date.now();
  await assert.rejects(aware.request("/profile"), error => error.code === "UNAVAILABLE");
  assert.ok(Date.now() - started < 1500);
  // Normal and error bodies still parse.
  const ok = createAuthenticatedClient({ baseUrl: "https://api.example.invalid", getToken: holder.getSessionToken, fetchImpl: async () => json(200, { version: 0, profile: null, updatedAt: null }) });
  assert.deepEqual(await ok.request("/profile"), { version: 0, profile: null, updatedAt: null });
  const conflict = createAuthenticatedClient({ baseUrl: "https://api.example.invalid", getToken: holder.getSessionToken, fetchImpl: async () => json(409, { error: { code: "STALE_REVISION" } }) });
  await assert.rejects(conflict.request("/profile"), error => error.code === "CONFLICT" && error.serverCode === "STALE_REVISION");
  const garbage = createAuthenticatedClient({ baseUrl: "https://api.example.invalid", getToken: holder.getSessionToken, fetchImpl: async () => new Response("<html>", { status: 200 }) });
  await assert.rejects(garbage.request("/profile"), error => error.code === "UNAVAILABLE");
  await suite.test("fetch that ignores abort while the body stalls hangs the caller (the fix depends on the platform fetch honouring abort)",
    async () => {
      const ignoring = createAuthenticatedClient({ baseUrl: "https://api.example.invalid", getToken: holder.getSessionToken, timeoutMs: 80,
        fetchImpl: async () => ({ status: 200, ok: true, text: () => new Promise(() => {}) }) });
      const outcome = await Promise.race([ignoring.request("/profile").then(() => "ok", e => e.code), new Promise(r => setTimeout(() => r("HUNG"), 600))]);
      assert.equal(outcome, "UNAVAILABLE");
    });
  reset();
});

test("F-04 phone limit: NUL and lone surrogates are flagged; emoji pairs are not", () => {
  const p = (patch = {}) => ({ goals: [], mainIssues: [], ...patch });
  for (const bad of ["a\u0000", "\ud800", "x\udc00", "\ud83d"]) {
    for (const patch of [{ notes: bad }, { goals: [bad] }, { dietStyle: "other", dietStyleOther: bad }]) {
      assert.ok(profileLimitProblems(p(patch)).length > 0, JSON.stringify(patch));
    }
  }
  assert.deepEqual(profileLimitProblems(p({ notes: "\u{1F3C3} ok", goals: ["\u{1F600}"] })), []);
});
