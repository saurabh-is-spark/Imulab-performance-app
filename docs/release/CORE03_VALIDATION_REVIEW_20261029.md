# CORE-03 validation helper: independent QA review

29 October 2026. **ACCEPTED slice: unadopted parsed-request validation helper.** No blocking finding within the released contract. Candidate `c72bedf46199dbffe1e68d88f14581afa1ceb1d8` is the direct child of release/base `cfe5ebcbe5ef661c517ca8f2c66c6606f90c4e82`. TL integration and route adoption are separate; this does not complete CORE-03 or establish athlete-facing behavior, staging readiness or Symphony acceptance.

## Provenance and scope

- Read the exact release at `docs/technical-lead/sprint/CORE_03_VALIDATION_RELEASE_20261029.md` in cfe5ebc. Release SHA-256: `f909cff8873e5cda2c9df9e0bb40f2b63431f57f1890c7b7fd51728f9ce8c66a`.
- Candidate checkout `/Users/christymarshall/.codex/worktrees/core03-request-validation/IMULAB_app`, branch `codex/core03-request-validation`, is clean at the exact candidate. Independent Git/byte checks confirm exactly the three allowed additions, direct ancestry, and live files identical to immutable candidate blobs. No existing runtime/shared file changed.
- QA uses `codex/core03-validation-qa`, created from cfe5ebc in its existing clean worktree. Prior branch `codex/platform-e1-qa` remains preserved at `4b29c358c3ff89b640fdf67fa48da51f0695376a`. Candidate code was read/imported from its own checkout, not copied or modified.
- QA writes only `tests/security/core03-validation/review-c72bedf.test.mjs` and this report. No agents, external messages, dependencies, credentials, network/provider/database/managed operations, deployment or production/main changes.

## Source assessment

- **Strict types and shape:** explicit object fields, required-by-default fields, boolean optional markers and unknown-field rejection. Strings have inclusive code-unit bounds; numbers require finite values and finite explicit ranges; integers additionally require safe-integer inputs and bounds. Booleans do not coerce. Enums contain bounded unique scalar values, with null only when explicitly listed. Arrays have bounded lengths and recursively validated dense items. No defaults, input mutation, regexes, callbacks or domain-specific semantics.
- **Schema snapshot:** internal descriptors compile to private nodes, Maps and Sets; primitive limits and optional flags are copied, not borrowed. Invalid or unsupported configurations throw the fixed TypeError before a validator is returned. Structural descriptor changes cannot change an already-created validator or another validator's snapshot.
- **Bounded traversal:** depth8, schema nodes128, object fields64, property names128 code units, strings4096, arrays256 and validation work4096. Container limits precede child traversal; values, container entries and declared object-field checks consume work, including absent optional fields. Budgets are fresh per compilation/call. Shared descriptor references count at each schema position rather than bypassing the cap.
- **Dangerous keys and errors:** `__proto__`, `prototype` and `constructor` are refused in schemas/data. Descriptor inspection rejects unsupported shapes without invoking accessors. Input failures reuse the unchanged `RequestBodyError("invalid")`: status400, VALIDATION_FAILED, fixed `Invalid request body.` message, no submitted values/names/cause. Internal failures use fixed `Invalid request validation configuration.` with no request status/code. The helper logs nothing.
- **Isolation:** only the existing HTTP error module is imported. Its bytes match the base; SHA-256 `84343b3e9febdef43cf5c6ef034c31d1bf64ec2cff2170c1d935761c064fc404`. A source-reference scan found no route/application adoption. Validation is not authentication, authorization or consent.

## Evidence reused

Reviewed the actual owner test and handoff, reusing the reported **6 passed / 0 failed**,42.054708ms, rather than rerunning that suite. It covers scalar/container boundaries, null/wrong types, no coercion/defaults/mutation, descriptor value snapshots, missing/unknown fields, finite/safe numeric limits, depth/aggregate-work failures, unsafe parsed JSON keys, fixed errors and invalid configuration. Its initial fixture-isolation issue is described in the handoff; no validator behavior change is attributed to that fixture correction.

No prior identity, provider, database, HTTP/session, admission or broader backend suite was rerun.

## Independent gap probes

Command from the QA checkout:

```sh
CORE03_VALIDATION_ROOT=/Users/christymarshall/.codex/worktrees/core03-request-validation/IMULAB_app \
node --test tests/security/core03-validation/review-c72bedf.test.mjs
```

**3 passed / 0 failed**, no skips/cancellations,66.079ms:

1. **Structural snapshot and optional:false** (2.3185ms): mutate required flags, remove a field and add a sensitive-name field after compilation; a second validator sees the revised descriptor while the first remains strict. Parsed JSON fields named `toString`, `hasOwnProperty` and `valueOf` validate as ordinary declared own properties. Cross-schema inputs fail safely, with original data unchanged and no missing-field defaults.
2. **Exact schema budget with shared descriptors** (1.215291ms):64 fields comprising63 array/boolean descriptors plus one boolean compile at exactly128 nodes. Replacing the last boolean with the shared array descriptor reaches129 and fails with the fixed configuration error. Existing validators remain unaffected and a later valid compilation succeeds.
3. **Absent optional fields at the work boundary** (3.05725ms):63 empty parsed objects against63 optional fields consume exactly4096 units (`1 + 63 + 63 × (1 + 63)`) and pass.64 objects consume4161 and fail, despite satisfying individual array/object limits. A subsequent boundary call passes; rejected input stays unchanged, no defaults appear, and the error does not disclose the sensitive schema-field marker.

The probe pins candidate helper bytes before import. Probe SHA-256: `9a9f36cea1381217d37dff7977dd3030a7500fde00f656338f5430f80e67e075`. Probe/candidate syntax and candidate/QA whitespace checks pass. These three synthetic leaves are the complete independent behavior run.

## Exact candidate file hashes

Paths relative to the repository root:

| File | SHA-256 |
| --- | --- |
| `imulab-backend/src/validation/requestValidation.mjs` | `8a90a3100a246badc30876777cdae91189209d1998a762919a173185573995f5` |
| `imulab-backend/test/core/request-validation/request-validation.test.mjs` | `f065cbb8fa826c884ffa55f3d99c285c99a0985540abbb46d13b37164833bb6e` |
| `imulab-backend/test/core/request-validation/HANDOFF.md` | `370bb917351782e3f362c8ec8e6d6757b5deee9c1a51e2e89f0a0d62a6dea945` |

## Acceptance limits

Schemas remain trusted application configuration; inputs are already-parsed JSON, not adversarial JavaScript Proxies or executable objects. This helper does not bound JSON parsing, engine-internal property enumeration/allocation or total HTTP bytes/time; existing upstream limits remain required. Strings use UTF-16 code units without normalization. A valid local shape can exceed the aggregate work cap. Returned data is the original mutable reference: later modification requires revalidation. These documented limits are not new domain rules or blockers to the released slice.

Only this helper slice is accepted. TL owns integration; route adoption, remaining CORE-03 requirements, CORE-05/06/07, FE-02/03, physical-phone gates and all managed/password checks remain separate. EH-001 remains held and was not investigated. This is manual CORE delivery, not a Symphony canary or readiness result.
