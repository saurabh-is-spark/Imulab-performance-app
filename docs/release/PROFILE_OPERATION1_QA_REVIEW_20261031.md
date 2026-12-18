# Independent QA review: Operation 1 (profile database only)

31 October 2026. Reviewer did not write the package. Reviewed `claude/integration` at `3488fdd` (reviewed in a worktree on `claude/qa-operation1-review`). Only disposable local PostgreSQL 17.6 was used. No staging, network, managed, install, recovery or operator script was run.

## Verdict: ACCEPT WITH CONDITIONS

The package does what it says in the common case: one serializable transaction, every statement is the stated one, nothing touches athlete A except the capability grants, session settings are transaction local, and every failure path I could construct (non-owner, concurrent run, truncated batch, fifth ledger row, flipped constants, failed preflight, failed proof) leaves no committed change. It should not go to the user for approval until the three important findings below are fixed or knowingly accepted, because they are cheap to fix and each one is a way the preflight or the proof can pass on a database that differs from the records.

## Results

| Check | Result |
| --- | --- |
| `profile-operation1/package.test.mjs` | 8 of 8 pass |
| `application-install/package.test.mjs` | 1 of 1 pass |
| My probes `tests/security/profile-operation1-qa/` | 21 tests: 11 pass, 0 fail, 10 `todo` (each `todo` is a confirmed gap that currently fails the safe expectation) |
| Committed artifacts equal a fresh build | Yes (package test, and `shasum` of all four files matches `manifest.json` and the proposal) |
| Migration and ledger hashes | `shasum -a 256` of 0001 to 0004 equals the pinned values |
| Constants vs repository records | Project, issuer, athlete A subject and external subject match `binding-policy.mjs` `fixed`; athlete B external subject matches `replacement-v2-fixtures-2026-10-10.json`. The approval id and request id are new to this operation and appear nowhere else in the repository (expected, and checked for uniqueness in the SQL) |
| Generator injection | Literals are limited to `[A-Za-z0-9._:/@-]`, uuids to lower case hex, roles to `[a-z0-9_]`, capabilities to a fixed pattern; no quote or newline can enter. Ledger rows are constants, not inputs |

## Findings

| # | Severity | Where | Scenario | How reproduced |
| --- | --- | --- | --- | --- |
| F1 | Important | install.sql:13-32 (build-package.mjs:72-94) | The preflight trusts the ledger rows only. The earlier install pinned an application metadata digest (`7248fa89...`, application-install/verify.sql:23-60) that covers functions, triggers, policies, ACLs, memberships and schema ACL. Operation 1 does not. A staging database whose `identity_authority_changed` function was replaced and which has an open policy on `fences` passes the preflight and installs. | QA5b |
| F2 | Important | install.sql:98-129 (proof), and no `pg_default_acl` check | The proof checks table privileges for the runtime role, the identity operator and PUBLIC only. Migration 0004 revokes only `anon` and `authenticated`. With a default ACL in `imulab_private` for a `service_role`-like role, the table ends with `arwdDxtm` for that role, the in-script proof passes and COMMIT happens. The earlier install refused a global owner default ACL (application-install/install.sql:17); Operation 1 dropped that check, and the proposal says the privileges are "nothing else". | QA4, QA4b |
| F3 | Important | verify.sql (same block as install.sql:98-129) | The verifier is weaker than the proposal implies. It does not notice: the policy replaced by `USING (true)`, a disabled `retain_record` trigger, a third role with SELECT, a column-level grant to the identity operator, or a dropped CHECK constraint. It does detect extra runtime DELETE or TRUNCATE, operator or PUBLIC SELECT, RLS or FORCE removed, an extra policy, a missing capability, an ownership change. The user will rely on it as the "did it work" receipt. | QA8 (five `todo`) |
| F4 | Important | Proposal "What stays afterwards" and "Evidence" | Granting capabilities to A bumps A's fence from 1 to 3 and adds two `authority_changed` audit rows for A. The proof label `OP1_PROOF_A_CHANGED` only checks A's `users` row. The existing `application-managed` baseline requires A fence revision 1 (application-managed/database.mjs:65) and zero capabilities, so after Operation 1 those packages refuse until re-pinned. The proposal says "the audit and fence changes they cause" without saying they are on A or that existing managed packages stop working. | QA3; code read |
| F5 | Minor | install.sql:13-32 | Preflight never checks athlete A's sessions. An active A session installs fine; its row is unchanged, the fence revision does not end sessions (only `enabled` does, sessionAuthority.mjs:22). | QA3 |
| F6 | Minor | install.sql:18-19 | Role check is attributes only. A reviewed role that is a member of another role passes. Both roles are NOINHERIT and NOLOGIN so no ambient access, but `SET ROLE` paths are not excluded. | QA4c |
| F7 | Minor | whole script | If a client drops `BEGIN` and keeps sending statements after an error, the preflight does not protect: DDL, ledger row 4, B user, bootstrap and mapping persisted in my probe. With `BEGIN` kept, a statement-by-statement run on one connection and any truncation leave nothing. | QA6a, QA6b, QA6c |
| F8 | Minor | operator procedure | After a failed batch the submitting session stays in an aborted open transaction (and holds the advisory lock) until it ends it or the 120 s timeouts fire. `COMMIT` or `ROLLBACK` ends it as a rollback. The proposal does not say this. | QA10 |
| F9 | Minor | rollback-0004.sql | After a rollback, B and the four capability rows remain, so `install.sql` is refused (`OP1_B_PRESENT` or `OP1_CAPABILITIES_PRESENT`). A second attempt needs a new package. Rollback is correctly refused once a profile row exists. | QA9 |
| F10 | Minor | package.test.mjs, helpers | The local owner is a superuser; staging `postgres` is not (it has BYPASSRLS per earlier records). Privilege and RLS behaviour for a non-superuser owner is untested. verify.sql sets no RLS context and relies on BYPASSRLS; it fails closed otherwise. `pg_stat_activity` visibility for the role-connected check also depends on stats privileges and would pass vacuously if hidden (both roles are NOLOGIN, so low risk). | read |
| F11 | Minor | preflight B and request-id checks | Negative checks are vacuous if their own constant is altered (QA7), but the unique constraints, the inserts and the proof still bind the same constants, and every positive constant tamper (database, user, version, three ledger rows, role names, A subject, issuer, A external, role, fence id) stopped the batch with nothing changed. Embedded migration text is `trimEnd()`ed, so "exact bytes" is true up to a trailing newline; the hash is of the full file and equals the ledger value. | QA7 |
| F12 | Minor | concurrency | Two simultaneous runs, and a second run waiting on the advisory lock while the first commits, both ended with exactly one install and the loser failing (`OP1_TABLE_EXISTS`). No blocking issue. | QA2 |

No blocking finding. COMMIT and ROLLBACK paths are clean; `SET LOCAL` and `set_config(..., true)` do not outlive the transaction; the advisory lock is transaction scoped; the runtime role gets only SELECT, INSERT, UPDATE with column grants revoked first.

## Proposal against the SQL, sentence by sentence

| Proposal statement | Matches? |
| --- | --- |
| Ledger is 1, 2, 3 with known checksums; no table; roles cannot log in, "no extra privilege"; nobody connected | Mostly. Role attributes only, no memberships or other grants (F6). |
| "stops unless staging looks exactly as the records say" | Overstated: no metadata digest, no default ACL check, no A session check (F1, F2, F5). |
| Athlete A bound with fence; nothing for B, no sessions, no capability rows | Yes (install.sql:21-32). |
| Migration 4 "exactly as reviewed", runtime gets SELECT, INSERT, UPDATE only; operator and public nothing | Yes for those three grantees; other grantees unchecked (F2). |
| Four capability rows for A and B | Yes (install.sql:94-96, proof 124-126). |
| "A unchanged" in the proof | Only A's users row (F4). |
| What stays: table, ledger row 4, B's rows, capability rows, audit and fence changes | Incomplete: omits that A's fence goes 1 to 3 and gets two audit rows, and that existing managed packages stop passing their baseline (F4). Also omits that capability rows cannot be removed without further fence and audit entries, and that install cannot be re-run after rollback (F9). |
| Failure: whole batch rolls back; lost connection then run verify.sql | True with the batch unchanged; add the aborted-session note and "if a client drops BEGIN" hazard (F7, F8). |
| "Same single COMMIT", 120 s, 30 s, 5 s limits | Yes (install.sql:5-9). |
| Evidence "8 checks, all pass" | Confirmed. |

## Not verified

Live staging state; whether the dashboard sends the file as one simple-query batch exactly as on 11 October (the structure matches the earlier install); the owner's connectivity; the `postgres` role's real attributes and any default ACLs on staging; how the dashboard treats a session after an error; non-superuser owner behaviour (F10).

## Conditions before the user is asked to approve

1. Add the application metadata digest check (from application-install/verify.sql, pinned `7248fa89...`) to the preflight, plus a `pg_default_acl` check for the owner (global and `imulab_private`).
2. Make the proof and verifier assert the exact `relacl` of `athlete_profiles` (owner plus runtime `arw` only), exact policy definition, trigger enabled state, and that no other role holds table or column privileges; regenerate, rerun both package tests, and update hashes in the proposal.
3. Correct the proposal: say A's fence rises to revision 3 with two audit rows, that existing managed and recovery packages need re-pinning (fence 1 and zero capabilities baselines), that rollback leaves B and capabilities and install is then not re-runnable, and that the verifier is read-only evidence for the listed checks only.
4. Add operator wording: submit as one batch with `BEGIN` intact; on any error run `ROLLBACK` before anything else; check `verify.sql` before reuse.
5. Optional: refuse when A has any session row; check role memberships.
6. Before the live run, read the actual `postgres` role attributes and `pg_default_acl` on staging (read-only) and attach them to the approval.

## Reproduce

From `imulab-backend` with `CORE04_TOOL_ROOT` and `CORE04_POSTGRES_BIN` set: `node --test --test-concurrency=1 ../tests/security/profile-operation1-qa/*.test.mjs`. A temporary `node_modules` symlink was used and removed.

## Re-verification, second pass

Reviewed `claude/integration` at `cbc7818` (merged cleanly, fast-forward). Install, verify and rollback hashes in `manifest.json` and the proposal equal `shasum` of the files (install `905670a6...`, verify `c0d71282...`, rollback unchanged, generator `1c567a24...`). Disposable local PostgreSQL only.

### Test results

| Run | Result |
| --- | --- |
| `profile-operation1/package.test.mjs` | 12 of 12 pass |
| `application-install/package.test.mjs` | 1 of 1 pass |
| My probes, one file at a time | install-boundaries 8/8, partial-and-tamper 4/4, verifier-and-rollback 8/8, aborted-session 1/1, new `second-pass` 17 tests: 6 pass, 0 fail, 11 `todo` |

### Did TL's edits weaken my probes?

I read the diff of `tests/security/profile-operation1-qa/`. The helper now captures the pristine restricted digest from the test database and builds the package against it. This is necessary (the staging pin cannot match a local owner) and I checked it is not circular: S1 shows the restricted digest equals the digest query copied from the reviewed install (`application-install/verify.sql`) on an unmodified database, and is unchanged by the operation while the unrestricted one changes. Removing my `todo` flags is correct because the cases now pass. QA3, QA4, QA9 changes follow the new behaviour. QA7 is weaker: it now asserts only single-use constants. That is defensible (altering one of several uses of A's identifier leaves the others), but it also shows the new A-session check, and the A and B identifiers inside it, are not repeated in the proof, so altering them alone makes that one check vacuous. The script is hash pinned, so this only matters if the file is edited. No edit hides a real failure.

### Per condition

| # | Condition | Verdict | Notes |
| --- | --- | --- | --- |
| 1 | Metadata digest and default-ACL check in the preflight | CLOSED WITH NOTE | Metadata drift (QA5b) and every default-ACL variant I tried (global, schema for the owner, schema for another role, to PUBLIC, revoke form) now stop the batch with nothing changed (S2); a default ACL in an unrelated schema is correctly ignored (S3). Settings such as DateStyle, extra_float_digits, bytea_output, search_path, standard_conforming_strings do not change the digests (S6). Note: the digest still cannot be compared with staging until the live run; a mismatch fails closed. Gaps in what the digest and the table digest cover are in N1 to N3. |
| 2 | Proof and verifier: exact ACL, table digest, both fences at 3, repeated metadata | CLOSED WITH NOTE | Previously undetected drift (policy replaced, disabled trigger, third role, column grant, dropped CHECK) is now detected (QA8, 8/8). A wrong pinned table digest rolls back at the proof (S4). Grant option, fillfactor and column-level grants to a third role are detected (S8). Blind spots remain in N2 and N3. The table digest was calibrated on a local superuser owner with the C locale; if staging renders any definition differently the proof fails closed and rolls back, costing the attempt but not safety. |
| 3 | Proposal rewritten | CLOSED WITH NOTE | Re-read sentence by sentence against the SQL: every claim matches (ledger, 7248fa89 digest, default privileges, A fence revision 1, no capabilities, no sessions, exact ACL, table digest, fences at 3, A moves 1 to 3 with two audit rows, earlier held run refuses, rollback leaves B and capabilities and install is not re-runnable). Two corrections needed: the evidence paragraph says my probes have "no outstanding known gaps", which is no longer true (N1 to N3); and it should not claim "all five conditions addressed" until this section is accepted. The default-ACL sentence says "for the owner globally or in the application schema"; the SQL is stricter (any role in the application schema), which is fine. |
| 4 | Operator rules in header and proposal | CLOSED | Header lines 5-6 of install.sql and the proposal state one batch, BEGIN and COMMIT intact, ROLLBACK on any error, then verify.sql. Matches QA6 and QA10. |
| 5 | Read-only privilege observation script and owner steps | CLOSED WITH NOTE | `profile-observe-privileges.sql` is read-only (BEGIN READ ONLY, SELECT, COMMIT) and reports owner attributes, all default ACLs, schema ACL, table grantees, bypass roles, memberships and event triggers. It does not report publications or rules (N1). |

### New findings

| # | Severity | Scenario | How reproduced |
| --- | --- | --- | --- |
| N1 | Minor | The metadata digest does not cover publications, rules, event triggers or table persistence. A `FOR ALL TABLES` or `FOR TABLES IN SCHEMA imulab_private` publication installs and the new table becomes published (count 1); a rule on `identity_capabilities` copies each capability insert elsewhere (4 copies); a `ddl_command_end` event trigger fires on the install (12 events). The observation script lists event triggers but not publications or rules, so the owner would not see two of the four. These need an owner-level actor to plant, so severity stays minor; suggest adding `pg_publication`/`pg_publication_rel`/`pg_publication_namespace`, `pg_rewrite` for the application schema and `pg_event_trigger` to the observation script, and to the preflight if cheap. | S7 (four `todo`) |
| N2 | Minor | `verify.sql` does not notice, after the install, the table switched to UNLOGGED, replica identity FULL, the table added to a publication, or a rule added to it (the table digest has no persistence, replident, publication or rule element). Grant option, storage parameters and column grants are noticed. | S8 (four `todo`, three pass) |
| N3 | Minor (note) | The staging pin `7248fa89...` and the table digest cannot be proven equal to live staging from here. S1 proves the restricted query equals the reviewed query on a pristine local database, which is the strongest local evidence available. | S1 |
| N4 | Minor | The QA7 relaxation (above) and proposal evidence wording (above). | diff |

No blocking or important finding remains. The three important findings F1 to F3 and the important omission F4 from the first pass are closed.

### Updated verdict: ACCEPT

The package may go to the user for approval once TL (a) corrects the two proposal sentences noted under condition 3 and (b) decides whether to add publications, rules and event triggers to the read-only owner observation (recommended, cheap) so that N1 is seen by the owner before the live run. N2 and N3 can be accepted as recorded. Still unverified: live staging state, the dashboard's behaviour, the owner's connectivity, and a non-superuser owner.
