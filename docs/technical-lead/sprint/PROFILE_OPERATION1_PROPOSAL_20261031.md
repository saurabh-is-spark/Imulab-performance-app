# Operation 1 (database only): held proposal

31 October 2026, revised after independent QA (`docs/release/PROFILE_OPERATION1_QA_REVIEW_20261031.md`: first pass ACCEPT WITH CONDITIONS, second pass ACCEPT after the five conditions were fixed, then a small hardening for publications, rules and table storage settings that the same probes now cover). **HELD. Not approved, not executed.** No staging, provider or credential access has occurred. This follows the route and shape of the earlier reviewed install (`CORE05_APPLICATION_INSTALL_OPERATOR.md`): hash-pinned scripts submitted once in the existing postgres dashboard SQL session, then a separate read-only verifier. It is the first of the two operations agreed on 31 October; the profile run (Operation 2) is separate and later.

## What it would do, in plain words

Target: existing staging project `rmypuzdijophgopiyixy`, database `postgres`, owner `postgres`, PostgreSQL 17.6.

1. **Check first, change nothing unless everything matches.** The script stops and rolls back unless staging matches the records and the reviewed install: the migration ledger is versions 1, 2, 3 with the known checksums; there is no `athlete_profiles` table; the application metadata (roles and their memberships, schema ACL, functions, triggers, policies, columns, constraints, indexes of the application schema) hashes to the value the reviewed install pinned (`7248fa89...`); no default privileges exist for the owner globally or in the application schema; no publication covers all tables, the application schema or any application table, and no rewrite rule exists on an application table; the two application roles cannot log in, have no extra attribute and nobody is connected as them; athlete A is bound (`e1-app-client-a-v1`, provider subject `d9cba130-64e3-4a90-87c1-70a362e0b3d6`) with its fence at revision 1, no capabilities and no sessions; nothing exists yet for athlete B or for its approval and request ids.
2. **Add the profile table.** Migration 4 (`0004_athlete_profiles.sql`, SHA-256 `7d2733db47798b359886ae8f940263d9e4550ee798345df054ea5b1b02047692`) exactly as reviewed, with a fourth ledger row. The runtime role gets SELECT, INSERT and UPDATE on it and nothing else; the identity operator gets nothing; the public gets nothing. Row-level security limits each transaction to its own athlete's row.
3. **Set up athlete B in the application,** the same rows athlete A has: a user record `e1-app-client-b-v1`, an approval record, the mapping to B's provider account (`df80f9df-efc7-4500-99af-b558ce200f65`, recorded on 10 October as confirmed, unbanned, no sessions), and the principal with its fence and audit entry. These are written directly by the owner; the rehearsal shows they are identical to what the accepted operator bind code produces.
4. **Grant `profile.read` and `profile.write` to athletes A and B** (four capability rows).
5. **Prove the result inside the same transaction before the single COMMIT:** the ledger; the pre-existing application metadata is unchanged (same digest as before, with the new table and ledger row excluded); the new table's complete definition (columns, constraints, indexes, triggers, policy, security flags, logged status, replica identity, storage options, publications and rules) hashes to the pinned value (`3c3d816a34b1c1acc665b6576fee8b63dbc8f0964f5fcd7ab4a566de95f65dc5`); the table's ACL is exactly the owner's full rights plus the runtime role's SELECT, INSERT and UPDATE, with no other grantee and no column-level grants; B's rows; the capability set; both fences at revision 3; no sessions; A's user record unchanged.

## What it does not do

No provider or Auth change, no token hook change, no role login or password, no session, no athlete profile data, no application deployment, no hosted service, no spending, no real data, no production. It does not run the profile test; that is Operation 2.

## What changes for athlete A, and what stops working afterwards

- Athlete A's application-side authority fence moves from revision 1 to 3, with two audit entries (`authority_changed`), because A gains two capability rows. A's user record, binding and provider account are otherwise untouched.
- The earlier held CORE-05 application run (`CORE05_APPLICATION_PROPOSAL_20261029.md`, record `262a4eab-...`) requires A's fence at revision 1 and no capabilities, and is pinned to source before this work. It will refuse to run after Operation 1. It is superseded by the two-operation plan and should not be run once this operation has been approved.
- The earlier consumed approvals are unaffected.

## What stays afterwards (cannot be fully undone)

The `athlete_profiles` table and ledger row 4 (removable only while unused, see rollback); athlete B's user, approval, mapping, principal, fence and audit rows (immutable by design); the four capability rows (deletable by the owner later, but their audit entries and fence changes remain). Nobody can use any of this until Operation 2 or the phone window enables a runtime login and the hook.

## Artifacts

Directory `imulab-backend/test/core/sessions/profile-operation1/`, generated by `build-package.mjs` (SHA-256 `6cf8368194e57755b2fecaa15a08051e4695b017aac5a6f585c43f5741dc7621`):

| File | SHA-256 |
| --- | --- |
| `install.sql` | `95c1e1bd620a4c13106c9b94d1afbb9ba5030a86f58756a8ff4b1548045a95f4` |
| `verify.sql` (read only; repeats the in-script proof) | `0d2cb2502b7594bcb3d4b470c3713243147027c2a3bc2434e3d60a3b5662c37a` |
| `rollback-0004.sql` | `42677282b3873dfacb534b0b4062f9a77b66ee616c865e5d81e09cfb86bf3074` |

## How it would be run, if you approve

Before the run, complete the read-only observations in `OWNER_READONLY_OBSERVATIONS_20261031.md` (including step 5, which reports the owner role's attributes, default privileges, the roles that can touch the application tables and event triggers) and let me compare them with the records.

Operator rules: verify the project URL and the three hashes immediately beforehand. Submit `install.sql` **once, as one unchanged batch with its BEGIN and COMMIT intact**, in the postgres dashboard SQL session. Never submit selected fragments and never use an editor mode that drops the BEGIN or continues past an error. **If any error appears, run `ROLLBACK;` immediately** (a failed batch can leave the session in an aborted open transaction), then run `verify.sql` before doing anything else. After a clean run, run `verify.sql` and keep its output. The SQL editor's project label may say `main PRODUCTION`; the verified project is the isolated staging project, as in the earlier install. Limits inside the script: 120 second transaction, 30 second statement, 5 second lock wait.

## Failure and recovery

The batch is one transaction: any failed check or error rolls back everything, including the schema change. If the connection is lost around the COMMIT, run `verify.sql`: with the ledger at version 3 and no table nothing happened and the batch can be run again; a complete result means it succeeded. `rollback-0004.sql` removes migration 4 only while the table is empty and unused; it does not undo athlete B's binding or the capability rows, so after a rollback the same install cannot be run again (it would be refused because B and the capabilities exist) and a new reviewed package would be needed.

## Evidence so far

Local rehearsal on disposable PostgreSQL 17.6 (`package.test.mjs`, 14 checks, all pass, including the whole install, verifier and rollback run as a non-superuser owner shaped like staging's `postgres` role) plus the independent reviewer's own probes (`tests/security/profile-operation1-qa/`, 5 files, all pass; the one marked case, an event trigger, is an accepted risk described below): artifacts equal a fresh build; the generator rejects unsafe input; a staging-like database (migrations 1 to 3, the reviewed roles, athlete A bound) takes the install and the verifier agrees; the application metadata digest expression equals the reviewed install's expression and is unchanged by the operation; the table definition digest is pinned; the ACL equals what the accepted grant procedure produces; the runtime role can use only its own athlete's row and cannot delete or truncate; sixteen drift cases (metadata, policies, memberships, default privileges, sessions, fence, ledger, roles, table, B, capabilities, target) each stop the batch with nothing changed and a second run is refused; a failure after the checks rolls everything back; the verifier fails on eight kinds of quiet tampering (replaced policy, disabled trigger, extra reader, column grant, dropped constraint, unforced security, replaced function, removed capability); rollback works only while unused; athlete B's identity rows equal the accepted bind result; and the three read-only observation scripts run and report the expected facts. Deliberately weakening the generator makes the checks fail.

Accepted risk: a custom event trigger on DDL could run during the install. It cannot read data, and any privilege it granted would fail the exact-ACL and table-definition checks and roll the batch back. Step 5 of the owner observations lists the event triggers so they can be reviewed before the run.

Live read-only observations (31 October, run by the user in the staging dashboard, `EH-001_NETWORK_CAUSE_20261031.md`): the application state, the provider accounts for A and B, the privileges and role facts, and the application metadata digest all match the records. In particular the digest the install checks before changing anything computed on live staging as `7248fa89...`, identical to the pinned value, and the owner role is not a superuser and bypasses row-level security (the rehearsal was repeated for exactly that kind of owner).

Not verified: that the dashboard runs this batch exactly as it ran the earlier install (it was a similar single batch); live behaviour of the batch itself, which can only be seen by running it; behaviour of the Supabase platform roles (`supabase_admin`, `service_role`, `supabase_etl_admin`, `supabase_read_only_user`), which bypass row-level security or are superuser and hold no direct grants on the application tables. The network position of your Mac is a separate problem (see below) and does not affect this operation, which runs in the browser.

## Decisions for you, once re-verification and your observations are done

1. Approve or refuse the exact changes above, including that the earlier held run becomes unusable.
2. Choose when to run it, from the browser where you are signed in as the staging owner.
