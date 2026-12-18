# QA: parent owner-connection diagnostics

21 October 2026. **Combined disposition: NEEDS FIX for the diagnostic-ready handoff**, primary CORE `ac18337324032e75833b5cb6ec643b8da65d6cfb` and its recovery-pin child `802c2e5190f26e3c040bb31ddf98984c7712a06b`. Reviewed both exact three-file deltas, the existing classifier, actual execute/connection paths and focused owner evidence. Redaction, failure preservation and the narrow recovery-pin correction pass. The installed driver's ordinary untyped timeout can still produce OTHER; one local reproduction confirms the remaining gap. Although this follows the candidate's documented fixed-code-only contract, TL's follow-up makes distinguishing that timeout a prerequisite before another private-input run. The minimal recommendation below requires a deliberate narrow contract extension. Managed execution remains held for the corrected reviewed candidate, clean integrated manifests, fresh readiness evidence and specific approval. This review does not diagnose or change the two consumed failures reviewed in QA `40c35af`.

## Source assessment

`execute.mjs` records only fixed stage/category strings from allowlists. `POOL_SETUP` covers pool construction/setup; `ACQUIRE_OR_SOCKET_VERIFY` deliberately does not assert that acquisition succeeded or socket verification began; `POOL_CLOSE` covers pool teardown. The same production `execute` path invokes these catches, not just a classifier test helper. Existing SQL work remains outside the connection-stage catch, avoiding a fabricated connection diagnosis for later query failures.

The reused classifier reads only fixed `bindingCode`/`operatorCode`/`code` values; the three added native classes are ENETUNREACH/EHOSTUNREACH/EAI_AGAIN. Unknown codes and wrapped/untyped errors remain OTHER. No message, stack, cause, SQL, connection string, credential or credential length enters the diagnostic. A recorded native category is an observation, not proof of wrong user input, provider root cause or which network/TLS condition caused the historical attempts.

Separate work/cleanup slots preserve the first diagnostic in each lane via nullish assignment. Cleanup connection or pool-close errors do not overwrite the work category. The existing primary/cleanup mapper, failed/success decision, counters, unknown-COMMIT flag, credential clearing and admission/cleanup decisions are unchanged. No application runtime, configuration, dependency manifest, shared connection helper, privilege, timeout, TLS/socket check or security guard changed. The new parent-only field does not change the private child receipt schema or bypass recovery's consumed-primary checks.

## Focused independent evidence

Reused CORE's reviewed3/3 focused evidence (126.698208ms), including its original absent-diagnostics red result, rather than rerunning those same cases. QA added one distinct leaf exercising the **actual parent cleanup-acquisition catch after a simulated uncertain provisioning COMMIT**; the owner cases cover work acquisition/setup/socket/SQL and pool-close failure, not this cleanup-open branch.

```sh
ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp \
CORE05_OWNER_DIAGNOSTICS_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app \
node --test tests/security/platform-e1/review-ac18337.test.mjs
```

Result: **1 passed / 0 failed, no skips/cancellations, 66.736667ms** (leaf10.390333ms). Both synthetic variants retain FAILED_RECONCILE, primary/cleanup PROOF_FAILED, provisioningCommitUnknown:true, proof:null and no claimed password clearing/credential denial. Each has two pool/acquisition attempts, twelve simulated queries, one simulated ALTER/failed COMMIT/ROLLBACK, one release and two pool closures. Work diagnostics remain null for the SQL failure; cleanup records ACQUIRE_OR_SOCKET_VERIFY with ENETUNREACH for a typed native error, or OTHER for a wrapper containing misleading message text and nested SQLSTATE. Sentinel messages, credentials and nested/query codes are absent from the report; credential references are cleared. This establishes diagnostic routing/redaction and unchanged failure semantics, not real SQL/TLS/network behavior.

The pg Pool replacement was restored; external attempts0. No database, provider/child/application launch, approval claim, ledger, private input or managed request occurred. QA test SHA-256: `d39867476b31066f8894f9a7f97712ea78d24ccc8ddb8f8f46fd96ec36b99be3`. Source pin, syntax and whitespace checks pass; no broad suite ran.

## Installed-driver timeout limitation

Read-only inspection of the pinned local driver establishes that **DEADLINE is not guaranteed for a connection timeout**. `application-binding.mjs:34` starts `pool.connect()` before registering its own5000ms bound. Installed pg-pool3.14.0 schedules its5000ms new-client timer at `pg-pool/index.js:251`, destroys the stream at255, and wraps the resulting error at276 without assigning `code`. pg8.23.0 also creates untyped timeout/connection-end errors at `pg/lib/client.js:170` and204. If the driver rejection wins, `execute.mjs:13` and the accepted `binding-diagnostics.mjs:22` see no supported top-level code and classify OTHER; the binding deadline can win under other scheduling. No message-based or elapsed-time inference is permitted by this candidate's contract.

One distinct local characterization uses the **actual pinned pg Pool, Client, Connection and production execute/checkedOwner**, substituting only an in-memory stalled Duplex transport. All three5000ms timers are unchanged; no socket, DNS, TLS handshake or database is opened. This is stronger than injecting a synthetic error into a fake Pool, but is not a claim about real network timing.

```sh
ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp \
CORE05_OWNER_DIAGNOSTICS_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app \
node --test tests/security/platform-e1/review-ac18337-timeout.test.mjs
```

Result: **1 passed / 0 failed, no skips/cancellations,5153.915708ms** (leaf5021.341708ms). The real pool timeout wrapper and its real client-generated cause both lack `code`; actual parent output is FAILED_RECONCILE/PROOF_FAILED, ownerConnections1, ownerSql0, proof:null, work ACQUIRE_OR_SOCKET_VERIFY/OTHER, cleanup:null. One simulated transport connect, zero writes, one destruction and one pool closure; credential references cleared and no raw messages/credentials serialized. The replacement is restored and the network guard records zero attempts. Test SHA-256: `d48a34e3e47de98c72bc71c79fdd3d8b8f5da329a67c1f958ffc1f2dcb368fd9`.

This is a diagnostic gap, **not a supported native code lost in the observed timeout chain** and not an admission/cleanup regression. The actual wrapper and cause are both untyped. A typed nested cause is a different case: it is deliberately ignored by the current classifier and is not needed to identify the observed pool timer event. This does not identify timeout, credentials, DNS or IPv6 as the cause of either managed failure.

**Minimal correction recommendation (P2):** extend only the parent classifier at `application-managed/execute.mjs:13`, after preserving existing recognized top-level codes, to recognize an Error with no top-level `code` whose outer `message` is **exactly** the pinned pg-pool literal `Connection terminated due to connection timeout`, returning the fixed enum **DRIVER_CONNECTION_TIMEOUT**. This labels the driver's timer firing, not an OS ETIMEDOUT, a binding DEADLINE, a wrong password or a network root cause. Do not emit/store the message or cause, use substring/regex/elapsed-time heuristics, recurse through causes, change deadlines, change primary/cleanup outcomes or alter shared connection code. No other message signature is required by this reproduction; the generic `timeout expired`/arbitrary-wrapper fixture should remain OTHER. A recognized top-level native code must keep its existing category. A typed cause beneath the exact driver wrapper need not be unwrapped: the wrapper still records the pool timeout, not that cause's truth as the root cause.

This narrow exact-match exception is the smallest safe correction to the confirmed path, conditional on updating the handoff's current no-message-classification promise and its enum tests. Reuse the pinned-driver fixture with an updated expected enum as the focused regression; keep its redaction and unchanged failure assertions. The current test intentionally characterizes OTHER and passes, so it is not presented as a failing desired-behavior test. Because the correction changes primary package bytes, re-pin **both** recovery policy literals and the source fixture to the corrected primary commit and refresh hashes; do not accept ac183373 as an alternate baseline. QA makes no runtime or recovery edits. No additional investigation, broad test suite or private-input attempt is needed for this finding.

Inspected installed files under `/private/tmp/imulab-boundary-tools-20261010/node_modules/`:

| File | SHA-256 |
| --- | --- |
| `pg-pool/index.js` | `6f304776edaabde2954cbf8c4366fa6d9512bfba0e408e78cc56b3c46c69d058` |
| `pg/lib/client.js` | `992c12d10cd42ece06b0b224601fa783a02ed08f3ace8bd8089cc441b6308abf` |

## Recovery pin dependency resolved locally

In child `802c2e5190f26e3c040bb31ddf98984c7712a06b`, the exact Git baselines in `imulab-backend/test/core/sessions/application-recovery/policy.mjs` at **line23 (`inspectSource`) and line91 (`requireConsumedPrimary`)** both now name **`ac18337324032e75833b5cb6ec643b8da65d6cfb`** instead of `a51ef06a5c7d9c5eaf1ff730012adea6524b26ef`. The positive source fixture in `application-recovery/package.test.mjs:18` agrees. Independent byte assertions establish precisely two policy substitutions and one fixture substitution, with all other bytes in those modules unchanged. The remaining changed file is HANDOFF.md. Equality, source resolution, consumed-ledger/retirement/outcome checks and failure-state requirements are not relaxed.

Independent checks establish direct parentage, clean candidate source, unchanged guarded runtime/dependency/primary bytes between these two commits, successful exact comparison to the new primary and rejection of the old primary under the unchanged Git-comparison path list. Reused CORE's focused consumed-primary1/1 evidence (256.7995ms, leaf156.784334ms) for FAILED_RECONCILE/LOST_RECEIPT, chronology/source/outcome mismatch and repeated/second-recovery refusal; did not duplicate that suite or access real ledgers. Both changed modules pass syntax checks and the combined delta passes whitespace checks.

The new primary **packageSha256 is `e50b7869dafdd6fbd55ed697f60452f24359aa84f75cabd41eb47e3e2bf20cdb`**, independently computed from immutable blobs and matched by the actual source inspector. An earlier inspection during concurrent CORE work correctly stopped at the clean-tree guard with SOURCE_MISMATCH; after the pin commit, one clean recovery `inspectSource()` invocation succeeded and includes the primary manifest. These are candidate manifests, not final TL integration or execution approval:

| Manifest field | Value |
| --- | --- |
| `commit` | `802c2e5190f26e3c040bb31ddf98984c7712a06b` |
| `filesSha256` | `487d7ae9309632e9ea3e3205fba377f7e4e4f8b13e006e8b94576dfe8b76f483` |
| `packageSha256` | `e50b7869dafdd6fbd55ed697f60452f24359aa84f75cabd41eb47e3e2bf20cdb` |
| `recoverySha256` | `6766b64b01509af13e399c826a33f621160bc66da9fd0501f0e9942afa0b82de` |
| `dependenciesSha256` | `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` |
| `nodeSha256` | `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` |
| `nodeVersion` | `v24.13.0` |
| `configurationSha256` | `202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873` |
| `contractSha256` | `741994ba3c88d95074ca99158b8e5744f3123efef9fc54d467f1fc9bfffe5962` |

Dependency digest matches the previously accepted value. Fresh manifests for both packages remain necessary at final clean integration, especially after integrating QA files included in the source digest. Do not reuse old approvals, rewrite consumed outcomes or treat the two already-empty historical inventories as grounds for recovery. QA made no CORE/recovery/dependency edits.

## Exact changed-file pins

Paths relative to `imulab-backend/test/core/sessions/application-managed/`:

| File | SHA-256 |
| --- | --- |
| `execute.mjs` | `00ddf739e53977ca77cb32a12cd97b18dce7b5594d5a417bae75adba86428687` |
| `owner-diagnostics.test.mjs` | `177d59145e58e8c499be11bef44a4d369d2c374a178e1f4e2455cd96fe8db65b` |
| `HANDOFF.md` | `217e66467472359de5443726642992d9270285c34042f9bad56db1791f6cfc08` |

Paths relative to `imulab-backend/test/core/sessions/application-recovery/`:

| File | SHA-256 |
| --- | --- |
| `policy.mjs` | `96f552bd88b976e9dc744d0280ab4a1dbb24c6222043960f6f0e123751a10645` |
| `package.test.mjs` | `c1d6788becadeba2aceef33f1fa0675b3168e83521b6db723fd6ca919ef09150` |
| `HANDOFF.md` | `bf69cacdc2fc274b0d513f4085b6f84a040b1b6975393fae4fd91c90333a6199` |

Only this QA report and its two independent tests are changed. The two21 October results remain failed, consumed and cleanup-reconciled with no installed runtime credential. The recovery pin is correct for ac183373, but the combined diagnostic-ready disposition is NEEDS FIX until the one confirmed timeout classification gap and consequent exact re-pin are reviewed. No new managed attempt, private-input request or broader acceptance follows.
