// QA probes for exchangeChild and receipt with a real child process that is not the worker. HANDOFF.md says these are not exercised by the package tests.
import "../../../imulab-backend/test/core/sessions/http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exchangeChild, receipt, workCancellation, recordBackend } from "../../../imulab-backend/test/core/sessions/profile-operation2/execute.mjs";
import { code, caps } from "../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs";
import { expectedSteps } from "../../../imulab-backend/test/core/sessions/profile-operation2/schedule.mjs";

const passed = (key, projections) => ({ signedAnchor: { sessionId: randomUUID(), startedAtMs: 1000, tokenExpiresAtMs: 901000 },
  projections: Array.from({ length: projections }, () => ({ beforeNow: 2000, beforeActivity: 1000, expectedExpiry: 901000, receivedExpiry: 901000, durableAnchor: 1000, durableActivity: 2000 })),
  steps: [...expectedSteps[key]], cleanup: "PROVIDER_LOGOUT_OBSERVED_INDEPENDENT_INVENTORY_REQUIRED", failure: null });
const good = () => ({ schemaVersion: "profile-operation2-child-v1", poolsClosed: true, dispatch: { https: 67, login: 2, jwks: 4, user: 59, logout: 2, sql: 994, connections: 4, http: 18 }, evidence: { a: passed("a", 2), b: passed("b", 1), failure: null } });
const packet = () => ({ approvalText: "x", approvalHash: "y", runtimePassword: "R".repeat(43), passwordA: "Synthetic-A-password", passwordB: "Synthetic-B-password", directory: "/nowhere", remainingMs: 5000 });
const identity = pid => ({ role: "imulab_session_runtime", database: "postgres", application: "NOT_OBSERVED", pid, backendStart: "2026-10-31 19:00:00.000001+00" });
const run = (script, signal = AbortSignal.timeout(5000), remaining = 5000, options = {}) => {
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], { env: { PATH: "/usr/bin:/bin" }, detached: true, stdio: ["ignore", "pipe", "ignore", "pipe", "pipe", "pipe"] });
  const state = { connections: [], childStopped: true };
  return { state, child, promise: exchangeChild(child, { ...packet(), remainingMs: remaining }, signal, state, {}, AbortSignal.timeout(8000), options) };
};
const script = (lines, stdout, hang = false) => `import { writeSync } from "node:fs";
for (const line of ${JSON.stringify(lines)}) writeSync(4, line + "\\n");
writeSync(1, ${JSON.stringify(stdout)});
${hang ? "setInterval(() => {}, 1000);" : ""}`;

test("QA-X1: a good receipt through a real pipe is accepted, and the backends are recorded", async () => {
  const lines = [1, 2, 3, 4].map(pid => JSON.stringify(identity(pid)));
  const { state, promise } = run(script(lines, `${JSON.stringify(good())}\n`));
  const proof = await promise;
  assert.equal(proof.evidence.failure, null); assert.equal(state.childStopped, true); assert.equal(state.connections.length, 4);
});

test("QA-X2 (re-review): parent and child now share one limit: 10 backends pass, the 11th is refused", async () => {
  assert.equal(caps.childConnections, 10);
  const lines = count => Array.from({ length: count }, (_, index) => JSON.stringify(identity(index + 1)));
  const ten = run(script(lines(10), `${JSON.stringify(good())}\n`));
  await ten.promise; assert.equal(ten.state.connections.length, 10);
  const eleven = run(script(lines(11), `${JSON.stringify(good())}\n`));
  await assert.rejects(eleven.promise, { packageCode: "CHILD_FAILED" });
  assert.equal(eleven.state.connections.length, 10);
  assert.throws(() => recordBackend(Array.from({ length: 10 }, (_, index) => identity(index + 1)), identity(11)), { packageCode: "CHILD_FAILED" });
});

test("QA-X3 (re-review): cancellation ends the control pipe, the child gets its grace and exits, and an ignoring child is killed after the grace", async () => {
  const graceful = `import { writeSync } from "node:fs"; import { watchControlPipe } from ${JSON.stringify(new URL("../../../imulab-backend/test/core/sessions/profile-operation2/worker.mjs", import.meta.url).href)};
    watchControlPipe(5, () => { writeSync(1, ${JSON.stringify(`${JSON.stringify({ ...good(), evidence: { a: { signedAnchor: null, projections: [], steps: [], cleanup: "FAILURE_LOGOUT_OBSERVED", failure: "PROOF_FAILED" }, b: null, failure: "PROOF_FAILED" } })}\n`)}); process.exit(0); });
    setInterval(() => {}, 1000);`;
  const cancel = new AbortController();
  const asked = run(graceful, AbortSignal.timeout(5000), 5000, { cancelled: cancel.signal, graceMs: 2000 });
  setTimeout(() => cancel.abort(), 300);
  const proof = await asked.promise;
  assert.equal(proof.evidence.a.cleanup, "FAILURE_LOGOUT_OBSERVED"); assert.equal(asked.child.signalCode, null);
  const stubborn = new AbortController();
  const ignored = run(`import { createReadStream } from "node:fs"; const control = createReadStream(null, { fd: 5 }); control.on("data", () => {}); setInterval(() => {}, 1000);`,
    AbortSignal.timeout(5000), 5000, { cancelled: stubborn.signal, graceMs: 300 });
  setTimeout(() => stubborn.abort(), 200);
  await assert.rejects(ignored.promise);
  assert.equal(ignored.child.signalCode, "SIGKILL");
});

// A child that ends the way a run does, with the parent still holding the pipe.
const pipeModule = new URL("../../../imulab-backend/test/core/sessions/profile-operation2/worker.mjs", import.meta.url).href;
const childShape = (opening, exit) => `import { createReadStream, writeSync } from "node:fs"; import { watchControlPipe } from ${JSON.stringify(pipeModule)};
  const control = ${opening};
  setTimeout(() => { control.destroy(); writeSync(1, ${JSON.stringify(`${JSON.stringify(good())}\n`)}); ${exit ? "process.exit(0);" : ""} }, 100);`;

test("QA-X7 (N1): watchControlPipe lets the child exit at once, forced or not; the old file stream still hangs, so this test can tell them apart", async () => {
  for (const exit of [true, false]) {
    const fixed = run(childShape("watchControlPipe(5, () => {})", exit), AbortSignal.timeout(4000), 4000);
    const started = performance.now();
    const proof = await fixed.promise;
    console.log("QA-X7 watchControlPipe", JSON.stringify({ forcedExit: exit, ms: Math.round(performance.now() - started), exit: fixed.child.exitCode }));
    assert.equal(proof.evidence.failure, null); assert.equal(fixed.child.exitCode, 0);
  }
  const hung = run(childShape('(() => { const s = createReadStream(null, { fd: 5 }); s.on("data", () => {}); return s; })()', true), AbortSignal.timeout(3000), 3000);
  let caught; try { await hung.promise; } catch (error) { caught = error; }
  assert.equal(code(caught), "DEADLINE"); assert.equal(hung.child.signalCode, "SIGKILL");
});

test("QA-X8: the parent being SIGKILLed ends the pipe: a detached child sees it, finishes its cleanup and exits", async () => {
  const { mkdtempSync, existsSync, rmSync } = await import("node:fs");
  const dir = mkdtempSync(join(tmpdir(), "op2-qa-x8-")); const marker = join(dir, "cleanup-ran");
  try {
    const childCode = `import { writeFileSync } from "node:fs"; import { watchControlPipe } from ${JSON.stringify(new URL("../../../imulab-backend/test/core/sessions/profile-operation2/worker.mjs", import.meta.url).href)};
      watchControlPipe(5, () => { writeFileSync(${JSON.stringify(marker)}, "x"); process.exit(0); }); setInterval(() => {}, 1000);`;
    const parentCode = `import { spawn } from "node:child_process"; const child = spawn(process.execPath, ["--input-type=module", "-e", ${JSON.stringify(childCode)}], { env: { PATH: "/usr/bin:/bin" }, detached: true, stdio: ["ignore", "pipe", "ignore", "pipe", "pipe", "pipe"] });
      child.unref(); console.log(child.pid); setInterval(() => {}, 1000);`;
    const parent = spawn(process.execPath, ["--input-type=module", "-e", parentCode], { stdio: ["ignore", "pipe", "ignore"] });
    const pid = await new Promise(resolve => parent.stdout.once("data", chunk => resolve(Number(String(chunk).trim()))));
    await new Promise(resolve => setTimeout(resolve, 400));
    parent.kill("SIGKILL");
    await new Promise(resolve => setTimeout(resolve, 800));
    let alive = true; try { process.kill(pid, 0); } catch { alive = false; }
    console.log("QA-X8", JSON.stringify({ cleanupRan: existsSync(marker), orphanAlive: alive }));
    if (alive) process.kill(pid, "SIGKILL");
    assert.equal(existsSync(marker), true); assert.equal(alive, false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("QA-X4: the package's secret-scan test fails for the wrong reason; the scan itself does work on a shape-valid receipt", () => {
  const secret = "Synthetic.secret.value";
  // The package test adds a key `leak`. It is refused with no secrets passed at all, so that test would pass with the scan removed.
  assert.throws(() => receipt(Buffer.from(JSON.stringify({ ...good(), leak: secret })), []), { packageCode: "CHILD_FAILED" });
  // A duplicate key parses to the valid value, so only the scan can stop it.
  const smuggled = Buffer.from(`{"poolsClosed":"${secret}",${JSON.stringify(good()).slice(1)}`);
  assert.equal(receipt(smuggled, []).poolsClosed, true, "accepted without the scan");
  assert.throws(() => receipt(smuggled, [secret]), { packageCode: "CHILD_FAILED" });
  // The scan looks for raw bytes: a secret with a character JSON escapes passes it, so the scan is a backstop, not the control. Shape checks are the control.
  const quoted = 'Synthetic"quoted\\password';
  const escaped = Buffer.from(`{"poolsClosed":${JSON.stringify(quoted)},${JSON.stringify(good()).slice(1)}`);
  assert.equal(receipt(escaped, [quoted]).poolsClosed, true);
});

test("QA-X5 (re-review): failure codes keep their meaning", () => {
  for (const [raw, expected] of [[{ bindingCode: "TARGET_MISMATCH" }, "TARGET_MISMATCH"], [{ bindingCode: "DEADLINE" }, "DEADLINE"], [{ bindingCode: "SOURCE_MISMATCH" }, "SOURCE_MISMATCH"],
    [{ operatorCode: "TERMINAL_INPUT_CANCELLED" }, "INPUT_CANCELLED"], [{ operatorCode: "APPROVAL_ALREADY_CONSUMED" }, "APPROVAL_INVALID"], [{ operatorCode: "CLEAN_STARTUP_REQUIRED" }, "HOST_NOT_CLEAN"],
    [{ bindingCode: "OWNER_UNAVAILABLE" }, "PROOF_FAILED"], [{ operatorCode: "LEDGER_UNAVAILABLE" }, "PROOF_FAILED"]]) {
    assert.equal(code(Object.assign(new Error("x"), raw)), expected, JSON.stringify(raw));
  }
});

test("QA-X6: a second Ctrl-C during cleanup changes nothing, and listeners are removed", () => {
  const { EventEmitter } = process.getBuiltinModule("node:events");
  const emitter = new EventEmitter(); const cancellation = workCancellation(emitter);
  emitter.emit("SIGINT"); emitter.emit("SIGINT"); assert.equal(cancellation.signal.aborted, true);
  cancellation.dispose(); assert.equal(emitter.listenerCount("SIGINT"), 0);
});
