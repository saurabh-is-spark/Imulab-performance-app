# TL migration register

25 September: the user explicitly approved the bounded local CORE-05 dedicated
NOLOGIN/BYPASSRLS session-bridge implementation and synthetic disposable-database
tests. The prior local execution hold is resolved; the exact scope in
CORE_05_BRIDGE_DECISION.md applies. Managed Supabase role changes/deployment remain
unapproved. Runtime retains NOBYPASSRLS and no bridge-role assumption path.
CORE-03's canary scope remains separate and prohibits database implementation.

23 September 2026. This TL-owned index records exact migration paths, ordering and primary editors under OWNERSHIP_ENFORCEMENT.md. Path registration authorizes scoped implementation and disposable synthetic testing; it is not approval of unseen SQL, a migration execution against existing data, or ticket acceptance. Frozen contract: 1.0.0 at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`.

| Order | Exact path | Owner / ticket | Proposed scope | Status |
|---|---|---|---|---|
| 1 | `imulab-backend/src/persistence/migrations/0001_repository.sql` | CORE / CORE-04; mandatory TL review | Private application schema, transactional records/history, authorization fences, idempotency, audit, inbox/outbox and migration-ledger compatibility | ACCEPTED at 4b09e45 / integration 65374f6; immutable checksum below |
| 2 | `imulab-backend/src/persistence/migrations/0002_legacy_records.sql` | CORE / CORE-04; mandatory TL review | Lab/user/consent constraints and ID-preserving synthetic legacy import support; depends on 0001 | ACCEPTED at 4b09e45 / integration 65374f6; immutable checksum below |
| 3 | `imulab-backend/src/persistence/migrations/0003_trusted_sessions.sql` | CORE / CORE-05; mandatory TL review | Private application principals, verified roles/capabilities/assignments, existing immutable subject mapping, session expiry/tombstones/fences, explicit bootstrap and logout-cleanup records; follows 0002 | LOCAL CANDIDATE REVIEWED at 5a07ba0; byte-identical to prior 0003; managed acceptance held |
| 4 | `imulab-backend/src/persistence/migrations/0004_provider_session_bridge.sql` | CORE / CORE-05; mandatory TL review | Narrow read-only provider-session existence/subject/creation bridge; follows 0003 | LOCAL CANDIDATE REVIEWED at 5a07ba0; TL 90+7 checks pass; QA/managed gates held |

CORE proposed 0001/0002 from its registered task after clean synchronization to ce3fffd. On 23 September, after CORE-04 acceptance and synchronization to 5263a29, CORE proposed 0003/0004 for CORE-05. Only the four exact paths listed above are assigned; no broad migration prefix or shared-file authority is granted. The migration index and shared package/router/store wiring remain TL-owned. Any additional migration path or changed ordering needs an explicit update to this register before integration.

Before acceptance, CORE supplies the exact committed SQL and checksums, ownership output, tested PostgreSQL/pg versions and reproducible local tooling provenance, plus actual restart, concurrent-write, uniqueness, stale-revision, rollback, uncertain-commit, ledger/checksum and ID/history-preservation evidence. Test dependency failures and corruption without silent reset. TL reviews schema/privileges, migration locking/order and rollback compatibility alongside those results. Do not label CORE-04 accepted from path registration or SQL mocks.

All current execution is confined to disposable local PostgreSQL and synthetic fixtures, isolated from existing stores. Temporary binaries/dependencies are test tooling and are not committed. Do not import prototype passwords/tokens or inspect/migrate ignored athlete data. Existing-database execution, production, cloud provisioning and paid resources remain separately gated. CORE-05 is released after CORE-04 acceptance; CORE-06 remains held for CORE-05 acceptance. This index does not approve provider-owned Auth schema changes.

Initial 02c1856 was rejected on three independently reproduced cases. Correction 4b09e45 resolves all three; TL independently passed its 33 PostgreSQL results and additional probes, then 323 combined integration results at 65374f6. See CORE_04_REVIEW.md and evidence/core04-acceptance/. Both SQL files are now accepted and immutable; changes require a new narrowly registered additive migration. Execution remains disposable only, not existing-database approval.

| Accepted file | SHA-256 |
|---|---|
| 0001_repository.sql | `34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926` |
| 0002_legacy_records.sql | `ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55` |

## CORE-05 registration boundary — 23 September

The registered CORE task requested this exact pair before SQL authoring. 0003 implements only frozen identity/session persistence and its audit/cleanup facts; 0004 exposes only required `auth.sessions` id, user_id and created_at information through a narrowly scoped read-only function. Registration is permission to prepare additive CORE-owned SQL and local synthetic proofs, not a managed database connection, accepted migration, schema-compatibility claim or new business policy.

The bridge requires a fixed search path and reviewed NOLOGIN/non-superuser function owner with only the necessary column reads; runtime receives only appropriate execute authority. **24 September amendment:** `CORE_05_BRIDGE_DECISION.md` supersedes the prior NOBYPASSRLS requirement for this dedicated function owner only, selecting tightly constrained definer-only BYPASSRLS for local implementation. The API runtime remains NOBYPASSRLS with no role-escalation path or general Auth reads. The decision's exact attributes, privileges, ownership, checks and operator gates are mandatory; no managed role alteration is authorized by registration. Revoke PUBLIC/client/anon/authenticated invocation and generic Auth-table access; verify actual managed privileges/RLS before acceptance. No provider-owned table DDL, writes, other security bypass or provider emulation in production migrations is authorized. Local provider schema doubles belong only in disposable test setup. Incompatible/missing provider schema fails closed; never silently skip the bridge and report success. Operator privileges and bridge grants must be explicit, with rollback/ledger behavior tested. Application roles/assignments/tombstones likewise need explicit least privileges; do not let generic table grants expose authority mutation.

Preserve accepted 0001/0002 byte-for-byte. New migration checksums, exact privilege review, local SQL proofs and actual approved managed-project/session/logout/refresh evidence remain required for CORE-05 acceptance. CORE prepares a concrete access request before any managed connection. Shared package/config/router/store/transport and QA changes stay with their owners. CORE-06/07, FE-02, production and live Symphony remain held.

Registration validation: all 57 local Symphony orchestration tests pass. The disabled control example pins the updated ownership digest; enabled=false and released_tickets=[] remain unchanged. All seven baseline and seven frozen artifact hashes match, all 186 original assignments are unchanged, and only these two exact new assignments were added. No runtime file was changed.

## Narrow runtime manifest authorization — CORE-05

TL retains sole ownership of this authoritative migration register, registered paths/order and integration acceptance. `imulab-backend/src/persistence/migrate.mjs` remains CORE-owned implementation under the existing persistence prefix. For CORE-05 only, TL explicitly authorizes CORE to mirror the already registered four-file sequence in its `migrationFiles` array by appending exactly `0003_trusted_sessions.sql` and `0004_provider_session_bridge.sql`, in that order. This does not let CORE choose another migration path/order or edit the TL register, shared configuration, router/store or package files. The complete candidate implementation still requires TL review.

CORE may add an explicit through-version selector to `loadMigrations` solely for controlled migration jobs and disposable historical-version tests. Omission must load the full registered manifest; an explicit version selects only a valid contiguous registered prefix. Reject invalid/unknown/zero/out-of-range versions. Preserve checksum, ledger and advisory-lock validation; an existing ledger ahead of the selected prefix must fail, never downgrade or silently ignore applied migrations. CORE-04 v2 tests must request v2 explicitly; full CORE-05 proof must exercise all four migrations. Never infer a version from failed provider checks or fall back to v2 when the Auth bridge cannot be installed. Accepted 0001/0002 stay byte-identical.

This resolves CORE's index-ownership clarification without a shared-file ownership transfer. No SQL or runtime implementation is accepted by this authorization.

## 25 September local bridge candidate review

Exact candidate `5a07ba0e421a177ee67712bdf4a21b2dcdcb1789` passes TL local
regression/adversarial tests and path review. Revised unaccepted 0004 SHA-256:
`fb6b5cfac52876c9d2c83445fe7f822df71d5ac5fbf2a2c181ee7e9e1d6ea961`.
0003 remains `cb96f40eeb72db48548108bd4d49d0b16eccfe5f1b4670b36c6b24fa25588347`;
accepted 0001/0002 hashes above are unchanged. No installed ledger is rewritten.

See CORE05_LOCAL_BRIDGE_REVIEW.md. The actual non-superuser install rejects a
retained bootstrap ADMIN edge and rolls back; local superuser controls do not
prove managed feasibility. No managed migration/grant approval, runtime merge,
CORE-05 acceptance or downstream release follows from this local review.
