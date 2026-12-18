# Managed Supabase global logout: 10 October 2026

**The bounded sign-out-all-devices test succeeded against the actual isolated
Supabase project.** Only the two approved synthetic accounts were used.
Source: `4aa2d53624401efec42225fc0f36c7036c534929`.
Run: `2b25b958-0231-4554-b730-18f3c8f1c980`.

## Observed result

- A signed in twice, B once; all online identity checks succeeded.
- A refreshed successfully with stable subject/session and a changed refresh token.
- Global logout returned 204. A1's original and refreshed tokens and A2's token
  were then denied online with 403 and `session_not_found`.
- B remained valid before cleanup, demonstrating subject isolation in this schedule.
- A1 refresh was denied with 400 and `refresh_token_not_found`.
- Cleanup terminated B; subsequent checks denied all three sessions.

All 22 managed calls completed. The final observation was at 5,282 ms; this is
probe duration, not coding-agent effort or monetary cost. The consumed ledger
matches the exact report hash and records exit 0. `otherDevicePreserved: false`
is the expected global-logout result, not a failed assertion.

A separate read-only SQL inventory at 09:48:15.926271 UTC confirms zero session
rows for A, B, prior A, prior B and canary. The four synthetic accounts and their
identities remain; canary has no account. This is a named-fixture snapshot,
not a project-wide inventory or direct refresh-token-table inventory.

## Acceptance boundary and next work

The original report remains unchanged as `OBSERVED_NOT_ACCEPTED /
API_OBSERVATIONS_ONLY`. The later inventory supplements its cleanup status.
Together with run7, login, refresh, local logout and global logout now have
successful managed provider observations. Run7 has independent QA verification;
**run8 independent QA verification is complete** at source
`a776790089e0810e1d5a5b4c11553259e01d8cef`, integrated as `a4fdf9c`. See
`docs/release/PLATFORM_E1_RUN8_EVIDENCE_REVIEW_2026-10-10.md`. No blocking
inconsistency was found. The earlier reconciliation remains unchanged as history.
No new managed run or password entry is needed for this artifact review.

CORE-05 still needs G1 transaction-current provider/application authority and G2
trusted original-session-start provenance. Stable AMR in these samples does not
prove G2. Neither run establishes application runtime or physical-phone acceptance.
CORE-06/07/08 and FE-02/03 retain their recorded prerequisite order. The next
visible milestone remains phone sign-in, persisted profile and app restart,
with logout and account isolation, as specified in ATHLETE_JOURNEY_MILESTONE.md.

CORE started the bounded local candidate implementation but its turn failed on
an account usage limit. TL preserved its three authored files on the specialist
branch in `071070b84a383fe895b49bb5bb6624eb4d36717a`. This is an incomplete,
untested draft, not integrated into the application. No candidate tests exist yet.
The earlier tooling note at `28f453c` predates this draft; its missing-tooling
finding still applies, while its statement that no implementation exists is
superseded. CORE owns completion; TL owns restoring/releasing disposable tooling;
QA owns independent review. No user product decision is required at this step.
That reconciliation made no specialist retry, dependency installation or credit
purchase. In the later continuation, TL restored the missing isolated tools with
exact recorded pins and verified disposable startup/isolation/cleanup at d1e3735;
CORE resumed the same bounded implementation. No candidate acceptance follows.

Subsequent local work is complete: corrected candidate `0efac8b`, independent QA
`0c98948`, and integration `36b3366` pass the bounded review. The combined local
suite passes75/75 with cleanup. This does not change the managed run8 bytes or
accept CORE-05. The proposed next gate is CORE05_BOUNDARY_BINDING_PROPOSAL.md.

## Evidence and custody

- `evidence/platform-e1/run8-report-2026-10-10.json`
- `evidence/platform-e1/run8-approval-2026-10-10.json` (historical pre-run approval)
- `evidence/platform-e1/run8-ledger-2026-10-10.json` (consumed, exit 0)
- `evidence/platform-e1/run8-reconciliation-2026-10-10.json`
- `evidence/platform-e1/inventory-after-run8-2026-10-10.json`
- `evidence/platform-e1/inventory-after-run8-2026-10-10.txt`

Report SHA-256:
`4dcd8159b460c0d6d9c3237e121db355faa03a658db8088d8675048615fc153b`.
Do not change the historical approval's NOT_RUN entry or rerun its command; the
consumed ledger records its subsequent execution. Source hold is released after
reconciliation. Main, production and frozen contracts are unchanged. No new
service or resource was purchased; task-attributable coding cost is unknown.
