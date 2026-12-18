# Combined managed operation for the profile milestone: design

31 October 2026. TL design for Option B. This document authorises nothing. No credential was used, no managed request was made, and the original Codex repository is untouched.

## What the repository records say about staging today

- Project `rmypuzdijophgopiyixy`, PostgreSQL 17.6. The `imulab_private` schema was installed by the reviewed install operation; the migration ledger holds versions 1, 2 and 3 (`CORE05_APPLICATION_INSTALL_RESULT.md`). Migration 4 (`athlete_profiles`) is not applied.
- Synthetic athlete A (`e1-athlete-a-20261010-v2@imulab.invalid`, application binding `e1-app-client-a-v1`) is bound at the application level.
- Synthetic athlete B (`e1-athlete-b-20261010-v2@imulab.invalid`) exists at the identity provider: `evidence/platform-e1/replacement-v2-fixtures-2026-10-10.json` records it as confirmed, unbanned, with zero sessions on 10 October, created through the user's private password entry. No record shows B bound at the application level (no `users` row, bootstrap or principal). A read-only inventory must confirm both the provider state and the application state before anything else is planned.
- The restricted runtime login and the session-start hook are disabled between runs. The identity operator role is disabled.
- Three earlier one-use approvals are consumed. The held record `262a4eab-...` was prepared for source `310f6ad`.

## Corrections to the earlier staging plan

1. The reviewed operator package refuses to run unless `imulab-backend/src` is byte-identical to commit `ed1ef4b` (`policy.mjs`, `inspectSource`). The profile routes, the session-authority edit and migration 4 all live under that path, so the existing package cannot run them. The combined operation needs a new pinned execution source and a rewritten guard, with its own manifest, dependency and contract hashes.
2. "One password window" is achievable only if the owner-connection session also performs the schema and identity steps. Those are permanent changes to staging and need their own line items in the approval. The package, source pins and approval schema are all hash-checked, so each new step is new reviewed code.
3. Athlete B already exists at the provider, so no account creation is needed. B's application-level binding (users row, approved bootstrap, principal) and capability rows are new owner-connection steps in this operation. B's password is entered only in the reviewed hidden prompt, as A's is, and is never shared with me.

## Proposed single operation, in order

0. **Local readiness, no password.** Fresh pins for the new source commit and package; QA-accepted package hash; name lookup and TLS check from your own Terminal; read-only inventory scripts.
1. **Inventory.** Existing read-only scripts. Abort on any unexpected schema, role, ledger, athlete or provider state.
2. **Schema step (permanent).** Append migration 4 to the ledger with its pinned checksum, run `grantRuntime`, then verify the table, forced row-level security, per-athlete policy, history and no-delete triggers, and that the runtime role has SELECT, INSERT and UPDATE but not DELETE or TRUNCATE. Check which roles own or back up the schema (finding F-03 note).
3. **Identity step.** Ensure application bindings and `users` rows exist for A and B; add `profile.read` and `profile.write` for each. Capability rows are removed again in cleanup so the default returns to deny.
4. **Runtime window.** Temporarily enable only the session-start hook and the restricted runtime login. Schedule: A signs in, activates, reads an empty profile, saves, the application is rebuilt and A reads the saved profile, a retry with the same key returns the original result, a stale version is refused, A logs out and the old session is refused. B signs in, reads an empty profile, saves their own, cannot read or change A's, and logs out. A's stored profile is unchanged by B.
5. **Cleanup.** Hook disabled, runtime credential disabled and cleared, capability rows removed, provider session inventory empty, the read-only postflight scripts repeated, independent QA review of the real result before TL accepts anything.

Caps (request counts, SQL dispatches, connections, deadlines) are set from rehearsal counts and then pinned in the approval record; they will be at least as tight as the reviewed ones per step. The recovery operation is extended to cover both athletes.

## What stays in staging afterwards

The `athlete_profiles` table, ledger row 4, the synthetic athletes' profile rows and their immutable history, receipts and audit rows, and the application-level binding and `users` row for athlete B. None is real data. Rows cannot be deleted by design.

## Work packages, each with independent QA

1. New execution source pin and guard (`inspectSource` for the integration commit), new manifest. Highest risk: it replaces a safety check.
2. Schema step (migration append, grant, ACL verification) in the style of `application-install/`.
3. Identity and capability step, and the extended cleanup.
4. Profile schedule and worker, built on the reviewed schedule with the profile calls added, counted exactly.
5. Extended recovery operation.
6. Local rehearsal of the whole package against disposable PostgreSQL 17.6 and the synthetic provider, then a held, non-executable approval record that lists every change in plain language.

Expected effort is several review cycles, not one. The held run (Option A) remains available at any time and would test staging connectivity and the provider session path without any of this work.

## Independent design review (31 October) and revised plan

A fresh-context reviewer checked this design against the operator code (`docs/release/PROFILE_MANAGED_DESIGN_REVIEW_20261031.md`). Verdict: SOUND WITH CHANGES. It could not run anything or see live staging; all figures are from repository records. TL checked its install-package finding by running the tests: it was right, and the regression was mine (fixed in `a140398`, see STATUS).

Blocking gaps it found:

1. The pin set is wider than the `src` guard. The baseline itself already fails the `ed1ef4b` diff, and binding, dependency, Node, contract and configuration pins plus the recovery pin on `7d168f5` all apply. Commits `310f6ad` and `7d168f5` are not in this copy.
2. The existing install package is an empty-store installer and cannot append migration 4. An append builder is needed that runs the migration append and `grantRuntime` in one transaction as the `postgres` owner, with its own verify and rollback SQL (none exists for 0004).
3. Several pins conflict once the schema changes (the installed-digest and configuration pins; the ledger-length check forces the schema step first).
4. Athlete B's application identity has no mechanism: the binding package is A-only and needs an operator-role login window, and capability rows can be inserted only by the owner.

Important points: B's provider account exists (subject recorded 10 October, already on the hook allowlist) but nothing application-side does; capability changes permanently bump the fence and add audit rows, session rows are immutable, and with the zero-session baseline the run is effectively one-shot (a retry, or the held Option A afterwards, would fail); a third password prompt, packet and secret scan must cover B; recovery and the inventory scripts are A-only; the owner connection failed before authentication in the last three managed attempts, and the dashboard SQL route is the only proven schema path. The hook needs no change, and the staging `postgres` role has BYPASSRLS, so the per-athlete row-level security does not bind it.

**Recommendation (reviewer and TL agree): two operations instead of one.**

- **Operation 1, database only:** apply migration 4 and its grants, create athlete B's application identity and binding, and add the capability rows. It needs no provider login, hook or athlete password. It is the only permanent step and can run through the proven dashboard SQL route.
- **Operation 2, the profile run:** the automated A and B schedule from the schedule above, with cleanup. Secrets and the hook are confined here.

This costs one extra approval and one extra cleanup review, and in return failures are attributable and the permanent change is isolated and reviewed on its own. It replaces the "one window" recommendation above; the user chose the combined option before this review, so the split needs the user's agreement.

Build order: (1) read-only observations by the owner, including B's provider state and whether the owner connection works from the owner's Terminal; (2) a new guard and pin set with negative tests; (3) the append builder with verify and rollback SQL, rehearsed on disposable PostgreSQL, QA, then Operation 1; (4) B's binding and capability steps (largest and riskiest package); (5) schedule, worker and recovery for two athletes with caps from rehearsal counts; (6) full local rehearsal, held non-executable record, QA, your decision, execution, independent cleanup review.

## The phone test is a separate, third window

The automated run proves the API path in under two minutes. The physical-phone test needs the API running on your Mac for as long as you use the phone, with the session-start hook enabled and a runtime database login valid for that whole time (minutes, not the 90 second cap). That is its own bounded operation with its own caps, cleanup and approval, built after Operation 2. Decisions recorded so far: your own iPhone, with the API on your Mac over your network.

iPhone facts found in the repository and on this Mac: Xcode 26.2 is installed; CocoaPods (`pod`) is not, and installing it is an install step to approve; the app uses native modules (HealthKit), so Expo Go cannot run it and a development build is needed; `expo-dev-client` is not in `package.json` although `eas.json` expects it, so adding it is a package change that TL owns; no App Transport Security setting is configured, so iOS may block plain-HTTP traffic to your Mac's network address, which has to be checked at build time; installing on a physical iPhone needs Apple signing, and what that requires for your Apple ID I have not verified.

## Decision recorded

31 October: the user agreed to split the managed work into two operations (Operation 1 database only, Operation 2 the profile run), replacing the single combined window. This is a plan decision only; no operation is authorised. Each operation will have its own held record, independent QA and specific user approval.

## Decisions needed from you

1. Resolved: athlete B exists at the provider (above). The user confirmed on 31 October that this is the athlete they mean and that they hold its password. That is a statement, not verification: the read-only provider inventory before the run must still confirm that B is present, confirmed, unbanned and has no sessions.
2. Accept that the operation makes the permanent staging changes listed above, after you see the held record?
3. Split into two operations as the reviewer and I recommend (database first, then the profile run)? This replaces the single combined window you chose earlier.
4. Before more is built, run the read-only observations from your own Terminal (including whether the owner database connection and name lookup work there). I will give you the exact commands and review the output.
