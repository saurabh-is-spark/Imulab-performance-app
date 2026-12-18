# Application-store staging inventory

10 October 2026. Read-only managed evidence, not installation or CORE-05 acceptance.

TL inspected the existing `imulab-staging` project `rmypuzdijophgopiyixy`
in Chrome's native accessibility interface. The extension session-naming call
timed out before tab enumeration; direct native access succeeded without a new
login, password, credential request or browser configuration change.

The inventory in `CORE05_APPLICATION_STAGING_PREFLIGHT.sql` was submitted as
one equivalent `jsonb_build_object` result within `BEGIN TRANSACTION READ ONLY`
and `COMMIT`, so all five metadata results were visible together. Query receipt:
`https://supabase.com/dashboard/project/rmypuzdijophgopiyixy/sql/bfb28cb8-1fdf-4cae-8a4e-81e55aa6ad63`.
No user, patient, session or credential rows were queried.

Exact returned result:

```json
{"roles":[],"tables":[],"schemas":[{"owner":"postgres","schema_acl":"{postgres=UC/postgres,supabase_auth_admin=U/postgres}","schema_name":"imulab_staging_session_claims"}],"database_name":"postgres","ledger_exists":false,"inspection_role":"postgres","server_version_num":170006}
```

This establishes PostgreSQL 17.6, no `imulab_private` schema or migration ledger,
and no proposed `imulab_session_runtime` or `imulab_identity_operator` roles.
The existing private hook schema is owned by postgres with Auth-service USAGE.
This inventory does not reverify hook activation, backup recovery, TLS connections,
role creation permission or runtime provider behavior.

## Supporting read-only configuration, 20:57 UTC

- Connect panel: direct host `db.rmypuzdijophgopiyixy.supabase.co`, port5432,
  database `postgres`, with IPv6 by default. Session pool host
  `aws-1-eu-central-1.pooler.supabase.com`, port5432, database `postgres`;
  the displayed owner wire login is `postgres.rmypuzdijophgopiyixy`.
  These are endpoint metadata, not tested owner or restricted-role connections.
- The panel reports the Data API disabled. It was not enabled.
- Scheduled-backup page lists a PHYSICAL backup at **10 October2026
  04:12:00 UTC**, plus daily preceding backups. No restore or new backup ran.
  This is availability evidence, not a recovery drill or an exact current restore
  point. Database backups exclude Storage objects; the application schema is
  currently absent. Installation must retain the existing hook/provider state.
- Database settings show Micro, shared pool size15 and maximum clients200.
  The TLS certificate link is
  `https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt`.
  SSL enforcement is OFF and no IP restrictions are configured. Neither setting
  was changed. Later application connections must still verify TLS/hostname/CA;
  this observation is not a waiver or evidence of a secure connection.
- No database password was read, reset or requested. No secret was revealed.

The SQL editor did not save its edited query before navigation. The URL above
identifies the observation tab, but should not be treated as a durable saved query.
The exact result above and tool output are the retained receipt.

A second catalog-only query checked postgres default privileges and existing DDL
event triggers. The exported non-secret result is preserved at
`evidence/core05-application-staging/installation-metadata-20261010.json`.
Default grants to anon/authenticated/service_role are scoped to `public` and
`storage`, with no global or `imulab_private` default ACL entry. The dashboard
operator has CREATEROLE. Existing provider DDL triggers are listed in that receipt;
their bodies were not inspected and no execution compatibility is inferred.
Managed installation must still verify final private-schema ACLs before commit.
No default privileges, triggers or provider-owned objects were changed.

## Bounded next work

CORE may prepare an exact installation package for this empty application store,
using the already accepted migrations and grants at `24075d0`. Allowed new paths:
`imulab-backend/test/core/sessions/application-install/` and its concise handoff.
No accepted runtime, schema, grants, package files or shared contracts may change.

Prefer a thin wrapper around the accepted migrator/grant functions, or a
deterministically produced SQL artifact whose equivalence is checked locally.
Do not hand-maintain a second implementation of the grants. Include preconditions,
exact source hashes, post-install metadata verification and failure containment.
Account for the existing provider-owned database objects without altering them.
The proposed restricted roles must start without usable credentials; private
credential provisioning and application activation are separate steps. No signup,
hook activation, synthetic account login, owner secret collection or managed SQL
execution is released by this local packaging grant.

Test only the distinct installation risk, on a disposable local database. Reuse
accepted store/lifecycle/provider results. Return a concrete package for existing
QA review and TL's exact managed approval request. Do not build another credential
launcher or add broad infrastructure. No new paid resources or services.
