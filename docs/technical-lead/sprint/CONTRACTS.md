# TL-02 — frozen shared contracts

Version: `1.0.0`. Status: **FROZEN** on 21 September 2026. The normative package is this document, `TL-02_RECONCILIATION.md`, `TL-02_FINAL_SEMANTICS.md`, `TL-02_PLATFORM_BINDING.md` and the two fixture files, as hashed in `contract-freeze.json`. Final semantics supersede draft.2 conflicts; platform binding supersedes earlier unresolved D-01/02/03 wording. CORE acknowledged the exact selected adapter at `ff86b14`; prior unchanged domain-owner acknowledgements remain applicable. The immutable contract commit and downstream notice are recorded in `TL-02_FREEZE_NOTICE.md`. This freezes implementation requirements, not runtime safety or deployment. All fixtures remain synthetic specification evidence.

This specification covers the nine required boundaries. JSON examples are in `contract-fixtures.json`; policy and transition cases include expected outcomes. TL edits the shared contract. Domain owners review semantics and implement adapters in their assigned modules after dispatch. Existing route shapes and legacy IDs are preserved where sound; fields below must not be silently substituted into existing `BackendContract`/`Panel`/`CarePlan` types.

## Completed freeze gates

| Gate | State |
|---|---|
| D-01 hosting/API inventory and reuse recorded | Accepted no-verified-estate planning instruction; preserve Expo/Node, historical AWS unverified |
| D-02 identity/session/mapping/revocation selected | Supabase Auth / configured ES256 / current provider and SQL session checks; TL-02_PLATFORM_BINDING.md |
| D-03 transaction store/migration/idempotency/outbox selected | Supabase PostgreSQL / pg / serializable fenced transactions and controlled migrations; same binding |
| Baseline ownership and single shared editor | Accepted; TL integration editor, 186 original assignments intact |
| CORE/LAB/COACH identifiers, policy and transaction review | Unchanged domain semantics acknowledged; CORE exact selected-adapter acknowledgement at ff86b14 |
| WEAR/COMMERCE/EXPERIENCE shared boundaries | Acknowledged; optional vendor/content capabilities remain unavailable |
| Positive/negative fixtures and compatibility mapping | 117 unique specifications; selected test adapter recorded; runtime execution gates later ticket acceptance |
| Versioned immutable publication | 1.0.0 package hashes in contract-freeze.json; exact commit in the downstream notice |

Freeze does not release every dependent ticket. The exact notice and BACKLOG.md prerequisites govern implementation. Actual project/endpoint/secret bindings, managed-schema verification and behavioral proof remain implementation/provisioning gates. Paid cloud resources and deployment require user approval. Optional vendors remain unavailable until their own contracts and proofs exist.

## Common conventions

- `clientId` denotes the athlete and preserves the current API vocabulary. It is an opaque immutable internal identifier, never an email, display name, DOB or provider account identifier. `subjectId` identifies the authenticated principal; a verified mapping resolves its permitted resource IDs. Preserve existing internal IDs through migration; external subjects/accessions map separately.
- `schemaVersion` versions a public DTO contract; `revision` is a positive integer for optimistic concurrency; `sourceRevision` is the opaque vendor revision and must not be lexically sorted without vendor rules. These are different concepts.
- Instants use UTC RFC3339 strings; display zones use IANA identifiers. Date-only lab data remains a date with precision metadata, never an invented midnight instant. Unknown measurements are `null` with a reason, not zero. Finite numeric values only.
- IDs, timestamps, role/capability assignments, state transitions and revision increments are server-authoritative. Requests cannot assert ownership by supplying an actor or role.
- Mutations use an expected revision for existing state and an idempotency key for repeatable external effects/redemptions. Return a conflict on stale state; no silent last-write-wins.
- Secrets, provider tokens, password/hash fields, raw vendor payloads and private review drafts never appear in public DTOs. All projection/export/AI reads pass the same resource policy.
- Route-specific schemas, compatibility adapters and error semantics are reviewed before a changed route is wired. New optional fields may be additive; meaning/type changes require explicit versioning and client coordination.

## 1. Identity contract — CORE + TL

`RequestActor` is constructed only after server verification: `subjectId`, `sessionId`, `role` (`client | partner | admin`, preserving navigation vocabulary), `capabilities[]`, `authenticatedAt`, `expiresAt`, and `clientId` or `partnerId` where a verified mapping exists. Expert/reviewer powers are explicit capabilities with assignments, not an unaudited new client-selected role. Service credentials use a distinct `ServiceActor { serviceId, capability, integrationId }` and cannot call human APIs by impersonating a user.

Transport: `Authorization: Bearer <credential>` on every protected request, including direct wearable/cycle calls. The chosen identity provider determines credential format and validation details in D-02. The selected ES256 provider/session verification and lifetime rules are normative in TL-02_PLATFORM_BINDING.md. Validate authenticity, intended environment/audience, expiry and revocation; trusted session state must support logout and privilege changes. No nonempty-token acceptance.

Safe login/session DTO: `user { id, role, displayName, capabilities }`, `expiresAt`, plus the provider-approved credential response. Do not spread stored user records. Profile/contact details are separately authorized. Clients may use capabilities for presentation; the server always checks permissions.

Missing/forged/expired/revoked credentials return 401. A trusted actor lacking a general action capability gets 403. An inaccessible resource identifier gets concealed 404 to prevent enumeration. Capability grant/removal and session revocation are auditable. Error responses must not reveal whether a protected user's email exists.

Selected identity, revocation and immutable mapping are recorded in TL-02_PLATFORM_BINDING.md. Existing prototype tokens are not carried forward as trusted sessions.

## 2. Authorization/resource policy — CORE; COACH grant workflow; TL

Boundary: `authorize(actor, action, resource, context) -> AuthorizedProjection | Denial`. Resource metadata includes owner `clientId`, resource type/ID/revision, visibility/publication state and requested field selector. `context` is server-derived and includes current time, active assignments and current grant revision. Filtering follows authorization before returning data, exporting it, creating AI context or recording plan evidence.

Grant record: `grantId`, `clientId`, `granteeSubjectId`, `scope`, `selector`, `actions`, `relationshipId | assignmentId`, `approvedBy`, `status` (`pending | active | revoked | expired`), `revision`, `approvedAt`, `validFrom`, `expiresAt | null`, `revokedAt | null`. Only `active`, athlete-approved grants with no revocation are eligible, starting at max(approvedAt, validFrom). Exactly one explicit relationshipId or assignmentId binding is required. An explicitly approved null expiry means no scheduled expiry, not irrevocable access; an omitted expiry is invalid. `now >= expiresAt` denies even before an expiry job updates the stored status. Revocation denies immediately on the next request; long-running jobs recheck before effect/publication. Cache keys include actor/client/grant revision and are invalidated on logout/account switch/revocation.

Independent scopes: `blood`, `wearables`, `plans`, `mental`. A blood selector can explicitly cover panel IDs, canonical analyte keys or versioned system membership; no implicit expansion into other panels/markers. Wearable selectors enumerate metric categories; menstrual/cycle data requires its own explicit selector and never follows general activity access. Unknown selectors deny. Read permission never grants publish, prescribe, administer or export automatically.

Selectors are discriminated by `kind`: `blood { panelIds: string[] | "all", observationIds: string[] | "all", analyteKeys: string[] | "all", systems?: { catalogueVersion, keys[] } }`, `wearables { metricCategories[] }`, `plans { planIds: string[] | "all" }`, or `mental { resourceType: profile | assignment | check_in | progress_summary, resourceIds: string[] | "all", fields[], contentVersions? }`. Blood dimensions intersect: matching panel AND observation AND analyte AND, if present, system membership. Arrays within one dimension mean any listed value; empty means none. `"all"` must be explicitly approved for that dimension, never inferred from omission. Separate active grants union only the concrete resource/field tuples each independently authorizes; do not combine a panel dimension from one grant with an analyte dimension from another. Unrecognized/missing required fields deny.

| Actor/action | Required authority |
|---|---|
| Athlete reads own published result/profile | Verified ownership; draft review and internal raw payload excluded |
| Coach/expert reads athlete data | Explicit action capability, active relationship/assignment where required, and current grant for the exact scope/selector |
| Coach creates/sends a plan | Assigned plan capability and plan grant; each evidence input independently authorized |
| Athlete approves/revokes a grant or responds to a plan | Verified owner; cannot publish a clinician review or assign privileged roles |
| Reviewer writes/publishes a review | Verified reviewer capability and assigned case, audited; only published versions reach athlete/coach DTOs |
| Administrative operation | Explicit least-privilege capability for that operation and purpose; admin role alone does not unlock health content |
| Webhook ingestion | Verified integration service authority and trusted order/account mapping; no user credential shortcut |

Roster membership, payment, entitlement, booking or an arbitrary `clientId` never creates health-data access. Recheck policy inside the transaction before protected mutations. Revocation blocks future grantee access even to previously accepted plan evidence; immutable retained history is not permission to expose it.

## 3. Repository transaction model — CORE + TL

Selected boundary: `repository.withTransaction(context, work(tx))`. All domain writes flow through repositories. `tx` supports authorization-state lookup, read, insert with a unique key, compare-and-swap update with `expectedRevision`, idempotency reservation, audit append and outbox append. Commit is atomic across the local business state, idempotency result, entitlement/capacity changes, audit and outbox. Rollback publishes none of them.

Storage selection must demonstrate equivalent serializable behavior for competing changes to the same invariant (via transactions, appropriate locks/constraints or supported conditional writes). A JSON-file rewrite, in-memory map or independent read-then-write does not satisfy this boundary. D-03 selects PostgreSQL/pg/SERIALIZABLE and the migration protocol in TL-02_PLATFORM_BINDING.md; exact registered SQL migrations are reviewed during CORE-04.

Idempotency identity is exactly `(environment, actorKind, principalOrServiceId, operation, key)`, with a normalized request fingerprint including target resource, expected revision and payload. Recheck current authentication and resource authorization before returning any stored result; a revoked grant must not replay a formerly authorized health-data response. Same identity + same request returns the recorded authorized result; same identity + different request returns 409 `IDEMPOTENCY_CONFLICT`. Durable in-progress work returns the existing operation/status rather than dispatching a second effect. Retention must cover the vendor replay window and irreversible business effect lifetime; durations must be recorded with the chosen providers before enabling them.

Required uniqueness includes provider+event ID, lab+accession+vendor revision/event identity, provider+external subject mapping, the exact idempotency composite above, benefit issuance identity, reservation/consumption identity and booking capacity invariants. Stable internal IDs survive migration. Keep old revisions and provenance where the domain requires history.

Do not make network calls inside a database transaction. Reserve state and enqueue an outbox intent atomically, dispatch after commit, then reconcile the verified result in a new transaction. Delivery is at least once; consumer deduplication and vendor idempotency make business effects repeat-safe. If a vendor lacks safe idempotency/reconciliation, an ambiguous timeout goes to `reconciliation_required`; it must not automatically create another order or charge. Never claim distributed exactly-once delivery.

Required CORE proof after freeze: concurrent writers, stale revision, duplicate/reordered events, crash between dispatch and acknowledgement, transaction rollback, restart, corrupt-store failure, ID-preserving migration and restore/rollback. Domain agents cannot directly write `lab-store.json`.

## 4. Blood-result contract — LAB + TL

`BloodResultSummary`: `schemaVersion`, `panelId`, `clientId`, internal `revision`, `labId`, `accessionId`, `sourceRevision`, `reportState` (`partial | final | corrected`), `collected { value, precision: date | instant, timeZone | null }`, `receivedAt`, `markers[]`, `review`.

Each marker has immutable `observationId`, canonical `analyteKey`, `sourceAnalyteCode`, `valueRaw`, `valueNumeric | null`, optional comparator (`lt | lte | gt | gte | eq | null`), `unit`, `sourceReference { text, low | null, high | null, unit }`, `sourceStatus | null`, specimen/method metadata if supplied, and source provenance. Performance interpretation is a separate versioned object; never overwrite the lab's range/status with programme thresholds. Active B12 and total B12 must have distinct analyte identities. Missing/qualitative/bounded values are not plotted as exact numbers.

Trusted accession/order linkage binds the client. Name/DOB alone cannot attach a result. Unknown/ambiguous identity is quarantined. Persist raw vendor input in restricted storage with traceability, not in this DTO.

Replay makes no second observation or notification. Partial updates merge identified observations; absence is not deletion. Corrections preserve the superseded version and point to the replacement. Reject proven stale revisions for clinical application and retain an ignored/stale_revision receipt; quarantine ambiguous ordering using vendor-approved revision rules; do not sort opaque source revisions. Trend compatibility requires matching analyte, compatible method/specimen and unit, with any conversion explicitly versioned and validated.

Review is a discriminated state independent of result availability:

- `{ status: unreviewed }` contains no author or fabricated commentary.
- `{ status: published, reviewId, revision, authorSubjectId, authorDisplayName, publishedAt, reviewedPanelRevision, text }` applies to the current panel revision.
- `{ status: stale, reviewId, revision, reviewedPanelRevision, currentPanelRevision, reason: result_corrected }` exposes no current commentary text. Previously published text remains in separately authorized history.
- `{ status: withdrawn, reviewId, revision, withdrawnAt }` exposes no commentary text or private withdrawal rationale. Audit history remains restricted.

Never invent a named clinician, date or text. Automated insights have distinct provenance and cannot populate the authored review field. A correction makes an older published review `stale` until reassessed; a withdrawal stays withdrawn. Results may still be read under their own policy while review is unreviewed, stale or withdrawn.

## 5. Wearable summary contract — WEAR + TL

`WearableSummary`: `schemaVersion`, `summaryId`, `clientId`, `revision`, `provider`, `sourceRecordId`, `sourceRevision | null`, `sourceRevisionMissingReason | null`, `metric`, `method`, `value | null`, `unit`, `period { startAt, endAt, timeZone }`, `observedAt | null`, `observedAtMissingReason | null`, `receivedAt`, `availability` (`available | missing | stale | unsupported`), `missingReason | null`, `manual`, `consentScope`, `provenance { kind: observed | manual | derived | synthetic, containsSynthetic, derivation? }`. Provider capability availability is separate from measurement availability.

Define each metric/method/unit combination before use. HRV SDNN and RMSSD remain different series; neither is silently substituted. Sleep period and activity summary boundaries are explicit; time zone is not inferred from the viewer's current device. Late/corrected records preserve source identity/revision. `stale` is derived from a documented per-metric freshness policy, not from a fabricated healthy connection.

A connection has separate authorization, ingestion and freshness status. `connected` requires verified provider success; a nonempty OAuth code or readiness flag is insufficient. Disconnect/revocation prevents new provider access and scheduled ingestion, removes usable credentials and applies the recorded retention policy. Native read permission and uploaded-data sharing permission are separate. Raw provider callbacks and URLs are not trusted fetch authority.

Garmin-specific endpoints/scopes/signature/token behavior await approved partner specifications. The DTO does not assert that a vendor supplies a metric.

## 6. Performance-plan evidence contract — COACH + TL

`PerformancePlanVersion`: `schemaVersion`, `planId`, `clientId`, `contentVersionId`, `contentVersion`, lifecycle `revision`, `status` (`draft | sent | accepted | rejected | countered | superseded`), `authorSubjectId`, `createdAt`, `sentAt | null`, `respondedAt | null`, `reviewState` (`pending | approved | changes_required`), `reviewerSubjectId | null`, `reviewedAt | null`, `items[]`, `evidence[]`, `reassessment`.

An evidence reference contains `kind` (`blood | wearable | profile | mental | published_review`), `resourceId`, `revision`, relevant observation IDs/period, `capturedAt`, `rationale`, and rule/content version where an automated transformation was used. Resolve evidence from authorized repositories; a client-submitted payload is not authority for another person's measurements. Record missing/partial inputs explicitly. No-data rules cannot fabricate observations or clinical recommendations.

Draft edits create a new immutable content version and increment the lifecycle revision through optimistic concurrency. Sending pins that contentVersionId. Athlete acceptance/rejection/counter targets both the current lifecycle revision and exact sent contentVersionId; a counter creates a new draft linked to its predecessor. Accepted content is immutable. Updates create a new content version; old accepted content remains auditable and cannot silently inherit different product/dose mappings.

New/corrected results, changed wearable windows, athlete feedback or a rule/content update produce a deduplicated `reassessment { status, triggerType, sourceId, sourceInternalRevision, sourceRevision | null }`; they do not overwrite an accepted plan. Review/approval requirements must be satisfied before sending the corresponding recommendations. Product selection, rationale, dose and catalogue version must agree; unapproved mappings stay unavailable. Grant checks apply both to input collection and later evidence projection.

## 7. Entitlement contract — COMMERCE + TL

Benefit identity is generic: immutable `entitlementId` for one allocation, `benefitType` (`test | product | session`), `benefitCode`, `quantity`, `validFrom`, `validUntil`, `tierId`, `policyVersion`, `source { kind: verified_payment | approved_manual, referenceId, allocationKey }`, internal revision and subject/client ownership. `allocationKey` is a stable business identity for purchase line or subscription period plus benefit code and beneficiary, scoped to environment/provider/account; for a manual allocation it identifies the approved adjustment. Enforce unique `(source.kind, source.allocationKey)` independently of provider event IDs, so different events for the same paid period cannot issue duplicate benefits. No entitlement is inferred from a browser redirect, mock order, client tier flag or booking request.

Service boundary: `check`, `reserve`, `consume`, `release`; each mutation takes authenticated context, operation-specific idempotency key and expected revision where applicable. `check` is advisory. `reserve` atomically checks validity/remaining quantity, creates one durable reservation group for the target booking/order and benefit, and reduces available balance. Canonical `ReservationGroup` is `{ reservationId, environment, targetOperationId, clientId, benefitCode, requiredQuantity, status: reserved | consumed | released, resolution: clear | reconciliation_required, expiresAt, revision, legs[] }`; each leg is `{ legId, entitlementId, quantity, sourceReference }`. Leg quantities sum to requiredQuantity; the group is the authority for terminal transitions. A one-allocation reservation is the same DTO with one leg. Booking.reservationId references this group, never an individual leg. Uniqueness is independent of request idempotency keys as defined in the reconciliation.

`reserved -> consumed` occurs only with verified fulfilment/booking/order evidence; `reserved -> released` restores availability once. Repeated same-operation keys return the original result. No negative balance, double consume or double release. A consumed benefit is reversed only by an explicit compensating refund/adjustment with its own authority; `release` is not a refund shortcut. Reservation expiry is coordinated with uncertain external effects; do not release while fulfilment may already have succeeded without reconciliation.

Booking capacity and reservation state commit consistently through the repository boundary/outbox; if an external service prevents one transaction, use a durable compensating workflow and expose pending/reconciliation states. Never call a partial purchase/booking paid or confirmed.

Provider events establish paid state only after verification, amount/currency/product/quantity matching and durable deduplication. Out-of-order events reconcile against provider authority. Each allocation retains the policy version governing renewal/cancellation/refund, and adjustments link to the original allocation. Commercial quantities, tiers, cancellation/refund policy and lease durations require V-03/V-07 inputs; no fabricated prices or benefits are frozen here.

## 8. Expert/content contract — EXPERIENCE + TL

`Expert`: generic `expertId`, verified `subjectId`, `displayName`, assigned `capabilities[]`, `status`. A person's name such as Maya is configuration/content, not schema. No expert health-data access follows from listing, a booking or payment.

`ContentVersion`: `contentId`, immutable `version`, `status` (`draft | approved | withdrawn`), `expertId | null`, `title`, `contentRef`, `rightsRef | null`, `approvalScope` (`synthetic | live`), `approvedBy | null`, `approvedAt | null`. Live publication requires live approval, a verified author where authored, and recorded usage rights. Synthetic approval never permits live publication. Completion/progress references an exact approved version; repeated completion keys are idempotent. Private mental check-ins and shareable progress summaries are distinct authorized projections.

`SessionSlot`: `slotId`, `expertId`, `startAt`, `endAt` (UTC instants), `displayTimeZone`, `capacity`, `approvalMode` (`request | instant`), `deliveryMode` (`remote | in_person`), lifecycle `revision`, `scheduleVersionId`, `scheduleVersion`, `offeringRef { sessionTypeId, version }`, `availabilityRef { availabilityId, version }`, `termsRef { policyId, version }`. Schedule versions are immutable snapshots; lifecycle revisions never replace their identity. Validate end after start; resolve daylight-saving ambiguity at creation using explicit instants/time zone. Private connection/location details only reach authorized participants.

`Booking`: `bookingId`, `clientId`, `slotId`, `revision`, `status` (`requested | held | confirmed | waitlisted | cancelled | completed | rejected | expired | no_show | reconciliation_required`), `reservationId | null`, `scheduleVersionId`, `termsRef { policyId, version }`, `policyVersion`. ReservationId references the COMMERCE group; policyVersion is the booking decision policy distinct from pinned session terms. State/capacity and entitlement operations are atomic or durably coordinated. Request is not confirmation. A canonical Waitlist is the queue authority; waitlisted Booking is only a non-seat projection. Unresolved reconciliation retains its allocated seat. Cancellation/reschedule retain history and use the approved policy; never invent a refund rule. Data-sharing grants remain independent.

## 9. API error/config contract — TL + CORE

Error envelope: `{ error: { code, message, requestId, retryable, details? } }`. `details` may contain safe field names/reasons, never credentials, stack traces, raw health payloads or vendor secrets. Stable codes: `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `VALIDATION_FAILED` (400), `REVISION_CONFLICT`/`IDEMPOTENCY_CONFLICT` (409), `PAYLOAD_TOO_LARGE` (413), `RATE_LIMITED` (429), `CAPABILITY_UNAVAILABLE`/`DEPENDENCY_UNAVAILABLE` (503), `INTERNAL_ERROR` (500). Honor Retry-After where applicable; do not blindly retry irreversible mutations without idempotency.

Lists return `{ items, nextCursor }` with an opaque cursor bound to authorization context/filter/order; proposed default limit 25, maximum 100, rejected outside bounds. Policy checks apply per item before pagination results are exposed. Route-specific body/time/rate limits are required and must be registered before enabling a route. A valid empty collection is 200 with an empty list; outage/unavailable is an explicit error or capability state, never a fake empty list or mock success.

Configuration loads before dependent module initialization. Startup validates selected environment, trusted identity configuration, durable store, allowed origins/callbacks and enabled integration secrets. Live client mode requires an explicit approved API base URL and no mock/hybrid fallback. Server capability state is authoritative; a client flag cannot grant access. Optional unavailable capabilities reject API calls and stop background effects as well as hiding UI. Demo fixtures are isolated and cannot reseed production or silently recover corrupt data.

Readiness can expose safe component state, contract version and capability availability; no secrets or patient data. Ordinary logs contain request/operation IDs, outcome and safe metadata. Detailed audit history uses restricted storage and records actor, action, resource, version and outcome.

## Legacy integration and freeze notice

| Current seam | Migration/integration responsibility |
|---|---|
| `services/contracts.ts`, `lib/types.ts`, providers, `services/api.ts` | TL applies additive/versioned adapters and token/error transport after CORE contract proof; no broad rewrite |
| `src/router.mjs`, `handlers/panelHandlers.mjs` | TL classifies/wires routes to owner modules; domain owners submit scoped glue requests |
| `src/lab/canonical.mjs` and mapping | LAB preserves source semantics; TL approves public DTO adaptation |
| `src/lab/db.mjs`, seed/runtime and new persistence | CORE implements selected store; TL reviews schema/migration and registers migration order |
| Existing care-plan/review/wearable/commerce screens | Domain owner consumes approved DTO adapter; no concurrent edits to shared types/layouts |

Freeze notice must state: contract version and immutable commit; identity/hosting/store decisions; approved fixture hash; CORE/LAB/COACH acknowledgements; disabled optional integrations; compatibility/migration rules; assigned shared editor; exact downstream base commit and permitted ticket dispatches. Until that record exists, TL-02 remains open.
