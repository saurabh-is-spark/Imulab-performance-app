# QA: run9 stopped-attempt evidence reconciliation

10 October 2026. **Clean artifact reconciliation; the managed attempt remains BLOCKED.** No evidence mismatch found. This is not session-anchor, CORE-05 or phone acceptance.

## Exact evidence

- Final TL artifact pin: `2983bef6d9fdefc1d5af0d000ebf2b9116286048`; executed source: `3aa0ef62cfbafb55ee442413fce7d6e28763577e`; run: `a6e75036-1cbe-47cc-937e-033277a4f09b`.
- Report SHA-256: `d3f49a20502c409180f5e2444c7c9265753020b514c9c9f90b5e85361232015d`. Approval SHA-256: `63df0a2a4edb536e45ca469d5e85573ef43997a374c6f52c426f5691d65fef96`.
- Independently matched all 11 source-manifest file hashes against executed Git objects, identical reviewed CORE executable bytes, Node v24.13.0/executable hash, exact approval bytes, four receipt hashes and their underlying committed evidence hashes. The named original non-secret bundle contained only approval/receipts; its SHA-256 is `cf8d5ffee7758146a1abcdb82f264270b918a7302255a01f3730f8103efd6188`. No credential source was read.
- Approval and run ledger claims agree on run/source/approval and `CONSUMED_NO_AUTOMATIC_RETRY`; outcome binds the exact report hash and exit2. Historical approval `executionStatus: NOT_RUN` is not the final outcome. The expired preparation preflight is not the receipt used by this run.
- Source/diagnosis evidence matches CORE `e8c68805c55beeac796f771e0fd6e3856195aba5` and its identical integration `919b8d9`. Review is of retained TL artifacts plus source/control flow, not a repeated live observation.

## Chronology and cleanup

All times below are **Europe/London (BST)** on 10 October; underlying artifacts retain UTC timestamps.

Fresh settings12:34:53, fixture inventory12:35:50, email-canary event12:36:27 (403 constant denial), activation12:38:30 and post-activation verification12:38:56 precede approval12:39:19.352. The ledger claim is12:40:15.541 and outcome12:41:33.288. All four receipts are fresh even at outcome (oldest399997ms), with766064ms approval time remaining. These timestamps do not establish a measured provider/operator clock-skew bound; email evidence is not an SMTP audit.

The retained dashboard capture at12:45:15.309 shows the token hook **DISABLED**, email denial **ENABLED**, in the exact project. Separately, the fixed-query inventory at12:45:31.255262 shows zero session rows for A, B, priorA, priorB and canary; no canary user exists, and A/B accounts remain. Query hash `04b242367f58c956fa98e1e94a4c757770d67e1025856b74f2da4bfa47dd9c4a` matches its committed SQL. This accepts cleanup evidence **only for those five named fixtures**, not project-wide absence of sessions/resources.

## Failure and limits

Exactly four probe requests are preserved: JWKS200, login-A1 200, cleanup-A1 204 and current-cleanup-A1 403/`session_not_found`. Matching source establishes that the returned JWT passed the existing signature/issuer/subject/standard-claim checks before local anchor validation rejected it. This was not a reported password/provider-login rejection.

The numeric/time guard failed. The UUID branch would force reconciliation-required cleanup; the actual report instead retains `ACKNOWLEDGED_NOT_INVENTORIED`, excluding that branch under the matching source. The report cannot identify whether the claim was absent/non-safe-integer, negative, ahead of the validator clock, or beyond the signed issuance second. Hook enablement/source/ACL verification does not prove invocation or claim propagation for this token; clock skew and ordering remain hypotheses.

Zero anchor samples were emitted. Pre-cleanup current-A1, A2/B1, refresh, the45s window and authoritative anchor comparison were **not reached**. Static case labels are not coverage, and `refreshStable: false` is not evidence of observed instability. The original report's null residual count remains unchanged; separate inventory supplies the scoped cleanup evidence.

**Disposition:** retain BLOCKED and the consumed one-attempt stop rule. No replay, new password request, weakened predicate or guessed fix. The smallest next diagnostic is an allowlisted failure subtype with unchanged rejection/cleanup, only under a new scoped grant and review; further managed execution needs a new specific release. No tests, managed calls, credentials, new agents, dependency installs, runtime or frozen edits occurred in this QA review. Prior accepted results and canonical QA counts are unchanged; CORE-05, QA-02, D-02/D-03 adoption and the physical-phone milestone remain open/gated.
