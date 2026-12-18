import { readFileSync, readdirSync, lstatSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { homedir } from "node:os";
import { claimApproval, recordOutcome } from "../../platform-e1/approval-ledger.mjs";
import { inspectBindingSource, root, fixed, hash, exact, uuid, cleanEnvironment, caSha256 } from "../application-install/binding-policy.mjs";

export { fixed, hash, exact, uuid };
export const scope = "ONE_BOUND_A_APPLICATION_SESSION";
export const email = "e1-athlete-a-20261010-v2@imulab.invalid";
export const caps = Object.freeze({ workMs: 90000, cleanupMs: 30000, providerCleanupMs: 15000,
  https: 26, login: 1, jwks: 4, user: 20, logout: 1, sql: 600, connections: 12, http: 6 });
export const oldRuns = Object.freeze(["da5ba51b-315b-48d6-8832-681c31b60c2a", "538e1270-6073-46e6-80e9-cfd44a9598d7",
  "5ab11197-73b8-4dff-8ea2-5f3954b9a302", "b872dc81-b0a9-4bfb-8dda-25a6db144882", "079e261b-2a44-42cc-bc3d-57411937e1df"]);
export const fail = code => { throw Object.assign(new Error("Managed application check stopped safely."), { packageCode: code }); };
export const code = error => ["APPROVAL_INVALID", "SOURCE_MISMATCH", "DEADLINE", "BUDGET_EXHAUSTED", "TARGET_MISMATCH", "CLEANUP_REQUIRED",
  "PROOF_FAILED", "INPUT_CANCELLED", "CHILD_FAILED", "RECONCILIATION_REQUIRED"].includes(error?.packageCode) ? error.packageCode : "PROOF_FAILED";

export function configuration() {
  const saved = JSON.parse(readFileSync(join(root, "docs/technical-lead/sprint/evidence/core05-application-staging/direct-approval-20261012.json"), "utf8")).configuration;
  if (hash(JSON.stringify(saved)) !== "202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873" ||
      hash(saved.caPem) !== caSha256 || hash(saved.publishableKey) !== "7eb2294269581dd0909ecd35999ead6d953f2ac1d2621bfa9e403be65cefe3d9") fail("SOURCE_MISMATCH");
  return saved;
}

export function inspectSource() {
  const source = inspectBindingSource();
  execFileSync("/usr/bin/git", ["-C", root, "merge-base", "--is-ancestor", "ed1ef4b", "HEAD"],
    { env: cleanEnvironment, timeout: 5000, stdio: "ignore" });
  execFileSync("/usr/bin/git", ["-C", root, "diff", "--exit-code", "ed1ef4b", "--", "imulab-backend/src", "imulab-backend/package.json", "imulab-backend/package-lock.json"],
    { env: cleanEnvironment, timeout: 5000, stdio: "ignore" });
  const directory = new URL("./", import.meta.url);
  const files = readdirSync(directory).sort().map(name => {
    const location = new URL(name, directory);
    if (!lstatSync(location).isFile() || lstatSync(location).isSymbolicLink()) fail("SOURCE_MISMATCH");
    return [name, hash(readFileSync(location))];
  });
  return { ...source, packageSha256: hash(JSON.stringify(files)), configurationSha256: hash(JSON.stringify(configuration())),
    contractSha256: hash(readFileSync(new URL("../APPLICATION-HTTP-CONTRACT.md", import.meta.url))) };
}

export function validate(text, digest, source, now = Date.now()) {
  if (typeof text !== "string" || Buffer.byteLength(text) > 32000 || hash(text) !== digest) fail("APPROVAL_INVALID");
  let approval; try { approval = JSON.parse(text); } catch { fail("APPROVAL_INVALID"); }
  if (!exact(approval, ["schemaVersion", "scope", "runId", "issuedAtMs", "expiresAtMs", "source", "caps", "operator"]) ||
      approval.schemaVersion !== "core-application-managed-approval-v1" || approval.scope !== scope || !uuid(approval.runId) || oldRuns.includes(approval.runId) ||
      !Number.isSafeInteger(approval.issuedAtMs) || !Number.isSafeInteger(approval.expiresAtMs) || approval.issuedAtMs > now ||
      approval.expiresAtMs - approval.issuedAtMs > 900000 || approval.expiresAtMs <= now + 120000 ||
      JSON.stringify(approval.caps) !== JSON.stringify(caps)) fail("APPROVAL_INVALID");
  if (!exact(approval.source, Object.keys(source)) || Object.keys(source).some(key => source[key] !== approval.source[key])) fail("SOURCE_MISMATCH");
  const operator = approval.operator;
  if (!exact(operator, ["projectRef", "hookBodySha256", "evidenceSha256", "observedAtMs", "hookEnabled", "baselineEmpty", "safeguardsVerified", "cleanupReady", "approvedBy"]) ||
      operator.projectRef !== fixed.projectRef || operator.hookBodySha256 !== fixed.hookBodySha256 ||
      !/^[a-f0-9]{64}$/.test(operator.evidenceSha256) || !Number.isSafeInteger(operator.observedAtMs) ||
      operator.observedAtMs > approval.issuedAtMs || now - operator.observedAtMs > 900000 ||
      !["hookEnabled", "baselineEmpty", "safeguardsVerified", "cleanupReady"].every(key => operator[key] === true) ||
      !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(operator.approvedBy)) fail("APPROVAL_INVALID");
  return approval;
}

export function claim(approval, digest, directory = join(homedir(), ".imulab-application-session-ledger")) {
  const claimed = claimApproval(directory, { approvalRecordSha256: digest, runId: approval.runId, sourceCommit: approval.source.commit });
  writeFileSync(join(directory, `retired-${approval.runId}.json`), JSON.stringify({ schemaVersion: "core-application-managed-retirement-v1",
    scope, runId: approval.runId, approvalSha256: digest, state: "CONSUMED_NO_RETRY" }), { flag: "wx", mode: 0o600 });
  return claimed;
}
export function outcome(claimed, report) {
  recordOutcome(claimed, { reportSha256: hash(JSON.stringify(report)), exitCode: report.status === "OBSERVED_PENDING_OPERATOR" ? 0 : 2 });
}
