# E1 CORE test-only candidate — independent QA review

9 October 2026. Candidate **14f5c87e15ce87b1e374425cb25f791c37617cfb**, parent **7a38992d20b3060d0cd09ad97bbcf1eec5d5398f**.

**NEEDS FIX BEFORE MANAGED RELEASE. Useful offline preparation, not a completed CORE handoff, managed authorization or CORE-05 acceptance.** Three bounded P2 findings reproduced below; this review establishes no P0/P1 exploit. That is not an exhaustive security clearance. No provider, network, credential-store, SQL, resource or runtime action occurred. Alderley credentials were neither requested nor accessed.

## Exact execution and limits

Reviewed all four new files: `fixture.mjs`, `offline.mjs`, `probe.mjs`, `probe.test.mjs` under candidate `imulab-backend/test/core/platform-e1/`. An immutable temporary archive included those four files, the existing QA protocol and three frozen normative documents. All **8 files** matched candidate Git blobs before and after independent execution; neither CORE's worktree nor QA's existing evidence was changed.

- Original CORE tests, independently executed: **15 pass / 0 fail / 0 skipped**. The full local output and exact command are retained in `PLATFORM_E1_CORE14F_RESULTS.json`.
- QA-authored injected probes: **8 groups: 5 pass / 3 reproduced failures**. Expected exit1 retains the negative findings instead of accepting them. This is not eight managed cases.
- Node version, exact commands, executed QA-source SHA-256s and sanitized observations are in the results JSON. Syntax checks for both new QA modules pass. No new dependencies were installed.
- A QA preload rejects fetch, TCP, HTTP(S), TLS and UDP; independent execution records zero network attempts. Only in-memory synthetic transports ran, with no persistent accounts or resources. Original tests' default-CLI child deliberately supplies its own environment; its audited entry point takes no configuration and exits blocked without transport. The guard is a Node process control, not a system firewall.
- The standalone `offline.mjs` wrapper was source-reviewed; its three lifecycle modes were executed through the original tests and QA controls, not claimed as a separate CLI invocation.

Commands, from the QA worktree, after extracting the eight reviewed files with `git archive`:

```sh
archive=/private/tmp/imulab-qa-e1-14f5c87.ldicG9
NODE_OPTIONS='--import=/Users/christymarshall/.codex/worktrees/78e3/IMULAB_app/tests/security/platform-e1/offline-review-guard.mjs' \
  node --test "$archive/imulab-backend/test/core/platform-e1/probe.test.mjs"
node tests/security/platform-e1/review-14f5c87.mjs "$archive" /private/tmp/imulab-qa-e1-14f5c87-review.json
node --check tests/security/platform-e1/review-14f5c87.mjs
node --check tests/security/platform-e1/offline-review-guard.mjs
```

The original test exit is0; independent regression exit is1 on this candidate. The archive path is disposable; reconstruct it from the exact commit, not a changing branch. QA source hashes bind the tested files even though results were collected before this evidence commit.

## Reproduced findings

### QA-E1-14F-01 — P2: untyped source provenance can leak into serialized evidence

Candidate `probe.mjs:24` regex-coerces `config.sourceCommit`; `probe.mjs:79` copies the original value into the report. A programmatic object whose `toString()` supplies a valid commit hash and whose `toJSON()` returns a private synthetic marker passes preflight. The harness performs16 injected calls and returns `OBSERVED_NOT_ACCEPTED`; serializing its report exposes that marker.

This is a data-only evidence boundary failure for the exported JavaScript API. It is **not** a remotely exploitable JSON-only input, an actual credential leak or a runtime endpoint vulnerability. The independently stored evidence contains only the disclosure boolean, not the injected private representation. Plain-string healthy reports exclude the fixture passwords, access/refresh tokens, key, emails and injected provider/error text.

Small correction: require primitive strings before validating provenance, approval hashes and protected-reference fields; copy only validated data primitives to the report. Reject malformed configuration before binding resolution or any transport. The provenance correction must not merely coerce a potentially private object into another value after accepting it.

### QA-E1-14F-02 — P2: negative refresh probe can leave an untracked mutation

Candidate `probe.mjs:205` sends the post-logout refresh without marking a possible mutation as unreconciled. QA's in-memory provider intentionally issues an unexpected new synthetic session in response. The top-level result correctly becomes `BLOCKED / EXPECTED_REVOCATION_NOT_OBSERVED`, but cleanup reports `ACKNOWLEDGED_NOT_INVENTORIED` while **one** untracked synthetic session remains active.

Unlike earlier login/refresh paths, this negative refresh call cannot propagate uncertainty about an untracked successful or ambiguous mutation into the cleanup classification at `probe.mjs:226`. A negative-test expectation does not make a token endpoint read-only.

Small correction: mark this mutating attempt unresolved before dispatch, clear that state only for a definite non-mutating rejection, and retain `OPERATOR_RECONCILIATION_REQUIRED` for unexpected success, malformed/ambiguous responses or unknown delivery. Do not blindly retry a token mutation or claim cleanup of credentials that were never safely tracked. This finding does not assert that managed Supabase actually issues such a session; the probe must safely handle the adverse outcome it is meant to detect.

### QA-E1-14F-03 — P2: failed bearer authentication is misclassified as cleanup acknowledgement

Candidate `probe.mjs:222` accepts any allowlisted credential error as a successful cleanup response; `current(..., false)` at `probe.mjs:143` likewise treats any such error as sufficient denial. After healthy controls, QA injects401 `bad_jwt` for cleanup POST and subsequent GET without deleting provider sessions. Result: **three** synthetic sessions remain active, yet the harness keeps `OBSERVED_NOT_ACCEPTED` and `ACKNOWLEDGED_NOT_INVENTORIED`.

The report correctly leaves residual count null rather than claiming zero, but it still misstates the cleanup outcome. An invalid/expired bearer can prevent logout and online inspection while a refresh family remains alive. A generic authentication rejection is not an acknowledgement of termination.

Small correction: classify errors by operation. Known absence/termination evidence may support a narrowly labelled acknowledgement; `bad_jwt`, unrelated refresh errors, user-ban/configuration ambiguity or unverifiable cleanup require operator reconciliation and a blocked cleanup result. Preserve raw-provider redaction and the distinction between observed denial, observed termination and independently inventoried zero residuals.

## Passing controls and protocol coverage

Independent healthy controls cover observe/local/global modes, A1/A2 device distinction and B isolation, explicit incomplete cleanup inventory, zero synthetic residual after normal cleanup, and redacted reports. All seven preflight booleans reject false/missing/string-true without secret resolution; four hostile origin spellings reject before calls. Conflicting A/B emails or subjects reject. Resolver errors remain redacted. A503 cleanup failure produces BLOCKED/CLEANUP_UNCERTAIN and operator reconciliation within the32-call bound. Original tests additionally exercise cryptographic/token boundaries, key refresh, redirects/body limits, timeouts, default CLI blocking and frozen-source hashes.

| Existing QA group | Candidate evidence actually available |
|---|---|
| E1-01 credential/subject | Useful ES256 and online-subject double controls, fixed-origin/request-local inputs and fixture isolation. No actual managed subject or application-resource/pool proof. |
| E1-02 original start | Refresh subject/session stability and AMR-equality observations only. `amrIsTrustedOriginalStart:false` is correct; original start remains explicitly BLOCKED. No delayed first-use anchor proof. |
| E1-03 exact time | Token exp/nbf/iat component boundaries only. No application12h/30m/activity/tombstone evidence. |
| E1-04 MFA | AAL values parsed, but no actual challenge/step-up, second-device assurance or live SQL capability/assignment proof. |
| E1-05 provider logout | Useful local/global double schedules and old-versus-refreshed online checks. No managed observation; operation-specific denial and cleanup classification need the corrections above. |
| E1-06 provider/SQL race | `transactionCurrentAuthority:BLOCKED_NO_APP_ADAPTER` correctly remains. No five-second receipt or API observation is treated as transaction-current authority. |
| E1-07 app revoke/fences | No actual SQL admission/publication/replay/restart or app-logout-before-provider-cleanup proof. |
| E1-08 uncertainty | Useful injected dependency/error/body/timeout cases. Probe reason codes are not actual application503/rollback evidence; application fields remain null. |
| E1-09 ban/deletion | No actual operator lifecycle, durable mapping or historical-data preservation proof. |

These are useful preparation boundaries, not reasons to fabricate missing cases. No old bridge probe or broad platform review was repeated.

## Smallest prerequisites for a managed probe release

1. Resolve the three scoped evidence/cleanup findings and independently recheck the exact corrected candidate; do not modify production verifier or frozen contracts to make a test-only harness pass.
2. Supply the separately reviewed **operator wrapper**, not just true preflight flags. Its `authorize` must bind the exact source/harness/protocol and approval record to the existing protected project, mode and approved fixture identities/references; its resolver and fixed-origin transport must be fail closed, TLS-verified, redirect-denying and bounded. This candidate supplies injection points, not that operator implementation. Its fixture `sourceCommit` is the integration base, not independent proof of the executed candidate. Carry attestation/provenance into redacted evidence rather than trusting a caller-declared SHA.
3. Revalidate mail-denial/project/disabled-signup controls and separate fixture lifecycle authority from request credentials. Dedicate A/B to this approved run, inventory pre-existing devices/sessions before global logout, and obtain a bounded operator cleanup/reconciliation route for unknown logins/refreshes or unusable bearer credentials. Global logout can affect sessions not created by this harness; synthetic labels alone do not confine that impact.
4. Map each observation to protocol case/variant and positive-control references; record exact source/runtime/tooling, fixed binding attestation digest, clock source/precision, any unknown provider version, request budget and reviewed cleanup receipts. `ACKNOWLEDGED_NOT_INVENTORIED` must never be promoted to zero remaining accounts/sessions. Account provisioning/deletion and external cleanup inventory are absent here.
5. Release only the explicitly bounded API-observation subset if authorized after those corrections. Keep unsupported anchor, MFA/application-clock and SQL authority/fence observations BLOCKED until the corresponding actual evidence exists. No managed run follows merely because the15 offline tests pass.

Canonical QA remains **13 historical pass, A45 open, C10 interim fixture resolutions, 300 blocked; QA-02 NOT PASSED**. Original session start and transaction-current provider authority remain BLOCKED. No CORE-05, athlete-session, managed execution, deployment or provider implementation acceptance follows from this review. QA changed only new files under its permitted test/release paths; CORE owns candidate corrections.
