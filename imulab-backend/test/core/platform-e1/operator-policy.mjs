import { createHash } from "node:crypto";
import { sessionAnchorHookBodySha256, sessionAnchorVerifySqlSha256 } from "./probe.mjs";

export const projectRef = "rmypuzdijophgopiyixy";
export const authOrigin = `https://${projectRef}.supabase.co`;
export const acceptedBase = "daf59572aeebcfef12344c7c0ae0c28a3c1c4f39";
export const runtimeFiles = [
  "imulab-backend/test/core/platform-e1/launch.sh",
  "imulab-backend/test/core/platform-e1/launcher.mjs",
  "imulab-backend/test/core/platform-e1/approval-ledger.mjs",
  "imulab-backend/test/core/platform-e1/terminal-input.mjs",
  "imulab-backend/test/core/platform-e1/operator.mjs",
  "imulab-backend/test/core/platform-e1/operator-policy.mjs",
  "imulab-backend/test/core/platform-e1/private-input.mjs",
  "imulab-backend/test/core/platform-e1/managed-transport.mjs",
  "imulab-backend/test/core/platform-e1/probe.mjs",
  "tests/security/platform-e1/protocol.json",
  "imulab-backend/package-lock.json",
];
export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const isDigest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const uuid = (value) => typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
export function stop(code) { throw Object.assign(new Error("E1 operator stopped safely."), { operatorCode: code }); }
export function exactKeys(value, keys) {
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).sort().join(",") === [...keys].sort().join(",");
}
export const validPublishableKey = (value) => typeof value === "string" && /^sb_publishable_[A-Za-z0-9_-]{8,512}$/.test(value);
export const validPassword = (value) => typeof value === "string" && value.length >= 12 && value.length <= 1024;
export function validCredentials(value) {
  if (!exactKeys(value, ["publishableKey", "identityA", "identityB"]) || !validPublishableKey(value.publishableKey)) return false;
  for (const identity of [value.identityA, value.identityB]) {
    if (!exactKeys(identity, ["email", "password", "expectedSub"]) || typeof identity.email !== "string" ||
        identity.email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(identity.email) ||
        !validPassword(identity.password) ||
        !uuid(identity.expectedSub)) return false;
  }
  return value.identityA.email.toLowerCase() !== value.identityB.email.toLowerCase() && value.identityA.expectedSub !== value.identityB.expectedSub;
}
export function identityDigest(identity) { return sha256(JSON.stringify([identity.email, identity.expectedSub])); }

function parse(text, code) {
  if (typeof text !== "string" || Buffer.byteLength(text) > 65536) stop(code);
  try { return JSON.parse(text); } catch { stop(code); }
}
function sameSource(candidate, actual) {
  if (!exactKeys(candidate, ["sourceCommit", "frozenCommit", "harnessSha256", "protocolSha256", "files", "nodeVersion", "nodeExecutableSha256"]) ||
      !exactKeys(candidate.files, runtimeFiles)) return false;
  return ["sourceCommit", "frozenCommit", "harnessSha256", "protocolSha256", "nodeVersion", "nodeExecutableSha256"]
    .every((name) => typeof candidate[name] === "string" && candidate[name] === actual[name]) &&
    runtimeFiles.every((name) => isDigest(candidate.files[name]) && candidate.files[name] === actual.files[name]);
}

function validateEnvelope(envelope, approvalSha256, source, nowMs, withCredentials) {
  if (!isDigest(approvalSha256) || !Number.isSafeInteger(nowMs)) stop("APPROVAL_PIN_REQUIRED");
  if (!exactKeys(envelope, ["approval", "receipts", ...(withCredentials ? ["credentials"] : [])]) || typeof envelope.approval !== "string" ||
      sha256(envelope.approval) !== approvalSha256) stop("APPROVAL_BINDING_MISMATCH");
  const approval = parse(envelope.approval, "APPROVAL_INVALID");
  if (!exactKeys(approval, ["schemaVersion", "runId", "projectRef", "mode", "issuedAtMs", "expiresAtMs", "source", "identities", "receipts", "cleanup"]) ||
      approval.schemaVersion !== "core-e1-operator-approval-v1" || !uuid(approval.runId) || approval.projectRef !== projectRef ||
      !["observe", "logout-local", "logout-global", "session-anchor"].includes(approval.mode) || approval.cleanup !== "separate-operator-inventory-required") stop("APPROVAL_INVALID");
  if (!Number.isSafeInteger(approval.issuedAtMs) || !Number.isSafeInteger(approval.expiresAtMs) ||
      approval.issuedAtMs > nowMs || approval.expiresAtMs - nowMs < 120000 ||
      approval.expiresAtMs - approval.issuedAtMs > 900000) stop("APPROVAL_EXPIRED_OR_CLOCK_INVALID");
  if (!sameSource(approval.source, source)) stop("SOURCE_BINDING_MISMATCH");
  if (withCredentials && !validCredentials(envelope.credentials)) stop("PROTECTED_BINDING_INVALID");
  const identities = withCredentials ? { A: identityDigest(envelope.credentials.identityA), B: identityDigest(envelope.credentials.identityB) } : approval.identities;
  if (!exactKeys(approval.identities, ["A", "B"]) || !isDigest(approval.identities.A) || !isDigest(approval.identities.B) ||
      approval.identities.A !== identities.A || approval.identities.B !== identities.B) stop("FIXTURE_ALLOWLIST_MISMATCH");
  const receiptNames = ["preflight", "noEmail", "inventoryBefore", ...(approval.mode === "session-anchor" ? ["sessionAnchorHook"] : [])];
  if (!exactKeys(approval.receipts, receiptNames) || !exactKeys(envelope.receipts, receiptNames)) stop("RECEIPTS_REQUIRED");
  const receipts = {};
  const receiptHashes = {};
  for (const name of receiptNames) {
    const raw = envelope.receipts[name];
    if (typeof raw !== "string" || !isDigest(approval.receipts[name]) || sha256(raw) !== approval.receipts[name]) stop("RECEIPT_BINDING_MISMATCH");
    receipts[name] = parse(raw, "RECEIPT_INVALID");
    receiptHashes[name] = sha256(raw);
    const receipt = receipts[name];
    if (!receipt || receipt.projectRef !== projectRef || !Number.isSafeInteger(receipt.observedAtMs) ||
        receipt.observedAtMs > approval.issuedAtMs || nowMs - receipt.observedAtMs > 900000 ||
        !isDigest(receipt.evidenceSha256)) stop("RECEIPT_INVALID");
  }
  const common = ["schemaVersion", "projectRef", "observedAtMs", "evidenceSha256"];
  const preflight = receipts.preflight;
  if (!exactKeys(preflight, [...common, "signup", "dataApi", "emailHook"]) ||
      preflight.schemaVersion !== "core-e1-preflight-receipt-v1" || preflight.signup !== "disabled" ||
      preflight.dataApi !== "disabled" || preflight.emailHook !== "enabled-constant-denial") stop("PREFLIGHT_RECEIPT_REQUIRED");
  const noEmail = receipts.noEmail;
  if (!exactKeys(noEmail, [...common, "operation", "outcome", "deliveryCount", "preflightSha256"]) ||
      noEmail.schemaVersion !== "core-e1-no-email-receipt-v1" || noEmail.operation !== "synthetic-email-canary" ||
      noEmail.outcome !== "denied-no-delivery" || noEmail.deliveryCount !== 0 ||
      noEmail.preflightSha256 !== receiptHashes.preflight || noEmail.observedAtMs < preflight.observedAtMs) stop("NO_EMAIL_CANARY_RECEIPT_REQUIRED");
  const inventory = receipts.inventoryBefore;
  if (!exactKeys(inventory, [...common, "identities"]) || inventory.schemaVersion !== "core-e1-inventory-before-v1" ||
      !exactKeys(inventory.identities, ["A", "B"])) stop("DEDICATED_INVENTORY_REQUIRED");
  for (const alias of ["A", "B"]) {
    const entry = inventory.identities[alias];
    if (!exactKeys(entry, ["identitySha256", "classification", "activeSessionCount"]) || entry.identitySha256 !== identities[alias] ||
        entry.classification !== "dedicated-synthetic" || entry.activeSessionCount !== 0) stop("DEDICATED_INVENTORY_REQUIRED");
  }
  if (approval.mode === "session-anchor") {
    const hook = receipts.sessionAnchorHook;
    if (!exactKeys(hook, [...common, "sourceCommit", "hookBodySha256", "verifySqlSha256", "enabled", "verification"]) ||
        hook.schemaVersion !== "core-e1-session-anchor-hook-receipt-v1" || hook.sourceCommit !== source.sourceCommit ||
        hook.hookBodySha256 !== sessionAnchorHookBodySha256 || hook.verifySqlSha256 !== sessionAnchorVerifySqlSha256 ||
        hook.enabled !== true || hook.verification !== "post-activation-exact-source-and-acl") stop("HOOK_VERIFICATION_RECEIPT_REQUIRED");
  }
  return { approval, receiptHashes, ...(approval.mode === "session-anchor" ? { hookReceipt: receipts.sessionAnchorHook } : {}) };
}

export function validateOperatorBundle(inputText, approvalSha256, source, nowMs = Date.now()) {
  const bundle = parse(inputText, "PRIVATE_INPUT_INVALID");
  return { bundle, ...validateEnvelope(bundle, approvalSha256, source, nowMs, false) };
}

export function prepareOperator(inputText, approvalSha256, source, nowMs = Date.now()) {
  const envelope = parse(inputText, "PRIVATE_INPUT_INVALID");
  const { approval, receiptHashes, hookReceipt } = validateEnvelope(envelope, approvalSha256, source, nowMs, true);
  const hashes = { frozenCommit: source.frozenCommit, harnessSha256: source.harnessSha256, protocolSha256: source.protocolSha256 };
  const config = { ...hashes, sourceCommit: source.sourceCommit, mode: approval.mode, evidenceClass: "managed_provider",
    environment: "staging", syntheticOnly: true, projectRef, authOrigin, managedExecutionApproved: true, approvalRecordSha256: approvalSha256,
    publishableKeyRef: "protected:public-key", identityARef: "protected:identity-a", identityBRef: "protected:identity-b",
    preflight: { projectReviewed: true, signupDisabled: true, dataApiDisabled: true, noEmailCanaryPassed: true,
      protectedBindingsReviewed: true, fixtureAllowlistReviewed: true, cleanupApproved: true } };
  if (hookReceipt) config.sessionAnchorHook = { ...hookReceipt, receiptSha256: receiptHashes.sessionAnchorHook };
  const requestedApproval = { ...hashes, sourceCommit: source.sourceCommit, approvalRecordSha256: approvalSha256, mode: approval.mode, projectRef };
  const credentials = envelope.credentials;
  const values = { "protected:public-key": credentials.publishableKey, "protected:identity-a": credentials.identityA, "protected:identity-b": credentials.identityB };
  const bindings = {
    authorize: async (requested) => exactKeys(requested, Object.keys(requestedApproval)) &&
      Object.keys(requestedApproval).every((name) => requested[name] === requestedApproval[name]),
    resolve: async (reference) => Object.hasOwn(values, reference) ? values[reference] : undefined,
  };
  return { config, bindings, credentials, proof: { runId: approval.runId, approvalRecordSha256: approvalSha256, receiptHashes, source } };
}
