# EXP-01 frozen interface and fixture alignment

Technical contract: **TL-02 1.0.0 FROZEN**, commit `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. Dispatch/integration base: `ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d`, merged cleanly by fast-forward on `codex/sprint-mental-experts`. This package implements the released EXP-01 interface/fixture scope only. It is not EXP-02+ runtime acceptance.

Normative inputs are `CONTRACTS.md`, `TL-02_FINAL_SEMANTICS.md`, `TL-02_PLATFORM_BINDING.md`, the manifest and frozen synthetic cases. Tests verify every artifact hash in `contract-freeze.json`; none is edited here. Supabase Auth/PostgreSQL behind Node is the selected target, not a provisioned or verified live dependency. No network, credentials, vendor services or persistence are used by this fixture pack.

## Current interfaces and migration inputs

`imulab-client/lib/mentalPerformanceTypes.ts` adds `MentalGrantV1`, `MentalSelectorV1` and `MentalRelationshipV1`. `imulab-client/lib/expertSessionTypes.ts` adds `ExpertV1`, `ExpertContentVersionV1`, `ReservationGroupV1`, `SessionSlotV1`, `BookingV1` and explicit legacy reservation/schedule mapping records. Generic expert IDs survive the mapping; no runtime capabilities are assigned by the expert fixture. These are domain-local type definitions matching the frozen boundaries; TL retains ownership of shared contract registration.

Earlier un-suffixed draft types and `fixtures.ts` records are retained to test exact migration inputs and the original fourteen-entity coverage. Their `exp-01.v1-proposed` envelope is historical, not an alternate active contract. New `frozen-fixtures.ts` files and `frozen-contracts.test.mjs` files carry the 1.0.0 mappings and checks. Only test files import them; no provider, router or seed consumes either pack. Pure fixture construction/check helpers are not shipping adapters or policy implementations.

| Frozen decision | Supplied alignment |
| --- | --- |
| Grant identity and approval | Preserve grant/client IDs; map the athlete approver through an explicit client-to-subject table. Requested/approved become pending/active; rejected remains request history. Unknown approver mappings require reapproval. |
| Mental selection | Profile summary uses the real profile ID and registered field `progress_summary`. Raw data requires exact check-in IDs and fields `responses`/`note`, backed by a separate synthetic receipt. A legacy profile detail scope never expands to all check-ins. |
| Binding and time gates | Exactly one relationship or assignment ID in the interface; fixtures demonstrate approved relationships, absent/wrong/revoked/expired bindings, capability/action isolation, both approval and validFrom lower boundaries, exact expiry and an explicit no-expiry receipt. No relationship or assignment is inferred from booking. |
| Content rights | Flatten versioned content to canonical fields and `approvalScope: synthetic`; pending-review becomes draft. Live-approved content and availability collections remain empty. |
| Reservation groups | Existing reservation IDs resolve through environment/booking/legacy-ID lookup to COMMERCE group IDs. BookingV1 stores only the group reference. One-leg and multi-leg projections use the same DTO, exact positive integer totals and unique leg/allocation identities. |
| Allocation versus group state | Allocations retain quantities/validity; reserved/consumed/released belongs to ReservationGroup. Unknown outcomes retain `status: reserved`, `resolution: reconciliation_required` and seat allocation even after the nominal expiry. Frozen payment cases use `reservationGroupStatus`, not draft `allocationStatus`. |
| Legacy forfeiture | Synthetic policy/event pair permits a consumed projection only for the pinned milestone; missing/mismatched evidence requires reconciliation and never creates a balance credit. No real forfeiture terms are approved. |
| Immutable schedules | SessionSlotV1 includes schedule identity/version, offering/availability/terms refs and both buffers. BookingV1 pins scheduleVersionId and terms independently of lifecycle revision and booking-decision policyVersion. |
| Migration ambiguity | Exact `(sessionId, legacySessionRevision)` resolves a retained snapshot. Missing/ambiguous snapshot or group lookup requires reconciliation, never the latest revision or an entitlement/leg ID substituted as group ID. These are fixture tables, not registered SQL migrations. |
| Lifecycle and reschedule | Lifecycle-only change retains prior schedule/terms. Synthetic explicit reschedule compares old revision/schedule identity, pins the new snapshot and retains the previous booking/terms in history. Waitlist remains the sole queue authority; no new waitlisted storage path is introduced. |

No frozen product questions are reopened. Session-start eligibility, real availability, content licences, commercial consume/cancel/refund/reschedule terms remain unavailable TL-03 inputs. Fixture strings, prices, approval receipts and event records are synthetic examples, never evidence from a payment provider or real expert.

## Verification and limitations

Run from repository root:

```sh
node --test imulab-backend/test/mental/*.test.mjs imulab-backend/test/experts/*.test.mjs
node docs/technical-lead/sprint/check-ownership.mjs --owner EXPERIENCE --base ce3fffd --head HEAD
git diff --check
```

Focused strict typecheck command is in `../mental/EXP-01.md`. Use the existing installed TypeScript compiler; no dependency/package change is required. Frozen tests also normalize the central inputs read-only and compare the mental selector and three payment outcomes. Canonical `BLOCKED_DRIVER_BINDING` labels and the central 117-specification count remain unchanged.

Local evidence recorded 21 September 2026 on Node `v24.13.0`, TypeScript `5.9.3`:

- **117/117 EXPERIENCE checks pass**: the original 70 legacy fixture checks plus 47 frozen mapping/specification checks. This count is separate from the coincidentally equal 117 central specification cases.
- Focused strict TypeScript `--noEmit` passes for both owned type files and all four legacy/frozen fixture files.
- Scoped ESLint passes for the two type files using the existing original-checkout dependencies. The React detector emits one environment warning because this isolated worktree has no local React installation; no source lint findings were reported.
- Frozen manifest hash verification and read-only central normalization pass. Application policy execution remains `NOT_RUN`; this does not alter QA's existing runtime failure/blocked evidence.
- Ownership against `ce3fffd` passes for all ten changed paths, with no denied paths; whitespace/diff checks pass. Shared contract integration still requires TL semantic review even though the path check reports no shared-file edits.

These checks prove fixture consistency, shape alignment, reference preservation and specification expectations only. The selected CORE test adapter (`reset`, `issueCredential`, `request`, `barrier/release`, `inspect/dispose`) is not implemented here. Runtime JWT verification, authorization, PostgreSQL concurrency/restart, transactions, cache revoke, commercial effects and managed-provider proof remain CORE/QA/domain follow-on gates. Test-local assertions are not an API authorization service.

## Integration handoff

Changed paths are limited to the two owned type files, four new frozen fixture/check files and the owned mental/expert specification/handoff documents. No shared files, layouts, package/config files, migration registration, runtime handlers or central acceptance evidence are changed. TL may integrate this scoped owner commit after reviewing the exact diff and evidence. EXP-02+ remains held for the required CORE-04/06 and content/expert/commerce prerequisites; the freeze itself activates nothing.
