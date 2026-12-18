# E1 harness — narrow corrected-candidate QA delta

9 October 2026. **ACCEPTABLE FOR TEST-ONLY INTEGRATION; NOT A MANAGED EXECUTION RELEASE.**

Corrected immutable candidate: **001bf2766cc6505e8a1db5b09f7048d5aa3be38a**. Original candidate: `14f5c87e15ce87b1e374425cb25f791c37617cfb`. Original QA findings and executed sources remain preserved at **9afa54b605cdd43da8c2877f400fc9ca012b3306**, including `PLATFORM_E1_CORE14F_REVIEW.md` and its results JSON.

## Delta and results

Git comparison confirms only candidate `imulab-backend/test/core/platform-e1/probe.mjs` changed: **7 additions / 3 removals**. QA reviewed that exact diff and reran the **same eight independent probe groups**, without changing their assertions, fault outcomes or positive controls.

**8 pass / 0 fail, exit0.** Evidence: `PLATFORM_E1_CORE001BF_RESULTS.json`. All eight archived source/protocol/frozen files match the corrected candidate before and after execution; zero network attempts, managed calls or persistent fixture resources. Tests are injected in-memory observations, not provider evidence.

| Original finding | Observed corrected behavior | Disposition |
|---|---|---|
| QA-E1-14F-01, provenance serialization | Non-string `sourceCommit` is BLOCKED before transport; zero calls and no injected private JSON value disclosed. | Reproduced leak closed. |
| QA-E1-14F-02, negative refresh mutation | Unexpected refresh success remains BLOCKED and now yields OPERATOR_RECONCILIATION_REQUIRED with the deliberately untracked synthetic session still present. | False cleanup classification closed; no automatic cleanup claim. |
| QA-E1-14F-03, invalid bearer cleanup | Generic bad_jwt responses now leave the probe BLOCKED with OPERATOR_RECONCILIATION_REQUIRED; all three deliberately unrevoked synthetic sessions remain visible to the fixture oracle. | False acknowledgement closed. |

The residual synthetic counts in negative cases are intentional evidence of correctly reported uncertainty, not managed leaks or a claim that the harness deleted unknown sessions. Normal observe/local/global controls still leave zero synthetic residuals. Uncertainty requiring operator reconciliation is a correct fail-closed result, not a reason to broaden cleanup privileges.

Candidate logic now requires `session_not_found` for negative current-session and already-gone cleanup acknowledgement rather than any credential error. A managed deployment returning different errors must remain blocked/reconciled until reviewed; this local success is not proof of the managed error contract. Original-session-start and transaction-current authority fields remain explicitly BLOCKED, application fields remain null and CORE-05 acceptance remains false.

TL reports all 15 original tests also passed on the correction. QA did **not** repeat them in this delta; QA's original 15/15 run belongs to `14f5c87`, while this independently executed 8/8 result belongs to `001bf27`. No broad review or baseline was repeated.

## Separate runner/provenance adjustment

Only the QA runner's candidate selection/archive prefix changed: optional fourth argument accepts exactly the original or corrected full SHA, and the immutable-archive prefix follows that SHA. Default invocation still targets the original candidate. This is not a changed test expectation or a general arbitrary-source/managed runner. The results JSON records the new executed QA-source hashes; the original commit preserves its earlier hashes and exact script.

```sh
node tests/security/platform-e1/review-14f5c87.mjs \
  /private/tmp/imulab-qa-e1-001bf27.zOfDVV \
  /private/tmp/imulab-qa-e1-001bf27-review.json \
  001bf2766cc6505e8a1db5b09f7048d5aa3be38a
```

The temporary archive was extracted from the exact commit with the same eight-file scope as the original review. Syntax and executed-source/evidence hash checks pass. No CORE, runtime, frozen, migration or shared file was edited by QA.

## Unchanged managed boundary

The original review's smallest operator/evidence prerequisites still apply: reviewed protected authorization/resolver/fixed-origin transport, exact project/fixture/source/approval binding, active mail-denial and disabled signup controls, dedicated-account/device inventory before global logout, and independent cleanup/reconciliation receipts. True preflight booleans are not those observations. No managed execution is released by this acceptance for offline test integration.

No new P0/P1 issue was established by this narrow delta; it is not an exhaustive security clearance. E1 immutable-start and provider/SQL-ordering gaps, actual managed lifecycle/MFA/application-clock/fence proof, CORE-05/QA-02 and all downstream holds remain. Canonical QA remains 13 historical pass, A45 open, C10 interim fixture resolutions and 300 blocked; no counts were rerun or reclassified.
