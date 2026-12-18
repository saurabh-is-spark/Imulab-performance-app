import assert from "node:assert/strict";
import test from "node:test";
import {
  approvalCases, availability, bookingPermissionCases, bookings, cancellationCases, cancellationPolicy,
  cancellationReplay, cancelledBooking, capacityCases, crossingDstCase, crossZoneCase,
  directoryEntry, duplicateWaitlistJoin, entitlement, entitlementCancellationCases, entitlementCases, errorFixture,
  expertPermissionCases, experts, fixtureInstant, fixtureMetadata, groupSession,
  lifecycleCases, offeredBooking, offeredWaitlist, overlapCases, paymentOutcomeCases, reconciliationBooking, reconciliationCase, rescheduleFailure, resolvedTimeCases,
  sessionListing, sessions, sessionTypes, timeCases, uncertainLastSeatCase, waitlist, waitlistCases,
} from "./fixtures.ts";

function localTime(instant, timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}:${fields.second}`;
}

function offsetMinutes(instant, timeZone) {
  return (Date.parse(`${localTime(instant, timeZone)}Z`) - Date.parse(instant)) / 60000;
}

function occupiedSeats(bookingSnapshots, sessionId, at) {
  return bookingSnapshots.filter((booking) => booking.sessionId === sessionId &&
    (["confirmed", "reconciliation_required"].includes(booking.status) ||
      (["requested", "held"].includes(booking.status) && Date.parse(booking.holdExpiresAt) > Date.parse(at)))).length;
}

test("all eight expert entities have coherent identities and synthetic provenance", () => {
  const records = [...experts, ...availability, ...sessionTypes, ...sessions, ...bookings, groupSession, ...waitlist, entitlement];
  assert.equal(new Set(records.map((entry) => entry.id)).size, records.length);
  assert.equal(fixtureMetadata.interfaceApproval, "pending_TL-02");
  assert.equal(fixtureMetadata.contentApproval, "pending_TL-03");
  for (const entry of records) {
    assert.match(entry.id, /^fixture-/);
    assert.equal(entry.contractVersion, fixtureMetadata.contractVersion);
    assert.ok(Number.isInteger(entry.revision) && entry.revision > 0);
  }
  assert.match(experts[0].displayName, /Maya/);
  assert.equal(experts[0].id, "fixture-expert-001");
  assert.notEqual(experts[0].id, experts[1].id);
  for (const expert of experts) {
    assert.notEqual(expert.id, expert.subjectId);
    assert.equal(expert.biography.authorExpertId, expert.id);
    for (const typeId of expert.sessionTypeIds) {
      assert.equal(sessionTypes.find((offering) => offering.id === typeId).expertId, expert.id);
    }
  }
  for (const session of sessions) {
    const offering = sessionTypes.find((entry) => entry.id === session.sessionType.id);
    const slot = availability.find((entry) => entry.id === session.availability.id);
    assert.ok(offering && slot);
    assert.equal(offering.revision, session.sessionType.revision);
    assert.equal(slot.revision, session.availability.revision);
    assert.equal(session.expertId, offering.expertId);
    assert.equal(session.expertId, slot.expertId);
    assert.equal((Date.parse(session.endsAt) - Date.parse(session.startsAt)) / 60000, offering.durationMinutes);
    assert.equal(session.capacity, offering.capacity);
    assert.ok(offering.deliveryModes.includes(session.delivery.mode));
    if (offering.format === "one_to_one") assert.equal(session.capacity, 1);
  }
  assert.equal(groupSession.capacity, sessions.find((entry) => entry.id === groupSession.sessionId).capacity);
});

test("availability records preserve UTC, local time, zone and endpoint offsets", () => {
  for (const slot of availability) {
    assert.match(slot.startsAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.ok(Date.parse(slot.startsAt) < Date.parse(slot.endsAt));
    assert.equal(localTime(slot.startsAt, slot.timeZone), slot.localStart);
    assert.equal(localTime(slot.endsAt, slot.timeZone), slot.localEnd);
    assert.equal(offsetMinutes(slot.startsAt, slot.timeZone), slot.startOffsetMinutes);
    assert.equal(offsetMinutes(slot.endsAt, slot.timeZone), slot.endOffsetMinutes);
  }
  assert.throws(() => localTime(fixtureInstant, "Invalid/FixtureZone"), RangeError);
});

for (const fixture of timeCases) {
  test(`timezone fixture verified against ICU: ${fixture.id}`, () => {
    const matches = [];
    const nominal = Date.parse(`${fixture.local}Z`);
    for (let minutes = -14 * 60; minutes <= 14 * 60; minutes += 15) {
      const instant = new Date(nominal + minutes * 60000).toISOString();
      if (localTime(instant, fixture.zone) === fixture.local) matches.push(instant);
    }
    assert.deepEqual(matches, fixture.candidates);
    assert.equal(fixture.decision, matches.length === 0 ? "NONEXISTENT_LOCAL_TIME" : matches.length > 1 ? "AMBIGUOUS_LOCAL_TIME" : "valid");
  });
}

test("explicit fold choices, cross-zone display and DST-spanning elapsed duration", () => {
  for (const fixture of resolvedTimeCases) {
    assert.equal(localTime(fixture.instant, fixture.zone), fixture.local);
    assert.equal(offsetMinutes(fixture.instant, fixture.zone), fixture.offsetMinutes);
    const fold = timeCases.find((entry) => entry.id === "london-fold");
    assert.equal(fixture.instant, fold.candidates[fixture.choice === "earlier" ? 0 : 1]);
  }
  assert.equal(localTime(crossZoneCase.instant, crossZoneCase.zone), crossZoneCase.local);
  assert.equal(localTime(crossingDstCase.startsAt, crossingDstCase.zone), crossingDstCase.localStart);
  assert.equal(localTime(crossingDstCase.endsAt, crossingDstCase.zone), crossingDstCase.localEnd);
  assert.equal(offsetMinutes(crossingDstCase.startsAt, crossingDstCase.zone), crossingDstCase.startOffset);
  assert.equal(offsetMinutes(crossingDstCase.endsAt, crossingDstCase.zone), crossingDstCase.endOffset);
  assert.equal((Date.parse(crossingDstCase.endsAt) - Date.parse(crossingDstCase.startsAt)) / 60000, crossingDstCase.elapsedMinutes);
});

test("before and after buffers overlap symmetrically with half-open boundaries", () => {
  for (const fixture of overlapCases) {
    for (const [first, second] of [[fixture.first, fixture.second], [fixture.second, fixture.first]]) {
      const firstStart = first.interval[0] - first.before;
      const firstEnd = first.interval[1] + first.after;
      const secondStart = second.interval[0] - second.before;
      const secondEnd = second.interval[1] + second.after;
      assert.equal(firstStart < secondEnd && secondStart < firstEnd, fixture.expectedConflict, fixture.id);
    }
  }
});

test("booking snapshots and race expectations satisfy capacity and funding invariants", () => {
  for (const session of sessions) {
    const occupancy = occupiedSeats(bookings, session.id, fixtureInstant);
    assert.ok(occupancy <= session.capacity);
    if (session.id === sessionListing.sessionId) assert.equal(session.capacity - occupancy, sessionListing.remainingSeats);
  }
  for (const booking of bookings) {
    assert.equal(sessions.find((session) => session.id === booking.sessionId).expertId, booking.expertId);
    assert.equal(sessions.find((session) => session.id === booking.sessionId).revision, booking.sessionRevision);
    if (booking.status === "confirmed" && booking.funding.kind === "payment") assert.equal(booking.funding.status, "verified_paid");
    if (booking.status === "requested") {
      assert.equal(booking.approval, "pending");
      assert.ok(Date.parse(booking.holdExpiresAt) > Date.parse(fixtureInstant));
    }
  }
  for (const fixture of capacityCases) {
    assert.equal(fixture.before + fixture.acquired, fixture.after, fixture.id);
    assert.ok(fixture.after <= fixture.capacity, fixture.id);
    assert.equal(fixture.acquired + fixture.rejected, fixture.requested, fixture.id);
  }
  for (const fixture of approvalCases) {
    assert.equal(fixture.fundingReady, true, fixture.id);
    const expected = fixture.expired ? { status: "expired", error: "HOLD_EXPIRED" }
      : fixture.mode === "expert_approval" && !fixture.approved ? { status: "requested", error: "APPROVAL_REQUIRED" }
        : { status: "confirmed", error: null };
    assert.deepEqual({ status: fixture.expected, error: fixture.error }, expected, fixture.id);
  }
});

for (const fixture of paymentOutcomeCases) {
  test(`payment outcome pins exact booking and allocation states: ${fixture.outcome}`, () => {
    const expected = {
      pending: { booking: "held", funding: "pending", allocation: { status: "reserved", reservedSeats: 1, releasedSeats: 0 } },
      definitive_failure: { booking: "expired", funding: "failed", allocation: { status: "released", reservedSeats: 0, releasedSeats: 1 } },
      unknown: { booking: "reconciliation_required", funding: "pending", allocation: { status: "reserved", reservedSeats: 1, releasedSeats: 0 } },
    }[fixture.outcome];
    assert.equal(fixture.booking.status, expected.booking);
    assert.equal(fixture.booking.funding.kind, "payment");
    assert.equal(fixture.booking.funding.status, expected.funding);
    assert.deepEqual(fixture.allocation, expected.allocation);
    assert.equal(fixture.allocation.reservedSeats + fixture.allocation.releasedSeats, 1);
    assert.equal(occupiedSeats([fixture.booking], fixture.booking.sessionId, fixture.at), fixture.allocation.reservedSeats);
    assert.equal(fixture.booking.history.at(-1).toStatus, fixture.booking.status);
    assert.equal(fixture.booking.history.at(-1).revision, fixture.booking.revision);
    if (fixture.outcome === "pending") assert.ok(Date.parse(fixture.at) < Date.parse(fixture.booking.holdExpiresAt));
    if (fixture.outcome === "unknown") assert.ok(Date.parse(fixture.at) > Date.parse(fixture.booking.holdExpiresAt));
    if (fixture.outcome === "definitive_failure") {
      assert.equal(fixture.booking.holdExpiresAt, null);
      assert.deepEqual(fixture.booking.history.slice(0, -1), offeredBooking.history);
      const lifecycle = lifecycleCases.find((entry) => entry.id === "payment-definitively-fails");
      assert.equal(lifecycle.to, fixture.booking.status);
      assert.equal(lifecycle.reservedAfter, fixture.allocation.reservedSeats);
      assert.equal(lifecycle.releases, fixture.allocation.releasedSeats);
    }
  });
}

test("uncertain last seat retains capacity before, at and after its hold deadline", () => {
  const fixture = uncertainLastSeatCase;
  const session = sessions.find((entry) => entry.id === fixture.sessionId);
  assert.equal(fixture.capacity, session.capacity);
  assert.equal(new Set(fixture.bookingSnapshots.map((entry) => entry.id)).size, fixture.bookingSnapshots.length);
  assert.ok(fixture.bookingSnapshots.every((entry) => entry.sessionId === fixture.sessionId));
  assert.ok(fixture.bookingSnapshots.every((entry) => entry.athleteId !== fixture.request.athleteId));
  assert.deepEqual(fixture.bookingSnapshots.map((entry) => entry.status), ["confirmed", "cancelled", "reconciliation_required"]);
  const deadline = Date.parse(reconciliationBooking.holdExpiresAt);
  assert.deepEqual(fixture.observationTimes.map((at) => Date.parse(at) - deadline), [-1000, 0, 1000]);
  for (const at of fixture.observationTimes) {
    const occupancy = occupiedSeats(fixture.bookingSnapshots, fixture.sessionId, at);
    const remaining = fixture.capacity - occupancy;
    const acquired = remaining >= fixture.request.seats ? fixture.request.seats : 0;
    assert.equal(occupancy, fixture.expected.occupiedSeats);
    assert.equal(remaining, fixture.expected.remainingSeats);
    assert.equal(acquired, fixture.expected.acquiredSeats);
    assert.equal(acquired === 0 ? "CAPACITY_FULL" : null, fixture.expected.error);
    assert.equal(occupiedSeats([reconciliationBooking], fixture.sessionId, at), 1);
  }
});

test("cancellation boundaries pin policy, retain history and request a refund once", () => {
  const cutoff = Date.parse(sessions[0].startsAt) - cancellationPolicy.cutoffMinutesBeforeStart * 60000;
  for (const fixture of cancellationCases) {
    const expected = fixture.actor === "expert" ? cancellationPolicy.expertCancellation
      : Date.parse(fixture.at) < cutoff ? cancellationPolicy.beforeCutoff : cancellationPolicy.atOrAfterCutoff;
    assert.equal(expected, fixture.expected, fixture.id);
  }
  assert.deepEqual(cancelledBooking.history.slice(0, -1), bookings[2].history);
  assert.deepEqual(cancelledBooking.cancellationPolicy, bookings[2].cancellationPolicy);
  assert.equal(cancelledBooking.history.at(-1).toStatus, cancelledBooking.status);
  assert.equal(cancelledBooking.history.at(-1).revision, cancelledBooking.revision);
  assert.equal(cancelledBooking.funding.status, "refund_pending");
  assert.equal(cancellationReplay.resultingRevision, cancelledBooking.revision);
  assert.equal(cancellationReplay.seatReleases, 1);
  assert.equal(cancellationReplay.refundIntents, 1);
  assert.equal(cancellationReplay.refundSucceeded, false);
});

test("waitlist fixtures preserve FIFO, one membership and bounded unpaid offers", () => {
  assert.equal(new Set(waitlist.map((entry) => `${entry.groupSessionId}:${entry.athleteId}`)).size, waitlist.length);
  assert.equal(new Set(waitlist.map((entry) => `${entry.groupSessionId}:${entry.sequence}`)).size, waitlist.length);
  assert.equal(duplicateWaitlistJoin.membershipIds.length, 1);
  assert.equal(duplicateWaitlistJoin.membershipIds[0], waitlist[0].id);
  for (const fixture of waitlistCases) {
    assert.ok(fixture.holdsCreated <= fixture.releasedSeats, fixture.id);
    assert.deepEqual(fixture.offeredSequences, [...fixture.eligibleSequences].sort((left, right) => left - right).slice(0, fixture.releasedSeats), fixture.id);
    assert.equal(fixture.confirmed, 0);
    assert.equal(fixture.consumedBenefits, 0);
  }
  assert.equal(offeredWaitlist.state.bookingId, offeredBooking.id);
  assert.equal(offeredWaitlist.athleteId, offeredBooking.athleteId);
  assert.equal(offeredWaitlist.state.offerExpiresAt, offeredBooking.holdExpiresAt);
  assert.equal((Date.parse(offeredBooking.holdExpiresAt) - Date.parse(offeredBooking.createdAt)) / 60000, groupSession.offerHoldMinutes);
  assert.equal(offeredBooking.funding.status, "pending");
  assert.equal(offeredBooking.status, "held");
  assert.equal(rescheduleFailure.originalStatus, "confirmed");
  assert.equal(rescheduleFailure.replacementStatus, "expired");
  assert.equal(rescheduleFailure.leakedHolds, 0);
  assert.equal(rescheduleFailure.extraBenefitsConsumed, 0);
});

test("COMMERCE projection has no spare benefit and pins half-open validity", () => {
  assert.equal(entitlement.authority, "commerce_projection_only");
  assert.equal(entitlement.totalUnits - entitlement.reservedUnits - entitlement.consumedUnits, 0);
  for (const booking of bookings.filter((entry) => entry.funding.kind === "entitlement")) {
    const session = sessions.find((entry) => entry.id === booking.sessionId);
    assert.equal(booking.athleteId, entitlement.athleteId);
    assert.equal(booking.funding.entitlementId, entitlement.id);
    assert.ok(entitlement.eligibleSessionTypeIds.includes(session.sessionType.id));
    assert.ok(Date.parse(session.startsAt) >= Date.parse(entitlement.validFrom));
    assert.ok(Date.parse(session.startsAt) < Date.parse(entitlement.validUntil));
  }
  for (const fixture of entitlementCases) {
    assert.equal(Date.parse(fixture.at) >= Date.parse(entitlement.validFrom) && Date.parse(fixture.at) < Date.parse(entitlement.validUntil), fixture.valid, fixture.id);
  }
});

test("availability permission fixtures require expert ownership or a scoped capability", () => {
  for (const fixture of expertPermissionCases) {
    const expert = experts.find((entry) => entry.id === fixture.resourceExpertId);
    const allowed = fixture.hasEditCapability && (expert.subjectId === fixture.subject || fixture.capabilityExpertId === expert.id);
    assert.equal(allowed ? "allow" : "deny", fixture.expected, fixture.id);
  }
});

test("cancellation releases reservations but consumed benefits need compensation", () => {
  for (const fixture of entitlementCancellationCases) {
    assert.equal(fixture.requiresAdjustment, fixture.before === "consumed", fixture.id);
    assert.equal(fixture.command, fixture.requiresAdjustment ? "compensating_adjustment" : "release", fixture.id);
    assert.equal(fixture.refundSucceeded, false);
  }
  for (const fixture of lifecycleCases) {
    assert.equal(fixture.reservedBefore - fixture.releases, fixture.reservedAfter, fixture.id);
    assert.equal(fixture.consumes, 0);
  }
  assert.equal(reconciliationBooking.status, "reconciliation_required");
  assert.ok(Date.parse(reconciliationCase.at) >= Date.parse(reconciliationBooking.holdExpiresAt));
  assert.equal(reconciliationCase.confirmed, false);
  assert.equal(reconciliationCase.automaticSeatReleases, 0);
  assert.equal(reconciliationCase.automaticBenefitReleases, 0);
  assert.equal(reconciliationCase.automaticPaymentRetries, 0);
});

for (const fixture of bookingPermissionCases) {
  test(`declared booking permission fixture: ${fixture.id}`, () => {
    const expert = experts.find((entry) => entry.id === fixture.booking.expertId);
    const owner = fixture.verifiedClientId === fixture.booking.athleteId;
    const expertAssigned = fixture.subjectId === expert.subjectId;
    const permittedView = fixture.operation === "waitlist.read"
      ? fixture.verifiedClientId === waitlist[0].athleteId
      : (owner || expertAssigned) && (fixture.operation !== "delivery.read" || fixture.booking.status === "confirmed");
    const allowed = fixture.authenticated && fixture.hasReadCapability && permittedView;
    assert.equal(allowed ? "allow" : "deny", fixture.expected);
  });
}

test("public DTOs and safe errors have explicit minimal field sets", () => {
  assert.deepEqual(Object.keys(directoryEntry).sort(), ["expertId", "displayName", "specialties", "timeZone", "biography", "sessionTypeIds"].sort());
  assert.deepEqual(Object.keys(sessionListing).sort(), ["sessionId", "expertId", "sessionTypeId", "startsAt", "endsAt", "timeZone", "format", "deliveryMode", "venueLabel", "capacity", "remainingSeats", "approvalMode"].sort());
  assert.deepEqual(Object.keys(errorFixture).sort(), ["contractVersion", "code", "correlationId"].sort());
  const visible = JSON.stringify([directoryEntry, sessionListing, errorFixture]);
  for (const privateValue of [...bookings.map((entry) => entry.athleteId), ...waitlist.map((entry) => entry.athleteId), ...experts.map((entry) => entry.subjectId)]) {
    assert.ok(!visible.includes(privateValue));
  }
  assert.ok(!visible.includes("fixture:private-"));
});
