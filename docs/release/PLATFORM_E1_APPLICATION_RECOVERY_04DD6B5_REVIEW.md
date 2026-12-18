# QA: independent reserved-A recovery candidate

## Final disposition: local recovery code accepted

13 October 2026. **ACCEPTED for local preparation/integration only**, corrected CORE `1ae6bd7b49fcccb39b6213f5170261e6ccc9b982`, directly atop reviewed `04dd6b5d0280a9638bc80f0f8e92e1969df05f72`. QA reviewed the complete three-file correction: one optional-boolean `ext` predicate, one focused owner regression and handoff evidence. The predicate matches the accepted adapter and preserves absent/true/false while rejecting other JSON types. No additional blocking finding was identified. The original NEEDS FIX review and red test remain preserved in QA commit `a6cdd050efc13f610d0ef375e19c82be915a76a6` and the historical sections below.

QA changed **only its existing regression's expected recovery-source hash**, without weakening any assertion, then reran only that leaf using the original command below. Result: **1 passed / 0 failed, no skips/cancellations, 65.170875ms** (leaf7.2725ms). Boolean control: five intercepted native dispatches, pending-inventory success. Malformed string: **FAILED_RECONCILE at SIGNATURE, two dispatches, signatureVerified:false, globalLogoutAcknowledged:false**; neither current-user nor global signout was dispatched. Interception was restored, external attempts0. No PostgreSQL, application socket, private input, ledger, managed operation or broad rerun occurred.

Reviewed/reused the owner's new targeted1/1 result (118.326834ms), not rerun: three valid controls complete five intercepted requests each; seven malformed values stop after login/JWKS only. Earlier evidence retains its original scope. QA test SHA-256 after repinning: `ca320478411041a503f718a2ce5726f00ae87ee61efbebc7bb515278a0acfa29`.

The prior missing-tool hold is **resolved at this candidate checkout**: QA independently ran read-only `inspectSource()` successfully and reproduced the exact accepted dependency aggregate `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5`. QA installed nothing. Clean HEAD, diff whitespace and unchanged accepted runtime/primary package checks pass. Final integrated manifests for both packages still need regeneration because the commit/import tree changes on integration; these are review pins, not an executable authorization.

This closes the concrete independent-operator **code** gap and the reproduced metadata defect, not staging cleanup evidence or user approval. The fresh stopped-child/runtime-contained/hook-disabled/residual-exclusive-A observations, private-password/network/operator readiness, separately claimed one-use authority and independent final inventory below remain unobserved prerequisites. `cleanupReady` is not established here. No application replay, recursive recovery or conversion of a failed primary proof to success is authorized.

Final candidate manifest:

| Field | Value |
| --- | --- |
| commit | `1ae6bd7b49fcccb39b6213f5170261e6ccc9b982` |
| filesSha256 | `487d7ae9309632e9ea3e3205fba377f7e4e4f8b13e006e8b94576dfe8b76f483` |
| dependenciesSha256 | `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` |
| nodeSha256 | `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` |
| nodeVersion | `v24.13.0` |
| packageSha256 | `aff8f9d92bc940fc82532781ace17379d9b56c4bbe513e35394609f681150283` |
| configurationSha256 | `202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873` |
| contractSha256 | `741994ba3c88d95074ca99158b8e5744f3123efef9fc54d467f1fc9bfffe5962` |
| recoverySha256 | `ef1aedf04016edc3349cf07229bc9172e1ce1e7fc8f45f7f272bd08ee2a696e5` |

Changed file SHA-256 pins relative to `imulab-backend/test/core/sessions/application-recovery/`; other original pins below are unchanged:

| File | SHA-256 |
| --- | --- |
| `recovery.mjs` | `115a82eba7dad9097d4946ece89fcadae301b82bca81c4417b1e8f0690b152b0` |
| `package.test.mjs` | `22fe1243269d15bcf78fca82a300a8e3193155c2cfc2bce1bfea00ab93706191` |
| `HANDOFF.md` | `bee758b934c03dcc81523142e7eb0df17c6f72dbf0b68403dc173d02a8268e31` |

## Historical initial disposition and red evidence

13 October 2026. **NEEDS FIX — one independently reproduced recovery-verifier defect.** Reviewed clean CORE `04dd6b5d0280a9638bc80f0f8e92e1969df05f72` under `b74f1aa` / `649ac34`, including all six changed files and the actual transitive implementation. Primary `a51ef06` / QA `876687a`, accepted runtime/provider and run8 evidence are reused, not reopened. This is local preparation review only; no staging cleanup, approval or downstream acceptance is implied.

## Required correction

**[P2] Reject malformed JWK `ext` before permitting global signout.** In `imulab-backend/test/core/sessions/application-recovery/recovery.mjs:74-80`, the new JWK shape check validates `key_ops` but omits the optional `ext` type check already present in the accepted application adapter. The imported `verifyProbeJwt` uses Node's `createPublicKey`, which accepts the tested key with `ext: "true"`; it does not supply that missing validation. A malformed provider key response therefore advances through signature/subject checks into the global-logout mutation instead of stopping at signature verification.

The independent test exercised the **actual `recover` orchestration**, native dispatch guard, signature verification and provider adapter against intercepted native HTTPS replies. A genuinely signed, anchorless synthetic ES256 token and boolean `ext:true` control completed the intended five-dispatch sequence. Changing only the JWK metadata to string `ext:"true"` also produced **`SIGNOUT_OBSERVED_PENDING_INVENTORY`, phase `COMPLETE`, signatureVerified:true, globalLogoutAcknowledged:true, dispatches:5**. Expected: failed reconciliation at SIGNATURE after login/JWKS only, no online check or global signout. No network request reached a provider.

Add the accepted adapter's optional-boolean validation (`ext` absent or boolean; reject other types) to this cleanup-only validator, retain its other strict JWK checks, and demonstrate refusal before the global endpoint. Preserve valid boolean false as well as true. This is malformed-provider-response handling, **not a demonstrated signature forgery, subject-isolation bypass or unauthorized account selection**. Do not weaken or modify the application's anchor requirement, accepted primary package, runtime or old run8 helper. Return only the narrow correction for QA's source-pin update and targeted rerun.

## Independent evidence

QA regression: `tests/security/platform-e1/review-04dd6b5.test.mjs`, SHA-256 `a189abb9117e69555920257ac862907d29f1ef5d3d33f36689d041f6d1c5188d`. It pins the reviewed recovery implementation. One leaf contains the healthy control and malformed-metadata case; no prior passing suite was rerun.

```sh
ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp \
CORE05_APPLICATION_RECOVERY_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app \
node --test tests/security/platform-e1/review-04dd6b5.test.mjs
```

Result: **0 passed / 1 failed, no skips/cancellations, 126.914416ms** (leaf14.674125ms). Both synthetic cases reached five intercepted native dispatches; the boolean control passed its assertions and the malformed case failed the expected failed-state assertion. HTTPS interception was restored; external attempts0. No PostgreSQL, application socket, private input, actual primary/recovery ledger or managed action was created. The test generates only an ephemeral synthetic signing key; no TLS/provider observation is claimed.

## Other reviewed boundaries

- **Authority and primary binding:** separate exact approval schema/scope/caps bind source, primary run/source/approval/result identity and independently hashed residual-state evidence. Evidence must be positive, fresh within five minutes, no later than approval issuance and no earlier than the recorded primary claim/outcome. Zero/unknown residual state and false containment/hook/exclusivity attestations do not release recovery. Both consumed primary claim files and its retirement are required; failed outcomes bind exit2/result hash, while lost receipt requires outcome absence. The consumed primary is correctly required, not confused with consumed recovery. These are operator attestations/ledger checks, not independently observed dashboard state.
- **One use and custody:** recovery claims before A-only hidden input, then revalidates source/evidence/primary. An exclusively created, fsynced primary-linked retirement prevents a second recovery ID for that primary. Cancelled input consumes the contingency. A-only input preserves existing exports, password validation, timeouts, hidden entry and cleanup. The command receives no owner/admin secret, writes no token/password to ledger or reports and performs no application replay. No active approval or launcher is supplied by this review.
- **Native action/deadline boundary:** one fixed five-request sequence counts before forwarding, including uncertain dispatch; no second login/JWKS/global logout, redirect, local logout, alternative account/host, SQL or application request exists. A monotonic30s deadline, cancellation and approval/evidence-expiry checks bound dispatch and final success; requests use the existing4s/64KiB/16KiB bounds and reviewed TLS settings. Lost login/logout acknowledgement stops; no cleanup recursion occurs. The new request segment's global204 and former-token denial remain pending independent inventory, never a claim of zero sessions or changed JWT cryptographic expiry.
- **Source scope:** accepted `src/`, package/dependency manifests and the entire primary `application-managed/` directory are byte-identical to `a51ef06`. The only shared helper change is the granted additive A-password export. Static inspection found36 local ESM files reachable from the recovery operator, all inside its declared hashed trees; the reused external pg/jose dependencies are separately part of the manifest design. All five handoff file pins match actual bytes; candidate diff whitespace checks pass. No additional blocking source finding was identified in this bounded review.

Reviewed and reused CORE's actual seven tests and focused evidence: initial7/7 (297.335083ms); strengthened primary chronology/source, fsync and key-ops selection3/3 (303.051042ms); native TLS/sixth-dispatch selection2/2 (89.114416ms). These are accumulated focused passes, not a fresh QA/full-suite pass, and do not cover the malformed `ext` case. Reuse prior actual PTY, primary SQL/application, provider and global-signout evidence within their original scopes. No broad baseline or PostgreSQL run is requested.

## Environment and operator holds

**The complete current execution manifest is unavailable for an environmental reason, separate from the source finding.** `/private/tmp/imulab-boundary-tools-20261010/node_modules/pg` is absent following storage cleanup. A read-only `inspectSource()` attempt failed `MODULE_NOT_FOUND`; QA did not reinstall anything or substitute dependency bytes. TL must restore the exact accepted tools and regenerate/verify clean manifests for **both** packages after integration. The shared input helper changes their imported-source hash. Do not reuse the earlier dependency/commit manifest as if newly verified.

Reviewed TL's `CORE05_APPLICATION_MANAGED_OPERATOR.md` at integration `7f33264`. Its five-request/30s recovery envelope, one-use binding to a failed primary, fresh residual/exclusive-A inventory, hook-disabled standard-token verification and unchanged original failure agree with the intended recovery code. The stable application-state comparison excludes only inventory observation time/provider-session count; it does not authorize application-row changes. No new recovery-specific scope conflict was found beyond the verifier correction and unavailable final pins. Historical usage/disk/QA-pending statements are not current release evidence and need reconciliation when TL closes preparation.

Even after correction, only the concrete **local independent-operator code gap** can close. Actual user approval, private-password/network/operator readiness, stopped child, acknowledged runtime containment, hook-disabled settings and fresh residual/exclusive-A evidence remain unobserved prerequisites. `cleanupReady` is not established by this review. Unknown primary connections or missing exact backend tuples cannot justify invented/broad termination. Recovery works only once authenticated network access is restored; another uncertain recovery requires inventory/incident reconciliation, not another automatically minted run. Independent final zero-A-session and unchanged application-state/settings/runtime receipts remain mandatory; a failed application proof never becomes successful because cleanup completed.

## Exact reviewed file pins

Paths relative to `imulab-backend/test/core/sessions/application-recovery/`:

| File | SHA-256 |
| --- | --- |
| `../../platform-e1/terminal-input.mjs` | `d31bee89ab0c55d53c0784e188c3f346bddb0878723d2781f4d7fa970ad7601b` |
| `HANDOFF.md` | `ad4fdd9e7506ced205ad03ab513e59500cc21a3bad0c616e9f79ef10771eeefe` |
| `operator.mjs` | `95dae0d961169dc1a2956c3e9da382da56611bef3d10e310f67d9e57e1138b02` |
| `package.test.mjs` | `d1c881a854d24f7630b2865022cb81c51474dfaffe50aa8557716ec23f84b120` |
| `policy.mjs` | `6481bd97b277ccaa81c186484bbe433467c7d6f3bea99c7504d0475dbfdc48e7` |
| `recovery.mjs` | `e71c721a254edbc58528f864e53bf96e41f78496a38f7681c0add8ff4f132650` |

QA changes only this report and its pinned independent regression. No CORE checkout/runtime edits, managed operation, private entry, dependency installation, new agent or external resource occurred. Branch history is preserved; the failing regression is release evidence, not a reason to weaken its assertion.
