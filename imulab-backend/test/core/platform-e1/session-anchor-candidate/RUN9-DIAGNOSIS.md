# Run9: bounded read-only diagnosis

10 October 2026. **The one managed attempt remains stopped.** This handoff
changes no code, hook, runtime, acceptance rule or provider configuration and
authorizes no retry. TL owns disabling the hook and independent cleanup checks.

## Evidence and source binding

Evidence directory in TL's checkout:
`/Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/evidence/platform-e1/`.
Exact files read and their SHA-256 values:

| File | SHA-256 |
| --- | --- |
| `run9-report-2026-10-10.json` | `d3f49a20502c409180f5e2444c7c9265753020b514c9c9f90b5e85361232015d` |
| `session-hook-proof-run9-2026-10-10.json` | `221a6d3f7de7a48cde60d3cccf1248a50eee2b1511cf921d6d3c4cc6d916d4ca` |
| `session-hook-verify-run9-2026-10-10.txt` | `e7a8fd8bbacff8af53aff00b1b30ccf69c1e38bf46cd4622c9a3cb0b2c0ec773` |
| `session-hook-enabled-run9-2026-10-10.txt` | `6585dfe65b87511d6d360b55a0edbd9bfe9bbd6dae0230539197e5a107df3259` |

Run ID: `a6e75036-1cbe-47cc-937e-033277a4f09b`. Executed source:
`3aa0ef62cfbafb55ee442413fce7d6e28763577e`, integrating CORE
`46238820d61d709e7efe9cc346c0f989dcb19def`. A read-only local Git/hash comparison
confirmed that the executed probe/operator bytes match the report pins and this
CORE checkout. The executed `install.sql`/`verify.sql` bytes also match the local
reviewed hook package. Probe SHA-256:
`5fb23eda5767a008e463821866d650695811f72edbe8c68b4ba62a954fbac2ec`.
Source references below are relative to `imulab-backend/test/core/platform-e1/`
at these matching versions, not a claim about later unreviewed changes.

## Confirmed observations and source-derived conclusions

1. The report is `BLOCKED / SESSION_ANCHOR_INVALID`, with exactly four managed
   calls: JWKS 200, login-A1 200, cleanup-A1 204, current-cleanup-A1 403 with
   recognized `session_not_found`. No JWKS refresh was needed.
2. On this source path, login parsing and `verifyProbeJwt` completed before
   `recordAnchor("A1", ...)` failed (`probe.mjs:183`, `probe.mjs:253`). Thus the
   access token passed the existing ES256 signature/key, issuer, audience,
   expected subject, role, AAL, anonymous flag and JWT time/lifetime checks.
   The response also passed user-ID and refresh-token shape checks. This is a
   local anchor-validation rejection after a successful login response, not a
   reported provider HTTP login failure or evidence of authoritative session age.
3. `samples` is empty. There was no successful pre-cleanup `current-A1`, A2/B1
   login, refresh, selected logout experiment or inventory window. Static
   `caseCoverage` labels are not proof those steps ran. `refreshStable: false`
   means refresh was not reached, not that instability was observed.
4. Cleanup is `ACKNOWLEDGED_NOT_INVENTORIED`, residual count null. It confirms
   the reported cleanup API outcomes only, not zero database rows/resources or
   hook disablement. The separate actual inventory/disablement evidence remains
   TL's responsibility; this diagnosis does not claim it is complete.
5. The retained post-activation UI evidence shows the selected custom-token
   hook enabled, and exact SQL verification returned
   `CANDIDATE_OBJECTS_MATCH_NOT_MANAGED_PROOF` with the reviewed body digest.
   The proof artifact explicitly has `tokenIssuanceProven: false`. These show
   configuration/object checks, not invocation or output for this particular
   login. `verify.sql:82` inspects catalog/source/ACL state; it does not trace a
   token issuance.

## Exact failed predicates: what can and cannot be narrowed

`recordAnchor` has only two `SESSION_ANCHOR_INVALID` throw sites:

| Site | Predicate | Consistency with this exact report |
| --- | --- | --- |
| `probe.mjs:200` | Subject or session is not UUID-shaped | Excluded by the source/control-flow evidence below |
| `probe.mjs:204` | `!Number.isSafeInteger(originalMilliseconds)` | Possible: absent, null, wrong JSON type, non-integer, non-finite or outside safe-integer range |
| `probe.mjs:204` | `originalMilliseconds < 0` | Possible for a safe integer reaching this predicate |
| `probe.mjs:205` | `originalMilliseconds > now()` | Possible: ahead of the operator wall-clock reading at validation |
| `probe.mjs:205` | `originalMilliseconds > claims.iat * 1000 + 999` | Possible: later than the end of the signed issuance second |

The UUID throw sets `unreconciledMutation = true` immediately before throwing.
On this first-login failure path nothing clears it afterward, and finalization
would force `OPERATOR_RECONCILIATION_REQUIRED` (`probe.mjs:313`, `probe.mjs:316`).
The actual report instead says `ACKNOWLEDGED_NOT_INVENTORIED`. Therefore, under
the matching source and preserved report, the failing site is the numeric/time
guard, not the UUID guard. The generic reason alone would not allow that
exclusion. It still does **not** identify which numeric/time predicate fired;
the comparisons short-circuit and the report retains neither value nor subtype.
No missing claim, particular type, magnitude or timestamp is inferred here.

Refresh subject/session/stability checks were not reached. Signature failures,
receipt failures, current-authority failures and cancellation have different
paths/codes and do not explain this recorded failure.

## Hypotheses, not established causes

- A missing or differently typed claim is one possibility, not a finding. Hook
  invocation/propagation or effective configuration for the actual issuance is
  unobserved. Enabled UI and HTTP 200 do not prove the reviewed return value was
  applied to that token.
- A valid numeric anchor can fail either time comparison. The hook checks
  `created_at <= clock_timestamp()` using the database clock
  (`managed-hook-candidate/install.sql:120`), while the probe checks the local
  operator clock and signed `iat`. The earlier JWT verifier permits `iat` up to
  30 seconds ahead of local time (`probe.mjs:68`); the anchor comparison has no
  such allowance. Reported clock skew is unknown. Neither clock skew nor an
  unsafe policy defect is proved by that difference.
- Ordering of `iat` construction and session `created_at` could matter across a
  second boundary. The reviewed hook does not compare its source timestamp to
  `iat`. The relevant managed implementation/version and actual timing are not
  established in this report (`providerVersion: "unknown"`). Do not assume an
  ordering guarantee or change the comparison to make the run pass.
- If the exact reviewed hook executed successfully and its claims were preserved
  unchanged into this signed JWT, its body would emit a JSON numeric bigint in
  `[0, 9007199254740991]` (`install.sql:125`, `install.sql:130`); missing/wrong-type/
  negative/unsafe values would then contradict that premise. This conditional
  source property does not establish invocation. Database-clock validation would
  still not prove either probe time comparison. A missing session row is likewise
  not demonstrated; the hook source raises rather than supplying a fallback.

## Smallest secure next step; no implementation or retry now

There is insufficient evidence for a root-cause fix. Keep the fail-closed
checks; do not coerce strings, substitute JWT `iat`/AMR/current time, omit the
claim, loosen future/issuance bounds or label a signed value authoritative.
No concrete code defect requiring a local reproduction was established, so no
test suite or synthetic reproduction was run for this read-only diagnosis.

The smallest necessary diagnostic is **which predicate rejected A1**. If an
already-retained, authorized, non-secret run9 diagnostic exists, obtain only an
allowlisted category: missing claim, wrong type/non-safe integer, negative,
after validator clock, or after issuance second. The current report cannot be
retroactively expanded. Do not recover credentials, JWTs, refresh tokens, raw
login responses, process memory or terminal history to fill that gap.

Only after an explicit new grant could a tiny test-tool-only diagnostic change
emit such a fixed failure subtype (optionally presence/type and bounded timing
deltas), preserving the same rejection, cleanup, source pins and secret-output
rules. It would need review and a fresh approval before any future managed
attempt; this is not permission for that change or attempt. If the failure is
temporal, separately established clock-offset/ordering evidence is necessary
before proposing any policy adjustment. If it is absent/type-related, use only
authorized redacted evidence of the effective hook invocation and claim
propagation. No managed operation or log collection is performed by this work.

## Narrow backend-engineer handover question

Given the source-pinned run9 report, reviewed hook body and retained exact
post-activation verification, which supported managed Auth guarantee establishes
that this password-token path invokes the hook with the matching session row
visible, preserves the emitted numeric `imulab_session_started_ms` in the signed
JWT, and defines its ordering relative to `iat` and the verifier clock? What
minimum redacted predicate/invocation/timing evidence would distinguish the
remaining rejection causes without exposing credentials, replacing original
session time, weakening exact-token current authority or repeating the stopped
attempt? The report alone cannot answer which cause occurred.

Scope of this handover is read-only expert assessment, not contact/procurement,
provider changes, a new credential mechanism, a redesign or another run. Preserve
the consumed approval, exact report and independent cleanup evidence. CORE-05
and the physical-phone milestone remain unaccepted. Only this handoff is added.
