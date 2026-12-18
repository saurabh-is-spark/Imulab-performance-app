# EXP-01: proposed expert and booking contracts

Status: **domain-local interfaces/fixtures aligned to frozen TL-02 1.0.0; all content/availability/policies synthetic pending TL-03**. Current mapping/evidence is in `FROZEN-1.0.0.md`; it supersedes draft field names below. No route, provider, role, layout, package, database, migration or live booking change is applied.

## Entity coverage

| Entity | Meaning |
| --- | --- |
| ExpertProfile | Generic expert ID mapped privately to an authenticated subject; independently reviewed public biography. No new global app role. |
| Availability | One concrete interval owned by an expert; UTC instants plus IANA zone, original local times, offsets and DST disambiguation. |
| SessionType | Versioned offering: duration/buffers, 1:1/group, online/in-person, price, capacity, approval mode and cancellation policy. |
| Session | A scheduled occurrence pinned to offering/availability revisions and cancellation policy; private delivery references separated from listings. |
| Booking | One athlete's seat/hold, approval/funding state, idempotency and append-only history. No health fields or implied grant. |
| GroupSession | Group policy for exactly one Session; capacity agrees with that Session; bounded offer holds. |
| Waitlist | Private athlete membership, monotonic queue sequence and offer/accept/expiry state. Not a booking or entitlement. |
| SubscriptionEntitlement | Read-only COMMERCE projection for session eligibility/balance; EXPERIENCE cannot issue benefits or decide paid state. |

`ExpertDirectoryEntry` and `SessionListing` are explicit allowlists. Listings exclude account subject IDs, booking/waitlist athlete IDs, join references, exact private addresses, health fields and notes. Only confirmed participants, the assigned expert and narrowly authorized logistical operators can resolve private delivery references through future authorized transport. Cancellation/revocation removes future delivery access. Peers never receive participant lists or queue identities.

## Time and capacity decisions proposed to TL

- Require valid IANA zones and UTC `Z` instants. Local strings alone are not instants. Record both start and end offsets, including intervals crossing a DST change. Use elapsed UTC minutes for duration and booking deadlines.
- Reject nonexistent local times (London 2026-03-29 01:30). An ambiguous time (London 2026-10-25 01:30) requires explicit earlier/later choice and matching UTC offset. Never silently normalize a gap or pick one side of a fold.
- Materialize recurring availability into distinct occurrences in the expert's zone before booking. `recurrenceReference` only pins a future recurrence rule; no recurrence engine is provided. Re-expansion or time-zone database changes must not move confirmed UTC instants; edits create new availability revisions/occurrences. Athlete display zones do not move the underlying slot.
- Intervals are half-open `[start, end)` and use `[start-bufferBefore, end+bufferAfter)` for expert conflict checks. Adjacent intervals are allowed only when buffers do not overlap. Same expert cannot host overlapping separate sessions; seats within one group Session share its interval.
- One-to-one capacity is exactly one; group capacity is a positive integer. Unexpired `held` and `requested` seats plus `confirmed` bookings count toward capacity. A `reconciliation_required` booking retains its capacity/funding allocation even beyond a nominal deadline until the uncertain effect is resolved. Request approval reserves capacity for a bounded hold; waitlist membership does not. Definitively expired/rejected/cancelled bookings release the seat once. Completed/no-show records remain historical and cannot reopen a past session.
- Atomic constraints proposed to CORE: active `(athleteId, sessionId)` uniqueness; session occupancy never exceeds capacity; one expert interval exclusion across sessions; optimistic record revision; unique scoped idempotency key plus request fingerprint. A group capacity reduction below occupancy is rejected.

## Booking and history proposal

| Command | Expected transition / refusal |
| --- | --- |
| Instant request | Acquire bounded hold; confirm only after required funding succeeds. Free can confirm in the same transaction. |
| Approval request | `requested` with expiring reserved seat; expert/authorized delegated capability may approve/reject only their session. |
| Approve | `requested` → `confirmed` only before hold expiry with valid funding and expected revision; otherwise safe conflict/expiry. |
| Reject or expire | Release seat and reservation exactly once, retain history. |
| Pending payment before hold deadline | Remain `held`, funding `pending`, one reserved seat and no release; never confirmed. |
| Definitive payment failure | Move to `expired`, funding `failed`, clear the hold and release its seat once. A late conflicting success requires reconciliation, never resurrects a lost seat. |
| Unknown payment outcome | Move to `reconciliation_required`, retain last-known funding `pending` and the reserved seat even after its nominal hold deadline. No automatic release, retry or confirmation until the outcome is resolved. |
| Complete / no-show | Authorized actor records final attendance history; no new automatic mental completion. |
| Reschedule | Acquire replacement hold/funding first; finalize replacement and release old allocation atomically or through an agreed recoverable transaction. Failure preserves original booking and releases replacement hold. |

Idempotency identity follows the TL-02 candidate: `(environment, actorKind, principalOrServiceId, operation, key)`, with a normalized fingerprint including target resource, expected revision and payload. Reauthenticate and reauthorize before returning a recorded result. Matching authorized replay returns the original result; changed payload conflicts. The local `VERSION_CONFLICT` maps to candidate `REVISION_CONFLICT`. History records actor, timestamp, from/to state, event ID and resulting revision; published policy/pricing/offer revisions remain pinned. An approval or waitlist offer cannot bypass required funding, hold expiry or suspended expert; health grants are checked only for requested data, never required merely to book.

Cancellation policy is immutable and copied to each Session/Booking. The synthetic policy uses a 24-hour cutoff; cancellation strictly before the cutoff requests a release/refund, at/after it follows `manual_review`, and expert cancellation requests a release/refund. These are examples for business agreement, not approved terms. Payment refunds are COMMERCE intents with pending/succeeded states, never immediate success claims. Replayed cancellation/refund/release/promotion events produce no duplicate effect. Requested cancellations do not consume benefits. Waitlist promotion happens only after a committed seat release and only while the session can still be booked.

## Waitlist and COMMERCE boundary

FIFO uses server-assigned monotonic `sequence` (with unique group/sequence), never client clocks. Enforce one active membership per athlete/group. Cancellation may offer at most one hold per released seat to the earliest eligible waiting entry. An offer pins a booking hold and expiry; replays return that same offer. Decline/expiry releases it before offering to the next eligible entry. Joining/offering never charges, confirms attendance or grants data access. Accepting still needs funding and the Session's approval policy. History is retained; no deletion/reordering of earlier membership records to conceal transitions.

The COMMERCE projection supplies exact benefit/session-type eligibility, expiry, source event and balance. Available units are `totalUnits - reservedUnits - consumedUnits` and cannot be negative. Eligibility must cover the session start, not just the request time; all validity windows are half-open. A projection is not reservation authority. Future check/reserve/consume/release calls require fresh COMMERCE authorization and stable booking idempotency references. `release` applies only to a reserved benefit; a consumed benefit needs an authorized compensating adjustment and remains `compensation_pending` until confirmed. Source allocation uniqueness belongs to COMMERCE, independently of event deduplication. EXPERIENCE does not implement billing/refunds or mint SubscriptionEntitlement records.

## Permission and error fixtures

Only the bound expert subject with the required action capability or an explicitly scoped expert-management capability may edit availability; a coach role or generic admin role is insufficient. Public reads require approved expert/content. Actor, verified subject-to-client mapping and policy checks precede resource state disclosure. Candidate errors are 401 for invalid authentication, 403 for missing general action capability, concealed 404 for inaccessible resources. `ExperienceError` is a local decision fixture; TL will adapt it to the candidate safe envelope, never including private conflicting records, raw provider responses or health payloads.

Fixtures cover DST gaps/folds/cross-zone display, symmetric before/after buffer overlap (including exact-touch and separated boundaries), instant/request approval, same-slot/last-seat races, waitlist ordering/replay/expiry, cancellation cutoff/replay, reschedule rollback, distinct pending/definitively failed/unknown funding outcomes and entitlement expiry. A full group fixture retains its uncertain last seat before, at and after the hold deadline and rejects another seat request. Tests check the declared fixture constraints; they do not execute a booking service or prove atomic database behavior. EXP-05–07 and QA-07 own those future proofs.

## Integration specification — not applied

| Owner / gate | Required agreement before integration |
| --- | --- |
| TL-02 + CORE | Canonical IDs, actor capabilities, revision/idempotency/error DTOs; time representation; repository transaction/exclusion constraints and safe logs. |
| TL-02 + COACH | Map proposed mental grants to shared resource grants, ownership, scope/expiry/revoke and cache invalidation. Booking/roster membership must never imply a grant. |
| TL-02 + COMMERCE | Replace local entitlement projection/funding references with approved shared interfaces; reserve/consume/release/refund, cancellation and recoverable reschedule agreement. |
| TL-03 + accountable content/expert owners | Real expert identity, rights, reviewer authority, programme/session/goal/check-in versions, availability and cancellation/pricing terms. Every fixture approval remains synthetic. |
| TL integration | Shared `lib/types.ts`, `services/contracts.ts`, provider/API wiring, router, layouts, package scripts and migration registration, only in later authorized tickets. No shared edit is needed to review EXP-01. |

EXP-01 entity and fixture coverage is supplied. Technical shared-boundary semantics are frozen at 1.0.0 and mapped in the V1 interfaces/fixtures. This does not approve the synthetic commercial rules or real content/availability. Persisted workflows, live entitlements, UI and release checks remain future work.
