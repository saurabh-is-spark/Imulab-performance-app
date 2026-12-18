# TL-02 technical reconciliation — draft.2

Historical draft.2 decisions, adopted into frozen 1.0.0 on 21 September 2026; explicit runtime dispatch remains separate. These are TL decisions for the next owner review, not claims of implemented authorization, storage or vendor approval. Read with `CONTRACTS.md`; this document defines its detailed adapter and transition rules. It replaces the corresponding ambiguities in draft.1. Final resolutions in TL-02_FINAL_SEMANTICS.md supersede conflicting draft.2 wording. TL-02_PLATFORM_BINDING.md now resolves D-01/02/03 and supersedes historical pending-selection wording below.

## 1. Identity, actions and error precedence

Preserve internal client/partner IDs and the three navigation roles. External identity uniqueness is `(environment, authority, externalSubject)`; email is never the mapping key. A revoked or disabled mapping cannot be recreated through login. CORE owns verified capabilities and expert/reviewer assignments. Neither client request fields nor domain fixture actors are trusted authentication evidence.

Every policy action has a registered domain and verb, for example `blood.read`, `blood.export`, `blood.ai_context`, `plans.send`, `review.publish`, `mental.read`, `mental.export`. CORE capability names are `<domain>.<verb>.<authority>` with authority `self`, `granted`, `assigned` or a separately registered administrative purpose. A capability is necessary, not sufficient: ownership, relationship/assignment, selector, publication and current grant checks still apply. Grant `actions` contain verbs (`read`, `export`, `ai_context`, `send`); scope supplies the domain. No wildcard capabilities or unregistered actions are accepted. Read never implies export or AI use. The action registry below is the proposed minimum, not a bootstrap assignment to any current role.

Order of checks on an enabled route: bounded transport parsing, actor-class and credential verification, general action capability, then resource policy/projection, then operation validation and revision checks. Missing, forged, expired, revoked, wrong-authority/audience/environment credentials or the wrong actor class return 401. A valid human lacking the general action capability gets 403 without looking up the target. A capable actor who cannot access the target gets the same 404 envelope as a nonexistent target. Invalid accessible input is 400; stale accessible mutation is 409. A capability disabled globally may return uniform 503 before credentials or body parsing, without resource lookup. The existing temporary 403 user/roster lockdown remains until CORE-05/06 replace it through reviewed adapters.

| Existing route family | Target class and action | Additional gate |
|---|---|---|
| `OPTIONS`, `GET /health` | Public, bounded safe metadata only | Approved origins; no data/state effects |
| `POST /auth/login` | Public credential exchange, then verified session | Current implementation is explicit demo only; identity provider decision required |
| `GET /users`, `/users/by-email` | Disabled legacy enumeration | No general public lookup; any future directory is purpose-scoped and paginated |
| `GET /panels`, `/panels/:panelId`, `/clients/:clientId/panels[/:panelId]`, `/partners/:partnerId/clients/:clientId/panels`, `/partners/:partnerId/panels/:panelId` | Human `blood.read` | Same per-resource policy on all aliases; global list filters before pagination/counts |
| `POST /clients/:clientId/panels` | Human `lab_order.create` | Verified self/assigned purpose, CORE-06 and LAB-06; caller cannot ingest a clinical result |
| `GET /clients/:clientId/partners/:partnerId/consent` | Human `grants.read` | Athlete owner or the specific grantee, current relationship; no global grant directory |
| `GET /partners/:partnerId/clients` | Human `relationships.read` | Verified partner mapping, approved relationships, safe roster projection only |
| `GET /partners/:partnerId/metrics`, `/partners/:partnerId/coach-workspace` | Human `workspace.read` | Verified owner/assignment; each health-derived item separately projected |
| Client/partner client `GET .../care-plans` | Human `plans.read` | Plan selector plus separate evidence policy |
| Client/partner client `GET .../product-orders` | Human `orders.read` | Owner or explicit assigned commercial purpose; a health grant does not imply order access |
| `GET /catalog/products`, `/wearables/flags`, `/wearables/providers` | Human `catalog.read` / `wearables.catalog.read` | Approved records/capability status; no account allowlists or secrets in public projection |
| `GET /admin/wearables/clients` | Human `wearables.admin_status` | Explicit operational assignment; safe status only, no measurements |
| Client wearable reads, sync status, cycle | Human `wearables.read` / `wearables.status.read` | Exact client policy; cycle requires its own selector; Garmin is held |
| Client Garmin OAuth start/complete | Human `wearables.connect` | Verified owner and bound OAuth intent; currently unavailable |
| Garmin browser OAuth callback | Integration callback, not human resource access | State/subject/redirect binding under approved vendor protocol; currently unavailable |
| Lab result/status webhooks and reconcile | Service `lab.ingest` / `lab.reconcile` | Environment/integration-bound verifier and trusted accession mapping; human credentials denied |
| Garmin ping/push | Service `wearables.ingest` | Approved partner verifier, currently unavailable |
| Client AI summary/recommendations/qa | Human `ai.request` | Resolve authorized stored inputs; each source also needs its scope's `ai_context`; approved processing purpose and limits |
| Any future or unmatched route/action | Deny by default | Register class, capability, projection, limits and owner tests before enabling |

D-02 must still name the actual issuer/tenant/audience, allowed verification methods, session identifier source, authoritative expiry/revocation and privilege-change mechanism, clock-skew policy and secure admin bootstrap. No token format or provider is invented. API session/grant expiry has an exact deny boundary (`now >= expiresAt`); any provider verifier clock tolerance cannot extend that application boundary. Privilege changes invalidate effective authorization on the next request.

## 2. Relationships and grants

Use a separate `Relationship { relationshipId, clientId, granteeSubjectId, kind: coach | expert, status: requested | approved | rejected | revoked, revision, requestedBy, requestedAt, approvedBy, approvedAt, revokedBy, revokedAt, expiresAt }`. Nullable receipts must be explicit. Athlete or grantee may request; only the verified athlete approves/rejects health sharing. Either party may end the relationship. An operational assignment may establish a directory/work relationship but cannot create health access. Reviewer case assignments are separate from coach/expert relationships.

Every grantee health read requires the matching approved, unexpired relationship or explicitly registered expert assignment **and** an active athlete-approved grant bound to that relationship/assignment. Relationship approval creates no grant. Relationship revocation atomically invalidates its bound grants and authorization revision. Reopening creates a new request; old grants never reactivate. Receipts retain authoritative subject/time.

`replaceGrant(grantId, expectedRevision, selector, actions)` replaces the prior effective revision atomically; reductions do not coexist with the old wider revision. Expansions require fresh athlete approval. `revokeGrant` closes one named grant; the response and UI show other remaining effective grants. `stopSharing(clientId, granteeSubjectId, scope)` closes all matching grants atomically. Stale approvals and idempotency replays cannot restore access. All eligible grants union only independently authorized tuples.

`expiresAt: null` is an explicit athlete-approved absence of a scheduled expiry. Omission is invalid, never a null adapter default. Domain drafts that require finite expiry remain stricter until their reviewed adapter represents null explicitly. Rejection is request history, not an active grant state.

Blood selectors add `observationIds: string[] | "all"` alongside required panel and analyte dimensions; all supplied dimensions intersect. Resolve legacy marker row IDs to preserved observation identity in the exact panel. A correction retains observation identity only where the approved source mapping proves continuity; otherwise a new observation requires a new selection. Display names resolve only through an unambiguous versioned mapping; ambiguity, missing intent or unknown system catalogue denies. Never broaden an exact observation selection to all occurrences of an analyte. Reapproval is required when legacy intent cannot be represented losslessly.

Mental selectors are discriminated: `kind: mental`, `resourceType: profile | assignment | check_in | progress_summary`, `resourceIds: string[] | "all"`, `fields: string[]`, and optional explicit content/version restrictions. Resource type/IDs/fields are required. Content IDs alone never identify private profiles. Summary and raw check-in fields are separate; export and AI require separate actions. Unknown fields/omitted selectors deny. Booking and payment create neither relationships nor mental grants.

## 3. Transactions, replay and revocation

CORE must implement serializable outcomes for each shared invariant, including relationship/grant revocation versus protected mutations. Use an authorization revision/fence read and checked in the same transaction as business state, idempotency, audit and outbox. A revoke committed first makes a competing protected write fail; a write committed first is retained in restricted history, while revoke blocks subsequent dispatch admission and unauthorized projection. The durable dispatch_started transaction is the admission ordering point; an admitted effect may reach the vendor after revocation. Workers reauthorize atomically at admission and again before publishing results. Already-dispatched external work cannot be promised undone; prevent further effects and use vendor-supported cancellation/reconciliation where available.

Idempotency processing order: authenticate/authorize now; validate normalized request/fingerprint; find the operation; replay an identical completed result under current projection; otherwise check expected revision for new work. A replay of the original request may succeed despite its old expected revision. A new key with stale revision fails. Key reuse with changed payload/expected revision is 409. Never return stored health bytes without current projection.

Fingerprint version `request-v1`: reject unknown fields and nonfinite/undefined values; serialize the route's validated JSON with recursively sorted object keys, array order retained, unchanged string values and normalized JSON numeric representation; include operation, target IDs, expected revision and contract version; hash UTF-8 bytes with SHA-256. No caller-provided digest is authoritative. Golden vectors and driver implementation are CORE/QA prerequisites before runtime integration.

Durable workers claim with owner, lease expiry and monotonically increasing fence; stale workers cannot commit effects. Recovery inspects recorded dispatch state. Lease expiry alone never authorizes resending an uncertain non-idempotent vendor operation. Vendor-specific lease/retention windows remain capability configuration and must cover replay/business-effect lifetimes before activation. A denial audit is a separate restricted, minimal event after rollback; it cannot revive rolled-back business/audit/outbox entries. Schema migration order is centrally registered, preserves IDs/history, and requires backup/restore proof before use. D-03 still selects the actual store/driver, constraints, isolation and migration/rollback implementation.

## 4. Blood, reviews and export compatibility

Event identity is `(environment, integrationId, labId, operation, externalEventId)`. Same identity/different fingerprint quarantines a collision without clinical mutation. Content-equivalent different event IDs can record delivery receipts but create no duplicate observation/revision/notification. Source version comparison comes only from the approved adapter; ambiguous ordering quarantines. Proven stale input is rejected for clinical application and retained as `ignored` with reason `stale_revision`; this is LAB's receipt vocabulary, not a successful result update or assumed vendor HTTP acknowledgement.

Final payload absence does not delete a prior observation unless approved vendor semantics explicitly identify a withdrawal. Corrections name their target/source identity and preserve prior revisions. Correction and invalidation of current published review/queued publication commit together. Unknown comparator, correction target or accession remains quarantined. LAB fixture integer ordering is synthetic only.

Panel-wide review prose and aggregate scores/history may disclose excluded markers. An exact-marker export may contain narrative/aggregates only if every underlying input is authorized; otherwise omit that whole derived field with an unavailable reason. Do not filter prose client-side. This also applies to PDFs, AI and accepted-plan rationale. LAB-01's current PDF aggregate limitation remains a CORE-06/LAB-08 export acceptance gate, not a newly solved policy feature.

## 5. Wearable provenance and compatibility

`provenance.kind` is `observed | manual | derived | synthetic`, independent of provider. Derived data names input record revisions and method version; manual data names its author/source. Synthetic data cannot become live merely by changing a provider label. `observedAt` may be null with an explicit reason when unknown; neither receive time nor a period boundary substitutes for measurement time. `period` describes the measured interval, separately from freshness rules. A null value is never zero.

Freshness requires an approved metric/method policy version; missing policy cannot claim fresh/healthy data. Provider capability state (`unavailable`, `supported`) is distinct from measurement availability (`available`, `missing`, `stale`, `unsupported`). Garmin remains globally unavailable even if legacy records, OAuth codes or flags claim success. Current legacy wearable DTOs are held projections; draft.2 is not silently installed into their wire shapes.

## 6. Plan content and lifecycle

Separate immutable `contentVersionId`/`contentVersion` from mutable record `revision`. Editing a draft creates a new content version; send pins its content ID, evidence revisions and rule/catalogue versions. Approve/reject/counter compares both lifecycle revision and the exact sent content ID. A stale response is 409. Acceptance changes lifecycle metadata, never content bytes. Counter/reassessment creates a linked successor. No new result changes an accepted version.

Current policy governs every projection of retained content. Hide revoked evidence and any sensitive rationale/item text derived from it; if field-level safe projection is not provable, withhold the affected section or document. Retained immutable history remains restricted, not deleted to simulate revocation. Coach send and athlete response both use transaction authorization fences; neither publishes revoked evidence through a stale cached screen.

## 7. Entitlements and commercial boundaries

Server-constructed allocation identity includes environment, provider, merchant/account, source kind, purchase-line or period/manual-adjustment identity, benefit code and beneficiary. Uniqueness is independent of event IDs. Equal period IDs in two accounts are distinct allocations. Client keys and catalogue subscription labels are not issuance evidence.

One reservation group is unique on `(environment, targetOperationId, benefitCode, beneficiary)` independent of request keys. It records required total and allocation legs; splitting across allocations cannot exceed that total or create a second hold. Consume/release race on the same revision yields one terminal transition. A second consume key cannot debit twice. `now >= validUntil` forbids new reservation; releasing an expired allocation creates no spendable credit. `now >= reservation.expiresAt` triggers resolution, not automatic release if the external outcome is uncertain.

Pending payment may retain a bounded hold under an approved policy. Definitive failure with no irreversible effect expires/releases it idempotently. Unknown external outcome becomes `reconciliation_required` and retains the allocation and seat until verified resolution. Consumed-benefit adjustments, reservation release and paid refunds are three distinct authorized operations. Adjustments deduplicate by original allocation plus business adjustment identity, not merely provider event ID. No approved cancellation/consume milestone means the affected operation is unavailable or referred to reconciliation; no invented refund/benefit policy.

COMMERCE is the only allocation/reservation authority. EXPERIENCE receives a projection plus reservation-group reference. Vendor milestone, quantity/tier, hold duration, renewal, refund and fulfilment terms remain TL-03 inputs. SiS fixtures stay empty; no SiS/Nike availability or clinical mapping is approved.

## 8. Expert/content adapter

Map local `athleteId` to `clientId`, entity `id` to its canonical ID and `contractVersion` to `schemaVersion`. Expert subject binding is private; public expert directory omits subject ID and capability internals. Authored content requires a real generic expert identity. Each content version carries approval and rights evidence with `approvalScope: synthetic | live`; a synthetic approval never authorizes live publication. `pending_review` maps to draft. Completion pins the version; withdrawal does not rewrite history or keep content eligible for new assignment.

Keep Availability, SessionType and scheduled Session distinct. SessionSlot is a scheduled occurrence and pins offering/availability/terms versions. Map `expert_approval` to `request`, `online` to `remote`. Resolve UTC instants with IANA zones and explicit DST disambiguation; overlap uses half-open occupied intervals including both before/after buffers. Hold/request/confirmed and unresolved reconciliation seats consume capacity. Reducing capacity below allocated seats is rejected.

Canonical Waitlist membership is the sole queue authority. Optional Booking status `waitlisted` is a read-only projection with no extra seat/reservation. Promotion creates one bounded hold per committed release. Keep booking `expired`, `no_show`, `rejected`, `cancelled`, `completed` and `reconciliation_required` distinct; do not lose terminal reasons. Schedule/terms version is distinct from lifecycle revision; rescheduling is explicit, policy-approved and auditable.

Local `VERSION_CONFLICT` becomes `REVISION_CONFLICT`; other domain reasons map to safe details under the shared envelope. Private conflicting bookings or mental records never appear in conflict details. Runtime EXP-02+ remains blocked on CORE-04/06, final EXP-01 interfaces and the specific content/availability/commercial prerequisites.

## 9. Environment and legacy transport

Target configuration separates deployment environment (`development | staging | production`) from data mode (`synthetic | live`). Trusted staging uses real verification and isolated synthetic accounts/data; it never permits anonymous demo tokens. Current `IMULAB_RUNTIME_MODE=demo` is an explicitly local synthetic prototype profile only. Current `production` mode remains disabled by startup validation. Setting new-looking variables is not activation or migration authorization.

Keep current allowlisted legacy SessionUser fields (`id`, `name`, authorized email/role/link/avatar metadata) on existing demo routes. Future v1 session DTO uses `displayName` and capabilities, with profile/contact data separately authorized. TL owns an explicit versioned adapter; never change `name` meaning in place or allow email-based identity mapping. Normalize legacy nullable avatars only at the existing UI seam. Current string errors and future structured envelopes require versioned transport handling; outages/401/403 never fall back to mock success.

Before freeze, CORE/LAB/COACH must acknowledge this candidate, and affected domain owners must acknowledge their mappings. Before freeze, CORE/QA agree the test-adapter interface and explicit scenario inputs for the selected identity/store, without requiring its implementation. CORE-04/05 and QA then implement and execute that driver after freeze; passing runtime proof gates their ticket acceptance, not the earlier contract freeze. Parsing fixtures proves neither implementation nor freeze. Exact identity/store decisions and the immutable freeze record are still required.
