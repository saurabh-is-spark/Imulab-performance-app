# CORE-05 provider-session bridge decision

**Local execution APPROVED — 25 September 2026.** The user explicitly approved
CORE's bounded implementation and testing in a disposable local database using
synthetic data, including the dedicated NOLOGIN `imulab_session_bridge` role with
BYPASSRLS, ownership only of the reviewed private session function and SELECT only
on `auth.sessions.id`, `user_id` and `created_at`. Runtime must retain no bypass
privilege and no ability to assume that role. This resolves the previous local
execution hold and its automatic-review rejection; it does not expand CORE-03.

**Managed Supabase role changes and deployment remain NOT APPROVED.** Existing
ownership, immutable migrations, frozen contracts and acceptance gates remain.
Dispatch uses the existing CORE specialist workflow, independent of Symphony.
TL independently reviews/tests the resulting candidate and reports its exact
commit, results and remaining managed requirements. Local success cannot establish
provider compatibility or CORE-05 acceptance.

TL's selected design remains option A below, based on containment candidate
`982ed71764f2bfbb48a523319a5cdc030db068a1`. Only the already described local
implementation and synthetic proof are released; no dependent ticket is released.

## Reason and contract boundary

The existing owner cannot see RLS-protected provider sessions. TL independently
verified the containment correction: 82 tests pass, all nine changed paths pass
ownership, and whitespace checks pass. It now fails without revoking valid
sessions, but deliberately cannot install against active provider RLS. The
candidate remains unintegrated pending a compatible implementation and managed
schema/logout/refresh evidence.

The frozen binding requires a narrow same-transaction check, reviewed function
owner privileges, no provider-owned schema changes/writes and no general Auth
access or owner/BYPASSRLS credentials for the application runtime. Option A
preserves those requirements. This decision supersedes only the migration
register's additional NOBYPASSRLS restriction on the dedicated function owner.
TL-02 remains 1.0.0; its immutable contract artifacts are unchanged.

[Supabase documents custom roles with BYPASSRLS](https://supabase.com/docs/guides/database/postgres/row-level-security#bypassing-row-level-security).
[PostgreSQL 17 documents the required role-creation authority](https://www.postgresql.org/docs/17/sql-createrole.html):
the operator needs CREATEROLE plus BYPASSRLS, or superuser authority. This supports
the design choice; it does not establish permissions or support in an uninspected
managed project. Actual server version and operator authority must be verified.
If unavailable, fail and return evidence to TL; no automatic alternative.

## Exact permitted privilege split

- `imulab_session_bridge`: NOLOGIN, NOSUPERUSER, NOCREATEDB, NOCREATEROLE,
  NOINHERIT, NOREPLICATION and BYPASSRLS; no password or issued login credential.
  It owns only `imulab_private.provider_session(uuid,uuid)`, never an Auth table,
  application relation, schema or database. It has no membership in other roles.
- Its data privileges are only schema USAGE and SELECT on `auth.sessions.id`,
  `user_id` and `created_at`, without grant option. No other provider/application
  data reads, writes or privileged callable path. Inspect effective PUBLIC and
  inherited/default privileges rather than checking explicit grants alone.
- The bridge remains private, read-only, fixed-search-path, parameterized and
  filtered by exact verified session/subject. Retain function-local
  `row_security=off`: loss of the selected owner's bypass must raise instead of
  silently filtering. Permission failures remain safe 503 with full rollback.
- Application runtime stays non-owner, non-superuser and NOBYPASSRLS, with no
  Auth-table access and only the reviewed bridge EXECUTE. No runtime/client/anon/
  authenticated or other untrusted role may SET ROLE to, administer membership
  of, or replace the bridge owner/function. NOLOGIN alone is insufficient.
  Any trusted operator membership needed for ownership transfer must be explicit,
  reviewed, isolated from runtime and removed when no longer required.
- BYPASSRLS applies wherever a role later obtains data access. Validate effective
  privileges, ownership and role paths during installation, runtime-grant setup
  and operator preflight; reject unexpected authority. Record the role/ACL/function
  inventory in managed acceptance and recheck it after schema/role upgrades.
  No broad role membership, provider-owner credential or service key fallback.

CORE may revise only the existing unaccepted 0004 candidate and existing
CORE-owned implementation/tests/runbooks as needed for these checks. It must
not CREATE/ALTER managed roles automatically during ordinary application startup
or silently widen existing grants. Synthetic operator setup may create the exact
role in a disposable database. Real role setup remains an explicit controlled
operator action in the separately approved environment. Accepted 0001/0002 and
the unchanged 0003 candidate stay byte-identical. Never rewrite an installed
ledger; a deployed prior 0004 would need a separately registered migration.

## Required next evidence

Use representative RLS-enabled provider fixtures by default. Prove valid and
missing/wrong-subject sessions under this exact role; first activation, logout,
refresh/tombstone and restart behavior; denied extra-column/other-table/write
access; denied runtime/client role escalation and function replacement; rejection
of excessive grants, unsafe attributes/membership or ownership; nondestructive
503 when SELECT/USAGE/EXECUTE/BYPASSRLS is lost; transactional migration failure.
Preserve existing retry and uncertain-commit tests. Supply one scoped candidate,
checksums, ownership results and the managed operator preflight, then stop.

No option-B provider policy change, identity redesign, shared router/provider/
package edit, CORE-06/07, FE-02, paid resource, deployment, real data or vendor
action is released. Managed Supabase positive/session-revocation/logout/refresh
proof remains mandatory before CORE-05 acceptance. TL remains integration owner.
