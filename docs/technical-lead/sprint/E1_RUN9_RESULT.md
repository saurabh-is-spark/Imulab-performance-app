# Focused phone-auth attempt: result and engineer handover

10 October 2026. The one managed attempt is complete and **BLOCKED**. No retry
is released. Supabase is retained. No runtime or frozen semantics were changed.

## What actually worked

The fresh synthetic email invitation was denied by the installed email hook
with HTTP 403. Supabase then accepted athlete A's password login with HTTP 200;
the returned JWT passed signature, issuer, expected subject and existing standard
claim checks. This is provider verification, not a working phone app.
Previously accepted run7/run8 login, refresh and local/global logout evidence
remains valid and has not been repeated.

## Exact blocker

Executed source: `3aa0ef62cfbafb55ee442413fce7d6e28763577e`.
Run: `a6e75036-1cbe-47cc-937e-033277a4f09b`.
Report: `evidence/platform-e1/run9-report-2026-10-10.json`.
SHA-256: `d3f49a20502c409180f5e2444c7c9265753020b514c9c9f90b5e85361232015d`.

`recordAnchor` in `imulab-backend/test/core/platform-e1/probe.mjs` rejected the
original-session timestamp with `SESSION_ANCHOR_INVALID`. CORE's source/control
flow review narrows this to the numeric/time guard. It cannot distinguish an
absent/non-integer claim, negative value, timestamp ahead of the validator clock,
or timestamp later than the signed issuance second. The UUID failure path is
excluded by the cleanup state. The original error did not preserve the subtype.

Only four managed calls ran: JWKS 200, login-A1 200, cleanup-A1 204, and
current-cleanup-A1 403 (`session_not_found`). No refresh or independent anchor
comparison was reached. Empty samples and static case labels prove no more.
Hook configuration and exact source/ACL verification passed before the run;
they do not prove invocation or claim propagation for this token.

## Cleanup and acceptance

The custom-token hook is now disabled; email denial remains enabled. A separate
read-only database inventory at 11:45:31 UTC confirms zero session rows across
the five named synthetic fixtures and no canary user. Original report/approval
bytes and the consumed one-use ledger are retained. The original approval's
`NOT_RUN` field is a historical preparation snapshot, superseded by the report
and ledger. Do not reuse its command or alter the ledger.

TL reconciliation: `evidence/platform-e1/run9-reconciliation-2026-10-10.json`.
QA independently reconciled the records with no mismatch (source a81d35e4,
integrated a548cc1). This accepts the evidence and scoped cleanup only. CORE-05
and the phone milestone remain open.
No new paid resource or service was created. Task token/currency cost is unknown.

## Narrow question for the backend engineer

Identify the failed numeric/time predicate and establish the supported managed
hook's claim propagation and timestamp ordering. Use the retained source and
non-secret evidence first. Do not retrieve raw JWTs, credentials, terminal
history or process memory. The smallest diagnostic repair is a fixed, redacted
failure subtype preserving the same checks and cleanup. There is insufficient
evidence yet to justify a security or provider configuration change.

Clock skew, issuance ordering and missing/incorrect claim propagation are
hypotheses, not established causes. Do not substitute issuance/current time,
coerce values, relax rejection rules, or restart platform selection. Any further
managed attempt needs a reviewed, materially improved procedure and a new
specific release; the completed one-attempt approval is consumed.

Detailed CORE diagnosis: source `e8c68805c55beeac796f771e0fd6e3856195aba5`,
integrated as `919b8d9`, in
`imulab-backend/test/core/platform-e1/session-anchor-candidate/RUN9-DIAGNOSIS.md`.
No outside engagement, spending or contact has been commissioned.

TL owns the next scoped technical release; CORE owns diagnosis/instrumentation;
QA owns independent acceptance. No new passwords or product decision are needed
from the user now. Remaining phone prerequisites are CORE-05, CORE-06, TL-owned
CORE-07, CORE-08, FE-02/03 and real device verification. No dependency is waived.
