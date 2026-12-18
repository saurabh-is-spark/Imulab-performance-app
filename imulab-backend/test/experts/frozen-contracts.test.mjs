import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { materialize } from "../../../docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs";
import { bookings, paymentOutcomeCases, sessions } from "./fixtures.ts";
import { expertsV1, forfeitureCases, frozenBookings, frozenMetadata, frozenPaymentCases, laterScheduleV1, lifecycleBookingV1, reservationGroupsV1, reservationMappingCases, reservationMappingsV1, rescheduleEvidence, rescheduledBookingV1, scheduleMappingCases, scheduleMappingsV1, splitAllocationProjections, splitReservationV1, uncertainReservationV1 } from "./frozen-fixtures.ts";

const repositoryFile = (path) => new URL(`../../../${path}`, import.meta.url);
const review = JSON.parse(readFileSync(repositoryFile("docs/technical-lead/sprint/contract-review-cases.json")));

function inspectLegs(group, allocations) {
  const positiveInteger = (value) => Number.isSafeInteger(value) && value > 0;
  if (!positiveInteger(group.requiredQuantity) || group.legs.some((leg) => !positiveInteger(leg.quantity)) ||
      new Set(group.legs.map((leg) => leg.legId)).size !== group.legs.length ||
      new Set(group.legs.map((leg) => leg.entitlementId)).size !== group.legs.length ||
      group.legs.reduce((sum, leg) => sum + leg.quantity, 0) !== group.requiredQuantity) return 400;
  for (const leg of group.legs) {
    const allocation = allocations.find((entry) => entry.entitlementId === leg.entitlementId);
    if (!allocation || ["environment", "clientId", "benefitCode"].some((key) => allocation[key] !== group[key]) || leg.sourceReference !== allocation.sourceReference) return 404;
  }
  return 200;
}

test("EXPERIENCE frozen fixtures pin the unchanged 1.0.0 manifest", () => {
  const manifest = JSON.parse(readFileSync(repositoryFile("docs/technical-lead/sprint/contract-freeze.json")));
  assert.equal(manifest.version, frozenMetadata.schemaVersion);
  assert.equal(manifest.status, "FROZEN");
  assert.equal(review.status, "FROZEN");
  for (const artifact of manifest.artifacts) {
    assert.equal(createHash("sha256").update(readFileSync(repositoryFile(artifact.path))).digest("hex"), artifact.sha256, artifact.path);
  }
  assert.equal(frozenMetadata.runtimeEnabled, false);
  assert.deepEqual(frozenMetadata.approvedLiveContent, []);
  assert.deepEqual(frozenMetadata.approvedLiveAvailability, []);
});

test("frozen slots and bookings preserve immutable schedule and terms references", () => {
  assert.equal(expertsV1[0].expertId, "fixture-expert-001");
  assert.match(expertsV1[0].displayName, /Maya/);
  assert.notEqual(expertsV1[0].expertId, expertsV1[0].subjectId);
  assert.equal(new Set(expertsV1.map((entry) => entry.expertId)).size, expertsV1.length);
  assert.ok(expertsV1.every((entry) => entry.capabilities.length === 0));
  for (const mapping of scheduleMappingsV1) {
    const legacy = sessions.find((entry) => entry.id === mapping.sessionId);
    const slot = mapping.snapshot;
    assert.ok(expertsV1.some((entry) => entry.expertId === slot.expertId));
    assert.equal(mapping.legacySessionRevision, legacy.revision);
    assert.equal(slot.startAt, legacy.startsAt);
    assert.equal(slot.endAt, legacy.endsAt);
    assert.equal(slot.displayTimeZone, legacy.timeZone);
    assert.deepEqual(slot.offeringRef, { sessionTypeId: legacy.sessionType.id, version: legacy.sessionType.revision });
    assert.deepEqual(slot.availabilityRef, { availabilityId: legacy.availability.id, version: legacy.availability.revision });
    assert.deepEqual(slot.termsRef, { policyId: legacy.cancellationPolicy.id, version: legacy.cancellationPolicy.version });
    assert.ok(!JSON.stringify(slot).includes("fixture:private-"));
  }
  for (const booking of frozenBookings) {
    const legacy = bookings.find((entry) => entry.id === booking.bookingId);
    assert.equal(booking.clientId, legacy.athleteId);
    const mapping = scheduleMappingsV1.find((entry) => entry.sessionId === legacy.sessionId && entry.legacySessionRevision === legacy.sessionRevision);
    assert.equal(booking.scheduleVersionId, mapping.snapshot.scheduleVersionId);
    assert.deepEqual(booking.termsRef, mapping.snapshot.termsRef);
    assert.notEqual(booking.policyVersion, booking.termsRef.policyId);
    assert.equal(Object.hasOwn(booking, "funding"), false);
    assert.equal(Object.hasOwn(booking, "legs"), false);
  }
});

for (const fixture of scheduleMappingCases) {
  test(`schedule migration lookup: ${fixture.id}`, () => {
    const matches = fixture.candidates.filter((entry) => entry.sessionId === fixture.sessionId && entry.legacySessionRevision === fixture.legacySessionRevision);
    assert.equal(matches.length === 1 ? "mapped" : "reconciliation_required", fixture.expected);
    if (matches.length === 1) assert.notEqual(matches[0].snapshot.scheduleVersionId, laterScheduleV1.scheduleVersionId);
  });
}

for (const fixture of reservationMappingCases) {
  test(`reservation migration lookup: ${fixture.id}`, () => {
    const matches = fixture.candidates.filter((entry) => entry.environment === fixture.environment && entry.bookingId === fixture.bookingId && entry.legacyReservationId === fixture.legacyReservationId);
    assert.equal(matches.length === 1 ? "mapped" : "reconciliation_required", fixture.expected);
    if (matches.length === 1) assert.ok(reservationGroupsV1.some((entry) => entry.reservationId === matches[0].reservationId));
  });
}

test("one-allocation legacy funding resolves to a group rather than a leg", () => {
  for (const mapping of reservationMappingsV1) {
    const legacy = bookings.find((entry) => entry.id === mapping.bookingId);
    const canonical = frozenBookings.find((entry) => entry.bookingId === mapping.bookingId);
    const group = reservationGroupsV1.find((entry) => entry.reservationId === mapping.reservationId);
    assert.equal(legacy.funding.reservationId, mapping.legacyReservationId);
    assert.notEqual(mapping.reservationId, mapping.legacyReservationId);
    assert.equal(canonical.reservationId, group.reservationId);
    assert.equal(group.targetOperationId, canonical.bookingId);
    assert.equal(group.clientId, canonical.clientId);
    assert.equal(group.legs.length, 1);
    assert.equal(group.legs[0].entitlementId, legacy.funding.entitlementId);
    assert.notEqual(canonical.reservationId, group.legs[0].legId);
    assert.equal(group.status, legacy.funding.status);
    assert.equal(group.requiredQuantity, group.legs[0].quantity);
  }
});

test("multi-leg group requires positive exact totals and matching allocation identities", () => {
  assert.equal(inspectLegs(splitReservationV1, splitAllocationProjections), 200);
  for (const quantity of [0, -1, 0.5, NaN]) {
    assert.equal(inspectLegs({ ...splitReservationV1, legs: [{ ...splitReservationV1.legs[0], quantity }, splitReservationV1.legs[1]] }, splitAllocationProjections), 400);
  }
  assert.equal(inspectLegs({ ...splitReservationV1, requiredQuantity: 3 }, splitAllocationProjections), 400);
  assert.equal(inspectLegs({ ...splitReservationV1, legs: [splitReservationV1.legs[0], { ...splitReservationV1.legs[0], legId: "fixture-other-leg" }] }, splitAllocationProjections), 400);
  assert.equal(inspectLegs({ ...splitReservationV1, legs: [splitReservationV1.legs[0], { ...splitReservationV1.legs[1], legId: splitReservationV1.legs[0].legId }] }, splitAllocationProjections), 400);
  for (const key of ["environment", "clientId", "benefitCode", "sourceReference"]) {
    assert.equal(inspectLegs(splitReservationV1, [{ ...splitAllocationProjections[0], [key]: "fixture-other" }, splitAllocationProjections[1]]), 404, key);
  }
  for (const allocation of splitAllocationProjections) {
    assert.equal(Object.hasOwn(allocation, "status"), false);
    assert.ok(allocation.quantity >= allocation.reservedQuantity + allocation.consumedQuantity);
    assert.equal(allocation.verificationScope, "synthetic");
  }
});

test("frozen payment expectations name reservation group state separately from resolution", () => {
  const identifiers = { pending: "booking-payment-pending", definitive_failure: "booking-payment-failure", unknown: "booking-payment-unknown" };
  for (const fixture of frozenPaymentCases) {
    const canonical = review.cases.find((entry) => entry.id === identifiers[fixture.outcome]);
    const legacy = paymentOutcomeCases.find((entry) => entry.outcome === fixture.outcome);
    assert.equal(canonical.expected.bookingStatus, fixture.bookingStatus);
    assert.equal(canonical.expected.reservationGroupStatus, fixture.reservationGroupStatus);
    assert.equal(canonical.expected.allocatedSeats, fixture.allocatedSeats);
    assert.equal(legacy.booking.status, fixture.bookingStatus);
    assert.equal(Object.hasOwn(fixture, "allocationStatus"), false);
  }
  assert.equal(uncertainReservationV1.status, "reserved");
  assert.equal(uncertainReservationV1.resolution, "reconciliation_required");
  assert.deepEqual(uncertainReservationV1.legs, splitReservationV1.legs);
  assert.ok(Date.parse("2026-09-18T10:30:01.000Z") > Date.parse(uncertainReservationV1.expiresAt));
  const canonical = materialize(review.cases.find((entry) => entry.id === "booking-payment-unknown"));
  assert.equal(canonical.state.reservationGroups[0].status, "reserved");
});

test("lifecycle change retains old schedule; explicit reschedule retains history", () => {
  assert.notEqual(lifecycleBookingV1.revision, frozenBookings[0].revision);
  assert.equal(lifecycleBookingV1.scheduleVersionId, frozenBookings[0].scheduleVersionId);
  assert.deepEqual(lifecycleBookingV1.termsRef, frozenBookings[0].termsRef);
  assert.notEqual(laterScheduleV1.revision, laterScheduleV1.scheduleVersion);
  assert.notEqual(laterScheduleV1.startAt, scheduleMappingsV1[0].snapshot.startAt);
  assert.equal(frozenBookings[0].scheduleVersionId, scheduleMappingsV1[0].snapshot.scheduleVersionId);
  assert.equal(rescheduleEvidence.expectedScheduleVersionId, frozenBookings[0].scheduleVersionId);
  assert.equal(rescheduleEvidence.expectedRevision, frozenBookings[0].revision);
  assert.deepEqual(rescheduleEvidence.history[0].previous, frozenBookings[0]);
  assert.deepEqual(rescheduleEvidence.history[0].next, rescheduledBookingV1);
  assert.equal(rescheduledBookingV1.scheduleVersionId, laterScheduleV1.scheduleVersionId);
  assert.equal(rescheduleEvidence.verificationScope, "synthetic");
  assert.equal(rescheduleEvidence.leakedHolds, 0);
});

for (const fixture of forfeitureCases) {
  test(`legacy forfeiture requires policy and event: ${fixture.id}`, () => {
    const evidenced = fixture.policy !== null && fixture.evidence !== null &&
      fixture.policy.policyVersion === fixture.evidence.policyVersion && fixture.policy.consumptionMilestone === fixture.evidence.milestone &&
      fixture.evidence.bookingId === "fixture-booking-002" && fixture.evidence.reservationId === "fixture-reservation-group-001";
    assert.equal(fixture.status, evidenced ? "consumed" : "reserved");
    assert.equal(fixture.resolution, evidenced ? "clear" : "reconciliation_required");
    assert.equal(fixture.creditedQuantity, 0);
  });
}
