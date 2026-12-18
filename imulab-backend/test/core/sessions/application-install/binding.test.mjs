import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, mkdtempSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { EventEmitter } from "node:events";
import { approvalFixture, syntheticSource } from "./binding-fixture.mjs";
import { hash, fixed, poolOptions, validateApproval, verifySocket, safeCode } from "./binding-policy.mjs";
import { temporaryCredential } from "./binding-database.mjs";
import { parseChildOutput, bounded, checkedOwner, recordBackend } from "./application-binding.mjs";
import { proveCredentialDenial } from "./binding-proof.mjs";
import { claimApproval, recordOutcome } from "../../platform-e1/approval-ledger.mjs";

test("approval pins scope, source, exact CA, identifiers, lifetime and logging acknowledgement", () => {
  const approval = approvalFixture(); const text = JSON.stringify(approval);
  assert.deepEqual(validateApproval(text, hash(text), syntheticSource), approval);
  const mutations = [value => { value.scope = "production"; }, value => { value.configuration.fixed.host = "other.invalid"; },
    value => { value.source.filesSha256 = "0".repeat(64); }, value => { value.configuration.caPem += "\n"; },
    value => { value.mapping.role = "admin"; }, value => { value.mapping.approvedBy = null; },
    value => { value.expiresAtMs = Date.now() + 1000; }, value => { value.acknowledgements.providerLoggingUnverified = false; },
    value => { value.configuration.password = "SYNTHETIC_UNEXPECTED_SECRET"; }];
  for (const mutate of mutations) {
    const value = structuredClone(approval); mutate(value); const serialized = JSON.stringify(value);
    assert.throws(() => validateApproval(serialized, hash(serialized), syntheticSource));
  }
  assert.throws(() => validateApproval(text, "0".repeat(64), syntheticSource));
  assert.deepEqual(networkAttempts, []);
});

test("connection options and actual TLS/routing are independently checked", () => {
  const approval = approvalFixture(); const options = poolOptions(approval, fixed.runtimeRole, "SYNTHETIC_DATABASE_PASSWORD");
  assert.equal(options.user, fixed.runtimeRole);
  assert.equal(options.max, 1); assert.equal(options.ssl.rejectUnauthorized, true);
  assert.equal(options.connectionString, undefined); assert.equal(options.stream, undefined);
  const client = { connectionParameters: options, connection: { stream: { encrypted: true, authorized: true, getProtocol: () => "TLSv1.3" } } };
  verifySocket(client, approval, fixed.runtimeRole);
  for (const mutate of [value => { value.connection.stream.authorized = false; }, value => { value.connectionParameters.user = "postgres"; },
    value => { value.connectionParameters.ssl.rejectUnauthorized = false; }, value => { value.connectionParameters.host = "elsewhere.invalid"; }]) {
    const value = { connectionParameters: { ...options, ssl: { ...options.ssl } }, connection: { stream: { ...client.connection.stream } } };
    mutate(value); assert.throws(() => verifySocket(value, approval, fixed.runtimeRole));
  }
});

test("SCRAM output is deterministic for synthetic vectors and excludes plaintext", () => {
  const password = Buffer.alloc(32, 7).toString("base64url");
  const result = temporaryCredential(password, Buffer.alloc(16, 3));
  assert.deepEqual(result, temporaryCredential(password, Buffer.alloc(16, 3)));
  assert.match(result.verifier, /^SCRAM-SHA-256\$4096:/);
  assert.equal(result.verifier.includes(password), false);
  assert.throws(() => temporaryCredential("not-a-generated-password"));
});

test("child output and raw errors cannot turn arbitrary text into receipts", () => {
  const diagnostics = { work: { active: null, lastCompleted: { stage: "PROOF_COMPLETE", role: "NONE" }, failure: null },
    teardown: { active: null, lastCompleted: { stage: "POOL_CLOSE", role: "OPERATOR" }, failure: null } };
  const valid = { status: "PASSED", proof: { clockRoles: 2, bootstrapBound: true, emptyPolicyDenied: true, providerCalls: 0, businessCallbacks: 0 }, poolsClosed: true, diagnostics };
  assert.deepEqual(parseChildOutput(Buffer.from(JSON.stringify(valid))), valid.proof);
  for (const value of [{ ...valid, ownerPassword: "SECRET_MARKER" }, { ...valid, poolsClosed: false }, { status: "FAILED", reason: "SECRET_MARKER" }]) {
    assert.throws(() => parseChildOutput(Buffer.from(JSON.stringify(value))));
  }
  assert.equal(safeCode(new Error("SECRET_MARKER")), "PROOF_FAILED");
  assert.throws(() => parseChildOutput(Buffer.from(JSON.stringify({ status: "FAILED", reason: "COMMIT_OUTCOME_UNKNOWN", diagnostics }))),
    error => error.bindingCode === "COMMIT_OUTCOME_UNKNOWN");
});

test("bounded cancellation disposes work and late owner acquisition is discarded", async () => {
  const controller = new AbortController(); let disposed = false;
  const pending = bounded(() => new Promise(() => {}), 1000, controller.signal, () => { disposed = true; });
  controller.abort(); await assert.rejects(pending); assert.equal(disposed, true);
  let resolve; let released = false;
  const pool = { connect: () => new Promise(done => { resolve = done; }) };
  await assert.rejects(checkedOwner(pool, approvalFixture(), AbortSignal.abort()));
  resolve({ release: broken => { released = broken; } });
  await new Promise(done => setImmediate(done)); assert.equal(released, true);
});

test("pooler cleanup requires exact recorded backend identities and observed fresh connection denial", async () => {
  const approval = approvalFixture(); const records = [];
  const value = { role: fixed.runtimeRole, database: fixed.database, application: "RUN_LABEL", pid: 42, backendStart: "2026-10-11 12:00:00.123456+00" };
  recordBackend(approval, records, value); recordBackend(approval, records, { ...value });
  assert.equal(records.length, 1);
  assert.throws(() => recordBackend(approval, records, { ...value, application: "unrelated" }));
  assert.throws(() => recordBackend(approval, records, { ...value, role: "postgres" }));
  const denied = { connect: async () => { throw Object.assign(new Error("SYNTHETIC_PRIVATE_MESSAGE"), { code: "28P01" }); } };
  assert.deepEqual(await proveCredentialDenial({ runtime: denied, operator: denied }), { credentialConnectionsDenied: 2 });
  await assert.rejects(proveCredentialDenial({ runtime: { connect: async () => { throw new Error("timeout"); } } }));
  let closed = false;
  const cached = { connect: async () => Object.assign(new EventEmitter(), { query: async () => ({ rows: [value] }), release: broken => { closed = broken; } }) };
  await assert.rejects(proveCredentialDenial({ runtime: cached }, { approval, checkSocket() {}, recordConnection: record => recordBackend(approval, records, record) }));
  assert.equal(closed, true);
});

test("borrowed owner socket loss is contained and cancels active work without an unhandled error", async () => {
  const approval = approvalFixture(); let releases = 0; let cancelled = false;
  const raw = Object.assign(new EventEmitter(), { connectionParameters: poolOptions(approval, "postgres", "SYNTHETIC_OWNER_PASSWORD"),
    connection: { stream: { encrypted: true, authorized: true, getProtocol: () => "TLSv1.3" } },
    release() { releases += 1; }, query: async () => ({ rows: [] }) });
  const checked = await checkedOwner({ connect: async () => raw }, approval, undefined, () => { cancelled = true; });
  raw.emit("error", new Error("SYNTHETIC_OWNER_PASSWORD"));
  assert.equal(cancelled, true); assert.equal(releases, 1);
  await assert.rejects(checked.query("SELECT 1")); checked.release(); assert.equal(releases, 1);
});

test("approval utility consumes a separate local application ledger once", context => {
  const directory = mkdtempSync(join(tmpdir(), "binding-ledger-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  const proof = { approvalRecordSha256: "e".repeat(64), sourceCommit: "f".repeat(40), runId: approvalFixture().runId };
  const location = join(directory, "ledger"); const claim = claimApproval(location, proof);
  assert.throws(() => claimApproval(location, proof));
  recordOutcome(claim, { reportSha256: "a".repeat(64), exitCode: 2 });
  assert.throws(() => recordOutcome(claim, { reportSha256: null, exitCode: null }));
});

test("unapproved CLI is inert and clean shell rejects preloads and a bad Node pin", context => {
  const directory = mkdtempSync(join(tmpdir(), "binding-cli-")); context.after(() => rmSync(directory, { recursive: true, force: true }));
  const sentinel = join(directory, "preload-ran"); const preload = join(directory, "preload.cjs");
  writeFileSync(preload, `require('node:fs').writeFileSync(${JSON.stringify(sentinel)},'bad');`);
  const launch = fileURLToPath(new URL("./binding-launch.sh", import.meta.url));
  for (const pin of [hash(readFileSync(process.execPath)), "0".repeat(64)]) {
    const result = spawnSync("/bin/sh", [launch, process.execPath, pin, "--unapproved"], { encoding: "utf8", timeout: 10000,
      env: { PATH: "/bad", NODE_OPTIONS: `--require ${preload}`, PGPASSWORD: "SECRET_MARKER", NODE_DEBUG: "*" } });
    assert.equal(result.status, 2); assert.equal(existsSync(sentinel), false);
    assert.equal((result.stdout + result.stderr).includes("SECRET_MARKER"), false);
    assert.equal(result.stdout.includes("(hidden)"), false);
  }
});

test("real child descriptor rejects unapproved or owner-bearing payload without revealing secrets", async () => {
  const launch = fileURLToPath(new URL("./binding-launch.sh", import.meta.url));
  const digest = hash(readFileSync(process.execPath));
  for (const includeOwner of [false, true]) {
    const packet = { approvalText: "{}", approvalHash: hash("{}"), phase: "proof", credentials: { runtime: "r".repeat(43), operator: "o".repeat(43) },
      ...(includeOwner ? { ownerPassword: "SYNTHETIC_OWNER_DESCRIPTOR_MARKER" } : {}) };
    const child = spawn("/bin/sh", [launch, process.execPath, digest, "--restricted-worker"],
      { stdio: ["ignore", "pipe", "pipe", "pipe", "pipe"], env: { PATH: "/usr/bin:/bin" } });
    let output = "";
    for (const stream of [child.stdout, child.stderr, child.stdio[4]]) stream.on("data", data => { output += data.toString(); });
    const done = new Promise((resolve, reject) => { child.once("close", resolve); child.once("error", reject); });
    child.stdio[3].on("error", () => {}); child.stdio[3].end(JSON.stringify(packet));
    const status = await bounded(() => done, 10000, undefined, () => child.kill("SIGKILL"));
    assert.equal(status, 2); assert.equal(output.includes("SYNTHETIC_OWNER_DESCRIPTOR_MARKER"), false);
    assert.equal(output.includes(packet.credentials.runtime), false); assert.equal(output.includes(packet.credentials.operator), false);
    assert.match(output, /"status":"FAILED"/); assert.equal(output.includes("(hidden)"), false);
  }
});
