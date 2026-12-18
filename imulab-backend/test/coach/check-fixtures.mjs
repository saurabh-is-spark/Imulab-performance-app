import assert from "node:assert/strict";
import { actors, clock, fixtureStage, grants, mutationCases, panels, readCases, relationships, resources, revokeSequence } from "./grants.fixtures.mjs";
import "./frozen-contract.test.mjs";

function assertUnique(values) {
  assert.equal(new Set(values).size, values.length);
}

assert.equal(fixtureStage, "SUPERSEDED_DRAFT_NOT_DRIVER_INPUT");

assertUnique(readCases.map((entry) => entry.id));
assertUnique(mutationCases.map((entry) => entry.id));
assertUnique(Object.values(grants).map((entry) => entry.id));
assertUnique(Object.values(actors).filter(Boolean).map((actor) => actor.subjectId));

assert.deepEqual(new Set(Object.values(relationships).map((entry) => entry.state)), new Set(["request", "approved", "rejected", "revoked"]));

for (const entry of Object.values(grants)) {
  assert.ok(resources.includes(entry.resource));
  assert.equal(entry.action, "read");
  assert.ok(Object.values(actors).some((actor) => actor?.subjectId === entry.approvedBy && actor.clientId === entry.athleteId));
  assert.ok(Object.values(relationships).some((relationship) => relationship.id === entry.relationshipId));
  assert.ok(Number.isFinite(Date.parse(entry.approvedAt)));
  assert.ok(entry.version > 0);
  if (entry.state === "revoked") {
    assert.equal(entry.revokedBy, actors.athleteA.subjectId);
    assert.ok(Number.isFinite(Date.parse(entry.revokedAt)));
  }
}

for (const entry of readCases) {
  assert.ok(entry.actor in actors, entry.id);
  assert.ok(entry.relationship === null || entry.relationship in relationships, entry.id);
  assert.ok(resources.includes(entry.resource.kind), entry.id);
  assert.ok(Number.isFinite(Date.parse(entry.at)), entry.id);
  assert.ok(entry.grantRefs.every((reference) => reference in grants), entry.id);
  assert.ok(entry.expected.reason.length > 0, entry.id);
  if (entry.expected.decision === "deny") {
    assert.deepEqual(entry.expected.selected, [], entry.id);
    continue;
  }
  assert.equal(entry.expected.decision, "allow", entry.id);
  assert.equal(relationships[entry.relationship].state, "approved", entry.id);
  assert.equal(actors[entry.actor].subjectId, relationships[entry.relationship].recipientId, entry.id);
  assert.ok(entry.expected.selected.length > 0, entry.id);
  const resourceGrant = entry.grantRefs.map((reference) => grants[reference]).find((candidate) => candidate.resource === entry.resource.kind);
  assert.ok(resourceGrant, entry.id);
  assert.equal(resourceGrant.state, "approved", entry.id);
  assert.equal(resourceGrant.athleteId, entry.resource.athleteId, entry.id);
  assert.ok(Date.parse(resourceGrant.approvedAt) <= Date.parse(entry.at), entry.id);
  assert.ok(Date.parse(entry.at) < Date.parse(resourceGrant.expiresAt), entry.id);
  if (entry.resource.kind === "blood") {
    const panel = Object.values(panels).find((candidate) => candidate.id === entry.resource.panelId);
    assert.ok(panel, entry.id);
    assert.ok(entry.expected.selected.every((markerId) => panel.markers.some((marker) => marker.id === markerId)), entry.id);
  }
}

for (const grantedResource of resources) {
  for (const requestedResource of resources) {
    const entry = readCases.find((candidate) => candidate.id === `independent-${grantedResource}-to-${requestedResource}`);
    assert.ok(entry);
    assert.equal(entry.expected.decision, grantedResource === requestedResource ? "allow" : "deny");
  }
  for (const prefix of ["roster-only", "booking-only", "relationship-revoke"]) {
    assert.equal(readCases.find((entry) => entry.id === `${prefix}-${grantedResource}`)?.expected.decision, "deny");
  }
}

for (const entry of mutationCases) {
  assert.ok(entry.actor in actors, entry.id);
  assert.ok(entry.relationship === null || entry.relationship in relationships, entry.id);
  assert.ok(["allow", "deny", "conflict", "idempotent"].includes(entry.expected.decision), entry.id);
  assert.ok(["request", "approved", "rejected", "revoked"].includes(entry.expected.state), entry.id);
  assert.ok(entry.expected.grantRefs.every((reference) => reference in grants), entry.id);
  if (entry.command === "approve" && entry.expected.decision === "allow") {
    assert.equal(entry.actor, "athleteA", entry.id);
    assert.deepEqual(entry.expected.grantRefs, [], entry.id);
  }
}

assert.equal(readCases.find((entry) => entry.id === "expiry-before-boundary").expected.decision, "allow");
assert.equal(readCases.find((entry) => entry.id === "expiry-at-boundary").at, clock.now);
assert.equal(readCases.find((entry) => entry.id === "expiry-at-boundary").expected.decision, "deny");
assert.equal(readCases.find((entry) => entry.id === "expiry-after-boundary").expected.decision, "deny");
assert.ok(revokeSequence.steps[0].expectedVisibleMarkerIds.length > 0);
assert.ok(revokeSequence.steps.slice(1).every((step) => step.expectedVisibleMarkerIds.length === 0));

console.log(`Historical COACH-02 draft integrity passed: ${readCases.length} read expectations, ${mutationCases.length} mutation expectations, ${revokeSequence.steps.length} revoke/cache steps. These are superseded draft inputs, not the frozen driver contract. Frozen specification checks follow; runtime authorization is not exercised.`);
