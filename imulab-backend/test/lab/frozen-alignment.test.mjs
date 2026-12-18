import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fixtureMetadata, labEventScenarios } from "./fixtures/lab-events.mjs";
import { materialize } from "../../../docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs";

const root = new URL("../../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const readJson = (path) => JSON.parse(read(path));
const freeze = readJson("docs/technical-lead/sprint/contract-freeze.json");
const original = readJson("docs/technical-lead/sprint/contract-fixtures.json");
const supplemental = readJson("docs/technical-lead/sprint/contract-review-cases.json");
const cases = [...original.policyCases, ...original.transitionCases, ...supplemental.cases];
const byId = new Map(cases.map((entry) => [entry.id, entry]));
const localById = new Map(labEventScenarios.map((entry) => [entry.id, entry]));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

test("LAB metadata pins frozen 1.0.0 while adapter execution and vendor approval remain unavailable", () => {
  assert.equal(freeze.status, "FROZEN");
  assert.equal(fixtureMetadata.contractVersion, freeze.version);
  assert.equal(fixtureMetadata.frozenContractCommit, "8b85aeac9c4516fd1c5d944c69f2667056fc67fb");
  assert.equal(fixtureMetadata.dispatchCommit, "ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d");
  assert.equal(fixtureMetadata.fixtureSchemaVersion, "lab-event-scenario-v1");
  assert.equal(fixtureMetadata.targetFixtureSchemaVersion, "fixture-input-v1");
  assert.equal(fixtureMetadata.synthetic, true);
  assert.equal(fixtureMetadata.vendorApproved, false);
  assert.equal(fixtureMetadata.execution, "BLOCKED_DRIVER_BINDING");
  assert.equal(freeze.fixtures.runtimeExecution, "NOT_ACCEPTED");
  assert.equal(freeze.externalActions.productionEnabled, false);
  assert.equal(freeze.security.gate, "NOT_PASSED");
});

test("the selected adapter and all normative artifacts match the freeze manifest", () => {
  assert.equal(freeze.fixtures.selectedAdapter, "TL-02_PLATFORM_BINDING.md");
  for (const artifact of freeze.artifacts) {
    assert.equal(sha256(read(artifact.path)), artifact.sha256, artifact.path);
  }
});

test("alignment preserves all 18 original scenarios and 25 delivery expectations", () => {
  assert.equal(labEventScenarios.length, 18);
  assert.equal(labEventScenarios.reduce((total, scenario) => total + scenario.steps.length, 0), 25);
  assert.equal(sha256(JSON.stringify(labEventScenarios)), "392b1c24eb53609436da358f2946a27366a7ea7eb34f56766f1fea79be345f22");
});

test("all 117 canonical specifications normalize independently without claiming runtime execution", () => {
  assert.equal(cases.length, freeze.fixtures.uniqueSpecifications);
  assert.equal(byId.size, cases.length);
  for (const entry of cases) {
    assert.equal(entry.execution, "BLOCKED_DRIVER_BINDING", entry.id);
    const first = materialize(entry);
    const second = materialize(entry);
    assert.deepEqual(first, second, entry.id);
    assert.notEqual(first.state, second.state, entry.id);
  }
});

test("stale receipt and collision expectations agree with frozen blood semantics", () => {
  const sharedStale = byId.get("lab-stale-receipt");
  const localStale = localById.get("stale-revision-arrives-after-final").steps[0].expected;
  assert.equal(sharedStale.input.approvedComparatorResult, "strictly_older");
  assert.equal(sharedStale.expected.clinicalWrites, 0);
  assert.equal(localStale.decision, sharedStale.expected.receiptDisposition);
  assert.equal(localStale.reason, sharedStale.expected.reason);
  assert.equal(sharedStale.expected.vendorHttpAcknowledgement, "vendor_contract_required");

  const sharedCollision = byId.get("lab-event-collision");
  for (const field of ["environment", "integrationId", "labId", "operation", "eventId"]) {
    assert.ok(sharedCollision.input[field], field);
  }
  assert.equal(sharedCollision.expected.clinicalWrites, 0);
  assert.equal(localById.get("event-id-reused-with-different-content").steps[0].expected.decision,
    sharedCollision.expected.disposition);
});

test("unknown accession and immutable correction snapshots retain frozen guarantees", () => {
  assert.equal(byId.get("unknown-accession").expected.clientAttachmentWrites, 0);
  const unknown = localById.get("unknown-accession-cannot-attach-by-patient-or-client-hint");
  assert.equal(unknown.steps[0].expected.decision, "quarantined");
  for (const table of ["patients", "orders", "samples", "markerResults"]) {
    assert.deepEqual(unknown.steps[0].expected.persisted[table], unknown.initial[table]);
  }

  assert.equal(byId.get("corrected-result").expected.preservePrior, true);
  const sequence = localById.get("partial-final-corrected-sequence");
  const final = sequence.steps[2].expected.persisted;
  const correction = sequence.steps[4].expected.persisted;
  assert.deepEqual(correction.revisions.slice(0, -1), final.revisions);
  assert.equal(correction.revisions.at(-1).correctsRevision, final.samples[0].currentRevision);
  assert.deepEqual(sequence.steps[5].expected.persisted, correction);
});

test("observation selectors and partial exports remain exact, action-specific driver requirements", () => {
  const selected = materialize(byId.get("authorized-exact-observation"));
  const selector = selected.state.grants[0].selector;
  assert.deepEqual(selector.observationIds, ["observation-b12-total-1"]);
  for (const field of ["panelIds", "observationIds", "analyteKeys"]) assert.ok(Object.hasOwn(selector, field));
  assert.equal(byId.get("legacy-ambiguous-marker-name").expected.widenToAll, false);
  assert.equal(byId.get("read-is-not-export").expected.exportWrites, 0);
  const limited = byId.get("limited-export-panel-narrative").expected;
  assert.equal(limited.narrativeExposed, false);
  assert.equal(limited.scoreExposed, false);
  assert.equal(limited.clientProseFiltering, false);
});
