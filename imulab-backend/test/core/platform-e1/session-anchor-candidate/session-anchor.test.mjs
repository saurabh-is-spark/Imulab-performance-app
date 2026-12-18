import "../../../../../tests/security/platform-e1/offline-review-guard.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import https from "node:https";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { readFileSync } from "node:fs";
import { setImmediate as nextTurn } from "node:timers/promises";
import { networkAttempts } from "../../../../../tests/security/platform-e1/offline-review-guard.mjs";
import { syntheticFixture } from "../fixture.mjs";
import { manifest, runE1Probe, sessionAnchorInventoryWindowMs, sessionAnchorHookBodySha256, sessionAnchorVerifySqlSha256 } from "../probe.mjs";
import { authOrigin, identityDigest, prepareOperator, projectRef, runtimeFiles, sha256, validateOperatorBundle } from "../operator-policy.mjs";
import { approvedFixtureIdentities } from "../launcher.mjs";
import { createManagedTransport } from "../managed-transport.mjs";

const now = 1900000000000;
const marker = "SYNTHETIC_SESSION_ANCHOR_PRIVATE_MARKER";
const identities = {
  A: { email: "e1-athlete-a-20261010-v2@imulab.invalid", expectedSub: "d9cba130-64e3-4a90-87c1-70a362e0b3d6" },
  B: { email: "e1-athlete-b-20261010-v2@imulab.invalid", expectedSub: "df80f9df-efc7-4500-99af-b558ce200f65" },
};
function envelope() {
  const digest = "a".repeat(64);
  const source = { sourceCommit: "b".repeat(40), ...manifest(), files: Object.fromEntries(runtimeFiles.map((file) => [file, digest])),
    nodeVersion: process.version, nodeExecutableSha256: digest };
  const common = { projectRef, observedAtMs: now - 1000, evidenceSha256: digest };
  const identityHashes = Object.fromEntries(Object.entries(identities).map(([alias, identity]) => [alias, identityDigest(identity)]));
  const preflight = JSON.stringify({ ...common, schemaVersion: "core-e1-preflight-receipt-v1", signup: "disabled", dataApi: "disabled", emailHook: "enabled-constant-denial" });
  const receipts = {
    preflight,
    noEmail: JSON.stringify({ ...common, schemaVersion: "core-e1-no-email-receipt-v1", operation: "synthetic-email-canary", outcome: "denied-no-delivery", deliveryCount: 0, preflightSha256: sha256(preflight) }),
    inventoryBefore: JSON.stringify({ ...common, schemaVersion: "core-e1-inventory-before-v1", identities: Object.fromEntries(["A", "B"].map((alias) =>
      [alias, { identitySha256: identityHashes[alias], classification: "dedicated-synthetic", activeSessionCount: 0 }])) }),
    sessionAnchorHook: JSON.stringify({ ...common, schemaVersion: "core-e1-session-anchor-hook-receipt-v1", sourceCommit: source.sourceCommit,
      hookBodySha256: sessionAnchorHookBodySha256, verifySqlSha256: sessionAnchorVerifySqlSha256, enabled: true, verification: "post-activation-exact-source-and-acl" }),
  };
  const approval = { schemaVersion: "core-e1-operator-approval-v1", runId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", projectRef,
    mode: "session-anchor", issuedAtMs: now, expiresAtMs: now + 900000, source, identities: identityHashes,
    receipts: Object.fromEntries(Object.entries(receipts).map(([name, raw]) => [name, sha256(raw)])), cleanup: "separate-operator-inventory-required" };
  const credentials = { publishableKey: "sb_publishable_SYNTHETIC_ANCHOR_KEY",
    identityA: { ...identities.A, password: `${marker}_A` }, identityB: { ...identities.B, password: `${marker}_B` } };
  return { approval, receipts, credentials, source };
}
function encode(fixture, withCredentials = true) {
  const approval = JSON.stringify(fixture.approval);
  return { text: JSON.stringify({ approval, receipts: fixture.receipts, ...(withCredentials ? { credentials: fixture.credentials } : {}) }), pin: sha256(approval) };
}
function prepare(fixture) {
  const encoded = encode(fixture);
  return prepareOperator(encoded.text, encoded.pin, fixture.source, now);
}
function changeHook(fixture, patch) {
  fixture.receipts.sessionAnchorHook = JSON.stringify({ ...JSON.parse(fixture.receipts.sessionAnchorHook), ...patch });
  fixture.approval.receipts.sessionAnchorHook = sha256(fixture.receipts.sessionAnchorHook);
}
function alterTokens(fixture, change) {
  const transport = fixture.transport;
  fixture.transport = async (url, options) => {
    const response = await transport(url, options);
    if (!url.includes("/token?") || response.status !== 200) return response;
    const data = await response.json();
    const claims = JSON.parse(Buffer.from(data.access_token.split(".")[1], "base64url").toString("utf8"));
    change(claims, url);
    data.access_token = fixture.signToken(claims);
    return new Response(JSON.stringify(data), { status: 200 });
  };
}
function noDisclosure(report, fixture) {
  const output = JSON.stringify(report);
  for (const secret of [...fixture.secrets, fixture.expectedSub, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "a@example.invalid", "b@example.invalid", marker]) {
    assert.equal(output.includes(secret), false);
  }
  assert.equal(report.core05Accepted, false);
  assert.equal(report.applicationStatus, null);
  assert.equal(report.applicationChanges, null);
  assert.equal(report.managedCalls, 0);
  assert.deepEqual(networkAttempts, []);
}

test("session-anchor: fixed window, canonical digests, stable refresh, normal cleanup only", async () => {
  const fixture = syntheticFixture("session-anchor");
  const seen = [];
  alterTokens(fixture, (claims) => { seen.push(structuredClone(claims)); });
  const wait = fixture.inventoryWait;
  let windows = 0;
  fixture.inventoryWait = async (duration) => {
    windows += 1;
    assert.equal(duration, 45000);
    assert.equal(fixture.calls(), 10);
    assert.equal(fixture.residual(), 3);
    await wait(duration);
  };
  const report = await runE1Probe(fixture);
  assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
  assert.equal(report.reason, "SESSION_ANCHOR_OBSERVATIONS_ONLY");
  assert.equal(report.originalSessionStart, "SIGNED_CLAIM_OBSERVED_NOT_INVENTORY_VERIFIED");
  assert.equal(report.sessionAnchor.sourceAuthoritative, false);
  assert.equal(report.sessionAnchor.refreshStable, true);
  assert.equal(windows, 1);
  assert.equal(report.inventoryWindow.status, "COMPLETED");
  assert.equal(report.inventoryWindow.closedAtMs - report.inventoryWindow.openedAtMs, 45000);
  assert.deepEqual(report.sessionAnchor.samples.map((sample) => sample.alias), ["A1", "A2", "B1", "A1-refreshed"]);
  for (let index = 0; index < seen.length; index += 1) {
    assert.equal(report.sessionAnchor.samples[index].subjectSha256, sha256(seen[index].sub.toLowerCase()));
    assert.equal(report.sessionAnchor.samples[index].sessionSha256, sha256(seen[index].session_id.toLowerCase()));
    assert.equal(report.sessionAnchor.samples[index].originalMilliseconds, seen[index].imulab_session_started_ms);
    assert.equal(JSON.stringify(report).includes(seen[index].session_id), false);
  }
  assert.equal(report.transportCalls, 16);
  assert.equal(report.observations.some((entry) => entry.operation.startsWith("logout-")), false);
  assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
  assert.equal(fixture.residual(), 0);
  noDisclosure(report, fixture);
});

test("session-anchor: distinct sessions may share an original millisecond", async () => {
  const fixture = syntheticFixture("session-anchor");
  const original = fixture.now();
  alterTokens(fixture, (claims) => { claims.imulab_session_started_ms = original; });
  const report = await runE1Probe(fixture);
  assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
  assert.equal(new Set(report.sessionAnchor.samples.map((sample) => sample.originalMilliseconds)).size, 1);
  assert.equal(new Set(report.sessionAnchor.samples.map((sample) => sample.sessionSha256)).size, 3);
  noDisclosure(report, fixture);
});

for (const value of [undefined, null, "1900000000000", -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
  test(`session-anchor: invalid original-ms ${String(value)} denies and cleans known issuance`, async () => {
    const fixture = syntheticFixture("session-anchor");
    alterTokens(fixture, (claims) => { claims.imulab_session_started_ms = value; });
    const report = await runE1Probe(fixture);
    assert.equal(report.reason, "SESSION_ANCHOR_INVALID");
    assert.equal(report.status, "BLOCKED");
    assert.equal(report.inventoryWindow, undefined);
    assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
    assert.equal(fixture.residual(), 0);
    noDisclosure(report, fixture);
  });
}

test("session-anchor: clock disagreement collection still requires separate source proof and cleans all sessions", async () => {
  const fixture = syntheticFixture("session-anchor");
  alterTokens(fixture, (claims) => { claims.imulab_session_started_ms = now + 999999; });
  const report = await runE1Probe(fixture);
  assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
  assert.equal(report.reason, "SESSION_ANCHOR_OBSERVATIONS_ONLY");
  assert.equal(report.originalSessionStart, "SIGNED_CLAIM_OBSERVED_NOT_INVENTORY_VERIFIED");
  assert.equal(report.sessionAnchor.sourceAuthoritative, false);
  assert.equal(report.sessionAnchor.refreshStable, true);
  assert.equal(report.sessionAnchor.inventoryComparison, "SEPARATE_TL_READ_ONLY_COMPARISON_REQUIRED");
  assert.equal(report.sessionAnchor.clockComparisonUse, "DIAGNOSTIC_ONLY_NOT_RUNTIME_AUTHORITY");
  assert.deepEqual(report.sessionAnchor.clockDiagnostics.map(x => x.alias), ["A1", "A2", "B1", "A1-refreshed"]);
  for (const diagnostic of report.sessionAnchor.clockDiagnostics) assert.deepEqual(diagnostic.disagreements, ["AFTER_VALIDATOR_CLOCK", "AFTER_ISSUANCE_SECOND"]);
  assert.equal(report.inventoryWindow.status, "COMPLETED");
  assert.equal(report.transportCalls, 16);
  assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
  assert.equal(fixture.residual(), 0);
  noDisclosure(report, fixture);
});

test("session-anchor: diagnostic collection does not relax ordinary JWT temporal validation", async () => {
  for (const change of [
    claims => { claims.exp = claims.iat; },
    claims => { claims.nbf = claims.iat + 1; },
    claims => { claims.iat += 31; claims.exp = claims.iat + 900; },
  ]) {
    const fixture = syntheticFixture("session-anchor");
    alterTokens(fixture, change);
    const report = await runE1Probe(fixture);
    assert.equal(report.status, "BLOCKED");
    assert.equal(report.inventoryWindow, undefined);
    assert.deepEqual(report.sessionAnchor.samples, []);
    assert.deepEqual(report.sessionAnchor.clockDiagnostics, []);
    noDisclosure(report, fixture);
  }
});

test("session-anchor: refresh original-ms conflict fails without a second login or logout experiment", async () => {
  const fixture = syntheticFixture("session-anchor");
  alterTokens(fixture, (claims, url) => { if (url.endsWith("grant_type=refresh_token")) claims.imulab_session_started_ms += 1; });
  const report = await runE1Probe(fixture);
  assert.equal(report.reason, "SESSION_ANCHOR_CHANGED");
  assert.equal(report.inventoryWindow, undefined);
  assert.equal(fixture.residual(), 0);
  assert.equal(report.observations.filter((entry) => entry.operation.startsWith("login-")).length, 3);
  noDisclosure(report, fixture);
});

for (const fault of ["subject", "session", "malformed-session"]) {
  test(`session-anchor: signed ${fault} mismatch denies`, async () => {
    const fixture = syntheticFixture("session-anchor");
    alterTokens(fixture, (claims, url) => {
      if (fault === "malformed-session") claims.session_id = "not-a-uuid";
      else if (url.endsWith("grant_type=refresh_token")) {
        if (fault === "subject") claims.sub = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
        else claims.session_id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
      }
    });
    const report = await runE1Probe(fixture);
    assert.equal(report.status, "BLOCKED");
    assert.equal(report.inventoryWindow, undefined);
    assert.notEqual(report.cleanup.status, "NOT_NEEDED");
    if (fault === "malformed-session") assert.equal(report.cleanup.status, "OPERATOR_RECONCILIATION_REQUIRED");
    noDisclosure(report, fixture);
  });
}

for (const interrupt of ["cancel", "failure"]) {
  test(`session-anchor: window ${interrupt} still cleans up and requires independent inventory`, async () => {
    const fixture = syntheticFixture("session-anchor");
    const controller = new AbortController();
    fixture.signal = controller.signal;
    fixture.inventoryWait = async () => {
      if (interrupt === "cancel") controller.abort();
      else throw new Error(marker);
    };
    const report = await runE1Probe(fixture);
    assert.equal(report.reason, "INVENTORY_WINDOW_INTERRUPTED");
    assert.equal(report.inventoryWindow.status, "INTERRUPTED");
    assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
    assert.equal(report.cleanup.residualResourceCount, null);
    assert.equal(fixture.residual(), 0);
    noDisclosure(report, fixture);
  });
}

test("session-anchor: failed cleanup remains reconciliation-required", async () => {
  const fixture = syntheticFixture("session-anchor", ({ url }) => url.endsWith("/logout?scope=local") ? new Response("{}", { status: 503 }) : undefined);
  const report = await runE1Probe(fixture);
  assert.equal(report.reason, "CLEANUP_UNCERTAIN");
  assert.equal(report.status, "BLOCKED");
  assert.equal(report.cleanup.status, "OPERATOR_RECONCILIATION_REQUIRED");
  noDisclosure(report, fixture);
});

test("session-anchor: no hook proof or managed timing injection cannot reach transport", async () => {
  for (const fault of ["missing", "managed-injection"]) {
    const fixture = syntheticFixture("session-anchor");
    if (fault === "missing") delete fixture.config.sessionAnchorHook;
    else {
      fixture.config.evidenceClass = "managed_provider";
      fixture.config.managedExecutionApproved = true;
      fixture.config.approvalRecordSha256 = "a".repeat(64);
      fixture.bindings.authorize = async () => true;
    }
    const report = await runE1Probe(fixture);
    assert.equal(report.reason, fault === "missing" ? "HOOK_VERIFICATION_RECEIPT_REQUIRED" : "LOCAL_TIMING_ONLY");
    assert.equal(fixture.calls(), 0);
    assert.equal(report.managedCalls, 0);
  }
});

test("session-anchor: managed branch waits exactly 45 seconds using virtual timers, never a local callback", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const fixture = syntheticFixture("session-anchor");
  delete fixture.inventoryWait;
  fixture.config.evidenceClass = "managed_provider";
  fixture.config.managedExecutionApproved = true;
  fixture.config.approvalRecordSha256 = "a".repeat(64);
  fixture.bindings.authorize = async () => true;
  let elapsed = 0;
  let finished = false;
  const run = runE1Probe({ ...fixture, now: () => fixture.now() + elapsed });
  run.finally(() => { finished = true; });
  await nextTurn();
  assert.equal(fixture.calls(), 10);
  assert.equal(finished, false);
  elapsed = 44999;
  context.mock.timers.tick(elapsed);
  await nextTurn();
  assert.equal(finished, false);
  assert.equal(fixture.calls(), 10);
  elapsed += 1;
  context.mock.timers.tick(1);
  const report = await run;
  assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
  assert.equal(report.inventoryWindow.closedAtMs - report.inventoryWindow.openedAtMs, 45000);
  assert.equal(report.transportCalls, 16);
  assert.equal(fixture.residual(), 0);
  assert.deepEqual(networkAttempts, []);
});

test("session-anchor: launcher consumes the existing non-secret bundle and three hidden inputs", () => {
  const fixture = envelope();
  const bundle = encode(fixture, false);
  const reviewed = validateOperatorBundle(bundle.text, bundle.pin, fixture.source, now);
  assert.deepEqual(approvedFixtureIdentities(reviewed.approval), identities);
  const prepared = prepare(fixture);
  assert.equal(prepared.config.mode, "session-anchor");
  assert.equal(prepared.config.sessionAnchorHook.receiptSha256, sha256(fixture.receipts.sessionAnchorHook));
  assert.equal(JSON.stringify(prepared.proof).includes(marker), false);
  assert.deepEqual(Object.keys(prepared.credentials), ["publishableKey", "identityA", "identityB"]);
  const launcher = readFileSync(new URL("../launcher.mjs", import.meta.url), "utf8");
  assert.match(launcher, /setTimeout\(cancel, 120000\)/);
  assert.match(launcher, /claimApproval\(/);
  assert.match(launcher, /readTerminalCredentials\(\)/);
});

test("session-anchor: source pins match the changed probe and unchanged reviewed hook verification", () => {
  const operator = readFileSync(new URL("../operator.mjs", import.meta.url), "utf8");
  const verification = readFileSync(new URL("../managed-hook-candidate/verify.sql", import.meta.url));
  assert.ok(operator.includes(`hashes.harnessSha256 !== "${manifest().harnessSha256}"`));
  assert.ok(operator.includes(`hashes.protocolSha256 !== "${manifest().protocolSha256}"`));
  assert.equal(sha256(verification), sessionAnchorVerifySqlSha256);
  assert.ok(verification.toString("utf8").includes(sessionAnchorHookBodySha256));
});

test("session-anchor: hook receipt must be fresh, source-bound, enabled and exact reviewed verification", () => {
  for (const [patch, code] of [
    [{ sourceCommit: "0".repeat(40) }, "HOOK_VERIFICATION_RECEIPT_REQUIRED"],
    [{ hookBodySha256: "0".repeat(64) }, "HOOK_VERIFICATION_RECEIPT_REQUIRED"],
    [{ verifySqlSha256: "0".repeat(64) }, "HOOK_VERIFICATION_RECEIPT_REQUIRED"],
    [{ enabled: false }, "HOOK_VERIFICATION_RECEIPT_REQUIRED"],
    [{ verification: "ui-enabled-only" }, "HOOK_VERIFICATION_RECEIPT_REQUIRED"],
    [{ evidenceSha256: "invalid" }, "RECEIPT_INVALID"],
    [{ projectRef: "anotherproject" }, "RECEIPT_INVALID"],
    [{ observedAtMs: now - 900001 }, "RECEIPT_INVALID"],
    [{ observedAtMs: now + 1 }, "RECEIPT_INVALID"],
  ]) {
    const fixture = envelope(); changeHook(fixture, patch);
    assert.throws(() => prepare(fixture), { operatorCode: code });
    const encoded = encode(fixture, false);
    assert.throws(() => validateOperatorBundle(encoded.text, encoded.pin, fixture.source, now), { operatorCode: code });
  }
  const missing = envelope(); delete missing.receipts.sessionAnchorHook;
  assert.throws(() => prepare(missing), { operatorCode: "RECEIPTS_REQUIRED" });
  const tampered = envelope(); tampered.receipts.sessionAnchorHook += " ";
  assert.throws(() => prepare(tampered), { operatorCode: "RECEIPT_BINDING_MISMATCH" });
  const expired = envelope(); expired.approval.expiresAtMs = now + 119999;
  assert.throws(() => prepare(expired), { operatorCode: "APPROVAL_EXPIRED_OR_CLOCK_INVALID" });
});

test("session-anchor: managed transport retains fixed HTTPS origin, route and 32-request ceiling", async (context) => {
  const fixture = envelope();
  const calls = [];
  context.mock.method(https, "request", (options, callback) => {
    calls.push(options);
    const request = new EventEmitter();
    request.destroy = () => {};
    request.end = () => queueMicrotask(() => {
      const response = new PassThrough();
      response.statusCode = 200; response.headers = {};
      callback(response); response.end("{}");
    });
    return request;
  });
  const transport = createManagedTransport(fixture.credentials, "session-anchor");
  const options = { method: "GET", redirect: "error", signal: new AbortController().signal,
    headers: { apikey: fixture.credentials.publishableKey }, body: undefined };
  await assert.rejects(transport(`${authOrigin}/auth/v1/logout?scope=global`, options));
  await assert.rejects(transport("https://wrong.invalid/auth/v1/.well-known/jwks.json", options));
  for (let count = 0; count < 32; count += 1) await transport(`${authOrigin}/auth/v1/.well-known/jwks.json`, options);
  await assert.rejects(transport(`${authOrigin}/auth/v1/.well-known/jwks.json`, options));
  assert.equal(calls.length, 32);
  assert.ok(calls.every((call) => call.hostname === `${projectRef}.supabase.co` && call.protocol === "https:" && call.rejectUnauthorized === true));
  assert.deepEqual(networkAttempts, []);
});

test("session-anchor: previous modes keep their original schedules and no extra receipts/window", async () => {
  for (const mode of ["observe", "logout-local", "logout-global"]) {
    const fixture = syntheticFixture(mode);
    const report = await runE1Probe(fixture);
    assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
    assert.equal(report.reason, "API_OBSERVATIONS_ONLY");
    assert.equal(report.transportCalls, mode === "observe" ? 16 : 22);
    assert.equal(report.inventoryWindow, undefined);
    assert.equal(report.sessionAnchor, undefined);
    assert.equal(report.originalSessionStart, "BLOCKED_UNPROVEN_SUPPORTED_SOURCE");
    noDisclosure(report, fixture);
    const approval = envelope(); approval.approval.mode = mode;
    delete approval.receipts.sessionAnchorHook; delete approval.approval.receipts.sessionAnchorHook;
    assert.equal(prepare(approval).config.mode, mode);
  }
  assert.equal(sessionAnchorInventoryWindowMs, 45000);
});
