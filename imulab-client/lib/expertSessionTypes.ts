export type ExperienceContractVersion = "exp-01.v1-proposed";
export type ExpertId = string;
export type UtcInstant = string;
export type IanaTimeZone = string;

export interface ExperienceRecord {
  id: string;
  contractVersion: ExperienceContractVersion;
  revision: number;
  createdAt: UtcInstant;
  updatedAt: UtcInstant;
}

export interface ContentVersionReference {
  id: string;
  version: number;
}

export type ContentReview =
  | { state: "draft" | "pending_review"; submittedAt: UtcInstant | null }
  | {
      state: "approved";
      reviewerSubjectId: string;
      approvedAt: UtcInstant;
      rightsReference: string;
      approvalScope: "synthetic_fixture_only" | "live";
    }
  | {
      state: "withdrawn";
      withdrawnAt: UtcInstant;
      reasonCode: string;
    };

export interface VersionedExpertContent extends ContentVersionReference {
  authorExpertId: ExpertId;
  artifactReference: string;
  locale: string;
  review: ContentReview;
}

export interface ExpertProfile extends ExperienceRecord {
  subjectId: string;
  displayName: string;
  specialties: string[];
  timeZone: IanaTimeZone;
  approval: "pending" | "approved" | "suspended";
  approvedBySubjectId: string | null;
  approvedAt: UtcInstant | null;
  biography: VersionedExpertContent;
  sessionTypeIds: string[];
}

export interface ExpertDirectoryEntry {
  expertId: ExpertId;
  displayName: string;
  specialties: string[];
  timeZone: IanaTimeZone;
  biography: ContentVersionReference;
  sessionTypeIds: string[];
}

export interface Availability extends ExperienceRecord {
  expertId: ExpertId;
  sessionTypeIds: string[];
  timeZone: IanaTimeZone;
  localStart: string;
  localEnd: string;
  startsAt: UtcInstant;
  endsAt: UtcInstant;
  startOffsetMinutes: number;
  endOffsetMinutes: number;
  startDisambiguation: "unambiguous" | "earlier" | "later";
  endDisambiguation: "unambiguous" | "earlier" | "later";
  status: "open" | "blocked" | "withdrawn";
  recurrenceReference: ContentVersionReference | null;
}

export interface CancellationPolicy extends ContentVersionReference {
  cutoffMinutesBeforeStart: number;
  beforeCutoff: "release_or_refund";
  atOrAfterCutoff: "forfeit" | "manual_review";
  expertCancellation: "release_or_refund";
  noShow: "forfeit" | "manual_review";
}

export interface SessionType extends ExperienceRecord {
  expertId: ExpertId;
  content: VersionedExpertContent;
  format: "one_to_one" | "group";
  deliveryModes: ("online" | "in_person")[];
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  capacity: number;
  approvalMode: "instant" | "expert_approval";
  requestHoldMinutes: number;
  price: { currency: string; amountMinor: number };
  entitlementBenefitKey: string | null;
  cancellationPolicy: CancellationPolicy;
}

export type SessionDelivery =
  | { mode: "online"; privateJoinReference: string | null }
  | { mode: "in_person"; venueLabel: string; privateAddressReference: string };

export interface Session extends ExperienceRecord {
  expertId: ExpertId;
  sessionType: { id: string; revision: number };
  availability: { id: string; revision: number };
  format: "one_to_one" | "group";
  startsAt: UtcInstant;
  endsAt: UtcInstant;
  timeZone: IanaTimeZone;
  capacity: number;
  approvalMode: SessionType["approvalMode"];
  cancellationPolicy: CancellationPolicy;
  delivery: SessionDelivery;
  status: "scheduled" | "cancelled" | "completed";
}

export interface SessionListing {
  sessionId: string;
  expertId: ExpertId;
  sessionTypeId: string;
  startsAt: UtcInstant;
  endsAt: UtcInstant;
  timeZone: IanaTimeZone;
  format: Session["format"];
  deliveryMode: SessionDelivery["mode"];
  venueLabel: string | null;
  capacity: number;
  remainingSeats: number;
  approvalMode: SessionType["approvalMode"];
}

export type BookingStatus =
  | "held"
  | "requested"
  | "confirmed"
  | "rejected"
  | "expired"
  | "cancelled"
  | "reconciliation_required"
  | "completed"
  | "no_show";

export type BookingFunding =
  | { kind: "free" }
  | {
      kind: "entitlement";
      entitlementId: string;
      reservationId: string;
      status: "reserved" | "consumed" | "released" | "forfeited" | "compensation_pending" | "compensated";
    }
  | {
      kind: "payment";
      quoteId: string;
      paymentReference: string;
      status: "pending" | "verified_paid" | "failed" | "refund_pending" | "refunded";
    };

export interface BookingHistoryEntry {
  eventId: string;
  revision: number;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  at: UtcInstant;
  actorSubjectId: string;
  reasonCode: string;
}

export interface Booking extends ExperienceRecord {
  athleteId: string;
  sessionId: string;
  sessionRevision: number;
  expertId: ExpertId;
  status: BookingStatus;
  approval: "not_required" | "pending" | "approved" | "rejected";
  holdExpiresAt: UtcInstant | null;
  idempotencyKey: string;
  requestFingerprint: string;
  funding: BookingFunding;
  cancellationPolicy: CancellationPolicy;
  supersedesBookingId: string | null;
  history: BookingHistoryEntry[];
}

export interface GroupSession extends ExperienceRecord {
  sessionId: string;
  capacity: number;
  waitlistEnabled: boolean;
  promotionMode: "offer_hold";
  offerHoldMinutes: number;
}

export type WaitlistState =
  | { status: "waiting" }
  | { status: "offered"; bookingId: string; offerExpiresAt: UtcInstant }
  | { status: "accepted"; bookingId: string }
  | { status: "withdrawn" | "expired" | "ineligible"; reasonCode: string };

export interface Waitlist extends ExperienceRecord {
  athleteId: string;
  groupSessionId: string;
  joinedAt: UtcInstant;
  sequence: number;
  idempotencyKey: string;
  state: WaitlistState;
}

export interface SubscriptionEntitlement extends ExperienceRecord {
  authority: "commerce_projection_only";
  athleteId: string;
  subscriptionId: string;
  sourceEventReference: string;
  benefitKey: string;
  eligibleSessionTypeIds: string[];
  validFrom: UtcInstant;
  validUntil: UtcInstant;
  totalUnits: number;
  reservedUnits: number;
  consumedUnits: number;
  status: "active" | "suspended" | "expired" | "revoked";
  observedAt: UtcInstant;
}

export type ExperienceErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VERSION_CONFLICT"
  | "IDEMPOTENCY_CONFLICT"
  | "CONTENT_UNAVAILABLE"
  | "EXPERT_UNAVAILABLE"
  | "INVALID_TIME_ZONE"
  | "NONEXISTENT_LOCAL_TIME"
  | "AMBIGUOUS_LOCAL_TIME"
  | "SLOT_CONFLICT"
  | "CAPACITY_FULL"
  | "HOLD_EXPIRED"
  | "APPROVAL_REQUIRED"
  | "FUNDING_REQUIRED"
  | "ENTITLEMENT_UNAVAILABLE"
  | "CANCELLATION_REVIEW_REQUIRED";

export interface ExperienceMutationContext {
  expectedRevision: number;
  idempotencyKey: string;
}

export interface ExperienceError {
  contractVersion: ExperienceContractVersion;
  code: ExperienceErrorCode;
  correlationId: string;
}

export interface ExpertV1 {
  expertId: ExpertId;
  subjectId: string;
  displayName: string;
  capabilities: string[];
  status: "pending" | "approved" | "suspended";
}

export interface ExpertContentVersionV1 {
  contentId: string;
  version: number;
  status: "draft" | "approved" | "withdrawn";
  expertId: ExpertId | null;
  title: string;
  contentRef: string;
  rightsRef: string | null;
  approvalScope: "synthetic" | "live";
  approvedBy: string | null;
  approvedAt: UtcInstant | null;
}

export interface ReservationGroupV1 {
  reservationId: string;
  environment: "development" | "staging" | "production";
  targetOperationId: string;
  clientId: string;
  benefitCode: string;
  requiredQuantity: number;
  status: "reserved" | "consumed" | "released";
  resolution: "clear" | "reconciliation_required";
  expiresAt: UtcInstant;
  revision: number;
  legs: {
    legId: string;
    entitlementId: string;
    quantity: number;
    sourceReference: string;
  }[];
}

export interface SessionSlotV1 {
  slotId: string;
  expertId: ExpertId;
  startAt: UtcInstant;
  endAt: UtcInstant;
  displayTimeZone: IanaTimeZone;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  capacity: number;
  approvalMode: "request" | "instant";
  deliveryMode: "remote" | "in_person";
  revision: number;
  scheduleVersionId: string;
  scheduleVersion: number;
  offeringRef: { sessionTypeId: string; version: number };
  availabilityRef: { availabilityId: string; version: number };
  termsRef: { policyId: string; version: number };
}

export interface BookingV1 {
  bookingId: string;
  clientId: string;
  slotId: string;
  revision: number;
  status: BookingStatus | "waitlisted";
  reservationId: string | null;
  scheduleVersionId: string;
  termsRef: { policyId: string; version: number };
  policyVersion: string;
}

export interface LegacyScheduleMappingV1 {
  sessionId: string;
  legacySessionRevision: number;
  snapshot: SessionSlotV1;
}

export interface LegacyReservationMappingV1 {
  environment: ReservationGroupV1["environment"];
  bookingId: string;
  legacyReservationId: string;
  reservationId: string;
}
