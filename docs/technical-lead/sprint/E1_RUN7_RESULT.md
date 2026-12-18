# Managed Supabase login, refresh and local logout: 10 October 2026

The bounded provider test completed its selected local-logout assertions against
the actual isolated Supabase project, using only the two synthetic v2 accounts.
Source: `e4627a35b175eaf602601bcf57e60d5730249fa0`. Run:
`88fa9dba-8e1e-448d-bfd1-1a5c6668697d`. The consumed one-use ledger matches the
exact report hash and records exit0. No password or API key is retained here.

## Demonstrated provider behaviour

- A signed in on two sessions and B on one. Signed-token subject checks and
  online identity checks succeeded for all three.
- A refreshed successfully with the same subject/session, a changed refresh
  token and a distinct second device session.
- Selected local logout returned204. Both original and refreshed A1 tokens
  were then denied online with403 and `session_not_found`.
- Before cleanup, A2 and B1 remained online-valid. Logout affected only A1.
- Refreshing the revoked A1 session was refused with400 and
  `refresh_token_not_found`.
- The signed token can remain cryptographically valid after logout; the online
  session check correctly denies it. Signature validation alone is insufficient.

All22 managed HTTPS calls completed, with the last observation at5,060ms. That
duration is not coding-agent effort or cost. The original report is preserved as
`OBSERVED_NOT_ACCEPTED / API_OBSERVATIONS_ONLY`: this is a successful selected
provider schedule, not whole CORE-05 or application acceptance.

## Cleanup and limits

Cleanup acknowledged termination of A1, A2 and B1. A separate read-only managed
SQL inventory at09:26:39.385074 UTC confirms zero session rows for A, B, priorA,
priorB and canary. The four test accounts and their identities intentionally
remain; canary has no account. This is a snapshot of those named fixtures, not a
project-wide inventory or a direct refresh-token-table inventory. Do not rewrite
the original report's cleanup field; the later inventory is separate evidence.

Independent QA source `b8b3db9` verifies these preserved artifacts, source pins,
chronology and observations without rerunning tests or making managed calls.
See `docs/release/PLATFORM_E1_RUN7_EVIDENCE_REVIEW_2026-10-10.md`.
Global logout was unexecuted at this run; its later successful schedule is
recorded separately in E1_RUN8_RESULT.md. CORE-05 G1 transaction-current provider/application authority and G2
trusted original session-start provenance remain unresolved technical gates.
Local test success, stable AMR in this sample and online Auth checks do not close
them. CORE-06/07/08, FE-02/03 and the physical-phone demonstration retain their
recorded prerequisites. No user product decision is needed to record this result.

## Evidence

- `evidence/platform-e1/run7-report-2026-10-10.json`
- `evidence/platform-e1/run7-approval-2026-10-10.json`
- `evidence/platform-e1/run7-ledger-2026-10-10.json`
- `evidence/platform-e1/run7-reconciliation-2026-10-10.json`
- `evidence/platform-e1/inventory-after-run7-2026-10-10.json`

Report SHA-256:
`a33004e87f986ebae0198cb927c734e25b9d64c059a9deb4d4d456a040ad84d2`.
The command is consumed and must not be rerun. Source hold is released after
reconciliation. No new resource, service purchase, runtime change or production
action occurred. Task-attributable coding cost remains unknown.
