# Managed Supabase login result, 10 October 2026

Run6 executed against the isolated managed Supabase staging project using only
synthetic identities. The original redacted report and one-use ledger agree.
No password or key is retained in this evidence.

## Demonstrated

- A signed in twice and B once. All three password requests and online identity
  checks returned HTTP200, with expected subject and signed-token validation.
- A refreshed successfully. Its subject/session stayed stable, its refresh token
  changed, and A's two device sessions were distinct.
- Selected local logout returned HTTP204. The original token's subsequent online
  request returned HTTP403.
- Cleanup issued local logout for the other sessions. Separate read-only managed
  inventory at 08:54:49 UTC confirms zero sessions for new A/B, prior A/B and
  no canary account. No extra cleanup mutation was necessary.

## Exact remaining issue

Current follow-through: the supported-format parsing defect is corrected in
`c25fa2dc6da6791471b88a0e5b86016458287345`, with46 passing affected local checks.
See E1_ERROR_CODE_CORRECTION.md. Independent QA source `bbcb5c3`, integrated as
`7917da5`, accepts the correction and verifies these scoped observations.
The run6 observations and unexecuted assertions below remain unchanged; the fix
does not retrospectively turn the original report into a passing managed run.

At the time of run6:

The probe requires a recognised `session_not_found` code for a negative online
check. It recorded generic `provider_error` for the403 and stopped with
`DEPENDENCY_UNAVAILABLE`. The provider's latest cleanup-related Auth log explicitly
says `Session not found`, status403, path `/user`.

CORE owns the test-only parsing correction/investigation. The existing expression
`data?.code ?? data?.error_code` can mask an error-code string when `code` is numeric.
That is a source-level hypothesis for this run, not a captured HTTP body: the
redacted report intentionally did not retain raw response bodies. A narrow
synthetic regression and supported response-format evidence must establish the
fix. Do not accept arbitrary403s, weaken failure handling or change frozen semantics.
Changing the probe also requires updating its reviewed source/hash pins coherently.

The test stopped before the refreshed-token post-logout, other-device/identity
preservation and revoked-refresh assertions. Cleanup is now independently
inventoried; those unexecuted assertions are still open. Preserve the original
BLOCKED result. This is not full logout-suite or CORE-05 acceptance.

Transaction-current application authority and trustworthy original session-start
proof remain separate CORE-05 gates. Registered QA review and app/phone integration
are still required. The test is completed and consumed; no automatic retry.

## Evidence

- `evidence/platform-e1/run6-report-2026-10-10.json`
- `evidence/platform-e1/run6-reconciliation-2026-10-10.json`
- `evidence/platform-e1/inventory-after-run6-2026-10-10.json`
- `evidence/platform-e1/run6-session-denial-auth-log-2026-10-10.json`

Source: `d30e1ce1b8dc3edab114591f001265305c74d51e`. Run:
`d023f34b-b8e3-4cbb-b979-a0955eae2624`.18 managed HTTPS requests; final observed
elapsed time4,018ms. This duration is not agent effort or billable cost.
User reports £200 spent across attempts; attributable coding billing is unknown.
No new paid infrastructure/service, agent, repeated managed run or runtime change
was added while reconciling this result.
