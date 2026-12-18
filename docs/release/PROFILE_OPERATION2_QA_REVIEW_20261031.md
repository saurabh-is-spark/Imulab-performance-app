# Independent QA review: Operation 2 profile run package

31 October 2026. Reviewer did not write the package. Branch `claude/integration` at `7edf65d`, package `imulab-backend/test/core/sessions/profile-operation2/` (`packageSha256` `3a9c33b4...`). Nothing contacted staging, Supabase or any network service. `operator.mjs` ran only with `--manifest`. No credential was used. `issue-approval.mjs` was not run, and `recovery.mjs` `main` was not run: its `recover()` function ran against a stubbed `https.request`.

## Verdict: REJECT this digest

The status logic, secret handling and isolation checks held up under attack. The package still cannot be expected to pass on a real network. At the 60 ms per statement that `HANDOFF.md` itself assumes, a worker-shaped run fails during athlete B (F1). That failure can leave a state that no later run can start from (F2), which contradicts the handoff's claim about retries. Fixing either changes the package digest, so a new candidate and a focused re-review are needed. The fixes are small, and F1's was tried here and works.

Required before the next review: F1 to F4 fixed. F5 to F7 fixed or accepted in writing by TL. The rest are recorded and can follow.

## Findings

Severity is my judgement of the effect on this one-use run. E means confirmed by execution, R means by reading.

### F1. BLOCKER (E). The run fails at ordinary latency: the observer pool reconnects, and the parent kills the child at the 9th backend

- **Where:** `worker.mjs:81` (pool options), `application-install/binding-policy.mjs:119` (`idleTimeoutMillis: 5000`), `execute.mjs:84` with `application-install/application-binding.mjs:71` (`records.length >= 8`), `policy.mjs:14` (`childConnections: 10`), `HANDOFF.md:37,40`.
- **Mechanism:** the observer pool sits idle during application requests. Once a gap exceeds 5 seconds, pg-pool drops the connection and the next sample opens a new backend. The child allows 10 backends, but the parent's `recordBackend` allows 8. The 9th identity line sets `invalid` and SIGKILLs the child.
- **Why the package tests miss it:** the rehearsal's `wrap` (`package.test.mjs:242`) has no latency, no 5 second idle timeout, no `observeBackend` and no parent `recordBackend`.
- **Scenario:** A completes, B signs in and activates, the child is killed. In all three measured failures B's activation had already been sent, so B's provider session and an active application row both remain (see F2). Result: `FAILED_RECONCILE` with `CHILD_FAILED`.

Measured with `budget.test.mjs`, which copies the worker's pool wrapper, its caps, the real `recordBackend` and the managed budgets. Only TLS and the provider are substituted. The harness lets the run continue after the 9th backend, where the real parent would kill it.

| ms per statement / per provider call | Observer idle | Result | Physical connections | SQL | Elapsed |
| --- | --- | --- | --- | --- | --- |
| 0 / 0 | 5 s | pass | 4 | 994 | under 1 s |
| 10 / 80 | 5 s | pass | 4 | 994 | 18 s |
| 20 / 100 | 5 s | pass | 6 | 994 | 29 s |
| 40 / 150 | 5 s | **fail**, 9th backend during B, after `BODY_SELECTOR_REFUSED` | 10 attempted | 922 | 49 s |
| 60 / 250 | 5 s | **fail**, 9th backend at B's first projection | 10 attempted | 689 | 55 s |
| 120 / 300 | 5 s | **fail**, same point | 10 attempted | 689 | 99 s |
| 60 / 250 | none | pass | 4 | 994 | 78 s |
| 120 / 300 | none | pass, JWKS 5 of 6, slowest request 13.6 s of 15 s | 4 | 994 | 142 s |

**Fix:**
- Disable the idle timeout for this run, at least on the observer: `{ ...poolOptions(...), idleTimeoutMillis: 0, Client }` in `worker.mjs`. Tried in the harness, table rows 7 and 8.
- Use one connection limit on both sides. `recordBackend` is in a pinned directory, so give the package its own copy that uses `caps.childConnections`.
- Rebuild the rehearsal on the worker's wrapper so these limits are enforced in the test.

### F2. HIGH (E). A session left active blocks every retry, and no package can clear it

- **Where:** `database.mjs:68` (`observed.active !== 0`), `policy.mjs:45` (the baseline cannot state an active count), `execute.mjs:60`, `HANDOFF.md:21`.
- **Scenario:** any end to a run after activation without an application logout: F1, F3, a child crash, or a logout whose outcome is unknown. `revoked_at` stays NULL permanently. A retry naming exactly what the inventory shows is refused with `TARGET_MISMATCH` (QA-F2). Recovery only ends provider sessions, so the row stays. The handoff's "a failed run does not block every later run" is true only when the failed run logged out.
- **Tried (QA-F2b):** with the old row present the schedule itself passes (`failure: null`). The owner can also revoke the row by SQL (`rowCount` 1, active becomes 0). Neither route is packaged. `finalVerified` is false in the first case because it requires `active === 0`.

**Fix, one of:**
- Add `active` to the baseline and compare `row.active === before.active` in `finalStateMatches`.
- Ship a reviewed, separately approved owner revocation script. This changes more on staging and leaves a tombstone that looks like a logout, so I prefer the first option.

### F3. HIGH (E for the kill, R for the process group). Ctrl-C or a closed terminal kills the child with no logout

- **Where:** `execute.mjs:65` (`spawn` without `detached`, so the terminal's SIGINT reaches the child too), `execute.mjs:91` (`bounded` disposes with SIGKILL), `execute.mjs:116`, and `worker.mjs`, which has no signal handler.
- **Scenario:** the operator presses Ctrl-C during A. The provider session and the active row both remain. Recovery is needed for the provider, and F2 then applies to the retry. QA-X3 shows SIGKILL at the moment of abort, with the child's handler never running.
- **What does work:** the deadline route is sound, because the child stops its work 15 seconds earlier on its own timer and logs out (QA-F6, `FAILURE_LOGOUT_OBSERVED`). The package has this safeguard but does not use it for the most likely human action. The parent's own cleanup does survive both routes: `total` and the cleanup signal are independent of `work`, and a second Ctrl-C changes nothing (QA-X6).

**Fix:**
- Spawn the child `detached: true`, so the terminal's signal reaches only the parent.
- On cancellation, tell the child to abort `work` over a control pipe. The child's cleanup runs, and the parent uses SIGKILL only after `providerCleanupMs`.

### F4. HIGH (E). Cleanup can refuse before disabling the login, and it is a single attempt

- **Where:** `database.mjs:86` (`acquireGuard` before `ALTER ROLE`), `execute.mjs:170`.
- **Scenario:** the network drops during or just after provisioning, which is the likely way for this run to fail given `EH-001`. The old backend still holds the session guard until the server notices. `cleanupRuntime` gets `locked=false`, throws, and never reaches `ALTER ROLE ... NOLOGIN`. QA-F1 ends with the role still enabled and the password set. A cleanup connection that fails to open has the same result, because there is no retry inside the 30 second window.
- **Evidence the lag is known:** `package.test.mjs:88` says the guard is freed "some time later" and releases it by hand so the tests do not see this.
- **Effect:** `VALID UNTIL` limits the password to 15 minutes, but the role stays `LOGIN`, and every later run is refused by the `disabled` and legacy digest checks. No procedure exists for this (F6).

**Fix:**
- Disable the login without depending on the guard. The statement is idempotent, and the guard adds nothing for this step.
- Retry opening the connection until the cleanup window ends.
- Keep the guard for the verification phase, and report a guard refusal there separately.

### F5. MEDIUM (R, closure by E). The new source guard is self-attesting

- **Where:** `issue-approval.mjs:14-16`, `policy.mjs:102-107`, `pins.json`.
- **Problem:** the old guard compared against a commit hard-coded outside the code under test. The new reference values live inside the package, and the approval records whatever `inspectSource()` finds on disk when it is issued. Edit `src`, regenerate `pins.json`, commit, issue: every check passes. Nothing links the run to the commit QA accepted except a person comparing hashes.
- **Attestations:** the same tool hard-codes `hookEnabled`, `baselineObserved`, `safeguardsVerified` and `cleanupReady` to `true`, so these fields record nothing.
- **Within its scope the guard is sound:** `requirePins` refuses any difference, missing key or extra key. `packageDigest` refuses subfolders and links. A dirty tree is refused, as observed: with these probes in the tree the manifest refuses. The worker repeats the whole check.
- **Coverage of what runs (`pins.test.mjs`):** of the 53 files in the runtime import closure, 51 are in a digest. `application-managed/local-resources.mjs` and `application-managed/policy.mjs` are covered only by the commit pin plus the clean tree.
- **Ignored paths (R):** `git status` does not report ignored paths, and `test/core/sessions/node_modules/` and `test/node_modules/` are ignored. A stray `jose` in either would shadow the import in `recovery.mjs`. A local-machine risk only.

**Fix:**
- Make `issue-approval.mjs` require `--expected-commit` and `--expected-package-sha256` copied from the QA-accepted record, and refuse on a mismatch.
- Take the four attestations as explicit arguments, or remove them.
- Add `application-managed` to `pinnedPaths`.

### F6. MEDIUM (R). No failure procedure, and recovery cannot be issued in practice

- **Where:** `HANDOFF.md` describes only the success state. `recovery.mjs:54` requires evidence observed within 5 minutes. No tool issues a recovery approval or evidence file; `issue-approval.mjs` is for the primary run only. An operator would be hand-building two JSON files with hashes, under a 5 minute limit, after a failure, needing a clean tree and an unedited package.
- **Fix:** add a failure runbook covering the table below, with the exact reviewed SQL, and add an issuing tool for recovery. Decide in advance whether the 5 minute limit is realistic.

### F7. MEDIUM (E). Negative tests that do not prove what they claim

- `package.test.mjs:187` secret scan: refused because of the extra key `leak`, not the scan. It still refuses with no secrets passed (QA-X4). Replace it with the duplicate-key receipt in that probe, which only the scan stops.
- `package.test.mjs:447` `requireConsumedPrimary(primary, tmpdir())`: refused because the folder's mode is wrong, before any ledger file is read. No test ever runs it on a real ledger. It does work (QA-R1).
- `package.test.mjs:383` title says "a failing B still signs out once". No B failure occurs in the test. The behaviour is correct (QA-F4).
- `package.test.mjs:432` title says "follows the exact call sequence". `guard` and `recover` are never called. The behaviour is correct for both athletes (QA-R3).
- The real child exchange test in `application-managed/package.test.mjs:104` has no counterpart here. `HANDOFF.md:56` discloses that the exchange is not run, but this is a lost test, not a limit of the environment. QA-X1 to X3 show it can run offline.
- The rehearsal wrapper differs from the worker, which caused F1. It also pre-terminates backends through a superuser before cleanup, and its `postgres` role lacks the `pg_monitor` and `pg_signal_backend` memberships staging has. Without them cleanup fails with a live backend (QA-F3). With them it passes (QA-F3b), so this is a rehearsal gap and not a staging defect.

**Fix:** adopt these probes, or equivalents, into the package tests.

### F8. MEDIUM (E). Latency ceiling is not a precondition, and the handoff's counts are wrong

- **Request budget:** `POST /auth/session` costs 91 statements and 7 provider calls against the 15 second request budget. At 120 ms it takes 13.6 s. At 150 ms it returns 503 during A. With F1 fixed the ceiling is about 130 ms per statement. The handoff suggests an iPhone hotspot, whose latency is unmeasured and could approach this.
- **`HANDOFF.md:37`:** real child SQL is 994, not 906.
- **`HANDOFF.md:40`:** "per connection" is wrong. `observeBackend` runs on every checkout, 44 of them, adding 88 statements.
- **Margin:** the SQL margin is 106 of 1100, so one retried request fits but two may not.
- **`HANDOFF.md:38`:** the effective connection cap is 8, not 10.

**Fix:** measure round-trip time as part of preparation, set a refusal threshold such as 100 ms, and correct the table.

### F9. LOW (E). Failure codes lose their meaning

`policy.mjs:18` reads only `packageCode`, but `bounded`, `acquireGuard`, `checkHost` and the ledger raise `bindingCode` or `operatorCode`.

- A deadline or Ctrl-C reports `PROOF_FAILED` (QA-X3).
- The `primary ??= "DEADLINE"` at `execute.mjs:179` never takes effect, because `primary` is already set.
- A dirty tree, a cancelled prompt and a consumed approval all print `PROOF_FAILED`. The dirty-tree case was observed in the `--manifest` output.

The result cannot be attributed from the report. **Fix:** map the other two fields.

### F10. LOW (E). The approval window no longer covers the run

`policy.mjs:115` keeps the 120 second margin from when the run took 90 + 30 seconds. It now takes up to 210 seconds, so an approval with 121 seconds left is accepted (QA-R6). **Fix:** use `caps.workMs + caps.cleanupMs`.

### F11. LOW (E). Recovery comment states a rule nothing enforces

`recovery.mjs:29` says the primary run's source must equal this one. `validate` accepts a different commit (QA-R2). The old package's git diff check was removed. Enforcing it strictly would block recovery after committing the failure record, so compare `packageSha256` by recording it in the primary reference, or correct the comment.

### F12. LOW (R). Inventory lost reconciliation facts

`inventory.sql` adds B and the profile facts, but compared with `application-managed/inventory.sql:58-69` it drops session revocation reasons, `identity_cleanup` state, identity audit counts and repository audit counts. Those are what you need after a logout with an unknown outcome. It is also the remainder of design review item I6. **Fix:** restore them; none contains profile content.

### F13. LOW (E). Selector steps are shape checks, and the retry baseline is weak

- The three selector requests are refused with no SQL and no provider call (QA-I3): the query string by `profileHandlers.mjs` before authentication, the body fields by validation. They are not vacuous, because a route that honoured them would return 200 and fail the step. But the step names should not be read as authorization proof.
- The strong isolation evidence is `ROW_POLICY_HIDES_OTHER` and `OTHER_UNCHANGED`, both shown to fail when broken (QA-I1, QA-I2), plus B's empty first read.
- That first read is only checked at baseline 0 (`schedule.mjs:60`). On a retry, B's read of another athlete's content would pass. **Fix:** check that `initial.profile.notes` names the athlete's own label when `baseVersion > 0`.

### F14. LOW (E). Verification failure after login leaves a provider session

If the token fails verification, most plausibly because the hook was not enabled, `claims` is unset and no sign-out is attempted, for A or for B after A passed (QA-F5). Recovery covers it. It is a deliberate carry-over from `application-managed`, but the hook is a manual step whose attestation is hard-coded (F5), so it is the likeliest operator error. The token came directly from the provider over verified TLS, so signing it out would be reasonable. At minimum, add it to the runbook.

## What is left on staging after a failure

| Failure | Temporary login | Provider session | Application session | Retry possible |
| --- | --- | --- | --- | --- |
| Refused before provisioning | never enabled | none | none | yes, with a fresh approval |
| Provision commit unknown, connection alive | disabled by cleanup | none | none | yes |
| Provision commit unknown, connection lost | **stays enabled** (F4) | none | none | no, until the owner disables it |
| Login fails or no response | disabled | possibly one, recovery needed | none | yes, after recovery |
| Verify fails | disabled | one, recovery needed (F14) | none | yes, after recovery |
| A fails, logout observed | disabled | none | revoked | yes, inventory names it (QA-F4) |
| A fails, logout outcome unknown | disabled | unknown | possibly active (F2) | possibly no |
| B fails, logout observed | disabled | none | A and B revoked | yes (QA-F4, third run passed) |
| Work deadline | disabled | child's own cleanup logs out (QA-F6) | revoked | yes |
| Ctrl-C, SIGHUP, child crash, 9th backend | disabled | **remains** | **active** if activated (F1, F2, F3) | no, until the owner resolves it |
| Parent killed | **enabled up to 15 minutes**, role stays LOGIN | remains | remains | no, until the owner disables it |
| Cleanup connection fails | **stays enabled** (F4) | per the above | per the above | no, until the owner disables it |

## Areas checked with no finding

- **False success (E, R).** `receipt` requires every step in order, exact keys, 18 HTTP calls and 2 logins. `FAILED_RECONCILE` holds whenever `primary` or `cleanup` is set or denial or the final check fails. The owner's final view independently needs the content, revision, session count, active 0, provider sessions 0 and a higher fence. `finalVerified` can be true on a failed run (QA-F4, a lost response to a save that committed), and `primary` correctly keeps the status failed. I could not construct a success without the proof.
- **Secrets (E, R).** The packet has exact keys and refuses an owner password. The child gets a clean environment with stderr ignored. No secret is in argv. No `console` call is reachable in the worker's import closure. Tokens never enter evidence. Profile content is excluded from the receipt and stripped from `final`. Receipt shape checks are the real control: the raw-byte scan misses a secret containing a character JSON escapes (QA-X4), but no free-text field exists to carry one. The parent's final report has no scan, unlike the binding operator, but is built only from checked values.
- **Retries when the run logged out (E).** A baseline naming the inventory passed end to end after a failed A and a failed B (QA-F4).
- **Recovery (E).** `requireConsumedPrimary` accepts the ledger `policy.claim` and `policy.outcome` really write, for both failure kinds, and refuses a mismatched hash, a mismatched commit and a passing run. The real `recover` follows the five-call sequence for both athletes, and each athlete can claim one recovery from the same primary (QA-R1, R3). It stops before logout on a subject mismatch (QA-R4). The hash must be taken without the printed newline; the outcome file holds the correct value.
- **Provider client (E).** The real login and provider clients pass the worker's request guard unchanged, through a stub (QA-R5).
- **Caps other than connections.** Telemetry (one line per backend, under 8192 bytes), receipt, HTTP response and `exchangeChild` budgets all fit. HTTP, login, logout and user counts match the measured run, and the failure logout has its spare HTTP slot.
- **Athlete A facts (R).** `retained()` agrees with `application-managed/database.mjs` and its inventory for approver, request id, operator role, bootstrap id and user data, with capabilities updated for Operation 1. The ledger JSON order was rehearsed. `peekProfile` works for the runtime role under the grant Operation 1 proved, locally.
- **Staging owner role (R).** `postgres` holds BYPASSRLS, `pg_monitor` and `pg_signal_backend` in the recorded catalogue, and `verify.sql` requires BYPASSRLS. The 12 October binding result records two termination checks under this role with no backends remaining.

## Design review items for Operation 2

| Item | Status |
| --- | --- |
| B1 guard | Replaced and sound within its scope; see F5 |
| B2, B3 | Done by Operation 1 and the package's own `stagingTarget`; verified by pin test |
| B4 athlete B identity | Done by Operation 1; `retained(b)` checks it, role `postgres` |
| I1 one-shot baseline | **Partly addressed**: F2 |
| I2 prompts, packet, scan, schedule, caps | Addressed, except caps: F1 |
| I3 partial failure of the schema step | Operation 1 scope, closed |
| I4 recovery | Addressed for both athletes; F6, F11 remain |
| I5 owner path unproven | **Still open**; `HANDOFF.md:49` records it, and F4 is what happens if it fails mid-run |
| I6 inventories | Partly: F12. Table ACL and RLS are covered by the provisioning digest |
| M1 `oldRuns` omits consumed managed runs | Unchanged; low, since the ledger directory differs |
| M2, M4 | Unchanged and accepted by design |
| M3 cap sufficiency | Now answered: F1, F8 |
| M5 pinned files unchanged | Met: new code is in a new directory |

## What I ran

Disposable PostgreSQL 17.6 only.

| Check | Result |
| --- | --- |
| `package.test.mjs` | 14 of 14 pass, before and after adding the probes |
| Clean-start `--manifest`, committed tree | Pass, `commit 7edf65d`, `packageSha256 3a9c33b4...` |
| Same, with these uncommitted probes present | Refused, status 2, reason printed as `PROOF_FAILED` (F9) |
| `budget.test.mjs` | Pass at 0/0, 10/80, 20/100; fail at 40/150, 60/250, 120/300, 150/300; pass with the fix at 60/250, 120/300 |
| `failure-paths.test.mjs` | 8 of 8; tests assert the behaviour found, so a pass confirms a finding |
| `isolation.test.mjs` | 3 of 3 |
| `recovery.test.mjs` | 7 of 7 |
| `exchange.test.mjs` | 6 of 6 |
| `pins.test.mjs` | 1 of 1 |

Probes are in `tests/security/profile-operation2-qa/` and are uncommitted. They and this document make the tree dirty, so the operator will refuse until they are committed or removed, and the commit pin must be taken afterwards.

## What I could not verify

- Anything on live staging, including current fence, session and provider state.
- Real latency. The harness adds one delay per statement and no TLS or SCRAM cost per connection, so real figures are somewhat worse.
- `worker()` and `execute()` as whole functions. Their host and TLS are fixed, so only their parts ran: a copy of the pool wrapper, `exchangeChild`, the database functions, `runSchedule`. Whether a real worker process exits promptly after its receipt is unproven.
- The real provider's replies to these calls, including `session_not_found` after a local logout and any rate limit on 59 `GET /auth/v1/user` calls within a run.
- `verify.sql` on staging through this connection route. The rehearsal substitutes `SELECT 1`. Whether the owner path works at all is design review item I5.
- Whether the legacy and table digest queries finish within the 3 second limit through this client. They passed in the dashboard SQL editor on 31 October, where that limit does not apply.
- The hidden prompt on the owner's own terminal. The fixture test passes.
- Whether B's password is correct, and whether B's provider account is still confirmed with no sessions.

# Re-review: candidate `3d83633`, 31 October 2026

Package `packageSha256` `0b200b18...`. Same limits: no staging, no network, no credentials, `operator.mjs` only with `--manifest`. `issue-approval.mjs`, `issue-recovery.mjs` and `recovery.mjs` `main` were not run. Nothing committed.

## Verdict: REJECT this digest

Nearly every fix holds. One fix introduced a new blocker: the worker's control pipe stops the child from exiting, so a run that fully succeeds on staging is reported as failed at 180 seconds and its proof is discarded (N1). The fix is one line and was tried here. It changes the digest, so a new candidate is needed. Apply N1, decide N2, and I expect ACCEPT WITH CONDITIONS on a narrow check. The conditions are listed below.

New in this pass: the real `execute()` now runs end to end on disposable PostgreSQL, with module hooks replacing only the host, TLS, staging digests and the spawned program. The real `worker()` still cannot run offline, so a stand-in with the same pipes runs the real schedule and pool wrapper.

## New findings

### N1. BLOCKER (E). `process.exit` never returns while the control pipe is open

- **Where:** `worker.mjs:109` (`createReadStream(null, { fd: 5 })`), `worker.mjs:159` (`control.destroy()`), `worker.mjs:168` (`process.exit(0)`).
- **Mechanism:** the child's end of the pipe is a blocking descriptor, so `fs.read` parks a thread pool thread until data or end of file. `destroy()` cannot interrupt it, and the process does not exit. The hang is observed on the pinned Node 24.13; that `process.exit` is waiting on that thread is my reading of the cause, and the socket variant not hanging supports it. The parent only ends the pipe on cancellation, so every run that is not cancelled hangs after writing its receipt: success and ordinary failure alike.
- **Scenario, by execution (QA-E6):** real `execute()`, a child using this exact control code, every step passes on the database. After 180 seconds: `status: FAILED_RECONCILE`, `primary: DEADLINE`, `proof: null`, `finalVerified: true`, both athletes saved and logged out. The approval is consumed and the permanent rows are written, but the run reports failure and the proof is lost.
- **Minimal repeat (QA-X7):** a child with the worker's lines, parent holding the pipe, is SIGKILLed at the deadline with its receipt discarded.
- **Fix, tried:** `new Socket({ fd: 5, readable: true, writable: false })`, as `readPrivateInput` already does. The child exits in 146 ms and the receipt is accepted (QA-X7). Cancellation through it works (QA-E5), and the full run reports `OBSERVED_PENDING_OPERATOR` (QA-E1).
- **Why the package tests miss it:** `child-fixture.mjs` mode `safe` exits before opening the pipe, and `graceful` exits after end of file. Add a mode that opens the pipe and exits while the parent still holds it.

### N2. MEDIUM (E). Cancelling during a request usually prevents the logout

- **Where:** `schedule.mjs:48,59` (requests use the work signal), `schedule.mjs:116`, `worker.mjs:139-140` (one-connection pool), `src/handlers/profileHandlers.mjs` (`aborted` does not fire once the body is read).
- **Scenario (QA-F7, 100 ms per statement):** work stops 1.5 seconds into A's save. The client aborts but the server keeps running the transaction on the only pooled connection, and the save commits. The cleanup logout waits on that pool and gets 503 after 5 seconds. Result: `RECONCILIATION_REQUIRED`, active session 1, provider session remains. Work stopping during activation is cleaned up correctly. Stopping during the logout leaves the outcome unknown, by design.
- **Exposure:** any request with more than 5 seconds left, which starts around 60 ms per statement (saves 5 s, activation 7.6 s). The work deadline route has the same contention.
- **Effect:** F2's baseline and the runbook now recover from this, so it is not a blocker. But the handoff's "the child stops work and logs out" holds only sometimes.
- **Fix:** on work stop, do not abort a request in flight. Let it finish within its own 15 second bound, then log out, and raise the parent's grace to cover both, about 25 seconds. Or correct the handoff and accept recovery. TL decides.

### N3. LOW (R, partly E). Stated totals are not enforced on the owner side

`policy.mjs:14` and `HANDOFF.md:41` describe `sql: 1500` and `connections: 24` as totals, but they only limit the child. QA-E3 reached 16 owner connections and 169 owner statements in the cleanup window, plus up to 10 child backends. No safety effect, since each owner connection has its 40 statement limit and the window is bounded. Separately, `execute.mjs:192` overwrites a pool-close failure from the work phase, leaving it only in diagnostics. Correct the wording.

### N4. LOW (E). Runbook line on active sessions is wrong

`HANDOFF.md:67` says an active session "ends by its own expiry". `revoked_at` stays NULL permanently and the inventory keeps counting it (QA-F2 final `active: 1`), so it must be named in every later baseline. Reword.

### N5. LOW (R). Timing edges of the new guards

- `policy.mjs:122` makes the child's own `validate` require the full 210 seconds too, after provisioning. An approval at the margin passes in the parent, then the child refuses with the login enabled. It fails safe and cleanup runs, but the approval is spent. Give the child a smaller margin.
- `issue-approval.mjs:18` requires `HEAD` to equal the accepted commit, so any later commit, including this review's, blocks issuing. The final accepted record must name the exact commit that will run.

## Fix verification

| Fix | Result | Evidence |
| --- | --- | --- |
| F1 pools, shared limit | **Confirmed** | `budget.test.mjs` against the real `createRuntimePool`: 40/150, 60/250, 100/300, 120/300 all pass with 4 connections and 994 SQL. Slowest request 13.5 s at 120 ms. JWKS 5 of 6 at 100 ms and above. QA-X2: 10 backends pass, the 11th is refused |
| F2 active in baseline | **Confirmed** | QA-F2: wrong count refused, named count passes, `finalVerified` true |
| F3 detached child, pipe | **Works for cancellation, but see N1, N2** | QA-E4 at three points in provisioning: `CANCELLED`, login off. QA-E5: Ctrl-C during A logs out, B never starts. QA-X3: grace then kill. QA-X8: parent SIGKILLed, orphan cleans up and exits |
| F4 disable first, retry | **Confirmed** | QA-F1. QA-E2: guard held 9 s, login off in 201 ms, retries, success only after full verification. QA-E3: guard never freed, ends at 30.2 s, `FAILED_RECONCILE`, login off |
| F5 expected values, pins | **Confirmed by reading**, tools not run | `application-managed` is in the pins; `pins.test.mjs` finds nothing outside a digest |
| F6 runbook, issuer | **Confirmed by reading**, tool not run | See N4 |
| F7 tests | **Confirmed**, with one gap | Duplicate-key scan, real ledger, B failure and real exchange added; 18 of 18 pass. Gap in N1 |
| F8 round trip | **Confirmed** | Refusal by the package test; it runs before provisioning (`execute.mjs:180`, read). The schedule passes at 100 ms with 11.7 s of 15 s |
| F9 codes | **Confirmed** | QA-X5; dirty tree now prints `SOURCE_MISMATCH` |
| F10 margin | **Confirmed** | QA-R6; see N5 |
| F11 comment | **Confirmed** | QA-R2 |
| F12 inventory | **Confirmed** | Runs in the rehearsal; new fields hold no profile content (read) |
| F13 retry read | **Confirmed** | QA-F4 retry passes; package test refuses another athlete's content |
| F14 sign-out | **Confirmed** | QA-F5: once for A; for B after A, logout count 2 of 2 |

## Attacks on the fixes with no finding

- **Cleanup retry.** `cleanup = null` is only reached in one iteration that completed `cleanupRuntime` and the denial, so a retry cannot report success wrongly (QA-E2, E3). `denial`, `final` and `retainedVerified` can carry over from an earlier iteration, but the failing later iteration keeps `cleanup` set, which fails the status. A pool-close failure after success causes one more full pass rather than a false result. `generated.password` is cleared only after the loop, so the denial check always uses the real password. Every wait is bounded by the cleanup signal.
- **Cancellation during provisioning.** Before the login statement nothing is touched and no cleanup runs. After it, cleanup runs even if the commit never happened. A cancel at the commit reports `provisioningCommitUnknown: true`, which is conservative. A cancel just before the child starts still spawns it with the pipe already ended; `providerLogin` gets an aborted signal, so by reading the password is not sent.
- **`process.exit` losing output.** Receipt and telemetry use `writeSync`, so none is lost.
- **Parent dead.** Writes to fd 1 or 4 fail with EPIPE and are caught. A new backend after that fails its emit, so a cleanup that needs a new pool cannot log out. Rare, since `app` and the observer are normally open, and the runbook covers it.
- **F14 token paths.** The sign-out uses `scope=local`, through the guarded host and within the logout cap of 2. If the JWT subject differs from the login reply, it ends only that one session, which this login created. A login reply with the wrong user id is refused before any token is kept. A malformed token throws and is reported as needing reconciliation.
- **Larger caps.** `childSql` 1400 against 994 used; time and the 100 ms refusal are the real limits.

## Conditions for acceptance of the next digest

1. N1 fixed, with a fixture mode that covers it, and QA-E1 and QA-E6 rerun against the new worker.
2. N2 fixed or the handoff corrected, by TL decision. N3, N4 and N5 wording corrected.
3. `operator.mjs --manifest` on the exact commit recorded, and `issue-approval.mjs` given those values.
4. Round-trip refusal treated as a normal outcome: test the owner's route (design review item I5) before spending an approval.

## What I ran

| Check | Result |
| --- | --- |
| `package.test.mjs` | 18 of 18 |
| `--manifest` on clean `3d83633` | Pass, `packageSha256 0b200b18...` |
| `--manifest` with my edited probes | Refused, `SOURCE_MISMATCH` |
| `execute-e2e.test.mjs` | 8 of 8 including the 180 second QA-E6 |
| `exchange.test.mjs` 8, `recovery.test.mjs` 7, `failure-paths.test.mjs` 10, `isolation.test.mjs` 3, `pins.test.mjs` 1 | All pass |
| `budget.test.mjs` at 40, 60, 100, 120 ms | All pass |

Probes asserting old behaviour were updated. New: `execute-e2e.test.mjs` and `e2e/`. **All of this and this section are uncommitted, so the tree is dirty and the operator refuses until they are committed or removed.**

## What I could not verify

- Everything in the first review's list that needs staging or the live provider: real latency, provider replies and rate limits, `verify.sql` and the digest queries through this client, the owner route.
- The real `worker()` in a process. N1 is shown with its exact control lines, not the whole file. The fix must be rerun through the real file's code path as far as offline allows.
- A real Ctrl-C from a terminal. `SIGINT` was emitted in-process, and that a detached child does not receive the terminal's signal is by reading.
- Whether the report still prints after the terminal is closed. The ledger outcome is recorded first (by reading).
- `issue-approval.mjs` and `issue-recovery.mjs` as programs, and `providerLogin` with an aborted signal against a real socket.

## Narrow re-check: candidate `0e2ac69`, 31 October 2026

`packageSha256` `f4110a4a...`, `pinsSha256` `adfa1391...`. Same limits. `issue-approval.mjs` and `issue-recovery.mjs` were run only on a temporary clone with a temporary `HOME`, which contacted nothing and was then deleted; the real home holds no Operation 2 folder. Commits were made only inside that clone.

### Verdict: ACCEPT WITH CONDITIONS

N1 is gone. For the first time the real `worker.mjs`, including its own main lines, ran in its own process under the real `execute()` and reached `OBSERVED_PENDING_OPERATOR` in under a second. One gap in the issuing change (R1) has to be closed by the mandatory comparison in condition 1 or by a one-line tool change. This verdict accepts the package for a held record and the user's decision. It authorises no run.

### N1: confirmed fixed (E)

- **QA-E1, E6:** real worker in a clean environment with `checkHost` real, parent holding the pipe: exits at once, receipt kept, 18 HTTP, 67 provider calls, 994 SQL, 4 connections, `finalVerified: true`. Substituted: database host and TLS, source inspection, staging digests, and the provider behind `https.request`.
- **QA-X7:** `watchControlPipe` exits in about 200 ms with or without a forced exit. The old file stream still hangs in the same test, so the test can tell them apart.
- **Other paths with the real worker:** Ctrl-C during A logs out and B never starts (QA-E5). A failure during B keeps its receipt (QA-E7). Parent SIGKILL: the orphan sees the pipe end and exits (QA-X8).
- **Cleanup and cancellation:** QA-E2, E3 and E4 behave as in the last pass, now with the real worker.

### N2 to N4: wording confirmed

The handoff states the logout as best effort, the runbook covers the result, the totals are described correctly, and the active-session row is described correctly. N2's behaviour is unchanged by TL decision: QA-F7 still shows the 503 at 100 ms per statement.

### N5: checks

| Question | Result |
| --- | --- |
| Does a commit that only adds records stay within the pins? | **Yes (E).** A new file under `docs/release/` left package, pins and `filesSha256` unchanged, and issuing succeeded with the new commit in the approval. No file in the runtime import closure is a record except `direct-approval-20261012.json`, which is hash-pinned in `policy.mjs` |
| Wrong package or pins digest, or an attestation not `yes` | Refused (E) |
| Does `marginMs` 0 weaken anything? | **No (E, R).** Only the worker passes it, and `operator.mjs` and both issuers use the default. It removes only the expiry margin: an expired approval, wrong caps and wrong source are still refused (QA-R6). The run is not bound by approval expiry once started, as before |
| `issue-recovery.mjs` | Works for both athletes against a ledger written by the real `policy.claim`. Refuses a clean account, a wrong result hash and a missing attestation (E). Files are mode 0600 |

### R1. MEDIUM (E). `issue-approval.mjs` does not compare what the commit pin used to cover

- **Where:** `issue-approval.mjs:17`.
- **Scenario, in the temporary clone:** a commit appended to `platform-e1/managed-hook-candidate/verify.sql` and `application-install/binding-policy.mjs`. Package and pins digests were unchanged, so issuing **succeeded**, recording `filesSha256` `1e84087e...` instead of the accepted `5c086208...`. The run would then accept that value, because parent and child compare only with the approval. Those directories hold the source inspection itself, `checkHost`, the ledger, `bounded`, `poolOptions` and the hook check.
- **New or older:** the tracked-file gap is new with this change, since the old `--expected-commit` covered it. The dependency gap is older: a changed `jose`, which `git status` does not report, also issued successfully with `dependenciesSha256` `731a07af...`. `pg` in `/private/tmp/imulab-boundary-tools-20261010` and the Node binary are compared the same way, and `HANDOFF.md` says that tool folder is restored by hand before a run.
- **Fix:** also compare `filesSha256`, `dependenciesSha256`, `nodeSha256` and `configurationSha256`, or one hash of `source` without `commit`. Records still would not block issuing. This changes the digest, and needs only a check of that one line.

### R2. LOW (E). One timing edge remains in the child

`validate` still applies the 15 minute evidence age with no margin difference. Evidence 899.9 seconds old passes in the parent and is refused by the child one second later, after provisioning (QA-R6). It fails safe but spends the approval. Take the inventory shortly before issuing.

### Conditions

1. **Before issuing, compare the whole `--manifest` output with these accepted values and record the comparison,** unless R1's tool fix ships. Only `commit` may differ, and only by commits that add records. Check with `git diff --stat 0e2ac69 HEAD`.

| Field | Accepted value |
| --- | --- |
| `filesSha256` | `5c0862083e03688bb56c9dfb39b0500303ae48aa6649534b5d20f35a76ebd7ca` |
| `dependenciesSha256` | `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` |
| `nodeSha256` | `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` (`v24.13.0`) |
| `packageSha256` | `f4110a4a395bc967907698fdb8b496b34901cce3ae199f3eb8688cb0df6aee19` |
| `pinsSha256` | `adfa1391c4de92c697cb5ae432c41fbe4699d1bf8d115aa26634363b3d61dc24` |
| `configurationSha256` | `202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873` |

2. **Commit or remove these probes and this section first.** They are uncommitted, and the operator refuses a dirty tree. That commit is a records commit under condition 1.
3. **Prove the route before spending an approval:** IPv6 reachability and the owner connection (design review I5, EH-001). A round trip above 100 ms is a normal refusal, not a fault.
4. **A fresh read-only inventory** confirms the baseline and B's provider account, and the owner confirms the hook in the dashboard. The user's specific approval is required, and independent QA reviews the real result. TL accepts that logout after cancellation is best effort.

### What I ran

| Check | Result |
| --- | --- |
| `package.test.mjs` | 18 of 18, including the `finished` fixture mode |
| `execute-e2e.test.mjs`, real worker | 9 of 9 |
| `exchange.test.mjs` 8, `recovery.test.mjs` 7, `failure-paths.test.mjs` 10, `isolation.test.mjs` 3, `pins.test.mjs` 1 | All pass |
| `budget.test.mjs` at 100/300 | Pass, 4 connections, 122 s |
| `--manifest` on clean `0e2ac69` | Pass, the values above |
| `issuers.sh` on the temporary clone | As in the N5 table and R1 |

Uncommitted: this section and the probe changes. New: `issuers.sh`, `e2e/real-worker.mjs`. `e2e/fake-worker.mjs` was removed. Nothing under `imulab-backend` was edited.

### What I could not verify

- Everything that needs staging or the live provider: real latency, TLS and `verifySocket` on the real connection, provider replies and rate limits, `verify.sql` and the digest queries through this client, the owner route. The real worker ran with those substituted, so this is still not a staging proof.
- The real `inspectSource()` inside the worker during a run, since the probes dirty the tree here. It was run through `--manifest` and in the clone.
- A real terminal Ctrl-C and the hidden prompts on the owner's terminal. The operator's approval path with a real bundle was not run, by the limit on `operator.mjs`.

The accepted `dependenciesSha256` and `nodeSha256` equal the values in `direct-approval-20261012.json`, so the tool folder and Node binary match the 12 October run.
