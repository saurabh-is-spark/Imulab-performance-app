# Independent QA review: server-saved profile candidate

31 October 2026. Reviewer: independent QA (did not write the code). Candidate: branch `claude/profile-journey-candidate`, tip `80deac9`, baseline `6955b93` (49 files, about 3000 added lines). Review branch: `claude/qa-profile-review`. Nothing was pushed, no migration, install, recovery or operator script was run, no network or staging service was used. Local disposable PostgreSQL 17.6 only, read-only use of the original repository's packages through temporary symlinks (removed).

## Verdicts

| Group | Verdict | Reason in one line |
| --- | --- | --- |
| A. Validator, policy, routes (f33ad10, 871fed9, a14924f) | ACCEPT WITH CONDITIONS | No authorization bypass found. Fix F-01 to F-04 before the phone run. |
| B. Migration 0004 and persistence (bcf6efe) | ACCEPT WITH CONDITIONS | Schema, history and privileges are sound. RLS is environment-only (F-03) and the grant step must be rerun after migrating. |
| C. Client transport, renewal, session binding, idempotent retry (d60412a, 8475783, dcc34a3, 0c1239f, 266a7ee) | ACCEPT WITH CONDITIONS | Epoch binding and retry hold under my probes. `httpBackend` bypasses them (F-01) and `AuthContext` is untested. |
| D. Cache clearing and limits (297e278, 120d90e) | ACCEPT WITH CONDITIONS | Works as described. Minor cache and limit gaps (F-05, F-07). |
| E. Test quality | ACCEPT WITH CONDITIONS | Backend tests are real and strong. Client React wiring, 401 on the legacy HTTP path and several claims are not proven (see E below). |

No finding blocks the next step of local work. Finding F-01 should be fixed before any other client route is served by the application server. F-02 should be fixed or decided by TL before real athlete data is stored.

## Test results (run by me)

Backend, one suite at a time, `--test-concurrency=1`, Node 24.13.0, PostgreSQL 17.6:

| Suite | Result |
| --- | --- |
| sessionClock 10, sessionStore 22, sessionLifecycle 32, application-http 18 | all pass |
| profile-http 5, profile-access-matrix 9, profile-routes 6, profile-policy 6 | all pass |
| supabaseProvider 41, profile-save 9, request-validation 6 | all pass |
| repository 22, corrections 11, athlete-profiles 3, auth 7, startup 9 | all pass |
| client-journey 2, profile-limits-agree 2 (with client resolver hook) | all pass |
| sessionAuthority 32 | fail 2, fail 2, then pass 32 on the third run |

sessionAuthority failed twice (30 pass, 2 fail: the "bounded SQL timeout discards the connection and rolls back provisional receipts" test and its parent) and passed on run 3. This is the known intermittent failure; I did not re-measure it on the baseline, so I cannot independently confirm it is unrelated to the candidate. The only source difference in that area is the 3 line `$subject` substitution in `sessionAuthority.mjs`, which does not touch timeouts. sessionLifecycle passed first time; the one-off 26 of 31 failure was not seen.

Client: `tsc --noEmit` exit 0; eslint on `auth lib services` 0 errors, 14 warnings (not examined individually); transport test 16 of 16 pass.

My probes in `tests/security/profile-qa/` (run from `imulab-backend`, see "How to rerun"): 5 files. 18 probe tests pass, 8 are marked `todo` because they document confirmed defects (they run, fail as expected and do not fail the run). Edits to previously accepted tests (`repository.test.mjs`, `sessionStore.test.mjs`) are only expected migration counts and names, three to four; nothing weakened.

## Findings

Severity: blocking (stops acceptance), important (fix before the milestone), minor.

| ID | Sev | Where | Scenario | Reproduced |
| --- | --- | --- | --- | --- |
| F-01 | important (latent) | `imulab-client/services/providers/httpBackend.ts:104` | Every legacy HTTP call that carried a token and got a 401 runs `void notifyUnauthorized()`, which ends whatever session is current. No epoch check, no renewal. A late 401 for athlete A's request after B signed in signs B out; an expired access token on any such route ends the session instead of renewing. The protection added in 266a7ee exists only in `authenticatedClient`. Today the application server answers 404 for those routes (probe confirms), so it is inert; it becomes live as soon as another route is served. | Code reading only. The module imports Expo packages and cannot be loaded under Node, so I did not execute it. The 404 behaviour is executed (smuggling probe). |
| F-02 | important | `applicationProfile.mjs:23` with `repository.mjs:95-100` | `read` uses a random key, so every `GET /profile` inserts an immutable `operations` row holding the full profile JSON plus an `audit` row. 25 reads produced 25 more receipt rows with the private note, none deletable (immutable triggers). Storage grows without bound per read, copies of health data cannot be erased, and a signed-in athlete can inflate the tables. | Probe `input-and-amplification` "reading a profile does not persist further immutable copies" (todo, observed +25 operations, +25 audit). |
| F-03 | important | `0004_athlete_profiles.sql:17` | The row-level security policy checks only the environment and that some principal is set. With athlete B's principal set, the runtime role can read and rewrite athlete A's row. Isolation rests only on application code (policy plus subject substitution). Same as the legacy tables, but a profile table is the first per-athlete table, so a per-row condition `id = current_setting('imulab.principal_id')` is cheap defence in depth. | Probe `migration-and-privileges` two todo tests (B context sees A, B context updates A). |
| F-04 | important | `validation/profileSave.mjs:8-29` | The validator accepts U+0000 and lone surrogates in text fields. PostgreSQL jsonb refuses them, the route returns 503 `STORAGE_UNAVAILABLE` with `retryable: true`. The phone then treats it as a transient outage, keeps the idempotency key and retries the same failing request forever; the athlete cannot finish onboarding and sees "unavailable". Pasted text can contain these. | Probe `input-and-amplification` two todo tests (503 observed). |
| F-05 | minor | `profileHandlers.mjs:5` | Body ceiling 16384 bytes, but the field limits allow about 8200 characters; with multi-byte text (for example 4000 CJK characters) a profile inside every documented limit exceeds the ceiling. The phone's limit check passes, the server drops the connection (the probe sees EPIPE), and the phone shows a generic error and retries. | Probe todo "within documented limits (multi-byte text)". |
| F-06 | minor | `sessionToken.ts:36-55` | The shared in-flight renewal is cleared only when the refresher is replaced (app mount), not on a session change. If A's renewal is in flight when B signs in, B's first expired request joins A's renewal, which rejects, so B's request fails once as UNAVAILABLE. No cross-account use of tokens (renewal checks the epoch). | Probe `client-session-races` todo. |
| F-07 | minor | `serverProfile.ts:36,55` | A save that finishes after sign-out calls `remember`, putting that athlete's profile back in the in-memory cache (15 s) and `pending` retry state after `clear()`. Keyed by user id, so B cannot read it; A could see stale data on re-login. | Probe `client-session-races` todo. |
| F-08 | minor | `AuthContext.tsx:120-125` | Rotated refresh token and access token are written with `.catch(() => {})`. If the write fails, memory has the new pair and secure storage the old, already invalidated, refresh token; the next cold start ends the session. Also, a renewal that completes after a lock (epoch moved) discards the rotated token, with the same result after unlock. Forces a fresh sign-in, no data exposure. | Code reading only. |
| F-09 | minor | `authenticatedClient.ts:65-86` | The timeout timer is cleared once headers arrive, so reading the body has no timeout; a stalled body hangs the call (and the save button). | Code reading only. |
| F-10 | minor | `profileHandlers.mjs:41` | A query string on `/profile` returns 401 `INVALID_CREDENTIAL` (same as the session routes) rather than 404 or 400. Misleading to the client only. A client that follows it would end the session; the client path regex prevents sending a query. | Smuggling probe (status 401). |
| F-11 | minor | `profile` routes in `application.mjs:13-14` | `/profile` uses admission group `standard`, the single global bucket (120 per minute, 8 active) shared with login. A flood of profile requests can starve sign-in. Pre-existing design, now with more traffic on it. | Code reading only. |
| F-12 | minor (info) | operations | A replayed reply has object keys in a different order from the first reply (jsonb reorders). Values are identical; harmless to the client. | Concurrency probe (fixed my assertion to compare values). |
| F-13 | minor (info) | `migrate.mjs grantRuntime` | After migrating an already granted database to version 4 the runtime role has no privilege on `athlete_profiles` until `grantRuntime` is rerun. The package does not list this as a step for the managed run. | Probe `migration-and-privileges` first test (asserts false before, true after). |

## What I tried and could not break

Authentication and authorization on `/profile`: anonymous, forged, duplicate and comma-joined Authorization headers in both orders, cookie, proxy and `x-access-token` carriers, token in the query string, identity hint headers, path tricks (trailing slash, case, encoded slash, `//`, dot segments, NUL), method overrides, other methods, neighbouring routes. All returned 4xx or A-free data, nothing from athlete A reached B, tokens never appeared in bodies. Body smuggling: server-owned fields, `clientId`, `__proto__`, `constructor`, duplicate keys (last wins and stored value equals validated value), wrong types, content type and encoding, GET with body, conflicting Content-Length and Transfer-Encoding: all refused.

Races: 8 parallel first saves with different keys gave exactly one 200 and seven 409, one row, one receipt. Six parallel identical retries (same key) all returned 200 with equal values and applied once. Parallel saves by A and B never crossed. Six rounds of a save racing logout ended 200 or 401 only, the database matched the reply, and nothing succeeded after logout answered. Revoking `profile.write` while a save was held inside its transaction left no acknowledged write after the revoke.

Database: migration replay is atomic (second apply fails 42P07, ledger and rows intact), existing rows survive, tampered ledger refused, the runtime role has no DELETE, TRUNCATE, REFERENCES or TRIGGER, cannot rename a row, skip a revision or forge `clientId`, sees nothing without a transaction principal, and history retains each revision.

Client: a late 401 for A after B signed in neither renews, retries under B, nor ends B's session; a late renewal result is discarded; a timed-out save retries with the same key and version and a different athlete never inherits another's key.

## E. Test quality

Strong: the backend `/profile` tests run real routes, the real session authority and real PostgreSQL; the access matrix and the journey test genuinely exercise isolation, revocation, logout and idempotent replay, and the builder's expected-count edits are honest.

Gaps against the package claims:
1. `AuthContext.tsx` (sign-in ordering, `endSession`, lock, unlock, refresh-token persistence) is covered only by tsc and eslint. The journey test re-implements the wiring in the test file, and its unauthorized handler only clears the token, so claims about logout, cache clearing and account switch on the phone are not proven by running the code that does them.
2. The legacy HTTP path (F-01) has no test; the session binding claim holds only for `authenticatedClient`.
3. Mutation checks in the package (removing the idempotency key, renewal, session binding, loosening a limit, breaking policy checks) were not independently reproduced by me; I could not edit `src`. I did confirm the tests are real-database tests that would plausibly catch them.
4. The "about 700 combinations" limits agreement test passed, but does not cover characters storage rejects (F-04) or total body size (F-05).
5. No test covers read amplification (F-02), RLS beyond the environment (F-03) or grant order (F-13). My probes add them.

## Not verified

- Managed Supabase behaviour: refresh-token rotation and reuse window, whether app logout invalidates the provider session so a refresh token cannot be reused, and whether the issuer's `session_id` stays stable across renewal. Only a synthetic provider was available.
- Any phone, simulator or React rendering; `SecureStore` behaviour with `requireAuthentication` on writes during background renewal.
- `httpBackend` execution (F-01), `AuthContext` execution, the 14 eslint warnings individually.
- sessionAuthority flake against the untouched baseline.
- How athletes receive `profile.read` and `profile.write` (TL decision 2); I granted them by SQL as the builder's tests do.
- Backup and restore of the new table, managed role grants, and the CORE-05 managed run.

## How to rerun the probes

From `imulab-backend`, with temporary symlinks to the original `node_modules` for backend and client, `TMPDIR=/private/tmp` and the two `CORE04_*` variables set as in the brief:

`node --import ../imulab-client/test/transport/register.mjs --test --test-concurrency=1 ../tests/security/profile-qa/<file>`

Files: `concurrency-and-logout.test.mjs`, `smuggling-and-substitution.test.mjs`, `input-and-amplification.test.mjs`, `migration-and-privileges.test.mjs`, `client-session-races.test.mjs` (plus `helpers.mjs`). Tests marked `todo` are the confirmed defects; when a defect is fixed its test starts passing and the `todo` option should be removed.

## Re-verification, second pass

Merged `claude/integration-prep` (tip `61f2667`, fixes b9f6e02 and 72adccb) into `claude/qa-profile-review` without conflict. I read each fix, then probed it with new tests in `second-pass-backend.test.mjs` and `second-pass-client.test.mjs` (15 new tests). I changed no source, client code or existing test; TL removed the `todo` markers from my first-pass probes once the defects were fixed.

### Per-finding verdict

| ID | Verdict | Basis |
| --- | --- | --- |
| F-01 | CLOSED WITH NOTE | `httpBackend.ts` now captures the epoch before sending and `endsSessionOn401` fires only if it is unchanged. I tried 1 to 3 epoch moves (sign-out, sign-in, lock): none ends the new session. Note: this legacy path still has no renewal, so an expired access token on any such route ends the session once those routes are served. Not executed against `httpBackend` itself (cannot load under Node). |
| F-02 | CLOSED | Read receipts hold only `{version}`. After 15 reads, a text search of every `imulab_private` table found no additional copy of the profile text; saved-then-read values are current (no stale receipt served). The save receipt and `record_history` still hold the profile by design (needed for replay and history). |
| F-03 | CLOSED WITH NOTE | Policy is now `id = principal_id` with environment. Three revisions, an idempotent replay, history rows, two athletes and a stale 409 all still work; the runtime role cannot insert a row under another id; B's context sees and changes nothing of A (the former todo tests now pass). Notes: (a) 0004 was edited in place, so any database that already applied the old 0004 fails with a checksum mismatch; fine for disposable databases, TL must confirm no managed database has it. (b) FORCE RLS now also binds the table owner unless it is a superuser or has BYPASSRLS; my test owner is a superuser, so I could not verify what a non-superuser owner or backup role sees (it would see no rows). (c) Any future coach or admin read of profiles needs its own policy. |
| F-04 | CLOSED | NUL and lone surrogates (raw and escaped) are 400 in every text field, list item and `dietStyleOther`; emoji pairs, U+FFFE/U+FFFF, control characters and newlines are stored and returned intact. The phone check matches. I found no other string that passes the validator and fails storage. |
| F-05 | CLOSED WITH NOTE | The worst case the limits allow (8200 characters, every one escaped to 6 bytes, about 49 KB) saves with 200; a body beyond 64 KiB is refused. Note: the pre-authentication body read is now four times larger (64 KiB). |
| F-06 | CLOSED | A renewal is joined only within the same epoch. Two callers of one session share one provider call; B starts its own while A's is pending; A's late result installs nothing and leaves B's token; the A, B, A-again ordering also discards the old result. |
| F-07 | CLOSED | Reads and saves are stamped with epoch and a clear generation. A result finishing after sign-out, after an epoch move without `clear()`, or after sign-out and sign-in as the same user is returned but not cached, and no retry key carries over. |
| F-08 | CLOSED WITH NOTE | A failed secure-storage write now drops the stored session so the next launch asks for sign-in. Not fixed: a renewal that completes after a lock (epoch moved) still discards the rotated refresh token, so after unlock the stored token may already be invalid and the user signs in again. Minor, no exposure. Code reading only. |
| F-09 | CLOSED WITH NOTE | The body is read under the same timer. A stalled body whose fetch honours abort ends as UNAVAILABLE in about the timeout; 200, 409 and malformed bodies still parse. Note: no independent timer races the read, so a fetch that ignores abort still hangs (documented by one `todo` test). Whether the React Native fetch aborts a body read is not verified. |

F-10 to F-13 were not part of this pass and I did not re-examine them.

### New findings

| ID | Sev | Finding |
| --- | --- | --- |
| N-1 | minor | F-09 depends on the platform fetch honouring abort during the body read. |
| N-2 | minor | F-08 remainder: rotated refresh token lost when renewal completes across a lock. |
| N-3 | minor | F-01 remainder: the legacy HTTP path ends the session on an expired token instead of renewing. |
| N-4 | minor | F-03 deployment notes: in-place edit of 0004 and FORCE RLS applying to a non-superuser owner. |

No new blocking or important finding.

### Test results (second pass)

Same commands as the first pass, one suite at a time: every backend suite passes first time (sessionAuthority 32 of 32; the known flake did not occur), including client-journey and profile-limits-agree. Client: tsc exit 0, eslint 0 errors (14 warnings), transport 20 of 20. Probes: all seven files pass; the only `todo` is the F-09 abort-ignoring note.

### Updated verdicts

| Group | Verdict |
| --- | --- |
| A. Validator, policy, routes | ACCEPT (F-02, F-04, F-05 closed; F-10, F-11 unchanged and minor) |
| B. Migration 0004 and persistence | ACCEPT WITH CONDITIONS (confirm no managed database has the old 0004; verify a non-superuser owner and backup role under FORCE RLS; rerun `grantRuntime`, F-13) |
| C. Client transport, renewal, binding, retry | ACCEPT WITH CONDITIONS (N-2, N-3; `AuthContext` still untested by execution) |
| D. Cache clearing and limits | ACCEPT |
| E. Test quality | ACCEPT WITH CONDITIONS (React wiring and `httpBackend` still unexecuted; the fixes now have regression tests) |
