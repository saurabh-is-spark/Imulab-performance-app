# TL review package: server-saved athlete profile candidate

30 October 2026. Branch `claude/profile-journey-candidate`, eighteen commits on baseline (sixteen of work, two updates to this document) `6955b93` (integration `660278a`). Updated after the hardening round and a self-review round. Prepared for CORE, ATHLETE, QA and TL review in the private evaluation copy. Nothing is pushed, nothing touches the original repository, and no managed, staging, vendor or paid resource was used.

## What this is, and is not

A candidate for the phone checkpoint: invited athlete signs in, saves a profile to the server, reopens it, logs out, and another athlete is denied. Everything here is local candidate work. It is **not** accepted CORE-05/06/07/08 or FE-02/03. FE-02 stays held until CORE-07 is accepted, and the managed application-session run (CORE-05) and the physical-phone run are still open. Because one builder wrote all layers, the CORE and ATHLETE specialist roles were not separated; independent QA acceptance is still required for every item.

## Commit stack (review in this order)

| # | Commit | Area | Adds |
| --- | --- | --- | --- |
| 1 | `f33ad10` | CORE-08 | `validateProfileSave`: strict body validator on the accepted CORE-03 helper; rejects server-owned and unsupported fields |
| 2 | `871fed9` | CORE-06 | `createOwnProfilePolicies`: deny-by-default `profile.read` and `profile.save` policies |
| 3 | `a14924f` | CORE-08 | `GET` and `PUT /profile`, versioned by repository revision, opt-in via session `profile` option |
| 4 | `d60412a` | CORE-07 | Client transport that sends the current credential or nothing, profile API, session API |
| 5 | `8475783` | FE-02/03 | Client wiring: provider sign-in, server-saved final onboarding save, logout and 401 cleanup |
| 6 | `421b4f1` | evidence | Partial verification note (superseded by 7 and 8) |
| 7 | `feb5b7d` | evidence | Real PostgreSQL profile test and results |
| 8 | `bcf6efe` | CORE-08 | Migration 0004 `athlete_profiles`, collection registration, updated ledger-count pins |
| 9 | `02d176b` | package | First version of this document |
| 10 | `425bc4e` | QA-02 style | Real-database access-control matrix for `/profile` |
| 11 | `dcc34a3` | CORE-08, FE-03 | Safe retry of an ambiguous save via an optional idempotency key |
| 12 | `0c1239f` | CORE-07, FE-02 | Token renewal: one renewal and one retry on a 401 |
| 13 | `297e278` | FE-02 | Clear regenerable device caches when a server session ends |
| 14 | `4ec102c` | evidence | Client-to-server journey test on real PostgreSQL |
| 15 | `266a7ee` | FE-02 | Self-review fix: bind each request to its session (see below) |
| 16 | `120d90e` | FE-03 | Self-review fix: check answers against the server limits before the final save |

Branch names: `claude/core08-profile-save-validation` (1), `claude/core06-profile-policy` (2), `claude/core08-profile-routes` (3), `claude/core07-client-transport` (4), `claude/fe02-fe03-wiring` (5 to 7), `claude/core08-profile-table` (8), `claude/profile-hardening` (9 to 14), `claude/session-isolation-fixes` and `claude/profile-journey-candidate` (15 and 16, same tip). The stack is linear.

## Previously accepted or shared files that were edited (review first)

Backend:
- `src/auth/sessionAuthority.mjs`: `refreshContext` swaps a record id equal to `SUBJECT_RECORD_ID` for the verified principal id, so a lock can name the subject before it is known.
- `src/auth/applicationSession.mjs`: optional `profile: { collection }` option registers the two profile policies and exposes `profile`. A `policies` option is still rejected.
- `src/application.mjs`: routes `/profile` to the new handler with the `standard` admission group.
- `src/handlers/sessionHandlers.mjs`: `bearer` exported (one word) so credential parsing is not duplicated.
- `src/persistence/records.mjs`: `SUBJECT_RECORD_ID`, `profileCollections`, `repositoryCollections`; legacy `collections` unchanged at eight.
- `src/persistence/migrate.mjs`: migration 4 registered (TL owns registration).
- `test/core/persistence/repository.test.mjs` and `test/core/sessions/sessionStore.test.mjs`: expected migration version and name pins updated from three to four. No assertion removed or weakened.

Client:
- `auth/AuthContext.tsx` (sign-in, renewal, refresh-token storage, sign-out), `services/clientOnboarding.ts`, `services/skipClientOnboarding.ts`, `services/backend.ts`, `services/providers/httpBackend.ts`, `.env.example`, and small clearers added to `services/deviceHealth.ts`, `services/nativeCycleSync.ts` and `lib/panelPdf.ts`. `AuthContext` keeps one existing `react-hooks/exhaustive-deps` warning, which now names `signOut` as well.

Frozen TL-02 contracts, shared types, package manifests and the disabled workflow are unchanged.

## Defects found in a self-review, and fixed

A read-through of the finished client code before handing it over found five real problems. Each is fixed and tested.

1. **A stale request could run as another account.** If athlete A's request got a 401 while athlete B signed in on the same device, the client could renew B's token and retry A's request under B. Requests now remember the session they started in (an epoch advanced on sign-in, sign-out, lock and unlock). A request from an older session is never renewed, retried or allowed to sign the new session out. Covered by unit tests and by the journey test, which fails if the binding is removed.
2. **A late token renewal could bring a signed-out session back.** Renewal now discards its result and stores nothing if the session changed while it ran.
3. **Sign-out after the app had locked skipped cache clearing**, because the user was no longer in memory. The last user id is now kept across a lock.
4. **Signing in as a different user did not clear the previous user's caches.** It now does.
5. **The phone had no limits matching the server's**, so a long note or an unusual height failed the final save with a generic message. The phone now checks the same limits first and says which answer is out of range, keeping the draft. A backend test compares the two rule sets over about 700 combinations.

Also noted, not changed: a request that is rejected after the server already applied it (a lost reply) can show "session ended" while the save did apply, which is the same ambiguity the idempotency key covers; and signing out from a locked screen cannot revoke the server session because no token is held then, so that session ends only at its own expiry.

## Independent QA round (31 October)

A reviewer with fresh context, in its own worktree, reviewed the whole stack and reported ACCEPT WITH CONDITIONS on all five groups with no blocking defect and no authorization bypass found. Its report is `docs/release/PROFILE_CANDIDATE_QA_REVIEW_20261031.md` and its probes are in `tests/security/profile-qa/`. TL disposition of every finding:

| ID | Finding | Disposition |
| --- | --- | --- |
| F-01 | Legacy HTTP path ends whatever session is current on any 401 | Fixed: a late 401 from an earlier session cannot end a newer one |
| F-02 | Every profile read stored a full profile copy in an immutable receipt | Fixed for reads (only the version is kept). Saves still keep the profile in the immutable receipt and history, which is needed for replay. A retention and erasure rule for immutable receipts and history is an open TL decision before any real athlete data |
| F-03 | Database row-level security checked only the environment | Fixed: migration 0004 now limits a transaction to its own row (the row id is the principal id) |
| F-04 | NUL and unpaired surrogates passed validation and then failed storage as a retryable outage | Fixed on the server and mirrored on the phone; they are invalid input (400) |
| F-05 | A profile inside the field limits could exceed the 16 KB body ceiling | Fixed: ceiling raised to 64 KiB, enough even if every character is escaped |
| F-06 | A new account could join the previous account's in-flight renewal | Fixed: a renewal is never shared across sessions |
| F-07 | A save finishing after sign-out refilled the profile cache | Fixed: results from before a sign-out, clear or session change are not kept |
| F-08 | A failed write of rotated tokens left a dead stored session | Fixed: the stored session is withdrawn so the next launch asks for sign-in |
| F-09 | Reading a response body had no timeout | Fixed: the timeout covers the body |
| F-10 | A query string on `/profile` returns 401 | Accepted: fail-closed, same as the session routes; the client never sends one |
| F-11 | `/profile` shares the global admission bucket with login | Open for TL: a separate profile bucket needs an edit to the shared HTTP module |
| F-12 | A replayed reply has its JSON keys in a different order | Accepted: values are identical |
| F-13 | `grantRuntime` must be rerun after migrating to version 4 | Added as an explicit step in the staging plan |

Gaps the reviewer recorded that remain: `AuthContext.tsx` has only type-check and lint coverage (its logic is mostly in tested modules, but the wiring needs a device or React test), and managed Supabase behaviour such as refresh-token rotation and whether logout invalidates the provider session is unverified. One audit row is still written per read; it holds no profile data.

### Second QA pass

The same reviewer re-verified every fix and tried to break them with new probes (`second-pass-backend.test.mjs`, `second-pass-client.test.mjs`). Result: F-01 to F-09 closed (F-01, F-03, F-05, F-08 and F-09 closed with notes), four new minor findings that restate those notes, group verdicts A ACCEPT, B ACCEPT WITH CONDITIONS, C ACCEPT WITH CONDITIONS, D ACCEPT, E ACCEPT WITH CONDITIONS. TL dispositions of the notes:

- F-09: the request deadline no longer depends on the platform honouring an abort. A fetch or body read that ignores it still ends at the timer. Tested, and the reviewer's remaining `todo` probe now passes.
- Migration 0004 was edited in place after its first draft. It has been applied only to disposable local databases, never to staging, so no ledger checksum exists to conflict. Once TL registers it, it must not be edited again.
- Row-level security is forced on `athlete_profiles`. A non-superuser table owner or backup role would be bound by it. The managed inventory must check the roles that own or back up the schema, because the local test owner is a superuser.
- Any future coach, partner or admin read of profiles needs its own explicit policy and consent grant.
- The profile body is read before the token is verified (only its format is checked first), so a forged token can make the server read up to 64 KiB. Admission limits bound the count. Accepted.
- A renewal that completes across an app lock discards the rotated refresh token, so that one stored session ends on the next launch and asks for sign-in. Rare, safe, accepted.
- The legacy HTTP path has no renewal, so an expired token on a legacy route ends the session. Those routes are not served by the application server. Accepted.

### Correction: operator-package tests

An earlier version of this document and the status entry said the full suite passes. They had not included the operator-package tests. Registering migration 4 broke the install package's pin on `migrate.mjs`; the install builder is now pointed at frozen copies of its accepted inputs (`application-install/accepted/`). Results for all ten operator-package test files now equal the untouched baseline, which itself has failures caused by this copy lacking the original checkouts (listed in `STATUS.md`).

## Decisions needed from TL

1. Register migration 0004 (`athlete_profiles`) or replace it. The earlier choice of `patients` was rejected because it would consume the single patient row allowed per client that LAB needs.
2. Capability names `profile.read` and `profile.write`, and how an invited athlete receives them.
3. Profile field list and limits (height 50 to 260 cm, weight 20 to 400 kg, list sizes, text lengths, `dietStyleOther` only with `dietStyle` of `other`). `femaleHealth`, `wearablePreferences` and deprecated `age` are excluded and stay on the phone only.
4. Completion semantics: the server has no completion field, so a saved server profile means onboarding is complete and drafts stay local until the final save. A server marker would need a schema change.
5. A stale save and a repeated first save share one 409 message (current choice). An ambiguous save is now safe to retry: the client sends an optional UUID `idempotencyKey` in the body (not a header, so the shared CORS header list is untouched) and the server uses the repository's existing replay. Confirm the key belongs in the body.
6. Logout deletes this device's onboarding copy in server mode, so an unsent draft is lost.
7. Renewal is reactive only: on a 401 the client renews once through the provider refresh token and retries; there is no renewal before expiry. The refresh token is kept in secure storage and in memory, and cleared on lock and sign-out. A rejected refresh token ends the session; an unavailable provider keeps it.
8. Provider settings (`EXPO_PUBLIC_SUPABASE_URL`, public anon key) are documented in `.env.example` but not validated in `backendPolicy.js`.
9. Local-only stores with no server copy (nutrition log, allergy check, chat history) are keyed by user id, so another account cannot read them, but they are not deleted on logout because deleting would destroy data. Only regenerable caches (device health, cycle sync, saved report PDFs) are cleared. Decide whether product wants more.

## Evidence

Environment: Node 24.13.0, PostgreSQL 17.6 from `@embedded-postgres/darwin-arm64@17.6.0-beta.15` with `pg@8.23.0`, restored per `CORE05_LOCAL_EXPERIMENT_RELEASE.md` (scripts disabled, integrity matched the reviewed SHA-512, hydration script read first) into a scratch folder outside the repository. Private Unix sockets only, zero external network attempts recorded by the test guard. The synthetic provider is the only injected component.

Backend, run from `imulab-backend` with `TMPDIR=/private/tmp`, `CORE04_TOOL_ROOT`, `CORE04_POSTGRES_BIN` set and `--test-concurrency=1`:

| Suite | Result |
| --- | --- |
| `sessions/sessionClock` | 10 pass |
| `sessions/sessionStore` | 22 pass |
| `sessions/sessionAuthority` | 32 pass |
| `sessions/sessionLifecycle` | 32 pass |
| `sessions/application-http` | 18 pass |
| `sessions/profile-http` (new, real SQL) | 5 pass |
| `sessions/profile-access-matrix` (new, real SQL) | 9 pass |
| `sessions/client-journey` (new, real client code and real SQL) | 2 pass |
| `request-validation/profile-limits-agree` (new, phone limits against the server) | 2 pass |
| `sessions/profile-routes` (new, in-memory stand-in) | 6 pass |
| `sessions/profile-policy` (new) | 6 pass |
| `request-validation/profile-save` (new) | 9 pass |
| `request-validation/request-validation` | 6 pass |
| `persistence/repository` | 22 pass |
| `persistence/corrections` | 11 pass |
| `persistence/athlete-profiles` (new, real SQL) | 3 pass |
| `auth`, `startup`, `sessions/supabaseProvider` | 7, 9, 41 pass |

`sessionAuthority` is intermittently 30 pass and 2 fail (one test: "bounded SQL timeout discards the connection and rolls back provisional receipts") when run straight after `sessionStore`. This is not caused by this work: on the untouched baseline `6955b93`, in a separate worktree with the same tooling, it failed in 3 of 8 runs. It is a timing-sensitive existing test and should be looked at by CORE or QA. Separately, `sessionLifecycle` showed 5 pass and 26 fail once at the end of a long back-to-back run on a busy machine and passed 32 of 32 in three isolated reruns; that one-off was not compared against the baseline.

The client journey test runs real client modules (sign-in, transport, renewal, profile store) against the real routes and database with a synthetic identity provider, using `node --import ../imulab-client/test/transport/register.mjs --test --test-concurrency=1 test/core/sessions/client-journey.test.mjs`. It covers: wrong password refused; a save whose reply is lost, retried without double-applying; an expired access token renewed once; reopen with a fresh store; a stale version surfaced as a conflict; logout revoking the session and its refresh token; and athlete B seeing nothing of athlete A. Mutation checks confirmed that removing the idempotency key from the client, disabling renewal, or removing the session binding makes it fail, and that loosening a phone limit makes the agreement test fail. Likewise breaking the policy's role check fails the access-control matrix, and breaking its ownership check fails the policy unit test.

Client, from `imulab-client` with the original repository's installed dependencies linked read-only and removed afterwards: `tsc --noEmit -p .` exit 0; eslint on all changed files 0 errors and the one warning above; `node --import ./test/transport/register.mjs --test test/transport/transport.test.mjs` 16 pass.

What the real-database profile test covers: access denied until a capability is granted; save then reopen after a database restart; stale and duplicate saves return 409 with no change; athlete B sees an empty profile and cannot write or choose athlete A's record; revoking `profile.write` or all capabilities denies the next call; logout makes the next call 401.

## Not verified and still open

- CORE-05 managed application-session proof, including applying migration 0004 to the managed database. Held for specific approval; no password window used.
- Any run on a phone or simulator, sign-in against a real provider, and the screens themselves. A local app demo was not built: the client correctly requires an HTTPS provider URL, so a stand-in provider would need TLS or a weakened check, and a simulator run needs a native build. The client journey test is the substitute and is not phone evidence.
- The managed worker does not pass a `profile` option, so no profile route is enabled there.
- Backup and restore of the new table, renewal before expiry, coach or consent-limited access, and deletion of the local-only stores listed in decision 9.
- Other client routes (panels, plans, coach) now send the token but are not served by the current application server.

## Suggested QA asks

Run the backend table above independently on a clean checkout. Add an access-control matrix for `/profile` (anonymous, forged, expired, cross-athlete, revoked, wrong role). Review the shared-file edits listed above before the new files. Confirm migration 0004 against the reviewed schema rules and the managed role grants.
