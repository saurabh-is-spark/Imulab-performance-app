# CORE-05 bridge: independent design review and execution plan

25 September 2026. **DESIGN REVIEW ONLY — CANDIDATE EXECUTION NOT STARTED.**

Authority: `CORE_05_BRIDGE_DECISION.md` and `MIGRATION_REGISTER.md` read directly from immutable `d6ff472d36333fcd4842a2baeb355c0c6fda9bc5`. QA branch base is `4357296ca25e857135300a9d38d2a95978690a8b`; this review does not merge a new runtime baseline. The historical containment migration/runbook at `982ed71764f2bfbb48a523319a5cdc030db068a1` was inspected only for context, not treated as the forthcoming candidate. No changing CORE worktree was read or tested.

The selected narrow NOLOGIN/BYPASSRLS definer design is compatible in principle with the approved boundary **only if its effective privileges and installation lifecycle are contained**. The following are concrete review risks and required proofs, not reproduced defects in an as-yet-unprovided candidate. Local success cannot establish managed Supabase compatibility or CORE-05/QA-02 acceptance.

## Review concerns

### BR-R1 — Effective access exceeds an explicit-grant inventory (high priority)

Audit the bridge's effective permissions across provider, application and other reachable non-system objects, not just `auth` relations or ACL entries naming the bridge. PUBLIC, table-wide grants, per-column grants, grant options, ownership, views and callable privileged routines are separate paths. Null ACL is not an empty ACL. Ordinary catalog/language visibility needs explicit classification, not a blanket rejection of every built-in or silent exclusion of all dangerous callable paths. PostgreSQL documents PUBLIC defaults, owner powers and ACL interpretation in its [privilege reference](https://www.postgresql.org/docs/17/ddl-priv.html).

Required proof: seeded excessive authority is rejected at install, runtime-grant setup and operator preflight; only the three allowed provider columns are readable, without delegation. Do not auto-revoke unrelated managed/provider permissions to make the inventory pass. Matrix: BR-03, 04, 05, 10, 12, 15.

### BR-R2 — NOLOGIN/NOINHERIT do not eliminate assumption or administration paths (high priority)

Check both directions: roles the bridge can reach and roles that can reach the bridge, its function/schema owner or a privileged operator. Include indirect paths and membership-specific SET/INHERIT/ADMIN options; a one-hop or named-runtime-only check is insufficient. ADMIN authority needs its own escalation test even when immediate SET is disabled. See PostgreSQL's [membership semantics](https://www.postgresql.org/docs/17/role-membership.html) and [role privilege inquiry functions](https://www.postgresql.org/docs/17/functions-info.html).

Required proof: fresh non-superuser runtime/client logins cannot assume, grant themselves, or acquire ownership-equivalent authority. An admin connection merely doing SET ROLE is not a faithful adversarial login: original login authority affects role switching. Temporary trusted installer membership must be named, isolated and removed. Matrix: BR-06, 07, 08, 09.

### BR-R3 — A private function can still be replaceable or call privileged code (high priority)

Check the exact `imulab_private.provider_session(uuid,uuid)` identity, owner, body, language, output, definer flag, function-local settings and dependencies. Check writable schemas, overloads and helper functions, not just schema qualification. Test hostile temporary objects and caller search paths. New functions normally receive PUBLIC EXECUTE, so privilege restriction must be atomic with creation. PostgreSQL's [SECURITY DEFINER guidance](https://www.postgresql.org/docs/17/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY) describes these hazards.

Required proof: neither runtime/client roles nor an indirect owner/member can replace/alter the bridge, create a competing callable path, or reach another data-reading/writing definer. No untrusted invocation window exists during installation. Matrix: BR-05, 09, 10, 11, 16.

### BR-R4 — Superuser installation can conceal a broken non-superuser transfer (high priority)

For ordinary ownership transfer, the installer must control the existing function, be able to SET ROLE to the new owner, and the new owner must temporarily have CREATE on the function schema. That transient authority conflicts with the final read-only role unless deliberately removed. See [ALTER FUNCTION ownership rules](https://www.postgresql.org/docs/17/sql-alterfunction.html).

The historical containment SQL transfers ownership before revoking PUBLIC EXECUTE. A SET-only, non-inheriting installer may need a different authorized execution order/context for that final revoke. Do not infer success from a superuser fixture or from CREATEROLE/BYPASSRLS attributes alone. Test an independently authenticated non-superuser installer, including a SET TRUE / INHERIT FALSE membership, final revocation authority, and failures between grant/transfer/revoke/ledger steps. No permanent CREATE, owner-admin path or unreviewed membership may remain. Matrix: BR-07, 16, 17, 18.

### BR-R5 — Lost privileges must not become durable provider revocation (high priority)

Use actual RLS-enabled, zero-policy synthetic provider rows as the default positive control; add FORCE RLS. Keep `row_security=off` so lost bypass cannot silently filter a still-valid row. PostgreSQL notes that this setting raises on filtering; it does not itself confer bypass. [Row-security reference](https://www.postgresql.org/docs/17/ddl-rowsecurity.html).

Drop SELECT, USAGE, EXECUTE and BYPASSRLS independently after an authorized request. Require safe 503 and rollback of activation/activity/fence/tombstone changes, not a 401 or `provider_revoked` tombstone. Retest with warm pooled/prepared sessions: schema-USAGE revocation alone is not a sufficient cached-lookup barrier. Restore the approved privilege and require the original valid session to work. SQL context GUC presence is not authenticated identity; inspect the verifier-to-transaction parameter binding separately. Matrix: BR-01, 02, 13, 14, 19, 20.

### BR-R6 — Current ACL success says nothing about future grant drift (high priority)

Inspect existing objects and creator-specific defaults, including global and per-schema defaults. Defaults affect later objects, and a per-schema revoke cannot subtract a global default grant. Test future objects created by the actual migration/provider-owner fixture roles, not just by the test administrator. [Default-privilege rules](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html).

Reject unsafe existing/future grants and changed owner/function metadata at the approved validation boundaries. Recheck after upgrades; do not imply continuous protection against an administrator changing authority after preflight. No new event-trigger system, managed-role repair or provider DDL is proposed. Matrix: BR-12, 15, 18, 21.

## Independent adversarial matrix

Machine-readable plan: `tests/security/fixtures/core05-bridge-review-matrix.json`. Every row is **AWAITING_IMMUTABLE_CANDIDATE**, not PASS, SKIP or a replacement for the existing access matrix.

| ID | Independent probe | Required result |
|---|---|---|
| BR-01 | Valid session under enabled RLS/zero policies and FORCE RLS | Exact session/subject/creation projection; no extra fields |
| BR-02 | Missing, wrong-subject, null and malformed IDs | No unrelated row; genuine absence remains distinct from permission outage |
| BR-03 | Extra provider column/table/view and application data via direct/PUBLIC grants | Reject excess; no additional data or grant option |
| BR-04 | Bridge writes, locks requiring write rights, sequence/control privileges | Denied; provider/application state unchanged |
| BR-05 | Reachable PUBLIC/granted privileged definer/helper path | Rejected by inventory; cannot gain data/write/admin authority |
| BR-06 | Direct/indirect SET and INHERIT paths both directions | Reject untrusted paths and bridge outbound membership |
| BR-07 | ADMIN-only/regrant path and installer membership cleanup | No untrusted administration; no residual installer membership |
| BR-08 | LOGIN/password/unsafe attributes/pre-existing ownership | Reject incompatible role without silently repairing it |
| BR-09 | Runtime/client ALTER, REPLACE, DROP, owner transfer, schema creation | Denied; exact bridge metadata/body unchanged |
| BR-10 | Runtime/client direct provider reads and bridge invocation through aliases/PUBLIC | Only runtime's reviewed EXECUTE allowed; no Auth-table access |
| BR-11 | Search-path/temp-object/overload masking | Exact reviewed function and qualified data source used |
| BR-12 | Effective existing ACLs and creator-specific default privileges | Reject unsafe authority, including null-default ACL pitfalls |
| BR-13 | Independent SELECT/USAGE/EXECUTE/BYPASSRLS loss | 503, no false revocation/mutation; recovery succeeds |
| BR-14 | Same privilege losses on warmed pool/prepared statements | Same safe result; no stale privilege/readiness fallback |
| BR-15 | Add future column/table/definer; grant/owner/membership drift | Validation fails until separately reviewed correction |
| BR-16 | Concurrent observer during migration; PUBLIC EXECUTE restriction | No committed untrusted callable window |
| BR-17 | Independently logged-in non-superuser installer, SET-only membership | Sufficient explicit authority completes scoped transfer and cleanup; missing authority fails cleanly |
| BR-18 | Faults at transfer/revoke/validation/ledger stages and retry | Transactional rollback; no partial ACL/function/ledger acceptance |
| BR-19 | First activation, application logout/cleanup failure, refresh/restart | Durable intended tombstones; no resurrection; outage is not revocation |
| BR-20 | Provider-only deletion versus wrong-subject bridge result | Real local absence denies; synthetic proof not managed compatibility |
| BR-21 | Registered migration immutability, v2/full manifest and checksums | 0001/0002/0003 unchanged; only permitted 0004 revision; no fallback/downgrade |

## Execution boundary and evidence contract

Wait for TL's immutable candidate SHA before code/privilege execution. Use its committed source in an isolated checkout, not CORE's working directory. Record source SHA, dependency/SQL checksums, PostgreSQL/pg versions, runtime/installer `session_user` and `current_user`, effective role/ACL/function inventory and exact probe results. CORE-04's recorded local version was PostgreSQL 18.4; design citations use PostgreSQL 17. Confirm the actual local version and relevant semantics rather than assuming either matches managed Supabase.

Use a dedicated disposable PostgreSQL cluster with a private Unix socket, no TCP listener, synthetic rows, separate fresh non-superuser logins and guaranteed cleanup. Roles are cluster-wide, so a shared existing cluster is not an acceptable mutation target. Operator-only fixtures may create/revoke synthetic grants and RLS settings inside that cluster. No SQL mocks count as proof. Do not serialize credentials, auth-row contents or DSNs; record boolean privileges, counts, SQLSTATE and sanitized receipts only.

Each negative begins with a permitted control on a fresh fixture. Runtime SQL assertions cannot run as an authenticated superuser. Permission failures roll back all business/session effects; any separately allowed denial audit must be distinguished from a false provider-revocation record. Ordinary privilege errors and schema incompatibility must not produce a successful migration ledger entry. Retain existing retry/uncertain-commit tests when executing the bounded candidate suite, without rerunning unrelated baselines now.

No code or privilege tests were executed for this review. Existing A45 failures, C10 resolved assertions and 300 blocked cases remain untouched; previously reported **13 pass/45 fail** is historical evidence, not a new run. Managed schema, real provider logout/refresh, later CORE-06/COACH work, QA adapter binding and ticket/security acceptance remain held.
