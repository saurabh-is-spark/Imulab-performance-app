# Sprint activation verification

Date: 18 September 2026. Scope: coordination artifacts only; no feature implementation.

## Checks performed

- Confirmed application base `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe` and created local `codex/sprint-integration` from it.
- Recorded and verified SHA-256 hashes for the three authoritative Word documents, their three Markdown sources and the accepted audit source. Their content was not changed.
- Derived exactly 186 unique original file assignments from the accepted ownership map, matching every path in the baseline Git tree. Added 50 proposed prefixes and six exact proposed paths from the sprint plan; unknown paths/migrations require assignment.
- Ran the ownership gate on the activation changes as TL: pass, with TL review paths reported. Ran it as CORE: expected denial of all TL coordination paths. This establishes the local path gate, not remote branch protection or automated review approval.
- Checked the gate's JavaScript syntax. Fixed a working-directory issue found in the first run; the successful run resolves Git paths from the repository root.
- Parsed all coordination JSON and verified unique IDs/expected outcomes for 13 policy and 24 transition cases. Verified all four review-state projections, grant selector discriminator, entitlement allocation identity and missing-measurement representation. These are draft contract expectations, not runtime behavioral test passes.
- Checked that all changes are under `docs/technical-lead/`; application files at the audited baseline are unchanged. Existing type/lint/security failures remain as documented in the accepted audit; application tests were not rerun for these coordination-only changes.

## Read-only preparation review

A bounded review by the existing backend audit sub-agent checked the candidate against the accepted sprint plan and ownership map. It found four issues, all addressed before saving this candidate:

1. Grant status and selector composition now explicitly require active approval and intersect blood dimensions; separate grants union concrete authorized tuples without cross-combining dimensions.
2. Idempotency uses one exact environment/actor/principal/operation/key identity and rechecks present authorization before replaying stored responses.
3. Public review state now explicitly represents unreviewed, published, stale and withdrawn, with restricted text projections.
4. Benefit allocation has an immutable identity and semantic issuance key independent of payment event IDs, plus reservation linkage and policy version.

Corresponding negative/replay/correction/duplicate-allocation fixtures are included. This review did not implement or dispatch a domain workstream and does not represent CORE/LAB/COACH acceptance of the final contracts.

## Remaining limits

External estate, identity authority, durable store and business/vendor ownership remain unverified. No cloud or vendor request was made. No secret values or patient data were exported. TL-01 and TL-03 remain open; TL-02 is explicitly not frozen. The seven-day release gates and all audit P0 findings remain in force.

## Specialist coordination follow-up

After the user created the eight specialist tasks, TL inspected their recent user instructions and branch/worktree state and sent bounded coordination messages preserving each existing ticket limit. The roster records those assignments. All specialists were asked for scoped commits, evidence and contract/vendor reviews; no dependent runtime ticket was released.

The ownership checker now accepts a read-only `--worktree` target and verifies it shares the repository's Git common directory. It checks the authoritative integration map even when a specialist started before the documentation commit. An eight-worktree snapshot found no domain runtime ownership violation; LAB's temporary untracked dependency symlink was rejected and reported for exclusion before commit. Each candidate must be checked again at its immutable commit.

FE-01 candidate `77306f81024c8a8e8e3ddb58d4ee166b4d2ab2dc` changed only `imulab-client/components/SlidingPillTabBar.tsx`. TL inspected the diff, verified the owner gate, checked whitespace and linted the exact committed file through the existing ESLint configuration. All passed. The owner separately reports eight synthetic React checks passing and baseline hook failure reproduction; TL did not claim to rerun that temporary harness or perform native-device testing. The accepted independent fix was merged at `035e0ba`. Other known lint/type failures and security gaps remain assigned and open.

CORE and COACH provided conditional draft-contract reviews. Their unresolved semantic/implementation issues are recorded in `CONTRACT_REVIEW_LOG.md`; neither is counted as final freeze acknowledgement. CORE found no additional evidence identifying an external hosting/identity/database estate. A quiet 15-minute thread heartbeat was created for meaningful changes and the eventual freeze/dispatch notice.

## First-wave integration verification

The activation evidence above is historical. Current exact-commit results and acceptance boundaries are in `INTEGRATION_REVIEW.md` and `evidence/first-wave/integration-summary.json`. Baseline source errors are resolved; broader authorization and release gates remain open. Draft.2 has 82 unique desired expectation IDs with references and explicit relationship/environment fields structurally checked; no runtime execution or freeze is claimed. Domain ownership and all seven immutable baseline hashes remain enforced.
