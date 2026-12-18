import { networkAttempts } from "../http-local-only.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Duplex } from "node:stream";
import { execute } from "./execute.mjs";
import { requireTools } from "../application-install/binding-policy.mjs";

const sentinel = "SYNTHETIC_PRIVATE_ERROR_CONTENT";
const failure = code => Object.assign(new Error(sentinel), { code, detail: sentinel, query: sentinel, password: sentinel });

async function parentFixture({ connectError, socketMismatch = false, setupError, closeError } = {}) {
  const pg = requireTools("pg"); const original = pg.Pool;
  const observed = { connections: 0, queries: 0, closes: 0, releases: 0 };
  pg.Pool = class extends EventEmitter {
    constructor(options) {
      super();
      if (setupError) throw setupError;
      this.options = options;
    }
    async connect() {
      observed.connections += 1;
      if (connectError) throw connectError;
      const raw = new EventEmitter();
      raw.connectionParameters = { ...this.options };
      raw.connection = { stream: { encrypted: true, authorized: !socketMismatch, getProtocol: () => "TLSv1.3" } };
      raw.release = () => { observed.releases += 1; };
      raw.query = async () => { observed.queries += 1; throw failure("42501"); };
      return raw;
    }
    async end() { observed.closes += 1; if (closeError) throw closeError; }
  };
  const credentials = { ownerPassword: "Synthetic.Owner.only", passwordA: "Synthetic.A.only" };
  try {
    const report = await execute({ runId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }, "unused", "unused", credentials);
    assert.equal(report.status, "FAILED_RECONCILE"); assert.equal(report.primary, "PROOF_FAILED");
    assert.equal(report.ownerConnections, 1); assert.equal(report.proof, null);
    assert.equal(report.passwordClearedAcknowledged, false); assert.equal(report.runtimeCredentialDenied, false);
    assert.equal(credentials.ownerPassword, undefined); assert.equal(credentials.passwordA, undefined);
    for (const secret of [sentinel, "Synthetic.Owner.only", "Synthetic.A.only"]) assert.equal(JSON.stringify(report).includes(secret), false);
    return { report, observed };
  } finally { pg.Pool = original; assert.deepEqual(networkAttempts, []); }
}

test("parent preserves fixed connection categories before the generic failure mapper", async () => {
  for (const [error, expected] of [[failure("28P01"), "SQLSTATE_28P01"], [failure("28000"), "SQLSTATE_28000"],
    [failure("ENOTFOUND"), "ENOTFOUND"], [failure("ECONNREFUSED"), "ECONNREFUSED"], [failure("ENETUNREACH"), "ENETUNREACH"],
    [failure("EHOSTUNREACH"), "EHOSTUNREACH"], [failure("EAI_AGAIN"), "EAI_AGAIN"], [failure("ERR_TLS_CERT_ALTNAME_INVALID"), "TLS_FAILURE"],
    [Object.assign(failure("ignored"), { bindingCode: "DEADLINE" }), "DEADLINE"], [failure(sentinel), "OTHER"],
    [Object.assign(new Error("timeout expired"), { cause: failure("28P01") }), "OTHER"]]) {
    const { report, observed } = await parentFixture({ connectError: error });
    assert.equal(report.ownerSql, 0);
    assert.deepEqual(report.ownerDiagnostics, { work: { stage: "ACQUIRE_OR_SOCKET_VERIFY", errorClass: expected }, cleanup: null });
    assert.deepEqual(observed, { connections: 1, queries: 0, closes: 1, releases: 0 });
  }
});

test("owner setup and socket rejection retain truthful stages without diagnosing later SQL", async () => {
  const setup = await parentFixture({ setupError: failure(sentinel) });
  assert.deepEqual(setup.report.ownerDiagnostics.work, { stage: "POOL_SETUP", errorClass: "OTHER" });
  assert.deepEqual(setup.observed, { connections: 0, queries: 0, closes: 0, releases: 0 });
  const socket = await parentFixture({ socketMismatch: true });
  assert.deepEqual(socket.report.ownerDiagnostics.work, { stage: "ACQUIRE_OR_SOCKET_VERIFY", errorClass: "TARGET_MISMATCH" });
  assert.deepEqual(socket.observed, { connections: 1, queries: 0, closes: 1, releases: 1 });
  const connected = await parentFixture();
  assert.deepEqual(connected.report.ownerDiagnostics, { work: null, cleanup: null });
  assert.ok(connected.report.ownerSql > 0); assert.equal(connected.observed.connections, 1); assert.equal(connected.observed.releases, 1);
});

test("owner pool teardown failure cannot overwrite the original connection category", async () => {
  const { report } = await parentFixture({ connectError: failure("28P01"), closeError: failure("ECONNRESET") });
  assert.equal(report.ownerSql, 0); assert.equal(report.cleanup, "CLEANUP_REQUIRED");
  assert.deepEqual(report.ownerDiagnostics, { work: { stage: "ACQUIRE_OR_SOCKET_VERIFY", errorClass: "SQLSTATE_28P01" },
    cleanup: { stage: "POOL_CLOSE", errorClass: "ECONNRESET" } });
});

test("pinned driver timeout is classified exactly without exposing or inferring its cause", { timeout: 10000 }, async () => {
  const pg = requireTools("pg"); const original = pg.Pool;
  const digest = path => createHash("sha256").update(readFileSync(path)).digest("hex");
  assert.equal(digest(requireTools.resolve("pg-pool")), "6f304776edaabde2954cbf8c4366fa6d9512bfba0e408e78cc56b3c46c69d058");
  assert.equal(digest(join(requireTools.resolve("pg"), "..", "client.js")), "992c12d10cd42ece06b0b224601fa783a02ed08f3ace8bd8089cc441b6308abf");
  const message = "Connection terminated due to connection timeout";
  const observed = { simulatedConnects: 0, writes: 0, destroys: 0, poolCloses: 0 };
  let driverError;
  class StalledTransport extends Duplex {
    setNoDelay() { return this; }
    connect() { observed.simulatedConnects += 1; return this; }
    _read() {}
    _write(bytes, encoding, callback) { observed.writes += 1; callback(); }
    _destroy(error, callback) { observed.destroys += 1; callback(error); }
  }
  pg.Pool = class extends original {
    constructor(options) {
      assert.equal(options.connectionTimeoutMillis, 5000);
      super({ ...options, stream: new StalledTransport() });
    }
    async connect() {
      try { return await super.connect(); }
      catch (error) { driverError = error; throw error; }
    }
    async end() { observed.poolCloses += 1; return super.end(); }
  };
  const credentials = { ownerPassword: "Synthetic.Owner.only", passwordA: "Synthetic.A.only" };
  try {
    const report = await execute({ runId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }, "unused", "unused", credentials);
    assert.ok(driverError instanceof Error); assert.equal(driverError.message, message); assert.equal(driverError.code, undefined);
    assert.equal(driverError.cause.message, "Connection terminated unexpectedly"); assert.equal(driverError.cause.code, undefined);
    assert.equal(report.status, "FAILED_RECONCILE"); assert.equal(report.primary, "PROOF_FAILED"); assert.equal(report.cleanup, null);
    assert.equal(report.ownerConnections, 1); assert.equal(report.ownerSql, 0); assert.equal(report.proof, null);
    assert.equal(report.runtimeCredentialDenied, false); assert.equal(report.passwordClearedAcknowledged, false);
    assert.deepEqual(credentials, { ownerPassword: undefined, passwordA: undefined });
    assert.deepEqual(observed, { simulatedConnects: 1, writes: 0, destroys: 1, poolCloses: 1 });
    for (const secret of [message, driverError.cause.message, "Synthetic.Owner.only", "Synthetic.A.only"]) {
      assert.equal(JSON.stringify(report).includes(secret), false);
    }
    assert.deepEqual(report.ownerDiagnostics, { work: { stage: "ACQUIRE_OR_SOCKET_VERIFY", errorClass: "DRIVER_CONNECTION_TIMEOUT" }, cleanup: null });
  } finally { pg.Pool = original; assert.deepEqual(networkAttempts, []); }
  for (const [error, expected] of [[new Error(`${message} `), "OTHER"], [{ message }, "OTHER"],
    [Object.assign(new Error(message), { code: "28P01" }), "SQLSTATE_28P01"],
    [Object.assign(new Error(message), { bindingCode: "DEADLINE" }), "DEADLINE"],
    [Object.assign(new Error(message), { code: sentinel }), "OTHER"],
    [new Error(message, { cause: failure("28P01") }), "DRIVER_CONNECTION_TIMEOUT"]]) {
    const { report } = await parentFixture({ connectError: error });
    assert.equal(report.ownerSql, 0);
    assert.deepEqual(report.ownerDiagnostics, { work: { stage: "ACQUIRE_OR_SOCKET_VERIFY", errorClass: expected }, cleanup: null });
    assert.equal(JSON.stringify(report).includes(message), false);
  }
});
