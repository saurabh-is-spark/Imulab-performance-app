import "../../../../../tests/security/platform-e1/offline-review-guard.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { networkAttempts } from "../../../../../tests/security/platform-e1/offline-review-guard.mjs";
import { syntheticFixture } from "../fixture.mjs";
import { runE1Probe } from "../probe.mjs";

const marker = "SYNTHETIC_REJECTION_PRIVATE_MARKER";
const claim = "imulab_session_started_ms";

function diagnosticFixture(change, mode = "session-anchor", stopAfterAnchor = false) {
  const fixture = syntheticFixture(mode, ({ calls }) => stopAfterAnchor && calls === 3 ? new Response("{}", { status: 503 }) : undefined);
  const transport = fixture.transport;
  const identifiers = [];
  const observedClocks = [];
  let clockReads = 0;
  fixture.transport = async (url, options) => {
    const response = await transport(url, options);
    if (!url.endsWith("grant_type=password") || response.status !== 200) return response;
    const data = await response.json();
    const claims = JSON.parse(Buffer.from(data.access_token.split(".")[1], "base64url").toString("utf8"));
    identifiers.push(claims.sub, claims.session_id);
    change(claims);
    data.access_token = fixture.signToken(claims);
    return new Response(JSON.stringify(data), { status: 200 });
  };
  return { fixture, identifiers, clockReads: () => clockReads, observedClocks: () => observedClocks,
    input: { ...fixture, now: () => { clockReads += 1; const value = fixture.now(); observedClocks.push(value); return value; } } };
}

function redacted(report, setup) {
  const output = JSON.stringify(report);
  for (const secret of [...setup.fixture.secrets, ...setup.identifiers, marker, "a@example.invalid", "b@example.invalid"]) {
    assert.equal(output.includes(secret), false);
  }
  assert.equal(report.managedCalls, 0);
  assert.equal(report.core05Accepted, false);
  assert.deepEqual(networkAttempts, []);
}

const invalidCases = [
  ["UUID before missing claim", claims => { claims.session_id = marker; delete claims[claim]; }, "SUBJECT_SESSION_FORMAT", 3],
  ["missing", claims => { delete claims[claim]; }, "MISSING_CLAIM", 3],
  ["null", claims => { claims[claim] = null; }, "NON_SAFE_INTEGER", 3],
  ["arbitrary string", claims => { claims[claim] = marker; }, "NON_SAFE_INTEGER", 3],
  ["negative fraction before negative", claims => { claims[claim] = -1.5; }, "NON_SAFE_INTEGER", 3],
  ["unsafe integer before future", claims => { claims[claim] = Number.MAX_SAFE_INTEGER + 1; }, "NON_SAFE_INTEGER", 3],
  ["negative", claims => { claims[claim] = -1; }, "NEGATIVE", 3],
];

for (const [label, change, subtype, expectedReads] of invalidCases) {
  test(`anchor diagnostic: ${label}`, async () => {
    const setup = diagnosticFixture(change);
    const report = await runE1Probe(setup.input);
    assert.equal(report.status, "BLOCKED");
    assert.equal(report.reason, "SESSION_ANCHOR_INVALID");
    assert.equal(report.sessionAnchor.failureSubtype, subtype);
    assert.deepEqual(Object.keys(report.sessionAnchor).sort(), ["claim", "sourceAuthoritative", "hookReceiptSha256", "hookBodySha256",
      "samples", "refreshStable", "inventoryComparison", "failureSubtype", "clockComparisonUse", "clockDiagnostics"].sort());
    assert.deepEqual(report.sessionAnchor.samples, []);
    assert.equal(report.inventoryWindow, undefined);
    assert.equal(setup.clockReads(), expectedReads);
    assert.equal(report.transportCalls, 4);
    assert.deepEqual(report.observations.map(entry => entry.operation), ["jwks", "login-A1", "cleanup-A1", "current-cleanup-A1"]);
    assert.equal(report.cleanup.status, subtype === "SUBJECT_SESSION_FORMAT" ? "OPERATOR_RECONCILIATION_REQUIRED" : "ACKNOWLEDGED_NOT_INVENTORIED");
    assert.equal(report.cleanup.residualResourceCount, null);
    assert.equal(setup.fixture.residual(), subtype === "SUBJECT_SESSION_FORMAT" ? 1 : 0);
    redacted(report, setup);
  });
}

for (const [label, change, expected] of [
  ["one millisecond after local clock", claims => { claims[claim] += 1; }, ["AFTER_VALIDATOR_CLOCK"]],
  ["after both independent clocks", claims => { claims[claim] += 1000; }, ["AFTER_VALIDATOR_CLOCK", "AFTER_ISSUANCE_SECOND"]],
  ["after issuance second only", claims => { claims.iat -= 1; claims.exp -= 1; }, ["AFTER_ISSUANCE_SECOND"]],
]) test(`anchor collector: ${label} is diagnostic, never source/runtime acceptance`, async () => {
  const setup = diagnosticFixture(change, "session-anchor", true);
  const report = await runE1Probe(setup.input);
  assert.equal(report.reason, "DEPENDENCY_UNAVAILABLE");
  assert.equal(report.sessionAnchor.failureSubtype, undefined);
  assert.equal(report.sessionAnchor.clockComparisonUse, "DIAGNOSTIC_ONLY_NOT_RUNTIME_AUTHORITY");
  assert.equal(report.sessionAnchor.clockDiagnostics.length, 1);
  const diagnostic = report.sessionAnchor.clockDiagnostics[0];
  assert.deepEqual(diagnostic.disagreements, expected);
  assert.equal(diagnostic.alias, "A1");
  assert.equal(diagnostic.originalMilliseconds, report.sessionAnchor.samples[0].originalMilliseconds);
  assert.equal(diagnostic.validatorMilliseconds, setup.observedClocks()[3]);
  assert.ok(Number.isSafeInteger(diagnostic.issuanceSecondEndMilliseconds));
  assert.deepEqual(Object.keys(diagnostic).sort(), ["alias", "disagreements", "originalMilliseconds", "validatorMilliseconds", "issuanceSecondEndMilliseconds"].sort());
  assert.equal(report.sessionAnchor.sourceAuthoritative, false);
  assert.equal(report.sessionAnchor.inventoryComparison, "SEPARATE_TL_READ_ONLY_COMPARISON_REQUIRED");
  assert.equal(report.applicationStatus, null);
  assert.equal(report.applicationChanges, null);
  assert.equal(setup.clockReads(), 4);
  assert.equal(setup.fixture.residual(), 0);
  redacted(report, setup);
});

for (const [label, change] of [
  ["zero", claims => { claims[claim] = 0; }],
  ["equal to validator clock", () => {}],
  ["equal to issuance-second end", claims => { claims[claim] -= 1; claims.iat -= 1; claims.exp -= 1; }],
]) {
  test(`anchor diagnostic: accepted boundary ${label} adds no diagnostic`, async () => {
    const setup = diagnosticFixture(change, "session-anchor", true);
    const report = await runE1Probe(setup.input);
    assert.equal(report.reason, "DEPENDENCY_UNAVAILABLE");
    assert.equal(Object.hasOwn(report.sessionAnchor, "failureSubtype"), false);
    assert.equal(report.sessionAnchor.samples.length, 1);
    assert.equal(setup.clockReads(), 4);
    assert.equal(report.transportCalls, 5);
    assert.deepEqual(report.observations.map(entry => entry.operation), ["jwks", "login-A1", "current-A1", "cleanup-A1", "current-cleanup-A1"]);
    assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
    assert.equal(setup.fixture.residual(), 0);
    redacted(report, setup);
  });
}

test("anchor diagnostic: earlier subject rejection gets no anchor subtype", async () => {
  const setup = diagnosticFixture(claims => { claims.sub = marker; });
  const report = await runE1Probe(setup.input);
  assert.equal(report.reason, "INVALID_CREDENTIAL");
  assert.equal(Object.hasOwn(report.sessionAnchor, "failureSubtype"), false);
  assert.equal(report.transportCalls, 2);
  assert.equal(setup.clockReads(), 3);
  assert.equal(report.cleanup.status, "OPERATOR_RECONCILIATION_REQUIRED");
  redacted(report, setup);
});

test("anchor diagnostic: other modes bypass anchor checks without extra clock reads", async () => {
  for (const mode of ["observe", "logout-local", "logout-global"]) {
    const setup = diagnosticFixture(claims => { claims[claim] = marker; }, mode, true);
    const report = await runE1Probe(setup.input);
    assert.equal(report.reason, "DEPENDENCY_UNAVAILABLE");
    assert.equal(report.sessionAnchor, undefined);
    assert.equal(setup.clockReads(), 1);
    assert.equal(report.transportCalls, 5);
    assert.equal(report.cleanup.status, "ACKNOWLEDGED_NOT_INVENTORIED");
    assert.equal(setup.fixture.residual(), 0);
    redacted(report, setup);
  }
});
