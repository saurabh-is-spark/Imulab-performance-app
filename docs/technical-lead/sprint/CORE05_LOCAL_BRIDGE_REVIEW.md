# CORE-05 approved local bridge — independent review

25 September 2026. User approval covers the exact non-login, restricted
BYPASSRLS function-owner design in CORE_05_BRIDGE_DECISION.md, local implementation
and disposable synthetic PostgreSQL tests only. It excludes managed grants and
deployment. TL recorded that approval at `d6ff472d36333fcd4842a2baeb355c0c6fda9bc5`.

## Execution evidence

CORE started through its existing specialist task after approval merge `5b9e755`.
It has now submitted clean commit **`5a07ba0e421a177ee67712bdf4a21b2dcdcb1789`**.
The 15-file bridge change and all 23 CORE paths since the TL approval base pass
ownership. No shared package/router/provider/configuration change was made.

TL reviewed the committed SQL, privilege checks and installer sequence, then
executed an isolated `git archive` of that exact commit:

| Check | Result and limit |
|---|---|
| Candidate suite | 90/90 pass, zero failures/skips; 27 session groups, 33 persistence results, 30 existing CORE/shared regressions |
| Additional TL adversarial tests | 7/7 pass: unrelated PUBLIC data, privileged callable path, future defaults, indirect role assumption, PUBLIC schema CREATE, extra named bridge caller, lost BYPASSRLS |
| Backend check and package patch dry-run | Pass; dependency proposal remains unapplied |
| Ownership, whitespace, migration history | Pass; 0001/0002/0003 byte-identical; seven baseline and seven freeze hashes preserved |
| Independent QA | Subsequent 29 September execution found two defects in this original candidate; see correction below |
| Managed Supabase / whole CORE-05 | NOT ACCEPTED; no managed connection, grant or deployment run |

Evidence: `evidence/core05-bridge-local/tl-results.json`, candidate/independent logs
and independent probe source. Tests use synthetic-only disposable PostgreSQL18.4,
private Unix sockets with no TCP listener, Node24.13.0 and pg8.23.0. Synthetic Auth
transport/session-table doubles are distinct from actual provider compatibility.

TL found an extra-caller privilege gap before submission. CORE corrected it in
this commit: protected function metadata binds the approved runtime OID; caller
GUCs cannot establish authority, and extra EXECUTE grantees reject. Both the
candidate regression and TL's separate negative test pass. Runtime has no
BYPASSRLS, owner membership, direct Auth reads or function-replacement privilege.
Privilege outages produce 503 with unchanged durable session/business state.

A real non-superuser installer test reproduces a remaining limitation: after its
own REVOKE, the bootstrap-granted ADMIN-only bridge membership remains. The strict
final check rejects it and rolls back the whole pending installation. This is a
passing **negative** test, not a successful managed installation. Successful local
install controls use the disposable bootstrap superuser. The actual managed
server/operator/grantor arrangement must be inspected; do not infer that every
Supabase project has this exact arrangement or that provider cleanup is available.

QA's design review at `c611bd46f92b30fc55f91d79c6eb7da9ae1b8211` defines 21 probes.
It is integrated as `dbad9b2`; that preparation alone proves no runtime outcome.

## 29 September independent continuation — NEEDS FIX

The separate QA task was interrupted twice by account usage, after restoring
pinned tooling and preserving its independent harness. TL reviewed and executed
that QA-authored harness against immutable `5a07ba0`, then QA independently
reported matching findings. This is additional evidence beyond the earlier 90+7
passing checks; those passes did not cover these gaps.

1. **Excess MAINTAIN authority is not rejected.** An explicit MAINTAIN grant on
   `auth.sessions` to the bridge or runtime passes read-only preflight, migration
   revalidation, runtime-grant setup and an authorized application transaction.
   The bridge's effective-role probe obtains an ACCESS EXCLUSIVE lock. Runtime's
   independent LOGIN has the excessive privilege but its direct lock is denied
   by Auth schema permissions; no runtime locking exploit is claimed.
2. **Invoker guard configuration drift is not rejected.** RESET ALL, changed
   search_path or added row_security on `assert_session_bridge(name)` passes the
   same four validation boundaries. Exact body hashing does not validate this
   metadata. Require reviewed guard metadata before invoking altered guard code.

CORE was dispatched through its existing task to fix only those CORE-owned
checks and regressions, preserving migrations0001/0002/0003, strict installer
cleanup, runtime least privilege and all managed/dependent holds. No user decision
is required for these corrections within the approved local scope.

The third original harness failure was an expectation issue: on a connection
with a hostile temporary namespace, the bridge correctly denies42501 and the
application returns503 without durable session/business changes. Session cleanup
and restart restore positive access. A separate pooled connection can remain
valid. TL verified this directly and corrected only its copied evidence harness;
no product permission was weakened and QA-owned working files were untouched.
The classified baseline is **6 passing probe groups / 2 confirmed defects**.
Eight disposable clusters were removed and zero external transports occurred.
See `evidence/core05-bridge-recheck/` for original and classified output,
provenance and the parameterized TL replay of QA's preserved probes. Native test
library links needed repair before execution; the initial zero-cluster failures
were tooling errors, not additional product defects.

## 29 September correction — LOCAL REVIEW PASS

CORE authored the six-file correction in its existing specialist worktree. Its
handoff was interrupted by usage; TL reviewed and committed those owner-authored
files, without changing their implementation, as
**`dfc91087b7850244b5203e2448fd77091b2f2e6d`**. CORE's worktree is clean.
QA's five completed evidence files were independently reviewed and preserved as
`a66af7694fb44b6dc1262571a5cbac7010ea6b21`, integrated as
`1caf148ab43166bfed049d3ed57e43d1c0daaebd`. Their NEEDS FIX finding correctly
remains attached to the original 5a07ba0 candidate; it is not rewritten.

TL executed a fresh immutable archive of dfc9108:

- **92/92 candidate regression results pass**, no failures or skips, serial run.
- **8/8 independent probe groups pass** using the recorded TL adaptation of QA's
  probes, including both previously failing privilege/metadata cases. These are
  TL executions of QA-authored probes, not a new separate QA correction turn.
- Excess MAINTAIN is rejected at all four operator/application boundaries;
  direct/PUBLIC and maintenance-role paths are covered by candidate regressions.
  Altered guard metadata is rejected before guard/provider invocation. First and
  existing sessions fail safely, durable state stays unchanged, and explicit
  restoration recovers healthy behavior. No permission is silently repaired.
- Backend checks, package-proposal dry-run, six-path CORE ownership and whitespace
  pass. The unapplied dependency proposal remains unapplied. Accepted migrations
  0001/0002 and candidate0003 are byte-identical. Revised unaccepted0004 SHA-256:
  `46835bc6faa7f3b875bff98362f0f4fd63a488e78046c21deda2b7c5441863a3`.
- 75 archived source/test files match the Git commit before and after independent
  execution; all eight independent clusters are removed, with no TCP listener,
  managed connection or non-fixture transport attempt. Node guard is not a host
  firewall. Candidate provider transport/schema are synthetic doubles.

**QA-C05-01 and QA-C05-02 are resolved locally at dfc9108.** Local correction
review passes. Whole CORE-05, managed compatibility and downstream runtime remain
unaccepted. The successful controls use a disposable superuser installer; the
non-superuser ADMIN-edge test still proves safe rejection, not compatibility.

TL selects dfc9108 as the immutable candidate for the next **read-only managed
operator/schema compatibility assessment**. This does not authorize executing
0004, managed role/grant changes, public deployment or downstream tickets. Obtain
actual project/operator facts before presenting the smallest feasible managed
privilege action. The existing staging budget approval is retained.

The company Chrome inventory could not be read on 29 September: both the initial
request and one retry failed while loading the browser request-header policy,
before dashboard access. No alternate browser/control route was used to bypass
that restriction; no new resource, credential, privilege or charge was created.
Prior provider inventory remains historical. No user product decision is needed
to resolve this tool access failure.

Exact logs, replay source, provenance and correction summary are in
`evidence/core05-bridge-recheck/`. Canonical QA remains 13 pass / A45 fail / 300
blocked, with C10 resolved fixtures; these local results do not waive that gate.

## Requirements before this exact design can work in managed Supabase

These are necessary conditions to verify, not a claim that the selected project
already supports the candidate. No managed connection or change is made here.

1. Record the actual project/region/PostgreSQL version, schema and operator role.
   Supabase does not give its customer `postgres` role unrestricted superuser
   access. Local tests run under a superuser cannot prove a valid managed install
   procedure. [Supabase role limits](https://supabase.com/docs/guides/database/postgres/roles-superuser).
2. On the actual server version, verify the operator can create the exact role
   and assign BYPASSRLS, grant only the required schema/column rights and manage
   the application-owned private function. PostgreSQL 17 requires CREATEROLE to
   create a role and BYPASSRLS (or superuser) to assign that attribute.
   [CREATE ROLE](https://www.postgresql.org/docs/17/sql-createrole.html).
3. Verify the non-superuser ownership-transfer sequence. PostgreSQL requires the
   installer to be able to SET ROLE to the new function owner, and that owner to
   have CREATE on the function schema. Any temporary operator membership/CREATE
   grant must be explicit, transactional where possible, inaccessible from runtime
   and removed before runtime is enabled. A blanket ban on every temporary
   installer membership would conflict with that install path; it must not become
   a permanent runtime escalation path. [ALTER FUNCTION](https://www.postgresql.org/docs/17/sql-alterfunction.html).
4. Confirm actual `auth.sessions` column types and RLS behavior; preserve provider
   ownership/policies/schema. Only `id`, `user_id`, `created_at` may be read through
   the reviewed exact function. No provider table writes or service-role human
   login fallback. Supabase documents custom BYPASSRLS roles, but that documentation
   alone does not verify the actual ACL/schema/operator combination.
   [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security#bypassing-row-level-security).
5. Inventory effective privileges including PUBLIC/default grants, role membership
   in both directions, extra ownership, schema CREATE and privileged callable
   paths. Verify runtime cannot acquire/assume bridge or installer authority,
   replace the function, read Auth directly or expose it through client APIs.
   NOLOGIN/NOINHERIT alone do not rule out SET ROLE membership paths.
   [Role membership](https://www.postgresql.org/docs/17/role-membership.html).
6. Validate the final function definition, fixed search path, exact owner/ACL and
   fail-closed behavior. Exercise loss of SELECT/USAGE/EXECUTE/BYPASSRLS without
   false session revocation or partial durable state. Record exact migration and
   function hashes plus operator cleanup results. Do not rewrite installed history.
7. Use the approved isolated staging resource only after TL identifies the reviewed
   immutable verification candidate and the managed privilege action receives its
   separate authorization. Keep signup/mail disabled, synthetic identities only,
   and credentials in a verified operator secret store; record references only.
8. Independently exercise actual provider login, session validation, refresh,
   application and provider-only logout, stale credential reuse and outages, plus
   role/subject/environment isolation. Retain provider/server-version evidence and
   real positive controls before each denial group. Local provider doubles cannot
   satisfy this requirement.

If any required authority or security restriction cannot be satisfied on the
managed project, return a precise technical failure to TL. Do not weaken RLS,
broaden grants, change identity architecture or use privileged runtime credentials
as a fallback. CORE-05 remains unaccepted until managed proof passes. CORE-06/07,
FE-02 and dependent runtime keep their recorded prerequisite holds.

## Review disposition

The original 5a07ba0 candidate remains historically NEEDS FIX; the reviewed
correction dfc9108 resolves both identified local defects with 92+8 passing
independent executions. Candidate runtime remains on CORE's branch, unintegrated,
and whole CORE-05 is not accepted. Before managed installation, resolve the
non-superuser lifecycle, strict PUBLIC/default/callable compatibility and
password-absence metadata access described in CORE's preflight. No retained
ADMIN exception, broader runtime access or managed hardening is authorized.

No additional user decision is needed for the completed local tests. A concrete
managed privilege action will need separate authorization after its actual
operator capabilities and impact are known. Main, production, the frozen contract
and dependent-ticket holds remain unchanged.
