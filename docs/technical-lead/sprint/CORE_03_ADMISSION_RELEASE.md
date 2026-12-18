# CORE-03 bounded local request admission release

30 September 2026. TL releases the next independent CORE-03 slice. TL-02 is
frozen; transport, safe shared AI catches and origin controls are accepted through
877aeab. CORE-05 is not a prerequisite. Whole CORE-03 remains open; the schema
helper is still reserved for Symphony. No identity or domain ticket is released.

Use the existing CORE task and worktree99f4. Verify the checkout is clean, preserve
the accepted origin branch4e157b4 and the held core-access975adda, and create
codex/sprint-core-admission from the integration commit containing this release.
Do not overwrite existing work or redo accepted implementation.

## Ownership and integration seam

Permitted edits: imulab-backend/src/http.mjs, imulab-backend/src/server.mjs and
imulab-backend/test/core/admission/ only. Keep all other files unchanged. No new
dependencies, database, auth/session, provider, deployment, schema-helper or
contract changes. No real data, external calls or credentials in tests.

TL has added classifyRequestAdmission(req) to the shared router. It uses the same
pathParts and method normalization as routeRequest. Groups: health for GET /health;
auth for POST /auth/login; expensive for POST /clients/:id/ai/{summary,
recommendations,qa}, /clients/:id/panels and /integrations/:lab/reconcile; standard
otherwise. Variations accepted by routeRequest must get the same group. Unknown
paths still get the standard limit. Do not edit the router; report any discrepancy
for TL to fix centrally. This classifier alone does not enable any capability.

Implement createRequestAdmission in http.mjs and an optional third options
argument to createRequestHandler: { admission, classifyRequest }. Keep existing
two-argument focused test harnesses compatible. server.mjs MUST instantiate one
shared admission controller for the entire server and supply the TL classifier;
never allocate a controller per request/connection. No environment opt-out or
runtime configuration expansion. Tests may inject a monotonic clock through the
controller factory; effective server defaults are fixed and immutable.

## Technical decisions

Use token buckets and immediate admission/denial, with no pending work queue.
These are bounded local/demo safety defaults, not approved deployment sizing or
distributed, per-user or per-IP quotas. Deployment/proxy policy remains separate.

| Bucket | Initial/burst tokens | Refill tokens/minute | Maximum active work |
|---|---:|---:|---:|
| All non-health requests together | 120 | 120 | 8 |
| Auth group, additionally | 12 | 12 | 2 |
| Expensive group, additionally | 24 | 12 | 2 |
| Health only, separate reserved capacity | 120 | 120 | 2 |

Fixed process-local state only: no table keyed by URL, user ID, email, token, IP,
Origin or other attacker input. Ignore forwarded/client identity headers for
capacity decisions. A caller cannot evade a group by changing client/lab IDs,
query strings, repeated/trailing separators or equivalent dot-segment paths.
Do not invent a trusted proxy or bind quota to unverified credentials.

Admission order: retain origin/preflight handling, then classify/admit before
router dispatch/body reads. Valid preflight/plain OPTIONS remain no-effect204;
origin failures remain403. Work/health budgets are separate so a saturated work
pool cannot starve its bounded health probe. Non-health requests must acquire both
global and applicable group budget atomically. Rejected requests consume no
partial tokens or slots; accepted requests consume tokens even if later invalid.

Use a monotonic elapsed-time source for refills; clock rollback cannot refill or
create capacity. Unknown/internal group or invalid clock state fails safely and
cannot bypass admission. Check token and active-work limits atomically before
any asynchronous yield. State size remains constant under adversarial keys.

Capacity denials: HTTP429, frozen safe RATE_LIMITED envelope, fixed message,
server-generated requestId, retryable:true, Cache-Control:no-store and integer
Retry-After >=1. For token exhaustion compute a rounded-up wait; concurrency
denials may use1 second as a retry hint, not a completion guarantee. Preserve CORS
and safe correlation behavior. Close/reject unread bodies using the accepted
transport cleanup; never reflect sensitive headers, payloads, URLs or counters.
No automatic retry of a mutation is added.

Hold each admitted slot until BOTH route execution settles and the response
finishes/closes. A disconnect or early response must not release an outstanding
provider promise and admit replacement work. Release exactly once on success,
throw, body error and disconnect after actual work settles. Do not release merely
because a timer fires. This slice does not add provider cancellation or claim an
end-to-end provider deadline. Hung work may occupy its finite slot and fail later
admissions closed. Retain existing body/header time bounds. No background cleanup
timer is needed for a fixed-size token bucket.

## Acceptance and handoff

Implement the bounded code now, not only a proposal. Focused synthetic tests must
prove token exhaustion/refill/rollback, exact Retry-After and envelope, positive
controls, shared global/group atomicity, no identity/header/path evasion, constant
state, no queued dispatch, health reservation, concurrency and disconnect/early
response behavior, safe error cleanup and recovery after true completion.
Use actual local HTTP for admission ordering, simultaneous work and cancellation;
block external provider transport. Also test the actual server entrypoint uses a
shared controller and the TL classifier. Avoid real provider/SDK execution.

Run the existing15 origin and15 transport tests plus backend16 CORE regressions
once after implementation; preserve their expectations. Submit one scoped commit,
test commands/results and conservative limitations. If a test or ownership issue
arises, return the exact finding; do not broaden scope or weaken the frozen
contract. TL will independently test the combined server, including the accepted
shared AI error paths. No full CORE-03, staging, security or downstream acceptance
is implied. No main merge, deployment, vendor action or Symphony activation.
