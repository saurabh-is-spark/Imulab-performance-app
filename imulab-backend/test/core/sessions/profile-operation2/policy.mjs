import { readFileSync, readdirSync, lstatSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { claimApproval, recordOutcome } from "../../platform-e1/approval-ledger.mjs";
import { inspectBindingSource, root, fixed, hash, exact, uuid, caSha256 } from "../application-install/binding-policy.mjs";

export { fixed, hash, exact, uuid };
export const scope = "TWO_BOUND_ATHLETES_PROFILE_RUN";
export const schemaVersion = "profile-operation2-approval-v1";
export const ledgerDirectory = join(homedir(), ".imulab-profile-operation2-ledger");

// Set from the local rehearsal count of 18 HTTP, 67 provider, 59 user, 994 SQL and 4 connections (see HANDOFF.md). The child limits sit inside the totals so owner phases keep their own room.
export const caps = Object.freeze({ workMs: 180000, cleanupMs: 30000, providerCleanupMs: 15000,
  https: 80, login: 2, jwks: 6, user: 70, logout: 2, sql: 1500, connections: 24, http: 19, childSql: 1400, childConnections: 10, roundTripMs: 100 });
export const oldRuns = Object.freeze(["da5ba51b-315b-48d6-8832-681c31b60c2a", "538e1270-6073-46e6-80e9-cfd44a9598d7",
  "5ab11197-73b8-4dff-8ea2-5f3954b9a302", "b872dc81-b0a9-4bfb-8dda-25a6db144882", "079e261b-2a44-42cc-bc3d-57411937e1df"]);
export const fail = reason => { throw Object.assign(new Error("Profile run stopped safely."), { packageCode: reason }); };
const codes = ["APPROVAL_INVALID", "SOURCE_MISMATCH", "DEADLINE", "BUDGET_EXHAUSTED", "TARGET_MISMATCH", "CLEANUP_REQUIRED",
  "PROOF_FAILED", "INPUT_CANCELLED", "CHILD_FAILED", "RECONCILIATION_REQUIRED", "CANCELLED", "NETWORK_TOO_SLOW", "HOST_NOT_CLEAN"];
const operatorCodes = { CLEAN_STARTUP_REQUIRED: "HOST_NOT_CLEAN", CORE_DUMPS_NOT_DISABLED: "HOST_NOT_CLEAN", LOCAL_TERMINAL_REQUIRED: "HOST_NOT_CLEAN",
  TERMINAL_INPUT_CANCELLED: "INPUT_CANCELLED", TERMINAL_INPUT_TIMEOUT: "INPUT_CANCELLED", APPROVAL_ALREADY_CONSUMED: "APPROVAL_INVALID", BUNDLE_FILE_REQUIRED: "APPROVAL_INVALID", BUNDLE_FILE_INVALID: "APPROVAL_INVALID" };
// Helpers from the pinned packages raise their own code field, which must not read as a failed proof.
export const code = error => {
  const named = error?.packageCode ?? error?.bindingCode ?? operatorCodes[error?.operatorCode];
  return codes.includes(named) ? named : "PROOF_FAILED";
};

export const athletes = Object.freeze({
  a: Object.freeze({ label: "A", email: "e1-athlete-a-20261010-v2@imulab.invalid", subjectId: "e1-app-client-a-v1",
    externalSubject: "d9cba130-64e3-4a90-87c1-70a362e0b3d6", approvalId: "b872dc81-b0a9-4bfb-8dda-25a6db144882",
    requestId: "079e261b-2a44-42cc-bc3d-57411937e1df", approvedBy: "user:2026-10-11:core05-application-connection", auditRole: fixed.operatorRole }),
  b: Object.freeze({ label: "B", email: "e1-athlete-b-20261010-v2@imulab.invalid", subjectId: "e1-app-client-b-v1",
    externalSubject: "df80f9df-efc7-4500-99af-b558ce200f65", approvalId: "6f0d2b1e-3c1a-4f57-9a38-5d8c7e2b9a41",
    requestId: "b3a7c9d2-81e4-4c06-a5f9-2e6d10c4f873", approvedBy: "user-approved:core08-profile-operation-1", auditRole: "postgres" }),
});
export const capabilities = Object.freeze(["profile.read", "profile.write"]);
export const ledger = Object.freeze([
  Object.freeze({ name: "0001_repository.sql", checksum: "34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926" }),
  Object.freeze({ name: "0002_legacy_records.sql", checksum: "ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55" }),
  Object.freeze({ name: "0003_trusted_sessions.sql", checksum: "7d18406f61131212749aabb422457c10b00fc1452409c6790fc5cd0e6ff7f121" }),
  Object.freeze({ name: "0004_athlete_profiles.sql", checksum: "7d2733db47798b359886ae8f940263d9e4550ee798345df054ea5b1b02047692" }),
]);

/** The database facts the operation requires, all observed on staging by the Operation 1 verifier on 31 October. */
export const stagingTarget = Object.freeze({ environment: fixed.environment, issuer: fixed.issuer, database: fixed.database, runtimeRole: fixed.runtimeRole, operatorRole: fixed.operatorRole,
  owner: "postgres", legacyDigest: fixed.installedDigest, tableDigest: "3c3d816a34b1c1acc665b6576fee8b63dbc8f0964f5fcd7ab4a566de95f65dc5",
  hookBodySha256: fixed.hookBodySha256, hookVerifySql: new URL("../../platform-e1/managed-hook-candidate/verify.sql", import.meta.url), ledger, capabilities, a: athletes.a, b: athletes.b });

// The state Operation 1 left: both fences at revision 3, no sessions, no profile. A retry states what the inventory then shows, and it is checked exactly.
export const initialBaseline = Object.freeze({ a: Object.freeze({ fence: 3, sessions: 0, active: 0, profileRevision: 0 }), b: Object.freeze({ fence: 3, sessions: 0, active: 0, profileRevision: 0 }) });
const count = value => Number.isSafeInteger(value) && value >= 0 && value <= 1000;
export function validBaseline(value) {
  return exact(value, ["a", "b"]) && ["a", "b"].every(key => exact(value[key], ["fence", "sessions", "active", "profileRevision"]) &&
    value[key].fence >= 3 && value[key].active <= value[key].sessions && Object.values(value[key]).every(count));
}

export function syntheticProfile(label, runId) {
  return { dateOfBirthIso: label === "A" ? "1994-03-12" : "1991-07-23", primarySport: "running", heightCm: label === "A" ? 171 : 183,
    goals: ["endurance"], mainIssues: [], notes: `Synthetic athlete ${label}, run ${runId}.` };
}

export function configuration() {
  const saved = JSON.parse(readFileSync(join(root, "docs/technical-lead/sprint/evidence/core05-application-staging/direct-approval-20261012.json"), "utf8")).configuration;
  if (hash(JSON.stringify(saved)) !== "202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873" ||
      hash(saved.caPem) !== caSha256 || hash(saved.publishableKey) !== "7eb2294269581dd0909ecd35999ead6d953f2ac1d2621bfa9e403be65cefe3d9") fail("SOURCE_MISMATCH");
  return saved;
}

export function digestTree(directory) {
  const entries = [];
  const visit = (location, relative = "") => {
    for (const name of readdirSync(location).sort()) {
      const full = join(location, name); const label = `${relative}/${name}`; const stat = lstatSync(full);
      if (stat.isSymbolicLink()) fail("SOURCE_MISMATCH");
      if (stat.isDirectory()) visit(full, label);
      else if (stat.isFile()) entries.push([label, hash(readFileSync(full))]);
      else fail("SOURCE_MISMATCH");
    }
  };
  visit(directory);
  return hash(JSON.stringify(entries));
}

export const pinnedPaths = Object.freeze({ src: "imulab-backend/src", packageJson: "imulab-backend/package.json", packageLock: "imulab-backend/package-lock.json",
  operation1: "imulab-backend/test/core/sessions/profile-operation1", managed: "imulab-backend/test/core/sessions/application-managed", contract: "imulab-backend/test/core/sessions/APPLICATION-HTTP-CONTRACT.md" });

export function observedPins(base = root) {
  const file = path => hash(readFileSync(join(base, path)));
  return { src: digestTree(join(base, pinnedPaths.src)), packageJson: file(pinnedPaths.packageJson), packageLock: file(pinnedPaths.packageLock),
    operation1: digestTree(join(base, pinnedPaths.operation1)), managed: digestTree(join(base, pinnedPaths.managed)), contract: file(pinnedPaths.contract) };
}

/** Replaces the old "src equals ed1ef4b" guard: the package itself names the exact code it was reviewed against, and anything else refuses. */
export function requirePins(observed, pins) {
  if (!exact(observed, Object.keys(pinnedPaths)) || !exact(pins, Object.keys(pinnedPaths)) ||
      Object.keys(pinnedPaths).some(key => !/^[a-f0-9]{64}$/.test(pins[key]) || observed[key] !== pins[key])) fail("SOURCE_MISMATCH");
  return observed;
}

export function packageDigest() {
  const directory = new URL("./", import.meta.url);
  return hash(JSON.stringify(readdirSync(directory).sort().map(name => {
    const location = new URL(name, directory);
    if (!lstatSync(location).isFile() || lstatSync(location).isSymbolicLink()) fail("SOURCE_MISMATCH");
    return [name, hash(readFileSync(location))];
  })));
}

export function inspectSource() {
  const source = inspectBindingSource();
  const pins = JSON.parse(readFileSync(new URL("pins.json", import.meta.url), "utf8"));
  requirePins(observedPins(), pins);
  return { ...source, packageSha256: packageDigest(), pinsSha256: hash(JSON.stringify(pins)), configurationSha256: hash(JSON.stringify(configuration())) };
}

// The parent needs room for the whole run. The child starts after provisioning, so it only checks the approval has not expired.
export function validate(text, digest, source, now = Date.now(), marginMs = caps.workMs + caps.cleanupMs) {
  if (typeof text !== "string" || Buffer.byteLength(text) > 32000 || hash(text) !== digest) fail("APPROVAL_INVALID");
  let approval; try { approval = JSON.parse(text); } catch { fail("APPROVAL_INVALID"); }
  if (!exact(approval, ["schemaVersion", "scope", "runId", "issuedAtMs", "expiresAtMs", "source", "caps", "baseline", "operator"]) ||
      approval.schemaVersion !== schemaVersion || approval.scope !== scope || !uuid(approval.runId) || oldRuns.includes(approval.runId) ||
      !Number.isSafeInteger(approval.issuedAtMs) || !Number.isSafeInteger(approval.expiresAtMs) || approval.issuedAtMs > now ||
      approval.expiresAtMs - approval.issuedAtMs > 900000 || approval.expiresAtMs <= now + marginMs ||
      JSON.stringify(approval.caps) !== JSON.stringify(caps) || !validBaseline(approval.baseline)) fail("APPROVAL_INVALID");
  if (!exact(approval.source, Object.keys(source)) || Object.keys(source).some(key => source[key] !== approval.source[key])) fail("SOURCE_MISMATCH");
  const operator = approval.operator;
  if (!exact(operator, ["projectRef", "hookBodySha256", "evidenceSha256", "observedAtMs", "hookEnabled", "baselineObserved", "safeguardsVerified", "cleanupReady", "approvedBy"]) ||
      operator.projectRef !== fixed.projectRef || operator.hookBodySha256 !== fixed.hookBodySha256 ||
      !/^[a-f0-9]{64}$/.test(operator.evidenceSha256) || !Number.isSafeInteger(operator.observedAtMs) ||
      operator.observedAtMs > approval.issuedAtMs || now - operator.observedAtMs > 900000 ||
      !["hookEnabled", "baselineObserved", "safeguardsVerified", "cleanupReady"].every(key => operator[key] === true) ||
      !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(operator.approvedBy)) fail("APPROVAL_INVALID");
  return approval;
}

export function claim(approval, digest, directory = ledgerDirectory) {
  const claimed = claimApproval(directory, { approvalRecordSha256: digest, runId: approval.runId, sourceCommit: approval.source.commit });
  writeFileSync(join(directory, `retired-${approval.runId}.json`), JSON.stringify({ schemaVersion: "profile-operation2-retirement-v1",
    scope, runId: approval.runId, approvalSha256: digest, state: "CONSUMED_NO_RETRY" }), { flag: "wx", mode: 0o600 });
  return claimed;
}
export function outcome(claimed, report) {
  recordOutcome(claimed, { reportSha256: hash(JSON.stringify(report)), exitCode: report.status === "OBSERVED_PENDING_OPERATOR" ? 0 : 2 });
}
