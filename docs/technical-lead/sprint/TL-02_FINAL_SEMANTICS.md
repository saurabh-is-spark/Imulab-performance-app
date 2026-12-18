# TL-02 technical resolution — 1.0.0

Status: **FROZEN as part of 1.0.0**. This resolution supersedes conflicting draft.2 wording. CONTRACTS.md and TL-02_PLATFORM_BINDING.md record the accepted no-verified-estate planning basis and selected identity/store adapters. This freezes requirements, not a claim of provisioned infrastructure, passing security or automatic runtime dispatch.

## Dispatch and revocation ordering

Adopt CORE's durable admission boundary. A worker commits `dispatch_started` in a transaction that verifies current authorization, the authorization revision, operation ownership and the worker fence. That commit is the ordering point, not an earlier policy read and not the later socket write. Network calls remain outside transactions.

1. Revocation commits before `dispatch_started`: admission fails, no network request is sent, and no new effect is claimed. A stale earlier allow decision cannot authorize admission.
2. `dispatch_started` commits before revocation: the effect is already admitted and possibly dispatched. Even if the worker is paused before network send, that admitted request may subsequently reach the vendor. Revocation prevents new admission/claims and unauthorized publication; use supported cancellation/reconciliation for the admitted effect. Do not promise a no-send-after-revoke guarantee that the system cannot enforce.
3. After admission, a crash or lease expiry with uncertain delivery retains the operation/reservation in reconciliation. A local fence can reject stale database completion, not stop an already admitted external request. External replay safety requires the approved vendor's idempotency/fencing or reconciliation contract; absent that, do not resend automatically.
4. Recheck current policy before returning/publishing any health-derived result, including completed-operation replays. No result publication after revoke merely because dispatch was previously admitted.

The paired schedules in the fixtures pause (a) after the initial allow check but before admission and (b) after admission but before network send. Both require an authorized positive control first. They assert different external-effect expectations deliberately. This ordering is a technical decision, not a request for product approval.

## Fixture normalization, independent of a runtime driver

Fixture schema version is `fixture-input-v1`. Clone the named setup for every case; never share mutable state between cases. `setupEdits` is the only mechanism that changes stored starting records. Apply edits in listed order before request materialization:

- `patchRecord { collection, idField, id, changes, removeFields? }`: exactly one existing record must match; no target or multiple targets is a fixture error. Shallow-replace named top-level fields. `selector`, `actions`, `binding`, arrays and nested objects replace their whole value; never deep-merge selector kinds or arrays. Unmentioned baseline fields retain their explicitly supplied values. `removeFields` is allowed only on a case marked `malformedFixture: true` with an explicit expected validation/denial; it must not silently invent a null expiry.
- `replaceCollection { collection, records }`: replace the entire collection, including an explicit empty array. Every replacement is a complete record. It never merges with the original collection.
- `replaceRequestResource { resource }`: replace the entire resource in the test request, not the persisted setup resource. Positive controls use the same request shape.

Named session/actor/resource edits use the same rules. Identity/session verification labels instruct the future test adapter to create or invalidate real credentials; they are never accepted as API RequestActor objects. Cases without setup edits retain the complete named setup. Case-specific operation fields are request/schedule inputs, not arbitrary aliases for changes to persisted state. Historical intent summaries remain labelled as such; no driver may manufacture commerce records, permissions or payment evidence from a case name or `verified: true` flag.

A fixture scope change must supply fresh synthetic approval identity/time and the complete new selector/actions, or use a separate named complete grant. This is test construction only; runtime scope expansion still requires fresh athlete approval. Runtime endpoints never accept `setupEdits`.

## Wearable provenance and source identity

Canonical WearableSummary adds `sourceRevision: string | null`, `sourceRevisionMissingReason: not_supplied | not_applicable | null`, distinct from positive integer internal `revision`. The vendor adapter alone interprets source ordering. Unknown/contradictory correction ordering is quarantined without replacing current data. Preserve the opaque source token; never substitute it for an internal revision or sort it lexically.

`provenance` carries `kind: observed | manual | derived | synthetic`, `containsSynthetic: boolean`, and, for calculations, `derivation { methodId, methodVersion, inputs: [{ summaryId, revision }] }`. Each input reference pins an immutable internal revision; that input retains its own sourceRecordId/sourceRevision. Outputs with any synthetic contributing input must have `containsSynthetic: true` and `kind: synthetic`, while retaining the derivation record. Taint propagates through every aggregation, correction and downstream plan/AI transformation. Live projections exclude such values regardless of a real provider label. Dropping an input reference or relabelling `derived` cannot remove taint.

`manual` is a compatibility projection of direct `kind: manual`; it is false for observed/derived/synthetic. Contradictory combinations (including observed plus manual=true, or synthetic plus containsSynthetic=false) are invalid. A derived value from a manual input retains that input reference rather than claiming it was directly manually entered. Synthetic authoring, fixtures and existing explicit-demo records retain their synthetic classification. No new live metric/method/freshness approval is implied.

## Grant and mental-data mapping

Grant adds explicit required `validFrom`; the time gate is `now >= validFrom` AND `now >= approvedAt` AND (`expiresAt === null` OR `now < expiresAt`). `approvedAt` is an approval receipt, not a substitute for a later validFrom. Missing expiry is invalid; explicit null needs recorded athlete approval. Relationship expiry uses the same exact upper boundary. Every grant has exactly one relationshipId or assignmentId binding, never inferred from a booking.

Map local mental `id/athleteId/granteeSubjectId/validFrom/validUntil` to `grantId/clientId/granteeSubjectId/validFrom/expiresAt`. Resolve `approvedByAthleteId` through the verified client-to-subject mapping to `approvedBy`; do not equate the IDs. `requested/approved` maps to `pending/active`; rejected remains request history. Local finite-expiry behavior remains stricter until explicit null approval can be represented.

Register these fields: `profile.progress_summary` (a projection anchored to the actual mental profile ID), `check_in.responses` and `check_in.note` (only when each exact check-in ID/field was approved). The profile summary does not invent a standalone summary ID. A legacy profile-scoped detail grant cannot expand to all check-ins; resolve approved exact IDs/fields or require reapproval. Unknown fields deny. Separate read/export/ai_context actions and active relationship/assignment remain mandatory. Summary read never includes raw responses/notes.

Revoking a coach's blood-sharing grant does not revoke the athlete's own `plans.respond.self` authority or automatically withdraw a sent plan. A concurrent athlete response must recheck any changed authorization fence; after reauthorization it may still commit for the owner. Coach-facing evidence/notifications remain subject to current grants. Do not encode automatic plan withdrawal as a fixture side effect of sharing revocation.

## Reservation, allocation and policy mapping

ReservationGroup status is exactly `reserved | consumed | released`; `resolution` is `clear | reconciliation_required`. Uncertain delivery keeps group status `reserved`, resolution `reconciliation_required`, and booking status `reconciliation_required`. Entitlement allocation has quantities and validity, not a `reserved/released` lifecycle. Rename draft booking expectations `allocationStatus` to `reservationGroupStatus`.

The canonical group includes reservationId, environment, targetOperationId, clientId, benefitCode, requiredQuantity, status, resolution, expiresAt, revision and `legs[]`. Each leg has legId, entitlementId, quantity and sourceReference. All quantities are positive integer benefit units. Each group has at most one leg per allocation, with unique leg IDs. All legs must be valid for the same environment, beneficiary and benefit; leg quantities sum exactly to requiredQuantity. Lock/check every allocation and the unique target group in one transaction. The server chooses legs from authorized allocations; clients cannot establish authority through supplied IDs/balances.

Existing target plus a new key and identical intent reuses the group under current authorization. Changed total/benefit/beneficiary for that target is 409 `IDEMPOTENCY_CONFLICT` with safe reason `TARGET_RESERVATION_CONFLICT`. Invalid leg sum/quantity is 400 `VALIDATION_FAILED`; mismatched/inaccessible allocation is concealed 404; exhausted accessible balance is 409 `REVISION_CONFLICT` with safe reason `INSUFFICIENT_BENEFIT`. Failure changes no group, leg, balance, booking or outbox state.

A second consume key on an already consumed group with the identical verified business milestone returns its terminal projection and makes no additional debit. A conflicting terminal transition is 409. At allocation expiry no new reservation is admitted. At reservation expiry an uncertain external outcome retains balance/seat holds; later verified success consumes exactly once only under the pinned approved milestone/policy. Missing policy means reconciliation, not an invented refund or release.

One-allocation legacy BookingFunding maps to the same group with one leg. Its reservation ID must resolve through an explicit migration lookup; do not reinterpret an entitlement ID as a group ID. Legacy `forfeited` is not a canonical released status: map to consumed only with a verified pinned forfeiture/consumption policy and event, otherwise require reconciliation. No automatic balance credit is inferred. EXPERIENCE receives a scoped ReservationGroup projection from COMMERCE and stores only its group reference. Synthetic commercial policy/evidence records in fixtures are not real processor verification or approved session terms. Adjustments deduplicate by original allocation and business-adjustment identity independently of event IDs.

## Schedule and booking version mapping

SessionSlot contains mutable lifecycle `revision` and immutable `scheduleVersionId`, `scheduleVersion`, plus `offeringRef { sessionTypeId, version }`, `availabilityRef { availabilityId, version }`, and `termsRef { policyId, version }`. The schedule version pins UTC start/end, IANA display zone, both buffers, delivery mode, capacity and approval mode. Published changes create a new immutable schedule version; prior bookings retain their original snapshot until an explicit approved reschedule/capacity policy transition. Never silently re-pin existing bookings.

Booking adds `scheduleVersionId` and `termsRef` alongside lifecycle revision and ReservationGroup reference. Local Session.sessionType/availability and cancellation-policy versions map to these named refs. Map local Booking.sessionRevision through a retained `(sessionId, legacySessionRevision) -> scheduleVersionId` migration table with an exact snapshot; missing/ambiguous mapping requires reconciliation, not substitution of the latest lifecycle revision. Rescheduling compares the expected booking revision and old scheduleVersionId and pins the new version atomically with required holds/history. No real duration, cancellation/refund term or commercial eligibility rule is selected here.

## Completion and remaining gate

WEAR 3df08a5, COMMERCE 36d0b0f, COACH 867fc36, CORE 19a3c25, EXPERIENCE e2c1be7 and QA a0c4e29 are integrated with their original review qualifications preserved. The technical differences above are decided centrally. Supplemental fixtures provide explicit starting state, multiple-leg and boundary cases, stop-sharing versus selected revoke, expiry, plan responses and dispatch races. Their validation is specification evidence only.

D-01 is closed on the user's no-verified-estate planning instruction. TL/CORE selected Supabase Auth/PostgreSQL behind the existing Node API and recorded the exact session/repository/test-adapter binding at ff86b14; CORE acknowledged that immutable binding. These unchanged domain semantics are now adopted into frozen 1.0.0. See contract-freeze.json and TL-02_FREEZE_NOTICE.md for publication and exact release gates. Implementation, managed-provider proof, provisioning and deployment remain separate.
