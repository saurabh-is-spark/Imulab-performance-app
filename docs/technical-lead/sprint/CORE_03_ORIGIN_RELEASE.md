# CORE-03 explicit browser origin policy release

30 September 2026. TL releases this separate bounded CORE-03 slice while managed
CORE-05 awaits provider clarification. Frozen TL-02 is its satisfied prerequisite.
The accepted transport slice is20a4b19. The request-schema helper remains reserved
for the nominated Symphony canary. No dependent runtime ticket is released.

## Owner and exact scope

Use the existing IMULAB – CORE task/worktree99f4. Preserve the clean submitted
request-bounds branch357e892 and held core-access975adda. Create
codex/sprint-core-origins from the integration commit containing this release.
Do not reset or overwrite any existing branch/work. Stop if the checkout is dirty.

Permitted paths only:
- imulab-backend/src/env.mjs
- imulab-backend/src/http.mjs
- imulab-backend/src/server.mjs
- imulab-backend/test/core/origins/ (focused tests and handoff)

Replace the wildcard CORS response with explicit, request-local origin handling.
No router edit by CORE; submit exact TL glue requirements if needed. TL concurrently
owns only the three AI route catch paths, with separate independent error probes.
Preserve request-bounds interfaces and the existing auth.test Buffer fixture.
No schema helper, identity/session, policy authorizer, database, vendor integration,
client provider, package, deployment or production-mode change.

## Technical decisions for this bounded slice

- IMULAB_ALLOWED_ORIGINS is an optional JSON array of exact serialized HTTP(S)
  origins, validated by env.mjs before runtime imports. Unset means an empty
  allowlist, not wildcard or arbitrary reflection. Explicit empty is permitted
  for local native/service clients. Invalid syntax, duplicates, nonstrings,
  credentials, wildcard, null/opaque origins, path/query/fragment, noncanonical
  serializations or excessive values fail with a fixed safe configuration message
  containing no submitted values. Bound to32 entries and8192 config characters.
- HTTPS origins may be explicitly configured for later reviewed use; HTTP is
  accepted only for localhost or loopback IP literals under the current demo
  runtime. No real staging/production origin is approved by this change. Ports
  are exact; no suffix/domain wildcard matching or implicit localhost port range.
- An absent Origin is not an authentication assertion: native/service requests
  retain existing behavior and receive no CORS permission headers. A present
  Origin must be one exact allowlisted string; null, multiple, malformed or
  unknown values fail with safe403/FORBIDDEN before dispatch or body processing.
  Never derive permission from Referer, Host or forwarded headers.
- Allowed requests receive Access-Control-Allow-Origin for that exact allowed
  origin plus cache-safe Vary: Origin (without clobbering other Vary values).
  Never emit Access-Control-Allow-Credentials or wildcard. Preserve correlation
  and the safe envelope even for denials; do not leak rejected origin values.
- Preflight requires an allowed Origin, a valid requested method and only approved
  requested headers. Methods are GET,POST,PUT,PATCH,DELETE,OPTIONS to match the
  current router; allowed headers are Content-Type,Authorization,
  X-Lab-Webhook-Secret (case-insensitive comparison, fixed output). Reject
  unsupported/ambiguous method/header input with safe403; no raw reflection.
  Do not invent idempotency/schema headers before their route contracts exist.
- A plain OPTIONS without Origin and Access-Control-Request-Method may preserve
  the existing no-effect204 behavior, with no CORS grants. A preflight-shaped
  request missing either requirement denies. Distinguish no Origin from literal
  Origin:null. Preflight must have no domain/seed/vendor side effects.
- All responses, including transport failures, must avoid the old wildcard.
  Direct helpers used outside createRequestHandler must fail closed (no CORS
  grants), not secretly restore global defaults. Production startup remains
  disabled; no environment-mode redesign in this slice.

This is a browser-origin restriction, not CSRF/authentication or complete route
admission acceptance. Approved deployment allowlists, proxy behavior, rate and
concurrency policies, schema validation and route-specific registration remain.

## Required acceptance evidence

Focused synthetic tests must show config rejection before imports/side effects,
empty/explicit lists, exact origin/port matching, opaque/null/malformed/duplicate
Origin rejection, disallowed-origin no dispatch, allowed/native positive controls,
preflight method/header restrictions, no arbitrary header reflection, Vary
preservation, no wildcard/credentials and correct headers on safe body errors.
Use actual loopback HTTP in addition to small deterministic config checks.
Prove concurrent requests cannot exchange origins. Preserve the accepted15
request-bounds and16 CORE regressions plus backend checks. No managed-bridge,
provider/network or broad unrelated suites. No weakening existing expectations.

Submit one commit with exact paths, command results, conservative limitations and
any TL router proposal. TL reviews and independently checks the real server before
accepting only this slice. Do not spend a turn on a plan alone; implement the
bounded work. Main, CORE-05, FE-02 and downstream holds remain intact.
