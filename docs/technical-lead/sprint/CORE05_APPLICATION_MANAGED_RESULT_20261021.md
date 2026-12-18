# Staging application-session attempt, 21 October 2026

Disposition: **FAILED_RECONCILE, not accepted**. Run `9e5c572f-1a4d-4b94-a507-1811613e5608` is consumed and its launcher retired. No automatic managed retry or recovery invocation occurred.

## Observed result and cleanup

The approved source/configuration/dependency pins were unchanged. A cleared temporary dependency folder was restored from eleven local packages and three saved-integrity npm archives, without installation scripts. Initial Git ancestry checks intermittently exceeded their five-second bound; subsequent unchanged primary/recovery source inspections matched the reviewed manifests. The guards were not relaxed.

Three prescribed read-only preflight submissions passed. Public signup and Data API were disabled; email denial remained enabled; the installed token hook was initially disabled. Account A had the original exact identity binding, no provider/application sessions and disabled/expired restricted roles. The exact token hook was temporarily enabled once. The dashboard initially displayed stale disabled state after saving; a fresh reload confirmed enabled state before approval issuance.

The approval window was valid at claim and after private input, because execution reached the reviewed parent `execute` function. The command reported one owner connection attempt, zero owner SQL dispatches, null child proof and PROOF_FAILED. `checkedOwner` acquires the direct connection and checks its TLS/socket binding before returning a query wrapper. Thus the recorded failure is bounded to connection acquisition or socket validation, before runtime provisioning, child/application execution or athlete login. The exact underlying error was discarded by the parent mapper. Wrong password, DNS/network, TLS/socket mismatch or timeout are possibilities, not established causes. This was not an observed application-session pass or an approval-window expiry.

The temporary hook was disabled again. The same three prescribed post-run read-only scripts passed. Final inventory at 2026-10-21T12:03:42.35708Z matches the baseline in every field except timestamp: zero provider sessions, application sessions, restricted connections/locks and guard locks; both restricted roles NOLOGIN and expired; original user/history/binding/fence/audit unchanged. Hook source and permissions and application metadata match accepted hashes. No runtime credential was installed, so fresh denial/password-clear acknowledgement were not performed and are not fabricated. No residual provider session exists to authorise conditional recovery. Cleanup is verified by TL; independent QA review is requested.

Exact safe evidence, source/approval/launcher pins, claimed/outcome ledgers, six SQL receipts and settings observations are in `evidence/core05-application-staging/preflight-20261021/`. The result hash matches the one-use outcome ledger. Passwords and tokens were not written to these artifacts. The separate local routing-table inspection was unavailable under the sandbox (exit71); it establishes nothing about IPv4/IPv6 reachability and sent no provider request.

## User-authorised fresh attempt

The user explicitly superseded the proposed diagnostic correction: they may have entered the wrong password and directed TL to stop diagnosis and allow one fresh attempt immediately. No diagnostic work was dispatched. This authorises one new run of the unchanged, independently reviewed package with fresh preflight, run ID, approval window and original limits and cleanup. It does not reuse the consumed approval or assert that a wrong password caused the first failure. No code changes or additional investigation are required before this user-requested retry. Independent QA still reviews the actual managed outcome before acceptance.

## Explicit retry outcome

Fresh run `db1c5aeb-896e-4c27-81ad-47c59b0be87a`, unchanged accepted execution commit `52aac715a63956ce5583935868731257f54cfc1d`, also returned **FAILED_RECONCILE / PROOF_FAILED**. One owner connection, zero owner SQL, null child proof. Neither runtime provisioning nor athlete login ran. This does not establish wrong credentials or a network/TLS cause. The approval was consumed and its result hash matches its immutable outcome ledger. The launcher is retired. No automatic retry occurred.

The exact hook was restored disabled. All three prescribed post-run read-only checks passed, and inventory at 2026-10-21T12:11:49.989651Z matches the fresh preflight in every field except timestamp. Zero provider/application sessions, connections/locks and guard locks; both restricted roles remain disabled/expired and original history is unchanged. No runtime credential was installed and no fresh-credential denial was performed. Conditional recovery is ineligible. TL cleanup is confirmed; independent QA review is pending.

Exact retry evidence is in `evidence/core05-application-staging/retry-20261021-db1c5aeb/`. Original first-attempt evidence remains intact. No diagnostic correction, investigation, code change, new agent work or further managed execution has been started. The next technical action would be a minimal local correction to preserve a safe connection error category, followed by focused QA, before any further managed attempt. That work remains held in accordance with the user's direction to stop diagnosis for the retry. No further private input is requested. CORE-05 managed composition and the phone journey remain unaccepted.

## Resumed scoped local correction

The user subsequently instructed TL to continue and finish what is needed to pass this stage. The diagnostic hold is superseded only for the local correction and independent review. Existing CORE and QA chats received scoped instructions. Both consumed managed approvals and failure records remain unchanged.

CORE ownership grant: `imulab-backend/test/core/sessions/application-managed/**` only, for fixed-enum parent connection error classification, truthful stage information if needed, focused synthetic tests and its handoff. Reuse accepted diagnostic conventions. Never emit raw errors, stacks, SQL, arbitrary error properties, connection strings, credential values or lengths. Preserve primary and cleanup failures separately. Source/approval/private-input guards, deadlines, budgets, TLS/CA/host/role pins, runtime, dependencies, schema and privileges stay unchanged. A locally reproducible implementation defect may be identified within this focused review; further path edits require TL reconciliation first. No managed requests or new private inputs.

QA independently reviews the real failed-run and cleanup evidence, then the exact scoped CORE candidate. Only distinct changed-behaviour tests are needed. TL integrates accepted changes and prepares the next exact bounded action; specific managed approval is required when that operation is concrete. No blind password retry or broader test round.

## Independent review and recovery compatibility

QA actual-run/cleanup review `40c35af` is integrated as `2414c10`; both failures and consumed approvals remain intact. CORE diagnostic candidate `ac183373` changes three application-managed files and passes three focused synthetic tests. TL source comparison confirms accepted runtime and package/dependency declarations unchanged. QA reviews the candidate independently; local success is not managed acceptance.

TL extended the necessary local-only grant to application-recovery/policy.mjs for its two exact primary baseline references, its fixture reference and HANDOFF. CORE candidate `802c2e5` updates those pins to `ac183373` without relaxing byte-equality or consumed-run guards and reports one targeted binding test passed. Release remains conditional on QA accepting the actual code and final pins. This technical compatibility update is within the user's resumed implementation authorisation and requires no new business decision or managed operation.

A single read-only search of the existing staging PostgreSQL log UI returned no results for its password filter. The view and its limitations are preserved in provider-log-observation-20261021.json. This does not establish correct or incorrect credentials, complete log coverage or the cause of either failure. No new authentication/database test was sent, and no settings were changed by that lookup.

## Confirmed driver-timeout classification gap

QA `2aaceeef` independently reproduced the pinned pg driver's untyped connection-timeout wrapper using only an in-memory transport and the actual parent. This still becomes OTHER in `ac183373`, so that candidate is NEEDS FIX for a diagnostic-ready handoff. This finding does not diagnose either managed attempt. TL granted the smallest follow-up within the same files: preserve recognised top-level codes, then recognise only an Error with no top-level code and the exact pinned driver timeout literal as DRIVER_CONNECTION_TIMEOUT. No raw message/cause output, substring/elapsed heuristics, cause recursion, changed deadline or network-cause claim. Arbitrary/near-match messages remain OTHER. CORE must commit the corrected primary, then align the two recovery baselines and fixture to that exact commit. QA reuses its focused real-driver reproduction and accepted previous evidence. No new private input or managed operation is released.

## Local correction accepted and integrated

QA `4b29c358` ACCEPTS final primary `7d168f55` and recovery `310f6ad0` for local integration. Its independent real-driver reproduction passes 1/1 with DRIVER_CONNECTION_TIMEOUT and unchanged timers, redaction, failure and cleanup assertions. CORE reports 4/4 focused primary checks and 1/1 changed recovery-binding check. Earlier accepted evidence is reused, and original adverse records remain in Git. This closes the diagnostic reporting defect, not the underlying managed connection failure or CORE-05.

TL integrated the four scoped CORE commits and final QA evidence through `d05726e` (CORE integration commits be66234/a104d1d/0d0463c/5087baa). Exact package/QA byte comparisons and whitespace checks pass; runtime and dependency declarations equal historical execution 52aac715, and main remains untouched. No additional behaviour suite was repeated by TL. Next: fresh isolated source manifests and non-executable held records, then specific permission for one corrected managed attempt under the existing bounded operation. No password window or managed operation is open.
