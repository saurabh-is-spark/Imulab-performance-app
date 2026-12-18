# CORE-03 bounded transport candidate

30 September 2026. Candidate branch: `codex/sprint-core-request-bounds`.
Base: `60dc1d32e7ce89f52fb7ba55eb5a12df71a66c91`.
The scoped candidate is the commit containing this handoff; its exact hash is
reported with the submission. This is not full CORE-03 acceptance or permission
to enable a live route, deploy, or perform managed operations.

## Changed paths

- `imulab-backend/src/http.mjs`: bounded JSON body reader and safe transport errors.
- `imulab-backend/src/server.mjs`: transport adapter and local server timeouts.
- `imulab-backend/test/core/request-bounds/request-bounds.test.mjs`: focused stream
  and real loopback HTTP tests.
- `imulab-backend/test/core/request-bounds/CORE-03-HANDOFF.md`: this handoff.
- `imulab-backend/test/core/auth.test.mjs`: TL's additional exact-path grant on
  30 September permits the one-line probe adaptation to
  `Buffer.from(JSON.stringify(body))`. It models IncomingMessage byte chunks;
  no assertion or expected status changed. Initially, string fixtures failed two
  auth controls; all sixteen existing CORE tests pass after this adaptation.

No router, handler, provider, contract, package, dependency, identity, database,
CORS policy or environment-mode edits. No shared patch is supplied: TL has
prepared its own request-local router adapter, described below. CORE did not run
the independent TL actual-server harness or unrelated bridge/broad QA suites.

## Provisional ceilings and cleanup

`BODY_LIMITS` is frozen at 262144 bytes (256 KiB) and 10000 milliseconds. These
are conservative local transport ceilings, not accepted lab/vendor payload
sizes. `readJsonBody(req, { maxBytes, timeoutMs })` accepts only positive safe
integers no greater than those ceilings; both fields are required for an
override. Request headers/body cannot select or raise a limit. No environment
override or new dependency is introduced.

The reader checks declared length before attaching its data listener, checks
each received Buffer before copying, and lazily allocates one fixed-capacity
buffer. This bounds accumulation even for many tiny chunks. It rejects known
oversize, streamed oversize, invalid or mismatched declared lengths, invalid
UTF-8, malformed JSON and incomplete/aborted reads. Pre-decoded/non-Buffer input
is rejected so middleware cannot obscure wire bytes. Empty/whitespace bodies
still return `{}`; small valid JSON, including primitives, retains its value.
Fatal UTF-8 decoding intentionally rejects corruption rather than replacing it.

The read timer is absolute from invocation, never refreshed by incoming data.
Data/end/parse completion also check monotonic elapsed time. JavaScript timers
cannot preempt a blocked event loop or synchronous JSON.parse; the byte ceiling
bounds parser input, and completion after the deadline fails. This is not a
handler/business-operation timeout.

All read listeners and the read timer are removed on settlement. Failure pauses
input immediately and permits the safe response to flush before a one-second
destruction fallback. Close clears the fallback timer/error listener; the
fallback also removes them if close is not emitted. Parser-level socket errors
have the same one-second destruction fallback and reject duplicate handling.
Already-ended responses/sockets are never written again. A peer that has
already aborted cannot be guaranteed a response; its read still settles.

Server settings are `headersTimeout = 5000`, `requestTimeout = 15000`, and
`keepAliveTimeout = 5000`. Node's connection-check scheduling means the first two
are not precise wall-clock ceilings; this slice does not alter Node's default
connection-check interval. The independent body timer does not depend on that
sweep. Configuration validation still precedes runtime imports and startup.

## Stable interface for the TL router adapter

- `readJsonBody(req, limits?)` resolves parsed JSON or rejects.
- `RequestBodyError` is an exported Error subclass. Its controlled constructor
  reasons are `oversized`, `invalid`, and `incomplete`; public `status`, `code`
  and `message` hold the safe transport mapping. Unknown reasons become invalid.
- `sendRequestError(req, res, error)` sends the frozen envelope with a generated
  correlation ID. Only `instanceof RequestBodyError` preserves transport mapping;
  any other exception becomes generic 500 `INTERNAL_ERROR`. Do not pass raw
  parser/vendor messages through the legacy `sendError` path.
- `requestId(req)` returns a stable generated UUID for that request, ignoring
  arbitrary inbound IDs. Response `X-Request-ID` matches envelope `requestId`.
- `createRequestHandler(routeRequest)` provides safe outer error handling and
  response correlation. `handleClientError(error, socket)` handles parser errors
  that may occur before a usable request/response pair exists, with a fresh UUID.

Oversize maps to 413 `PAYLOAD_TOO_LARGE`. Malformed, truncated, aborted or timed-out
bodies map to 400 `VALIDATION_FAILED`. HTTP parser failures, including Node's
header/request timeout path, also map to 400 `VALIDATION_FAILED`. No new 408/431
contract pairing is silently introduced. TL must review this deliberate mapping;
native 408/431 distinctions would require an explicit contract decision. All
transport envelopes have `retryable: false`, fixed safe messages, and no details,
stack, body, token or health/vendor payload. This implementation emits no request
logs; ordinary application error/log behavior outside this transport remains
outside scope.

Existing auth login, lab-order creation and three lab-webhook body catches
replace parse failures with legacy 400 strings. AI summary, recommendations and
QA catches replace them with legacy 500 responses. The outer server adapter alone
cannot repair caught errors. TL's planned adapter must use a **per-request**
`readJsonBody` wrapper to capture only the original `RequestBodyError`, rethrow it,
and use a locally scoped `sendError` to forward that captured failure to
`sendRequestError(req, res, originalError)`. Other errors retain the existing
owner behavior. Never retain transport failure state across requests. The
focused legacy-catch test deliberately demonstrates this remaining integration
gap; it is not proof that current router responses satisfy the frozen envelope.
No domain-handler edit by CORE is proposed.

## Validation on Node v24.13.0

Commands run from the candidate worktree:

```sh
node --test imulab-backend/test/core/request-bounds/*.test.mjs
npm --prefix imulab-backend run check
NODE_PATH=/Users/christymarshall/Desktop/IMULAB_app/imulab-client/node_modules node --test docs/technical-lead/sprint/checks/core-integration.test.mjs
git diff --check
node /Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/check-ownership.mjs --owner CORE --base 60dc1d3 --head HEAD --worktree /Users/christymarshall/.codex/worktrees/99f4/IMULAB_app
```

- Focused transport: **15/15 passed**. Actual loopback sockets use ephemeral ports
  and synthetic data only; no vendor or managed calls. Test-local byte/time
  limits are lowered within the same validated reader, avoiding ten-second waits.
- Backend syntax/lab adapter checks and existing CORE auth/startup: **16/16 passed**.
- Existing CORE integration regressions: **14/14 passed**.
- Whitespace and ownership gate pass; repeat the gate with `--committed-only`
  against the submitted commit. Ownership is not semantic acceptance.

Coverage includes exact limit and one byte over; multibyte UTF-8 split across
chunks; absent, oversized, malformed and misleading Content-Length; chunked
requests; malformed JSON/UTF-8; client abort; no-end and drip stalls; safe unknown
handler/parser failures; duplicate parser handling; stable/distinct generated
correlation; captured response/log marker exclusion; read/fallback timers and
listener cleanup; and healthy HTTP requests immediately after denial groups.
Real-server teardown checks every started read settles and all sockets close.

## Holds and acceptance gaps

`codex/sprint-core-access` remains at
`975adda5c2dd8293b8fec1666cd33142544902fc`; no held CORE-05 changes are merged.
CORE-05 managed changes, CORE-06/07 and FE-02 remain held.

TL must independently review the exact candidate, apply/review its shared router
adapter and test actual integration. This slice does not implement the reserved
schema-validator canary, route-specific size/time/rate/origin registration, rate
limiting, live CORS policy, concurrency limits, identity/authorization or safe
domain/vendor errors. Expensive/vendor routes and staging acceptance remain
gated. Passing local fixtures cannot waive the security matrix or full CORE-03.
