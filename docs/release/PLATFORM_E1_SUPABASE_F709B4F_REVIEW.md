# QA: inactive Supabase provider adapter

10 October 2026. **NEEDS FIX: one independently reproduced error-classification blocker.** Reviewed original `ac99f2d170f0a5122e2910272dcb1953180fad81` plus correction `f709b4f102618dc8e966c068b3d03fc9cd4ee2c8`, with central dependency/grant `17e5b0bd40a2563304042c0660616644a5ac7471` (CORE cherry-pick `8312e858ddef91ba4cd69899a6ca644ac650753d`). This review does not accept active composition, staging, whole CORE-05 or phone behavior.

## Blocking finding

**P2 — malformed provider key metadata becomes credential401.** In corrected `imulab-backend/src/auth/supabaseProvider.mjs:199`, the JWKS loop validates several key properties but not `ext`. A well-formed, matching ES256 public key with `ext: "true"` passes this loop and is cached. The pinned `jose` local resolver rejects a non-boolean `ext` when selecting usable keys (`node_modules/jose/dist/webapi/jwks/local.js:6`), raising `ERR_JWKS_NO_MATCHING_KEY`. The adapter's mapping at `src/auth/supabaseProvider.mjs:226` converts that provider-data fault into `INVALID_CREDENTIAL`401 rather than `AUTHENTICATION_UNAVAILABLE`503.

QA reproduced this with the same valid signature, claims and `kid`: boolean `ext: true` verifies successfully; changing only provider JWKS metadata to string `ext: "true"` returns401. No token-selected endpoint, invalid signature or expired credential is involved. This violates the grant's known-invalid versus dependency-uncertainty distinction and the handoff's malformed-data503 claim. It denies a valid credential for a provider-data failure; no unauthorized access or durable terminal revocation was demonstrated by this reproduction.

**CORE action:** validate optional `ext` and any other resolver-relevant metadata before accepting/caching the JWKS, so malformed provider data stays503. Preserve legitimate unknown-`kid`401 after a valid bounded key lookup; do not blanket-remap all no-matching-key failures. Add only the focused malformed-metadata regression and update the affected handoff. QA does not modify the adapter or duplicate CORE's legacy-error tests. Acceptance remains held pending that correction.

## Reviewed scope and integrity

The two adapter commits affect only the new adapter, its focused test and handoff. The intervening central grant adds only its document plus the package/lock dependency delta. All three candidate files match immutable Git and the current CORE worktree; both handoff-declared tested hashes match:

| Path under `imulab-backend/` | SHA-256 at `f709b4f` |
| --- | --- |
| `src/auth/supabaseProvider.mjs` | `64bceb8bbf0389ff0059a011ba8db6d99bccea861c1fba5de7c4e3b02ca18f4b` |
| `test/core/sessions/supabaseProvider.test.mjs` | `099b5a174a8dd3fde477fdcf2a82c0123df80505f19e206e92c2e5a766b04ac8` |
| `test/core/sessions/SUPABASE-PROVIDER-HANDOFF.md` | `a51579fdab8566b99cb81a4f872238c0e8c70647db6ce04f650739249c850157` |

Package, lock and grant match TL `17e5b0b` byte-for-byte. The precise dependency change is root dependency `"jose": "6.2.12"` plus its sole `node_modules/jose` lock entry: version6.2.12, registry tarball `https://registry.npmjs.org/jose/-/jose-6.2.12.tgz`, integrity `sha512-9NiFmJEex0sy2Dk58j2UGBSHgUs2ypF9eZSu4L6vjOX3Dp96Sw1F3uL+H+D1sx02jZZdzUT0HgvCy59CuvXcWw==`, MIT license and sponsor metadata. No other dependency, script or transitive package is added. Installed CORE/TL `jose` directories compare identical; installed metadata reports6.2.12 with no runtime dependencies or install lifecycle scripts. This is a local pin/content review, not a registry re-download, advisory audit or deployment-runtime certification.

Accepted authority, private helper, lifecycle, clock and persistence files are byte-unchanged from `bc4b352`; QA `6bfca69` and earlier acceptance scopes are reused.

## Material assessment

- Fixed project-derived HTTPS issuer/JWKS/user/local-sign-out paths, publishable-key syntax and explicit budgets are enforced. Native HTTPS fixes host/SNI/443, certificate verification and roots, disables agent reuse and rejects redirects/compression. Token-selected key URLs/material are rejected; only exact-token user/cleanup calls carry Authorization. No signup, refresh, admin, database, route or startup path is introduced.
- Verification uses the pinned library for ES256 and exact issuer, with exact authenticated audience, UUID subject/session, human role/assurance, non-anonymous status and a signed original anchor. SQL-supplied `nowMs` drives the clock: zero exp/nbf leeway, inclusive30-second future-iat allowance, no future original anchor, safe integer timestamps and maximum900-second token lifetime. Only required claims escape; JWT role is not application authorization.
- Public keys alone are cached with monotonic TTL/cooldown and key-count limits. Cold concurrent verification shares a key fetch; unknown keys get at most one eligible fetch and expired-cache outage has no stale fallback. Per-operation timeout, abort signals, post-await deadline checks, bounded headers/bodies and late-response cancellation contain transport/verification work. The malformed-key blocker above prevents accepting the error taxonomy as complete.
- Current-user checks make independent uncached exact-token requests and return the actual subject, not an invented session identifier. The accepted helper compares that subject against verified claims. Unknown/server/rate/malformed responses stay503 in the reviewed paths except the identified JWKS case. Nonempty ban metadata alone remains uncertainty rather than inferring irreversible revocation from a possibly historical timestamp.
- `f709b4f` correctly restores retained probe normalization: an own legacy `error_code` takes precedence, and an accompanying `code` must match the numeric HTTP status or the same retained reason. Conflicts, unknown/null legacy fields, numeric strings and unsafe statuses do not fall back to a modern credential reason. Both check and cleanup use this normalized result, closing TL's original false-invalid/cleanup ambiguity.
- Local sign-out sends once, without retry:204 or normalized known session absence succeeds, other retained credential errors are401, uncertainty503. The unchanged lifecycle commits local revoke/fence/audit before cleanup outside SQL; a timeout cannot restore local access and does not prove the remote effect absent. No raw credentials/provider errors are returned or logged by this adapter. Trusted transport injection remains an internal test seam, not request configuration.

## Execution evidence

Reused CORE's reported **40 passing results (39 leaves plus parent), zero failures/skips/cancellations, 325.802416 ms**, from the affected provider test file only. The earlier32/37-result runs and the original uncovered normalization gap remain recorded in the handoff. These are owner-reported synthetic-signature/in-memory transport and native-request-double checks, not an independent QA rerun or managed TLS/provider execution. The candidate contains no raw execution log; its handoff identifies chat tool output as provenance.

The distinct source risk justified exactly **one QA regression execution**, retained in `tests/security/platform-e1/review-f709b4f.test.mjs:18`. It is intentionally red on the reviewed candidate, not an assertion of the buggy behavior as success:

```sh
CORE05_PROVIDER_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app node --test tests/security/platform-e1/review-f709b4f.test.mjs
```

Result: **1 test, 0 pass, 1 fail, zero skipped/cancelled, exit1, 61.086792 ms**. Healthy control passed; exactly two injected JWKS replies; existing QA offline guard recorded zero network attempts. Expected `{code: "AUTHENTICATION_UNAVAILABLE", status: 503}`; observed `{code: "INVALID_CREDENTIAL", status: 401}`. Candidate SHA-256 is checked before import. Nodev24.13.0 executable SHA-256: `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287`; regression SHA-256: `f90a8e34a493ae567002e99483b90e495f0698e231c2cba88e9f54d7c73869b4`. Output provenance is this QA chat's tool result, not a separate raw log.

QA made no provider/browser/database requests, accessed no private ledger or credentials, installed no package, created no agent/resource and changed no runtime code. No lifecycle, boundary or managed suite was repeated. Canonical QA counts and accepted run7/8/13 scopes are unchanged, including run13's unaccepted complete-in-window timing procedure. After this blocker, real project/source-hook bindings, production budgets/schema/privileges/bootstrap, operation/resource/AAL/replay policy, DTO/error mapping and separately reviewed runtime activation remain release gates.
