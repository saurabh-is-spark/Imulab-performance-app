// QA probes for recovery.mjs: the real ledger written by policy.claim, and the real recover() and provider client through a stubbed https.request. No network.
import "../../../imulab-backend/test/core/sessions/http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import https from "node:https";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { mkdtempSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateKeyPair, exportJWK, SignJWT } from "../../../imulab-backend/node_modules/jose/dist/webapi/index.js";
import { createSupabaseProvider } from "../../../imulab-backend/src/auth/supabaseProvider.mjs";
import { caps, claim, outcome, hash, athletes, fixed, configuration, schemaVersion, scope, initialBaseline, validate as validatePrimary } from "../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs";
import { guardHttps, dispatchBudget, providerLogin } from "../../../imulab-backend/test/core/sessions/profile-operation2/dispatch.mjs";
import * as recovery from "../../../imulab-backend/test/core/sessions/profile-operation2/recovery.mjs";

const scratch = () => { const dir = mkdtempSync(join(tmpdir(), "op2-qa-")); chmodSync(dir, 0o700); return dir; };

test("QA-R1: requireConsumedPrimary accepts the ledger policy.claim and policy.outcome really write, both failure kinds", () => {
  const dir = scratch();
  try {
    const ledger = join(dir, "ledger");
    const runId = randomUUID(); const digest = hash(`approval-${runId}`); const commit = "a".repeat(40);
    const claimed = claim({ runId, source: { commit } }, digest, ledger);
    const lost = { runId, sourceCommit: commit, approvalSha256: digest, failure: "LOST_RECEIPT", resultSha256: null };
    recovery.requireConsumedPrimary(lost, ledger);
    const report = { schemaVersion: "profile-operation2-result-v1", status: "FAILED_RECONCILE" };
    outcome(claimed, report);
    assert.throws(() => recovery.requireConsumedPrimary(lost, ledger), { recoveryCode: "PRIMARY_MISMATCH" }, "an outcome exists, so the receipt is not lost");
    const failed = { ...lost, failure: "FAILED_RECONCILE", resultSha256: hash(JSON.stringify(report)) };
    recovery.requireConsumedPrimary(failed, ledger);
    assert.throws(() => recovery.requireConsumedPrimary({ ...failed, resultSha256: "0".repeat(64) }, ledger), { recoveryCode: "PRIMARY_MISMATCH" });
    assert.throws(() => recovery.requireConsumedPrimary({ ...failed, sourceCommit: "b".repeat(40) }, ledger), { recoveryCode: "PRIMARY_MISMATCH" });
    // A printed report line carries a newline, the digest does not: hashing the terminal line as printed is refused.
    assert.throws(() => recovery.requireConsumedPrimary({ ...failed, resultSha256: hash(`${JSON.stringify(report)}\n`) }, ledger), { recoveryCode: "PRIMARY_MISMATCH" });
    // A passing run cannot be used as the primary for a recovery.
    const second = randomUUID(); const digest2 = hash(`approval-${second}`);
    const passed = claim({ runId: second, source: { commit } }, digest2, ledger);
    const good = { status: "OBSERVED_PENDING_OPERATOR" }; outcome(passed, good);
    assert.throws(() => recovery.requireConsumedPrimary({ runId: second, sourceCommit: commit, approvalSha256: digest2, failure: "FAILED_RECONCILE", resultSha256: hash(JSON.stringify(good)) }, ledger), { recoveryCode: "PRIMARY_MISMATCH" });
    // Both athletes can each use the same primary, once.
    const recoveries = join(dir, "recoveries"); const primary = failed;
    const a = { runId: randomUUID(), athlete: "a", source: { commit }, primary }; const b = { runId: randomUUID(), athlete: "b", source: { commit }, primary };
    recovery.claim(a, hash("ra"), recoveries); recovery.claim(b, hash("rb"), recoveries);
    assert.throws(() => recovery.claim({ ...a, runId: randomUUID() }, hash("ra2"), recoveries), { recoveryCode: "RECOVERY_ALREADY_CONSUMED" });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("QA-R2 (re-review): a later commit is accepted, which is what the corrected comment now says", () => {
  const source = { commit: "a".repeat(40), packageSha256: "e".repeat(64) };
  const primary = { runId: randomUUID(), sourceCommit: "b".repeat(40), approvalSha256: "2".repeat(64), failure: "FAILED_RECONCILE", resultSha256: "3".repeat(64) };
  const evidence = { schemaVersion: "profile-operation2-recovery-evidence-v1", primary, projectRef: fixed.projectRef, athlete: "a", externalSubject: athletes.a.externalSubject,
    observedAtMs: Date.now() - 1000, residualSessions: 1, childStopped: true, runtimeContained: true, hookDisabled: true,
    applicationStateSha256: "4".repeat(64), inventoryReceiptSha256: "5".repeat(64), settingsReceiptSha256: "6".repeat(64), observedBy: "qa" };
  const evidenceText = JSON.stringify(evidence);
  const approval = { schemaVersion: "profile-operation2-recovery-approval-v1", scope: recovery.scope, runId: randomUUID(), athlete: "a", issuedAtMs: Date.now(), expiresAtMs: Date.now() + 300000,
    source, caps: recovery.caps, primary, evidenceSha256: hash(evidenceText), approvedBy: "qa" };
  const text = JSON.stringify(approval);
  const accepted = recovery.validate(text, hash(text), evidenceText, source);
  console.log("QA-R2 recovery source commit", source.commit.slice(0, 8), "primary source commit", accepted.approval.primary.sourceCommit.slice(0, 8), "accepted");
  assert.notEqual(accepted.approval.source.commit, accepted.approval.primary.sourceCommit);
});

// A stub for https.request that follows the real provider's documented shapes.
function stubProvider(world) {
  const calls = [];
  const request = (options, callback) => {
    const outgoing = new EventEmitter();
    const key = `${options.method} ${options.path}`;
    calls.push({ key, options, headers: options.headers });
    outgoing.destroy = () => {};
    outgoing.end = (body, done) => {
      if (typeof done === "function") done();
      setImmediate(async () => {
        const reply = await world.respond(key, options);
        const incoming = Readable.from(reply.body === null ? [] : [Buffer.from(JSON.stringify(reply.body))]);
        incoming.statusCode = reply.status;
        incoming.headers = reply.body === null ? {} : { "content-type": "application/json" };
        callback(incoming);
      });
    };
    return outgoing;
  };
  return { request, calls };
}

async function syntheticProject(subject, claims = {}) {
  const pair = await generateKeyPair("ES256", { extractable: true });
  const jwk = { ...await exportJWK(pair.publicKey), alg: "ES256", kid: "qa-kid", use: "sig" };
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ iss: fixed.issuer, aud: "authenticated", sub: subject, session_id: randomUUID(), iat: now, exp: now + 900, role: "authenticated", aal: "aal1", is_anonymous: false, ...claims })
    .setProtectedHeader({ alg: "ES256", kid: jwk.kid }).sign(pair.privateKey);
  return { jwk, token };
}

for (const key of ["a", "b"]) test(`QA-R3: recover() for athlete ${key}, end to end through the real guard and clients`, async () => {
  const athlete = athletes[key];
  const { jwk, token } = await syntheticProject(athlete.externalSubject);
  let signedOut = false;
  const stub = stubProvider({ respond(call) {
    if (call === "POST /auth/v1/token?grant_type=password") return { status: 200, body: { access_token: token, user: { id: athlete.externalSubject } } };
    if (call === "GET /auth/v1/.well-known/jwks.json") return { status: 200, body: { keys: [jwk] } };
    if (call === "GET /auth/v1/user") return signedOut ? { status: 403, body: { code: 403, error_code: "session_not_found", msg: "gone" } } : { status: 200, body: { id: athlete.externalSubject, is_anonymous: false } };
    if (call === "POST /auth/v1/logout?scope=global") { signedOut = true; return { status: 204, body: null }; }
    throw new Error(`Unexpected ${call}`);
  } });
  const original = https.request; https.request = stub.request;
  try {
    const password = "Synthetic-recovery-password";
    const report = await recovery.recover(athlete, password, Date.now() + 60000);
    console.log(`QA-R3 ${key}`, JSON.stringify(report));
    assert.equal(report.status, "SIGNOUT_OBSERVED_PENDING_INVENTORY", JSON.stringify(report));
    assert.equal(report.athlete, athlete.label); assert.equal(report.dispatches, 5);
    assert.deepEqual(stub.calls.map(call => call.key), ["POST /auth/v1/token?grant_type=password", "GET /auth/v1/.well-known/jwks.json", "GET /auth/v1/user", "POST /auth/v1/logout?scope=global", "GET /auth/v1/user"]);
    assert.equal(JSON.stringify(report).includes(password) || JSON.stringify(report).includes(token), false);
  } finally { https.request = original; }
});

test("QA-R4: recovery stops before global logout if the provider says the token belongs to the other athlete", async () => {
  const { jwk, token } = await syntheticProject(athletes.a.externalSubject);
  const stub = stubProvider({ respond(call) {
    if (call.startsWith("POST /auth/v1/token")) return { status: 200, body: { access_token: token, user: { id: athletes.a.externalSubject } } };
    if (call.endsWith("jwks.json")) return { status: 200, body: { keys: [jwk] } };
    if (call === "GET /auth/v1/user") return { status: 200, body: { id: athletes.b.externalSubject, is_anonymous: false } };
    throw new Error(`Unexpected ${call}`);
  } });
  const original = https.request; https.request = stub.request;
  try {
    const report = await recovery.recover(athletes.a, "Synthetic-recovery-password", Date.now() + 60000);
    assert.equal(report.reason, "INVALID_CREDENTIAL"); assert.equal(report.globalLogoutAcknowledged, false);
    assert.equal(stub.calls.some(call => call.key.includes("logout")), false);
  } finally { https.request = original; }
});

test("QA-R5: the real provider client and providerLogin pass the worker's request guard unchanged", async () => {
  const { jwk, token } = await syntheticProject(athletes.a.externalSubject, { imulab_session_started_ms: Date.now() - 1000 });
  let signedOut = false;
  const stub = stubProvider({ respond(call) {
    if (call === "POST /auth/v1/token?grant_type=password") return { status: 200, body: { access_token: token, user: { id: athletes.a.externalSubject } } };
    if (call === "GET /auth/v1/.well-known/jwks.json") return { status: 200, body: { keys: [jwk] } };
    if (call === "GET /auth/v1/user") return signedOut ? { status: 403, body: { code: 403, error_code: "session_not_found" } } : { status: 200, body: { id: athletes.a.externalSubject, is_anonymous: false } };
    if (call === "POST /auth/v1/logout?scope=local") { signedOut = true; return { status: 204, body: null }; }
    throw new Error(`Unexpected ${call}`);
  } });
  const original = https.request; https.request = stub.request;
  const budget = dispatchBudget(); const restore = guardHttps(budget);
  try {
    const config = configuration();
    const signal = AbortSignal.timeout(5000);
    const received = await providerLogin(config, athletes.a, "Synthetic-login-password", signal);
    const provider = createSupabaseProvider({ projectRef: fixed.projectRef, issuer: fixed.issuer, jwksUrl: `${fixed.issuer}/.well-known/jwks.json`, publishableKey: config.publishableKey, budgets: config.providerBudgets });
    const claims = await provider.verify(received, { nowMs: Date.now(), issuer: fixed.issuer, signal });
    assert.equal(claims.sub, athletes.a.externalSubject);
    assert.equal((await provider.provider.check(received, { signal })).status, "valid");
    assert.equal((await provider.provider.signOut(received, { signal })).status, "succeeded");
    assert.equal((await provider.provider.check(received, { signal })).status, "invalid");
    const counts = budget.snapshot();
    assert.deepEqual([counts.login, counts.jwks, counts.user, counts.logout, counts.https], [1, 1, 2, 1, 5]);
  } finally { restore(); https.request = original; }
});

test("QA-R6 (re-review): the approval must have the whole run left, and the worker's own re-check applies the same margin", () => {
  const source = { commit: "a".repeat(40) }; const now = Date.now();
  const approval = left => ({ schemaVersion, scope, runId: randomUUID(), issuedAtMs: now - 1000, expiresAtMs: now + left, source, caps, baseline: initialBaseline,
    operator: { projectRef: fixed.projectRef, hookBodySha256: fixed.hookBodySha256, evidenceSha256: "1".repeat(64), observedAtMs: now - 2000, hookEnabled: true, baselineObserved: true, safeguardsVerified: true, cleanupReady: true, approvedBy: "qa" } });
  const check = left => { const text = JSON.stringify(approval(left)); return validatePrimary(text, hash(text), source, now); };
  assert.throws(() => check(121000), { packageCode: "APPROVAL_INVALID" });
  assert.throws(() => check(caps.workMs + caps.cleanupMs), { packageCode: "APPROVAL_INVALID" });
  check(caps.workMs + caps.cleanupMs + 1);
  // marginMs 0 is the worker's call: only an expired approval is refused, and every other check still applies.
  const child = (left, change = {}) => { const text = JSON.stringify({ ...approval(left), ...change }); return validatePrimary(text, hash(text), source, now, 0); };
  child(1);
  assert.throws(() => child(0), { packageCode: "APPROVAL_INVALID" });
  assert.throws(() => child(1000, { caps: { ...caps, login: 3 } }), { packageCode: "APPROVAL_INVALID" });
  assert.throws(() => child(1000, { source: { commit: "b".repeat(40) } }), { packageCode: "SOURCE_MISMATCH" });
  // The same edge remains through the evidence age: an approval the parent accepts can still be refused by the child a moment later.
  const oldEvidence = approval(600000); oldEvidence.operator.observedAtMs = now - 899900;
  const text = JSON.stringify(oldEvidence);
  validatePrimary(text, hash(text), source, now);
  assert.throws(() => validatePrimary(text, hash(text), source, now + 1000, 0), { packageCode: "APPROVAL_INVALID" });
});
