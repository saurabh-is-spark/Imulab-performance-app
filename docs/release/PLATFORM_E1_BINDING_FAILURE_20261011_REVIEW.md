# QA: managed binding failure and recovery bounds

11 October 2026. **Failure evidence reconciled; managed binding and complete cleanup are NOT accepted. Recovery remains open.** Run `da5ba51b-315b-48d6-8832-681c31b60c2a`, source `09316e83cedb5fc4992e343a7b4dad366c3cc19f`, project `rmypuzdijophgopiyixy`. This reviews saved local evidence only, not current live state or authorization for a recovery write.

## Integrity and provenance

The supplied `connection-*-20261011.*` files under integration's staging-evidence directory are not yet all committed. This review pins their inspected bytes; TL must preserve those originals when committing the execution/recovery record. Approval hash/run/source match issuance, claim, manifest, result and outcome. Configuration and mapping digests recompute exactly; original CSV parses identically to the saved reconciliation JSON. Source Git contains the corrected reader SHA-256 `37ef15b278b47f8172dd49ce8097a458a718919bd658ada0e053f752d7ebd1aa`; the five helper implementation/launcher files match accepted `337b86b`. Dependency/executable/tree digests agree across saved records; QA did not rerun the helper or reconstruct historical installed dependencies.

| Evidence | SHA-256 |
| --- | --- |
| Result JSON | `4e459261822c9048746163cb086505fc02a93a836d45d73231963763f1ecbf26` |
| Approval JSON | `50c6ffe0b620226fd02ed7fbebdca0ef6c63125124bfdaaa35d922f3883bf7a0` |
| Claim JSON | `81d90e3f18a5da3b705d6398c8a7288b93128d67da7370ce8c2b4a4fed81c0f3` |
| Outcome JSON | `17cc2dc01f25e929670383dd3595f6560cbab37a147a51b32841409ec864678e` |
| Reconciliation SQL | `833fffbedebf0d57f6dbdb89e04d1f54ccd66d1d80a413e2ba279d1a0ca0239e` |
| Original reconciliation CSV | `ce2110b36f23375ebc2835a0ad5a5a629704ef8cee2a1dedc04b56996f6c2911` |
| Parsed reconciliation JSON | `60fae78b83c6899717961e1bad4a242f71d39dba84f94e57506733782be6da46` |

Approval was issued13:39:01.916 UTC, consumed13:39:20.487 and outcome recorded13:40:29.777, before approval expiry. The ledger binds this exact failed result and exit2, with no automatic retry. It is not evidence that the binding proof passed.

## What the evidence establishes

- The original result remains `FAILED/CLEANUP_REQUIRED`, null proof/readback, `reconciliationRequired:true`, and no recorded run-owned backends. Do not edit it into a success or reinterpret an empty telemetry array as no database connections.
- The separate read-only observation at **13:42:28.663546 UTC** shows both named roles NOLOGIN, validity `-infinity`, and the reported unsafe attributes false; no matching guard locks were observed. This establishes those role states then, not password-verifier absence, indefinite pooler rejection or the absence of already authenticated sessions. The SQL does not read password catalogs.
- Scoped counts show one fixed synthetic user and the exact approval, with zero subject mappings/principals/identity audit/application sessions for the queried subject/environment. This supports committed owner provisioning but no completed operator binding. Counts do not verify every retained row value/history table or constitute a global data inventory.
- Exactly one related backend was observed: PID `1210346`, backend start `2026-10-11T13:40:28.987714+00:00`, role `imulab_session_runtime`, database `postgres`, application `Supavisor`, idle/ClientRead. Its timing and role are consistent with the attempt, but it lacks the required run application name and was not recorded as run-owned. This observation does not authorize retrospective ownership assignment.

## Source explanation and safe next boundary

The recorded source's `binding-proof.mjs:19` rejects a mismatching application name **before** recording backend telemetry. A Supavisor-labelled connection therefore explains the empty telemetry/failure pattern, but the overwritten final reason does not independently retain the original worker error. In `application-binding.mjs:128`, containment is assigned only after `cleanup()` fully returns; `binding-database.mjs:108` can throw for a remaining backend after role-disable COMMIT. Thus initial false/null cleanup fields can survive despite committed role containment. The later observation resolves that partial state; it does not prove password clearing or all cleanup completed. CORE should preserve partial cleanup stages and original failure reasons in its separately reviewed correction, without weakening routing/ownership checks merely to obtain success.

**The old termination approval does not cover this backend.** It required a previously recorded run application identity, not merely a role/PID near the run time. Do not terminate all runtime/Supavisor sessions, substitute a role-only/PID-only predicate, broaden privileges or blindly rerun the helper. If a later authorized read-only check finds this exact backend absent, retain that observation; if it remains, obtain separate explicit permission tied to its exact PID, backend-start timestamp, role, database, application and observed state, with a fresh atomic identity check before any permitted action. A changed/reused identity is a stop, not a fallback. No recovery mutation is authorized here.

Retain the synthetic user/approval and immutable history. The approval is consumed and the target is now occupied; any continuation needs a separately reviewed reconciliation procedure and source/approval, not repeated provisioning, deletion or another password request in this QA review. Managed installation/provider evidence remains accepted at its earlier scope; usable connections, bootstrap, complete cleanup, whole CORE-05/QA-02 and phone acceptance remain unproven. QA performed only local read/hash/source reconciliation: no tests, managed/browser/database/provider calls, private input, agents or runtime changes.
