# CORE-05 independent local execution — NEEDS FIX

29 September 2026. Immutable candidate: **5a07ba0e421a177ee67712bdf4a21b2dcdcb1789**. QA design baseline: `c611bd46f92b30fc55f91d79c6eb7da9ae1b8211`. This is the execution companion to `CORE05_BRIDGE_INDEPENDENT_REVIEW.md`; that historical design document and its awaiting-candidate matrix remain unchanged.

**Decision: NEEDS FIX, not local acceptance.** QA reproduced two local validation defects. The managed non-superuser installer blocker is separate and remains unresolved. CORE owns corrections; QA changed no runtime, shared configuration, migration, adapter or TL-owned file.

## Results and provenance

- Independently executed original candidate session/persistence tests: **60 pass, 0 fail, 0 skipped**, with `--test-concurrency=1`. This is a rerun of CORE-authored tests, not 60 new QA cases. See `evidence/core05-bridge-5a07ba0/candidate-tests.log`.
- QA-authored adversarial probes: **6 pass, 2 NEEDS FIX**, expected process exit 1. See `evidence/core05-bridge-5a07ba0/independent.json` and `tests/security/core05-bridge-independent.mjs`.
- Source is an isolated `git archive`, not CORE's changing worktree. All **74** archived files under backend `src` and `test/core` match candidate Git blobs before and after independent execution. All four SQL hashes are recorded; 0001/0002/0003 match the immutable register, and candidate 0004 remains unaccepted.
- Tests use actual PostgreSQL **18.4**, Node **24.13.0**, pg **8.23.0**, embedded binary package **18.4.0-beta.17**, jose **6.2.12**, auth-js **2.117.1**, tslib **2.8.1**. JSON records tool-lock and executed QA-source SHA-256 hashes. `qaDirty: true` accurately records the new QA files before this evidence commit; the exact executed source hashes identify those files.
- Expired temporary packages were restored at the same pinned versions, without repository manifest changes or install scripts. Auth packages came from the offline cache; PostgreSQL tooling came from the previously approved public npm registry. The inspected hydration script restores **17 package-confined links**, all resolving after restoration. Package downloads are tooling recovery, not application/provider test traffic.
- Every QA cluster used an owner-only Unix socket and empty TCP listen address; all **8** independent cluster directories were removed. The Node transport guard blocks non-fixture sockets, fetch, HTTP(S), TLS and UDP. No non-fixture attempt occurred in the independent run. This is a Node harness guard, not a system-wide firewall.
- Original 25 September concurrent candidate run recorded **58 pass / 2 fail**: a physical-restore PostgreSQL restart failure and its enclosing test group. After tool restoration the bounded serial rerun passes that case and all 60 results. The original restart cause is not established; no runtime correction is claimed. An earlier sandbox `shmget` failure and resumed missing-package failure are environment/tool failures, not candidate results.

## Confirmed local defects

### QA-C05-01 — MAINTAIN is absent from effective authority checks

Priority: **P1**. On a healthy fixture, separately grant `MAINTAIN ON auth.sessions` to `imulab_session_bridge` and `core04_runtime`. In both variants, effective MAINTAIN is true and all four boundaries incorrectly accept: read-only body/catalog preflight, `migrate` revalidation, `grantRuntime`, and real authorized application work. The relation privilege lists in 0004 and runtime grant validation omit MAINTAIN. The approved bridge is three-column SELECT-only; runtime must not have provider-table authority.

Inside an explicit transaction, trusted administrator `SET LOCAL ROLE imulab_session_bridge` successfully takes `ACCESS EXCLUSIVE` on the synthetic Auth table. This demonstrates effective bridge authority, **not** an untrusted role-assumption path. An actual `core04_runtime` LOGIN has effective MAINTAIN but its same lock statement is denied because it lacks Auth schema USAGE. We do not claim a working runtime lock exploit. PostgreSQL documents MAINTAIN as enabling relation maintenance and locking: [privileges](https://www.postgresql.org/docs/18/ddl-priv.html), [LOCK](https://www.postgresql.org/docs/18/sql-lock.html).

Requested CORE correction: reject effective MAINTAIN and its grant option wherever the approved data allowlist excludes it, including direct/PUBLIC/inherited paths, without silently repairing grants. Extend regression coverage at the relevant validation boundaries. Only registered, unaccepted migration work may change; accepted SQL stays immutable.

### QA-C05-02 — Invoker guard configuration drift is not validated

Priority: **P2**. Independently apply each alteration to `imulab_private.assert_session_bridge(name)`: `RESET ALL`, `SET search_path = public, pg_catalog`, and `SET row_security = on`. All four boundaries above still accept. Restore the original definition between variants; positive controls succeed.

The Node validator checks `prosrc`; the SQL guard checks its owner, invoker flag and stability but not its own `proconfig`. Consequently configuration different from the reviewed registered helper is silently accepted. This is a reproduced metadata-validation defect, **not** proof that an untrusted runtime can ALTER the helper or exploit arbitrary code. Actual untrusted ALTER probes remain denied. CORE should validate exact security-relevant helper metadata against the reviewed definition before invoking it and preserve safe 503/rollback on drift.

For both failing probes, `stateUnchanged: false` follows an incorrectly accepted, otherwise legitimate authorized application transaction. It is not evidence of unauthorized row disclosure or a false provider-revocation tombstone. Each injected grant/configuration is restored before the next positive control; each fixture is destroyed.

## Bounded coverage and limits

| Area / design IDs | Independently observed outcome |
|---|---|
| Caller binding, actual LOGIN, ownership boundaries — BR-06/07/09/10 | PASS: unrelated non-superuser LOGIN with extra private USAGE/provider EXECUTE and spoofed context cannot invoke or rebind, even after real runtime EXECUTE removal. Extra guard grantee rejects. Runtime/anon/authenticated cannot assume bridge/operator, ALTER/DROP provider function or read Auth directly. |
| RLS/projection — BR-01/02 | PASS: healthy RLS and FORCE RLS; exact three-field matching projection; missing/wrong-subject/null pairs expose no unrelated row. Malformed identifier handling is not separately expanded here. |
| Effective/future grants — BR-03/05/08/12/15 | PASS for PUBLIC extra column, future PUBLIC table, null-ACL definer and ADMIN-only edge: four boundaries reject, durable state unchanged, recovery succeeds. MAINTAIN remains the explicit failed case. Not a universal inventory of managed creator/default/extension combinations. |
| Warm privilege loss — BR-13/14 | PASS: SELECT, Auth/private USAGE, provider EXECUTE and BYPASSRLS loss produce 503 on warm named prepared statements and fresh runtime logins; durable session/fence/audit/operation/outbox snapshot unchanged; restoration succeeds. |
| Temporary masking — BR-11 | PASS for safe conservative denial: synthetic runtime TEMP grant plus hostile temp `sessions`/search path triggers schema-inventory 42501, then same-connection application 503, unchanged durable state, restart/cleanup recovery. This does not prove successful authorization with temp objects. A different pooled connection may remain valid. No weakening of the guard is requested. |
| Installation observer — BR-16/18 | PASS: separate non-superuser observer with schema USAGE cannot see/call the function after original 0004 SQL completes but before commit, and cannot invoke after commit. No instrumentation inside the immutable SQL batch; this does not claim observation at every internal statement. |
| Installer/rollback/lifecycle — BR-17/18/19/20 | Original candidate tests rerun PASS: actual non-superuser installer rejection, injected install-stage rollback, real synthetic absence, activation/logout/cleanup failure/restart, retries and uncertain COMMIT. These are independently executed CORE tests, not newly authored QA proofs or managed-provider validation. |
| Immutability — BR-21 | PASS for exact candidate files, four recorded SQL hashes, original manifest/checksum/transaction tests and archive integrity. No deployed database or migration acceptance. |

The actual installer test uses `session_user=current_user=core05_installer`, NOSUPERUSER/CREATEROLE/BYPASSRLS/NOINHERIT. Its self-revoke leaves the bootstrap-granted edge `role=imulab_session_bridge`, `member=core05_installer`, `grantor=core04_migrator`, ADMIN=true/SET=false/INHERIT=false. Installation rejects with ACCESS_DENIED, leaving no private schema/function/ledger or newly granted provider read right; pre-existing membership is preserved. **PASS proves fail-closed rejection, not successful non-superuser installation.** Managed feasibility still needs separately approved operator/provider evidence.

## Reproduce

Use this QA commit and a fresh archive of the exact candidate, with the documented temporary tools:

```sh
archive=$(mktemp -d /private/tmp/imulab-qa-core05-5a07ba0.XXXXXX)
git archive 5a07ba0e421a177ee67712bdf4a21b2dcdcb1789 | tar -x -C "$archive"
export CORE04_TOOL_ROOT=/private/tmp/imulab-core04-tools
export CORE04_POSTGRES_BIN=$CORE04_TOOL_ROOT/node_modules/@embedded-postgres/darwin-arm64/native/bin
export CORE05_TOOL_ROOT=/private/tmp/imulab-core05-tools
node --import "$archive/imulab-backend/test/core/sessions/dependencies.mjs" \
  tests/security/core05-bridge-independent.mjs "$archive" /private/tmp/core05-qa-results.json
```

The independent command intentionally exits 1 on this candidate. Candidate suite command, from the archive, uses `NODE_OPTIONS=--import=<QA-root>/tests/security/core05-local-network-guard.mjs` and `node --import ./imulab-backend/test/core/sessions/dependencies.mjs --test --test-concurrency=1 imulab-backend/test/core/sessions/*.test.mjs imulab-backend/test/core/persistence/*.test.mjs`. PostgreSQL shared-memory execution requires the already approved local sandbox escalation. Do not substitute a managed database or provider credential.

## Unchanged release boundary

Canonical QA was not rerun: **A45 open, C10 resolved interim fixtures, 300 blocked; historical security 13 pass / 45 fail; QA-02 NOT PASSED**. No broader baseline, adapter binding, managed connection, runtime correction, push, deployment or acceptance occurred. CORE-05 acceptance, managed compatibility, dependent CORE-06/07 and FE-02, production and release holds remain. TL's separate 90+7 pass evidence is corroborating context, not a substitute for the two QA failures.
