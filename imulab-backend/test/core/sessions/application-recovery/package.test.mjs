import { networkAttempts } from "../http-local-only.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import https from "node:https";
import { checkServerIdentity, rootCertificates } from "node:tls";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { claim as claimPrimary, outcome as primaryOutcome } from "../application-managed/policy.mjs";
import { createSupabaseProvider } from "../../../../src/auth/supabaseProvider.mjs";
import { validate, requireConsumedPrimary, claim, outcome, fixed, hash, caps, scope, configuration } from "./policy.mjs";
import { recover, verifyRecoveryToken, guard } from "./recovery.mjs";

const source = { commit: "7d168f55b2345e983e30c31cddcf6ac68c9c9d98", filesSha256: "1".repeat(64), recoverySha256: "2".repeat(64) };
const approved = (failure = "FAILED_RECONCILE") => {
  const primary = { runId: randomUUID(), sourceCommit: source.commit, approvalSha256: "3".repeat(64), failure,
    resultSha256: failure === "LOST_RECEIPT" ? null : hash(JSON.stringify({ status: "FAILED_RECONCILE" })) };
  const evidence = { schemaVersion: "core-application-recovery-evidence-v1", primary, projectRef: fixed.projectRef, externalSubject: fixed.externalSubject,
    observedAtMs: Date.now() - 1000, residualSessions: 1, childStopped: true, runtimeContained: true, hookDisabled: true, reservedAOnly: true,
    applicationStateSha256: "4".repeat(64), inventoryReceiptSha256: "5".repeat(64), settingsReceiptSha256: "6".repeat(64), observedBy: "synthetic-local-only" };
  const approval = { schemaVersion: "core-application-recovery-approval-v1", scope, runId: randomUUID(), issuedAtMs: Date.now(), expiresAtMs: Date.now() + 600000,
    source, caps, primary, evidenceSha256: hash(JSON.stringify(evidence)), approvedBy: "synthetic-local-only" };
  return { approval, evidence };
};
const check = ({ approval, evidence }, now) => validate(JSON.stringify(approval), hash(JSON.stringify(approval)), JSON.stringify(evidence), source, now);

test("fresh residual-state authorization rejects wrong, uncontained, clean and expired scope", () => {
  const input = approved(); assert.deepEqual(check(input), input);
  for (const patch of [{ schemaVersion: "core-application-managed-approval-v1" }, { scope: "ONE_BOUND_A_APPLICATION_SESSION" },
    { runId: input.approval.primary.runId }, { expiresAtMs: Date.now() + 1000 }, { caps: { ...caps, https: 6 } },
    { source: { ...source, recoverySha256: "0".repeat(64) } }, { primary: { ...input.approval.primary, failure: "PASSED" } }]) {
    assert.throws(() => check({ ...input, approval: { ...input.approval, ...patch } }));
  }
  for (const patch of [{ projectRef: "other" }, { externalSubject: randomUUID() }, { observedAtMs: 0 }, { residualSessions: 0 },
    { residualSessions: null }, { residualSessions: -1 }, { childStopped: false }, { runtimeContained: false }, { hookDisabled: false },
    { reservedAOnly: false }, { primary: { ...input.approval.primary, runId: randomUUID() } }]) {
    const evidence = { ...input.evidence, ...patch };
    assert.throws(() => check({ evidence, approval: { ...input.approval, evidenceSha256: hash(JSON.stringify(evidence)) } }));
  }
  assert.throws(() => check(input, Date.now() + 300001), { recoveryCode: "EVIDENCE_INVALID" });
});

test("consumed failed primary is required, while consumed recovery or second recovery for it is refused", () => {
  for (const failure of ["FAILED_RECONCILE", "LOST_RECEIPT"]) {
    const directory = mkdtempSync(join(tmpdir(), "recovery-local-"));
    try {
      const input = approved(failure); const { approval } = check(input);
      const primary = join(directory, "primary"); const recovery = join(directory, "recovery");
      const claimed = claimPrimary({ runId: approval.primary.runId, source: { commit: source.commit } }, approval.primary.approvalSha256, primary);
      if (failure === "FAILED_RECONCILE") primaryOutcome(claimed, { status: "FAILED_RECONCILE" });
      requireConsumedPrimary(approval.primary, primary);
      assert.throws(() => requireConsumedPrimary(approval.primary, primary, Date.now() - 60000), { recoveryCode: "PRIMARY_MISMATCH" });
      assert.throws(() => requireConsumedPrimary({ ...approval.primary, sourceCommit: "b".repeat(40) }, primary));
      assert.throws(() => requireConsumedPrimary({ ...approval.primary, failure: failure === "FAILED_RECONCILE" ? "LOST_RECEIPT" : "FAILED_RECONCILE" }, primary));
      const receipt = claim(approval, hash(JSON.stringify(approval)), recovery);
      requireConsumedPrimary(approval.primary, primary);
      assert.throws(() => claim(approval, hash(JSON.stringify(approval)), recovery), { recoveryCode: "RECOVERY_ALREADY_CONSUMED" });
      const another = { ...approval, runId: randomUUID() };
      assert.throws(() => claim(another, hash(JSON.stringify(another)), recovery), { recoveryCode: "RECOVERY_ALREADY_CONSUMED" });
      outcome(receipt, { status: "FAILED_RECONCILE" });
      const retired = JSON.parse(readFileSync(join(recovery, `primary-${approval.primary.runId}.json`)));
      assert.equal(retired.scope, scope); assert.deepEqual(retired.primary, approval.primary);
    } finally { rmSync(directory, { recursive: true, force: true }); }
    assert.equal(existsSync(directory), false);
  }
});

async function fixture(patch = {}) {
  const pair = await generateKeyPair("ES256", { extractable: true });
  const key = { ...await exportJWK(pair.publicKey), kid: "synthetic-recovery", alg: "ES256", use: "sig" };
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: fixed.issuer, aud: "authenticated", sub: fixed.externalSubject, session_id: randomUUID(), iat: now, exp: now + 900,
    role: "authenticated", aal: "aal1", is_anonymous: false, ...patch };
  const sign = value => new SignJWT(value).setProtectedHeader({ alg: "ES256", kid: key.kid }).sign(pair.privateKey);
  return { token: await sign(claims), jwks: { keys: [key] }, claims, sign };
}

test("cleanup-only standard signature permits absent anchor without weakening application verification", async () => {
  const input = await fixture(); const now = Date.now();
  assert.equal(verifyRecoveryToken(input.token, input.jwks, now).sessionId, input.claims.session_id);
  assert.throws(() => verifyRecoveryToken(input.token, { keys: [{ ...input.jwks.keys[0], key_ops: { length: 1, 0: "verify" } }] }, now));
  assert.throws(() => verifyRecoveryToken(input.token, { keys: [] }, now));
  for (const patch of [{ sub: randomUUID() }, { iss: "https://other.invalid" }, { aud: "other" }, { session_id: "not-a-uuid" },
    { exp: input.claims.iat + 901 }, { exp: input.claims.iat - 1 }, { iat: -1 }, { role: "service_role" }, { is_anonymous: true }, { nbf: input.claims.exp }]) {
    const token = await input.sign({ ...input.claims, ...patch });
    assert.throws(() => verifyRecoveryToken(token, input.jwks, now), { recoveryCode: "INVALID_CREDENTIAL" });
  }
  const other = await fixture(); assert.throws(() => verifyRecoveryToken(input.token, other.jwks, now));
  const config = configuration();
  const primary = createSupabaseProvider({ projectRef: fixed.projectRef, issuer: fixed.issuer, jwksUrl: `${fixed.issuer}/.well-known/jwks.json`,
    publishableKey: config.publishableKey, budgets: config.providerBudgets },
  { transport: async () => new Response(JSON.stringify(input.jwks), { status: 200, headers: { "content-type": "application/json" } }) });
  await assert.rejects(primary.verify(input.token, { nowMs: now, issuer: fixed.issuer }), { code: "INVALID_CREDENTIAL" });
  assert.deepEqual(networkAttempts, []);
});

function nativeFixture(input, fault) {
  const original = https.request; const calls = [];
  https.request = (options, callback) => {
    calls.push(`${options.method} ${options.path}`);
    const number = calls.length; const request = new EventEmitter(); request.destroy = () => {};
    assert.equal(options.rejectUnauthorized, true); assert.equal(options.agent, false); assert.equal(options.minVersion, "TLSv1.2");
    if ([2, 4].includes(number)) {
      assert.equal(options.checkServerIdentity, checkServerIdentity); assert.equal(options.ca, rootCertificates);
      assert.equal(options.maxHeaderSize, 16384); assert.ok(options.signal instanceof AbortSignal);
    }
    request.end = (body, complete) => {
      if (body) {
        const posted = JSON.parse(body.toString()); assert.equal(posted.email, "e1-athlete-a-20261010-v2@imulab.invalid");
        assert.equal(posted.password, "Synthetic.password.only");
      }
      complete?.();
      queueMicrotask(() => {
        if (number === fault) { request.emit("error", new Error("Synthetic acknowledgement lost")); return; }
        const response = new EventEmitter(); response.destroy = () => {};
        const status = number === 4 ? 204 : number === 5 ? 403 : 200;
        const reply = number === 1 ? { access_token: input.token, refresh_token: "synthetic-refresh-never-returned", user: { id: fixed.externalSubject } } :
          number === 2 ? input.jwks : number === 3 ? { id: fault === "subject" ? randomUUID() : fixed.externalSubject, is_anonymous: false } :
            number === 5 ? { code: "session_not_found" } : null;
        const payload = status === 204 ? Buffer.alloc(0) : Buffer.from(JSON.stringify(reply));
        response.statusCode = status; response.headers = { "content-type": "application/json", "content-length": String(payload.length) };
        callback(response); if (payload.length) response.emit("data", payload); response.emit("end");
      });
    };
    return request;
  };
  return { calls, restore: () => { https.request = original; } };
}

test("native cleanup sequence has exactly five dispatches and a secret-free inventory-pending report", async () => {
  const input = await fixture(); const native = nativeFixture(input);
  try {
    const report = await recover("Synthetic.password.only", Date.now() + 60000);
    assert.equal(report.status, "SIGNOUT_OBSERVED_PENDING_INVENTORY", JSON.stringify(report));
    assert.equal(report.dispatches, 5); assert.equal(report.globalLogoutAcknowledged, true); assert.equal(report.formerCredentialDenied, true);
    assert.equal(report.providerSessionsAbsent, "INDEPENDENT_INVENTORY_REQUIRED"); assert.equal(report.cryptographicJwtExpiry, "UNCHANGED");
    assert.equal(report.primaryFailurePreserved, true);
    assert.deepEqual(native.calls, ["POST /auth/v1/token?grant_type=password", "GET /auth/v1/.well-known/jwks.json", "GET /auth/v1/user",
      "POST /auth/v1/logout?scope=global", "GET /auth/v1/user"]);
    for (const secret of [input.token, "Synthetic.password.only", "synthetic-refresh-never-returned"]) assert.equal(JSON.stringify(report).includes(secret), false);
  } finally { native.restore(); }
  assert.deepEqual(networkAttempts, []);
});

test("recovery JWK ext accepts absent and booleans but stops malformed metadata before signout", async context => {
  const input = await fixture();
  for (const extension of [undefined, true, false, "true", "false", null, 0, 1, {}, []]) {
    const key = { ...input.jwks.keys[0] };
    delete key.ext;
    if (extension !== undefined) key.ext = extension;
    const native = nativeFixture({ ...input, jwks: { keys: [key] } });
    try {
      const report = await recover("Synthetic.password.only", Date.now() + 60000);
      const valid = extension === undefined || typeof extension === "boolean";
      assert.equal(report.status, valid ? "SIGNOUT_OBSERVED_PENDING_INVENTORY" : "FAILED_RECONCILE");
      assert.equal(report.phase, valid ? "COMPLETE" : "SIGNATURE");
      assert.equal(report.reason, valid ? null : "INVALID_CREDENTIAL");
      assert.equal(report.dispatches, valid ? 5 : 2);
      assert.equal(report.signatureVerified, valid); assert.equal(report.onlineSubjectVerified, valid);
      assert.equal(report.globalLogoutAcknowledged, valid); assert.equal(report.formerCredentialDenied, valid);
      assert.equal(native.calls.length, report.dispatches);
      if (!valid) assert.deepEqual(native.calls, ["POST /auth/v1/token?grant_type=password", "GET /auth/v1/.well-known/jwks.json"]);
    } finally { native.restore(); }
  }
  assert.deepEqual(networkAttempts, []);
  context.diagnostic("3 valid controls completed5 dispatches;7 malformed ext values stopped after2; external attempts0; native interception restored");
});

test("uncertain login/logout and identity rejection stop immediately without cleanup recursion", async () => {
  for (const fault of [1, 4, "subject", "signature", "expired-approval"]) {
    const input = await fixture(fault === "signature" ? { sub: randomUUID() } : {}); const native = nativeFixture(input, fault);
    try {
      const report = await recover("Synthetic.password.only", Date.now() + (fault === "expired-approval" ? -1 : 60000));
      assert.equal(report.status, "FAILED_RECONCILE"); assert.equal(report.globalLogoutAcknowledged, false);
      assert.equal(report.dispatches, fault === "expired-approval" ? 0 : fault === "signature" ? 2 : fault === "subject" ? 3 : fault);
      assert.equal(native.calls.length, report.dispatches);
      assert.equal(report.primaryFailurePreserved, true);
    } finally { native.restore(); }
  }
  assert.deepEqual(networkAttempts, []);
});

test("native dispatch guard refuses repeated, out-of-order and overdue calls before forwarding", () => {
  let now = 0; let calls = 0; const original = https.request;
  https.request = () => { calls += 1; };
  const controller = new AbortController(); const budget = guard(controller.signal, Date.now() + 60000, () => now);
  const options = { protocol: "https:", hostname: `${fixed.projectRef}.supabase.co`, servername: `${fixed.projectRef}.supabase.co`, port: 443,
    agent: false, rejectUnauthorized: true, minVersion: "TLSv1.2", method: "POST", path: "/auth/v1/token?grant_type=password" };
  try {
    for (const patch of [{ path: "/auth/v1/logout?scope=global" }, { hostname: "other.invalid" }, { rejectUnauthorized: false }]) {
      assert.throws(() => https.request({ ...options, ...patch }), { recoveryCode: "DISPATCH_REFUSED" });
    }
    https.request(options); assert.equal(calls, 1);
    assert.throws(() => https.request(options), { recoveryCode: "DISPATCH_REFUSED" });
    now = caps.workMs;
    assert.throws(() => https.request({ ...options, method: "GET", path: "/auth/v1/.well-known/jwks.json" }), { recoveryCode: "DEADLINE" });
    assert.equal(calls, 1);
  } finally { budget.restore(); https.request = original; }
  https.request = () => { calls += 1; };
  const complete = guard(new AbortController().signal, Date.now() + 60000);
  try {
    for (const [method, path] of [["POST", "/auth/v1/token?grant_type=password"], ["GET", "/auth/v1/.well-known/jwks.json"],
      ["GET", "/auth/v1/user"], ["POST", "/auth/v1/logout?scope=global"], ["GET", "/auth/v1/user"]]) https.request({ ...options, method, path });
    assert.equal(complete.calls(), 5);
    assert.throws(() => https.request({ ...options, method: "GET", path: "/auth/v1/user" }), { recoveryCode: "DISPATCH_REFUSED" });
    assert.equal(calls, 6);
  } finally { complete.restore(); https.request = original; }
});

test("A-only hidden recovery entry validates password and preserves existing application form", () => {
  for (const [method, attempts, expected] of [
    ["readRecoveryPassword", ["short", "Synthetic.password.only"], "Synthetic.password.only"],
    ["readApplicationCredentials", ["Synthetic.owner.only", "Synthetic.password.only"], { ownerPassword: "Synthetic.owner.only", passwordA: "Synthetic.password.only" }],
  ]) {
    const result = spawnSync("/usr/bin/python3", [fileURLToPath(new URL("../application-managed/terminal-fixture.py", import.meta.url))],
      { encoding: "utf8", timeout: 10000, input: JSON.stringify({ node: process.execPath, module: new URL("../../platform-e1/terminal-input.mjs", import.meta.url).href, method, attempts }) });
    assert.equal(result.status, 0, result.stderr);
    const observed = JSON.parse(result.stdout);
    assert.equal(observed.hidden, true); assert.equal(observed.restored, true); assert.ok(observed.output.includes(hash(JSON.stringify(expected))));
    for (const value of attempts) assert.equal(observed.output.includes(value), false);
    if (method === "readRecoveryPassword") assert.doesNotMatch(observed.output, /owner password|Account B password|publishable key/);
  }
});
