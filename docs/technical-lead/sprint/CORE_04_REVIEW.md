# CORE-04 acceptance review

22 September 2026. **ACCEPTED** at source `4b09e458d6b66b40f492bb386977d5a1595d6aba`, merged into `codex/sprint-integration` at `0b8122f28eb5c8903d646fa1d880f4c52663bd3b`. TL applied the reviewed dependency/script patch at **`65374f62af7a62a5c00bafac171f338e123c8803`**, the exact combined-test snapshot. All three findings below are RESOLVED by the correction. Earlier failing evidence remains intact.

Acceptance covers the agreed PostgreSQL repository and migration foundation. The existing prototype routes are not yet cut over; that requires accepted CORE-05/06 and TL-owned awaited adapters, safe projections and error mapping. No managed identity, access-policy, vendor, commercial or production acceptance follows. **CORE-05 alone is now released** under CORE_05_RELEASE_NOTICE.md.

## Corrective review and acceptance evidence

| Gate | Independent evidence |
|---|---|
| CORE04-R1 | Each original malformed null/string revision and numeric-ID probe now rejects with SQLSTATE 23514; no history remains; valid legacy omission succeeds. Expanded SQL cases cover fractional/mismatched/boolean revisions and blank IDs. |
| CORE04-R2 | Distinct integration IDs create distinct canonical receipts; exact replay deduplicates. Changed fingerprints retain a minimal collision receipt in a fresh authorized transaction after clinical rollback. Caught errors cannot commit clinical changes; revoked retention fails closed. |
| CORE04-R3 | One durable group spans two distinct allocations, with exact totals/source/identity links. New-key replay returns original group/legs without another debit. Invalid totals, changed intent and insufficient capacity fail atomically. Concurrent target/overlap tests, expiry holds, restart and SQL privilege checks pass. |
| Backlog persistence/migration criteria | Real PostgreSQL restart, concurrent writes/deadlock/retry, uniqueness, stale revisions, corrupt/checksum history rejection, complete synthetic ID/history preservation, failed migration rollback, uncertain COMMIT and offline restore all pass. Prior JSON compatibility is explicitly read-only export; reverting to the unsafe JSON writer is not approved. |
| Ownership/SQL | All 15 source paths owned by CORE; both exact registered migrations reviewed centrally. Seven baseline/freeze digests each and 186 original ownership assignments unchanged. No migration/public-schema ownership expansion. |
| TL package patch | Exact pg 8.23.0 pin and explicit persistence script; 14 new lock entries match reviewed tooling versions/SRI; all existing entries unchanged. Offline install disables scripts; openPool resolves pinned pg. Embedded PostgreSQL remains external test tooling only. |

Candidate PostgreSQL suite: **33/33**. Final integration: **323/323 domain/shared/PostgreSQL results**, **33/33 QA contracts**, backend checks and new-module syntax checks pass. Independent TL probes also pass again on the final integration with its pinned driver. Client/QA/existing API source trees are unchanged from accepted preparation; existing client typecheck/lint evidence remains applicable, with 17 source warnings plus one generated warning and native checks outstanding.

Security was rerun and remains **NOT PASSED: 13 pass, 45 fail, 300 blocked**. Every original classification record is unchanged: A45 OPEN, B0, C10 RESOLVED_FIXTURE. No waiver or assertion suppression. The repository tests use synthetic authority callbacks and cannot satisfy CORE-05/06. B0 refers only to that classified set; the three new storage defects were independently tracked and fixed here.

Exact commands, raw logs, migration digests and provenance are retained in `evidence/core04-acceptance/summary.json`. QA summaries truthfully show dirty=true because unrelated untracked `docs/commercial/` existed before review; those files were left untouched and excluded. There were no tracked source/dependency differences from the tested commit. Both candidate and integration tests created and removed private disposable synthetic clusters with no TCP listener. Main remains `a6f4acf`; no cloud or real-store operation occurred.

The two accepted migrations are now immutable history. Future changes require a newly registered additive migration; never rewrite these accepted checksums. Host compatibility, managed Auth/schema bridge, managed logout/refresh, production recovery/PITR, actual credentials, operations ownership and deployment approval remain separate gates.

---

# Historical initial review

21 September 2026. Candidate **02c18568ec5b125913de437fb8dfa3582f55c3a7**, owner branch `codex/sprint-core-access`, base `ce3fffd`. **NEEDS FIX; not integrated.** TL-02 remains frozen 1.0.0. CORE-05/06 and TL CORE-07 remain held for predecessor acceptance; FE-02 still requires accepted CORE-07.

TL reviewed all 13 candidate paths, including both registered migrations. Ownership passes with mandatory TL SQL review; whitespace is clean. The code supplies a real PostgreSQL repository foundation and explicitly leaves existing synchronous application routes untouched. Those truthful scope limits are retained. The proposed shared package/lock change is deferred until a corrected candidate is accepted.

## Independent proof

TL independently ran the exact candidate's PostgreSQL suite: **22/22 Node results pass**, with zero failures/skips/todos. PostgreSQL 18.4 and pg 8.23.0 match the handoff. All three native executable SHA-256 hashes and both package version/resolved/SRI entries match the committed tooling record. The reviewed harness creates and removes a disposable local cluster, uses private Unix sockets, and touches synthetic data only. Shared memory required approved execution outside the sandbox. No cloud, managed provider, real data, external vendor or production operation occurred.

The passing suite covers migration ledger/rollback, real concurrency/deadlock/retry, IDs/history, context isolation, unknown COMMIT handling, restart and offline restore. These results do not supersede the additional failing contract probes below. Auth callbacks in the suite remain synthetic; A45 and the 300 blocked security cases are unchanged.

Raw suite, reproducible probe source, observed JSON and hashes are retained in `evidence/core04-review/`. To replay the probes, pin the identified CORE worktree to this exact candidate first; the archived script imports that absolute worktree. It never opens an existing application database. Future revisions require new evidence, not editing these observed outputs.

## Required corrections

### CORE04-R1 — reject malformed JSON identity/revision in SQL (P2)

`0002_legacy_records.sql:3` compares `data ->> 'id'` to the text key without requiring a JSON string. Line 18 casts an optional JSON revision and permits SQL UNKNOWN. Actual direct SQL accepted all three records:

- `{ id: "tl-null-revision", revision: null }` with row revision 1;
- `{ id: "tl-string-revision", revision: "1" }` with row revision 1;
- `{ id: 123 }` under text primary key `"123"`.

These values disagree with `validateRecord()` and the frozen positive-integer revision/string-ID contract. A cast or nullable CHECK is insufficient. Require a nonblank JSON string ID matching the row ID, and, when revision is present, a JSON numeric positive integer equal to the row revision. Keep the documented absent-revision legacy import default. Add direct-SQL negative tests for null/string/fractional/mismatched revisions and malformed IDs, plus valid numeric/omitted-revision controls. Verify no row/history/audit/receipt partially persists after rejection.

### CORE04-R2 — preserve the complete lab event identity (P1)

`0001_repository.sql:53` and `repository.mjs:160` store only `(environment, provider, event_id)`. Frozen `TL-02_RECONCILIATION.md:63` requires the lab event identity `(environment, integrationId, labId, operation, externalEventId)`.

The real-SQL probe submitted equal provider/event IDs and fingerprints for two distinct integration IDs: the first returned `duplicate: false`, the second incorrectly returned `duplicate: true`. The method ignores the missing identity components, so separate feeds/operations can suppress each other's event or produce a false fingerprint conflict.

Preserve the explicit canonical fields through the applicable API, SQL uniqueness and lookups. Use an explicitly scoped lab receipt API if necessary; do not encode several fields into an undocumented provider string or invent lab metadata for non-lab providers. Prove distinct integration, lab and operation identities are independent; an exact same-identity/same-body replay is a duplicate; same identity/different fingerprint is a retained collision/quarantine input without clinical mutation. Vendor authentication, comparison rules and live ingress remain LAB/TL gates.

### CORE04-R3 — represent reservation groups separately from allocation legs (P1)

`0001_repository.sql:90` puts one `allocation_id` directly on the reservation row and makes the target/benefit/beneficiary unique on that row. `repository.mjs:176` only reserves one allocation at a time. A real transaction using two valid allocations for one target fails `UNIQUE_CONFLICT` on the second leg.

Frozen `TL-02_FINAL_SEMANTICS.md:48–56` requires one unique group with the required total, status, resolution, expiry and revision, plus distinct allocation legs and source references. The current structure cannot preserve that agreed model. This is a schema compatibility blocker before these migrations become accepted immutable history.

Correct the storage primitives to maintain a unique group header and separate legs, with positive exact totals, source/environment/beneficiary/benefit linkage, deterministic locks, allocation capacity and atomic rollback. Provide a two-leg positive test, over-capacity/invalid-total rollback, and existing-target replay/conflict tests. Preserve the frozen reserved/consumed/released and clear/reconciliation_required vocabulary. **Do not implement commercial issuance policy, payment, consume/refund workflows, booking or provider activation under this correction.** COMMERCE remains the business authority; this is repository compatibility only.

## Ownership and next review

All three corrections were sent successfully to the registered CORE task. They require technical fixes, not a new user product decision. Keep changes in the existing CORE-owned persistence/test paths. The same two migration files may be corrected because they are still unaccepted and have run only in disposable tests; update their candidate checksums and evidence. No additional migration path or broad ownership grant is issued.

CORE supplies a corrective commit and exact real-PostgreSQL evidence. TL then rechecks these probes, transaction/recovery behavior, migration privileges and the shared dependency patch before deciding acceptance. No CORE-05 release follows the current passing 22-test suite alone. Main remains unchanged, production disabled, and live Symphony dispatch disabled.
