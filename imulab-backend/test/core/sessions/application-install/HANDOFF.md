# Staging application installation package

10 October 2026. **Local preparation only; not permission to execute managed SQL.**
Accepted source: `24075d00c8d10b298924a8ea3c3273edfbb817df`. Nothing outside this
directory changes. Existing provider, lifecycle and store results are reused.

## Deliverables and equivalence

- `install.sql`: one atomic application-only installation, ending in one COMMIT.
- `verify.sql`: separate read-only catalog proof after an acknowledged COMMIT.
- `manifest.json`: exact source/artifact SHA-256 values and target binding.
- `build-package.mjs`: verifies accepted source hashes, invokes the actual accepted
  migrator and both grant functions on a disposable local connection, records their
  successful SQL, and always rolls back the generation transaction.
- `package.test.mjs`: one focused packaging check, not a replacement application suite.

The only execution adaptations are outer SERIALIZABLE transaction containment,
three inner savepoints instead of helper commits, the same advisory-lock key held
transactionally instead of session-wide, and deterministic table iteration order.
No migration or grant text is independently maintained. Accepted helper SELECTs
remain in the artifact; their JavaScript branching is not replayed by SQL. Empty
target preconditions and the final exact metadata proof guard the emitted branch.

The proof covers schema ownership/ACL, proposed role attributes and unexpected
memberships, migration names/checksums, relations and column ACLs/defaults,
constraints, indexes, functions, triggers and RLS policies. Administrative membership
of postgres in newly created roles is allowed (PostgreSQL CREATEROLE behavior);
other members and all memberships held by either restricted role are rejected.
Neither proposed role can log in; both are created with PASSWORD NULL. No user,
bootstrap, patient or session rows are installed or queried. Only the migration
ledger receives rows; migration function bodies are installed but not invoked.

Provider protection is scoped: hook-schema owner/ACL, postgres default privileges,
and event-trigger catalog metadata are compared with a transaction-local snapshot.
The installer does not alter provider schemas, hooks, default privileges or events.
Vendor event-trigger bodies and their execution compatibility remain unverified;
the local test uses no-op sentinels, not vendor implementations. Unexpected private
ACLs or schema changes caused by those triggers fail the final proof before COMMIT.
This is not a proof of all provider-owned object contents or external side effects.

## Operator steps — only after QA and exact TL approval

1. Approve these exact artifacts and installer limits: transaction 120 seconds,
   statement 30 seconds, lock wait 5 seconds, idle transaction 120 seconds. No
   application connection budgets or runtime policy are chosen by this package.
2. Confirm the existing dashboard is **imulab-staging**, project
   `rmypuzdijophgopiyixy`, at
   `https://supabase.com/dashboard/project/rmypuzdijophgopiyixy/sql`.
   Use its existing postgres SQL-editor session; do not collect/reset an owner
   password. SQL verifies database/role/version, but cannot independently establish
   the dashboard project identity. Do not substitute another project.
3. Check local `shasum -a 256 install.sql verify.sql` against `manifest.json`.
   Confirm the backup/recovery decision: the visible physical backup at
   **2026-10-10 04:12:00 UTC** was not restore-tested and is not a current restore
   point. Do not represent it as verified recovery evidence.
4. Submit **all of `install.sql` once, unchanged, as one batch on one connection**.
   Do not select fragments, wrap it in another transaction, remove proof checks,
   or run only its COMMIT. It refuses an existing private schema or either role,
   a changed hook-schema ACL, unreviewed global postgres default ACLs, a wrong
   database/owner/version, or insufficient CREATEROLE capability.
5. Require successful completion of the entire batch, including COMMIT. Its receipt
   says `metadata_verified_before_commit`; that row alone is **not commit evidence**.
   Then submit all of `verify.sql` in a fresh editor execution and retain its
   `metadata_verified_read_only` receipt and successful batch completion.
6. Record project, approved package hashes, time, both outcomes and catalog digest
   in the TL execution record. Installation does not release credentials, LOGIN,
   provider activation, routes, bootstrap identities or production startup.

The expected application metadata SHA-256 is
`7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b`.
Verification intentionally fails after later role/grant/schema changes; any such
phase needs separate approval and an appropriate new verification baseline.

## Failure containment

On a SQL error before COMMIT, the transaction is aborted; issue `ROLLBACK` on the
same connection when available and retain the fixed failure code. No role/schema
cleanup commands are supplied for managed use. Transactional roles, DDL and grants
roll back together; transaction-scoped locks release with rollback/disconnection.
The timeout limits prevent an abandoned transaction from remaining open indefinitely.

If completion is ambiguous (timeout, disconnect, missing acknowledgement), **do not
blindly rerun, DROP anything, disable event triggers or weaken the proof**. Reconnect,
run the read-only verifier and report the outcome to TL. A passing proof establishes
the expected catalog state, not an acknowledged earlier response. A missing or
different catalog requires TL reconciliation before any new write. There is no
automatic retry, down migration or provider repair. A committed install is not
undone by issuing ROLLBACK later.

No managed/browser/provider access occurred. Data API, SSL enforcement and IP
restrictions were not changed. Future Node connections must verify TLS, hostname
and an approved CA even though the dashboard reports SSL enforcement OFF.

## Local evidence and reproduction

One focused check passed on PostgreSQL 17.6: **1 test, 1567.842791 ms**. It generates
twice and compares exact bytes, checks occupied-schema and occupied-role refusal,
injects a final pre-COMMIT failure and an unauthorized ACL, proves complete rollback,
replays the artifact successfully, verifies metadata, rejects a repeated install,
and detects subsequent column-ACL drift. The fixture uses a non-superuser postgres
role with CREATEROLE, scoped public/storage defaults and synthetic event sentinels.
Cleanup removed the disposable cluster; zero network attempts. An initial fixture
attempt failed because migration 0001 alone lacks the grant helper's required
function; selecting the accepted 0001+0002 fixture prefix fixed that setup only.
No accepted application suites were rerun.

Use the already available tools; no dependency installation is required. From the
repository root, this checks saved artifacts without rewriting them:

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test imulab-backend/test/core/sessions/application-install/package.test.mjs
```

Only deliberate local regeneration adds `CORE05_WRITE_INSTALL_PACKAGE=1`. The test
blocks TCP/HTTP/TLS and permits only the helper's private disposable Unix socket.
It never accepts a managed connection string. Review regenerated hashes before use.
