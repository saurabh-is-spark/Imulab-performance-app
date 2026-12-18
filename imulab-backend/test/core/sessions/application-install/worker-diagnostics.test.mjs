import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createWorkerDiagnostics, diagnosticClass, diagnosedReply, workerStages, validDiagnostics } from "./binding-diagnostics.mjs";
import { deliverRestricted, exchangeRestricted, executeApproved, parseChildOutput, recordBackend } from "./application-binding.mjs";
import { approvalFixture } from "./binding-fixture.mjs";
import { cleanEnvironment, exact, fixed, hash } from "./binding-policy.mjs";

const credentials = () => ({ runtime: { password: "r".repeat(43), verifier: "SYNTHETIC_RUNTIME_VERIFIER" },
  operator: { password: "o".repeat(43), verifier: "SYNTHETIC_OPERATOR_VERIFIER" } });
const secret = "SYNTHETIC_PRIVATE_DIAGNOSTIC_MARKER";
const event = (stage, role, kind, errorClass) => [workerStages.indexOf(stage), ["NONE", "RUNTIME", "OPERATOR"].indexOf(role), kind,
  ...(errorClass ? [errorClass] : [])];

test("worker diagnostics: fixed classes redact unknown errors and reject malformed/out-of-order events", () => {
  for (const [code, expected] of [["42501", "SQLSTATE_42501"], ["28P01", "SQLSTATE_28P01"], ["ECONNRESET", "ECONNRESET"],
    ["EPIPE", "EPIPE"], ["ERR_TLS_CERT_ALTNAME_INVALID", "TLS_FAILURE"], [secret, "OTHER"]]) {
    assert.equal(diagnosticClass({ code, message: secret, detail: secret, stack: secret, parameters: secret }), expected);
  }
  assert.equal(diagnosticClass({ operatorCode: "PRIVATE_INPUT_TIMEOUT", message: secret }), "PRIVATE_INPUT");
  assert.equal(diagnosticClass({ bindingCode: "SOURCE_MISMATCH", message: secret }), "SOURCE_MISMATCH");
  for (const frame of [null, {}, [], [6, 99, 0], [99, 1, 0], [6, 0, 0], [0, 1, 0], [6, 1, 4],
    [6, 1, 0, secret], [6, 1, 2, secret], [6, 1, 1], [6, 1, 2, "OTHER"], [6.5, 1, 0]]) {
    assert.throws(() => createWorkerDiagnostics().accept(frame));
  }
  const diagnostics = createWorkerDiagnostics();
  diagnostics.accept(event("ACQUIRE", "RUNTIME", 0));
  assert.throws(() => diagnostics.accept(event("IDENTITY_QUERY", "RUNTIME", 1)));
  diagnostics.accept(event("ACQUIRE", "RUNTIME", 2, "OTHER"));
  diagnostics.accept(event("ACQUIRE", "RUNTIME", 0)); diagnostics.accept(event("ACQUIRE", "RUNTIME", 1));
  assert.equal(diagnostics.snapshot().work.failure.errorClass, "OTHER");
  assert.equal(diagnostics.snapshot().work.lastCompleted.stage, "ACQUIRE");
  assert.equal(validDiagnostics({ ...diagnostics.snapshot(), secret }), false);
  assert.equal(validDiagnostics({ work: { ...diagnostics.snapshot().work, failure: { stage: "ACQUIRE", role: "RUNTIME", errorClass: secret } },
    teardown: diagnostics.snapshot().teardown }), false);
  assert.equal(JSON.stringify(diagnostics.snapshot()).includes(secret), false);
});

test("worker diagnostics: first original failure survives nested unwinding and a separate teardown failure", async () => {
  const diagnostics = createWorkerDiagnostics();
  const reply = await diagnosedReply(diagnostics, step => step("RESTRICTED_PROOF", "NONE", () => step("ACQUIRE", "RUNTIME", () => {
    throw Object.assign(new Error(secret), { code: "42501" });
  })), step => step("POOL_CLOSE", "RUNTIME", () => { throw Object.assign(new Error(secret), { code: "ECONNRESET" }); }));
  assert.deepEqual(reply.diagnostics.work.failure, { stage: "ACQUIRE", role: "RUNTIME", errorClass: "SQLSTATE_42501" });
  assert.deepEqual(reply.diagnostics.teardown.failure, { stage: "POOL_CLOSE", role: "RUNTIME", errorClass: "ECONNRESET" });
  assert.equal(reply.diagnostics.work.lastCompleted, null); assert.equal(reply.diagnostics.teardown.lastCompleted, null);
  assert.equal(JSON.stringify(reply).includes(secret), false);
});

async function runChild(scenario, onEvent = () => {}) {
  const privateCredentials = credentials();
  const payload = Buffer.from(JSON.stringify({ credentials: { runtime: privateCredentials.runtime.password, operator: privateCredentials.operator.password } }));
  const child = spawn(process.execPath, [fileURLToPath(new URL("./worker-diagnostics-fixture.mjs", import.meta.url)), scenario],
    { env: cleanEnvironment, stdio: ["ignore", "pipe", "ignore", "pipe", "pipe"] });
  const diagnostics = createWorkerDiagnostics(); const records = []; const denials = []; let telemetryBytes = 0; let outputBytes = 0;
  child.stdio[4].on("data", chunk => { telemetryBytes += chunk.length; });
  child.stdout.on("data", chunk => { outputBytes += chunk.length; });
  let failure; let proof;
  try {
    proof = await exchangeRestricted(child, payload, privateCredentials, AbortSignal.timeout(5000), scenario.startsWith("denial") ? "cleanup-denial" : "proof", value => {
      if (exact(value, ["diagnostic"])) diagnostics.accept(value.diagnostic);
      else if (exact(value, ["credentialDenied"])) {
        assert.equal(value.credentialDenied, [fixed.runtimeRole, fixed.operatorRole][denials.length]); denials.push(value.credentialDenied);
      }
      else recordBackend(approvalFixture(), records, value);
      onEvent(value);
    });
  } catch (error) { failure = error.bindingCode; }
  const result = { proof, failure, diagnostics: diagnostics.snapshot(), records, denials, telemetryBytes, outputBytes };
  assert.equal(JSON.stringify(result).includes(secret), false);
  assert.equal(payload.every(byte => byte === 0), true);
  for (const value of Object.values(privateCredentials).flatMap(item => Object.values(item))) assert.equal(JSON.stringify(result).includes(value), false);
  return result;
}

test("worker diagnostics: actual child IPC distinguishes acquisition, verification, query, validation and emission", { timeout: 15000 }, async () => {
  for (const [scenario, stage, lastCompleted, errorClass, reason] of [
    ["acquire", "ACQUIRE", "POOL_SETUP", "SQLSTATE_28P01", "PROOF_FAILED"],
    ["socket", "SOCKET_VERIFY", "ACQUIRE", "TARGET_MISMATCH", "TARGET_MISMATCH"],
    ["identity-query", "IDENTITY_QUERY", "SOCKET_VERIFY", "SQLSTATE_42501", "PROOF_FAILED"],
    ["identity-validate", "IDENTITY_VALIDATE", "IDENTITY_QUERY", "TARGET_MISMATCH", "TARGET_MISMATCH"],
    ["identity-emit", "IDENTITY_EMIT", "IDENTITY_VALIDATE", "EPIPE", "PROOF_FAILED"],
    ["unknown", "ACQUIRE", "POOL_SETUP", "OTHER", "PROOF_FAILED"],
  ]) {
    const result = await runChild(scenario);
    assert.equal(result.failure, reason, scenario);
    assert.deepEqual(result.diagnostics.work.failure, { stage, role: "RUNTIME", errorClass }, scenario);
    assert.equal(result.diagnostics.work.lastCompleted.stage, lastCompleted, scenario);
    assert.equal(result.records.length, 0, scenario);
    assert.equal(result.diagnostics.work.active, null, scenario);
    assert.equal(result.diagnostics.teardown.lastCompleted.role, "OPERATOR", scenario);
    assert.ok(result.telemetryBytes <= 4096 && result.outputBytes <= 4096);
  }
});

test("worker diagnostics: real envelopes preserve original error and distinguish teardown-only failure", async () => {
  const original = await runChild("original-and-close");
  assert.equal(original.failure, "TARGET_MISMATCH");
  assert.equal(original.diagnostics.work.failure.stage, "SOCKET_VERIFY");
  assert.equal(original.diagnostics.teardown.failure.errorClass, "ECONNRESET");
  const teardown = await runChild("close-only");
  assert.equal(teardown.failure, "PROOF_FAILED"); assert.equal(teardown.diagnostics.work.failure, null);
  assert.equal(teardown.diagnostics.work.lastCompleted.stage, "PROOF_COMPLETE");
  assert.equal(teardown.diagnostics.teardown.failure.role, "RUNTIME");
});

test("worker diagnostics: interrupted, truncated, malformed, oversized or contradictory IPC never invents completion", async () => {
  const interrupted = await runChild("interrupted");
  assert.equal(interrupted.failure, "CHILD_FAILED");
  assert.deepEqual(interrupted.diagnostics.work.active, { stage: "ACQUIRE", role: "RUNTIME" });
  assert.deepEqual(interrupted.diagnostics.work.lastCompleted, { stage: "HOST_GUARD", role: "NONE" });
  assert.equal(interrupted.diagnostics.work.failure, null); assert.equal(interrupted.diagnostics.teardown.lastCompleted, null);
  for (const scenario of ["malformed", "truncated", "overflow", "extra-fields", "lying-reply"]) {
    const result = await runChild(scenario); assert.equal(result.failure, "CHILD_FAILED", scenario);
    if (scenario !== "lying-reply") {
      assert.equal(result.diagnostics.work.lastCompleted, null); assert.equal(result.records.length, 0);
    }
  }
});

test("worker diagnostics: successful synthetic IPC stays bounded and diagnostic events do not become backend identities", async context => {
  const result = await runChild("success");
  assert.equal(result.failure, undefined); assert.equal(result.proof.bootstrapBound, true);
  assert.equal(result.diagnostics.work.lastCompleted.stage, "PROOF_COMPLETE");
  assert.equal(result.diagnostics.teardown.lastCompleted.role, "OPERATOR");
  assert.equal(result.records.length, 2); assert.ok(result.records.every(record => record.database === fixed.database));
  assert.ok(result.telemetryBytes <= 4096 && result.outputBytes <= 4096);
  context.diagnostic(`Actual proof/close diagnostic path with synthetic SQL: telemetry ${result.telemetryBytes}/4096 bytes, reply ${result.outputBytes}/4096 bytes.`);
  const partial = createWorkerDiagnostics().snapshot();
  assert.throws(() => parseChildOutput(Buffer.from(JSON.stringify({ status: "PASSED", proof: result.proof, poolsClosed: true, diagnostics: partial }))));
});

test("worker diagnostics: actual restricted entry reports its source gate through production IPC without opening pools", { timeout: 10000 }, async () => {
  const approval = approvalFixture(); const text = JSON.stringify(approval); const diagnostics = createWorkerDiagnostics(); const records = [];
  await assert.rejects(deliverRestricted(text, hash(text), credentials(), AbortSignal.timeout(8000), "proof", value => {
    if (exact(value, ["diagnostic"])) diagnostics.accept(value.diagnostic);
    else recordBackend(approval, records, value);
  }), error => error.bindingCode === "PROOF_FAILED");
  assert.deepEqual(diagnostics.snapshot().work.failure, { stage: "SOURCE_APPROVAL", role: "NONE", errorClass: "SOURCE_MISMATCH" });
  assert.deepEqual(diagnostics.snapshot().work.lastCompleted, { stage: "PRIVATE_PACKET", role: "NONE" });
  assert.equal(diagnostics.snapshot().teardown.lastCompleted, null); assert.equal(records.length, 0);
  assert.deepEqual(networkAttempts, []);
});

test("worker diagnostics: parent report retains proof, cleanup acknowledgements and partial denial alongside worker failures", async () => {
  const successfulDenial = await runChild("denial-success");
  assert.equal(successfulDenial.failure, undefined); assert.equal(successfulDenial.proof.credentialConnectionsDenied, 2);
  assert.equal(successfulDenial.diagnostics.work.failure, null);
  const report = await executeApproved(approvalFixture(), {
    async openOwner() { return { release() {}, async query(sql) {
      if (sql.includes("pg_try_advisory_lock")) return { rows: [{ role: "postgres", database: fixed.database, version: "170006", locked: true }] };
      if (sql.includes("SELECT rolname")) return { rows: [{ rolname: fixed.runtimeRole, rolcanlogin: false }, { rolname: fixed.operatorRole, rolcanlogin: false }] };
      if (sql.includes("AS users")) return { rows: [{ users: false, approvals: false, connections: false }] };
      if (sql.includes("AS started")) return { rows: [{ started: "2026-10-11 21:46:00+00", expiry: "2026-10-11 22:01:00+00" }] };
      if (sql.includes("AS mappings")) return { rows: [{ mappings: 1, principals: 1, fences: 1, audit: 1, sessions: 0 }] };
      if (sql.includes("AS other")) return { rows: [{ other: false }] };
      if (sql.includes("AS disabled")) return { rows: [{ disabled: 2, remaining: 0 }] };
      return { rows: [] };
    } }; },
    async dispatch(privateCredentials, signal, phase, recordConnection) {
      const result = await runChild(phase === "proof" ? "success" : "denial-partial", recordConnection);
      if (result.failure) throw Object.assign(new Error(secret), { bindingCode: result.failure });
      return result.proof;
    },
  });
  assert.equal(report.status, "FAILED"); assert.equal(report.primaryFailure, null);
  assert.deepEqual(report.cleanupFailure, { phase: "CREDENTIAL_DENIAL", code: "CLEANUP_REQUIRED" });
  assert.equal(report.cleanup.commitAcknowledged, true); assert.equal(report.cleanup.credentialConnectionsDenied, 1);
  assert.equal(report.proof.bootstrapBound, true); assert.equal(report.rows.principals, 1);
  assert.equal(report.workerDiagnostics.proof.work.lastCompleted.stage, "PROOF_COMPLETE");
  assert.deepEqual(report.workerDiagnostics.cleanupDenial.work.failure, { stage: "ACQUIRE", role: "OPERATOR", errorClass: "ECONNRESET" });
  assert.equal(report.workerDiagnostics.cleanupDenial.work.lastCompleted.stage, "DENIAL_ATTEMPT");
  assert.equal(report.runOwnedBackends.length, 2);
  assert.equal(JSON.stringify(report).includes(secret), false); assert.deepEqual(networkAttempts, []);
});
