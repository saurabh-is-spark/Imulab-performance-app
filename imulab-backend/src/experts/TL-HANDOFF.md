# EXP-01 handoff — owned draft contracts and fixtures

Current status (21 September): TL-02 1.0.0 is FROZEN at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. The explicitly released EXP-01 interface/fixture alignment starts from a clean fast-forward to `ce3fffd`. See [FROZEN-1.0.0.md](FROZEN-1.0.0.md) for the current changes, validation and held runtime gates. The draft.1/draft.2 reviews below remain historical evidence and do not reopen resolved decisions.

Branch `codex/sprint-mental-experts`, application base `a6f4acf`. The user authorized EXP-01 only; the TL coordination update requested an owned commit. No merge/rebase onto documentation baseline `e13fc78`, shared edit, runtime integration, vendor call, order, payment, message or deployment is part of this change.

## Changed files

| File | Purpose |
| --- | --- |
| `imulab-client/lib/mentalPerformanceTypes.ts` | Six MentalFitness entities plus assignment, grant and minimal summary proposals. |
| `imulab-client/lib/expertSessionTypes.ts` | Eight expert/session entities plus version, content, projection and safe-decision proposals. |
| `imulab-backend/src/mental/EXP-01.md` | Content, ownership, versioning, completion and privacy specification; local check commands. |
| `imulab-backend/src/experts/EXP-01.md` | UTC/DST, approval, capacity, cancellation, waitlist, COMMERCE and integration specification. |
| `imulab-backend/test/mental/fixtures.ts` | Synthetic linked mental records, version variants, permission/content/completion expectations. |
| `imulab-backend/test/experts/fixtures.ts` | Synthetic expert/availability/session/booking/group/waitlist/entitlement records and edge cases. |
| `imulab-backend/test/mental/contracts.test.mjs` | Reference, version, privacy and declared permission consistency checks. |
| `imulab-backend/test/experts/contracts.test.mjs` | Scheduling, DST, projection and declared transition/permission consistency checks. |
| `imulab-backend/src/experts/TL-HANDOFF.md` | Candidate reconciliation, acceptance status and missing inputs. |

No existing runtime file changed. The new client files contain types only. Test modules import fixture data and Node built-ins only. Source domain directories contain specifications only. There is no new shared `contracts/` directory, route, migration, mock seed or permission implementation.

## TL-02 draft.1 review — historical

Reviewed candidate `0.1.0-draft.1`, NOT FROZEN, from the original checkout on 18 September 2026. Reference snapshots:

- `CONTRACTS.md` SHA-256: `29e18fb53bb46a778c3b68db1a067b298cac69774f119ca028437bf23fb9d833`
- `contract-fixtures.json` SHA-256: `95807b9a9e1365c1d3c77c102a2f6a013add65d6bd61f01fb0c8f88471d1b893`

Semantic alignment: generic expert IDs; distinct verified subject-to-client mapping; current authentication/capability/grant checks; independent mental scopes; no grant from booking/payment; immutable content versions with rights approval; UTC instants with IANA display zones; atomic occupancy/funding and durable uncertain outcomes; full environment/actor/operation idempotency identity; replay reauthorization; COMMERCE authority for benefits; consumed benefits require compensating adjustment, not release.

The files remain domain-local proposals. The following differences require TL acceptance/adaptation, not silent replacement of shared types:

| Local proposal | Candidate mapping / decision needed |
| --- | --- |
| `athleteId`, generic record `id`, `contractVersion` | Map to `clientId`, entity-specific ID and DTO `schemaVersion`. Do not equate subject and athlete IDs. |
| ExpertProfile approval and subject binding | Candidate Expert adds assigned capabilities/status. CORE owns capabilities; this proposal does not expand `Role`. |
| `VersionedExpertContent { id, authorExpertId, artifactReference, review }` | Map to `ContentVersion { contentId, expertId, contentRef, status, rightsRef, approvedBy, approvedAt }`. Proposed extra `pending_review` maps to draft unless separately accepted; synthetic approval scope must never become live approval. Candidate allows null expert; this domain's authored content requires one. |
| Separate Availability, SessionType and Session | Candidate SessionSlot corresponds to a scheduled Session occurrence, not the whole availability window. Map `startsAt/endsAt/timeZone` to `startAt/endAt/displayTimeZone`; retain pinned offering/availability revisions and per-endpoint DST resolution internally. |
| `expert_approval`, `online` | Map to candidate `request`, `remote`. |
| Booking plus independent Waitlist | Candidate includes `waitlisted` in Booking. Propose one canonical Waitlist membership with an optional non-seat booking projection, never two competing queue authorities. TL to decide representation. |
| `expired`, `no_show`, `sessionRevision`, history and `reconciliation_required` | Extra history/terminal states need shared disposition. Do not map expiry to rejection or no-show to completion without retaining the true reason. Session revision pins schedule/terms; reschedule is explicit. Uncertain outcomes retain allocations until reconciled. |
| `MentalDataGrant` profile selector and `mental.progress_summary` / `mental.check_in_detail` | Map into candidate `scope: mental`, explicit `selector.fields`, permitted `contentIds` and `actions`. Profile-level records need a defined selector resource; never infer `contentIds: all`. Proposed requested/approved → pending/active; rejected is request history, not access. Local grants always expire; candidate also permits null expiry, which needs an explicit agreed adapter/policy. |
| Read fixture capability and summary projection | Granted read does not permit export, AI purpose, other profile fields or other data streams. Candidate's active assignment requirement must be applied wherever CORE/COACH agree it is required. No mental grant is required just to book. |
| SubscriptionEntitlement balance projection / funding references | Map to COMMERCE allocation, benefitType=session, benefitCode, quantity, tierId, policyVersion, source/allocationKey and reservation DTOs. This projection lacks issuance authority and cannot replace the candidate entitlement ledger. |
| `release_or_refund` synthetic policy | Explicitly split reserved release, consumed-benefit compensating adjustment and paid refund. Lease duration, consume trigger, eligibility-at-session-start and 24-hour/manual-review policy are proposed inputs, not approved commercial rules. |
| `ExperienceError` and `VERSION_CONFLICT` | Wrap in candidate `{ error: { code, message, requestId, retryable } }`; map conflict to `REVISION_CONFLICT`. Domain validation/unavailable codes need agreed stable detail/reason mapping. Candidate 401/403/concealed 404 semantics are accepted for future adapters. |

No patch to shared files is required for this draft review. TL should freeze canonical names/mappings first, then dispatch later implementation tickets to their owners. Identity/hosting/storage decisions remain unknown and no downstream runtime authorization is implied by this review.

## TL-02 draft.2 acknowledgement

Reviewed immutable candidate `0.1.0-draft.2` at `b93b28f74760fdd6e769cd0639b5a3f26472a170`: `CONTRACTS.md`, `TL-02_RECONCILIATION.md`, `CONTRACT_REVIEW_LOG.md`, `contract-fixtures.json` and the relevant `contract-review-cases.json` cases. This section supersedes the corresponding draft.1 questions above. TL accepted the isolated EXP-01 package after correction `26c3c07`, integrated at `0902da1c898985cd3e123ec02113368d2ade952d`.

**EXPERIENCE acknowledges the five reconciled semantic decisions below.** There is no remaining objection to their direction. This is a candidate review, not a claim that local DTOs already match canonical interfaces or that TL-02 is frozen.

| Boundary | Acknowledged draft.2 decision | Concrete local difference / future adapter requirement |
| --- | --- | --- |
| Mental selectors | Require `kind: mental`, explicit resource type/IDs/fields, separate action verbs and a current approved relationship or registered expert assignment bound to the grant. Content IDs alone cannot authorize a profile; read never implies export/AI. | Local `MentalDataGrant` has a profile reference and two scopes, but no canonical selectors, actions or relationship/assignment binding. A summary grant can map to the explicit profile `progress_summary` field as demonstrated by `mental-profile-explicit-selection`. A profile-level detail grant cannot silently become access to all `check_in` IDs: resolve the exact athlete-approved selection or require reapproval. Existing granted-allow fixture rows do not model the mandatory relationship/assignment records and cannot be reused as canonical positive cases without that explicit binding and the registered capability. |
| Content approval and rights | `approvalScope: synthetic | live`; live publication requires actual live approval, verified author and rights. Pending review maps to draft; immutable completion versions and withdrawal history remain intact. | Local nested `synthetic_fixture_only` maps to canonical `synthetic`; flatten reviewer/rights fields without elevating scope. For draft/withdrawn synthetic fixture versions, carry synthetic provenance from the fixture envelope rather than defaulting to live. No local fixture supplies live rights or approval. |
| Waitlist authority | Canonical Waitlist membership alone owns the queue. Optional `Booking.status: waitlisted` is a non-seat, non-reservation projection. | Local Waitlist already owns sequence/offer state and local Booking deliberately has no `waitlisted` storage state. A future optional projection must reference the same membership and must not create a second queue record, capacity hold or reservation group. |
| Terminal and uncertain states | Preserve expired, no-show, rejected, cancelled, completed and reconciliation-required outcomes separately; unresolved effects retain allocations. | Local status union and history retain these distinctions. Preserve `reasonCode`, revision and immutable historical references when adapting; do not collapse no-show to completed or expiry to rejection. Corrected pending/failure/unknown payment expectations agree with draft.2. |
| ReservationGroup and legs | COMMERCE owns one group per environment/target/benefit/beneficiary, with all legs summing to the required quantity and one terminal transition. Booking references the group, never a leg. Consumed adjustments, reserved releases and paid refunds are distinct. | Local `BookingFunding` carries one entitlement ID plus reservation ID; it cannot represent split allocation legs. Its future reservation reference must resolve to the canonical group; obtain legs, quantities, sources, expiry and revision from COMMERCE. A single-allocation fixture becomes a one-leg group, not a different DTO. Local balance/source-event fields cannot issue allocations or establish reservation authority. |

Additional explicit mapping work remains before canonical integration:

- Keep `athleteId` → `clientId`, generic `id` → canonical entity ID, `contractVersion` → `schemaVersion`, `expert_approval` → `request`, `online` → `remote`, and `VERSION_CONFLICT` → `REVISION_CONFLICT`. Expert subject/capability internals stay out of the public directory.
- Draft.2 makes a relationship or expert-assignment binding mandatory for grantee health reads, with atomic revocation and current-policy replay. Replace the local generic read-capability fixture flag with the registered action/authority and explicit binding when adopting canonical fixtures. An approved booking alone is not that assignment or a grant.
- Local grants require finite `validUntil`; canonical `expiresAt: null` is permitted only by explicit athlete approval. Preserve the stricter local behavior until an adapter can represent that approval; never turn omitted expiry into null. Local `approvedByAthleteId` must map through the verified athlete-to-subject relation to canonical `approvedBy`.
- Canonical mental field names and resource identities must be registered before use. Draft.2 demonstrates profile field `progress_summary`; the local aggregate has no standalone summary ID, and profile-scoped check-in access has no exact check-in selection. Do not infer `resourceIds: all`, invent standalone IDs or grant unknown fields while adapting these records.
- The reconciliation requires scheduled SessionSlot offering/availability/terms pins and a schedule/terms identity distinct from lifecycle revision, while the compact SessionSlot DTO in CONTRACTS lists only `revision`. Preserve local `Session.sessionType`, `Session.availability`, cancellation-policy version and `Booking.sessionRevision` until the frozen DTO names their canonical equivalents. Rescheduling cannot substitute a mutable lifecycle revision for immutable schedule/terms evidence.
- The local `SubscriptionEntitlement` remains a read-only projection, not the canonical allocation/ReservationGroup/leg model. Session-start eligibility, consume milestone, hold duration, cancellation and refund terms still require approved COMMERCE/TL-03 policy; draft.2 provides no live terms.

Review verification: a read-only comparison of candidate JSON at `b93b28f` with the accepted local fixtures confirms all three exact payment booking/allocation outcomes and the uncertain last-seat refusal agree. Canonical cases remain `BLOCKED_DRIVER_BINDING`; candidate status remains `NOT_FROZEN`. This review changes only this handoff document, so the existing 70 passing fixture checks and strict typecheck remain the prior package evidence, not a fresh runtime or adapter test claim.

EXP-02+ remains blocked on the freeze/dispatch, CORE-04/06 and relevant approved content, real availability and commercial inputs. No Maya rights, cancellation policy, identity/store choice or live capability is approved by this acknowledgement.

## Missing TL-03 inputs

- Accountable Maya/other expert owner, verified subject binding, assigned capabilities and approved directory biography/credentials.
- Actual rights/licences, named approving reviewer, exact programme/session/goal/check-in content versions and withdrawal/retention rules. No exercises or clinical content have been supplied here.
- Real expert time zone, availability/recurrence exceptions, supported modes/venue or remote access arrangement, capacity, approval and hold/offer duration rules.
- Approved prices/currencies, subscription eligibility, consume trigger, cancellation cutoff/no-show/reschedule/refund policy, participant-detail visibility and notification authorization. Fixture numbers are synthetic examples only.

## Acceptance and verification

| EXP-01 criterion | Evidence / status |
| --- | --- |
| All requested entities | Six MentalFitness plus ExpertProfile, Availability, SessionType, Session, Booking, GroupSession, Waitlist, SubscriptionEntitlement typed and represented by linked fixtures. |
| Maya uses generic expert ID | `fixture-expert-001`; second expert proves reusable model; name appears only in display data. |
| Versioned content/permission fixtures | Immutable version references, pending/withdrawn/fixture-only approvals, repeated completion/correction, owner/grantee/revocation/expiry/capability and field-boundary examples. |
| Timezone/approval/capacity/cancellation/private boundaries | Proposed with positive/negative fixtures, London/New York DST gaps/folds, non-hour offset, race expectations, request/instant modes, waitlist, cancellation and safe projections. Agreement remains pending TL-02/TL-03. |
| Scope and ownership | New files only in EXPERIENCE-owned paths; no feature activation or shared edit. |

Local Node `v24.13.0` checks: **70/70 fixture consistency checks pass**. Focused strict TypeScript `--noEmit` check passes using the already installed compiler from the original checkout, without changing packages or downloading dependencies. Test commands are in the mental specification. Time-zone cases are checked against local ICU, not hand-assumed UTC offsets.

TL review correction after `453c042`: replaced the combined pending/failed payment expectation with three separate snapshot fixtures. Pending is `held/pending/reserved`; definitive failure is `expired/failed/released`; unknown is `reconciliation_required/pending/reserved`, including after the hold deadline. Assertions check exact booking, funding and seat-allocation states and retain the definitive-failure lifecycle agreement. Buffer cases cover either session's before/after buffer in both argument orders, combined overlap, exact touching and a gap. A full group snapshot retains an uncertain last seat before, at and after its deadline and refuses a competing request. Only the expert fixtures, checks and these owned specifications changed; TL-02 remains NOT_FROZEN and TL-03 inputs remain unavailable.

These are fixture/schema/invariant checks, not working API, database race, authentication, payment, refund or device evidence. Existing audit-reported client type/lint defects are outside this change; full application checks were not used to claim integration. TL has accepted EXP-01's isolated fixture/spec scope. EXPERIENCE acknowledges draft.2 semantics as recorded above; final shared interfaces and live content/commercial approval remain pending their separate gates. EXP-02–08 remain undispatched.
