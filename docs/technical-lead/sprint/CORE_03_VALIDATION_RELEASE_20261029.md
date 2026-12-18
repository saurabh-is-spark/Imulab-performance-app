# CORE-03 request-validation release, 29 October 2026

TL releases one remaining CORE-03 implementation slice through the existing CORE -> QA -> TL workflow. The user has resumed the agreed build, asked that blockers be held separately, and previously instructed that Symphony must not block eligible application work. TL-02 is frozen at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`, satisfying this slice's prerequisite. CORE-05 is not its prerequisite.

This explicitly supersedes the old exclusive Symphony reservation for the request-validation helper. The freeze notice already permits TL to release manual CORE-03 separately. This delivery is not a Symphony canary and cannot establish Symphony readiness. General dispatch remains disabled; any future canary needs a fresh eligible scope, not repetition of this completed work.

## Owner and files

CORE implements on a new isolated branch based on the current integration commit. Preserve the reserved CORE-05 checkout at `310f6ad03a93a7db2f419edb17220591d7d546dd` unchanged. No provider, network, credential or managed operation is included.

CORE may add only:

- `imulab-backend/src/validation/requestValidation.mjs`
- `imulab-backend/test/core/request-validation/request-validation.test.mjs`
- `imulab-backend/test/core/request-validation/HANDOFF.md`

No dependencies, routers, existing HTTP/session modules, shared contracts/providers, database, environment, vendor, deployment or frontend changes. If these paths or a useful equivalent already exist, report that evidence before duplicating them. QA owns its independent review under `tests/security/core03-validation/` and `docs/release/CORE03_VALIDATION_REVIEW_20261029.md`. TL alone integrates and accepts.

## Bounded implementation

Add a small reusable request-validation module for already-parsed JSON values. Reuse existing error conventions: safe status 400 / `VALIDATION_FAILED`, with a fixed message and no submitted values, property names, credentials or health payloads in exceptions or logs. Invalid internal schema configuration must fail closed as an internal configuration error rather than accepting arbitrary input.

Support only the practical primitives needed by the current contracts: strict object shapes with required/optional fields and unknown-field rejection, bounded strings, finite numbers/safe integers with explicit bounds, booleans, finite scalar enums and bounded arrays/nested objects. No coercion, implicit defaults, mutation, user-defined regular expressions, arbitrary callbacks or new validation framework/dependency. Keep schema construction internal, validate its limits, and bound depth and work to prevent recursive or oversized inputs from causing unbounded traversal. Do not add new domain field semantics or alter frozen contracts.

Input is parsed JSON, not executable JavaScript objects. Reject dangerous property keys and unsupported value shapes safely. Return validated data only on success; validation is not authentication, consent or authorization. A successful schema check grants no permission and does not enable a route.

## Evidence and stop point

Run focused synthetic tests for valid boundary values, wrong types/null, missing and unknown fields, no coercion or mutation, array/string/number limits, nesting/work limits, unsafe keys, invalid schema configuration and errors that disclose no submitted content. Include a meaningful malicious-input regression, not a large implementation-mirroring suite. No broad backend or managed suites are needed for an isolated unimported module.

CORE returns its commit, exact changed/untracked paths, focused command/results and a brief handoff identifying the exported API and limitations. QA reviews actual candidate bytes and independently probes distinct failure risks. Reuse owner evidence where adequate; do not repeat unchanged provider, database, session, origin or admission tests.

TL checks ownership and integration bytes after QA acceptance. This accepts only the helper slice. Route adoption, remaining CORE-03 requirements, CORE-05/06/07, FE-02/03 and physical-phone gates remain separate. Do not claim new athlete-facing behaviour, complete CORE-03 or a working staging journey from this helper.

No new paid resource, external action, production deployment or main merge is authorised. EH-001 remains in the handover queue and is not being investigated by this assignment.
