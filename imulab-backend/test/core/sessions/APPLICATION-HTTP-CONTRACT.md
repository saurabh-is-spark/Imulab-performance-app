# Own-session HTTP contract

12 October 2026. Local candidate under CORE05_APPLICATION_API_SCOPE.md; not a
startup, managed-execution or deployment release. Frozen identity meanings are
unchanged. All IDs, roles and capabilities are verified server state.

| Method / exact path | Input | Success |
| --- | --- | --- |
| POST /auth/session | One Authorization Bearer JWT; empty body or `{}` | 200 safe session DTO after accepted activation and fresh authority read |
| GET /auth/session | Same | 200 safe session DTO through fresh authority and persisted session |
| POST /auth/logout | Same | 200 `{revoked:true,cleanup:"succeeded"\|"failed"\|"not_attempted"}` after accepted lifecycle |
| GET /health | No credential needed | Existing 200 `{ok:true,service:"imulab-backend"}` |
| OPTIONS | Existing exact-origin/header/method CORS policy | Existing 204; grants no application authority |

Safe session DTO is exactly `{user:{id,role,displayName,capabilities},expiresAt}`.
`id` is the internal bound subject; `role` and `capabilities` are freshly checked
authority, never fields from a stored user record. Only displayName is projected
from the own user record (legacy name fallback; empty string if neither exists).
No profile/contact details, session/provider IDs, assignments or credentials are
returned. This is not a credential broker: there is no provider credential response.
`expiresAt` is the accepted SQL-clock-based minimum of token, immutable 12-hour
absolute and pre-renewal 30-minute idle deadlines. Request activity still follows
the accepted final pre-COMMIT checkpoint; no client-clock renewal is invented.

Only the three literal session paths exist. Others, including legacy login,
users, resource IDs, admin/coach/panels, AI, labs and wearables, return concealed
404 without legacy dispatch. Wrong methods on session paths return 405/Allow.
Absent/malformed/duplicate Authorization or competing cookie/proxy/token headers,
and any query string on a session path return 401. No URL/body credential is used.
Every supported session request consumes at most 1024 body bytes within 1000ms;
only absent content type or application/json (optional UTF-8 charset) is accepted.
Only an empty JSON object or empty body is accepted; unexpected fields/arrays/null,
malformed JSON or nonidentity encoding return 400; oversize returns 413.

Verified missing/forged/expired/revoked identity is 401; accepted authority's general
action denial is 403. Unsupported resource paths are always concealed 404.
Authentication/storage uncertainty is safe 503. COMMIT_OUTCOME_UNKNOWN is 503 with
retryable:false: no blind retry/replay or claim that the write did not happen.
Logout provider cleanup failure does not restore the committed local session;
its safe 200 cleanup state is distinguished from an uncertain commit/receipt 503.
Errors are `{error:{code,message,requestId,retryable}}`, without raw causes.
X-Request-ID is server-generated. Responses have Cache-Control:no-store; protected
GET ignores conditional-cache headers. Admission is the existing bounded auth
group; health retains its reserved group. Request cancellation/response disconnect
aborts accepted authority; its commit uncertainty and cleanup rules remain intact.
The overall configured request deadline aborts work. Accepted runtime errors get
25ms to report their precise outcome; if a dependency still has not settled, HTTP
ends with safe 503 and retryable:false, without claiming rollback. Late success
cannot write again. Admission remains held until both work and response settle.

Composition is `createApplicationServer({session,allowedOrigins}, dependencies)`.
It requires the actual accepted runtime/provider/store configuration, fixes the
own-session policy and never imports the legacy router/seed/workers. Synthetic
provider transport injection is allowed only with an explicit local-test source;
there is no environment-based fallback. The factory neither listens nor loads env.
Existing server.mjs/env.mjs production startup stays disabled and demo unchanged.

TL's proposed router patch only exports the same separate trusted dispatch factory
and admission classifier, with no shared-file edit by CORE. It deliberately does
not enable startup or insert a fallthrough into legacy routeRequest. The executable
application factory directly uses those exact handlers until central wiring.
Own-session reads use server-generated per-request operation keys; no client key
can replay an earlier DTO. Every response requires the accepted fresh authority,
same-session/provider checks and final SQL checkpoint. POST activation may commit
before its subsequent projection fails; a projection failure never implies rollback
of already committed activation.
