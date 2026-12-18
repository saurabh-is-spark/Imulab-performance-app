import assert from "node:assert/strict";
import { test } from "node:test";
import { fixtureMetadata, labEventScenarios, numericResultFixtures } from "./fixtures/lab-events.mjs";
import { parseNumericResult } from "../../src/lab/canonical.mjs";
import { verifyLabEventScenario } from "./verify-scenario.mjs";

const clinicalTables = ["patients", "orders", "samples", "markerResults", "revisions"];

test("fixtures are explicitly synthetic, unapproved and cover every LAB-03 scenario", () => {
  assert.equal(fixtureMetadata.synthetic, true);
  assert.equal(fixtureMetadata.vendorApproved, false);
  assert.equal(new Set(labEventScenarios.map((scenario) => scenario.id)).size, labEventScenarios.length);
  const coverage = new Set(labEventScenarios.flatMap((scenario) => scenario.covers));
  for (const required of ["vendor-auth", "unknown-accession", "duplicate", "partial", "final", "stale", "corrected", "nonnumeric"]) {
    assert.ok(coverage.has(required), required);
  }
});

for (const scenario of labEventScenarios) {
  test(`fixture consistency: ${scenario.id}`, () => {
    let previous = scenario.initial;
    for (const step of scenario.steps) {
      const { decision, reason, persisted } = step.expected;
      const body = step.request.payload;
      assert.deepEqual(Object.keys(persisted).sort(), Object.keys(scenario.initial).sort());
      assert.ok(body.labId.startsWith("synthetic-"));
      assert.ok(body.eventId.startsWith("synthetic-"));
      assert.ok(body.externalSampleId.startsWith("SYNTHETIC-"));
      assert.ok(["applied", "rejected", "duplicate", "quarantined", "ignored"].includes(decision));

      if (decision !== "applied") {
        for (const table of clinicalTables) assert.deepEqual(persisted[table], previous[table], table);
      }
      if (decision === "duplicate") assert.deepEqual(persisted, previous);
      if (decision === "rejected") {
        assert.notEqual(step.request.authentication, "valid");
        assert.deepEqual(persisted.events, previous.events);
        assert.deepEqual(persisted.quarantine, previous.quarantine);
        assert.deepEqual(persisted.securityAudit.at(-1), {
          type: "lab_auth_denied", labId: body.labId, reason, receivedAt: step.request.receivedAt,
        });
      } else {
        assert.equal(step.request.authentication, "valid");
      }
      if (decision === "quarantined") {
        assert.equal(persisted.quarantine.length, previous.quarantine.length + 1);
        assert.equal(persisted.quarantine.at(-1).reason, reason);
        assert.equal(persisted.quarantine.at(-1).status, "open");
        assert.deepEqual(persisted.quarantine.at(-1).rawPayload, body);
      } else {
        assert.deepEqual(persisted.quarantine, previous.quarantine);
      }
      if (decision === "applied") {
        const current = persisted.samples[0];
        assert.equal(current.currentRevision, body.revision);
        assert.equal(current.resultStatus, body.resultStatus);
        assert.equal(current.status, body.resultStatus === "partial" ? "received" : "complete");
        assert.equal(persisted.orders[0].status, current.status);
        assert.equal(persisted.revisions.length, previous.revisions.length + 1);
        assert.deepEqual(persisted.revisions.slice(0, -1), previous.revisions);
        assert.deepEqual(persisted.revisions.at(-1).markerResults, persisted.markerResults);
        for (const priorMarker of previous.markerResults) {
          const currentMarker = persisted.markerResults.find((marker) => marker.markerKey === priorMarker.markerKey);
          assert.ok(currentMarker, "partial/final/correction cannot delete an omitted marker");
          assert.equal(currentMarker.id, priorMarker.id, "stable clinical row identity");
          if (!body.markers.some((marker) => marker.markerKey === priorMarker.markerKey)) {
            assert.deepEqual(currentMarker, priorMarker);
          }
        }
        for (const input of body.markers) {
          const currentMarker = persisted.markerResults.find((marker) => marker.markerKey === input.markerKey);
          assert.ok(currentMarker);
          for (const field of ["valueRaw", "unit", "sourceFlag", "sourceRange"]) {
            assert.equal(currentMarker[field], input[field], field);
          }
          assert.equal(currentMarker.valueNumeric, parseNumericResult(input.valueRaw));
        }
      }
      assert.equal(new Set(persisted.events.map((event) => `${event.labId}:${event.eventId}`)).size, persisted.events.length);
      assert.equal(new Set(persisted.markerResults.map((marker) => marker.id)).size, persisted.markerResults.length);
      previous = persisted;
    }
  });
}

for (const fixture of numericResultFixtures) {
  test(`current numeric parser preserves ${JSON.stringify(fixture.raw)}`, () => {
    assert.equal(parseNumericResult(fixture.raw), fixture.numeric);
  });
}

test("driver verifier detects a missing persisted marker even when disposition is correct", async () => {
  const scenario = labEventScenarios.find((entry) => entry.id === "trusted-accession-valid-auth");
  const brokenSnapshot = structuredClone(scenario.steps[0].expected.persisted);
  brokenSnapshot.markerResults = [];
  await assert.rejects(verifyLabEventScenario(scenario, {
    reset: async () => {},
    ingest: async () => ({ decision: "applied", reason: null }),
    snapshot: async () => brokenSnapshot,
  }), /persisted records/);
});

test("driver verifier detects a wrong quarantine decision without needing a database", async () => {
  const scenario = labEventScenarios.find((entry) => entry.id.startsWith("unknown-accession"));
  await assert.rejects(verifyLabEventScenario(scenario, {
    reset: async () => {},
    ingest: async () => ({ decision: "applied", reason: null }),
    snapshot: async () => structuredClone(scenario.initial),
  }), /disposition/);
});
