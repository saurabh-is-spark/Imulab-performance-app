import type {
  Availability,
  Booking,
  BookingStatus,
  CancellationPolicy,
  ExpertDirectoryEntry,
  ExpertProfile,
  ExperienceError,
  ExperienceRecord,
  GroupSession,
  Session,
  SessionListing,
  SessionType,
  SubscriptionEntitlement,
  VersionedExpertContent,
  Waitlist,
} from "../../../imulab-client/lib/expertSessionTypes.ts";

export const fixtureMetadata = {
  contractVersion: "exp-01.v1-proposed",
  synthetic: true,
  liveEnabled: false,
  interfaceApproval: "pending_TL-02",
  contentApproval: "pending_TL-03",
} as const;

export const fixtureInstant = "2026-09-18T10:00:00.000Z";

export function record(id: string, revision = 1): ExperienceRecord {
  return {
    id,
    contractVersion: fixtureMetadata.contractVersion,
    revision,
    createdAt: fixtureInstant,
    updatedAt: fixtureInstant,
  };
}

export function content(id: string, authorExpertId = "fixture-expert-001", version = 1): VersionedExpertContent {
  return {
    id,
    version,
    authorExpertId,
    artifactReference: `fixture:${id}/v${version}`,
    locale: "en-GB",
    review: {
      state: "approved",
      reviewerSubjectId: "fixture-reviewer-001",
      approvedAt: fixtureInstant,
      rightsReference: "fixture-rights-only",
      approvalScope: "synthetic_fixture_only",
    },
  };
}

export const experts: ExpertProfile[] = [
  {
    ...record("fixture-expert-001"),
    subjectId: "fixture-subject-expert-001",
    displayName: "Maya (synthetic fixture)",
    specialties: ["mental_performance"],
    timeZone: "Europe/London",
    approval: "approved",
    approvedBySubjectId: "fixture-expert-reviewer-001",
    approvedAt: fixtureInstant,
    biography: content("fixture-biography-001"),
    sessionTypeIds: ["fixture-session-type-001", "fixture-session-type-002"],
  },
  {
    ...record("fixture-expert-002"),
    subjectId: "fixture-subject-expert-002",
    displayName: "Example expert B (synthetic fixture)",
    specialties: ["performance_coaching"],
    timeZone: "America/New_York",
    approval: "approved",
    approvedBySubjectId: "fixture-expert-reviewer-001",
    approvedAt: fixtureInstant,
    biography: content("fixture-biography-002", "fixture-expert-002"),
    sessionTypeIds: ["fixture-session-type-003"],
  },
];

export const directoryEntry: ExpertDirectoryEntry = {
  expertId: "fixture-expert-001",
  displayName: "Maya (synthetic fixture)",
  specialties: ["mental_performance"],
  timeZone: "Europe/London",
  biography: { id: "fixture-biography-001", version: 1 },
  sessionTypeIds: ["fixture-session-type-001", "fixture-session-type-002"],
};

export const cancellationPolicy: CancellationPolicy = {
  id: "fixture-cancellation-policy-001",
  version: 1,
  cutoffMinutesBeforeStart: 1440,
  beforeCutoff: "release_or_refund",
  atOrAfterCutoff: "manual_review",
  expertCancellation: "release_or_refund",
  noShow: "manual_review",
};

export const sessionTypes: SessionType[] = [
  {
    ...record("fixture-session-type-001"),
    expertId: "fixture-expert-001",
    content: content("fixture-offering-001"),
    format: "one_to_one",
    deliveryModes: ["online"],
    durationMinutes: 30,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,
    capacity: 1,
    approvalMode: "instant",
    requestHoldMinutes: 15,
    price: { currency: "GBP", amountMinor: 0 },
    entitlementBenefitKey: null,
    cancellationPolicy,
  },
  {
    ...record("fixture-session-type-002"),
    expertId: "fixture-expert-001",
    content: content("fixture-offering-002"),
    format: "group",
    deliveryModes: ["in_person"],
    durationMinutes: 60,
    bufferBeforeMinutes: 10,
    bufferAfterMinutes: 10,
    capacity: 2,
    approvalMode: "instant",
    requestHoldMinutes: 15,
    price: { currency: "GBP", amountMinor: 1200 },
    entitlementBenefitKey: "fixture-session-benefit",
    cancellationPolicy,
  },
  {
    ...record("fixture-session-type-003"),
    expertId: "fixture-expert-002",
    content: content("fixture-offering-003", "fixture-expert-002"),
    format: "one_to_one",
    deliveryModes: ["online", "in_person"],
    durationMinutes: 30,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,
    capacity: 1,
    approvalMode: "expert_approval",
    requestHoldMinutes: 60,
    price: { currency: "GBP", amountMinor: 3500 },
    entitlementBenefitKey: "fixture-session-benefit",
    cancellationPolicy,
  },
];

export const availability: Availability[] = [
  {
    ...record("fixture-availability-001"),
    expertId: "fixture-expert-001",
    sessionTypeIds: ["fixture-session-type-001"],
    timeZone: "Europe/London",
    localStart: "2026-10-26T09:00:00",
    localEnd: "2026-10-26T09:30:00",
    startsAt: "2026-10-26T09:00:00.000Z",
    endsAt: "2026-10-26T09:30:00.000Z",
    startOffsetMinutes: 0,
    endOffsetMinutes: 0,
    startDisambiguation: "unambiguous",
    endDisambiguation: "unambiguous",
    status: "open",
    recurrenceReference: null,
  },
  {
    ...record("fixture-availability-002"),
    expertId: "fixture-expert-001",
    sessionTypeIds: ["fixture-session-type-002"],
    timeZone: "Europe/London",
    localStart: "2026-10-26T10:00:00",
    localEnd: "2026-10-26T11:00:00",
    startsAt: "2026-10-26T10:00:00.000Z",
    endsAt: "2026-10-26T11:00:00.000Z",
    startOffsetMinutes: 0,
    endOffsetMinutes: 0,
    startDisambiguation: "unambiguous",
    endDisambiguation: "unambiguous",
    status: "open",
    recurrenceReference: null,
  },
  {
    ...record("fixture-availability-003"),
    expertId: "fixture-expert-002",
    sessionTypeIds: ["fixture-session-type-003"],
    timeZone: "America/New_York",
    localStart: "2026-10-26T08:00:00",
    localEnd: "2026-10-26T08:30:00",
    startsAt: "2026-10-26T12:00:00.000Z",
    endsAt: "2026-10-26T12:30:00.000Z",
    startOffsetMinutes: -240,
    endOffsetMinutes: -240,
    startDisambiguation: "unambiguous",
    endDisambiguation: "unambiguous",
    status: "open",
    recurrenceReference: null,
  },
];

export const sessions: Session[] = availability.map((slot, index) => {
  const offering = sessionTypes[index];
  return {
    ...record(`fixture-session-00${index + 1}`),
    expertId: slot.expertId,
    sessionType: { id: offering.id, revision: offering.revision },
    availability: { id: slot.id, revision: slot.revision },
    format: offering.format,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    timeZone: slot.timeZone,
    capacity: offering.capacity,
    approvalMode: offering.approvalMode,
    cancellationPolicy,
    delivery: offering.format === "group"
      ? { mode: "in_person", venueLabel: "Synthetic venue", privateAddressReference: "fixture:private-address-001" }
      : { mode: "online", privateJoinReference: "fixture:private-join-001" },
    status: "scheduled",
  };
});

export const sessionListing: SessionListing = {
  sessionId: "fixture-session-002",
  expertId: "fixture-expert-001",
  sessionTypeId: "fixture-session-type-002",
  startsAt: "2026-10-26T10:00:00.000Z",
  endsAt: "2026-10-26T11:00:00.000Z",
  timeZone: "Europe/London",
  format: "group",
  deliveryMode: "in_person",
  venueLabel: "Synthetic venue",
  capacity: 2,
  remainingSeats: 0,
  approvalMode: "instant",
};

export const bookings: Booking[] = [
  {
    ...record("fixture-booking-001"),
    athleteId: "fixture-athlete-001",
    sessionId: "fixture-session-001",
    sessionRevision: 1,
    expertId: "fixture-expert-001",
    status: "confirmed",
    approval: "not_required",
    holdExpiresAt: null,
    idempotencyKey: "fixture-book-001",
    requestFingerprint: "fixture-fingerprint-001",
    funding: { kind: "free" },
    cancellationPolicy,
    supersedesBookingId: null,
    history: [{ eventId: "fixture-event-001", revision: 1, fromStatus: null, toStatus: "confirmed", at: fixtureInstant, actorSubjectId: "fixture-subject-athlete-001", reasonCode: "FREE_INSTANT_BOOKING" }],
  },
  {
    ...record("fixture-booking-002"),
    athleteId: "fixture-athlete-001",
    sessionId: "fixture-session-002",
    sessionRevision: 1,
    expertId: "fixture-expert-001",
    status: "confirmed",
    approval: "not_required",
    holdExpiresAt: null,
    idempotencyKey: "fixture-book-002",
    requestFingerprint: "fixture-fingerprint-002",
    funding: { kind: "entitlement", entitlementId: "fixture-entitlement-001", reservationId: "fixture-reservation-001", status: "consumed" },
    cancellationPolicy,
    supersedesBookingId: null,
    history: [{ eventId: "fixture-event-002", revision: 1, fromStatus: null, toStatus: "confirmed", at: fixtureInstant, actorSubjectId: "fixture-subject-athlete-001", reasonCode: "BENEFIT_CONFIRMED" }],
  },
  {
    ...record("fixture-booking-003"),
    athleteId: "fixture-athlete-002",
    sessionId: "fixture-session-002",
    sessionRevision: 1,
    expertId: "fixture-expert-001",
    status: "confirmed",
    approval: "not_required",
    holdExpiresAt: null,
    idempotencyKey: "fixture-book-003",
    requestFingerprint: "fixture-fingerprint-003",
    funding: { kind: "payment", quoteId: "fixture-quote-001", paymentReference: "fixture-payment-001", status: "verified_paid" },
    cancellationPolicy,
    supersedesBookingId: null,
    history: [{ eventId: "fixture-event-003", revision: 1, fromStatus: null, toStatus: "confirmed", at: fixtureInstant, actorSubjectId: "fixture-subject-athlete-002", reasonCode: "PAYMENT_VERIFIED_BY_COMMERCE" }],
  },
  {
    ...record("fixture-booking-004"),
    athleteId: "fixture-athlete-001",
    sessionId: "fixture-session-003",
    sessionRevision: 1,
    expertId: "fixture-expert-002",
    status: "requested",
    approval: "pending",
    holdExpiresAt: "2026-09-18T11:00:00.000Z",
    idempotencyKey: "fixture-book-004",
    requestFingerprint: "fixture-fingerprint-004",
    funding: { kind: "entitlement", entitlementId: "fixture-entitlement-001", reservationId: "fixture-reservation-002", status: "reserved" },
    cancellationPolicy,
    supersedesBookingId: null,
    history: [{ eventId: "fixture-event-004", revision: 1, fromStatus: null, toStatus: "requested", at: fixtureInstant, actorSubjectId: "fixture-subject-athlete-001", reasonCode: "AWAITING_EXPERT_APPROVAL" }],
  },
];

export const groupSession: GroupSession = {
  ...record("fixture-group-001"),
  sessionId: "fixture-session-002",
  capacity: 2,
  waitlistEnabled: true,
  promotionMode: "offer_hold",
  offerHoldMinutes: 15,
};

export const waitlist: Waitlist[] = [
  { ...record("fixture-waitlist-001"), athleteId: "fixture-athlete-003", groupSessionId: "fixture-group-001", joinedAt: fixtureInstant, sequence: 1, idempotencyKey: "fixture-wait-001", state: { status: "waiting" } },
  { ...record("fixture-waitlist-002"), athleteId: "fixture-athlete-004", groupSessionId: "fixture-group-001", joinedAt: fixtureInstant, sequence: 2, idempotencyKey: "fixture-wait-002", state: { status: "waiting" } },
];

export const entitlement: SubscriptionEntitlement = {
  ...record("fixture-entitlement-001"),
  authority: "commerce_projection_only",
  athleteId: "fixture-athlete-001",
  subscriptionId: "fixture-subscription-001",
  sourceEventReference: "fixture-commerce-event-001",
  benefitKey: "fixture-session-benefit",
  eligibleSessionTypeIds: ["fixture-session-type-002", "fixture-session-type-003"],
  validFrom: "2026-09-01T00:00:00.000Z",
  validUntil: "2026-11-01T00:00:00.000Z",
  totalUnits: 2,
  reservedUnits: 1,
  consumedUnits: 1,
  status: "active",
  observedAt: fixtureInstant,
};

export const timeCases = [
  { id: "london-gap", zone: "Europe/London", local: "2026-03-29T01:30:00", candidates: [], decision: "NONEXISTENT_LOCAL_TIME" },
  { id: "london-fold", zone: "Europe/London", local: "2026-10-25T01:30:00", candidates: ["2026-10-25T00:30:00.000Z", "2026-10-25T01:30:00.000Z"], decision: "AMBIGUOUS_LOCAL_TIME" },
  { id: "new-york-gap", zone: "America/New_York", local: "2026-03-08T02:30:00", candidates: [], decision: "NONEXISTENT_LOCAL_TIME" },
  { id: "new-york-fold", zone: "America/New_York", local: "2026-11-01T01:30:00", candidates: ["2026-11-01T05:30:00.000Z", "2026-11-01T06:30:00.000Z"], decision: "AMBIGUOUS_LOCAL_TIME" },
  { id: "non-hour-offset", zone: "Asia/Kathmandu", local: "2026-10-26T14:45:00", candidates: ["2026-10-26T09:00:00.000Z"], decision: "valid" },
] as const;

export const resolvedTimeCases = [
  { choice: "earlier", local: "2026-10-25T01:30:00", zone: "Europe/London", offsetMinutes: 60, instant: "2026-10-25T00:30:00.000Z" },
  { choice: "later", local: "2026-10-25T01:30:00", zone: "Europe/London", offsetMinutes: 0, instant: "2026-10-25T01:30:00.000Z" },
] as const;

export const crossZoneCase = { instant: "2026-10-26T09:00:00.000Z", zone: "America/New_York", local: "2026-10-26T05:00:00" };
export const crossingDstCase = { startsAt: "2026-10-25T00:30:00.000Z", endsAt: "2026-10-25T01:30:00.000Z", zone: "Europe/London", localStart: "2026-10-25T01:30:00", localEnd: "2026-10-25T01:30:00", startOffset: 60, endOffset: 0, elapsedMinutes: 60 };
export const overlapCases = [
  { id: "overlap", first: { interval: [540, 570], before: 0, after: 0 }, second: { interval: [560, 590], before: 0, after: 0 }, expectedConflict: true },
  { id: "adjacent", first: { interval: [540, 570], before: 0, after: 0 }, second: { interval: [570, 600], before: 0, after: 0 }, expectedConflict: false },
  { id: "first-before-buffer", first: { interval: [570, 600], before: 10, after: 0 }, second: { interval: [540, 570], before: 0, after: 0 }, expectedConflict: true },
  { id: "second-before-buffer", first: { interval: [540, 570], before: 0, after: 0 }, second: { interval: [570, 600], before: 10, after: 0 }, expectedConflict: true },
  { id: "first-after-buffer", first: { interval: [540, 570], before: 0, after: 10 }, second: { interval: [570, 600], before: 0, after: 0 }, expectedConflict: true },
  { id: "second-after-buffer", first: { interval: [570, 600], before: 0, after: 0 }, second: { interval: [540, 570], before: 0, after: 10 }, expectedConflict: true },
  { id: "combined-buffers-overlap", first: { interval: [540, 570], before: 0, after: 10 }, second: { interval: [585, 615], before: 10, after: 0 }, expectedConflict: true },
  { id: "combined-buffers-touch", first: { interval: [540, 570], before: 0, after: 10 }, second: { interval: [590, 620], before: 10, after: 0 }, expectedConflict: false },
  { id: "combined-buffers-separated", first: { interval: [540, 570], before: 0, after: 10 }, second: { interval: [600, 630], before: 10, after: 0 }, expectedConflict: false },
] as const;

export const capacityCases = [
  { id: "same-slot-race", capacity: 1, before: 0, requested: 2, acquired: 1, rejected: 1, after: 1, conflict: "SLOT_CONFLICT" },
  { id: "group-last-seat-race", capacity: 2, before: 1, requested: 2, acquired: 1, rejected: 1, after: 2, conflict: "CAPACITY_FULL" },
  { id: "pending-approval-counts", capacity: 1, before: 1, requested: 1, acquired: 0, rejected: 1, after: 1, conflict: "CAPACITY_FULL" },
] as const;

export const approvalCases = [
  { id: "instant-free", mode: "instant", approved: false, fundingReady: true, expired: false, expected: "confirmed", error: null },
  { id: "request-pending", mode: "expert_approval", approved: false, fundingReady: true, expired: false, expected: "requested", error: "APPROVAL_REQUIRED" },
  { id: "request-approved", mode: "expert_approval", approved: true, fundingReady: true, expired: false, expected: "confirmed", error: null },
  { id: "approval-after-expiry", mode: "expert_approval", approved: true, fundingReady: true, expired: true, expected: "expired", error: "HOLD_EXPIRED" },
] as const;

export const cancellationCases = [
  { id: "before-cutoff", actor: "athlete", at: "2026-10-25T08:59:59.000Z", expected: "release_or_refund" },
  { id: "at-cutoff", actor: "athlete", at: "2026-10-25T09:00:00.000Z", expected: "manual_review" },
  { id: "after-cutoff", actor: "athlete", at: "2026-10-25T09:00:01.000Z", expected: "manual_review" },
  { id: "expert-cancels", actor: "expert", at: "2026-10-26T08:55:00.000Z", expected: "release_or_refund" },
] as const;

export const cancelledBooking: Booking = {
  ...bookings[2],
  revision: 2,
  updatedAt: "2026-10-24T10:00:00.000Z",
  status: "cancelled",
  funding: { kind: "payment", quoteId: "fixture-quote-001", paymentReference: "fixture-payment-001", status: "refund_pending" },
  history: [...bookings[2].history, { eventId: "fixture-event-cancel-001", revision: 2, fromStatus: "confirmed", toStatus: "cancelled", at: "2026-10-24T10:00:00.000Z", actorSubjectId: "fixture-subject-athlete-002", reasonCode: "ATHLETE_CANCELLED_BEFORE_CUTOFF" }],
};

export const cancellationReplay = { requests: 2, bookingId: cancelledBooking.id, resultingRevision: 2, seatReleases: 1, refundIntents: 1, refundSucceeded: false, promotions: 1 };
export const waitlistCases = [
  { id: "cancellation-offer", releasedSeats: 1, eligibleSequences: [1, 2], offeredSequences: [1], holdsCreated: 1, confirmed: 0, consumedBenefits: 0 },
  { id: "cancellation-replay", releasedSeats: 0, eligibleSequences: [2], offeredSequences: [], holdsCreated: 0, confirmed: 0, consumedBenefits: 0 },
  { id: "expired-offer-next", releasedSeats: 1, eligibleSequences: [2], offeredSequences: [2], holdsCreated: 1, confirmed: 0, consumedBenefits: 0 },
] as const;

export const offeredWaitlist: Waitlist = { ...waitlist[0], revision: 2, updatedAt: "2026-10-24T10:00:00.000Z", state: { status: "offered", bookingId: "fixture-booking-offer-001", offerExpiresAt: "2026-10-24T10:15:00.000Z" } };
export const offeredBooking: Booking = {
  ...bookings[2],
  ...record("fixture-booking-offer-001"),
  createdAt: "2026-10-24T10:00:00.000Z",
  updatedAt: "2026-10-24T10:00:00.000Z",
  athleteId: "fixture-athlete-003",
  status: "held",
  holdExpiresAt: "2026-10-24T10:15:00.000Z",
  idempotencyKey: "fixture-promotion-001",
  requestFingerprint: "fixture-promotion-fingerprint-001",
  funding: { kind: "payment", quoteId: "fixture-quote-offer-001", paymentReference: "fixture-payment-offer-001", status: "pending" },
  history: [{ eventId: "fixture-event-offer-001", revision: 1, fromStatus: null, toStatus: "held", at: "2026-10-24T10:00:00.000Z", actorSubjectId: "fixture-service-waitlist", reasonCode: "WAITLIST_OFFER" }],
};
export const duplicateWaitlistJoin = { athleteId: "fixture-athlete-003", groupSessionId: "fixture-group-001", requests: 2, membershipIds: ["fixture-waitlist-001"], sequence: 1 };
export const rescheduleFailure: { originalStatus: BookingStatus; replacementStatus: BookingStatus; leakedHolds: number; extraBenefitsConsumed: number } = { originalStatus: "confirmed", replacementStatus: "expired", leakedHolds: 0, extraBenefitsConsumed: 0 };
export const entitlementCases = [
  { id: "before-validity", at: "2026-08-31T23:59:59.000Z", valid: false },
  { id: "at-start", at: "2026-09-01T00:00:00.000Z", valid: true },
  { id: "session-before-expiry", at: "2026-10-31T23:59:59.000Z", valid: true },
  { id: "session-at-expiry", at: "2026-11-01T00:00:00.000Z", valid: false },
] as const;

export const expertPermissionCases = [
  { id: "expert-edits-own", action: "availability.write", hasEditCapability: true, subject: "fixture-subject-expert-001", resourceExpertId: "fixture-expert-001", capabilityExpertId: null, expected: "allow" },
  { id: "expert-lacks-capability", action: "availability.write", hasEditCapability: false, subject: "fixture-subject-expert-001", resourceExpertId: "fixture-expert-001", capabilityExpertId: null, expected: "deny" },
  { id: "expert-edits-other", action: "availability.write", hasEditCapability: true, subject: "fixture-subject-expert-002", resourceExpertId: "fixture-expert-001", capabilityExpertId: null, expected: "deny" },
  { id: "coach-is-not-expert", action: "availability.write", hasEditCapability: true, subject: "fixture-coach-001", resourceExpertId: "fixture-expert-001", capabilityExpertId: null, expected: "deny" },
  { id: "admin-is-not-capability", action: "availability.write", hasEditCapability: true, subject: "fixture-admin-001", resourceExpertId: "fixture-expert-001", capabilityExpertId: null, expected: "deny" },
  { id: "scoped-admin", action: "availability.write", hasEditCapability: true, subject: "fixture-admin-001", resourceExpertId: "fixture-expert-001", capabilityExpertId: "fixture-expert-001", expected: "allow" },
  { id: "wrong-scoped-admin", action: "availability.write", hasEditCapability: true, subject: "fixture-admin-001", resourceExpertId: "fixture-expert-001", capabilityExpertId: "fixture-expert-002", expected: "deny" },
] as const;

export const errorFixture: ExperienceError = { contractVersion: fixtureMetadata.contractVersion, code: "NOT_FOUND", correlationId: "fixture-correlation-001" };

export const entitlementCancellationCases = [
  { id: "cancel-pending-request", before: "reserved", command: "release", after: "released", requiresAdjustment: false, refundSucceeded: false },
  { id: "cancel-confirmed-consumed", before: "consumed", command: "compensating_adjustment", after: "compensation_pending", requiresAdjustment: true, refundSucceeded: false },
] as const;

export const reconciliationBooking: Booking = {
  ...offeredBooking,
  revision: 2,
  updatedAt: "2026-10-24T10:10:00.000Z",
  status: "reconciliation_required",
  history: [...offeredBooking.history, { eventId: "fixture-event-uncertain-001", revision: 2, fromStatus: "held", toStatus: "reconciliation_required", at: "2026-10-24T10:10:00.000Z", actorSubjectId: "fixture-service-commerce", reasonCode: "PAYMENT_OUTCOME_UNKNOWN" }],
};

export const reconciliationCase = { bookingId: reconciliationBooking.id, at: "2026-10-24T10:15:00.000Z", holdDeadlinePassed: true, confirmed: false, automaticSeatReleases: 0, automaticBenefitReleases: 0, automaticPaymentRetries: 0 };

export const failedPaymentBooking: Booking = {
  ...offeredBooking,
  revision: 2,
  updatedAt: "2026-10-24T10:10:00.000Z",
  status: "expired",
  holdExpiresAt: null,
  funding: { kind: "payment", quoteId: "fixture-quote-offer-001", paymentReference: "fixture-payment-offer-001", status: "failed" },
  history: [...offeredBooking.history, { eventId: "fixture-event-payment-failed-001", revision: 2, fromStatus: "held", toStatus: "expired", at: "2026-10-24T10:10:00.000Z", actorSubjectId: "fixture-service-commerce", reasonCode: "PAYMENT_DEFINITIVELY_FAILED" }],
};

export const paymentOutcomeCases = [
  {
    outcome: "pending",
    at: "2026-10-24T10:10:00.000Z",
    booking: offeredBooking,
    allocation: { status: "reserved", reservedSeats: 1, releasedSeats: 0 },
  },
  {
    outcome: "definitive_failure",
    at: "2026-10-24T10:10:00.000Z",
    booking: failedPaymentBooking,
    allocation: { status: "released", reservedSeats: 0, releasedSeats: 1 },
  },
  {
    outcome: "unknown",
    at: "2026-10-24T10:15:01.000Z",
    booking: reconciliationBooking,
    allocation: { status: "reserved", reservedSeats: 1, releasedSeats: 0 },
  },
] as const;

export const uncertainLastSeatCase = {
  sessionId: groupSession.sessionId,
  capacity: groupSession.capacity,
  bookingSnapshots: [bookings[1], cancelledBooking, reconciliationBooking],
  observationTimes: ["2026-10-24T10:14:59.000Z", "2026-10-24T10:15:00.000Z", "2026-10-24T10:15:01.000Z"],
  request: { athleteId: "fixture-athlete-004", seats: 1 },
  expected: { occupiedSeats: 2, remainingSeats: 0, acquiredSeats: 0, error: "CAPACITY_FULL" },
} as const;

export const lifecycleCases = [
  { id: "expert-rejects-request", from: "requested", to: "rejected", reservedBefore: 1, reservedAfter: 0, releases: 1, consumes: 0 },
  { id: "request-expires", from: "requested", to: "expired", reservedBefore: 1, reservedAfter: 0, releases: 1, consumes: 0 },
  { id: "payment-definitively-fails", from: "held", to: "expired", reservedBefore: 1, reservedAfter: 0, releases: 1, consumes: 0 },
  { id: "repeat-release", from: "expired", to: "expired", reservedBefore: 0, reservedAfter: 0, releases: 0, consumes: 0 },
] as const;

type BookingPermissionCase = {
  id: string;
  authenticated: boolean;
  subjectId: string;
  verifiedClientId: string | null;
  hasReadCapability: boolean;
  operation: "booking.read" | "delivery.read" | "waitlist.read";
  booking: Booking;
  expected: "allow" | "deny";
};

function bookingPermissionCase(id: string, changes: Partial<Omit<BookingPermissionCase, "id">>): BookingPermissionCase {
  return {
    id,
    authenticated: true,
    subjectId: "fixture-subject-athlete-001",
    verifiedClientId: "fixture-athlete-001",
    hasReadCapability: true,
    operation: "booking.read",
    booking: bookings[0],
    expected: "deny",
    ...changes,
  };
}

export const bookingPermissionCases: BookingPermissionCase[] = [
  bookingPermissionCase("owner-booking", { expected: "allow" }),
  bookingPermissionCase("other-athlete-booking", { verifiedClientId: "fixture-athlete-002", subjectId: "fixture-subject-athlete-002" }),
  bookingPermissionCase("unmapped-owner-id", { verifiedClientId: null, subjectId: "fixture-athlete-001" }),
  bookingPermissionCase("anonymous-booking", { authenticated: false }),
  bookingPermissionCase("no-read-capability", { hasReadCapability: false }),
  bookingPermissionCase("assigned-expert-logistics", { verifiedClientId: null, subjectId: "fixture-subject-expert-001", expected: "allow" }),
  bookingPermissionCase("other-expert-logistics", { verifiedClientId: null, subjectId: "fixture-subject-expert-002" }),
  bookingPermissionCase("role-only-admin-logistics", { verifiedClientId: null, subjectId: "fixture-admin-001" }),
  bookingPermissionCase("confirmed-participant-delivery", { operation: "delivery.read", expected: "allow" }),
  bookingPermissionCase("requested-no-delivery", { operation: "delivery.read", booking: bookings[3] }),
  bookingPermissionCase("cancelled-no-delivery", { operation: "delivery.read", booking: cancelledBooking, verifiedClientId: "fixture-athlete-002", subjectId: "fixture-subject-athlete-002" }),
  bookingPermissionCase("waitlist-owner", { operation: "waitlist.read", verifiedClientId: "fixture-athlete-003", subjectId: "fixture-subject-athlete-003", expected: "allow" }),
  bookingPermissionCase("waitlist-peer", { operation: "waitlist.read", verifiedClientId: "fixture-athlete-004", subjectId: "fixture-subject-athlete-004" }),
];
