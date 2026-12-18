import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { after, test } from "node:test";
import { toUserDto } from "../../src/auth/userDto.mjs";
import { resetStoreForTests } from "../../src/lab/db.mjs";
import { handleUpdateProfilePhoto } from "../../src/handlers/authHandlers.mjs";
import { routeRequest } from "../../src/router.mjs";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "imulab-core-auth-"));
const previousEnvironment = { ...process.env };
const originalFetch = globalThis.fetch;
process.env.IMULAB_LAB_DB_PATH = path.join(directory, "store.json");
process.env.IMULAB_RUNTIME_MODE = "demo";
process.env.NODE_ENV = "test";
globalThis.fetch = async () => { throw new Error("Network is prohibited in CORE tests."); };

after(() => {
  process.env = previousEnvironment;
  globalThis.fetch = originalFetch;
  fs.rmSync(directory, { recursive: true, force: true });
});

const fixtureUser = {
  id: "synthetic-client",
  name: "Synthetic Athlete",
  email: "athlete@example.invalid",
  password: "fixture-password",
  role: "client",
  linkedPartnerId: "synthetic-partner",
  avatarUrl: null,
  passwordHash: "fixture-hash",
  password_hash: "fixture-snake-hash",
  salt: "fixture-salt",
  refreshToken: "fixture-refresh-token",
  recovery: { code: "fixture-recovery-code" },
  dateOfBirth: "1990-01-01",
};
const expectedUser = {
  id: "synthetic-client",
  name: "Synthetic Athlete",
  email: "athlete@example.invalid",
  role: "client",
  linkedPartnerId: "synthetic-partner",
  avatarUrl: null,
};

function responseRecorder() {
  const response = {};
  const res = {
    writeHead(status) { response.status = status; },
    end(payload) { response.body = JSON.parse(payload); },
  };
  return { response, res };
}

async function probe(method, url, body, headers = {}) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  Object.assign(req, { method, url, headers });
  const { res, response } = responseRecorder();
  await routeRequest(req, res);
  return response;
}

test("DTO explicitly permits presentation fields and excludes present and future credentials", () => {
  assert.deepEqual(toUserDto(fixtureUser), expectedUser);
  assert.deepEqual(toUserDto({ ...fixtureUser, unknownCredential: "fixture-secret" }), expectedUser);
  assert.equal(Object.hasOwn(toUserDto({
    ...fixtureUser, avatarUrl: { password: "fixture-secret" },
  }), "avatarUrl"), false);
  assert.equal(toUserDto(null), null);
  assert.equal(fixtureUser.passwordHash, "fixture-hash");
});

test("demo login returns the safe DTO for each supported role", async () => {
  for (const role of ["client", "partner", "admin"]) {
    resetStoreForTests({ users: [{ ...fixtureUser, role }] });
    const response = await probe("POST", "/auth/login", {
      email: " ATHLETE@EXAMPLE.INVALID ", password: fixtureUser.password,
    });
    assert.equal(response.status, 200);
    assert.equal(typeof response.body.token, "string");
    assert.deepEqual(response.body.user, { ...expectedUser, role });
    assert.equal(JSON.stringify(response.body).includes("fixture-"), false);
  }
});

test("lookup and enumeration reject anonymous, forged and demo tokens equally", async () => {
  resetStoreForTests({ users: [fixtureUser] });
  const login = await probe("POST", "/auth/login", {
    email: fixtureUser.email, password: fixtureUser.password,
  });
  for (const headers of [
    {},
    { authorization: "Bearer forged", "x-user-role": "admin" },
    { authorization: `Bearer ${login.body.token}` },
  ]) {
    for (const url of [
      "/users/by-email?email=athlete%40example.invalid",
      "/users/by-email?email=missing%40example.invalid",
      "/users/by-email",
      "/users",
      "/users?role=admin",
      "/users?role=client",
    ]) {
      assert.deepEqual(await probe("GET", url, undefined, headers), {
        status: 403, body: { error: "User lookup is unavailable." },
      });
    }
  }
});

test("lookup does not access the backing users store", async () => {
  const store = resetStoreForTests({ users: [fixtureUser] });
  Object.defineProperty(store, "users", {
    configurable: true,
    get() { throw new Error("Lookup must fail before reading users."); },
  });
  try {
    assert.equal((await probe("GET", "/users/by-email?email=athlete%40example.invalid")).status, 403);
    assert.equal((await probe("GET", "/users")).status, 403);
  } finally {
    resetStoreForTests({});
  }
});

test("login failure never distinguishes unknown identity from wrong password", async () => {
  resetStoreForTests({ users: [fixtureUser] });
  for (const body of [
    { email: fixtureUser.email, password: "wrong" },
    { email: "missing@example.invalid", password: "wrong" },
    { email: fixtureUser.email, password: {} },
    null,
  ]) {
    assert.deepEqual(await probe("POST", "/auth/login", body), { status: 401, body: null });
  }
});

test("prototype login cannot run in production or with missing mode", async () => {
  resetStoreForTests({ users: [fixtureUser] });
  try {
    for (const mode of ["production", "", "unknown"]) {
      process.env.IMULAB_RUNTIME_MODE = mode;
      assert.deepEqual(await probe("POST", "/auth/login", fixtureUser), {
        status: 503, body: { error: "Authentication is unavailable." },
      });
    }
    process.env.IMULAB_RUNTIME_MODE = "demo";
    process.env.NODE_ENV = "production";
    assert.equal((await probe("POST", "/auth/login", fixtureUser)).status, 503);
  } finally {
    process.env.IMULAB_RUNTIME_MODE = "demo";
    process.env.NODE_ENV = "test";
  }
});

test("profile photo response uses the same DTO", () => {
  resetStoreForTests({ users: [fixtureUser] });
  let response;
  handleUpdateProfilePhoto({
    res: {}, userId: fixtureUser.id, body: { avatarUrl: "https://example.invalid/avatar.png" },
    sendJson(_res, status, body) { response = { status, body }; },
  });
  assert.deepEqual(response, {
    status: 200, body: { ...expectedUser, avatarUrl: "https://example.invalid/avatar.png" },
  });
});
