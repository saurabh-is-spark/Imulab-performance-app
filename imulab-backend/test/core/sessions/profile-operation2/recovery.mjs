import https from "node:https";
import { readFileSync, readdirSync, lstatSync, writeFileSync, openSync, closeSync, fsyncSync, constants } from "node:fs";
import { checkServerIdentity, rootCertificates } from "node:tls";
import { join } from "node:path";
import { homedir } from "node:os";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";
import { decodeProtectedHeader } from "jose";
import { createSupabaseProvider } from "../../../../src/auth/supabaseProvider.mjs";
import { verifyProbeJwt } from "../../platform-e1/probe.mjs";
import { checkHost, readApprovalBundle } from "../../platform-e1/launcher.mjs";
import { claimApproval, recordOutcome } from "../../platform-e1/approval-ledger.mjs";
import { inspectSource as inspectPrimary, fixed, hash, exact, uuid, oldRuns, configuration, athletes, ledgerDirectory, scope as primaryScope } from "./policy.mjs";
import { providerLogin } from "./dispatch.mjs";
import { workCancellation } from "./execute.mjs";
import { readRecoveryPassword } from "./terminal-input.mjs";

export const scope = "ONE_ATHLETE_PROVIDER_RECOVERY_ONLY";
export const caps = Object.freeze({ workMs: 30000, https: 5, login: 1, jwks: 1, currentUser: 1, globalLogout: 1, denial: 1 });
export const recoveryDirectory = join(homedir(), ".imulab-profile-operation2-recovery-ledger");
export const fail = reason => { throw Object.assign(new Error("Athlete recovery stopped safely."), { recoveryCode: reason }); };
export const reason = error => ["APPROVAL_INVALID", "SOURCE_MISMATCH", "PRIMARY_MISMATCH", "EVIDENCE_INVALID", "ALREADY_CLEAN", "DEADLINE",
  "DISPATCH_REFUSED", "INVALID_CREDENTIAL", "PROVIDER_UNCERTAIN", "RECOVERY_ALREADY_CONSUMED"].includes(error?.recoveryCode) ? error.recoveryCode : "PROVIDER_UNCERTAIN";
const digest = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const commit = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const sequence = Object.freeze(["POST /auth/v1/token?grant_type=password", "GET /auth/v1/.well-known/jwks.json",
  "GET /auth/v1/user", "POST /auth/v1/logout?scope=global", "GET /auth/v1/user"]);

// The package digest covers this file, so recovery is pinned with it. The commit may be later than the failed run, because the failure record gets committed first.
export const inspectSource = inspectPrimary;

export function validate(text, approvalHash, evidenceText, source, now = Date.now()) {
  if (typeof text !== "string" || Buffer.byteLength(text) > 32000 || hash(text) !== approvalHash ||
      typeof evidenceText !== "string" || Buffer.byteLength(evidenceText) > 16000) fail("APPROVAL_INVALID");
  let approval; let evidence;
  try { approval = JSON.parse(text); evidence = JSON.parse(evidenceText); } catch { fail("APPROVAL_INVALID"); }
  if (!exact(approval, ["schemaVersion", "scope", "runId", "athlete", "issuedAtMs", "expiresAtMs", "source", "caps", "primary", "evidenceSha256", "approvedBy"]) ||
      approval.schemaVersion !== "profile-operation2-recovery-approval-v1" || approval.scope !== scope || !uuid(approval.runId) || oldRuns.includes(approval.runId) ||
      !["a", "b"].includes(approval.athlete) ||
      !Number.isSafeInteger(approval.issuedAtMs) || !Number.isSafeInteger(approval.expiresAtMs) || approval.issuedAtMs > now ||
      approval.expiresAtMs - approval.issuedAtMs > 900000 || approval.expiresAtMs <= now + caps.workMs ||
      JSON.stringify(approval.caps) !== JSON.stringify(caps) || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(approval.approvedBy)) fail("APPROVAL_INVALID");
  if (!exact(approval.source, Object.keys(source)) || Object.keys(source).some(key => source[key] !== approval.source[key])) fail("SOURCE_MISMATCH");
  const primary = approval.primary;
  if (!exact(primary, ["runId", "sourceCommit", "approvalSha256", "failure", "resultSha256"]) || !uuid(primary.runId) || oldRuns.includes(primary.runId) ||
      primary.runId === approval.runId || !commit(primary.sourceCommit) || !digest(primary.approvalSha256) || primary.approvalSha256 === approvalHash ||
      !["FAILED_RECONCILE", "LOST_RECEIPT"].includes(primary.failure) ||
      (primary.failure === "FAILED_RECONCILE" ? !digest(primary.resultSha256) : primary.resultSha256 !== null)) fail("PRIMARY_MISMATCH");
  if (!digest(approval.evidenceSha256) || hash(evidenceText) !== approval.evidenceSha256 ||
      !exact(evidence, ["schemaVersion", "primary", "projectRef", "athlete", "externalSubject", "observedAtMs", "residualSessions", "childStopped", "runtimeContained",
        "hookDisabled", "applicationStateSha256", "inventoryReceiptSha256", "settingsReceiptSha256", "observedBy"]) ||
      evidence.schemaVersion !== "profile-operation2-recovery-evidence-v1" || JSON.stringify(evidence.primary) !== JSON.stringify(primary) ||
      evidence.projectRef !== fixed.projectRef || evidence.athlete !== approval.athlete || evidence.externalSubject !== athletes[approval.athlete].externalSubject ||
      !Number.isSafeInteger(evidence.observedAtMs) || evidence.observedAtMs > approval.issuedAtMs || now - evidence.observedAtMs > 900000 ||
      !["childStopped", "runtimeContained", "hookDisabled"].every(key => evidence[key] === true) ||
      !["applicationStateSha256", "inventoryReceiptSha256", "settingsReceiptSha256"].every(key => digest(evidence[key])) ||
      !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(evidence.observedBy) ||
      !Number.isSafeInteger(evidence.residualSessions) || evidence.residualSessions < 0) fail("EVIDENCE_INVALID");
  if (evidence.residualSessions === 0) fail("ALREADY_CLEAN");
  return { approval, evidence };
}

export function requireConsumedPrimary(primary, directory = ledgerDirectory, observedAtMs = Date.now()) {
  const stat = lstatSync(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink() || stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0) fail("PRIMARY_MISMATCH");
  const read = name => JSON.parse(readApprovalBundle(join(directory, name)));
  for (const name of [`run-${primary.runId}.json`, `approval-${primary.approvalSha256}.json`]) {
    const claim = read(name);
    if (!exact(claim, ["schemaVersion", "approvalRecordSha256", "runId", "sourceCommit", "claimedAtMs", "state"]) ||
        claim.schemaVersion !== "core-e1-approval-claim-v1" || claim.state !== "CONSUMED_NO_AUTOMATIC_RETRY" ||
        claim.runId !== primary.runId || claim.sourceCommit !== primary.sourceCommit || claim.approvalRecordSha256 !== primary.approvalSha256 ||
        !Number.isSafeInteger(claim.claimedAtMs) || claim.claimedAtMs < 0 || claim.claimedAtMs > observedAtMs) fail("PRIMARY_MISMATCH");
  }
  const retired = read(`retired-${primary.runId}.json`);
  if (!exact(retired, ["schemaVersion", "scope", "runId", "approvalSha256", "state"]) ||
      retired.schemaVersion !== "profile-operation2-retirement-v1" || retired.scope !== primaryScope ||
      retired.runId !== primary.runId || retired.approvalSha256 !== primary.approvalSha256 || retired.state !== "CONSUMED_NO_RETRY") fail("PRIMARY_MISMATCH");
  let present = true;
  try { lstatSync(join(directory, `outcome-${primary.approvalSha256}.json`)); } catch (error) { if (error.code === "ENOENT") present = false; else throw error; }
  if (primary.failure === "LOST_RECEIPT") { if (present) fail("PRIMARY_MISMATCH"); }
  else {
    if (!present) fail("PRIMARY_MISMATCH");
    const result = read(`outcome-${primary.approvalSha256}.json`);
    if (result.schemaVersion !== "core-e1-launcher-outcome-v1" || result.approvalRecordSha256 !== primary.approvalSha256 ||
        result.reportSha256 !== primary.resultSha256 || result.exitCode !== 2 ||
        !Number.isSafeInteger(result.recordedAtMs) || result.recordedAtMs > observedAtMs) fail("PRIMARY_MISMATCH");
  }
}

export function claim(approval, approvalHash, directory = recoveryDirectory) {
  let claimed;
  try {
    claimed = claimApproval(directory, { approvalRecordSha256: approvalHash, runId: approval.runId, sourceCommit: approval.source.commit });
    const descriptor = openSync(join(directory, `primary-${approval.primary.runId}-${approval.athlete}.json`), constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    try {
      writeFileSync(descriptor, JSON.stringify({ schemaVersion: "profile-operation2-recovery-retirement-v1",
        scope, runId: approval.runId, athlete: approval.athlete, approvalSha256: approvalHash, primary: approval.primary, state: "CONSUMED_NO_RETRY" }));
      fsyncSync(descriptor);
    } finally { closeSync(descriptor); }
    const parent = openSync(directory, constants.O_RDONLY | constants.O_NOFOLLOW);
    try { fsyncSync(parent); } finally { closeSync(parent); }
  } catch { fail("RECOVERY_ALREADY_CONSUMED"); }
  return claimed;
}
export function outcome(claimed, report) {
  recordOutcome(claimed, { reportSha256: hash(JSON.stringify(report)), exitCode: report.status === "SIGNOUT_OBSERVED_PENDING_INVENTORY" ? 0 : 2 });
}

export function guard(signal, expiresAtMs, now = () => performance.now()) {
  const deadline = now() + caps.workMs; const original = https.request;
  let calls = 0;
  const live = () => { if (signal.aborted || now() >= deadline || Date.now() >= expiresAtMs) fail("DEADLINE"); };
  const request = function (options, callback) {
    live();
    if (calls >= caps.https || !options || `${options.method} ${options.path}` !== sequence[calls] ||
        options.protocol !== "https:" || options.hostname !== `${fixed.projectRef}.supabase.co` || options.servername !== options.hostname ||
        options.port !== 443 || options.agent !== false || options.rejectUnauthorized !== true || options.minVersion !== "TLSv1.2") fail("DISPATCH_REFUSED");
    calls += 1;
    return original.call(this, options, callback);
  };
  https.request = request;
  return { live, calls: () => calls, restore() { if (https.request !== request) fail("DISPATCH_REFUSED"); https.request = original; } };
}

async function request(path, token, signal) {
  const config = configuration();
  return new Promise((resolve, reject) => {
    const buffer = Buffer.alloc(65536); let size = 0; let outgoing; let incoming; let finished = false;
    const finish = (error, result) => {
      if (finished) return;
      finished = true; buffer.fill(0);
      if (error) { incoming?.destroy(); outgoing?.destroy(); reject(error); } else resolve(result);
    };
    const unavailable = () => finish(Object.assign(new Error("Recovery provider unavailable."), { recoveryCode: "PROVIDER_UNCERTAIN" }));
    try {
      outgoing = https.request({ protocol: "https:", hostname: `${fixed.projectRef}.supabase.co`, servername: `${fixed.projectRef}.supabase.co`, port: 443,
        path, method: token ? "POST" : "GET", agent: false, rejectUnauthorized: true, checkServerIdentity, ca: rootCertificates,
        minVersion: "TLSv1.2", maxHeaderSize: 16384, signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
        headers: { apikey: config.publishableKey, Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } }, response => {
        incoming = response;
        incoming.on("error", unavailable); incoming.on("aborted", unavailable);
        if (incoming.statusCode !== (token ? 204 : 200) || incoming.headers["content-encoding"] && incoming.headers["content-encoding"] !== "identity") { unavailable(); return; }
        const length = incoming.headers["content-length"];
        if (length !== undefined && (!/^[0-9]+$/.test(length) || Number(length) > buffer.length)) { unavailable(); return; }
        incoming.on("data", chunk => {
          if (finished) return;
          if (!Buffer.isBuffer(chunk) || chunk.length > buffer.length - size) { unavailable(); return; }
          buffer.set(chunk, size); size += chunk.length;
        });
        incoming.once("end", () => {
          if (finished) return;
          try {
            if (length !== undefined && Number(length) !== size || token && size !== 0) fail("PROVIDER_UNCERTAIN");
            if (!token && !/^application\/json(?:\s*;|$)/i.test(incoming.headers["content-type"] ?? "")) fail("PROVIDER_UNCERTAIN");
            finish(null, token ? null : JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, size))));
          } catch { unavailable(); }
        });
      });
      outgoing.on("error", unavailable); outgoing.end();
    } catch { unavailable(); }
  });
}

export function verifyRecoveryToken(token, jwks, externalSubject, nowMs = Date.now()) {
  try {
    const header = decodeProtectedHeader(token);
    if (!header.kid || ["jku", "x5u", "jwk", "x5c", "crit", "b64"].some(key => Object.hasOwn(header, key)) ||
        !Array.isArray(jwks?.keys) || !jwks.keys.length || jwks.keys.length > 16 ||
        new Set(jwks.keys.map(key => key?.kid)).size !== jwks.keys.length ||
        jwks.keys.some(key => !key || key.kty !== "EC" || key.crv !== "P-256" || key.alg !== "ES256" ||
          key.use !== undefined && key.use !== "sig" || Object.hasOwn(key, "d") ||
          key.ext !== undefined && typeof key.ext !== "boolean" ||
          typeof key.kid !== "string" || !key.kid || key.kid.length > 128 || !/^[A-Za-z0-9_-]{43}$/.test(key.x ?? "") || !/^[A-Za-z0-9_-]{43}$/.test(key.y ?? "") ||
          key.key_ops !== undefined && (!Array.isArray(key.key_ops) || key.key_ops.length !== 1 || key.key_ops[0] !== "verify"))) fail("INVALID_CREDENTIAL");
    const claims = verifyProbeJwt(token, jwks, externalSubject, fixed.issuer, nowMs);
    if (!uuid(claims.session_id) || claims.iat < 0 || !Number.isSafeInteger(claims.iat * 1000) ||
        !Number.isSafeInteger(claims.exp * 1000) || !Number.isSafeInteger(nowMs) || nowMs < 0) fail("INVALID_CREDENTIAL");
    return { sessionId: claims.session_id, expiresAtMs: claims.exp * 1000 };
  } catch { fail("INVALID_CREDENTIAL"); }
}

export async function recover(athlete, password, expiresAtMs) {
  const cancellation = workCancellation();
  const signal = AbortSignal.any([cancellation.signal, AbortSignal.timeout(caps.workMs)]);
  const budget = guard(signal, expiresAtMs);
  let token;
  const report = { schemaVersion: "profile-operation2-recovery-result-v1", athlete: athlete.label, status: "FAILED_RECONCILE", phase: "LOGIN", reason: null,
    dispatches: 0, signatureVerified: false, onlineSubjectVerified: false, globalLogoutAcknowledged: false, formerCredentialDenied: false,
    providerSessionsAbsent: "INDEPENDENT_INVENTORY_REQUIRED", cryptographicJwtExpiry: "UNCHANGED", primaryFailurePreserved: true };
  try {
    const config = configuration();
    if (typeof password !== "string" || password.length < 12 || password.length > 1024) fail("INVALID_CREDENTIAL");
    token = await providerLogin(config, athlete, password, signal); password = undefined;
    budget.live(); report.phase = "SIGNATURE";
    const jwks = await request("/auth/v1/.well-known/jwks.json", null, signal);
    verifyRecoveryToken(token, jwks, athlete.externalSubject); report.signatureVerified = true;
    budget.live(); report.phase = "SUBJECT";
    const provider = createSupabaseProvider({ projectRef: fixed.projectRef, issuer: fixed.issuer, jwksUrl: `${fixed.issuer}/.well-known/jwks.json`,
      publishableKey: config.publishableKey, budgets: config.providerBudgets }).provider;
    const online = await provider.check(token, { signal });
    if (online.status !== "valid" || online.subject !== athlete.externalSubject) fail("INVALID_CREDENTIAL");
    report.onlineSubjectVerified = true;
    budget.live(); report.phase = "GLOBAL_LOGOUT";
    await request("/auth/v1/logout?scope=global", token, signal); report.globalLogoutAcknowledged = true;
    budget.live(); report.phase = "DENIAL";
    if ((await provider.check(token, { signal })).status !== "invalid") fail("PROVIDER_UNCERTAIN");
    budget.live(); report.formerCredentialDenied = true; report.phase = "COMPLETE"; report.status = "SIGNOUT_OBSERVED_PENDING_INVENTORY";
  } catch (error) { report.reason = reason(error); }
  finally { report.dispatches = budget.calls(); token = password = undefined; budget.restore(); cancellation.dispose(); }
  return report;
}

export async function main(args = process.argv.slice(2)) {
  let claimed; let password;
  try {
    checkHost();
    if (args.length !== 6 || args[0] !== "--approval-bundle" || args[2] !== "--approval-sha256" || args[4] !== "--evidence-bundle") throw new Error();
    const text = readApprovalBundle(args[1]); const approvalHash = args[3]; const evidenceText = readApprovalBundle(args[5]);
    const { approval, evidence } = validate(text, approvalHash, evidenceText, inspectSource());
    requireConsumedPrimary(approval.primary, undefined, evidence.observedAtMs);
    if (!process.stdin.isTTY || !process.stderr.isTTY) throw new Error();
    claimed = claim(approval, approvalHash);
    const athlete = athletes[approval.athlete];
    password = await readRecoveryPassword(athlete.label);
    validate(text, approvalHash, evidenceText, inspectSource()); requireConsumedPrimary(approval.primary, undefined, evidence.observedAtMs);
    const observed = await recover(athlete, password, Math.min(approval.expiresAtMs, evidence.observedAtMs + 900000));
    const report = { ...observed, runId: approval.runId, primary: approval.primary, evidenceSha256: approval.evidenceSha256 };
    outcome(claimed, report); process.stdout.write(`${JSON.stringify(report)}\n`);
    return report.status === "SIGNOUT_OBSERVED_PENDING_INVENTORY" ? 0 : 2;
  } catch (error) {
    const report = { schemaVersion: "profile-operation2-recovery-blocked-v1", status: "FAILED_RECONCILE", reason: reason(error),
      providerSessionsAbsent: "INDEPENDENT_INVENTORY_REQUIRED", primaryFailurePreserved: true };
    if (claimed) try { outcome(claimed, report); } catch {}
    process.stdout.write(`${JSON.stringify(report)}\n`); return 2;
  } finally { password = undefined; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
