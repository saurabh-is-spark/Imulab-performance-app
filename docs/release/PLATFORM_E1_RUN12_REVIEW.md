# QA: run12 retained-evidence review

10 October 2026. **OBSERVED_NOT_ACCEPTED / SESSION_ANCHOR_OBSERVATIONS_ONLY.** Signed observations and bounded cleanup reconcile; the independent anchor-source proof gate remains incomplete. No additional concrete hash mismatch was found.

## Scope and immutable binding

Evidence integration: `0bc58ec99e93e1feb84b2248c1497014755cf290`; executed source: `9942a2186dfb899976610b59021927c8cb0ce862`; run: `0272738f-0558-41ff-b235-ec762c2962b2`. Read-only reconciliation verified all 28 declared artifact hashes, nested evidence hashes, all 11 approved source-file hashes, Node identity, exact approval/four receipt strings, source manifest, consumed ledger and original report. The no-email receipt binds the PNG bytes, not the adjacent JSON. Exact digests are retained in `PLATFORM_E1_RUN12_RECONCILIATION.json`.

The accepted collector `6a31912` (QA `954fd9f`) and executed source differ only in the operator's literal probe pin, now matching `dad4c2718da30f6c7d2461f0127a70deff45d0ada0dda2c8124df66b8468d240`. TL release `9c70d85` records the formerly held pin check passing; QA did not rerun it. Receipt freshness, approval validity and claim/outcome chronology reconcile. Ledger exit 0 means observation completion, not acceptance; the historical approval preparation status is not rewritten.

## Observations and hook evidence

The original report records 16 probe-dispatched calls, not all staging activity: JWKS 200; three login/current-user 200 pairs; A1 refresh 200 and refreshed/original current-user 200 checks; three cleanup 204 and exact-token 403/`session_not_found` pairs. Four signed samples A1/A2/B1/A1-refreshed map to the expected A/B subjects, with three distinct session digests. A1 refresh preserves subject, session and original milliseconds `1791657416689`.

A2 original milliseconds `1791657417634` exceed the sampled validator `1791657417631` by exactly 3 ms, producing only the validator-clock disagreement label; the issuance-second comparison does not disagree. This is diagnostic evidence, not a historical/future skew bound, measured absolute offset, provider defect or runtime-clock authority. The original report retains `sourceAuthoritative: false`, pending inventory, null application effects and `core05Accepted: false`.

The receipt-pinned verifier SQL hash matches executed source, and saved verifier output reports `CANDIDATE_OBJECTS_MATCH_NOT_MANAGED_PROOF` with hook-body hash `52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046`. Its exact-source, ownership, configuration and direct/effective ACL guards support the retained package verification, not managed source provenance. Saved accessibility text explicitly records custom-token hook ENABLED before and DISABLED afterward, with email denial ENABLED. The hook PNGs have an Explorer/Notebooks popup obscuring the custom-token status badge; those images alone do not establish that status.

The independently inspected email-denial PNG shows the reserved synthetic canary's failed invite and synthetic-staging denial message in the expected project. It corroborates denial, not a numeric HTTP status, independent SMTP audit or broader delivery claim.

## Missing source inventory

The 45-second collection window opened `18:36:59.139Z` and closed `18:37:44.143Z` (19:36:59.139–19:37:44.143 London), 45,004 ms elapsed. The required independent three-row anchor-source inventory was not captured. Signed claims, hook/ACL verification and later zero-session cleanup cannot replace the absent exact row/digest/original-time/source-valid comparison. No source inventory is reconstructed and the original report is neither promoted to pass nor relabeled BLOCKED.

Retained TL evidence records `pgrep` process-enumeration errors (`sysmond service not found` / `Cannot get process list`), suppressed stderr and a nonzero result incorrectly treated as not-yet-started, so the planned 32-second signal never occurred. TL also found Chrome on settings/general rather than the prepared query; the page-change actor/cause is not established. This is an evidence-collection failure, not failed credentials or token exchange. QA did not independently rerun that observer.

## Cleanup and release boundary

The separate fixed-five-fixture inventory at `18:38:55.755889Z` (19:38:55.755889 London) matches every saved accessibility-text row: zero session rows for A/B/priorA/priorB/canary, no canary account, A/B accounts retained. Together with saved hook disablement this reconciles bounded cleanup, not project-wide resources. Preserve the original report's `ACKNOWLEDGED_NOT_INVENTORIED` and null residual count; this later external inventory remains separate.

Authoritative original source, CORE-05, D-02/D-03 adoption, QA-02, runtime-clock binding and physical-phone acceptance remain withheld. Before any new proposal, TL must locally establish reliable non-secret start/window observation and a stable query target; observer errors must stop readiness. The consumed approval authorizes no retry or additional password request. No runtime, provider privilege, hook SQL or frozen-semantics change follows.

QA ran zero tests and zero managed calls, accessed no credentials, created no agents and changed only this review and its reconciliation. Existing accepted evidence and canonical QA counts are unchanged.
