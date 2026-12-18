# Inactive CORE-05 application store package

10 October 2026. TL grant `25fe669` plus its explicit persistence-test compatibility
extension. Based on accepted provider `86a0938`, lifecycle `bc4b352` and earlier
authority/clock evidence. No managed installation or route/startup activation took
place. Independent QA of this package is pending.

## Delta and source assessment

- Adds registered application-only `src/persistence/migrations/0003_trusted_sessions.sql`.
  Reuses retained975adda identity/bootstrap/session constraints, immutable bindings,
  audit and fence triggers, and forced environment RLS. Adds unique cleanup-per-
  logout receipt and actual operator/request attribution for bootstrap audit.
  No Auth tables, provider bridge, security-definer function or credential receipt.
- `src/persistence/migrate.mjs` registers0003 and gives identity tables explicit
  permissions instead of generic future-table grants. Runtime gets principal/
  capability/assignment SELECT, session SELECT/INSERT plus only activity/revoke
  column UPDATE, and audit/cleanup INSERT. No approval access or identity-policy
  mutation. Subject mappings become runtime SELECT-only when identity is installed.
- `grantIdentityOperator(ownerPool,{role,environment,issuer})` grants only approval
  SELECT and bootstrap-required principal/mapping/fence/audit permissions. Restrictive
  role-specific policies bind environment and, where present, issuer. It cannot
  create approvals, modify principal roles/capabilities/assignments, read sessions,
  delete history or become runtime. Both grant paths reject unsafe attributes and
  memberships, remove schema CREATE and scrub prior table and column ACLs.
- `src/auth/operatorBootstrap.mjs` binds an existing approved immutable user/client/
  partner mapping; it cannot create users/approvals or accept caller-selected roles.
  Atomic trigger audit uses the actual database operator role and request UUID.
  Repeat binding reconciles the existing approval without duplicate activation
  audit. Valid job requests denied by approval/mapping constraints get a separate
  rejection audit; malformed requests are rejected before SQL. Bounded SQL/pool/
  total waits, three confirmed-conflict attempts and unknown-COMMIT containment
  apply. No provider operation occurs during bootstrap.
- `src/auth/sessionRuntime.mjs` composes the actual accepted provider, lifecycle,
  authority and their SQL clock. Source/project/issuer/exact accepted hook hash,
  database coordinates, role, budgets and explicit per-operation policies must
  agree. Pooler wire login is separate from database `current_user`, checked on
  every acquisition. Managed mode requires an explicit wire login and matching
  certificate-verifying TLS/CA metadata; local Unix socket mode is explicit test
  configuration. These wiring checks do not prove managed source identity or TLS
  deployment by themselves. Late acquisition may perform only the read-only role
  binding check before disposal, never bootstrap work.
- No domain policy is invented: unsupported operations deny, an empty policy map
  denies all business operations, and the only supplied allow policy lives in the
  synthetic test. CORE-06/resource/AAL/replay policy remains separately gated.
- `test/core/persistence/postgres.mjs` defaults to the full manifest but accepts a
  validated explicit historical prefix. `sessions/authority-fixture.mjs` selects
  unchanged0001/0002 before its representative fixture tables; it no longer drops
  production-shaped identity tables or pretends to prove0003. Repository evolution
  expectations move to version3, and mapping uniqueness now uses controlled setup
  while explicitly asserting runtime `bindSubject` denial.

Other changed test files: `test/core/sessions/store-fixture.mjs`,
`test/core/sessions/sessionStore.test.mjs`, `test/core/persistence/repository.test.mjs`,
and this handoff. All paths in this section are under `imulab-backend/`.
Accepted provider/authority/private-helper/lifecycle/clock/repository implementations,
package files and0001/0002 SQL are byte-unchanged.

### Intentional caller incompatibility

After0003 and refreshed grants, `repository.withTransaction(...tx.bindSubject(...))`
using runtime credentials returns `ACCESS_DENIED`. Binding must use the preapproved
operator job; do not restore INSERT for compatibility. Source search found only
the method definition, not an active source caller. The existing repository test
now records this boundary. Old two-migration runners also refuse a version3 ledger;
do not change stored checksums or rerun a stale migration manifest.

## Execution

Final store run: **22 results passed (21 leaves plus parent)**, zero failures/skips/
cancellations, **3,741.212667 ms**. Actual PostgreSQL17.6/pg8.23.0, pinned local tools,
actual registered schema, actual jose/provider/clock/lifecycle/authority composition,
synthetic signatures and transport. Includes upgrade preservation, permissions/RLS,
bootstrap audit atomicity/isolation, current-policy denial, restart/refresh/logout
containment, immutable expiry, source/wire-user/role mismatches, retry cap, SQL/pool
timeouts and unknown bootstrap COMMIT. Every leaf checks remaining transactions;
the store and historical-prefix fixture clusters/sockets were removed, with zero
external network attempts. No managed TLS/provider behavior is claimed.

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin node --test imulab-backend/test/core/sessions/sessionStore.test.mjs
```

History: initial15-result run failed one leaf plus parent because conflict setup
referenced a nonexistent user; using an existing different user corrected the
fixture. Subsequent19,21 and final22-result expansions passed. The historical
fixture initially replaced identity tables; TL's compatibility extension replaced
that intermediate approach with the explicit migration prefix before final tests.

A persistence compatibility command intended to select four affected leaves
matched the parent test, so Node also ran the entire repository suite: **22 results
passed (21 leaves plus parent), zero failures/skips, 6,334.987875 ms**. This broader
execution was accidental, was disclosed and was not repeated. It additionally
covered actual restore/restart and earlier domain constraints; it is not a new
canonical baseline or managed acceptance. No unchanged auth/provider component
suite was rerun. Execution provenance is chat tool output, not a separate raw log.

## Tested hashes

| Path under `imulab-backend/` | SHA-256 |
| --- | --- |
| `src/persistence/migrations/0003_trusted_sessions.sql` | `7d18406f61131212749aabb422457c10b00fc1452409c6790fc5cd0e6ff7f121` |
| `src/persistence/migrate.mjs` | `2e008fd40266b955ea09737aec9092c050fbbe8f16ff0db547b466956dc05642` |
| `src/auth/sessionRuntime.mjs` | `2048fba895392ebcf47bd3e12b072b9f5db824ea6515ecd335275c7ef3def504` |
| `src/auth/operatorBootstrap.mjs` | `a68ce9a4fcf6d211be1b386b6dbe8d530d138a4882406146f200de2489f67658` |
| `test/core/sessions/store-fixture.mjs` | `56ab81435989df7f8bf647f9d207d13c56c1893110977d4004c305bb2bd2051f` |
| `test/core/sessions/sessionStore.test.mjs` | `a931b3583b28214859ed99041442ba9eaa950dbd17d4f9931ab48a503a06f56b` |
| `test/core/sessions/authority-fixture.mjs` | `b81cf34aaabf9b002f71a20fee741b8a92aacac121f414e1768e3c092a443331` |
| `test/core/persistence/postgres.mjs` | `961189011efd62c26bc0054c345b746196e02ee666cfa157a45de4a51a8da9f7` |
| `test/core/persistence/repository.test.mjs` | `86c7894e764f05505ab9d4687cb562065945dceb69b73350e2014e08cdf2313b` |

Unchanged0001: `34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926`.
Unchanged0002: `ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55`.

## Exact managed installation proposal — NOT executed

1. Obtain separate TL approval for installation, a reviewed backup/restore point,
   change window, exact target/environment, and the schema-owning direct migration
   connection. Inspect `SHOW server_version_num`, ledger, schema owners and ACLs.
   Require PostgreSQL17-compatible `transaction_timeout` and the accepted clock
   queries. Stop on unexpected tables, preexisting0003, checksum/version drift,
   unreviewed grants or unsupported server behavior; never reset or rewrite history.
2. Have the authorized database administrator create or review two distinct login
   roles. Proposed names below need approval; passwords are provisioned through the
   approved secret channel, not SQL snippets, source or this handoff:

   ```sql
   CREATE ROLE imulab_session_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
   CREATE ROLE imulab_identity_operator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
   ```

   Neither role may own the schema, have memberships, assume the other role/owner,
   or be granted to exposed API roles. Confirm the private schema is unexposed and
   anon/authenticated/PUBLIC have no application-table access. Do not alter Auth
   tables, Auth-owned privileges or provider roles/functions.
3. With the reviewed owner pool and this exact candidate, execute only:

   ```js
   await migrate(ownerPool);
   await grantRuntime(ownerPool, "imulab_session_runtime");
   await grantIdentityOperator(ownerPool, {
     role: "imulab_identity_operator", environment: approvedEnvironment, issuer: approvedIssuer,
   });
   ```

   `migrate` applies only missing registered0001/0002/0003 in the locked transaction.
   For an accepted version2 store it applies only0003. Verify the exact hashes and
   role/table/column/RLS results before admitting runtime traffic.
4. Import no credentials. Through a separately reviewed owner/import operation,
   retain existing internal user IDs and insert only explicitly approved rows in
   `identity_bootstraps(environment,id,subject_id,issuer,external_subject,client_id,
   partner_id,role,approved_by,approved_at)`. Bind parameter values from the signed-
   off identity/client/partner approval receipt, never email matching or signup
   metadata. Operator cannot write this approval table.
5. Construct separate runtime/operator `pg` pools using reviewed certificate-
   verified connections (runtime: session pooling, max5/process). Supply exact
   wire `connectionUser` separately from database role: pooler login need not be
   identical to `current_user`. Construct `createOperatorBootstrap({pool:operatorPool,
   source:approvedSource,operatorRole:"imulab_identity_operator",connectionUser:
   approvedOperatorLogin,budgets:approvedOperatorBudgets})`; explicitly call
   `.bind({approvalId,requestId})` and inspect durable mapping/audit. No startup bind.
   Reconcile unknown COMMIT from durable state before any further mutation.
6. Only after independent release approval, construct `createSessionRuntime` with
   `pool`, `runtimeRole`, explicit `connectionUser`, `source`, `provider`, `budgets`
   and approved `policies`. Source requires managed mode, host/port/database/CA,
   environment/project/issuer and exact hook digest
   `52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046`.
   Provider and authority budgets remain explicit and consistent. Keep policies
   empty and routes/startup unwired until CORE-06 and the separate transport/route
   release; never substitute the synthetic-read fixture policy.
7. Stage any later managed application proof under its own authorization, reusing
   run7/8/13 evidence. This proposal does not enable the hook or call Supabase.
   On rollback, disable new composition and retain0003/history/tombstones. Use an
   approved restore/forward-repair plan for data/schema recovery; do not delete
   revocations or pretend a two-version migration runner accepts the new ledger.

## Inputs still required

Independent QA and managed installation/release approval; exact reviewed target,
environment, direct and session-pool endpoints/database/CA, actual server feature
support, owner/runtime/operator roles and secret references; approved public-key
provider configuration and source-hook/clock binding evidence; reviewed request/
pool/SQL/Auth/JWKS budgets; real existing-user identity/client/partner approval
receipts and operator process; CORE-06 operation/resource/AAL/replay policies and
separate DTO/error/route/startup release. No private input or secret value is stored
here. No focused test failure remains; these are actual deployment/access gates,
not authority to create resources or begin another observation schedule.
