import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createProfileRoutes, isProfileRequest } from "../../../src/handlers/profileHandlers.mjs";
import { createApplicationProfile } from "../../../src/auth/applicationProfile.mjs";
import { createOwnProfilePolicies } from "../../../src/auth/profilePolicy.mjs";
import { createRequestAdmission, createRequestHandler } from "../../../src/http.mjs";
import { RepositoryError } from "../../../src/persistence/errors.mjs";
import { SUBJECT_RECORD_ID } from "../../../src/persistence/records.mjs";

// Synthetic stand-in for the session authority: it applies the real own-profile policy to every
// repository event, substitutes the subject record id, and models revision, lock and revocation rules.
// It is not the database-backed runtime and proves route and policy composition only.
const policies = createOwnProfilePolicies({ collection: "patients" });
const tokenA = "aaaa.aaaa.aaaa";
const tokenB = "bbbb.bbbb.bbbb";

function fakeRuntime() {
  const store = new Map();
  const sessions = new Map([
    [tokenA, { subjectId: "athlete-a", role: "client", capabilities: ["profile.read", "profile.write"], revoked: false }],
    [tokenB, { subjectId: "athlete-b", role: "client", capabilities: ["profile.read", "profile.write"], revoked: false }],
  ]);
  return { store, sessions, withTransaction: async (request, operation, work) => {
    const actor = sessions.get(request.token);
    if (!actor || actor.revoked) throw Object.assign(new RepositoryError("INVALID_CREDENTIAL"), { status: 401 });
    const policy = policies[operation.operation];
    if (!policy) throw new RepositoryError("ACCESS_DENIED");
    const records = operation.records.map(entry => entry.id === SUBJECT_RECORD_ID ? { ...entry, id: actor.subjectId } : entry);
    const context = { operation: operation.operation, principalId: actor.subjectId, records };
    const check = (action, resource = null) => {
      const live = { ...actor, capabilities: [...actor.capabilities], assignments: [] };
      if (policy({ actor: live, event: { action, resource }, context }) !== true) throw new RepositoryError("ACCESS_DENIED");
    };
    check("begin");
    const staged = new Map();
    const key = (collection, id) => `${collection}/${id}`;
    const current = (collection, id) => staged.get(key(collection, id)) ?? store.get(key(collection, id)) ?? null;
    const transaction = {
      async read(collection, id) { check("read", { collection, id }); const row = current(collection, id); return row && structuredClone(row); },
      async insert(collection, record) {
        check("insert", { collection, id: record.id });
        if (current(collection, record.id)) throw new RepositoryError("UNIQUE_CONFLICT");
        const row = { revision: 1, data: structuredClone({ ...record, revision: 1 }) };
        staged.set(key(collection, record.id), row);
        return structuredClone(row);
      },
      async update(collection, record, expectedRevision) {
        if (!records.some(lock => lock.collection === collection && lock.id === record.id)) throw new RepositoryError("AGGREGATE_LOCK_REQUIRED");
        check("update", { collection, id: record.id });
        const row = current(collection, record.id);
        if (row?.revision !== expectedRevision) throw new RepositoryError("STALE_REVISION");
        const next = { revision: expectedRevision + 1, data: structuredClone({ ...record, revision: expectedRevision + 1 }) };
        staged.set(key(collection, record.id), next);
        return structuredClone(next);
      },
    };
    const result = await work(transaction, Object.freeze({ ...actor }));
    check("commit");
    for (const [name, row] of staged) store.set(name, row);
    return result;
  } };
}

async function open() {
  const runtime = fakeRuntime();
  const profile = createApplicationProfile({ runtime, collection: "patients", environment: "synthetic",
    now: () => new Date("2026-10-30T12:00:00Z") });
  const directory = mkdtempSync(path.join(tmpdir(), "profile-routes-"));
  const socketPath = path.join(directory, "app.sock");
  const routes = createProfileRoutes(profile, { requestMs: 2000 });
  const handler = createRequestHandler(routes, [], { admission: createRequestAdmission(), classifyRequest: () => "standard" });
  const server = http.createServer(handler);
  server.listen(socketPath);
  await once(server, "listening");
  const request = ({ token, method = "GET", path: target = "/profile", body, headers = {} } = {}) => new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
    const outgoing = http.request({ socketPath, method, path: target, agent: false, headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(payload === undefined ? {} : { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) }), ...headers } }, response => {
      const chunks = [];
      response.on("data", chunk => chunks.push(chunk));
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString();
        resolve({ status: response.statusCode, headers: response.headers, text, body: text ? JSON.parse(text) : null });
      });
    });
    // The server answers early and closes without reading rejected bodies, so a late write may hit a closed pipe.
    let answered = false;
    outgoing.on("response", () => { answered = true; });
    outgoing.on("error", error => {
      if (!["EPIPE", "ECONNRESET"].includes(error.code)) reject(error);
      else if (!answered) resolve({ status: 0, closed: true });
    });
    outgoing.end(payload);
  });
  return { runtime, request, async close() {
    const closing = new Promise(resolve => server.close(resolve));
    server.closeAllConnections();
    await closing;
    rmSync(directory, { recursive: true, force: true });
  } };
}

const profileA = () => ({ dateOfBirthIso: "1994-03-12", primarySport: "running", heightCm: 171, goals: ["endurance"], mainIssues: [] });
const save = (expectedVersion, profile = profileA()) => ({ expectedVersion, profile });

test("athlete saves a profile, reopens it, and a stale or duplicate save is rejected", async () => {
  const app = await open();
  try {
    const empty = await app.request({ token: tokenA });
    assert.equal(empty.status, 200);
    assert.equal(empty.headers["cache-control"], "no-store");
    assert.deepEqual(empty.body, { version: 0, profile: null, updatedAt: null });

    const first = await app.request({ token: tokenA, method: "PUT", body: save(0) });
    assert.equal(first.status, 200, first.text);
    assert.deepEqual(first.body, { version: 1, profile: profileA(), updatedAt: "2026-10-30T12:00:00.000Z" });
    assert.deepEqual((await app.request({ token: tokenA })).body, first.body);

    assert.equal((await app.request({ token: tokenA, method: "PUT", body: save(0) })).status, 409);
    const second = await app.request({ token: tokenA, method: "PUT", body: save(1, { ...profileA(), heightCm: 172 }) });
    assert.equal(second.body.version, 2);
    assert.equal(second.body.profile.heightCm, 172);
    const stale = await app.request({ token: tokenA, method: "PUT", body: save(1) });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, "STALE_REVISION");
    assert.equal((await app.request({ token: tokenA })).body.profile.heightCm, 172);
    assert.equal((await app.request({ token: tokenA, method: "PUT", body: save(5) })).status, 409);
  } finally { await app.close(); }
});

test("athlete B never sees or changes athlete A's profile", async () => {
  const app = await open();
  try {
    await app.request({ token: tokenA, method: "PUT", body: save(0, { ...profileA(), notes: "SYNTHETIC_PRIVATE_NOTE" }) });
    const seen = await app.request({ token: tokenB });
    assert.deepEqual(seen.body, { version: 0, profile: null, updatedAt: null });
    assert.equal(seen.text.includes("SYNTHETIC_PRIVATE_NOTE"), false);

    const own = await app.request({ token: tokenB, method: "PUT", body: save(0, { goals: ["strength"], mainIssues: [] }) });
    assert.equal(own.status, 200);
    assert.equal(own.body.profile.goals[0], "strength");
    assert.equal((await app.request({ token: tokenA })).body.profile.goals[0], "endurance");
    for (const attack of [{ clientId: "athlete-a" }, { id: "athlete-a" }, { userId: "athlete-a" }]) {
      const rejected = await app.request({ token: tokenB, method: "PUT", body: { ...save(1), ...attack } });
      assert.equal(rejected.status, 400);
      const nested = await app.request({ token: tokenB, method: "PUT", body: save(1, { ...profileA(), ...attack }) });
      assert.equal(nested.status, 400);
    }
    assert.equal(app.runtime.store.get("patients/athlete-a").data.profile.goals[0], "endurance");
  } finally { await app.close(); }
});

test("logout and revoked capabilities deny the next call immediately", async () => {
  const app = await open();
  try {
    assert.equal((await app.request({ token: tokenA, method: "PUT", body: save(0) })).status, 200);
    app.runtime.sessions.get(tokenA).capabilities = ["profile.read"];
    const readOnlySave = await app.request({ token: tokenA, method: "PUT", body: save(1) });
    assert.equal(readOnlySave.status, 403);
    assert.equal((await app.request({ token: tokenA })).status, 200);
    app.runtime.sessions.get(tokenA).capabilities = [];
    assert.equal((await app.request({ token: tokenA })).status, 403);
    app.runtime.sessions.get(tokenA).revoked = true;
    for (const method of ["GET", "PUT"]) {
      const denied = await app.request({ token: tokenA, method, body: method === "PUT" ? save(1) : undefined });
      assert.equal(denied.status, 401);
      assert.equal(denied.text.includes(tokenA), false);
    }
    assert.equal(app.runtime.store.get("patients/athlete-a").revision, 1);
  } finally { await app.close(); }
});

test("rejects missing or malformed credentials, bad methods, content types, queries and oversized bodies", async () => {
  const app = await open();
  try {
    assert.equal((await app.request()).status, 401);
    assert.equal((await app.request({ token: "not-a-jwt" })).status, 401);
    assert.equal((await app.request({ token: tokenA, path: "/profile?clientId=athlete-b" })).status, 401);
    assert.equal((await app.request({ token: tokenA, method: "POST", body: save(0) })).status, 405);
    assert.equal((await app.request({ token: tokenA, method: "DELETE" })).status, 405);
    assert.equal((await app.request({ token: tokenA, method: "PUT", body: JSON.stringify(save(0)),
      headers: { "Content-Type": "text/plain" } })).status, 400);
    assert.equal((await app.request({ token: tokenA, method: "PUT", body: "{" })).status, 400);
    assert.equal((await app.request({ token: tokenA, method: "PUT", body: {} })).status, 400);
    // An oversized body is refused and the connection closed, so the client sees 413 or the closed connection.
    const oversized = await app.request({ token: tokenA, method: "PUT", body: save(0, { goals: ["x".repeat(70000)], mainIssues: [] }) });
    assert.ok(oversized.status === 413 || oversized.closed === true, `unexpected ${oversized.status}`);
    assert.equal((await app.request({ token: tokenA, method: "GET", body: { extra: true } })).status, 400);
    assert.equal(app.runtime.store.size, 0);
  } finally { await app.close(); }
});

test("returns only version, profile and updatedAt and never a token, subject id or internal field", async () => {
  const app = await open();
  try {
    const saved = await app.request({ token: tokenA, method: "PUT", body: save(0) });
    assert.deepEqual(Object.keys(saved.body).sort(), ["profile", "updatedAt", "version"]);
    const text = (await app.request({ token: tokenA })).text;
    for (const secret of [tokenA, "athlete-a", "revision", "patients"]) assert.equal(text.includes(secret), false);
  } finally { await app.close(); }
});

test("route configuration is validated and only /profile is claimed", () => {
  assert.throws(() => createProfileRoutes({}, { requestMs: 1000 }), TypeError);
  assert.throws(() => createProfileRoutes({ read() {}, save() {} }, { requestMs: 0 }), TypeError);
  assert.equal(isProfileRequest({ url: "/profile" }), true);
  assert.equal(isProfileRequest({ url: "/profile?x=1" }), true);
  for (const url of ["/profiles", "/profile/a", "/auth/session", "/health", undefined]) assert.equal(isProfileRequest({ url }), false);
  assert.throws(() => createApplicationProfile({ runtime: {}, collection: "patients", environment: "synthetic" }), { code: "AUTHENTICATION_UNAVAILABLE" });
});
