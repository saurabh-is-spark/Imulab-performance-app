import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { materialize } from "../../../../docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs";
import { metadata, scenarios, setups, providerDoubles, frozenProvenanceReferences } from "./fixtures.mjs";
import { assertWear02Observation } from "./verify-observation.mjs";

const repositoryRoot = new URL("../../../../", import.meta.url);

test("WEAR-02 is pinned to the frozen contract and remains a blocked synthetic specification", () => {
  const freeze = JSON.parse(readFileSync(new URL("docs/technical-lead/sprint/contract-freeze.json", repositoryRoot)));
  assert.equal(freeze.status, "FROZEN");
  assert.equal(metadata.contractVersion, freeze.version);
  assert.equal(metadata.fixtureSchema, "fixture-input-v1");
  assert.equal(metadata.scope, "PROVIDER_NEUTRAL_SPECIFICATION_ONLY");
  assert.equal(metadata.syntheticOnly, true);
  assert.equal(metadata.vendorApproved, false);
  assert.equal(metadata.protocol, null);
  assert.equal(metadata.runtimeAcceptance, "NOT_RUN");
  assert.ok(metadata.blockers.includes("CORE-04"));
  assert.ok(metadata.blockers.includes("CORE-06"));
  assert.ok(metadata.blockers.includes("TL-03"));
  for (const artifact of freeze.artifacts) {
    const digest = createHash("sha256").update(readFileSync(new URL(artifact.path, repositoryRoot))).digest("hex");
    assert.equal(digest, artifact.sha256, `Frozen artifact changed: ${artifact.path}`);
  }
});

test("scenario IDs, complete setups and positive control references are unambiguous", () => {
  assert.equal(new Set(scenarios.map((scenario) => scenario.id)).size, scenarios.length);
  for (const scenario of scenarios) {
    assert.ok(setups[scenario.setupRef]);
    if (scenario.controlRef) {
      const control = scenarios.find((entry) => entry.id === scenario.controlRef);
      assert.ok(control, `${scenario.id}: missing positive control`);
      assert.equal(control.controlRef, null);
      assert.equal(control.credentialVariant, "valid");
      assert.notEqual(control.setupRef, "held");
      assert.equal(control.operation, scenario.operation);
    }
  }
});

for (const scenario of scenarios) {
  test(`specification consistency only: ${scenario.id}`, () => {
    const { state, request } = materialize(scenario, setups);
    assert.equal(scenario.execution, "BLOCKED_DRIVER_BINDING");
    assert.equal(scenario.syntheticOnly, true);
    assert.equal(state.environment, "synthetic-test");
    assert.ok(state.actors[request.actorRef]);
    assert.ok(state.sessions[request.sessionRef]);
    assert.ok(state.resources[request.resourceRef]);
    if (scenario.input.providerAdapterReceiptRef) {
      assert.ok(providerDoubles[scenario.input.providerAdapterReceiptRef], `${scenario.id}: missing complete provider double`);
    }
    for (const collection of ["authorizationIntents", "authorizationFences", "accountLinks", "credentialRecords", "summaries", "operations"]) {
      assert.ok(Array.isArray(state[collection]), collection);
    }
    for (const count of Object.values(scenario.expected.effects)) {
      assert.ok(Number.isSafeInteger(count) && count >= 0);
    }
    assert.equal(scenario.expected.effects.successfulSyncWrites, 0);
    assert.equal(scenario.expected.effects.measurementWrites, 0);
    assert.equal(scenario.expected.effects.liveMetricPublications, 0);
    assert.equal(scenario.expected.effects.automaticRetries, 0);
    assert.equal(scenario.expected.lastSuccessfulSyncAt, null);
    assert.deepEqual(scenario.expected.publicMetrics, []);
    assert.deepEqual(scenario.expected.publicSecretValues, []);
    assert.deepEqual(scenario.expected.logSecretValues, []);
    assert.equal(scenario.expected.retainSummaryHistory, true);
    assert.equal(scenario.expected.ingestion, "unverified");
    assert.equal(scenario.expected.freshness, "unknown");
    assert.ok(scenario.expected.effects.providerInvocations <= scenario.expected.effects.dispatchAdmissions);
    if (scenario.setupRef === "held") {
      assert.equal(state.resources.client.provider, "garmin");
      assert.equal(state.providerConfigurations[0].availability, "unavailable");
      assert.equal(scenario.expected.httpStatus, 503);
      assert.ok(Object.values(scenario.expected.effects).every((count) => count === 0));
    }
    if ([400, 401, 403, 404].includes(scenario.expected.httpStatus)) {
      assert.ok(Object.values(scenario.expected.effects).every((count) => count === 0));
    }
    if (scenario.expected.authorization === "verified") {
      assert.equal(state.resources.client.provider, "fixture-cloud");
      assert.equal(scenario.credentialVariant, "valid");
      assert.equal(scenario.expected.effects.providerInvocations, 1);
      assert.equal(scenario.expected.effects.accountLinkWrites, 1);
      assert.equal(scenario.expected.effects.credentialWrites, 1);
      const receipt = providerDoubles[scenario.input.providerAdapterReceiptRef];
      assert.equal(receipt.externalSubjectRef, receipt.credentialBinding.externalSubjectRef);
      assert.equal(receipt.permissionSetRef, state.authorizationIntents[0].requestedPermissionRef);
    }
  });
}

test("materialization isolates scenarios and applies exact expiry and revoked-link edits", () => {
  const expired = scenarios.find((scenario) => scenario.id === "intent-expired-at-boundary");
  const { state } = materialize(expired, setups);
  assert.equal(state.authorizationIntents[0].expiresAt, state.clock);
  assert.notEqual(state.authorizationIntents[0].expiresAt, setups.pending.authorizationIntents[0].expiresAt);
  state.actors.owner.capabilities.length = 0;
  assert.ok(setups.pending.actors.owner.capabilities.length > 0);
  const revoked = materialize(scenarios.find((scenario) => scenario.id === "refresh-cannot-revive-revoked-link"), setups);
  assert.equal(revoked.state.accountLinks[0].revokedAt, revoked.state.clock);
  assert.equal(setups.linked.accountLinks[0].revokedAt, null);
});

test("paired revocation schedules preserve the frozen admission boundary", () => {
  const before = scenarios.find((scenario) => scenario.id === "revoke-before-admission");
  const after = scenarios.find((scenario) => scenario.id === "revoke-after-admission-before-send");
  assert.equal(before.controlRef, "refresh-verified-fixture");
  assert.equal(after.controlRef, before.controlRef);
  assert.equal(before.expected.effects.dispatchAdmissions, 0);
  assert.equal(before.expected.effects.providerInvocations, 0);
  assert.equal(after.expected.effects.dispatchAdmissions, 1);
  assert.equal(after.expected.effects.providerInvocations, 1);
  assert.equal(after.expected.effects.automaticRetries, 0);
  assert.equal(after.expected.effects.accountLinkWrites, 0);
  assert.equal(after.expected.authorization, "revoked");
  assert.equal(after.expected.outcome, "reconciliation_required");
});

test("frozen provenance references retain synthetic taint and distinct internal/source revisions", () => {
  const { syntheticSummary, syntheticDerivative, sourceRevisionUnknown, correctionOrderingUnknown } = frozenProvenanceReferences;
  assert.equal(syntheticSummary.revision, 7);
  assert.equal(syntheticSummary.sourceRevision, "vendor-z2");
  assert.equal(syntheticSummary.provenance.kind, "synthetic");
  assert.equal(syntheticSummary.provenance.containsSynthetic, true);
  assert.equal(syntheticDerivative.provider, "garmin");
  assert.equal(syntheticDerivative.provenance.kind, "synthetic");
  assert.equal(syntheticDerivative.provenance.containsSynthetic, true);
  assert.equal(syntheticDerivative.manual, false);
  assert.deepEqual(syntheticDerivative.provenance.derivation.inputs, [{ summaryId: syntheticSummary.summaryId, revision: 7 }]);
  assert.deepEqual(sourceRevisionUnknown, { sourceRevision: null, sourceRevisionMissingReason: "not_supplied" });
  assert.equal(correctionOrderingUnknown.expected, "quarantine_without_replacement");
});

function observationFixture(id = "refresh-preserves-source-and-internal-revisions") {
  const scenario = scenarios.find((entry) => entry.id === id);
  const { state } = materialize(scenario, setups);
  return { scenario, state, observation: { result: structuredClone(scenario.expected), summaryHistory: structuredClone(state.summaries), responseBodies: [], logs: [] } };
}

test("observation assertion accepts a hand-authored matching projection, not a runtime result", () => {
  const { scenario, state, observation } = observationFixture();
  assert.doesNotThrow(() => assertWear02Observation(scenario, state, observation));
});

test("observation assertion rejects false connection success after invalid state", () => {
  const { scenario, state, observation } = observationFixture("unknown-state");
  observation.result.authorization = "verified";
  assert.throws(() => assertWear02Observation(scenario, state, observation), /expected lifecycle observations/);
});

test("observation assertion rejects token exposure in responses and logs", () => {
  const first = observationFixture();
  first.observation.responseBodies.push({ unexpectedSecret: "SYNTHETIC_ACCESS_SECRET" });
  assert.throws(() => assertWear02Observation(first.scenario, first.state, first.observation), /secret exposure/);
  const second = observationFixture();
  second.observation.logs.push({ error: "SYNTHETIC_REFRESH_SECRET" });
  assert.throws(() => assertWear02Observation(second.scenario, second.state, second.observation), /secret exposure/);
});

test("observation assertion rejects synthetic provenance loss and source revision substitution", () => {
  const first = observationFixture();
  first.observation.summaryHistory[0].provenance = { kind: "observed", containsSynthetic: false };
  assert.throws(() => assertWear02Observation(first.scenario, first.state, first.observation), /immutable summary history/);
  const second = observationFixture();
  second.observation.summaryHistory[0].sourceRevision = "7";
  assert.throws(() => assertWear02Observation(second.scenario, second.state, second.observation), /immutable summary history/);
});

test("observation assertion rejects hidden provider retries and manufactured sync success", () => {
  const first = observationFixture("exchange-outcome-unknown-no-blind-replay");
  first.observation.result.effects.automaticRetries = 1;
  assert.throws(() => assertWear02Observation(first.scenario, first.state, first.observation), /expected lifecycle observations/);
  const second = observationFixture();
  second.observation.result.lastSuccessfulSyncAt = setups.linked.clock;
  assert.throws(() => assertWear02Observation(second.scenario, second.state, second.observation), /expected lifecycle observations/);
});
