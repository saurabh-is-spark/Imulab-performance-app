# COACH review of TL-02

## Frozen 1.0.0 alignment — 21 September 2026

COACH acknowledges frozen `1.0.0` at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb` and the selected adapter. The clean owner branch merged dispatch `ce3fffd` before changes. [COACH-02-FROZEN.md](COACH-02-FROZEN.md), `frozen-fixtures.mjs` and `frozen-contract.test.mjs` are the current owned contract/fixture handoff. They preserve the central resolutions and do not reopen the draft questions below.

The frozen final semantics supersede two historical statements: `dispatch_started` admission before revoke may permit the already admitted send, while publication still requires current authority; athlete self plan response is not automatically denied or withdrawn when coach sharing is revoked. Both orderings and both self-response schedules now use the exact central expectations. Other resolved differences include required `validFrom`, explicit-null versus missing expiry, lossless observation selectors and atomic stopSharing versus selected revoke.

The tests verify the freeze's pinned artifacts and materialize fixture inputs only. All cases remain `BLOCKED_DRIVER_BINDING`; CORE/TL supply actual SQL, credential and request adapters after predecessor acceptance. COACH-03 is held for accepted CORE-04/06 and final COACH-02 acceptance. Everything below is historical review evidence, not an outstanding freeze objection or implementation instruction.

## Draft.2 acknowledgement — b93b28f

Disposition: **COACH acknowledges the provider-neutral policy semantics in `0.1.0-draft.2` at `b93b28f`**. Read `CONTRACTS.md` together with `TL-02_RECONCILIATION.md`, both fixture JSON files and the review log from that exact commit on 18 September 2026. The four draft.1 policy issues below are resolved at specification level. This acknowledges the candidate's identifiers, authorization and transaction model; it does not freeze TL-02, choose identity/storage, validate runtime enforcement or authorize COACH-03.

| Prior issue | Draft.2 disposition |
|---|---|
| Relationship versus grant lifecycle | Accepted: separate `requested/approved/rejected/revoked` relationship, actor/time receipts, bound grant, explicit matching approved relationship or registered assignment, no grant from relationship approval, atomic relationship revoke, new request on reopening. |
| Lossless legacy blood selectors | Accepted: required panel/observation/analyte dimensions intersect; versioned system/name resolution; preserve exact observation identity only with proven source continuity; missing/ambiguous intent requires reapproval. No inferred `all`. |
| Scope reduction across overlapping grants | Accepted: `replaceGrant` supersedes the prior effective revision; expansion needs athlete approval; `revokeGrant` closes one grant and exposes remaining effective scopes; `stopSharing` atomically closes every matching client/grantee/scope grant. No stale approval/replay restoration. |
| Content identity versus lifecycle revision | Accepted: immutable `contentVersionId/contentVersion`, separate lifecycle revision, send pins content, responses compare both, successor on counter/reassessment. Current projection removes revoked evidence and derived text or withholds unsafe sections/documents without changing retained content. |

The authorization fence also resolves the revoke/write ordering question: revoke committed first prevents the protected write; a prior committed write remains restricted and cannot dispatch/project after revoke. Current authorization/projection precedes idempotent replay. Capability names, action verbs and 401/403/concealed-404 precedence are acceptable; read does not imply export, AI use or send.

### Owned-fixture adapter differences

These are explicit adapter requirements for a future accepted baseline, not objections to draft.2 or changes to shared files:

- Preserve distinct subject and client IDs. Rename `athleteId/recipientId/version` to `clientId/granteeSubjectId/revision`, relationship `request` to `requested`, approved grant state to `active`, and resource `wearable/plan` to `wearables/plans`. Map local `coach/expert` capability placeholders to registered action capabilities; a role label alone never authorizes.
- Owned fixtures intentionally retain legacy blood modes and optional panel selectors to test migration. They cannot be copied as draft.2 DTOs. Resolve explicit observation/panel/analyte selections and catalogue versions; absent dimensions fail/reapprove, never default to `all`.
- Draft.2 requires `expiresAt` on relationship/grant records: explicit athlete-approved `null` is supported and omission invalid. Local relationship fixtures omit expiry; preserve them as legacy inputs requiring an adapter decision, not implicit no-expiry grants. The local spec's optional-expiry wording is superseded for draft.2 integration.
- Adopt the accepted multiple-grant tuple union plus atomic replacement/revoke/stopSharing model. The local proposal's single-effective-grant suggestion is superseded. Mental fields must also bind explicit resource type/IDs. Local read expectations do not supply export/AI authority.

### Remaining fixture and driver work

No remaining COACH policy blocker among the four reviewed issues. The following coverage gaps should be recorded in the shared adapter acceptance list before driver binding; they do not require a new policy decision or implementation before freeze:

1. Add an explicit `stopSharing` scenario with two overlapping blood grants, an unaffected plan grant, and an unrelated client/grantee. Assert both selected blood grants become ineffective atomically, other grants survive, and replay/old approval cannot reopen either grant. Add a paired `revokeGrant` case proving one overlapping grant remains visible. Existing `narrowing-supersedes` covers only one grant narrowed to no observations.
2. Add explicit-null versus omitted relationship/grant expiry cases, an exact relationship-expiry boundary, and a lossless marker-ID adapter positive control paired with a different observation of the same analyte. These distinguish the newly specified rules from malformed-input or other-scope denials.
3. Bind `stale-plan-content-response` to a verified athlete, accessible sent plan and a valid positive response before asserting the stale content ID conflict. Its current `base` setup has a blood default request and no plan resource. Likewise, `revoked-derived-plan-rationale` needs a capable `plans.read` actor and active plan grant before evidence revoke, so denial of the whole plan cannot falsely pass field-filtering expectations. Add a same-content/stale-lifecycle case and both revoke-versus-athlete-response commit orders. The existing authorized-effects race setup demonstrates coach send, not athlete acceptance.

Reviewed fixture files parse as JSON at `b93b28f`: 13 policy + 24 original transition expectations and 45 uniquely identified supplemental cases, with matching draft.2 versions and NOT_FROZEN status. They remain `BLOCKED_DRIVER_BINDING`, not executed policy tests. The local fixtures retain their original 70 read/25 mutation/five cache-step expectations. This follow-up edits documentation only; no fixture adapter or runtime integration is applied.

COACH-03 remains blocked on TL-02 freeze and CORE-04/06. COACH's acknowledgement does not close D-01/D-02/D-03 or replace the explicit downstream dispatch.

## Draft.1 historical review

The following records the original review at `8b41714`. Its four issues are closed at specification level by the draft.2 acknowledgement above; its local fixture vocabulary remains descriptive until adapted.

Disposition: **conditional agreement with the policy direction; not a freeze acknowledgement or runtime integration approval**. Reviewed the canonical `sprint/CONTRACTS.md` and `contract-fixtures.json` on 18 September 2026. D-01/D-02/D-03 remain open; this review makes no infrastructure or identity/storage choice.

## Agreed boundaries

- Server-verified subjects map separately to immutable client/partner IDs; preserve `client | partner | admin` roles and use assigned capabilities for experts/reviewers. Actor claims in bodies/paths never authorize data access. Fixture athlete subjects now differ from client IDs to make this mapping explicit.
- Deny by default; independent blood, wearable, plan and mental grants; explicit selectors; intersect panel/analyte/system dimensions; union only independently allowed tuples. Roster, booking, entitlement and payment imply no health access. A `read` grant does not grant export or editing authority.
- Expiry denies at the exact boundary. Revocation applies on the next request and before long-running effects; grant-revision cache invalidation also discards in-flight responses. Reauthorize idempotency replays; never replay protected stored payloads after revoke.
- Repository transactions atomically check authorization and expected revisions, change state, and append audit/idempotency/outbox records. No vendor calls inside transactions; no chosen database implementation is assumed.
- Freeze sent content; athlete response targets that exact version. Accepted items, source references, rationale and product/content versions remain immutable. Reassessment creates new work, and future evidence reads still require current grants.

## Exact issues to settle before COACH acknowledges freeze

1. **Relationship versus grant lifecycle.** The candidate grants have `pending | active | revoked | expired`, but the relationship's `request | approved | rejected | revoked` record, relationship binding, and approval/revocation actor receipts are unspecified. Accept the separate lifecycle in `COACH-02.md` or publish an equivalent. Define who can request/approve/reject/relinquish, whether relationships are mandatory for every coach/expert read, and how relationship expiry/revoke invalidates all grants atomically. Relationship approval alone must create no scope. Keep approving/revoking subject/time in authoritative audit records even if absent from public DTOs.

2. **Lossless legacy blood selectors.** Current UI permits exact `markerIds` and display `markerNames`; candidate `analyteKeys` alone may broaden a single observation into every matching observation. Agree with LAB on observation-ID selection or a lossless panel/observation adapter; ambiguous names must deny pending explicit selection. No missing legacy dimension may be translated into `"all"` without recorded athlete intent. System fixtures need a catalogue version and canonical membership before being accepted as shared fixtures. The owned fixtures deliberately keep legacy modes to expose the migration requirement.

3. **Scope reduction with multiple grants.** The candidate allows multiple active grants to union independently authorized tuples. This is acceptable only with explicit operation semantics: replacing/narrowing a grant supersedes its previous effective revision; “stop sharing blood” closes all matching active blood grants, while revoking a selected grant leaves the others explicitly visible. Old approvals, duplicate mutations, cache state and idempotent replays must not reactivate a wider selection. Publish which operation the athlete UI invokes and its atomicity boundary. The owned proposal's single-effective-grant option is a proposal, not an accepted constraint on TL's model.

4. **Sent/accepted content identity versus lifecycle revisions.** Define an immutable content/version reference separately from the record revision used by send/accept/reject/counter/supersede metadata. Otherwise advancing `revision` during acceptance can ambiguously identify the sent bytes or mutate an “immutable” version. A response must compare the exact sent content and reject stale targets; counters/new results create a successor. Revoke hides evidence and derived sensitive rationale without deleting or rewriting retained accepted content. Add cases for stale responses, restricted evidence embedded in plan text, and concurrent revoke versus send/accept.

## Fixture compatibility and additional acceptance cases

The owned fixtures are descriptive inputs, not shared DTOs. Candidate adapters will rename `athleteId` to `clientId`, `recipientId` to `granteeSubjectId`, `version` to `revision`, resources `wearable/plan` to `wearables/plans`, and approved grant state to `active`. Relationship states must stay distinct from grant status. Capability names in these fixtures are placeholders awaiting CORE's action-capability mapping. Semantic denial expectations will map to the candidate's 401/403/concealed-404 rules after the route contract is accepted.

`context.surface = export/ai-context/aggregate` cases specify that revoke denies all projections; they do not grant those actions under a read-only grant. `plan` selections identify visible plan IDs only; `includeEvidence` requires independent current grants and cannot expose restricted evidence or derived text.

Carry the existing 70 read expectations, 25 mutation expectations and five revoke/cache steps into CORE/QA adapter tests after freeze. Extend them with overlapping-grant narrowing, lossless legacy marker translation, explicit export authority, catalogue-version mismatch, stale sent-plan response and the transactional race cases above. Candidate examples already cover accepted-plan overwrite and reassessment; these additions close the remaining COACH ambiguities. No relationship/plan persistence, shared glue, migration or runtime policy has been implemented by this review.
