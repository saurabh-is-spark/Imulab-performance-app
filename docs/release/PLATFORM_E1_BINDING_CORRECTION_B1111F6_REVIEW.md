# QA: local binding connection correction

11 October 2026. **ACCEPTED within the local correction grant; no blocking finding.** Reviewed candidate `b1111f601733cfe2e9d5c107012c59c0674764cf` against accepted integration `3a30ecb1e356add50e37e18b287871b99022646f` and TL grant `6bb8092806d7d2605e87816737926d6405d7056a`. This disposition is not managed execution approval, successful managed bootstrap evidence, or whole CORE-05/QA-02 acceptance. One non-blocking request-freshness caveat is recorded below.

## Scope and integrity

Independently verified that normal merge parent `ccb30564555e338dc61cfa97597c6cfa3b38e82e` has the exact same whole-repository tree as `3a30ecb`: `61587df2d78b6a0ef8a5ba49f7bac3bb2e2bd5ad`. Its parents preserve CORE history and accepted integration. Candidate HEAD and all ten changed files match the clean CORE worktree. Only `imulab-backend/test/core/sessions/application-install/` changes. Runtime/provider modules, migrations, grants, installed package/SQL/CA, routes, startup, dependency manifests and shared terminal/ledger/private-input utilities are unchanged from the accepted base.

Independently calculated SHA-256 pins, with paths relative to that helper directory:

| File | SHA-256 |
| --- | --- |
| `application-binding.mjs` | `5ff8842e3ff14f8dba1ddda4040f93992dfb61e4c895c1e46ad46f7c2ef6bc46` |
| `binding-policy.mjs` | `394e165b987ca8597b9e9088525b4579109907287107164c64f860487311aff3` |
| `binding-identity.mjs` | `f7bf29d1f086d4556abad381abf6bb3a445997a5a8ee8f6bf11d1d9d97202d09` |
| `binding-database.mjs` | `5132194cb4454b4b0f455c02b5ec78335a62ee059ccb11509ed0278dc111057a` |
| `binding-proof.mjs` | `945ea4bda61b02047a101d63831b5fa75e9e880e9156d3aa67e0bc55d8f7142b` |
| `binding-correction.test.mjs` | `85742c659882275c6e32b98536eea6728e161ba0fa113de77b64a38b6b9a6b30` |
| `binding.test.mjs` | `3dc366f58b4e1bd3b65053644b5bceb31db5339d45866201b612b2684c8c1559` |
| `binding-postgres.test.mjs` | `66baf2f8c74fb15193fb53340181d5caf26d8fa91a3a6387da5fe3af0fc5ed41` |
| `BINDING-HELPER-HANDOFF.md` | `ebe198f0529991108d32af6bc32f703d62dbaf5746c154f137729405b3a86417` |
| `CONNECTION-CORRECTION-HANDOFF.md` | `dcd0c47877a512f5965be707712c7861f56fc0bc5cda17e2b6770af72f4c70e4` |

The failed-run/recovery receipts were subsequently committed by TL in `6bb8092`; they are not present in the candidate's earlier `3a30ecb` baseline. Independently rehashed their immutable `6bb8092` versions against previous QA evidence, rather than claiming they are candidate files:

| Receipt | Preserved SHA-256 |
| --- | --- |
| `connection-approval-20261011.json` | `50c6ffe0b620226fd02ed7fbebdca0ef6c63125124bfdaaa35d922f3883bf7a0` |
| `connection-result-20261011.json` | `4e459261822c9048746163cb086505fc02a93a836d45d73231963763f1ecbf26` |
| `connection-followup-20261011.csv` | `83a5c63ad39004fc4c63364a307ebffcd1ba0e4f8ced8adbb73a03f39fabe94c` |
| `connection-followup-20261011.json` | `0743b305b8939dbf86c070d2fc0ede516c028a86c4b986e14b155387efb95356` |

Receipts remain under `docs/technical-lead/sprint/evidence/core05-application-staging/`. Original failed run `da5ba51b-315b-48d6-8832-681c31b60c2a`, its consumed approval, QA failure review `4b67090` and recovery addendum `91b9ce0` are not superseded by local test success.

## Identity and termination

- Actual TLS authorization, fixed host/port/database, project-qualified wire user, pinned CA and certificate verification remain mandatory and unchanged. SQL verifies exact restricted current role/database and obtains PID plus full PostgreSQL backend-start text. `observeBackend` records this validated tuple before a separate application-name diagnostic query; owner/wrong-role/wrong-database connections cannot supply a target.
- Labels are bounded enums only: `NOT_OBSERVED`, `RUN_LABEL`, `POOLER_LABEL`, `OTHER_LABEL`. A diagnostic failure leaves the already verified tuple recorded. Raw labels never enter telemetry. Conflicting role/database for the same PID/start is rejected; different starts remain distinct. Telemetry retains the 4096-byte and eight-identity limits, and the new identity module is inside the source-hashed helper tree.
- Cleanup rechecks recorded database, role, PID and full timestamp together in the termination statement, excluding its own backend. The obsolete application-name predicate is removed, not substituted with a role-wide or PID-only action. A missing old tuple authorizes no termination; a false termination acknowledgement or remaining restricted-role backend fails cleanup. No additional grant, owner fallback or automatic termination retry is introduced.
- An unexpectedly accepted former credential now undergoes the same socket/SQL identity checks before recording and discard. It is not counted as denied. Only explicit authentication failures count, in runtime/operator order; one successful denial remains recorded if the second attempt fails. This still makes no indefinite pooler-cache claim.

## Failure accounting and continuation

- Executed result v2 separates fixed-code `primaryFailure` and `cleanupFailure`, preserving the work phase and provisioning attempted/acknowledged/unknown-commit flags. Later cleanup failure no longer erases completed restricted proof or binding readback. Their presence does not make an overall failed run successful.
- Cleanup mutates a persistent evidence object at each acknowledged stage. Unknown cleanup COMMIT leaves clearing unconfirmed; acknowledged COMMIT survives later termination, observation or denial failure. Completed target checks, observed remaining count and zero/one/two denials survive later errors. Final owner-pool and ledger failures add separate failure fields without replacing these work/cleanup fields. Unacknowledged flags are not proof that database state was unchanged.
- Continuation v2 pins the original failed run, saved approval hash, recovery CSV hash, retained application approval ID, original approver and exact microsecond approval time. These pins match the independently hashed TL receipts, including `2026-10-11T13:40:28.361907+00:00`. Existing source/configuration/expiry validation and the consumed-before-input, single-use approval ledger remain unchanged; the original run UUID is rejected.
- SERIALIZABLE preflight requires the exact id-only user at revision 1 and its sole matching immutable history row; exactly one relevant approval with the original mapping/role/approver/time; no completed mapping, principal, identity fence, audit or session; and disabled/expired restricted roles with no existing backend. Existing least-privilege role checks remain. Revision/history and empty-binding checks are new execution preconditions, not claims that the saved recovery receipt measured every field.
- Continuation skips both original user/approval INSERTs. It does not update/delete either retained row or history. Fresh v1 still rejects occupied state; a completed continuation is rejected on a subsequent preflight. No outer provisioning/bootstrap retry or recovery mutation is added; previously accepted bounded bootstrap conflict handling is unchanged.

### Non-blocking approval-preparation caveat

The handoff calls for fresh run **and request** UUIDs. `validateContinuation` rejects the original run UUID and a request equal to that run UUID, but does not explicitly reject the original request `d2dc20d2-f385-4058-bcfa-6892df742f94`. Its audit query rejects an already recorded request, which is not the same guarantee: the original failed run left no recorded bootstrap audit. Therefore request freshness must be checked explicitly when reviewing any future approval; do not describe it as fully enforced by this validator. This does not bypass the new single-use run approval required by the local grant, alter the retained application approval, or justify reusing any consumed approval. No executable approval is prepared or accepted here.

## Reused checks and limits

Reviewed the focused test source and reused CORE's reported **10 passing results**: the new correction suite's 9 results (8 leaves plus parent), 1742.52425 ms, plus the directly affected `pooler cleanup requires` unit selection, 53.820417 ms. These are owner execution results, not QA reruns. The handoff discloses the initial UUID/text-cast and expired-fixture-credential corrections before those passing runs, local cluster removal and zero external network attempts.

Assertions cover verified identity before failed label diagnostics; TLS/wire/current-role/database rejection; differing labels and PID-start mismatch; no kill of an unrecorded backend; independent failure phases, unknown COMMIT and partial denials; retained proof/readback; exact continuation and repeated-run rejection; and unchanged retained rows/history. Positive SQL orchestration uses disposable local SCRAM pools and explicitly bypasses managed socket checks. Exact termination uses an explicitly privileged local fixture. Neither is evidence of managed TLS/routing or managed termination permission. The adapted existing PostgreSQL suite was not broadly rerun. The reported clean manifest is reused as owner evidence, not a new executable approval or QA-generated source pin.

Accepted unrelated runtime/provider/install/terminal evidence is reused. Static inspection and immutable-byte checks exposed no distinct blocking local risk requiring another execution. **QA ran zero test suites, manifests, managed/provider calls or private-input operations, accessed no private ledger, created no agent/resource and changed only this report.**

## Release boundary

TL retains integration and execution authority. Any future proposal must use the clean reviewed integrated source/dependency/Node/configuration pins and a separately authorized fresh single-use approval, with the fresh-request caveat above checked explicitly. Its only proposed database delta is temporary credentials/LOGIN for the two existing restricted roles, accepted clocks/operator bootstrap and empty-policy denial, the previously absent binding/fence/audit rows, then bounded cleanup and two explicit former-credential denials. The original user, approval and history remain intact; no application session, Auth/hook activation, provider/business callback, owner-password reset or deployment follows.

Managed backend visibility/termination permission, owner session-lock release/reacquisition through Supavisor, current role routing and cache behavior remain unproven. The unchanged guard can still fail closed and require reconciliation; local disposal is not evidence of pooler lock release. Provider logging remains unverified. Unknown outcomes require reconciliation, not another attempt under the consumed approval. Maximum future success remains `PASSED_DB_BOOTSTRAP_ONLY` with `core05Accepted:false`; whole CORE-05/QA-02 and phone acceptance remain gated.
