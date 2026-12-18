# QA: bounded direct staging helper

12 October 2026. **ACCEPTED as the scoped local implementation; no concrete blocking finding.** Candidate `f2a97db243c79063b76b57bf57632cc1d4a229c0`, TL grant `6c59c9f1a27531382263cb02c3a1bc905e138597`. No managed authentication, bootstrap success, whole CORE-05/QA-02, deployment or phone acceptance follows. The separate pooler-log/evidence report preserves both historical failures and the unresolved root cause.

## Reviewed source

Normal merge parent `b6d8329e15937baa1d777969b80b35e7c354650e` retains CORE history and `6c59c9f`; its only additional file over integration is CORE's prior `POOLER-AUTH-REVIEW-HANDOFF.md`. The candidate changes eleven files, all inside `imulab-backend/test/core/sessions/application-install/`. Every changed file matches immutable Git and clean CORE HEAD; handoff code/test hashes and patch whitespace checks agree. Runtime/domain/provider modules, dependencies, shared terminal/ledger/private-input code, database provision/readback/cleanup, identity/diagnostic modules, launcher and CA are unchanged from the grant.

Independently reconstructed the committed-tree `filesSha256` convention from 134 files: **`08d60d0552127553c20a21578cc12b10fc8ef6f734c741d77c2d8ffca217c9a7`**. This is a candidate source fingerprint, not a newly executed manifest or approval. TL must regenerate the complete clean integrated source/dependency/Node/configuration pins after integration.

Exact SHA-256 values, relative to the helper directory:

| File | SHA-256 |
| --- | --- |
| `application-binding.mjs` | `f17b0aacc05bb5420d924e44827d07c4e7c15075ca7b2bca99ff57ee08ca5f35` |
| `binding-policy.mjs` | `11e58e323f79fbf3fd4af34e0a9da0ece225b33829d0bf347936b11c3187862c` |
| `binding-proof.mjs` | `d263fe52d5474d035420111c7d3ffa3e9ba72612f5312c3d687193d514954437` |
| `binding-packet.mjs` | `277d0ff1f542c0e74f9a7d965b4586408291efb67d7f1bfb243eba43923887b4` |
| `binding-fixture.mjs` | `0c9f26d8ed68a229aa70b682df596d15473836066b64f0b05f78750def942d35` |
| `binding.test.mjs` | `e69f2ac93245799ecff527e7b4370502c3c87d6765549de3aed633d58c60cd92` |
| `binding-correction.test.mjs` | `ac0066fe0a4569295996383b4c67c8fcbc912410604f1d1eef507dc118f13bb4` |
| `direct-connection.test.mjs` | `d29a36ce664746eea690cd8fca484d6d3757918eb7f97acda9f213faf2f4be84` |
| `direct-scram-worker-fixture.mjs` | `1f9926965521fe347679ff51e709e8d9722bc6ada26c1d66daee0ea07326153b` |
| `BINDING-HELPER-HANDOFF.md` | `95e7ed9751474dfb4e870dc51be2fb5fec8f9178e5e4df110133f74f07256516` |
| `DIRECT-CONNECTION-HANDOFF.md` | `0a5423ad006803382935e71a1e0925048d867fb901d8007b3d5408591d33d431` |

## Material assessment

- **Direct binding:** fixed mode `direct`, host `db.rmypuzdijophgopiyixy.supabase.co`, port 5432 and database `postgres`; plain owner/runtime/operator wire users. Pool construction, actual socket checks and accepted managed runtime binding consistently use these explicit users. Wrong host, pooler suffix, CA or TLS authorization remains rejected. Pinned CA, verification/default hostname behavior and TLS1.2 minimum are unchanged. No alternate endpoint, pooler comparison or fallback is exposed.
- **Approval separation:** only `core-application-binding-direct-approval-v1/v2` schemas are accepted; both old pooler schemas fail even with otherwise current fields. Exact fixed configuration includes mode and direct host, alongside existing source/configuration/expiry validation and one-use claim. Occupied staging requires direct v2 and unchanged retained continuation provenance. Old claims remain consumed; no ledger reset or executable approval is added.
- **Private delivery:** extraction into `binding-packet.mjs` preserves the same bounded packet, strict FD3 validation, distinct generated secrets and role-specific pool assignment. Production still performs host and current source/approval checks before constructing pools. The local transport adapter exists only in a separate fixture, not a managed CLI/environment switch. Owner password stays outside the packet.
- **Frozen behavior:** exact retained user/approval/history and absent-binding checks, two clocks, accepted operator bootstrap, empty-policy denial and durable readback remain. Existing bounded conflict handling is unchanged; no new outer retry/reconnect/rotation loop is added. Cleanup still disables/clears/expires roles, records acknowledged stages, targets only reverified PID/full-start/database/role tuples and requires two explicit former-credential denials. Diagnostics never create termination authority. Result mode is explicit; conservative pooler-cache/recovery fields remain, without pretending direct checks purge old pooler caches.

## Reused focused validation

Reused CORE's final **5 passing results (4 leaves plus parent), 1449.44875 ms**, zero failures/skips, from only `direct-connection.test.mjs`. Reviewed the assertions and fixture, not merely the summary. They cover direct schema/target substitution rejection, plain-user/TLS binding, and parent-to-real-child FD3 delivery through shared production encoder/reader/pool-construction and IPC collector into actual disposable PostgreSQL SCRAM for both roles. Successful proof/readback preserves retained rows/history; a substituted runtime secret produces `SQLSTATE_28P01` at ACQUIRE with no identity, while subsequent cleanup and both original-credential denials complete.

Reported proof telemetry/reply: **2355/361 bytes**; denial: **658/292**; wrong-secret proof: **469/312**, within 4096-byte limits. Assertions verify separate children, cleared packet buffers, disabled/expired roles with cleared password fields, zero restricted backends, unchanged retained records, cluster removal and empty external-network guards. The initial run's two passing unit results and three failed SQL results are retained: parent/clean-child temp-root mismatch blocked the Unix socket; final `/private/tmp` alignment and a fail-fast fixture assertion resolve that without weakening the guard.

This closes the specific local real-SCRAM/private-child-delivery gap for the candidate. It does **not** prove a positive production managed-only entrypoint, managed TLS/authentication, historical secret delivery or deployment connectivity: the fixture uses synthetic source approval and a private Unix socket with local SSL disabled after checking production direct options. Existing fixture/schema updates were not broadly rerun; accepted unrelated evidence is reused. QA ran zero tests or manifests.

## Operator draft and release gate

Reviewed TL's currently uncommitted `docs/technical-lead/sprint/CORE05_DIRECT_CONNECTION_OPERATOR.md`, SHA-256 **`0a87c9128633c87729bdc6fd1a3c819fa26dabc2a63de7c51af8b430b267fae7`**. Its preparation-only scope fits the grant: existing two roles and retained identity, private owner input, direct-only clocks/bootstrap/default-denial, bounded cleanup, two direct denials, no Auth/profile/business operation or deployment. It is not executable and its pending pins are not approved.

Before any separate managed release, TL must fill exact clean integrated source/dependency/Node/configuration and approval hashes, direct-v2 schema/mode/target, original approval ID/approver/microsecond time, and fresh run/request UUIDs distinct from both failed runs/requests and retained approval. Explicitly check request freshness: the inherited validator does not itself reject every historical request UUID. Preserve the old consumed records, 15-minute window, 90-second work/30-second cleanup budgets, no new outer retry/fallback and scoped reconciliation on uncertainty. Retain the disclosed verifier-logging and historical-cache risks, including temporary role reactivation; direct denial is not proof about older pooler-cached secrets.

Saved direct TCP and authorized TLSv1.3 receipts are independently hashed in the companion log-review report. They establish only the reported local pre-authentication observations, not role login or SQL rights. No concrete runtime/domain or frozen-guarantee blocker was found; actual managed success remains an evidence gate, not inferred from these receipts or local tests.

**QA changed only release reports. No managed calls, credentials, implementation changes, new agents or test reruns. Both prior managed failures and consumed approvals remain unchanged. TL owns integration and a distinct exact managed release; maximum subsequent helper success remains `PASSED_DB_BOOTSTRAP_ONLY` with `core05Accepted:false`.**
