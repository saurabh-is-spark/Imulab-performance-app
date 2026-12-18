# Managed session-claim hook review package

10 October 2026. **REVIEW CANDIDATE ONLY. No managed execution or activation
authorized.** Changes are confined to this directory on the existing isolated
branch, following `0efac8b`. No merge or integration edit.

## Binding direction

No substantive objection to TL's proposed D-02 replacement and narrow D-03
exception, subject to independent review and explicit adoption. Exact-token
current-session coupling, managed anchor/issuance visibility and real bounded
transport/pool behavior still need proof. This package changes neither frozen
binding and does not accept CORE-05 or release downstream work.

## Exact proposed objects

`install.sql` atomically creates only private schema
`imulab_staging_session_claims` and
`imulab_staging_session_claims.custom_access_token_hook(jsonb)`, owned by the
reviewed operator `postgres`. The function is SECURITY INVOKER with fixed
`pg_catalog` search path. It grants only schema USAGE and function EXECUTE to
the existing `supabase_auth_admin`; PUBLIC receives neither. No role, BYPASSRLS,
Auth grant, provider schema, existing email hook or global default is changed.

Only verified v2 subjects A `d9cba130-64e3-4a90-87c1-70a362e0b3d6` and B
`df80f9df-efc7-4500-99af-b558ce200f65` are accepted. All other users are denied.
The reviewed hook core reads only exact session id/user_id/created_at and adds
`imulab_session_started_ms`, rounded down, without changing standard claims.
Missing, null, non-finite, future, mismatched or conflicting sources/claims deny.
`jsonb_exists` avoids the SQL Editor JSON-question-mark issue reported by TL.

`preflight.sql` and `verify.sql` are read-only transactions. They check observed
role/source/index/default shapes, effective privileges, ownership and exact
function source/configuration. `rollback.sql` checks source/owner/dependencies
and drops only those two exact objects, atomically and without CASCADE.
Duplicate installation, unexpected objects or ACL drift fail, never auto-repair.

## Evidence and trust boundary

TL's actual read-only catalog at **10:20:03 UTC** confirms the pinned PostgreSQL
17.6/source shape and existing Auth `CREATEROLE`, NOINHERIT, LOGIN, NOSUPERUSER,
NOBYPASSRLS and NOCREATEDB. `postgres` already has create-role/database and bypass
authority; Auth owns the RLS-enabled/non-FORCE sessions table; superuser
`supabase_admin` owns `auth`. Source/evidence hashes are in `results.json`.
CORE read the saved evidence only, not the managed database.

Provider Auth, the reviewed owner/operator and PostgreSQL superusers are trusted
administrative authority, **not ordinary runtime**. They can change roles or
source and are outside what an owner-controlled function can defend against.
Actual PG17 tests confirm `pg_read_all_data`/`pg_write_all_data` have inherent
schema USAGE. The exact observed `supabase_etl_admin` and
`supabase_read_only_user` also retain existing read-all/schema USAGE, never new
CREATE or EXECUTE. Those four exact roles are exempted only from the USAGE-denial
scan, not CREATE or EXECUTE checks. Other non-super roles must not have membership
into owner/Auth/root/read-all/write-all roles, including NOINHERIT SET paths.
Ordinary runtime/client access and role assumption deny. Existing postgres
outbound memberships and public/storage-specific function defaults are preserved.
The two provider roles require observed LOGIN/INHERIT/BYPASSRLS, no SUPERUSER or
CREATEROLE, read-all membership and no write-all/owner/Auth/root membership.
Unexpected transitive members into them deny. No arbitrary read-all holder is
exempted. Supabase documents ETL as a Pipelines replication role and the read-only
role as the Dashboard SELECT identity with read-all authority:
[Postgres roles](https://supabase.com/docs/guides/database/postgres/roles),
[access control](https://supabase.com/docs/guides/platform/access-control).

### Actual failed managed preflight retained

TL executed the earlier read-only preflight, SHA-256
`0ce5c9157917bdf5ed515feb701facef62cc7bfb57150d29202137594bd3b113`, which failed
55000 before installation. Diagnosis returned precisely the two provider roles
above. `evidence/preflight-before-provider-role-review.sql` preserves those exact
SQL bytes and `evidence/managed-preflight-failure.json` preserves TL's result.
This was not an install attempt or managed mutation. The revised allowlist is
based on those exact observations and documented roles, not guessed privileges.
The revised preflight still needs its own managed result; local success is not
that result. Any further mismatch stops for review without global privilege repair.

## Proposed operator action, only after review and specific user approval

1. Outside SQL, verify the dashboard/project is **rmypuzdijophgopiyixy**, the
   environment is synthetic-only, v2 A/B mappings match pinned evidence, public
   signup and Data API are off, and the existing Send Email denial hook remains
   enabled and unchanged. Verify Custom Access Token hook is disabled/absent.
   Obtain approval for these exact pinned scripts and the activation below.
   Confirm provider's documented two-second Postgres hook budget and a reviewed
   execution window; local timings do not prove managed latency/visibility.
2. Verify all file SHA-256 pins in `results.json`; run `preflight.sql`. SQL cannot
   prove dashboard identity, approval, settings or fixture-only use. The required
   acknowledgement is an operator attestation, not independent proof of them.
3. In the **same SQL Editor submission** as the exact `install.sql`, prepend
   `SET imulab.session_claims_install_ack='rmypuzdijophgopiyixy:v2-reviewed';`
   and append `RESET imulab.session_claims_install_ack;`. Run `verify.sql` after
   successful install. On error, issue ROLLBACK and RESET; do not retry altered
   SQL, replace objects or repair defaults. The install's five-second statement
   and two-second lock limits are DDL limits, not the provider hook time budget.
4. Separately enable **Custom Access Token** using database function
   `imulab_staging_session_claims.custom_access_token_hook`. Do not alter Send
   Email. **Run `verify.sql` again immediately after activation**, because the
   dashboard may apply grants. Do not perform fixture issuance if verification
   fails; disable the token hook and stop for review of any changed objects.
   No login, refresh, MFA, password entry or managed comparison is performed or
   released by this package; TL must separately bound that verification run.
5. Before rollback, verify in the dashboard that Custom Access Token is
   **disabled**, while Send Email denial stays enabled. In the same submission
   as exact `rollback.sql`, prepend
   `SET imulab.session_claims_disabled_ack='rmypuzdijophgopiyixy:disabled-reviewed';`
   and append `RESET imulab.session_claims_disabled_ack;`. On error, ROLLBACK,
   RESET and stop: unexpected source/owner/ACL/dependencies require a new review,
   not CASCADE or deletion of unrelated objects. Rerun `preflight.sql` to check
   absence after success. Previously issued JWTs are not revoked by dropping a
   hook; any provider/session cleanup remains a separately approved operation.

## Local validation

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test --test-concurrency=1 imulab-backend/test/core/platform-e1/managed-hook-candidate/package.test.mjs
```

Final: **42/42 passed**, no failures/skips/cancellations, 4351.06575 ms, actual
PG17.6/pg8.23.0. This executes the four actual scripts, tests both allowed subjects
and unallowed callers/source cases, synthetic signed output, ACL/role denials,
precision, duplicates, changed owners/bodies/dependencies and defaults. An
injected post-CREATE grant forces full installer rollback. Catalog snapshots
confirm provider-shaped objects/defaults/memberships and the existing email-hook
fixture unchanged. Predefined/provider-role inherent USAGE was measured, not
assumed; both observed provider roles deny execution, escalation and drift.

Initial tests needed two assertion corrections: non-owner GRANT warns without
granting (now assert effective denial), and a DDL regex falsely matched a logical
`IF NOT EXISTS` guard. The corrected 37-test run passed; three additional source-
type/atomicity cases produced a 40-test pass. TL's actual preflight then required
the two-role reconciliation; the final 42 tests pass with those exact roles and
their drift/reachability cases. No broad baseline reruns.

The private 0700 Unix-socket cluster was stopped and removed after every run;
final helper-directory inventory is empty and test-process external network
attempts zero. Only the two linked public documentation pages were inspected.
No dependency installs, credentials, new agents, runtime/shared/frozen changes,
managed mutation, paid resources or deployment. Local fixtures do not prove
deployed provider issuance ordering, actual signed anchor stability or lifecycle
behavior; those remain concrete next verification gates after approval.
