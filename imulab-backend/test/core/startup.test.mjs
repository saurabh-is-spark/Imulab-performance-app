import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { ConfigurationError, getRuntimeMode, validateEnvironment } from "../../src/env.mjs";
import { getStore, reloadStore, resetStoreForTests, saveStore } from "../../src/lab/db.mjs";
import { initLabStore } from "../../src/lab/seed.mjs";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "imulab-core-startup-"));
const previousEnvironment = { ...process.env };
const originalFetch = globalThis.fetch;
process.env.IMULAB_LAB_DB_PATH = path.join(directory, "store.json");
process.env.NODE_ENV = "test";
globalThis.fetch = async () => { throw new Error("Network is prohibited in CORE tests."); };

after(() => {
  process.env = previousEnvironment;
  globalThis.fetch = originalFetch;
  fs.rmSync(directory, { recursive: true, force: true });
});

test("runtime must explicitly select demo or production", () => {
  for (const environment of [
    {},
    { NODE_ENV: "production" },
    { IMULAB_RUNTIME_MODE: "mock" },
    { IMULAB_RUNTIME_MODE: "production-typo" },
    { IMULAB_RUNTIME_MODE: "demo", NODE_ENV: "production" },
    { IMULAB_RUNTIME_MODE: "demo", NODE_ENV: " PRODUCTION " },
  ]) {
    assert.throws(() => validateEnvironment(environment), ConfigurationError);
  }
  assert.deepEqual(validateEnvironment({ IMULAB_RUNTIME_MODE: "demo" }), {
    mode: "demo", port: 4000, host: "127.0.0.1",
  });
  assert.deepEqual(validateEnvironment({ IMULAB_RUNTIME_MODE: "demo", PORT: "4500", HOST: "::1" }), {
    mode: "demo", port: 4500, host: "::1",
  });
  assert.equal(getRuntimeMode({ IMULAB_RUNTIME_MODE: "production" }), "production");
});

test("production has no configuration flag that bypasses unimplemented prerequisites", () => {
  assert.throws(() => validateEnvironment({
    IMULAB_RUNTIME_MODE: "production",
    NODE_ENV: "production",
    IMULAB_BASE_URL: "https://example.invalid",
    IMULAB_LAB_DB_PATH: "/tmp/synthetic-production.json",
    ANTHROPIC_API_KEY: "synthetic-key",
  }), /Production startup is unavailable/);
});

test("malformed listener settings fail without echoing their values", () => {
  for (const value of ["", "0", "65536", "1.5", "NaN", "1e3", "4000-secret"]) {
    assert.throws(() => validateEnvironment({ IMULAB_RUNTIME_MODE: "demo", PORT: value }), {
      message: "PORT must be an integer between 1 and 65535.",
    });
  }
  for (const value of ["", "https://secret@example.invalid", "host/secret", "localhost\nsecret"]) {
    assert.throws(() => validateEnvironment({ IMULAB_RUNTIME_MODE: "demo", HOST: value }), {
      message: "HOST must be localhost or an IP address.",
    });
  }
});

test("production initialization leaves every existing record and store bytes unchanged", () => {
  process.env.IMULAB_RUNTIME_MODE = "production";
  const store = resetStoreForTests({
    users: [{ id: "3", email: "client@imulab.com", name: "Preserved identity", passwordHash: "synthetic" }],
    consents: [{ id: "preserved-consent", clientId: "3", partnerId: "2", revokedAt: "2026-01-01" }],
    samples: [{ id: "preserved-sample", externalSampleId: "PB_BASELINE_001", clientId: "3" }],
    markerResults: [{ id: "preserved-result", sampleId: "preserved-sample" }],
  });
  const before = JSON.stringify(store);
  const bytes = fs.readFileSync(process.env.IMULAB_LAB_DB_PATH);
  initLabStore();
  initLabStore();
  assert.equal(JSON.stringify(getStore()), before);
  assert.deepEqual(fs.readFileSync(process.env.IMULAB_LAB_DB_PATH), bytes);
});

test("empty production store stays empty and deleted demo results are never recreated", () => {
  process.env.IMULAB_RUNTIME_MODE = "demo";
  resetStoreForTests({});
  initLabStore();
  assert.ok(getStore().users.length > 0);
  assert.ok(getStore().samples.length > 0);
  getStore().samples = [];
  getStore().markerResults = [];
  saveStore();
  process.env.IMULAB_RUNTIME_MODE = "production";
  reloadStore();
  initLabStore();
  assert.deepEqual(getStore().samples, []);
  assert.deepEqual(getStore().markerResults, []);
  resetStoreForTests({});
  const empty = JSON.stringify(getStore());
  initLabStore();
  assert.equal(JSON.stringify(getStore()), empty);
});

test("missing mode and production/demo conflict fail before seeding", () => {
  resetStoreForTests({});
  const before = JSON.stringify(getStore());
  delete process.env.IMULAB_RUNTIME_MODE;
  assert.throws(initLabStore, ConfigurationError);
  process.env.IMULAB_RUNTIME_MODE = "demo";
  process.env.NODE_ENV = "production";
  try {
    assert.throws(initLabStore, ConfigurationError);
    assert.equal(JSON.stringify(getStore()), before);
  } finally {
    process.env.NODE_ENV = "test";
  }
});

function runStartup(environment, dotenv = "") {
  const cwd = fs.mkdtempSync(path.join(directory, "process-"));
  fs.writeFileSync(path.join(cwd, ".env"), dotenv);
  const probe = fileURLToPath(new URL("./fixtures/startup-probe.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [probe], {
    cwd,
    env: { ...environment, IMULAB_LAB_DB_PATH: path.join(cwd, "store.json") },
    encoding: "utf8",
    timeout: 10000,
  });
  assert.ifError(result.error);
  const tracePath = path.join(cwd, "trace.jsonl");
  const trace = fs.existsSync(tracePath)
    ? fs.readFileSync(tracePath, "utf8").trim().split("\n").map((line) => JSON.parse(line))
    : [];
  return { ...result, cwd, trace };
}

test("invalid startup exits safely before runtime imports, seed writes, SDK construction or listen", () => {
  for (const environment of [
    {},
    { IMULAB_RUNTIME_MODE: "sensitive-invalid-value" },
    { IMULAB_RUNTIME_MODE: "production", ANTHROPIC_API_KEY: "sensitive-key" },
    { IMULAB_RUNTIME_MODE: "demo", NODE_ENV: "production" },
    { IMULAB_RUNTIME_MODE: "demo", PORT: "sensitive-port" },
  ]) {
    const result = runStartup(environment);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr.includes("sensitive"), false);
    assert.equal(result.stderr.includes(" at "), false);
    assert.equal(fs.existsSync(path.join(result.cwd, "store.json")), false);
    assert.deepEqual(result.trace, []);
  }
});

test("dotenv loads before runtime imports and lazy SDK construction", () => {
  const result = runStartup({}, [
    'IMULAB_RUNTIME_MODE="demo"',
    "PORT=4500",
    "ANTHROPIC_API_KEY='synthetic-dotenv-key'",
  ].join("\n"));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.equal(result.stdout.includes("synthetic-dotenv-key"), false);
  const runtimeImports = result.trace.filter((entry) => entry.event === "runtime-import");
  assert.ok(runtimeImports.length >= 3);
  assert.ok(runtimeImports.every((entry) => entry.mode === "demo" && entry.key === "synthetic-dotenv-key"));
  assert.ok(result.trace.find((entry) => entry.event === "listen" && entry.port === 4500));
  assert.ok(result.trace.find((entry) => entry.event === "sdk-created" && entry.key === "synthetic-dotenv-key"));
  assert.ok(result.trace.find((entry) => entry.event === "health" && entry.status === 200));
  const stored = JSON.parse(fs.readFileSync(path.join(result.cwd, "store.json"), "utf8"));
  assert.ok(stored.users.length > 0);
  assert.ok(stored.samples.length > 0);
});

test("shell production mode cannot be overwritten by a demo dotenv file", () => {
  const result = runStartup({ IMULAB_RUNTIME_MODE: "production" }, "IMULAB_RUNTIME_MODE=demo");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Production startup is unavailable/);
  assert.deepEqual(result.trace, []);
});
