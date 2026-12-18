# Independent QA review: combined profile managed operation design

31 October 2026. Reviewer did not write the design. Read-only analysis of branch `claude/integration` at `17df66d`. Nothing was executed against staging, the network or any operator, install, migration or recovery script. No test suite was run (see "Could not verify"). Documents reviewed: `PROFILE_MANAGED_OPERATION_DESIGN_20261031.md`, `PROFILE_STAGING_PLAN_20261031.md`, the `application-managed`, `application-install`, `application-recovery` and `platform-e1` packages, the profile source, migrations 0001 to 0004, the CORE05 sprint records and evidence.

## Verdict: SOUND WITH CHANGES

The goal (one reviewed route to the profile milestone on staging) is sound and the design correctly spots the source guard, the grant step and the permanent nature of the schema change. It is incomplete in four places that decide whether it can be built at all: the schema step has no existing mechanism to reuse, the athlete B application identity has no mechanism at all, several pins fight each other once the schema changes, and the design misdescribes athlete B's provider state. Combining everything into one operation is not recommended; two operations are materially safer (section 5).

## 1. Design claims

| # | Claim in the design | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Project `rmypuzdijophgopiyixy`, PostgreSQL 17.6, `imulab_private` installed, ledger holds 1, 2, 3 | VERIFIED as recorded | `CORE05_APPLICATION_INSTALL_RESULT.md`, `install/manifest.json` (migration hashes, metadata digest `7248fa89...`). Last observation is 11 October plus unchanged postflight inventories to 28 October. Live state not re-observed. |
| 2 | Migration 4 not applied | VERIFIED as recorded | 0004 did not exist before 30 October and the ledger receipts list [1,2,3]. Note 0004 was edited in place after QA (QA review F-03 note a), so any database that applied the first draft would fail the checksum. Nothing recorded suggests one did. |
| 3 | Athlete A `e1-athlete-a-20261010-v2@imulab.invalid`, binding `e1-app-client-a-v1` | VERIFIED | `application-managed/policy.mjs`, `binding-policy.mjs` `fixed`. |
| 4 | "No record in the sprint documents mentions an athlete B" | WRONG | `evidence/platform-e1/replacement-v2-fixtures-2026-10-10.json` records B `e1-athlete-b-20261010-v2@imulab.invalid`, subject `df80f9df-efc7-4500-99af-b558ce200f65`, status `VERIFIED_CONFIRMED_UNBANNED_ZERO_SESSIONS`, created with user-completed private password entry. The reviewed hook SQL (`managed-hook-candidate/install.sql` line 113, `preflight.sql` line 92) already allowlists exactly that uuid. The held proposal says recovery "cannot ... affect athlete B". What is true: no application-side B exists. Every inventory and binding script is hard-coded to A. |
| 5 | "Athlete B must exist at the identity provider ... only you can do" | WRONG (probably unnecessary) | B existed on 10 October. Whether it still does, and whether the owner remembers or can reset B's password, is unverified. A forgotten password is a human reset in the dashboard. |
| 6 | Runtime login, hook and identity operator role disabled between runs | VERIFIED | `CORE05_APPLICATION_MANAGED_RESULT_20261028.md` cleanup section. |
| 7 | Three earlier one-use approvals consumed | VERIFIED with nuance | Claimed and consumed: `9e5c572f`, `db1c5aeb` (21 Oct), `fe2b156e` (28 Oct). `763f30af` failed before any claim and `b3383fe4` expired unclaimed. `policy.mjs` `oldRuns` lists only the five install and binding run ids, so replay protection for these relies on the local ledger directory on the owner's machine. |
| 8 | Held record `262a4eab-...` prepared for source `310f6ad` | VERIFIED (doc), NOT REPRODUCIBLE here | Stated in `CORE05_APPLICATION_PROPOSAL_20261029.md`. Commit `310f6ad` and the recovery pin `7d168f5` are not objects in this repository copy. |
| 9 | Source guard pins `src` to `ed1ef4b` | VERIFIED, and stronger than stated | `inspectSource` runs `git diff --exit-code ed1ef4b -- imulab-backend/src package.json package-lock.json` plus an ancestry check. The baseline `660278a` already fails it (`src/validation/requestValidation.mjs` added by the CORE-03 helper, 125 lines). The guard fails on the integration branch with or without profile code. `package.json` and the lock are unchanged since `ed1ef4b`. |
| 10 | Approval and caps schema is hash-checked | VERIFIED | `validate`: exact key list, `core-application-managed-approval-v1`, caps must equal the frozen object by JSON, maximum 15 minute window, source keys exact, operator attestations all true. |
| 11 | Schema step "in the style of `application-install/`", appending 4 to the ledger, then `grantRuntime` | WRONG as a reuse claim | See gap B2. The style is right, the existing package cannot do it. |
| 12 | `grantRuntime` yields SELECT, INSERT, UPDATE and no DELETE or TRUNCATE on `athlete_profiles` | VERIFIED by reading | `migrate.mjs`: the table falls in the default `SELECT, INSERT, UPDATE` branch. Not run. |
| 13 | Table has forced RLS, per-athlete policy, history and no-delete triggers | VERIFIED by reading | `0004_athlete_profiles.sql`. Policy is `id = principal_id` and environment, `retain_revision` and `retain_record` triggers, REVOKE from PUBLIC, anon, authenticated. |
| 14 | Non-superuser owner or backup role would be bound by FORCE RLS | VERIFIED, and partly answerable | The reviewed hook preflight requires `postgres` to have `rolbypassrls`, so the owner connection is not bound. `supabase_etl_admin` and `supabase_read_only_user` also bypass RLS and read all data, so provider admin roles can read profile rows. Synthetic data only. Current role attributes unverified. |
| 15 | Capability rows removed in cleanup so the default returns to deny | WRONG (incomplete) | Rows can be deleted, but each insert and delete fires `identity_authority_changed`, which bumps the athlete's fence revision and writes an immutable `authority_changed` audit row. Neither is undone. |
| 16 | "What stays in staging afterwards" list | WRONG (incomplete) | Omits B's `users` row, bootstrap approval, principal, mapping, fence and audit rows; fence revision bumps; `authority_changed` audit rows; immutable `identity_sessions` tombstones for both athletes; `operations`, `audit`, `record_history`, `inbox` rows from every profile save. |
| 17 | Existing read-only inventory scripts can be reused | WRONG (A-specific) | `inventory.sql` and `retained()` count only `e1-app-client-a-v1` and the A subject, and nothing checks `athlete_profiles`, B, or runtime privileges on the new table. |
| 18 | Recovery is "extended to cover both athletes" | UNVERIFIED (plan) | Existing recovery is A only (see I4). |
| 19 | Only the session-start hook is enabled temporarily | VERIFIED, no change needed | Hook body is pinned and allowlists A and B by uuid and reads only `auth.sessions`. It never touches `imulab_private`, so the new table does not affect it. |

## 2. Gaps

### Blocking

- **B1. The guard is wider than "src".** The new operator needs a new `inspectSource` that pins a specific commit or tree, not "diff against ed1ef4b". Full list of pins that reject a profile build: ancestry and `src` diff against `ed1ef4b` (`managed/policy.mjs`); `inspectBindingSource` clean-tree check and digests of `src`, `test/core/platform-e1`, `application-install`, `tests/security/platform-e1`, the lock file, 14 `pg` packages under `/private/tmp/imulab-boundary-tools-20261010` (pg 8.23.0, a host path absent here) and `jose` under `node_modules`, plus `nodeSha256` and `nodeVersion` (Node 24.13.0 here, hash unchecked); `packageSha256` of the managed directory; `contractSha256` of `APPLICATION-HTTP-CONTRACT.md` (unchanged); `configuration()` pinned to the hash of `direct-approval-20261012.json`; recovery's extra `git diff 7d168f5 -- application-managed`. Dependencies, lock, contract, platform-e1 and security harness are unchanged by the profile commits, so only `src` and the new package break. The recorded evidence files are not pinned beyond `direct-approval-20261012.json`. Editing anything under `application-install` or `platform-e1` (needed for B, see B4) invalidates every held record and the A-only recovery. Put new code in new directories and import, as the plan intends.
- **B2. No existing mechanism appends migration 4.** `application-install` is an empty-store installer: `emptyCheck` raises `INSTALL_REQUIRES_EMPTY_APPLICATION_STORE`, it hard-codes `migration_versions [1,2,3]`, and `build-package.mjs` pins `src/persistence/migrate.mjs` to `2e008fd4...` while the file is now `5557eac9...`. Its own `package.test.mjs` will therefore throw `INSTALL_ACCEPTED_SOURCE_HASH_MISMATCH` on this branch (by reading; not run). Needed instead is a new "append" builder in the same style: precondition ledger equals [1,2,3] and metadata digest equals `7248fa89...`; emit the `migrate` delta and `grantRuntime` through the same SAVEPOINT shim into one transaction; assert the new digest and an unchanged provider snapshot. `migrate()` already inserts the ledger row, so "append to ledger" is not a separate step. The DB role is `postgres` (the owner; required by `acquireGuard`, the install context check and table ownership). `grantRuntime` run live revokes and regrants every table; the emitted proof must show the old tables' ACLs unchanged.
- **B3. Pin cascade once the schema changes.** `fixed.installedDigest` is used by `provisionRuntime` (managed) and compared with the saved configuration in the binding `validateApproval`, while `configuration()` is hash-pinned to a saved file that embeds the old digest. Updating `fixed` breaks binding approvals, leaving it breaks managed provisioning. `provisionRuntime` also requires ledger length to equal `loadMigrations().length`, which is now 4, so the existing code can only run after the schema step. The new package needs its own `fixed` with the post-0004 digest (computed locally, then proven equal on staging by a read-only verify, as the install did) and its own configuration pin.
- **B4. Athlete B application identity has no mechanism.** Needs a `users` row, an `identity_bootstraps` approval, then principal, mapping, fence and audit created by the identity operator role through `createOperatorBootstrap.bind`. That role is disabled and the managed package deliberately never enables it. The binding package rejects anything but A (`mapping.subjectId !== fixed.subjectId`), and the earlier A binding took five runs. Capabilities are insertable only by the owner (runtime has SELECT, operator has no grant on `identity_capabilities`), and each write needs the owner scope settings so the audit and fence triggers pass. The design's single line "ensure application bindings and users rows exist" hides the largest and riskiest work package.

### Important

- **I1. Baselines make the run one-shot.** `provisionRuntime` requires zero application sessions for A and fence revision 1; `retained()` requires zero capabilities. Session rows can never be deleted (`guard_identity_session`) and capability changes bump the fence. After any run that reaches login, a retry of the same package, and the held Option A, fail at baseline. A failed profile run cannot be retried without rewriting the baseline, so the new baseline must be defined as an explicit state machine now.
- **I2. Second password and schedule rewrite.** Needed: a third hidden prompt (`readApplicationCredentials` in the pinned `platform-e1/terminal-input.mjs` takes owner plus A only); `privatePacket` exact keys; `receipt()` secret scan covers only `[runtimePassword, passwordA]` and would not catch a B password; credential clearing in `execute` and `worker` lists A only; `providerLogin` hard-codes A's email and subject. The existing schedule asserts `/auth/session` returns `capabilities: []`, which fails once capabilities exist, expects exactly 5 HTTP calls, and the test client has no request body, no `Content-Type`, and truncates responses over 4096 bytes. The worker builds the application server without `profile: { collection: "athleteProfiles" }`, so no profile route exists there. Caps must be re-derived: the child limits sql to 520, connections to 8, HTTP to 6, user checks to 20, and every authenticated call costs a provider user check and several SQL statements.
- **I3. Partial failure after the permanent step.** `migrate()` and `grantRuntime()` each commit separately when driven through a pool; a failure between them leaves the table without runtime privilege and ledger 4 recorded. In a combined run a failure after schema leaves the next approval facing an unexpected ledger length. No rollback SQL exists for 0004 (the hook package ships a `rollback.sql`; this does not). After profile rows exist, the immutable history makes any rollback lossy.
- **I4. Recovery is A-only and source-pinned.** `application-recovery` fixes `externalSubject`, caps one login, requires the A-only attestation, and pins the managed directory to `7d168f5` and the source to `ed1ef4b`. It must be re-pinned for the new source and parameterised per athlete (two passwords, two evidence records) or split into two approvals. Keep it a separate package with its own approval; it must exist before the run.
- **I5. Owner connection path is unproven.** The last three managed attempts never completed an owner connection (ENOTFOUND on 28 Oct; the 21 Oct IPv6 probe returned EHOSTUNREACH). The only proven schema route on this project is the reviewed SQL pasted into the dashboard SQL editor (11 October). A schema step that depends on the same Terminal connection inherits that risk.
- **I6. Inventory and postflight scripts** need B, `athlete_profiles` row counts, table ACL and RLS checks, and the fence and audit deltas.

### Minor

- M1. `oldRuns` omits the three consumed managed run ids (see claim 7).
- M2. Provider admin roles with BYPASSRLS can read profile rows (claim 14); record as accepted for synthetic data.
- M3. Cap rehearsal figures are unknown; worker budget of 90 seconds for two athletes with two application rebuilds may be tight.
- M4. Hook enabling is a manual dashboard step, so "one password window" always includes a human dashboard action held across the run.
- M5. The plan's statement "no existing pinned file changes" conflicts with B4 unless the binding code is copied rather than parameterised.

## 3. (c) Athlete B end to end, and what each step needs from a human

1. Provider account: exists per 10 October evidence. Human: confirm in the dashboard it still exists, is confirmed and unbanned, has zero sessions; supply or reset the password. Read-only check can be a reviewed SQL on `auth.users` and `auth.sessions`.
2. Application bootstrap rows (`users`, `identity_bootstraps`): owner connection or reviewed dashboard SQL, human approval of the mapping text and `approvedBy`.
3. Binding (principal, mapping, fence, audit): operator-role login window with a generated credential, new reviewed code (B4); owner password prompt.
4. Capabilities `profile.read` and `profile.write` for A and B: owner SQL with scope settings; human approval wording must say fence and audit effects are permanent.
5. Hook: dashboard toggle on, then off; B is already allowlisted.
6. Run: B password in a hidden prompt.

## 4. Package sizing

| WP | Size | Risk | Comment |
| --- | --- | --- | --- |
| 1 Guard and pins | Medium | High | Replaces a safety check. Pin an explicit commit or tree hash and add negative tests. Prerequisite for everything. |
| 2 Schema step | Small to medium | High consequence, low complexity | Needs the append builder, verify SQL and a rollback SQL, rehearsed on a disposable PostgreSQL seeded from `install.sql` at ledger 3. Can run via dashboard SQL. |
| 3 Identity, capabilities, cleanup | Large | High | Split: 3a B bootstrap and binding (largest, parameterised copy of the binding package), 3b capabilities (small). The design underestimates 3a. |
| 4 Schedule and worker | Medium to large | Medium | I2 list; the exact-count caps are mechanical once the schedule is fixed. |
| 5 Recovery | Small to medium | Medium | Parameterise per athlete and re-pin. Cannot be dropped, but could ship as two approvals of one package. |
| 6 Rehearsal and held record | Medium | Low | Cannot be dropped. Needs the tool root (pg 8.23.0, embedded PostgreSQL 17.6) restored; absent here. |

Merge candidates: 3b into WP2's operation (owner SQL, no provider). WP5 stays separate. Nothing should be dropped.

## 5. One operation or two

Two reviewed operations are materially safer.

- **Operation 1 (database only):** WP2 schema and grants, B `users` and bootstrap rows, B binding, capabilities, with its own cleanup and postflight. No provider calls, no hook, no athlete passwords, no runtime login. Owner password only (plus a generated operator credential). Result: a verified, stable state to build the run on.
- **Operation 2 (the profile run):** hook on, runtime login, both athlete passwords, the schedule, cleanup, recovery available. Its baseline is a simple known state.

Reasons: the permanent change is isolated and verified before any provider exposure; a failure is attributable to one layer; the two exposures of secrets and the dashboard hook toggle are confined to operation 2; a failure in operation 2 cannot leave the schema half-applied; the one-shot baseline problem (I1) is handled once, deliberately. Cost: two approvals, two cleanup reviews and an extra owner password entry. The review effort for operation 2 is about what the combined run needs anyway; the total design work is slightly larger, the risk per window smaller. The schema step can also be done by the dashboard path used on 11 October, avoiding the unproven Terminal route (I5) for the irreversible part.

## 6. Recommended build order

1. Read-only observations by the owner: B's provider state; confirm ledger [1,2,3], no `athlete_profiles`, role attributes of `postgres`; confirm owner connection reachability from the owner's Terminal.
2. WP1 guard and pin set in a new directory, with negative tests.
3. WP2 append builder, verify and rollback SQL; rehearse on disposable PostgreSQL; independent QA; run via dashboard SQL.
4. WP3a and WP3b (B binding, capabilities) and the Operation 1 package; rehearse; QA; Operation 1 approval and execution.
5. WP4 schedule and worker, WP5 recovery, with caps from rehearsal counts.
6. WP6 full local rehearsal and held non-executable record for Operation 2; independent QA; human decision; execution; independent review of cleanup.

## 7. Could not verify

- Any live staging state (schema, ledger, roles, hook, provider users, B's present state, current `postgres` attributes). All figures are from repository records.
- Any test result. No `node_modules`, no PostgreSQL binary and no `/private/tmp/imulab-boundary-tools-20261010` exist here, so no suite (managed, install, profile) was run. The claim that `application-install/package.test.mjs` now fails is from the hash mismatch (computed `migrate.mjs` sha256 `5557eac9...` against pinned `2e008fd4...`) and code reading.
- Commits `310f6ad` and `7d168f5` are absent from this copy, so the held record's source pins and the recovery pin could not be reproduced.
- Node binary hash against the accepted `aed3321c...`.
- Whether the post-0004 metadata digest computed locally will equal staging (provider default ACLs and event triggers), and whether `grantRuntime` over the existing tables is a byte-identical ACL no-op live.
- Whether the owner connection works from the owner's Terminal (three of the last attempts failed before authentication).
- Whether B's password is known to the owner.
- Cap sufficiency for two athletes (SQL, connections, HTTP, user checks, 90 second work window).
- QA's local claims for the profile routes and migration (not re-run).
