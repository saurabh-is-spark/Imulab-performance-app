# Operation 2: the automated profile run

Candidate for focused re-review after QA rejected `7edf65d` (`docs/release/PROFILE_OPERATION2_QA_REVIEW_20261031.md`). Not approved and not run. Nothing here grants permission to touch staging.

## What it does

One bounded run against staging, from the owner's Mac, after the owner enables the session hook in the dashboard:

1. Owner connection measures the median round trip and refuses above 100 ms, then checks the database against the pins Operation 1 proved, the exact baseline of both athletes, then gives `imulab_session_runtime` a generated login valid for at most 15 minutes.
2. A child process that never receives the owner password runs the real application over a private Unix socket with the `profile` option on.
3. Athlete A: sign in, activate, read baseline, save, rebuild the application, read again, retry the same key (same result), stale save (409), log out, former token refused (401).
4. Athlete B, only if A fully passed: sign in, activate, read baseline, save, read own, a query selector (401) and body selectors (400) naming A are refused, row-level security hides A's row from B's principal, A's row is unchanged, log out, former token refused.
5. Owner connection disables the login, ends run-owned backends, proves the former credential is refused, re-checks the catalogue and both bindings, and reads the final state independently. The result is `OBSERVED_PENDING_OPERATOR` only if that state agrees with the run.

The owner then disables the hook, the read-only `inventory.sql` is run, and independent QA reviews the real result. The run proves the API path, not the phone.

## Safeguards that differ from `application-managed`

- `pins.json` names the exact `src`, package files, Operation 1 and `application-managed` directories and HTTP contract. This replaces the `ed1ef4b` guard. The approval also pins the commit, package digest, dependencies and Node binary, and the Git tree must be clean. `issue-approval.mjs` refuses unless given the package and pins digests from the QA-accepted record, and each operator attestation is an explicit argument.
- The catalogue check is the legacy digest `7248fa89...` plus the table digest `3c3d816a...` and the exact four-row ledger, all observed on staging by the Operation 1 verifier.
- The baseline is in the approval and checked exactly: fence, session count, active session count, profile revision, and no provider session. A retry after a failure names what the inventory then shows, including a session left active, so a failed run does not block later runs once any provider session is cleared. Fresh approval is still required.
- The child is detached and has a control pipe. Ctrl-C, a closed terminal or the parent dying ends the pipe: the child stops work and tries to log out, and the parent kills it only after 15 seconds. The logout is best effort: cancelling during a request can make it fail (at 100 ms per statement, QA saw a 503 after a save), leaving an active session and a provider session. The "If it fails" table covers that.
- Cleanup disables the login first, with no guard, and retries until the 30 second window ends. The guard protects verification only.
- Runtime pools have no idle timeout, and parent and child share one limit of 10 backends.
- A token that fails verification, most likely because the hook was left off, is signed out once.
- Audit role differs by athlete: A's binding was made by `imulab_identity_operator`, B's by `postgres` in Operation 1.
- The receipt must list every check in order and exactly 18 HTTP calls. It never contains profile content, and is scanned for all three secrets.
- Recovery (`recovery.mjs`) signs out one named athlete with its own approval and evidence. It is covered by the package digest.

## Rehearsal counts and limits

Local rehearsal on disposable PostgreSQL 17.6 with a non-superuser owner shaped like staging, the real Operation 1 `install.sql`, and a synthetic provider:

| | Measured | Cap |
| --- | --- | --- |
| Application HTTP calls | 18 | 19 |
| Provider calls, all | 67 | 80 |
| Logins / logouts | 2 / 2 | 2 / 2 |
| JWKS | 4 | 6 |
| Current-user checks | 59 | 70 |
| Child SQL statements, including two identity statements per checkout | 994 | 1400 (1500 in total) |
| Child connections | 4 | 10 |

Only the child limits (`childSql`, `childConnections`) are enforced. `caps.sql` and `caps.connections` are pinned in the approval as declared totals; the owner is limited separately to 40 statements per connection.

The rehearsal now uses the worker's own pool wrapper and the parent's own backend record. The work window is 180 seconds and cleanup 30. Activation costs 91 statements and 7 provider calls against the 15 second request budget, which sets a ceiling near 130 ms per statement, so the run refuses above 100 ms. Real latency to staging has not been measured.

## What stays on staging afterwards

Permanent and synthetic: one profile row per athlete at revision 1, its history row, one retained session row per athlete with its logout tombstone, activation and revocation audit rows, cleanup receipts, operation receipts and repository audits, and each fence one revision higher (4). Capabilities stay in place for the phone window. Session and history rows cannot be deleted.

## Preparation before a run (no staging contact)

- Restore `/private/tmp/imulab-boundary-tools-20261010` with `pg@8.23.0` and a real `imulab-backend/node_modules/jose` directory. A symbolic link is refused by the digest.
- Confirm the machine can reach `db.rmypuzdijophgopiyixy.supabase.co` over IPv6 (see `EH-001_NETWORK_CAUSE_20261031.md`). The current Wi-Fi cannot; try the iPhone hotspot.
- `issue-approval.mjs` writes the bundle outside the repository, only after the user's specific approval.

The launch is `env -i PATH=/usr/bin:/bin` plus hard and soft core dumps off (`ulimit -S -c 0; ulimit -H -c 0`), then `operator.mjs --approval-bundle <path> --approval-sha256 <hex>` in a real terminal. The owner password and both athlete passwords go only in the hidden prompts.

## If it fails

Stop. Do not run it again with the same approval: it is consumed. Disable the hook in the dashboard, run `inventory.sql`, and read the table.

| What the report or inventory shows | Do this |
| --- | --- |
| Refused before provisioning (`primary` set, `roundTripMs` null or over the limit, nothing touched) | Fix the cause, for example the network. New approval. |
| `runtimeCredentialDenied` false, `cleanup` set, or the inventory shows the runtime role with `login` true | With the user's approval, one statement in the dashboard SQL editor: `ALTER ROLE imulab_session_runtime NOLOGIN PASSWORD NULL VALID UNTIL '-infinity';` then run the inventory again. Also the first step if the parent process was killed. |
| An athlete has `provider_sessions` above 0 | One recovery per athlete: `issue-recovery.mjs`, then `recovery.mjs` with that athlete's password. Separate approval. Evidence must be under 15 minutes old. The inventory must then show 0. |
| An athlete has an active session in `active_sessions` | Nothing to delete; the row is retained and stays marked active, because nothing revokes it without a logout. Its token cannot be used once it expires. Name it as `active` in the next baseline. |
| All of the above clear | A retry needs a fresh approval whose `--baseline` states the inventory's fence, sessions, active and profile revision for each athlete. |

Send the report and inventory to QA before any retry. Report codes distinguish `CANCELLED`, `DEADLINE`, `NETWORK_TOO_SLOW`, `HOST_NOT_CLEAN`, `SOURCE_MISMATCH` and `TARGET_MISMATCH`.

## Not verified

Live provider behaviour with these calls, real network latency, whether athlete B's password is correct, whether B's provider account is still confirmed with no sessions (the inventory checks it), and the hidden prompt on the owner's own terminal. Running the operator end to end is not possible without staging, so `execute` and `worker` are exercised only through their parts: the schedule, runtime pool, database, receipt and child exchange run for real (the exchange against a fixture child), the owner connection and TLS check do not. Also unverified: `verify.sql` through this client, the 3 second limit on the digest queries through this client, and any provider rate limit on 59 current-user checks.

## Evidence

```sh
TMPDIR=/private/tmp CORE04_TOOL_ROOT=<tools> CORE04_POSTGRES_BIN=<bin> node --import ../imulab-client/test/transport/register.mjs --test --test-concurrency=1 test/core/sessions/profile-operation2/package.test.mjs
```
