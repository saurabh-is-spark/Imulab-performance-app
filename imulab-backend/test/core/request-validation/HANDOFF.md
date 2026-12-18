# CORE-03 parsed-request validation helper

29 October 2026. Isolated manual CORE delivery under the release at cfe5ebc,
not a Symphony canary or managed application operation. The reserved CORE-05
checkout remains unchanged at310f6ad. Only the three released new files are added.
No reusable schema validator existed in the released source; the existing HTTP
parser and empty-session-body checks do not provide this helper.

## API and schema

`createRequestValidator(schema)` compiles a trusted, application-owned descriptor
once and returns `validate(value)`. Supply already-parsed JSON values, never a
request-supplied schema. The compiled snapshot does not retain mutable descriptor
objects. Validation returns the original value only on success; it does not clone,
coerce, insert defaults, mutate or freeze submitted data. Changes after validation
need revalidation. There are no callbacks, regular expressions or dependencies.

Supported descriptor shapes (all listed properties are required):

- `{ type: "object", fields: { fieldName: descriptor } }`: exact keys; all fields
  required unless their descriptor additionally specifies `optional: true`.
- `{ type: "array", items: descriptor, minItems, maxItems }`: dense JSON arrays.
- `{ type: "string", minLength, maxLength }`: inclusive UTF-16 code-unit lengths;
  no trimming, normalization or domain-specific semantics.
- `{ type: "number", min, max }`: finite numbers with inclusive finite bounds.
- `{ type: "integer", min, max }`: safe integers with inclusive safe-integer bounds.
- `{ type: "boolean" }`: only actual booleans.
- `{ type: "enum", values: [...] }`: 1–32 unique JSON scalars, including explicit
  null when desired; numbers must be finite. No object/array enum members.

Unknown descriptor keys and missing/invalid bounds are configuration errors.
`optional` is only allowed on object-field descriptors and must be boolean; it
permits absence, not undefined or null. Array items and roots cannot be optional.

## Fixed limits and failures

Maximum depth8 (root depth1),128 compiled schema nodes,64 fields per object,
128 UTF-16 units per property name,4096 units per string,256 items per array and
4096 work units per validation. Work counts visited values, container entries and
declared object-field checks, including absent optional fields. The aggregate cap
can reject data that meets each container's individual limit; each call has a
fresh budget. Bounds cannot be raised by schemas or caller options.

Records must have Object.prototype and arrays Array.prototype. Dangerous keys
`__proto__`, `prototype` and `constructor`, extra array properties, sparse arrays,
accessors, symbols and hidden properties are rejected. Enumeration stops at the
container cap before recursively visiting children. Depth and work limits also
stop cyclic or excessively nested synthetic values. This API is for parsed JSON,
not a sandbox for executable JavaScript Proxies or arbitrary objects; it cannot
control their traps or engine-internal enumeration costs. Existing HTTP byte/time
limits and JSON parsing remain required upstream and are not replaced here.

Input failure reuses `RequestBodyError("invalid")`: status400,
`VALIDATION_FAILED`, fixed `Invalid request body.` message. Configuration failure
throws TypeError with fixed `Invalid request validation configuration.` before
producing a validator. Neither error includes submitted keys/values or a cause;
the helper logs nothing. It imports only the existing HTTP error convention and
does not change HTTP, routes, sessions, contracts, authentication or authorization.

## Focused evidence and stop point

Run from this isolated checkout:

```sh
node --test imulab-backend/test/core/request-validation/request-validation.test.mjs
node --check imulab-backend/src/validation/requestValidation.mjs
node --check imulab-backend/test/core/request-validation/request-validation.test.mjs
git diff --check
```

Owner result: **6 passed,0 failed**, no skips/cancellations,42.054708ms. Syntax
checks pass. The initial run exposed shared mutation in the test's schema-snapshot
fixture, affecting two later checks; isolating that descriptor fixed the fixture
without changing validator behavior. Tests cover valid boundaries, strict
types/fields, snapshot isolation, no mutation/defaults, aggregate/depth limits,
schema limits, malicious parsed prototype keys, safe errors and accessor refusal.
No network/provider/database, credentials, managed checks, existing suite reruns,
new agent or investigation of the held staging blocker is part of this delivery.

Stop for independent QA and TL integration. This accepts only the unadopted helper
slice, not complete CORE-03, route adoption, downstream gates, staging composition
or a physical-phone journey. Successful validation grants no permission.
