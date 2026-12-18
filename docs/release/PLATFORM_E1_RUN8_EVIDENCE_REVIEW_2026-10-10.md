# Independent QA — E1 run8 global-logout evidence

10 October 2026. **Bounded artifact review complete: no blocking inconsistency found.** The selected global-logout provider assertions are evidenced, not CORE-05/runtime acceptance. Reviewed `E1_RUN8_RESULT.md` and the six artifacts below from immutable integration `50fa5179a89a5653e81807420e9736ea2142f0e0`; reused parser review `bbcb5c3` and run7 review `b8b3db9`. Only local byte/hash/record comparisons ran: no tests, managed calls, credentials, research, agents, installs or runtime edits.

## Bindings and custody

Run `2b25b958-0231-4554-b730-18f3c8f1c980` binds source `4aa2d53624401efec42225fc0f36c7036c534929`, project `rmypuzdijophgopiyixy` and `logout-global` consistently. All 11 recorded file hashes match source blobs; probe/protocol/frozen pins match the previously reviewed versions. Approval/report source objects and receipt pins agree. Serializing the preserved approval reproduces approval-record hash `509712459d6003f7969054633db005639baf4f5bb8c44c8bbafa9a293379b2d6`; identical run/approval claims and outcome bind that hash, the run/source and exact report. Ledger state is `CONSUMED_NO_AUTOMATIC_RETRY`, exit0. Historical approval `NOT_RUN` remains a pre-execution snapshot, not retry permission. Protected receipt bytes and the recorded Node executable were not reverified.

Files under `docs/technical-lead/sprint/evidence/platform-e1/`, independently calculated SHA-256:

| Artifact | SHA-256 |
| --- | --- |
| `run8-report-2026-10-10.json` | `4dcd8159b460c0d6d9c3237e121db355faa03a658db8088d8675048615fc153b` |
| `run8-approval-2026-10-10.json` (wrapper) | `f754b60695fd1937c0e8e51b2f4c59543d6c412b974ca3f581d969f503bdb6f0` |
| `run8-ledger-2026-10-10.json` | `10b131b6953d06c1a8cb88b352ddd26f0c2bb7aec4ad28f3189a0c7d11db132e` |
| `run8-reconciliation-2026-10-10.json` | `1e2923ec70cb0a65f46006ccb2e8ac7b352db0edb775eb28f3325869f6e5284c` |
| `inventory-after-run8-2026-10-10.json` | `fa4a09e846aadf79f4839ea2b8c08accfad4e6b8ccf433b80a7c4ae049c0159b` |
| `inventory-after-run8-2026-10-10.txt` | `bdd3b9ea2197af5ead11f5956aa48f5165a18a8dd01b5914d4fdf03e3fa3dac3` |

UTC chronology is consistent: approval09:42:40.229, claim09:43:25.365, outcome09:43:58.250, inventory09:48:15.926271, reconciliation09:48:44.633607. Claim/outcome precede recorded receipt deadline09:55:35.422 and approval expiry09:57:40.229. Reconciliation's hashes, identities, status, counts and logout summary agree with the primary artifacts; this note closes its historical QA-pending item without modifying those artifacts.

## Observations and limits

- All 22 ordered calls match the counters. Successful A1/A2/B1 login/online controls and A1 refresh precede global logout204 at call11. Calls12–14 deny original/refreshed A1 and A2 online with403/`session_not_found`. **B remains online-valid200 at call15, before any cleanup begins at call17.** Thus `otherDevicePreserved: false` is expected, while other-identity preservation is a direct pre-cleanup control. A1 refresh is rejected400/`refresh_token_not_found` at call16; no separate A2 refresh attempt is claimed.
- Cleanup acknowledges A1/A2 already absent and terminates B204; subsequent online checks deny all three. The report's signature-validity observation is not online authority. Stable AMR does not prove original session start; provider revision remains unknown.
- Inventory JSON matches all five preserved SQL Editor rows, including subjects/operator/timestamp/counts. The fixed-alias SQL is byte-identical to the run7-reviewed query; A/B email-plus-subject digests match approval bindings. At **10:48:15 Europe/London (09:48:15 UTC)** all named fixtures have zero session rows; A/B/priorA/priorB each retain one account and identity, while canary has none. This is not zero accounts/resources, project-wide state, refresh-token-table inventory or a continuing guarantee. Preserve report cleanup `ACKNOWLEDGED_NOT_INVENTORIED` and null residual count; the later inventory supplements it.

The report correctly remains **`OBSERVED_NOT_ACCEPTED / API_OBSERVATIONS_ONLY`**, application fields null and `core05Accepted: false`. Run7/run8 now have independent artifact verification for their selected local/global provider schedules. **G1/G2, CORE-05, QA-02, downstream integration and physical-phone gates remain open; canonical QA counts are unchanged.** No application fence, expiry, MFA, replay/publication or hook-candidate acceptance follows. No further execution is requested by this review.
