import { spawn } from "node:child_process";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { temporaryCredential } from "../application-install/binding-database.mjs";
import { checkedOwner, bounded } from "../application-install/application-binding.mjs";
import { validBackend } from "../application-install/binding-identity.mjs";
import { diagnosticClass } from "../application-install/binding-diagnostics.mjs";
import { poolOptions, requireTools, cleanEnvironment } from "../application-install/binding-policy.mjs";
import { createSocketDirectory, removeSocketDirectory } from "../application-managed/local-resources.mjs";
import { provisionRuntime, cleanupRuntime, measureRoundTrip } from "./database.mjs";
import { caps, fixed, configuration, fail, code, exact, uuid, stagingTarget, syntheticProfile } from "./policy.mjs";
import { expectedSteps, sameContent } from "./schedule.mjs";

const connectionClasses = new Map([["ENETUNREACH", "ENETUNREACH"], ["EHOSTUNREACH", "EHOSTUNREACH"], ["EAI_AGAIN", "EAI_AGAIN"]]);
const ownerErrorClass = error => {
  const category = connectionClasses.get(error?.code) ?? diagnosticClass(error);
  return category === "OTHER" && error instanceof Error && error.code === undefined &&
    error.message === "Connection terminated due to connection timeout" ? "DRIVER_CONNECTION_TIMEOUT" : category;
};

/** Same check as the pinned binding package, with the one connection limit the child also uses. */
export function recordBackend(records, value) {
  if (!validBackend(value)) fail("CHILD_FAILED");
  const existing = records.find(entry => entry.pid === value.pid && entry.backendStart === value.backendStart);
  if (existing) {
    if (existing.role !== value.role || existing.database !== value.database) fail("CHILD_FAILED");
    if (value.application !== "NOT_OBSERVED") existing.application = value.application;
    return;
  }
  if (records.length >= caps.childConnections) fail("CHILD_FAILED");
  records.push({ ...value });
}

const cleanups = ["UNVERIFIED_LOGIN_SIGNED_OUT", "RECONCILIATION_REQUIRED", "FAILURE_LOGOUT_OBSERVED", "ABSENT_APPLICATION_PROVIDER_DENIAL_OBSERVED", "PROVIDER_LOGOUT_OBSERVED_INDEPENDENT_INVENTORY_REQUIRED"];

function checkAthlete(evidence, key, projections) {
  if (!exact(evidence, ["signedAnchor", "projections", "steps", "cleanup", "failure"]) || !cleanups.includes(evidence.cleanup) ||
      evidence.failure !== null && code({ packageCode: evidence.failure }) !== evidence.failure ||
      !Array.isArray(evidence.steps) || evidence.steps.some((name, index) => name !== expectedSteps[key][index]) ||
      !Array.isArray(evidence.projections) || evidence.projections.length > projections) fail("CHILD_FAILED");
  if (evidence.signedAnchor !== null && (!exact(evidence.signedAnchor, ["sessionId", "startedAtMs", "tokenExpiresAtMs"]) || !uuid(evidence.signedAnchor.sessionId) ||
      ![evidence.signedAnchor.startedAtMs, evidence.signedAnchor.tokenExpiresAtMs].every(Number.isSafeInteger))) fail("CHILD_FAILED");
  for (const projection of evidence.projections) if (!exact(projection, ["beforeNow", "beforeActivity", "expectedExpiry", "receivedExpiry", "durableAnchor", "durableActivity"]) ||
      Object.values(projection).some(entry => !Number.isSafeInteger(entry) || entry < 0) || projection.expectedExpiry !== projection.receivedExpiry) fail("CHILD_FAILED");
  if (!evidence.failure && (!evidence.signedAnchor || evidence.projections.length !== projections || evidence.steps.length !== expectedSteps[key].length ||
      evidence.cleanup !== "PROVIDER_LOGOUT_OBSERVED_INDEPENDENT_INVENTORY_REQUIRED" ||
      evidence.projections.some(projection => projection.durableAnchor !== evidence.signedAnchor.startedAtMs ||
        projection.beforeNow >= projection.expectedExpiry || projection.beforeActivity > projection.beforeNow || projection.durableActivity < projection.beforeActivity))) fail("CHILD_FAILED");
}

export function receipt(bytes, secrets = []) {
  if (bytes.length > 12000 || secrets.some(secret => secret && bytes.includes(secret))) fail("CHILD_FAILED");
  let value; try { value = JSON.parse(bytes.toString("utf8")); } catch { fail("CHILD_FAILED"); }
  if (!exact(value, ["schemaVersion", "evidence", "dispatch", "poolsClosed"]) || value.schemaVersion !== "profile-operation2-child-v1" || value.poolsClosed !== true ||
      !exact(value.dispatch, ["https", "login", "jwks", "user", "logout", "sql", "connections", "http"]) ||
      Object.entries(value.dispatch).some(([key, count]) => !Number.isInteger(count) || count < 0 || count > caps[key]) ||
      value.dispatch.sql > caps.childSql || value.dispatch.connections > caps.childConnections ||
      value.dispatch.https !== value.dispatch.login + value.dispatch.jwks + value.dispatch.user + value.dispatch.logout) fail("CHILD_FAILED");
  const evidence = value.evidence;
  if (!exact(evidence, ["a", "b", "failure"]) || evidence.failure !== null && code({ packageCode: evidence.failure }) !== evidence.failure) fail("CHILD_FAILED");
  checkAthlete(evidence.a, "a", 2);
  if (evidence.b !== null) checkAthlete(evidence.b, "b", 1);
  if (evidence.a.failure && evidence.b !== null) fail("CHILD_FAILED");
  if (!evidence.failure && (evidence.a.failure || !evidence.b || evidence.b.failure || value.dispatch.login !== 2 || value.dispatch.logout !== 2 || value.dispatch.http !== 18)) fail("CHILD_FAILED");
  return value;
}

/** The owner's independent view after cleanup must agree with what the schedule claims it did. */
export function finalStateMatches(final, baseline, runId) {
  if (!exact(final, ["a", "b"])) return false;
  return [["a", "A"], ["b", "B"]].every(([key, label]) => {
    const row = final[key]; const before = baseline[key];
    return row.profile_revision === before.profileRevision + 1 && sameContent(row.profile, syntheticProfile(label, runId)) &&
      row.sessions === before.sessions + 1 && row.active === before.active && row.provider_sessions === 0 && row.fence > before.fence;
  });
}

// Detached, so the terminal's Ctrl-C reaches only the parent, which then asks the child to stop and log out.
export async function deliver(packet, signal, state, approval, total, cancelled) {
  const child = spawn(process.execPath, [fileURLToPath(new URL("worker.mjs", import.meta.url))],
    { env: cleanEnvironment, detached: true, stdio: ["ignore", "pipe", "ignore", "pipe", "pipe", "pipe"] });
  return exchangeChild(child, packet, signal, state, approval, total, { cancelled });
}

export async function exchangeChild(child, packet, signal, state, approval, total, { cancelled, graceMs = caps.providerCleanupMs } = {}) {
  const bytes = Buffer.from(JSON.stringify(packet));
  state.childStopped = false;
  const output = []; let size = 0; let telemetry = ""; let telemetrySize = 0; let invalid = false;
  const kill = () => child.kill("SIGKILL");
  const exited = new Promise((resolve, reject) => {
    child.once("error", reject); child.once("close", status => { state.childStopped = true; resolve(status); });
  });
  child.stdout.on("data", chunk => { size += chunk.length; if (size > 12000) { invalid = true; kill(); } else output.push(chunk); });
  child.stdio[4].on("data", chunk => {
    telemetrySize += chunk.length; telemetry += chunk.toString("utf8");
    if (telemetrySize > 8192) { invalid = true; kill(); return; }
    while (telemetry.includes("\n")) {
      const boundary = telemetry.indexOf("\n"); const line = telemetry.slice(0, boundary); telemetry = telemetry.slice(boundary + 1);
      try { recordBackend(state.connections, JSON.parse(line)); } catch { invalid = true; kill(); }
    }
  });
  child.stdio[3].on("error", kill); child.stdio[4].on("error", kill); child.stdio[5]?.on("error", () => {});
  let graceTimer;
  const stopChild = () => { child.stdio[5]?.end(); graceTimer = setTimeout(kill, graceMs); };
  if (cancelled?.aborted) stopChild(); else cancelled?.addEventListener("abort", stopChild, { once: true });
  try {
    if (bytes.length > 65536) fail("APPROVAL_INVALID");
    child.stdio[3].end(bytes, () => bytes.fill(0));
    const status = await bounded(() => exited, packet.remainingMs, signal, kill);
    if (invalid || telemetry || status !== 0) fail("CHILD_FAILED");
    return receipt(Buffer.concat(output), [packet.runtimePassword, packet.passwordA, packet.passwordB]);
  } finally {
    clearTimeout(graceTimer); cancelled?.removeEventListener("abort", stopChild);
    kill(); await bounded(() => exited, 1000, total).catch(() => {});
    child.stdio[3].destroy(); child.stdio[5]?.destroy();
    bytes.fill(0); output.forEach(chunk => chunk.fill(0));
  }
}

export async function credentialDenial(pool, signal) {
  const pending = pool.connect();
  let acquired = false;
  try {
    const client = await bounded(() => pending, 5000, signal);
    acquired = true; client.release(true); fail("CLEANUP_REQUIRED");
  } catch (error) {
    if (!acquired) pending.then(client => client.release(true), () => {});
    if (!["28P01", "28000"].includes(error?.code)) throw error;
    return true;
  } finally { await bounded(() => pool.end(), 1000, signal); }
}

export function workCancellation(emitter = process) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  for (const name of signals) emitter.on(name, cancel);
  return { signal: controller.signal, dispose() { for (const name of signals) emitter.removeListener(name, cancel); } };
}

export async function execute(approval, approvalText, approvalHash, credentials) {
  approval.configuration = configuration();
  const state = { touched: false, commitUnknown: false, connections: [], passwordClearedAcknowledged: false, childStopped: true };
  const generated = temporaryCredential();
  const { Pool } = requireTools("pg");
  let owner; let ownerPool; let directory; let primary = null; let cleanup = null; let proof = null; let ownerSql = 0; let ownerConnections = 0;
  const ownerDiagnostics = { work: null, cleanup: null };
  let denial = false; let socketRemoved = true;
  const cancellation = workCancellation();
  const started = performance.now(); const workTimeout = AbortSignal.timeout(caps.workMs); const work = AbortSignal.any([cancellation.signal, workTimeout]);
  let roundTripMs = null;
  const total = AbortSignal.timeout(caps.workMs + caps.cleanupMs);
  const open = async (signal, lane) => {
    ownerConnections += 1;
    let stage = "POOL_SETUP";
    try {
      ownerPool = new Pool(poolOptions(approval, "postgres", credentials.ownerPassword)); ownerPool.on("error", () => {});
      stage = "ACQUIRE_OR_SOCKET_VERIFY";
      const client = await checkedOwner(ownerPool, approval, signal);
      let queries = 0;
      return { release: client.release, query(sql, values) {
        if (queries >= 40) fail("BUDGET_EXHAUSTED");
        queries += 1; ownerSql += 1; return client.query(sql, values);
      } };
    } catch (error) {
      ownerDiagnostics[lane] ??= { stage, errorClass: ownerErrorClass(error) };
      throw error;
    }
  };
  const closeOwner = async () => {
    owner?.release(); owner = undefined;
    if (ownerPool) await bounded(() => ownerPool.end(), 1000, total).catch(error => {
      cleanup = "CLEANUP_REQUIRED";
      ownerDiagnostics.cleanup ??= { stage: "POOL_CLOSE", errorClass: ownerErrorClass(error) };
    });
    ownerPool = undefined;
  };
  try {
    owner = await open(work, "work");
    roundTripMs = await measureRoundTrip(owner, caps.roundTripMs);
    await provisionRuntime(owner, generated, state, stagingTarget, approval.baseline); await closeOwner();
    directory = createSocketDirectory(); socketRemoved = false;
    proof = await deliver({ approvalText, approvalHash, runtimePassword: generated.password, passwordA: credentials.passwordA, passwordB: credentials.passwordB,
      directory, remainingMs: Math.floor(caps.workMs - (performance.now() - started)) }, workTimeout, state, approval, total, cancellation.signal);
    if (proof.evidence.failure) fail(proof.evidence.failure);
  } catch (error) { primary = code(error); }
  finally {
    await closeOwner();
    if (state.touched) {
      const signal = AbortSignal.any([total, AbortSignal.timeout(caps.cleanupMs)]);
      // Retried until the window ends: a dropped connection is the likeliest failure here, and leaving the login enabled is the worst result.
      cleanup = "CLEANUP_REQUIRED";
      while (cleanup && !signal.aborted) {
        try {
          owner = await open(signal, "cleanup"); await cleanupRuntime(owner, state, stagingTarget);
          const pool = new Pool(poolOptions(approval, fixed.runtimeRole, generated.password)); pool.on("error", () => {});
          ownerConnections += 1;
          denial = await credentialDenial(pool, signal);
          cleanup = null;
        } catch (error) { cleanup = code(error); }
        finally { await closeOwner(); }
        if (cleanup) await bounded(() => new Promise(resolve => { setTimeout(resolve, 2000); }), 2000, signal).catch(() => {});
      }
    }
    if (directory) try { removeSocketDirectory(directory); socketRemoved = true; } catch { cleanup = "CLEANUP_REQUIRED"; }
    if (!state.childStopped || performance.now() - started >= caps.workMs + caps.cleanupMs) cleanup = "CLEANUP_REQUIRED";
    if (cancellation.signal.aborted) primary = "CANCELLED";
    credentials.ownerPassword = credentials.passwordA = credentials.passwordB = generated.password = generated.verifier = undefined;
    cancellation.dispose();
  }
  const finalVerified = state.final ? finalStateMatches(state.final, approval.baseline, approval.runId) : false;
  const final = state.final ? Object.fromEntries(Object.entries(state.final).map(([key, { profile, ...counts }]) => [key, counts])) : null;
  return { schemaVersion: "profile-operation2-result-v1", runId: approval.runId,
    status: !primary && !cleanup && denial && finalVerified ? "OBSERVED_PENDING_OPERATOR" : "FAILED_RECONCILE",
    primary, cleanup, proof, roundTripMs, ownerSql, ownerConnections, ownerDiagnostics, childStopped: state.childStopped, socketRemoved,
    runtimeCredentialDenied: denial, passwordClearedAcknowledged: state.passwordClearedAcknowledged,
    retainedBinding: state.retained ?? null, retainedBindingVerified: state.retainedVerified === true, final, finalVerified,
    provisioningCommitUnknown: state.commitUnknown, hookDisabled: "OPERATOR_RECEIPT_REQUIRED", operatorRoleChanged: false, profileAccepted: false };
}
