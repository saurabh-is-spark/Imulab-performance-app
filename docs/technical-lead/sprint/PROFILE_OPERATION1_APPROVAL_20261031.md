# Operation 1 approval record

31 October 2026, 17:24 UTC (clock of the machine running the session). The user approved Operation 1 in chat, replying "Approve Operation 1" to the specific request that listed the exact changes, the permanent effects, the consequences for athlete A and the earlier held run, and the rollback limits (`PROFILE_OPERATION1_PROPOSAL_20261031.md`, repository state `90d27f9`).

## Scope of this approval

- One run of the three pinned scripts below against the existing staging project `rmypuzdijophgopiyixy`, submitted in the postgres dashboard SQL session as one unchanged batch.
- Nothing else. It does not approve Operation 2, the phone window, any Auth, hook, role-login or password change, any retry after a failure beyond what the proposal's recovery section allows, any hosted service, spending, real data, or any other SQL.
- It is single use. After the run (success or failure) it is consumed. If the batch fails and rolls back, a second attempt needs the user's fresh word.

## Pinned artifacts (verified against the files on disk before the run)

| File | SHA-256 |
| --- | --- |
| `install.sql` | `95c1e1bd620a4c13106c9b94d1afbb9ba5030a86f58756a8ff4b1548045a95f4` |
| `verify.sql` | `0d2cb2502b7594bcb3d4b470c3713243147027c2a3bc2434e3d60a3b5662c37a` |
| `rollback-0004.sql` | `42677282b3873dfacb534b0b4062f9a77b66ee616c865e5d81e09cfb86bf3074` |

Directory: `imulab-backend/test/core/sessions/profile-operation1/`. The hashes equal `manifest.json` and the proposal.

## Operator rules that apply

Submit `install.sql` once, as one batch with its BEGIN and COMMIT intact. If any error appears, run `ROLLBACK;` immediately and then `verify.sql`. After a clean run, run `verify.sql` and keep its output. Do not run `rollback-0004.sql` unless the user asks.

## Run record

Run 1, 31 October (user submitted `install.sql` in the staging dashboard SQL editor): the user did not report its result at the time. A later read-only diagnostic (`profile-diagnose-ledger.sql`, output pasted by the user) shows staging in exactly the expected post-install state: migration ledger of four rows including `4:0004_athlete_profiles.sql` with checksum `7d2733db47798b359886ae8f940263d9e4550ee798345df054ea5b1b02047692`, `athlete_profiles` present, 2 users, 2 principals, 2 approval records, 2 fences and 4 capability rows. So run 1 is inferred to have succeeded and committed. This consumed the single-use approval.

Run 2, 31 October (the user pressed Run again): refused by the preflight with `P0001: OP1_LEDGER_MISMATCH` (the ledger had four rows, not the three the preflight requires). It raised before any change, so it altered nothing; this is the second-run protection working on live staging.

TL correction: after the user reported run 2, TL first wrote here and told the user that this was the first attempt and that staging had not been changed. That was wrong; TL had not checked the state. The diagnostic corrected it.

Result of `verify.sql`, 31 October: PASSED. TL ran it once in the staging dashboard SQL editor, in the user's signed-in session in the built-in browser, at the user's request that TL do this directly. The editor's contents were hash-checked against the pinned `0d2cb250...` before Run. The script is read-only (`BEGIN READ ONLY`, no write statements), so this was not a further change to staging. All guards passed, including the legacy metadata digest and the table definition digest, and it returned:

- `ledger`: four rows, versions 1 to 4, with migration 4 checksum `7d2733db47798b359886ae8f940263d9e4550ee798345df054ea5b1b02047692`
- `table_acl`: `{postgres=arwdDxtm/postgres,imulab_session_runtime=arw/postgres}`
- `profile_rows`: 0
- `principals`: `e1-app-client-a-v1`, `e1-app-client-b-v1`
- `capabilities`: `profile.read` and `profile.write` for each of the two
- `sessions`: 0

This confirms run 1 directly, replacing the inference above. Operation 1 is complete and its approval is consumed. `install.sql` and `rollback-0004.sql` were not run by TL. No password or key was typed or read by TL.
