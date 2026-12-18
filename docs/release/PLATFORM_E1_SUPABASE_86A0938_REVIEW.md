# QA: Supabase provider correction and inactive acceptance

10 October 2026. **ACCEPTED for inactive integration.** Correction `86a09387881b1e7b57f02c4047c6335944897b79` closes the sole blocker in QA `1625971bf5a87f856563e596efbad30122df82b6`. This disposition covers the exact adapter chain `ac99f2d170f0a5122e2910272dcb1953180fad81` + `f709b4f102618dc8e966c068b3d03fc9cd4ee2c8` + `86a09387881b1e7b57f02c4047c6335944897b79`, together with TL's central `jose`6.2.12 package/lock and grant delta `17e5b0bd40a2563304042c0660616644a5ac7471` (CORE `8312e858ddef91ba4cd69899a6ca644ac650753d`). No further concrete blocking finding in this correction.

## Correction and integrity

The delta changes only the adapter, its provider test and handoff. Its sole runtime change is `imulab-backend/src/auth/supabaseProvider.mjs:202`: optional JWK `ext` must be boolean before the key set can enter the cache or resolver. This closes the exact provider-metadata-to-credential401 path reproduced by QA. Other resolver selection fields were already validated. The correction does not change the no-matching-key/signature mappings, endpoint selection, time rules, provider authority or cleanup behavior.

The owner adds boolean-ext controls, malformed ext values with repeat-call assertions, and focused malformed `key_ops`/`use`/EC-point cases. The handoff explicitly retains both earlier review gaps and QA's red result; it does not claim QA acceptance or reclassify the old failure as a pass.

All three corrected files match immutable Git and the clean CORE worktree; both declared tested hashes match:

| Path under `imulab-backend/` | SHA-256 at `86a0938` |
| --- | --- |
| `src/auth/supabaseProvider.mjs` | `e64658d5805a811309725257acfbd5c2c88ee37e914960b56f1818ca4199d698` |
| `test/core/sessions/supabaseProvider.test.mjs` | `77a9f6b3f75b296fd24f5ee82b758a3de46263d77024f23b285d2ad6797a48df` |
| `test/core/sessions/SUPABASE-PROVIDER-HANDOFF.md` | `59fd94ff1670d5ad589e888112914e7dae6003bfa27572e968699ae07acca9e0` |

Package, lock and grant still match TL `17e5b0b` byte-for-byte; there is no new dependency delta. Reuse the exact dependency pin, local installed-package comparison and bounded source assessment in `PLATFORM_E1_SUPABASE_F709B4F_REVIEW.md`, rather than repeating that review. Accepted authority/private helper/lifecycle/clock/persistence remain byte-unchanged from `bc4b352`.

## Independent closure evidence

Repinned only the expected adapter SHA-256 in `tests/security/platform-e1/review-f709b4f.test.mjs`; assertions, valid-signature control, malformed-ext input and offline guard are unchanged. The filename is retained to identify the original finding. Ran exactly this one check:

```sh
CORE05_PROVIDER_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app node --test tests/security/platform-e1/review-f709b4f.test.mjs
```

**1 test passed, zero failures/skips/cancellations, exit0, 58.546041 ms.** Healthy boolean-ext control verifies; the same signed token with malformed provider `ext: "true"` now returns `{code: "AUTHENTICATION_UNAVAILABLE", status: 503}`. Exactly two injected JWKS replies and zero network attempts. Regression SHA-256: `4ddddef78ef316df477c5690ce178827a759228dd80484050b802c06eb654a1b`. Nodev24.13.0 executable SHA-256 remains `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287`. Output provenance is this QA chat's tool result.

Reused, without rerun, CORE's updated report of **41 passing provider results (40 leaves plus parent), zero failures/skips/cancellations, 319.983958 ms**. These remain owner-reported local synthetic-signature/transport-double checks, not QA execution or managed provider/TLS evidence. The original red review `PLATFORM_E1_SUPABASE_F709B4F_REVIEW.md` is unchanged; its original hash-pinned regression and failed outcome remain preserved in `1625971`.

## Disposition and remaining gates

**TL may integrate this exact inactive adapter chain and central dependency delta.** Prior assessment of fixed endpoints/ES256/SQL-supplied time, uncached exact-token checks, safe modern/legacy provider errors, subject comparison, bounds/cancellation, privacy and single-attempt outside-SQL cleanup is reused; the separately reproduced malformed-JWKS blocker is now closed. No full/provider/lifecycle/managed suite was repeated by QA, no agent was created, and QA changed no runtime code or dependency.

This does not activate application routes, grant deployment/staging approval or accept whole CORE-05, QA-02 or phone behavior. Real project/issuer/source-hook bindings, production budgets/schema/privileges/bootstrap, operation/resource/AAL/replay policy, DTO/error mapping and separately reviewed application composition remain release gates. Earlier managed run7/8/13 evidence retains its original scope, including run13's unaccepted complete-in-window procedure. Canonical QA counts are unchanged; this one targeted closure is separate review evidence.
