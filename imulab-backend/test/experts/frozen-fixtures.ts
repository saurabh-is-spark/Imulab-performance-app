import type { BookingV1, ExpertV1, LegacyReservationMappingV1, LegacyScheduleMappingV1, ReservationGroupV1, SessionSlotV1 } from "../../../imulab-client/lib/expertSessionTypes.ts";
import { bookings, entitlement, experts, sessions, sessionTypes } from "./fixtures.ts";

export const frozenMetadata = {
  schemaVersion: "1.0.0", freezeCommit: "8b85aeac9c4516fd1c5d944c69f2667056fc67fb",
  integrationBase: "ce3fffd", environment: "staging", dataMode: "synthetic",
  runtimeEnabled: false, approvedLiveContent: [], approvedLiveAvailability: [],
} as const;

export const expertsV1: ExpertV1[] = experts.map((expert) => ({
  expertId: expert.id, subjectId: expert.subjectId, displayName: expert.displayName,
  capabilities: [], status: expert.approval,
}));

export const scheduleMappingsV1: LegacyScheduleMappingV1[] = [
  { session: sessions[0], scheduleVersionId: "fixture-schedule-001-v1" },
  { session: sessions[1], scheduleVersionId: "fixture-schedule-002-v1" },
  { session: sessions[2], scheduleVersionId: "fixture-schedule-003-v1" },
].map(({ session, scheduleVersionId }) => {
  const offering = sessionTypes.find((entry) => entry.id === session.sessionType.id)!;
  return {
    sessionId: session.id,
    legacySessionRevision: session.revision,
    snapshot: {
      slotId: session.id, expertId: session.expertId, revision: session.revision,
      scheduleVersionId, scheduleVersion: 1, startAt: session.startsAt, endAt: session.endsAt,
      displayTimeZone: session.timeZone, capacity: session.capacity,
      bufferBeforeMinutes: offering.bufferBeforeMinutes, bufferAfterMinutes: offering.bufferAfterMinutes,
      approvalMode: session.approvalMode === "expert_approval" ? "request" : "instant",
      deliveryMode: session.delivery.mode === "online" ? "remote" : "in_person",
      offeringRef: { sessionTypeId: session.sessionType.id, version: session.sessionType.revision },
      availabilityRef: { availabilityId: session.availability.id, version: session.availability.revision },
      termsRef: { policyId: session.cancellationPolicy.id, version: session.cancellationPolicy.version },
    },
  };
});

export const reservationMappingsV1: LegacyReservationMappingV1[] = [
  { environment: "staging", bookingId: "fixture-booking-002", legacyReservationId: "fixture-reservation-001", reservationId: "fixture-reservation-group-001" },
  { environment: "staging", bookingId: "fixture-booking-004", legacyReservationId: "fixture-reservation-002", reservationId: "fixture-reservation-group-002" },
];

export const reservationGroupsV1: ReservationGroupV1[] = [
  {
    reservationId: "fixture-reservation-group-001", environment: "staging", targetOperationId: "fixture-booking-002",
    clientId: entitlement.athleteId, benefitCode: entitlement.benefitKey, requiredQuantity: 1,
    status: "consumed", resolution: "clear", expiresAt: "2026-09-18T10:15:00.000Z", revision: 2,
    legs: [{ legId: "fixture-leg-001", entitlementId: entitlement.id, quantity: 1, sourceReference: entitlement.sourceEventReference }],
  },
  {
    reservationId: "fixture-reservation-group-002", environment: "staging", targetOperationId: "fixture-booking-004",
    clientId: entitlement.athleteId, benefitCode: entitlement.benefitKey, requiredQuantity: 1,
    status: "reserved", resolution: "clear", expiresAt: "2026-09-18T11:00:00.000Z", revision: 1,
    legs: [{ legId: "fixture-leg-002", entitlementId: entitlement.id, quantity: 1, sourceReference: entitlement.sourceEventReference }],
  },
];

export const frozenBookings: BookingV1[] = bookings.map((booking) => ({
  bookingId: booking.id, clientId: booking.athleteId, slotId: booking.sessionId, revision: booking.revision,
  status: booking.status,
  reservationId: booking.funding.kind === "entitlement"
    ? reservationMappingsV1.find((entry) => entry.bookingId === booking.id)!.reservationId : null,
  scheduleVersionId: scheduleMappingsV1.find((entry) => entry.sessionId === booking.sessionId && entry.legacySessionRevision === booking.sessionRevision)!.snapshot.scheduleVersionId,
  termsRef: { policyId: booking.cancellationPolicy.id, version: booking.cancellationPolicy.version },
  policyVersion: "fixture-booking-decision-v1",
}));

export const splitReservationV1: ReservationGroupV1 = {
  reservationId: "fixture-reservation-group-split", environment: "staging", targetOperationId: "fixture-booking-split",
  clientId: "fixture-athlete-003", benefitCode: "fixture-session-benefit", requiredQuantity: 2,
  status: "reserved", resolution: "clear", expiresAt: "2026-09-18T10:30:00.000Z", revision: 1,
  legs: [
    { legId: "fixture-split-leg-001", entitlementId: "fixture-allocation-001", quantity: 1, sourceReference: "fixture-purchase-001" },
    { legId: "fixture-split-leg-002", entitlementId: "fixture-allocation-002", quantity: 1, sourceReference: "fixture-purchase-002" },
  ],
};

export const splitAllocationProjections = [
  { entitlementId: "fixture-allocation-001", environment: "staging", clientId: "fixture-athlete-003", benefitCode: "fixture-session-benefit", quantity: 2, reservedQuantity: 1, consumedQuantity: 0, validFrom: "2026-09-01T00:00:00.000Z", validUntil: "2026-11-01T00:00:00.000Z", sourceReference: "fixture-purchase-001", verificationScope: "synthetic" },
  { entitlementId: "fixture-allocation-002", environment: "staging", clientId: "fixture-athlete-003", benefitCode: "fixture-session-benefit", quantity: 2, reservedQuantity: 1, consumedQuantity: 0, validFrom: "2026-09-01T00:00:00.000Z", validUntil: "2026-11-01T00:00:00.000Z", sourceReference: "fixture-purchase-002", verificationScope: "synthetic" },
];

export const uncertainReservationV1: ReservationGroupV1 = { ...splitReservationV1, resolution: "reconciliation_required", revision: 2 };
export const frozenPaymentCases = [
  { outcome: "pending", bookingStatus: "held", reservationGroupStatus: "reserved", resolution: "clear", allocatedSeats: 1 },
  { outcome: "definitive_failure", bookingStatus: "expired", reservationGroupStatus: "released", resolution: "clear", allocatedSeats: 0 },
  { outcome: "unknown", bookingStatus: "reconciliation_required", reservationGroupStatus: "reserved", resolution: "reconciliation_required", allocatedSeats: 1 },
] as const;

export const scheduleMappingCases = [
  { id: "exact-historical-schedule", sessionId: sessions[0].id, legacySessionRevision: 1, candidates: [scheduleMappingsV1[0]], expected: "mapped" },
  { id: "missing-schedule", sessionId: sessions[0].id, legacySessionRevision: 99, candidates: scheduleMappingsV1, expected: "reconciliation_required" },
  { id: "ambiguous-schedule", sessionId: sessions[0].id, legacySessionRevision: 1, candidates: [scheduleMappingsV1[0], { ...scheduleMappingsV1[0], snapshot: { ...scheduleMappingsV1[0].snapshot, scheduleVersionId: "fixture-ambiguous-snapshot" } }], expected: "reconciliation_required" },
] as const;

export const reservationMappingCases = [
  { id: "exact-reservation", bookingId: "fixture-booking-002", legacyReservationId: "fixture-reservation-001", environment: "staging", candidates: reservationMappingsV1, expected: "mapped" },
  { id: "entitlement-is-not-reservation", bookingId: "fixture-booking-002", legacyReservationId: entitlement.id, environment: "staging", candidates: reservationMappingsV1, expected: "reconciliation_required" },
  { id: "wrong-environment", bookingId: "fixture-booking-002", legacyReservationId: "fixture-reservation-001", environment: "production", candidates: reservationMappingsV1, expected: "reconciliation_required" },
  { id: "ambiguous-reservation", bookingId: "fixture-booking-002", legacyReservationId: "fixture-reservation-001", environment: "staging", candidates: [reservationMappingsV1[0], { ...reservationMappingsV1[0], reservationId: "fixture-ambiguous-group" }], expected: "reconciliation_required" },
] as const;

export const laterScheduleV1: SessionSlotV1 = {
  ...scheduleMappingsV1[0].snapshot, revision: 3, scheduleVersionId: "fixture-schedule-001-v2", scheduleVersion: 2,
  startAt: "2026-10-27T09:00:00.000Z", endAt: "2026-10-27T09:30:00.000Z",
};
export const lifecycleBookingV1: BookingV1 = { ...frozenBookings[0], revision: 2, status: "completed" };
export const rescheduledBookingV1: BookingV1 = { ...frozenBookings[0], revision: 2, scheduleVersionId: laterScheduleV1.scheduleVersionId, termsRef: laterScheduleV1.termsRef };
export const rescheduleEvidence = {
  expectedRevision: frozenBookings[0].revision, expectedScheduleVersionId: frozenBookings[0].scheduleVersionId,
  policyReference: "fixture-reschedule-policy-v1", verificationScope: "synthetic",
  history: [{ previous: frozenBookings[0], next: rescheduledBookingV1 }], leakedHolds: 0,
};

export const forfeiturePolicy = { policyVersion: "fixture-forfeiture-policy-v1", consumptionMilestone: "forfeiture_confirmed", verificationScope: "synthetic" };
export const forfeitureEvidence = { eventId: "fixture-forfeiture-event-001", bookingId: "fixture-booking-002", reservationId: "fixture-reservation-group-001", policyVersion: forfeiturePolicy.policyVersion, milestone: forfeiturePolicy.consumptionMilestone, verificationScope: "synthetic" };
export const forfeitureCases = [
  { id: "pinned-policy-and-event", policy: forfeiturePolicy, evidence: forfeitureEvidence, status: "consumed", resolution: "clear", creditedQuantity: 0 },
  { id: "missing-policy", policy: null, evidence: forfeitureEvidence, status: "reserved", resolution: "reconciliation_required", creditedQuantity: 0 },
  { id: "missing-event", policy: forfeiturePolicy, evidence: null, status: "reserved", resolution: "reconciliation_required", creditedQuantity: 0 },
  { id: "wrong-policy-event", policy: forfeiturePolicy, evidence: { ...forfeitureEvidence, policyVersion: "fixture-other-policy" }, status: "reserved", resolution: "reconciliation_required", creditedQuantity: 0 },
] as const;
