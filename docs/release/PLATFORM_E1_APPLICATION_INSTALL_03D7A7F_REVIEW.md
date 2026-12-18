# QA: application installation proposal

10 October 2026. **ACCEPTED as the exact installation proposal; no concrete blocking finding in the submitted package.** Candidate `03d7a7f5a4c5072f07cfa093f7862a2842f15590`, parent/accepted application source `24075d00c8d10b298924a8ea3c3273edfbb817df` (QA `e46425a`). Reviewed against TL grant `5a1771f3fe1c254ac7756e7e8e8f5343e0ae8f8d` and committed target metadata `346651c8cf08a4d6a3e4059f75ee9df026e80fe9`. This disposition is not permission to execute managed SQL or evidence that installation has occurred.

## Exact package and source relationship

Only six new files under `imulab-backend/test/core/sessions/application-install/` change. All six match immutable Git and the clean CORE worktree. Accepted runtime, migrations, grants, package/lock and other source remain byte-unchanged. Independently checked all five manifest source hashes against both the accepted commit and current files; each of0001/0002/0003 occurs exactly once in the installer with only the builder's outer whitespace/final-semicolon normalization, and each exact source checksum appears in its ledger INSERT.

| Package file | SHA-256 |
| --- | --- |
| `install.sql` | `6bb4f38786c9b988ff76f22126170807651c029fed4aaa7865002b9cb2bf5a1f` |
| `verify.sql` | `f284c746688f9535fb4bbf6c152764f558458435af4497e227a4b72f35ce8d37` |
| `manifest.json` | `acbfb428ac7f7a319dcc4e91c25a06ecfff0ab83a41dc77993c20215925bcdd3` |
| `build-package.mjs` | `4c57509cc2fa6c6460b3b07940d5442ca1c02f2cb5b0131db454e43758a95018` |
| `package.test.mjs` | `113d4e8fb37513cab952f4c8a3075f8708e20d90aeca572195a67cd0b5b02539` |
| `HANDOFF.md` | `5aa5517920b13e443af7d3e29e49f973d8b90e973d6fb5f61d45a116060e020b` |

The install/verify digests match the manifest. Both artifacts require application metadata SHA-256 `7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b`. This is the expected local catalog baseline, not a newly observed managed result.

`build-package.mjs:101` requires a private disposable local socket, checks the accepted source hashes, then invokes the actual accepted migrator and both grant functions. It records successful statements with bounded parameter serialization; it does not hand-maintain another grant implementation. The reviewed adaptations are an outer SERIALIZABLE transaction, three savepoints instead of helper commits, transaction-scoped advisory locking using the same key and deterministic table iteration. Generation always rolls back. The emitted SQL does not replay helper JavaScript decisions: the empty-target checks, fixed restricted role creation and exact final catalog digest constrain the recorded successful branch. This package is therefore for the specified empty store only, not an arbitrary upgrade or grant-repair tool.

## Safety assessment

- **Preconditions and target:** `install.sql:11` requires database/role `postgres`, PostgreSQL170006 and role-creation authority, exact existing hook-schema owner/ACL, no unreviewed global postgres default ACL and absence of the application schema and both proposed roles. Installer limits are explicit: transaction120s, statement30s, lock5s, idle120s. The project reference in SQL/receipt is a constant, not proof of project identity; the operator must independently verify the existing dashboard target `imulab-staging` / `rmypuzdijophgopiyixy` before any separately approved execution.
- **No activation or credentials:** both new roles are NOLOGIN, PASSWORD NULL, non-superuser, non-createdb/createrole, non-inheriting, non-replication and non-BYPASSRLS. No password is read, generated or installed. There is no LOGIN enablement, bootstrap/import, hook activation, signup/provider request, route/startup wiring or application data seed. The only directly executed application INSERTs populate the migration ledger; retained trigger/function bodies are definitions, not bootstrap execution.
- **Grant containment:** all emitted positive grants target only `imulab_private` and the two new restricted roles. The accepted runtime table/column limits and operator staging/issuer restrictive policies are retained. No positive grant reaches provider objects, PUBLIC, anon/authenticated/service_role or an exposed API role; the retained migrations revoke application access from PUBLIC and known API roles. Unexpected memberships and private-schema/table/column/function ACLs are included in final metadata verification. Administrative postgres membership in newly created roles is intentionally allowed; other members and memberships held by either restricted role are not.
- **Atomicity and drift:** one final COMMIT follows all roles, schema, ledger, grants, snapshot comparison and exact catalog proof. The proof covers role attributes/config, unexpected membership, schema ownership/ACL, ledger names/checksums, relations/RLS, columns/defaults/ACLs, constraints/indexes, functions, triggers and policies. Unexpected private grants or schema changes fail before COMMIT. The receipt preceding COMMIT proves only that metadata passed inside the transaction, not that the transaction committed.
- **Failure and unknown outcome:** the handoff correctly requires one unchanged batch on one connection, same-connection ROLLBACK after a pre-COMMIT error where available, and no blind retry/drop/repair if acknowledgement is missing. The separate verifier runs read-only after acknowledged success or during TL-led uncertain-outcome reconciliation. A passing verifier establishes matching catalog state, not acknowledgement of the prior execution. Repeated installation refuses an existing schema/role; later legitimate role/schema changes require a new approved baseline rather than weakening this proof.

## Managed metadata and limits

Reused TL's committed read-only inventory, not a new managed observation: the application schema/ledger and proposed roles were absent, PostgreSQL was17.6, postgres had CREATEROLE, and default grants to anon/authenticated/service_role were scoped to public/storage rather than global or `imulab_private`. The receipt lists six enabled provider DDL event triggers; it does not contain their implementations.

The installer snapshots hook-schema owner/ACL, postgres default ACLs and event-trigger catalog metadata at transaction start and compares them before COMMIT. This is an in-transaction comparison, **not an immutable pin of every event/default field to TL's earlier receipt**. It does not verify event-function bodies, all provider object contents or external side effects. The local no-op event sentinels demonstrate packaging mechanics, not compatibility with vendor event implementations. Managed event behavior remains unproven; errors or catalog mismatches must stop the operation, not prompt disabling triggers or expanding privileges.

TL's backup listing is availability evidence only: the10 October04:12 UTC physical backup was not restore-tested and is not an exact current restore point. Backup/recovery and change-window approval remain separate. Data API disabled, SSL enforcement OFF and unrestricted IP observations were not changed; future application connections still require reviewed TLS/hostname/CA verification. Dashboard endpoint metadata is not a tested restricted-role connection.

## Reused execution and disposition

Reused the owner-reported **one focused packaging test passed on PostgreSQL17.6 in1,567.842791 ms**. Source assertions generate twice for exact equality, compare saved artifacts when regeneration is not requested, reject occupied schema/role, inject a final failure and unauthorized ACL to establish rollback, execute the package, verify acknowledged COMMIT/read-only metadata, reject reinstallation and detect column-ACL drift. The fixture uses non-superuser postgres with CREATEROLE, scoped defaults and no-op event sentinels; teardown asserts disposable-cluster removal and zero network attempts. The initial fixture-prefix failure remains disclosed. Execution provenance is owner chat output, not a bundled raw log.

Independent source/hash/grant review found no additional concrete risk requiring execution. **QA ran zero tests or managed/browser/provider/database calls**, accessed no secret, created no agent/resource and changed only this QA report. Accepted store/lifecycle/provider evidence and canonical QA counts are reused unchanged.

**TL may use these exact hashes for a separate installation-only approval request.** No credentials, real identity approvals/import, application connections, policies, routes or runtime activation are released. No whole CORE-05/QA-02/phone acceptance, managed event compatibility proof, verified recovery claim or installation-complete claim follows from this review.
