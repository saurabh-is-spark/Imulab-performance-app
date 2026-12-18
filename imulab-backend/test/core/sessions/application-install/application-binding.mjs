import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { writeSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkHost, readApprovalBundle } from "../../platform-e1/launcher.mjs";
import { readOwnerPassword } from "../../platform-e1/terminal-input.mjs";
import { claimApproval, recordOutcome } from "../../platform-e1/approval-ledger.mjs";
import { inspectBindingSource, validateApproval, fixed, budgets, providerBudgets, caSha256, cleanEnvironment,
  poolOptions, verifySocket, requireTools, exact, hash, safeCode, stop, retainedContinuation } from "./binding-policy.mjs";
import { temporaryCredential, provision, cleanup, cleanupEvidence, readBinding } from "./binding-database.mjs";
import { validBackend } from "./binding-identity.mjs";
import { proveRestricted, proveCredentialDenial } from "./binding-proof.mjs";
import { createWorkerDiagnostics, diagnosedReply, validDiagnostics } from "./binding-diagnostics.mjs";
import { encodeRestrictedPacket, readRestrictedPacket, createRestrictedPools } from "./binding-packet.mjs";

export function bounded(action, milliseconds, signal, dispose = () => {}) {
  return new Promise((resolve, reject) => {
    let finished = false; let timer;
    const finish = (error, value) => {
      if (finished) return; finished = true;
      clearTimeout(timer); signal?.removeEventListener("abort", abort);
      if (error) reject(error); else resolve(value);
    };
    const abort = () => { dispose(); finish(Object.assign(new Error("Bounded operation stopped."), { bindingCode: "DEADLINE" })); };
    if (signal?.aborted) { abort(); return; }
    signal?.addEventListener("abort", abort, { once: true });
    timer = setTimeout(abort, milliseconds);
    Promise.resolve().then(() => { if (!finished) return action(); }).then(value => finish(null, value), error => finish(error));
  });
}

export async function checkedOwner(pool, approval, signal, onDisconnect = () => {}) {
  const pending = pool.connect(); let raw;
  try { raw = await bounded(() => pending, 5000, signal); }
  catch (error) { pending.then(client => client.release(true), () => {}); throw error; }
  let released = false;
  const release = () => { if (!released) { released = true; raw.removeListener("error", discard); raw.release(true); } };
  const discard = () => { release(); onDisconnect(); };
  raw.on("error", discard);
  try { verifySocket(raw, approval, "postgres"); } catch (error) { release(); throw error; }
  return { release, query: (sql, values) => bounded(() => {
    if (released) stop("OWNER_UNAVAILABLE");
    return raw.query(sql, values);
  }, 3000, signal, release) };
}

const proofShape = Object.freeze({ clockRoles: 2, bootstrapBound: true, emptyPolicyDenied: true, providerCalls: 0, businessCallbacks: 0 });
export function parseChildOutput(bytes, phase = "proof", observed) {
  let output; try { output = JSON.parse(bytes.toString("utf8")); } catch { stop("CHILD_FAILED"); }
  if (!validDiagnostics(output?.diagnostics) || observed && JSON.stringify(output.diagnostics) !== JSON.stringify(observed)) stop("CHILD_FAILED");
  if (exact(output, ["status", "reason", "diagnostics"]) && output.status === "FAILED" && ["COMMIT_OUTCOME_UNKNOWN", "PROOF_FAILED", "TARGET_MISMATCH", "DEADLINE", "CLEANUP_REQUIRED"].includes(output.reason)) stop(output.reason);
  const expected = phase === "proof" ? proofShape : { credentialConnectionsDenied: 2 };
  const { work, teardown } = output.diagnostics;
  if (!exact(output, ["status", "proof", "poolsClosed", "diagnostics"]) || output.status !== "PASSED" || output.poolsClosed !== true ||
      work.active || teardown.active || teardown.failure ||
      work.lastCompleted?.stage !== (phase === "proof" ? "PROOF_COMPLETE" : "DENIAL_COMPLETE") ||
      teardown.lastCompleted?.stage !== "POOL_CLOSE" || teardown.lastCompleted.role !== "OPERATOR" ||
      !exact(output.proof, Object.keys(expected)) || Object.keys(expected).some(key => output.proof[key] !== expected[key])) stop("CHILD_FAILED");
  return output.proof;
}

export function recordBackend(approval, records, value) {
  if (!validBackend(value)) stop("CHILD_FAILED");
  const existing = records.find(entry => entry.pid === value.pid && entry.backendStart === value.backendStart);
  if (existing) {
    if (existing.role !== value.role || existing.database !== value.database) stop("CHILD_FAILED");
    if (value.application !== "NOT_OBSERVED") existing.application = value.application;
    return;
  }
  if (records.length >= 8) stop("CHILD_FAILED");
  records.push({ ...value });
}

export async function deliverRestricted(approvalText, approvalHash, credentials, signal, phase, recordConnection) {
  const payload = encodeRestrictedPacket(approvalText, approvalHash, credentials, phase);
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--restricted-worker"],
    { env: cleanEnvironment, stdio: ["ignore", "pipe", "ignore", "pipe", "pipe"] });
  return exchangeRestricted(child, payload, credentials, signal, phase, recordConnection);
}

export async function exchangeRestricted(child, payload, credentials, signal, phase, recordConnection) {
  const output = Buffer.alloc(4096); let size = 0; let overflow = false;
  const diagnostics = createWorkerDiagnostics();
  const cancel = () => child.kill("SIGKILL");
  const completion = new Promise((resolve, reject) => { child.once("error", reject); child.once("close", resolve); });
  const timer = setTimeout(cancel, 90000);
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    let telemetry = ""; let telemetrySize = 0;
    child.stdio[4].on("data", chunk => {
      telemetrySize += chunk.length;
      if (telemetrySize > 4096) { overflow = true; cancel(); return; }
      telemetry += chunk.toString("utf8");
      while (telemetry.includes("\n")) {
        const boundary = telemetry.indexOf("\n"); const line = telemetry.slice(0, boundary); telemetry = telemetry.slice(boundary + 1);
        try {
          const value = JSON.parse(line);
          if (exact(value, ["diagnostic"])) diagnostics.accept(value.diagnostic);
          recordConnection(value);
        } catch { overflow = true; cancel(); }
      }
    });
    child.stdio[4].on("error", cancel);
    child.stdout.on("data", chunk => {
      if (chunk.length > output.length - size) { overflow = true; cancel(); return; }
      output.set(chunk, size); size += chunk.length;
    });
    child.stdio[3].on("error", cancel);
    if (signal?.aborted) cancel();
    else child.stdio[3].end(payload, () => payload.fill(0));
    const status = await completion;
    if (overflow || telemetry || signal?.aborted || ![0, 2].includes(status)) stop("CHILD_FAILED");
    const raw = output.subarray(0, size);
    if (Object.values(credentials).some(credential => raw.includes(credential.password) || raw.includes(credential.verifier))) stop("CHILD_FAILED");
    const proof = parseChildOutput(raw, phase, diagnostics.snapshot());
    if (status !== 0) stop("CHILD_FAILED");
    return proof;
  } finally {
    clearTimeout(timer); signal?.removeEventListener("abort", cancel);
    if (child.exitCode === null && child.signalCode === null) cancel();
    child.stdio[3]?.destroy(); payload.fill(0); output.fill(0);
  }
}

export async function executeApproved(approval, { openOwner, dispatch, credentialFactory = temporaryCredential, signal }) {
  const state = { phase: "OWNER_CONNECT", touched: false, commitSent: false, provisionCommitted: false, childDispatched: false, connections: [] };
  let client; let credentials; let proof; let rows; let primaryFailure = null; let cleanupFailure = null;
  const containment = cleanupEvidence();
  const workerDiagnostics = { proof: createWorkerDiagnostics(), cleanupDenial: createWorkerDiagnostics() };
  const diagnosticEvent = (phase, value) => {
    if (!exact(value, ["diagnostic"])) return false;
    workerDiagnostics[phase].accept(value.diagnostic); return true;
  };
  try {
    client = await openOwner(signal);
    credentials = { runtime: credentialFactory(), operator: credentialFactory() };
    await provision(client, approval, credentials, state);
    if (signal?.aborted) stop("DEADLINE");
    state.phase = "RESTRICTED_PROOF"; state.childDispatched = true;
    proof = await dispatch(credentials, signal, "proof", value => {
      if (!diagnosticEvent("proof", value)) recordBackend(approval, state.connections, value);
    });
    state.phase = "BINDING_READBACK";
    rows = await readBinding(client, approval);
    state.phase = "WORK_COMPLETE";
  } catch (error) { primaryFailure = { phase: state.phase, code: safeCode(error) }; }
  finally {
    client?.release(); client = undefined;
    if (state.touched) {
      const cleanupSignal = AbortSignal.timeout(30000);
      containment.notProvisioned = false; containment.phase = "CLEANUP_CONNECT";
      try {
        client = await openOwner(cleanupSignal); await cleanup(client, approval, state, containment);
        const denied = await dispatch(credentials, cleanupSignal, "cleanup-denial", value => {
          if (diagnosticEvent("cleanupDenial", value)) return;
          if (exact(value, ["credentialDenied"])) {
            if (value.credentialDenied !== [fixed.runtimeRole, fixed.operatorRole][containment.credentialConnectionsDenied]) stop("CHILD_FAILED");
            containment.credentialConnectionsDenied += 1;
          } else recordBackend(approval, state.connections, value);
        });
        if (denied?.credentialConnectionsDenied !== 2) stop("CLEANUP_REQUIRED");
        containment.credentialConnectionsDenied = 2;
        containment.phase = "CLEANUP_COMPLETE";
      }
      catch (error) { cleanupFailure = { phase: containment.phase, code: safeCode(error) }; }
      finally { client?.release(); }
    }
    if (credentials) for (const credential of Object.values(credentials)) credential.password = credential.verifier = undefined;
  }
  const reason = cleanupFailure ? "CLEANUP_REQUIRED" : primaryFailure?.code;
  return { schemaVersion: "core-application-binding-result-v2", connectionMode: fixed.connectionMode, projectRef: fixed.projectRef, runId: approval.runId,
    status: reason ? "FAILED" : "PASSED_DB_BOOTSTRAP_ONLY", reason: reason ?? null,
    primaryFailure, cleanupFailure, progress: { phase: state.phase, provisioningAttempted: state.touched,
      provisioningCommitted: state.provisionCommitted, provisioningCommitUnknown: state.commitSent, proofDispatched: state.childDispatched },
    proof: proof ?? null, rows: rows ?? null, cleanup: containment,
    workerDiagnostics: { proof: workerDiagnostics.proof.snapshot(), cleanupDenial: workerDiagnostics.cleanupDenial.snapshot() },
    reconciliationRequired: state.commitSent || Boolean(reason && state.childDispatched) || reason === "COMMIT_OUTCOME_UNKNOWN" || reason === "CLEANUP_REQUIRED",
    recovery: reason === "CLEANUP_REQUIRED" ? "OWNER_DISABLE_BOTH_ROLES_CLEAR_PASSWORDS_RECONCILE_RUN_SESSIONS_AND_POOLER_CACHE" :
      containment.credentialsDisabled ? "NONE" : state.touched ? "OWNER_DISABLE_BOTH_ROLES_CLEAR_PASSWORDS_RECONCILE_RUN_SESSIONS_AND_POOLER_CACHE" : "NO_ROLE_CHANGE_ATTEMPTED",
    runOwnedBackends: state.connections, providerLoggingVerified: false, poolerCacheGuarantee: "NONE_BEYOND_RECORDED_DENIAL_ATTEMPTS", core05Accepted: false };
}

async function worker() {
  let pools;
  const diagnostics = createWorkerDiagnostics(value => writeSync(4, `${JSON.stringify(value)}\n`));
  const reply = await diagnosedReply(diagnostics, async step => {
    await step("HOST_GUARD", "NONE", checkHost);
    let packet = await step("PRIVATE_PACKET", "NONE", readRestrictedPacket);
    const approval = await step("SOURCE_APPROVAL", "NONE", () => validateApproval(packet.approvalText, packet.approvalHash, inspectBindingSource()));
    await step("POOL_SETUP", "NONE", () => {
      const { Pool } = requireTools("pg");
      pools = createRestrictedPools(Pool, approval, packet.credentials);
    });
    const controller = new AbortController();
    for (const pool of Object.values(pools)) pool.on("error", () => controller.abort());
    const recorded = [];
    const recordConnection = value => {
      recordBackend(approval, recorded, value);
      writeSync(4, `${JSON.stringify(value)}\n`);
    };
    let deniedCount = 0;
    const recordDenial = role => {
      if (role !== [fixed.runtimeRole, fixed.operatorRole][deniedCount++]) stop("CHILD_FAILED");
      writeSync(4, `${JSON.stringify({ credentialDenied: role })}\n`);
    };
    const phase = packet.phase;
    const proof = await step(phase === "proof" ? "RESTRICTED_PROOF" : "CREDENTIAL_DENIAL", "NONE", () => phase === "proof" ?
      proveRestricted(approval, pools, { signal: controller.signal, recordConnection, step }) :
      proveCredentialDenial(pools, { approval, recordConnection, recordDenial, step }));
    return step(phase === "proof" ? "PROOF_COMPLETE" : "DENIAL_COMPLETE", "NONE", () => { packet = undefined; return proof; });
  }, async step => {
    let failure;
    if (pools) for (const [name, pool] of Object.entries(pools)) {
      try { await step("POOL_CLOSE", name === "runtime" ? "RUNTIME" : "OPERATOR", () => bounded(() => pool.end(), 3000)); }
      catch (error) { failure ??= error; }
    }
    if (failure) throw failure;
  });
  process.stdout.write(`${JSON.stringify(reply)}\n`);
  return reply.status === "PASSED" ? 0 : 2;
}

export async function main(args = process.argv.slice(2)) {
  let claim; let pool; let ownerPassword; let approved; let report; let timer;
  const controller = new AbortController(); const cancel = () => controller.abort();
  try {
    if (args.length === 1 && args[0] === "--restricted-worker") return await worker();
    checkHost();
    if (args.length === 1 && args[0] === "--manifest") {
      process.stdout.write(`${JSON.stringify({ schemaVersion: "core-application-binding-source-v1", source: inspectBindingSource(), fixed, budgets, providerBudgets, caSha256, retainedContinuation, managedCalls: 0 })}\n`);
      return 0;
    }
    if (args.length !== 4 || args[0] !== "--approval-bundle" || args[2] !== "--approval-sha256") stop("ARGUMENTS_REQUIRED");
    const approvalText = readApprovalBundle(args[1]); const source = inspectBindingSource();
    approved = validateApproval(approvalText, args[3], source);
    claim = claimApproval(join(homedir(), ".imulab-application-binding-ledger"),
      { approvalRecordSha256: args[3], runId: approved.runId, sourceCommit: source.commit });
    ownerPassword = await readOwnerPassword();
    validateApproval(approvalText, args[3], inspectBindingSource());
    timer = setTimeout(cancel, 90000);
    for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, cancel);
    const { Pool } = requireTools("pg");
    pool = new Pool(poolOptions(approved, "postgres", ownerPassword));
    pool.on("error", cancel);
    report = await executeApproved(approved, { signal: controller.signal,
      openOwner: signal => checkedOwner(pool, approved, signal, cancel),
      dispatch: (credentials, signal, phase, recordConnection) => deliverRestricted(approvalText, args[3], credentials, signal, phase, recordConnection) });
    report.approvalSha256 = args[3]; report.source = approved.source;
    report.configurationSha256 = hash(JSON.stringify(approved.configuration));
    report.mappingSha256 = hash(JSON.stringify(approved.mapping));
    if (JSON.stringify(report).includes(ownerPassword)) stop("PROOF_FAILED");
  } catch (error) {
    report = { schemaVersion: "core-application-binding-result-v1", status: "FAILED", reason: safeCode(error), core05Accepted: false };
  } finally {
    clearTimeout(timer);
    for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.removeListener(signal, cancel);
    if (pool) try { await bounded(() => pool.end(), 3000); } catch {
      report.status = "FAILED"; report.reason = "CLEANUP_REQUIRED";
      report.finalizationFailure = { phase: "OWNER_POOL_CLOSE", code: "CLEANUP_REQUIRED" };
      report.reconciliationRequired = true;
    }
    ownerPassword = undefined;
  }
  let exitCode = report.status === "PASSED_DB_BOOTSTRAP_ONLY" ? 0 : 2;
  if (claim) try { recordOutcome(claim, { reportSha256: hash(`${JSON.stringify(report)}\n`), exitCode }); }
  catch {
    report.status = "FAILED"; report.reason = "LEDGER_FAILED";
    report.ledgerFailure = { phase: "OUTCOME_LEDGER", code: "LEDGER_FAILED" }; exitCode = 2;
  }
  process.stdout.write(`${JSON.stringify(report)}\n`);
  return exitCode;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(code => { process.exitCode = code; }).catch(() => {
    process.stdout.write('{"status":"FAILED","reason":"PROOF_FAILED","core05Accepted":false}\n'); process.exitCode = 2;
  });
}
