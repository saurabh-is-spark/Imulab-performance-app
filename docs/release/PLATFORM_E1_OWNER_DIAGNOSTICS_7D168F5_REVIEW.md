# QA: pinned-driver timeout correction and recovery alignment

21 October 2026. **Combined disposition: ACCEPT for local integration** of primary `7d168f55b2345e983e30c31cddcf6ac68c9c9d98` and recovery re-pin `310f6ad03a93a7db2f419edb17220591d7d546dd`. The precise diagnostic gap reported in QA `2aaceeef180d36252833eb86227e7b6294d6d68c` is closed. This is not managed execution approval or a diagnosis of either consumed21 October failure.

## Narrow source review

- The sole executable primary delta is `application-managed/execute.mjs:13`: existing recognized categories retain precedence; only an Error with `code === undefined` and the exact outer message `Connection terminated due to connection timeout` maps to DRIVER_CONNECTION_TIMEOUT. No substring, regex, elapsed-time or cause traversal is added. No message/cause is emitted. The enum describes the driver's timeout event, not its network/authentication root cause or a binding DEADLINE.
- Reviewed the added controls for near-match rejection, non-Error rejection, recognized code/binding precedence, unknown-code rejection and an ignored typed cause. The handoff explicitly replaces the old code-only promise with this single literal exception. Reused CORE's4/4 evidence (5112.93275ms) and desired-enum red1/1 (5148.616833ms); neither suite was rerun by QA.
- Independent byte assertions confirm all other execute bytes are unchanged. Runtime/src, dependency manifests, shared connection helpers, recovery verifier/operator, deadlines, guards, counters, primary/cleanup semantics and privilege controls are unchanged. Previous QA uncertain-COMMIT cleanup/redaction evidence is reused; its historical pinned fixture is not broadened or rerun.
- Recovery `policy.mjs:23` and `policy.mjs:91` both name **7d168f55b2345e983e30c31cddcf6ac68c9c9d98**, as does `package.test.mjs:18`. Exact byte assertions prove only two policy literals and one fixture literal changed. There is no alternate baseline or relaxation of equality, consumed-run, retirement, chronology or outcome guards. The previous ac183373 source fails the unchanged guarded-path comparison. Reused CORE's consumed-primary1/1 evidence (248.329583ms), without real-ledger access or another suite run.

The primary and recovery commits are direct descendants of802c2e519 and7d168f55 respectively. Each changes exactly its three declared package files. Syntax, combined whitespace, clean-tree and source-scope checks pass.

## Independent driver reproduction

Updated only the existing QA fixture's source hash, test title and expected enum. It still exercises actual pinned pg-pool3.14.0, pg8.23.0 Client/Connection, execute and checkedOwner with the same in-memory stalled Duplex. All5000ms timers, source pins, redaction and failure assertions are retained.

```sh
ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp \
CORE05_OWNER_DIAGNOSTICS_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app \
node --test tests/security/platform-e1/review-ac18337-timeout.test.mjs
```

**1 passed / 0 failed, no skips/cancellations,5183.046125ms** (leaf5023.212709ms). Actual output: FAILED_RECONCILE, primary PROOF_FAILED, cleanup:null, work ACQUIRE_OR_SOCKET_VERIFY/DRIVER_CONNECTION_TIMEOUT, ownerConnections1, ownerSql0, proof:null. Both driver wrapper and cause remain untyped. One simulated transport connect, zero writes, one destruction and one pool closure; credential references cleared, no raw error/credential serialization, Pool restored and zero external-network attempts.

No socket, database, provider/application/child launch, approval claim, real ledger, private input or managed request occurred. This was the only behavior test rerun by QA. Current fixture SHA-256: `c86b5a59c2d5b0a86c1f964f8e3c7b7f0550bc9be51813ccadc7dc9cec8bd657`.

Prior adverse evidence is preserved: `PLATFORM_E1_OWNER_DIAGNOSTICS_AC18337_REVIEW.md` is unchanged at SHA-256 `dcca692b79707ec6ff3b3df4bbb71cc74ad644744cae9c4057b817dec495b9d4`; the prior OTHER characterization remains in commit2aaceeef with fixture SHA-256 `d48a34e3e47de98c72bc71c79fdd3d8b8f5da329a67c1f958ffc1f2dcb368fd9`. That characterization passed while demonstrating the gap; CORE's separately recorded desired-behavior test supplied the failing red result.

## Verified candidate pins

One clean recovery `inspectSource()` succeeded, including its primary manifest. Independent immutable-blob package hashes match. These are candidate pins, not the final integrated execution manifest:

| Field | Value |
| --- | --- |
| `commit` | `310f6ad03a93a7db2f419edb17220591d7d546dd` |
| `packageSha256` | `e6f889cedbbcda2cf909dfbd8c234a9d39b3f3b836d785db421975e70eac67b1` |
| `recoverySha256` | `62959c143c2bc885fbacef050d2456069e7d6445d9a19b6211c17a0d6a5393bb` |
| `filesSha256` | `487d7ae9309632e9ea3e3205fba377f7e4e4f8b13e006e8b94576dfe8b76f483` |
| `dependenciesSha256` | `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` |
| `nodeSha256` / version | `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` / `v24.13.0` |
| `configurationSha256` | `202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873` |
| `contractSha256` | `741994ba3c88d95074ca99158b8e5744f3123efef9fc54d467f1fc9bfffe5962` |

Exact changed-file SHA-256 pins, relative to `imulab-backend/test/core/sessions/`:

| File | SHA-256 |
| --- | --- |
| `application-managed/execute.mjs` | `70e44eeb89e5e31293dd20a71ee08b25e83c566623a5bbb4726bfc63aa1e8713` |
| `application-managed/owner-diagnostics.test.mjs` | `d70f1c7cd278e223a614c9bc2bc4010f0e3c42cb2dd64df04e59a464d52038cd` |
| `application-managed/HANDOFF.md` | `54e94590d3679e0556c43ec0e566f22707f8a2eeba46c8c6956f214ae4536e59` |
| `application-recovery/policy.mjs` | `851dff95e963d4995039cd0442997db28854784be2f1cc9dafa073a98d2c0d59` |
| `application-recovery/package.test.mjs` | `f63b55f03d675f2d2b94e25b6be17037fb50178f344e567061d6c97b1015b652` |
| `application-recovery/HANDOFF.md` | `9506bd6bd2a672668dd22f7b9a04c8d91f8a39c9bfcd9879c1b275a4710ba066` |

## Release boundary

QA changes only this report and its existing driver fixture; no CORE/runtime/recovery code is modified. Managed release remains held for TL integration, fresh clean integrated primary/recovery manifests (QA test bytes contribute to the source digest), fresh operator readiness and explicit approval. Historical failures remain failed, consumed and cleanup-reconciled; no approval reuse, recovery eligibility for already-empty inventories or root-cause inference follows from this local ACCEPT.
