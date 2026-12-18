# Run12: managed observations complete, independent source proof incomplete

10 October 2026. Source `9942a2186dfb899976610b59021927c8cb0ce862`.
Run `0272738f-0558-41ff-b235-ec762c2962b2`.
Report SHA256 `5cbe79e2feb12116967068726cc41e19c63e5bc5ded8cf60d2c5506cad0065c6`.
Evidence: `evidence/platform-e1/run12/`. Independent QA cf93b0f, integrated
b6f31a1, reconciles the retained observations and scoped cleanup. Source and
runtime acceptance remain withheld. See ../../release/PLATFORM_E1_RUN12_REVIEW.md.

The original report is `OBSERVED_NOT_ACCEPTED / SESSION_ANCHOR_OBSERVATIONS_ONLY`.
Its16 provider calls completed: three password logins, current-user checks, A1
refresh, current checks on refreshed/original tokens, then three cleanup204 and
exact-token403/session_not_found pairs. The four signed samples retain the same
A1 subject/session/original milliseconds after refresh, with three distinct
session digests across A1/A2/B1. Email denial was separately observed in the
single approved invitation's dashboard toast and screenshot. No real email or
numerical HTTP status is inferred from that screenshot.

The corrected collector recorded A2 original milliseconds1791657417634 versus
validator milliseconds1791657417631, a3ms disagreement. This is direct diagnostic
evidence of this comparison, not a historic/future skew bound, provider defect or
runtime clock authority. Existing JWT and session checks were unchanged.

## Missing proof and confirmed operator failure

The report's45-second window ran19:36:59.139 to19:37:44.143 London. TL did not
execute the independent three-row database query during it. No matching source
inventory exists; hook source/ACL verification and signed claim observations do
not substitute for that proof. Do not mark original source, CORE-05, D02/D03,
QA-02 or physical-phone acceptance passed.

A temporary TL process observer attempted to detect the exact non-secret operator
command and signal the inventory after32 seconds. `pgrep` could not enumerate
processes: `sysmon request failed with error: sysmond service not found` and
`pgrep: Cannot get process list`. The observer incorrectly treated every nonzero
exit as not-yet-started and hid stderr. No start signal was produced. When TL
returned to native Chrome, the selected page was settings/general instead of the
prepared SQL query. The actor/cause of that page change is not established.
This is an evidence-collection failure owned by TL, not failed credentials or a
failed managed token exchange. No unchanged managed retry is permitted.

## Cleanup and next action

Token hook disablement and preserved email denial are captured. The separate
fixed-five-fixture query at18:38:55.755889 UTC shows zero sessions for all fixtures
and no canary account. The immutable ledger binds the original report and exit0
to the one-use approval; exit0 means observation completion, not acceptance.

QA independently reconciled retained source, receipts, report, ledger and
cleanup with zero repeated provider calls or tests. Saved accessibility text
establishes hook status; the screenshots alone obscure the status badge. TL must prove a
reliable non-secret start/window observation and stable query target locally
before proposing another managed window. Observer failures must stop readiness,
not look like absence of a process. Preserve the45-second limit, one-use ledger,
private inputs and all source/runtime gates. No changes to provider privileges,
hook SQL, account passwords, application runtime or frozen semantics are justified
by this operator failure. No outside engagement or extra spending is commissioned.

Prior run7/run8 evidence remains valid. Phone sign-in, persisted profile, restart
and account isolation still require the recorded runtime/device prerequisites.
No additional password entry or managed retry is released now.

## Local monitor diagnosis after cleanup

A single disposable, non-network Node process was started and looked up using
the exact same pgrep command shape under the approved escalated execution
context. It matched only that child, exit0, no stderr, in16ms; the child was
terminated afterward. See evidence/platform-e1/run12-local-monitor-readiness.json.
The original restricted-context enumeration failed; the scoped escalated lookup
works. No real operator, credentials, staging request or timing window was used.
This narrows the remedy to the TL observer's execution context and error handling.

Before another release, the observer must preflight process enumeration, treat
exit1 only as no match, stop on other errors, and validate a stable browser target.
The latter is not yet demonstrated. The successful local lookup does not replace
the missing run12 source comparison or authorise another managed attempt.
