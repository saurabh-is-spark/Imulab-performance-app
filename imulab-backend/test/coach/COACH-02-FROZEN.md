# COACH-02 frozen contract and fixture integration

Contract **1.0.0**, frozen at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`; dispatch/integration base **ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d**. The clean owner branch fast-forwarded to that dispatch before editing. This completes the dispatched specification/fixture alignment for TL acceptance. COACH-03 persistence and grant enforcement remain held for accepted CORE-04/06 and finalized COACH-02.

## Authority and executable specification boundary

`docs/technical-lead/sprint/contract-freeze.json` pins the seven normative documents, fixture files and normalizer. The owned tests verify every pinned SHA-256, version, frozen status and expected-case identity. Shared documents and their 117 expectations are consumed read-only. `TL-02_FINAL_SEMANTICS.md` supersedes earlier draft wording; `TL-02_PLATFORM_BINDING.md` supplies the selected Supabase Auth/PostgreSQL and test-adapter requirements.

`frozen-fixtures.mjs` selects 60 relevant shared cases without changing their setups, edits, schedules, positive controls or expected outcomes, and adds 52 COACH-owned inputs in `fixture-input-v1`: **112 COACH specifications total**. Its four-by-four scope matrix covers every blood/wearables/plans/mental combination. Additional cases cover capable cross-actor reads, a second coach's authorized control, relationship states, empty grants, observation/panel isolation, wearable-cycle exclusion, mental raw-field exclusion and plan action/ID restrictions.

TL's review correction adds `coach-plans-send-approved` as the explicit positive control for `coach-read-does-not-send`. Both request `plans.send` for the same coach, safe draft plan, content version, expected revision and isolated idempotency key. Both use an explicitly enabled synthetic send capability and pinned plan review approval; only the positive has an active send grant with a fresh athlete approval receipt. The integrity test fails on the previous read-only control, preventing a future unavailable send path from masquerading as permission denial. This setup enables no runtime capability.

The original `grants.fixtures.mjs` and proposal remain marked `SUPERSEDED_DRAFT_NOT_DRIVER_INPUT`. Their 70 read, 25 mutation and five cache-step examples are historical expectations. They must never be installed into the frozen runtime or treated as an implicit legacy migration. The existing `check-fixtures.mjs` entry point now runs both historical integrity and the authoritative frozen specification checks.

## Accepted mappings and invariants

| Boundary | Frozen requirement |
|---|---|
| Actor | Internal `subjectId` is distinct from `clientId/partnerId`. Registered capabilities and verified mappings are necessary; a role, claimed actor ID, roster or booking is insufficient. |
| Relationship | Separate `requested/approved/rejected/revoked`, explicit subject/time receipts and expiry. Matching approved relationship or explicitly registered assignment plus a bound current grant is required for grantee reads. Approval creates no grant. |
| Grant | `grantId/clientId/granteeSubjectId/scope/selector/actions/status/revision/approvedBy/approvedAt/validFrom/expiresAt/revokedAt` and exactly one relationship or assignment binding. Public/runtime DTO edits remain TL-owned. |
| Time | `now >= validFrom`, `now >= approvedAt`, and `expiresAt === null || now < expiresAt`. Explicit null requires athlete approval. Omission is invalid; relationship expiry also denies at its exact boundary. |
| Blood | Explicit panel, observation and analyte dimensions intersect, with optional versioned system membership. Do not broaden exact row IDs to all observations of an analyte. Ambiguous/missing legacy intent requires reapproval. |
| Other scopes | Wearables enumerate metric categories; cycle is explicit. Plans enumerate plan IDs and authorized actions. Mental binds resource type, exact IDs and registered fields; profile progress summary cannot expose check-in responses/notes. |
| Replace/revoke | Replacement supersedes the old effective revision. `revokeGrant` closes one named grant and shows other effective grants. `stopSharing` closes every matching client/grantee/scope grant atomically. Old approvals and replay cannot reactivate them. |
| Projection | Every read/export/AI projection checks current action/scope. Restricted evidence, derived rationale and aggregate fields are withheld where safe filtering is not provable. Retained accepted content remains unchanged. |
| Plan response | Immutable content ID/version is separate from lifecycle revision. Responses compare both. Coach sharing withdrawal does not remove `plans.respond.self` or automatically withdraw a sent plan; after rechecking the fence, the athlete's own response may commit. |
| Dispatch | The transaction committing `dispatch_started` is the ordering point. Revoke before admission prevents send; an effect admitted first may send after revoke. No new admission or unauthorized publication follows revoke; uncertain delivery requires reconciliation. |

All prior COACH review questions were resolved centrally. The new checks assert those resolutions, including overlapping-grant stop/revoke, explicit-null/omitted expiry, exact observations, stale content/lifecycle responses and both revoke/self-response schedules. No new product decision or scope is proposed here.

## Selected adapter handoff

`prepareCoachCase(caseId)` is a **test-input preparer**, not a policy evaluator or driver implementation. It uses the frozen normalizer and returns:

- `reset: { caseId, setup, clock }`: an isolated clone after ordered setup edits; the effective explicit fixture clock is also stored in `setup.now`.
- `issueCredential: { sessionRef, variant }`: instructions derived from the fixture session. Labels such as `valid` are never credentials or trusted actors.
- `requestIntent`: the normalized action/resource/operation selectors. This is not an HTTP method/path/body mapping.
- `specification`: the complete case, including expected outcomes, remaining operation inputs, positive controls and deterministic schedules. Drivers must retain these; a single default read is not a substitute for the specified transition/race.
- `execution: BLOCKED_DRIVER_BINDING` and `requestBinding: TL_ROUTE_ADAPTER_REQUIRED`: neither field changes because specification checks pass.

CORE's future `reset` must materialize these explicit records into disposable PostgreSQL through registered migrations. The domain setup supplies missing synthetic sessions for the second athlete/coach, fresh approval receipts for each independent scope, and explicit `rosterProjections/bookingProjections` containing only negative-test membership context. Those projections are not complete commercial bookings or health grants: the adapter must bind the relevant membership context explicitly or report that scenario blocked, never manufacture payment, capacity, entitlement or consent records. Shared historic-intent cases retain their marker and must be bound by their full operation specification, not inferred from a case name.

`issueCredential` must use real local ES256 signing/verification and provider doubles permitted by the selected binding. Fixture issuer/audience aliases require explicit adapter configuration; they are not managed-project settings, token-supplied fetch URLs or reusable allow decisions. `request` must invoke actual verifier/policy/repositories, with TL-owned method/path/body adapters for approved routes. No routes or fake adapters are supplied here. `barrier/release` implement the exact pre-admission, post-admission/pre-send and pre-publication schedules. `inspect/dispose` inspect restricted synthetic effects and destroy isolated stores. Positive controls run on independent snapshots before denial/race groups. Each owned denial supplies `positiveControlCaseId`, resolved through `prepareCoachCase` on a separate reset; this orchestration reference adds no driver operation and never copies the control's grants into the denial setup. Shared controls/schedules remain unchanged.

Runtime evidence still requires accepted CORE-04/05/06, TL route binding and actual policy/repository execution. Supabase managed-provider/schema proof, provisioning, deployment and external vendor effects are separate gates. No cloud account, database, credentials, network effects, shared package edits or migrations are created by this work.

## Local validation

```sh
node --test imulab-backend/test/coach/frozen-contract.test.mjs
node imulab-backend/test/coach/check-fixtures.mjs
node docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs
node docs/technical-lead/sprint/check-ownership.mjs --owner COACH --base ce3fffd --head HEAD
git diff --check
```

Twelve focused specification checks pass. The original 117-case normalizer, historical draft integrity, module syntax, ownership and whitespace checks pass. All checks are dependency-free and synthetic. They verify fixture completeness, normalization, isolation and alignment of expected outcomes; they do not execute the requested authorization outcomes. Security failures/blocked cases remain under QA's existing gate. No runtime acceptance, deployment readiness or prerequisite acceptance is inferred from passing these checks.
