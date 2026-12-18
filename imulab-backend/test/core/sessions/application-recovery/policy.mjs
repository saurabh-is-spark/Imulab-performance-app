import { readFileSync, readdirSync, lstatSync, writeFileSync, openSync, closeSync, fsyncSync, constants } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { homedir } from "node:os";
import { inspectSource as inspectPrimary, fixed, hash, exact, uuid, oldRuns, configuration } from "../application-managed/policy.mjs";
import { root, cleanEnvironment } from "../application-install/binding-policy.mjs";
import { readApprovalBundle } from "../../platform-e1/launcher.mjs";
import { claimApproval, recordOutcome } from "../../platform-e1/approval-ledger.mjs";

export { fixed, hash, exact, uuid, configuration };
export const scope = "RESERVED_A_PROVIDER_RECOVERY_ONLY";
export const caps = Object.freeze({ workMs: 30000, https: 5, login: 1, jwks: 1, currentUser: 1, globalLogout: 1, denial: 1 });
export const primaryDirectory = join(homedir(), ".imulab-application-session-ledger");
export const recoveryDirectory = join(homedir(), ".imulab-application-recovery-ledger");
export const fail = reason => { throw Object.assign(new Error("Reserved-account recovery stopped safely."), { recoveryCode: reason }); };
export const reason = error => ["APPROVAL_INVALID", "SOURCE_MISMATCH", "PRIMARY_MISMATCH", "EVIDENCE_INVALID", "ALREADY_CLEAN", "DEADLINE",
  "DISPATCH_REFUSED", "INVALID_CREDENTIAL", "PROVIDER_UNCERTAIN", "RECOVERY_ALREADY_CONSUMED"].includes(error?.recoveryCode) ? error.recoveryCode : "PROVIDER_UNCERTAIN";
const digest = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const commit = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);

export function inspectSource() {
  const primary = inspectPrimary();
  execFileSync("/usr/bin/git", ["-C", root, "diff", "--exit-code", "7d168f55b2345e983e30c31cddcf6ac68c9c9d98", "--", "imulab-backend/test/core/sessions/application-managed"],
    { env: cleanEnvironment, timeout: 5000, stdio: "ignore" });
  const directory = new URL("./", import.meta.url);
  const files = readdirSync(directory).sort().map(name => {
    const location = new URL(name, directory); const stat = lstatSync(location);
    if (!stat.isFile() || stat.isSymbolicLink()) fail("SOURCE_MISMATCH");
    return [name, hash(readFileSync(location))];
  });
  return { ...primary, recoverySha256: hash(JSON.stringify(files)) };
}

export function validate(text, approvalHash, evidenceText, source, now = Date.now()) {
  if (typeof text !== "string" || Buffer.byteLength(text) > 32000 || hash(text) !== approvalHash ||
      typeof evidenceText !== "string" || Buffer.byteLength(evidenceText) > 16000) fail("APPROVAL_INVALID");
  let approval; let evidence;
  try { approval = JSON.parse(text); evidence = JSON.parse(evidenceText); } catch { fail("APPROVAL_INVALID"); }
  if (!exact(approval, ["schemaVersion", "scope", "runId", "issuedAtMs", "expiresAtMs", "source", "caps", "primary", "evidenceSha256", "approvedBy"]) ||
      approval.schemaVersion !== "core-application-recovery-approval-v1" || approval.scope !== scope || !uuid(approval.runId) || oldRuns.includes(approval.runId) ||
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
      !exact(evidence, ["schemaVersion", "primary", "projectRef", "externalSubject", "observedAtMs", "residualSessions", "childStopped", "runtimeContained",
        "hookDisabled", "reservedAOnly", "applicationStateSha256", "inventoryReceiptSha256", "settingsReceiptSha256", "observedBy"]) ||
      evidence.schemaVersion !== "core-application-recovery-evidence-v1" || JSON.stringify(evidence.primary) !== JSON.stringify(primary) ||
      evidence.projectRef !== fixed.projectRef || evidence.externalSubject !== fixed.externalSubject ||
      !Number.isSafeInteger(evidence.observedAtMs) || evidence.observedAtMs > approval.issuedAtMs || now - evidence.observedAtMs > 300000 ||
      !["childStopped", "runtimeContained", "hookDisabled", "reservedAOnly"].every(key => evidence[key] === true) ||
      !["applicationStateSha256", "inventoryReceiptSha256", "settingsReceiptSha256"].every(key => digest(evidence[key])) ||
      !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(evidence.observedBy) ||
      !Number.isSafeInteger(evidence.residualSessions) || evidence.residualSessions < 0) fail("EVIDENCE_INVALID");
  if (evidence.residualSessions === 0) fail("ALREADY_CLEAN");
  return { approval, evidence };
}

export function requireConsumedPrimary(primary, directory = primaryDirectory, observedAtMs = Date.now()) {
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
      retired.schemaVersion !== "core-application-managed-retirement-v1" || retired.scope !== "ONE_BOUND_A_APPLICATION_SESSION" ||
      retired.runId !== primary.runId || retired.approvalSha256 !== primary.approvalSha256 || retired.state !== "CONSUMED_NO_RETRY") fail("PRIMARY_MISMATCH");
  const outcomeFile = join(directory, `outcome-${primary.approvalSha256}.json`);
  let present = true;
  try { lstatSync(outcomeFile); } catch (error) { if (error.code === "ENOENT") present = false; else throw error; }
  if (primary.failure === "LOST_RECEIPT") { if (present) fail("PRIMARY_MISMATCH"); }
  else {
    if (!present) fail("PRIMARY_MISMATCH");
    const result = read(`outcome-${primary.approvalSha256}.json`);
    if (result.schemaVersion !== "core-e1-launcher-outcome-v1" || result.approvalRecordSha256 !== primary.approvalSha256 ||
        result.reportSha256 !== primary.resultSha256 || result.exitCode !== 2 ||
        !Number.isSafeInteger(result.recordedAtMs) || result.recordedAtMs > observedAtMs) fail("PRIMARY_MISMATCH");
  }
  try {
    execFileSync("/usr/bin/git", ["-C", root, "diff", "--exit-code", "7d168f55b2345e983e30c31cddcf6ac68c9c9d98", primary.sourceCommit, "--",
      "imulab-backend/src", "imulab-backend/package.json", "imulab-backend/package-lock.json", "imulab-backend/test/core/sessions/application-managed"],
    { env: cleanEnvironment, timeout: 5000, stdio: "ignore" });
  } catch { fail("PRIMARY_MISMATCH"); }
}

export function claim(approval, approvalHash, directory = recoveryDirectory) {
  let claimed;
  try {
    claimed = claimApproval(directory, { approvalRecordSha256: approvalHash, runId: approval.runId, sourceCommit: approval.source.commit });
    const descriptor = openSync(join(directory, `primary-${approval.primary.runId}.json`), constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    try {
      writeFileSync(descriptor, JSON.stringify({ schemaVersion: "core-application-recovery-retirement-v1",
        scope, runId: approval.runId, approvalSha256: approvalHash, primary: approval.primary, state: "CONSUMED_NO_RETRY" }));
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
