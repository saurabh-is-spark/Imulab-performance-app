# CORE-04 candidate handoff

21 September 2026. Based on cleanly merged `ce3fffd`; TL-02 1.0.0 and selected platform binding apply. Exact migration ownership was registered at `3023de2022283ab5cf3999e141942b055cfc514c`. This is implementation/evidence for TL acceptance, not an acceptance or production-release claim. CORE-03/05/06 were not started. A45 remains open and the 300 QA cases remain blocked; the 117 normalized specifications are not counted as executed runtime tests.

Corrected after TL independently reviewed initial candidate `02c18568ec5b125913de437fb8dfa3582f55c3a7` and marked CORE04-R1/R2/R3 NEEDS FIX. Its passing 22-result suite missed genuine SQL type/coercion and frozen event/reservation compatibility defects. The corrective changes below supersede that candidate's affected schema/API/evidence; CORE-04 remains subject to TL acceptance. Neither original migration was accepted or applied outside disposable tests, so the same two registered files are corrected, not a third migration.

## Review corrections

- **R1:** `valid_record(jsonb,text,integer)` requires nonblank JSON string identity and, when supplied, numeric positive integral JSON revision matching the SQL row. Explicit CASE type checks reject SQL UNKNOWN/coercion bypasses. Direct SQL rejects null/string/boolean/object/array/fractional/nonpositive/mismatched revisions, numeric/null/blank IDs and malformed updates; numeric and absent-revision controls remain valid. Failed writes leave history/state unchanged.
- **R2:** `acceptEvent` now takes explicit `integrationId`, `labId`, `operation`, `externalEventId`, `requestFingerprint`; environment remains server context. Inbox uniqueness and reads use all five identity fields. Equal IDs across integrations/labs/operations/environments stay independent. A changed fingerprint makes the whole business attempt rollback-only, including when the callback catches the error. A fresh-authorized, separately idempotent SQL transaction retains immutable identity/original/incoming-fingerprint collision evidence and its audit, then returns `EVENT_CONFLICT`. Tests prove original receipt preservation, business/history rollback, deduplicated evidence and denial of retention under changed authority. This is minimal private collision evidence, not raw-payload quarantine/reprocessing or a vendor ingress workflow.
- **R3:** `reservation_targets` serializes absent/existing target identities before aggregate/allocation locks. `reservation_groups` preserves the canonical header/total/status/resolution/expiry/revision; `reservation_legs` preserves distinct allocation IDs, quantities and source references. Composite FKs bind environment/client/benefit/source. Deferred SQL checks enforce exact totals and locked capacity/validity/expiry, including direct SQL. New-key identical target intent returns the original complete group without another hold; changed total/benefit/client is `IDEMPOTENCY_CONFLICT` with `TARGET_RESERVATION_CONFLICT`. Two-leg success, reordered competing allocations, same-target/different-leg candidates, bad sums/sources, exhausted capacity, atomic rollback and actual restart pass. Unresolved expired groups stay reserved and retain capacity. Only initial reserve storage is implemented: no consume/release/refund/payment/issuance policy or domain activation.

Allocation storage now requires explicit `sourceReference`, `validFrom`, `validUntil`; reserve uses canonical group fields and `legs[]`, with declared `reservationTargetIds` plus every `allocationId` in transaction context. The old unaccepted one-leg `reserve`/provider-only `acceptEvent` signatures are not silently adapted. Runtime group UPDATE is limited to `revision`, needed for PostgreSQL row locking; status/resolution/expiry updates are not granted. Other scope/gates stay unchanged.

## Scope

Only `imulab-backend/src/persistence/**` and `imulab-backend/test/core/persistence/**` change. The two registered migrations retain mandatory TL SQL/schema review. No manifest/lock, router, shared store, auth handler, startup guard, runtime seed, provider-owned Auth schema or shared contract is edited. No real ignored store, real credential, athlete data, cloud account, vendor effect, paid resource or deployment was accessed/created.

The repository supplies transactional lab/user/consent storage, history and migration primitives, parameterized pg operations, deterministic fence/aggregate locks, optimistic revisions, bounded retries, idempotency, subject/event/issuance/reservation uniqueness, minimal append-only audit and leased inbox/outbox admission support. The production pool configuration requires explicit verified TLS and session pooling with max five; tests intentionally use an isolated local Unix socket. The complete API/security/rollback limitations are in `src/persistence/README.md`.

## Actual test evidence

`repository.test.mjs` plus `corrections.test.mjs` pass **33 Node test results** (31 proof groups plus two enclosing tests), zero failures/skips. The final corrected suites are repeated three times. They create real PostgreSQL databases, apply the actual SQL, use a non-owner runtime role and remove their disposable clusters after the run. No SQL engine mock or JSON substitute implements the repository.

- Concurrent migration locking; repeat application; changed checksum/history refusal; real failing DDL expansion atomically rolls back and can subsequently migrate correctly.
- All eight collections import transactionally; exact IDs, revisions, date precision, corrected/source fields, embedded history and revoked consent survive. Missing/bad source, credentials and orphan references fail without partial rows.
- Direct SQL malformed/credential writes, nonsequential revisions and history rewrite fail; composite parent/client linkage rejects cross-athlete parent records.
- Business rows, history, successful audit, idempotency receipt and outbox intent roll back together.
- Real competing expected-revision writes yield one winner and one stale conflict. A deterministic SERIALIZABLE conflict retries with fresh context. An actual two-backend deadlock retries after rollback. Persistent SQLSTATE failure stops at three attempts; uniqueness is not blindly retried.
- Exact idempotency scope, canonical request fingerprint conflict, current-authority denial, same-key concurrent replay with one callback execution, environment/actor/principal/operation separation.
- Immutable subject mapping and explicit five-field lab event deduplication/collision retention; allocation business issuance and reservation-group target uniqueness; positive exact leg totals, source identity and competing capacity reservations with one winner.
- Single-connection pool reuse clears actor/environment context; absent context cannot read/write; anonymous schema access and audit/history rewrites deny. Retained transaction objects cannot write after completion.
- Disabled authorization fences block admission/replay/publication; committed admission is not retroactively erased. These are SQL fence checks, not managed-session or full policy proofs.
- Missing database dependency/relation fails closed without reconstruction or JSON fallback.
- Expired admitted outbox work becomes reconciliation-required; increasing fences reject stale completion and do not permit blind resend.
- A transport fault injected **after actual SQL COMMIT** produces unknown outcome with no callback retry, then reconciles the durable receipt on a fresh connection. A fault **before COMMIT** rolls back and leaves no receipt/state; a real deferred-FK rejection is recognized as known rollback. Fault injection models missing transport acknowledgement; it is not a hosted-network chaos test.
- Actual `pg_ctl -m immediate` restart preserves committed rows/history/audit/receipts. Offline physical cluster copy/restore restores ledger and IDs/history and removes post-backup changes. The unchanged prototype reader reads only an explicitly exported disposable synthetic snapshot; prototype write rollback after cutover remains unsafe.
- Production configuration rejects missing TLS bindings, URL SSL overrides and wrong pooling mode.

Existing CORE-01/02 and TL shared-seam regressions also pass **30/30**. The first shared-seam attempt lacked worktree TypeScript dependencies; rerunning with the existing canonical checkout's TypeScript via read-only `NODE_PATH` passed without editing dependencies or either checkout. No unrelated full app/lint/release acceptance is claimed.

## Reproduce on this Mac

No PostgreSQL/Homebrew/Docker installation was initially present. npm DNS was sandbox-blocked, and PostgreSQL `initdb` required shared memory unavailable in the sandbox. Approved escalated execution resolved both. There is no remaining blocker for this local SQL proof. The harness binds **no TCP address**, only a mode-0700 Unix socket in a newly created private temporary directory; local trust authentication exists only inside that disposable directory. It never accepts an existing database/store connection or initializes a system user/service.

Tool source is the explicit public npm registry. `pg` is the selected node-postgres driver; the local PostgreSQL distribution is the embedded-postgres project's macOS binary package, **test tooling only**, not a production binary recommendation. Package install scripts were disabled; the package's inspected `scripts/hydrate-symlinks.js` was then run solely to restore its relative native-library symlinks. Binary reports PostgreSQL **18.4**, a universal arm64/x86_64 executable, with Node **v24.13.0**. Current managed PostgreSQL compatibility/patch policy remains a later infrastructure review.

```sh
npm install --prefix /private/tmp/imulab-core04-tools --ignore-scripts --no-audit --no-fund --save-exact pg@8.23.0 @embedded-postgres/darwin-arm64@18.4.0-beta.17 --registry=https://registry.npmjs.org --cache=/private/tmp/imulab-core04-npm-cache --fetch-retries=0
(cd /private/tmp/imulab-core04-tools/node_modules/@embedded-postgres/darwin-arm64 && node scripts/hydrate-symlinks.js)
CORE04_TOOL_ROOT=/private/tmp/imulab-core04-tools CORE04_POSTGRES_BIN=/private/tmp/imulab-core04-tools/node_modules/@embedded-postgres/darwin-arm64/native/bin node --test imulab-backend/test/core/persistence/*.test.mjs
NODE_PATH=/Users/christymarshall/Desktop/IMULAB_app/imulab-client/node_modules node --test imulab-backend/test/core/*.test.mjs docs/technical-lead/sprint/checks/core-integration.test.mjs
node /Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/check-ownership.mjs --owner CORE --base ce3fffd --head HEAD --worktree /Users/christymarshall/.codex/worktrees/99f4/IMULAB_app
```

On other hosts, provide explicit paths to an equivalently reviewed PostgreSQL installation and pg package; the harness has no auto-download, fallback or skip. Dependencies/binaries/cache remain outside Git under `/private/tmp`. The temporary package lock records exact resolved transitive dependencies; TL must generate/review the shared lock when applying its manifest change.

Observed transitive versions: pg-cloudflare 1.4.0, pg-connection-string 2.14.0, pg-int8 1.0.1, pg-pool 3.14.0, pg-protocol 1.16.0, pg-types 2.2.0, pgpass 1.0.5, postgres-array 2.0.0, postgres-bytea 1.0.1, postgres-date 1.0.7, postgres-interval 1.2.0, split2 4.2.0 and xtend 4.0.2. Preserve the temporary lock for exact replay; a later fresh npm resolution may select different transitive versions and must be reviewed/retested.

Pinned npm tarball SRI:

| Package | Registry tarball | SHA-512 integrity |
|---|---|---|
| pg 8.23.0 | `https://registry.npmjs.org/pg/-/pg-8.23.0.tgz` | `sha512-Ip2EQCngowJLGOfCwkFhPXU7/ljlhn6Rxlmy4XYfL2Y+vyRM59+8uR2xqRWKdYmbXmxCFOAmKxBuSUCdF34qLg==` |
| @embedded-postgres/darwin-arm64 18.4.0-beta.17 | `https://registry.npmjs.org/@embedded-postgres/darwin-arm64/-/darwin-arm64-18.4.0-beta.17.tgz` | `sha512-Kg1ZMNFzkVIJs3g4V2UYEc5X005km9rGinxFBH8R1sOU2Rblvz4pt2Uf93Pu8Rk273Ue9HIdrbMPpgUqwjUi0Q==` |

SHA-256 of local executable files:

| File | SHA-256 |
|---|---|
| postgres | `515d8e4c690ecd6ae86074eedd5d6d0ed50df434b3743274085b9692f1e923f9` |
| initdb | `b81069a19bcec5d2dd263f5c9bce2ce0b5075ae0f9b8a5c81b79f34bef503c39` |
| pg_ctl | `2c37317f9f606d9716e493d6765ff14f84d8df9b8c07eaa722431de16446f071` |

Ordered SQL SHA-256:

| Migration | SHA-256 |
|---|---|
| 0001_repository.sql | `34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926` |
| 0002_legacy_records.sql | `ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55` |

Checksums identify this candidate. After acceptance/applied execution, never edit historical SQL: register an additive migration through TL.

## TL integration requests and remaining gates

1. Review exactly the registered SQL paths/order, schema privileges, generic legacy record compatibility, locks and recovery boundary. The authoritative integration ownership checker recognizes both migrations; the CORE worktree need not merge changing shared work mid-implementation.
2. Review/apply `tl-package.patch` separately: exact `pg: 8.23.0` dependency and explicit `test:core:persistence` script. Regenerate the TL-owned lock in the integration checkout. Embedded PostgreSQL is local test tooling, not a backend dependency. `git apply --check` is the patch applicability check; this candidate does not apply it.
3. Keep router, `src/lab/db.mjs`, shared store and server untouched for this foundation. Their synchronous prototype call sites cannot be replaced by a Promise-valued compatibility shim. TL owns the later awaited repository adapters/route projection cutover with the domain owners and accepted CORE-05/06; no shared-store patch that would expose unverified actors is proposed. The module performs actual synthetic migration/storage proof, but live API persistence is not yet wired.
4. Supply CORE-05's real `refreshContext`/current-provider-session/bootstrap bindings, then CORE-06's resource/action policy and separate denial audit before protected reads/writes. Do not use the synthetic authority callbacks or legacy user/consent records as authority. The complete selected adapter (`reset/issueCredential/request/barrier/release/inspect/dispose`) is not implemented or falsely marked bound by this SQL suite.
5. Direct migration credentials, Supavisor session pool endpoints, verified CA/project bindings, least-privilege role provisioning, backup/PITR/object recovery, hosted compatibility and deployment approval remain external gates. No managed Auth schema check, Supabase logout/refresh proof, vendor idempotency guarantee, physical corruption injection or production recovery assurance is claimed.

Primary implementation references: [node-postgres transactions](https://node-postgres.com/features/transactions), [node-postgres SSL configuration](https://node-postgres.com/features/ssl), [PostgreSQL serialization failure handling](https://www.postgresql.org/docs/current/mvcc-serialization-failure-handling.html), and [embedded-postgres source](https://github.com/leinelissen/embedded-postgres). Local SQL tests, not those documents, establish the candidate's observed behavior.
