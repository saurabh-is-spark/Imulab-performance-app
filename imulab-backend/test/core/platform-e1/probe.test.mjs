import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { manifest, runE1Probe, verifyProbeJwt } from "./probe.mjs";
import { syntheticFixture } from "./fixture.mjs";

const marker = "SYNTHETIC_PRIVATE_RESPONSE_MARKER";
const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers });

function noDisclosure(report, fixture) {
  const output = JSON.stringify(report);
  for (const secret of [...fixture.secrets, marker, "a@example.invalid", "b@example.invalid"]) assert.equal(output.includes(secret), false, "Evidence must exclude credential and provider payload values.");
  assert.equal(report.managedCalls, 0);
  assert.equal(report.core05Accepted, false);
  assert.equal(report.applicationStatus, null);
  assert.equal(report.applicationChanges, null);
  assert.equal(report.originalSessionStart, "BLOCKED_UNPROVEN_SUPPORTED_SOURCE");
  assert.equal(report.transactionCurrentAuthority, "BLOCKED_NO_APP_ADAPTER");
}

test("missing/changed protected configuration blocks before resolving secrets or calling transport", async () => {
  assert.equal((await runE1Probe()).status, "BLOCKED");
  for (const change of [
    { harnessSha256: "0".repeat(64) }, { protocolSha256: "0".repeat(64) }, { frozenCommit: "0".repeat(40) },
    { syntheticOnly: false }, { environment: "production" }, { authOrigin: "https://attacker.invalid" },
    { authOrigin: "http://synthetice1.supabase.co" }, { mode: "signup" }, { identityARef: marker },
    { evidenceClass: "managed_provider" }, { preflight: {} },
  ]) {
    const fixture = syntheticFixture();
    fixture.config = { ...fixture.config, ...change };
    fixture.bindings.resolve = async () => { assert.fail("No protected binding may be accessed."); };
    const report = await runE1Probe(fixture);
    assert.equal(report.reason, "PROTECTED_CONFIGURATION_REQUIRED");
    assert.equal(fixture.calls(), 0);
  }
  const fixture = syntheticFixture();
  fixture.config.preflight.noEmailCanaryPassed = false;
  const report = await runE1Probe(fixture);
  assert.equal(report.transportCalls, 0);
  assert.equal(report.status, "BLOCKED");
});

test("managed approval callback must approve the exact manifest before secret resolution", async () => {
  const fixture = syntheticFixture();
  fixture.config.evidenceClass = "managed_provider";
  fixture.config.managedExecutionApproved = true;
  fixture.config.approvalRecordSha256 = "a".repeat(64);
  fixture.bindings.authorize = async (requested) => {
    assert.equal(requested.harnessSha256, manifest().harnessSha256);
    assert.equal(requested.mode, "observe");
    return false;
  };
  fixture.bindings.resolve = async () => { assert.fail("No secrets before independent authorization."); };
  const report = await runE1Probe(fixture);
  assert.equal(report.reason, "MANAGED_RELEASE_REQUIRED");
  assert.equal(report.transportCalls, 0);
  assert.equal(report.managedCalls, 0);
});

test("broad keys, conflicting identities and secret-store errors fail closed without network", async () => {
  for (const key of ["sb_secret_SYNTHETIC_ADMIN", "service_role", "eyJhbGciOiJIUzI1NiJ9.SYNTHETIC.signature"]) {
    const fixture = syntheticFixture();
    const resolve = fixture.bindings.resolve;
    fixture.bindings.resolve = async (ref) => ref === fixture.config.publishableKeyRef ? key : resolve(ref);
    const report = await runE1Probe(fixture);
    assert.equal(report.reason, "PROTECTED_BINDING_INVALID");
    assert.equal(fixture.calls(), 0);
  }
  const fixture = syntheticFixture();
  fixture.bindings.resolve = async () => { throw new Error(marker); };
  const report = await runE1Probe(fixture);
  assert.equal(report.reason, "DEPENDENCY_UNAVAILABLE");
  assert.equal(report.transportCalls, 0);
  noDisclosure(report, fixture);
});

test("offline lifecycle exercises login, getUser, refresh and both logout scopes without claiming managed proof", async (context) => {
  context.mock.method(globalThis, "fetch", () => { assert.fail("No network in self-tests."); });
  for (const mode of ["observe", "logout-local", "logout-global"]) {
    const fixture = syntheticFixture(mode);
    const report = await runE1Probe(fixture);
    assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
    assert.equal(report.evidenceClass, "local_injected");
    assert.equal(report.transportCalls, mode === "observe" ? 16 : 22);
    assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
    assert.equal(report.cleanup.residualResourceCount, null);
    assert.equal(fixture.residual(), 0);
    assert.deepEqual(report.refresh, { subjectStable: true, sessionStable: true, twoDevicesDistinct: true,
      refreshTokenChanged: true, amrUnchanged: true, amrIsTrustedOriginalStart: false });
    if (mode !== "observe") {
      assert.equal(report.logout.originalTokenDeniedOnline, true);
      assert.equal(report.logout.otherIdentityPreserved, true);
      assert.equal(report.logout.otherDevicePreserved, mode === "logout-local");
      assert.equal(report.logout.signatureMayRemainValid, true);
    }
    assert.deepEqual(report.observations.map((entry) => entry.sequence), Array.from({ length: report.transportCalls }, (_, index) => index + 1));
    assert.ok(report.observations.every((entry) => Number.isInteger(entry.elapsedMs) && entry.elapsedMs >= 0));
    noDisclosure(report, fixture);
  }
});

test("test-only cryptographic observation rejects wrong identity, claims, algorithms and forged signatures", () => {
  const fixture = syntheticFixture();
  const check = (token, now = fixture.now()) => verifyProbeJwt(token, fixture.publicJwks, fixture.expectedSub, fixture.issuer, now);
  assert.equal(check(fixture.signToken()).sub, fixture.expectedSub);
  for (const patch of [
    { iss: "https://other.invalid/auth/v1" }, { aud: "service_role" }, { aud: ["authenticated"] },
    { sub: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }, { role: "service_role" }, { is_anonymous: true },
    { session_id: null }, { session_id: "" }, { aal: "admin" }, { iat: null }, { exp: null },
  ]) assert.throws(() => check(fixture.signToken({ ...fixture.sampleClaims, ...patch })), /stopped safely/);
  assert.throws(() => check(fixture.signToken(fixture.sampleClaims, { alg: "HS256" })), /stopped safely/);
  const token = fixture.signToken();
  const parts = token.split(".");
  const signature = Buffer.from(parts[2], "base64url");
  signature[0] ^= 1;
  assert.throws(() => check(`${parts[0]}.${parts[1]}.${signature.toString("base64url")}`), /stopped safely/);
  assert.throws(() => check(marker), /stopped safely/);
  assert.equal(fixture.calls(), 0);
});

test("token exp/nbf equality and future-iat 30-second boundary use zero expiry leeway", () => {
  const fixture = syntheticFixture();
  const check = (claims, now) => verifyProbeJwt(fixture.signToken(claims), fixture.publicJwks, fixture.expectedSub, fixture.issuer, now);
  const claims = fixture.sampleClaims;
  assert.ok(check(claims, claims.exp * 1000 - 1));
  assert.throws(() => check(claims, claims.exp * 1000), /stopped safely/);
  const future = { ...claims, iat: claims.iat + 30, exp: claims.exp + 30 };
  assert.ok(check(future, fixture.now()));
  assert.throws(() => check(future, fixture.now() - 1), /stopped safely/);
  assert.ok(check({ ...claims, nbf: claims.iat }, fixture.now()));
  assert.throws(() => check({ ...claims, nbf: claims.iat }, fixture.now() - 1), /stopped safely/);
});

test("unknown kid refreshes only the fixed configured JWKS once", async () => {
  let lookups = 0;
  const fixture = syntheticFixture("observe", ({ url }) => {
    if (url.endsWith("/.well-known/jwks.json")) {
      lookups += 1;
      if (lookups === 1) return json(200, { keys: [] });
    }
  });
  const report = await runE1Probe(fixture);
  assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
  assert.equal(lookups, 2);
  const missing = syntheticFixture("observe", ({ url }) => url.endsWith("/.well-known/jwks.json") ? json(200, { keys: [] }) : undefined);
  const rejected = await runE1Probe(missing);
  assert.equal(rejected.reason, "UNKNOWN_KEY");
  assert.equal(rejected.transportCalls, 3);
  assert.equal(rejected.cleanup.status, "OPERATOR_RECONCILIATION_REQUIRED");
  noDisclosure(rejected, missing);
});

test("upstream 429/5xx/configuration 403/invalid 200 and thrown errors remain dependency uncertainty", async () => {
  const faults = [
    () => json(429, { msg: marker }, { "retry-after": "12" }),
    () => json(503, { code: marker, msg: marker }),
    () => json(403, { code: "not_admin", msg: marker }),
    () => json(200, { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", is_anonymous: false }),
    () => json(200, {}), () => new Response(marker, { status: 200 }),
    () => { throw new Error(marker); },
  ];
  for (const fault of faults) {
    const fixture = syntheticFixture("observe", ({ calls }) => calls === 3 ? fault() : undefined);
    const report = await runE1Probe(fixture);
    assert.equal(report.status, "BLOCKED");
    assert.equal(report.reason, "DEPENDENCY_UNAVAILABLE");
    assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
    assert.equal(fixture.residual(), 0);
    noDisclosure(report, fixture);
  }
});

test("known credential invalidity stays distinct from provider uncertainty", async () => {
  const fixture = syntheticFixture("observe", ({ calls }) => calls === 3 ? json(401, { code: "session_not_found", msg: marker }) : undefined);
  const report = await runE1Probe(fixture);
  assert.equal(report.reason, "INVALID_CREDENTIAL");
  assert.equal(report.observations[2].safeCode, "session_not_found");
  noDisclosure(report, fixture);
});

test("legacy numeric HTTP codes do not hide machine-readable logout errors", async () => {
  for (const mode of ["observe", "logout-local", "logout-global"]) {
    const fixture = syntheticFixture(mode);
    const originalTransport = fixture.transport;
    fixture.transport = async (...args) => {
      const response = await originalTransport(...args);
      if (response.status < 400) return response;
      const body = await response.json();
      const status = body.code === "session_not_found" ? 403 : response.status;
      return json(status, { code: status, error_code: body.code, msg: marker });
    };
    const report = await runE1Probe(fixture);
    assert.equal(report.status, "OBSERVED_NOT_ACCEPTED", mode);
    assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
    assert.equal(fixture.residual(), 0);
    assert.ok(report.observations.some((entry) => entry.providerStatus === 403 && entry.safeCode === "session_not_found"));
    if (mode !== "observe") assert.equal(report.logout.refreshDenied, true);
    noDisclosure(report, fixture);
  }
});

test("error-code compatibility preserves known denials and rejects malformed or conflicting fields", async () => {
  const accepted = [
    { code: 403, error_code: "session_not_found" },
    { code: "session_not_found" },
    { error_code: "session_not_found" },
    { code: "session_not_found", error_code: "session_not_found" },
  ];
  const rejected = [
    { code: 403 },
    { code: 403, error_code: "unknown_future_error" },
    { code: "not_admin", error_code: "session_not_found" },
    { code: "bad_jwt", error_code: "session_not_found" },
    { code: 401, error_code: "session_not_found" },
    { code: "403", error_code: "session_not_found" },
    { code: {}, error_code: "session_not_found" },
    { code: "session_not_found", error_code: null },
    { code: "session_not_found", error_code: 403 },
    { code: 403, error_code: ["session_not_found"] },
  ];
  for (const [bodies, expected] of [[accepted, "INVALID_CREDENTIAL"], [rejected, "DEPENDENCY_UNAVAILABLE"]]) {
    for (const body of bodies) {
      const fixture = syntheticFixture("observe", ({ calls }) => calls === 3 ? json(403, { ...body, msg: marker }) : undefined);
      const report = await runE1Probe(fixture);
      assert.equal(report.reason, expected, JSON.stringify(body));
      assert.equal(report.observations[2].safeCode, expected === "INVALID_CREDENTIAL" ? "session_not_found" : "provider_error");
      noDisclosure(report, fixture);
    }
  }
});

test("redirects, invalid JWKS and oversized provider bodies stop before login", async () => {
  for (const response of [
    new Response(null, { status: 302, headers: { location: `https://other.invalid/${marker}` } }),
    json(200, {}), new Response(" ".repeat(65537), { status: 200 }),
  ]) {
    const fixture = syntheticFixture("observe", () => response);
    const report = await runE1Probe(fixture);
    assert.equal(report.reason, "DEPENDENCY_UNAVAILABLE");
    assert.equal(report.transportCalls, 1);
    noDisclosure(report, fixture);
  }
});

test("absolute request timeout aborts even an unresolved transport with no retry", async () => {
  let signal;
  const fixture = syntheticFixture("observe", ({ options }) => { signal = options.signal; return new Promise(() => {}); });
  const started = performance.now();
  const report = await runE1Probe(fixture);
  assert.equal(report.reason, "DEPENDENCY_UNAVAILABLE");
  assert.equal(signal.aborted, true);
  assert.equal(report.transportCalls, 1);
  assert.ok(performance.now() - started < 5000);
});

test("unacknowledged mutations and cleanup failures require operator reconciliation", async () => {
  const uncertain = syntheticFixture("observe", ({ calls }) => calls === 2 ? json(503, { message: marker }) : undefined);
  const stopped = await runE1Probe(uncertain);
  assert.equal(stopped.cleanup.status, "OPERATOR_RECONCILIATION_REQUIRED");
  const cleanup = syntheticFixture("observe", ({ url }) => url.includes("/logout?") ? json(503, { message: marker }) : undefined);
  const report = await runE1Probe(cleanup);
  assert.equal(report.status, "BLOCKED");
  assert.equal(report.reason, "CLEANUP_UNCERTAIN");
  assert.equal(report.cleanup.residualResourceCount, null);
  assert.ok(report.transportCalls <= 32);
  noDisclosure(report, cleanup);
});

test("a logout acknowledgement without observed revocation cannot become a pass", async () => {
  const fixture = syntheticFixture("logout-local", ({ url }) => url.includes("/logout?") ? new Response(null, { status: 204 }) : undefined);
  const report = await runE1Probe(fixture);
  assert.equal(report.status, "BLOCKED");
  assert.equal(report.reason, "EXPECTED_REVOCATION_NOT_OBSERVED");
  assert.equal(report.cleanup.status, "OPERATOR_RECONCILIATION_REQUIRED");
});

test("default executable ignores ambient credentials and exits blocked without transport", () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./probe.mjs", import.meta.url))], {
    env: { SUPABASE_SERVICE_ROLE_KEY: marker, SUPABASE_URL: "https://wrong.invalid" }, encoding: "utf8", timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 2);
  assert.equal(result.stderr, "");
  const report = JSON.parse(result.stdout);
  assert.equal(report.transportCalls, 0);
  assert.equal(report.evidenceClass, "blocked");
  assert.equal(result.stdout.includes(marker), false);
});

test("independent protocol and frozen source hashes remain exact; no assertion is reclassified", () => {
  const protocol = JSON.parse(readFileSync(new URL("../../../../tests/security/platform-e1/protocol.json", import.meta.url), "utf8"));
  assert.equal(manifest().protocolSha256, "ebe9713b8209d941d90ee082954abcff3154ae45cac3692d76e87251298e1efa");
  for (const [file, expected] of Object.entries(protocol.sourceHashes)) {
    const bytes = readFileSync(new URL(`../../../../${file}`, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected);
  }
  assert.equal(protocol.execution.managedCalls, 0);
  assert.equal(protocol.cases.length, 9);
});
