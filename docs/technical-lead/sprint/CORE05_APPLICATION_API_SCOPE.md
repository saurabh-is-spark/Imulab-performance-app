# CORE-05 application-session API increment

12 October 2026. User authorizes focused local implementation and verification,
then CORE to QA to TL review. Managed staging requires a new specific approval.
The direct run 5ab11197-73b8-4dff-8ea2-5f3954b9a302 is accepted and consumed;
it cannot authorize another managed operation. Integration baseline: f1ecfe5.

## Application outcome

A real local HTTP request carrying a verified synthetic provider credential must
activate or use its persisted application session and return only its own safe
session identity. Expiry, revocation and logout use the accepted lifecycle and
durable store. This is application integration, not another stand-alone test tool.
Supabase remains selected; no provider architecture or frozen security change.

## Bounded surface and policy

- POST /auth/session activates the already approved bound principal from the
  bearer credential. No signup, email lookup, password broker, automatic bootstrap,
  caller-selected role, subject or capability. Reject unexpected input fields.
- GET /auth/session returns the frozen safe session projection for the current
  actor, through accepted fresh authority and persisted state. No contact/profile
  details, provider tokens, credentials or stored-row spread. Determine effective
  expiry from the accepted clock and pre-renewal limits, not a new client clock.
- POST /auth/logout revokes the current application session using the accepted
  local-commit-before-provider-cleanup ordering. Preserve uncertain failure and
  cleanup semantics; no invented global logout implementation.
- This is the narrow CORE-06 prerequisite slice for own-session operations only.
  All other application/domain/service routes stay inaccessible in this trusted
  application composition, apart from existing safe health/CORS handling. No
  fallthrough to demo/legacy routes, including /auth/login, users, global panels,
  coach, admin, AI, lab and wearable endpoints. Demo remains explicitly separate.
- Bearer parsing must reject absent, malformed, duplicate or conflicting sources;
  do not accept query/body credentials. Preserve frozen 401/403/concealed404 and
  uncertainty503 semantics, safe errors, request IDs, bounded admission/body work,
  no-store responses and cancellation. No cached protected identity response may
  bypass the fresh authority/revocation boundary.
- Document exact DTO and method/body/status mapping before TL wires the shared
  router. Existing frozen domain meanings remain intact. Any required semantic
  change must be surfaced before implementation, not silently redefined.

## Ownership and local execution

CORE may implement new/narrow modules under imulab-backend/src/auth/ and
src/handlers/ for this session surface, a small application/server composition
module, and necessary scoped changes to src/server.mjs, src/env.mjs and src/http.mjs.
Minimal changes to accepted auth modules are allowed only for the actual HTTP
binding and safe actor/expiry projection, with distinct regression evidence.
No persistence migration, grant, provider schema or dependency change is granted.

Focused tests, fixtures and handoff belong under test/core/sessions/. Reuse the
accepted source, existing disposable PostgreSQL tools and provider transport/signing
fixtures. Test actual HTTP/application composition against real local PostgreSQL,
not just a stub of createSessionRuntime. Keep test injection explicit and outside
managed/production startup. No default/demo/mock fallback in trusted composition.

TL alone edits src/router.mjs and any shared package/configuration files. CORE
provides the smallest proposed router patch under test/core/sessions/ for central
application. Do not edit other owner paths. Production startup must stay disabled;
the local application factory must nevertheless be executable and covered through
the real HTTP transport. Do not introduce an unreviewed managed launch switch.

## Focused acceptance

Demonstrate activation, safe own-session response, persistence after application
reconstruction, same-session refresh continuity, logout denial and A/B isolation
through HTTP using the actual registered schema, provider adapter and session
composition. Cover missing/forged/expired/revoked credentials, unsupported routes,
attempted identity/role injection, provider/database uncertainty, no token leakage
and request cancellation/final-response boundaries where changed. Preserve exact
idle/absolute expiry and tombstones, source/session/subject binding, current-user
verification and final pre-COMMIT checkpoint. Add only distinct HTTP/composition
coverage; reuse accepted unchanged component and managed provider evidence.

Return a scoped commit, exact tested hashes, commands/results, cleanup evidence,
router patch and concise handoff. QA reviews actual source and runs only checks
needed for changed behavior or a concrete outstanding risk. TL applies/reviews the
shared patch and verifies final integration at the changed boundaries. Passing
fixtures do not establish real Supabase application or physical-phone acceptance.

## Next managed proposal

After local acceptance, describe the smallest real staging application-session
operation: exact code/config/route/DTO pins, role and hook state changes if any,
synthetic identities, private secret handling, data/session changes, time budgets,
rollback/cleanup and independent evidence. Reuse accepted direct and provider
facts; do not rerun their old schedules. No managed execution, new window, password
request, role enablement, hook activation, deployment or paid resource is released
by this local grant. CORE-07, CORE-08 and FE-02/03 retain their remaining gates.
