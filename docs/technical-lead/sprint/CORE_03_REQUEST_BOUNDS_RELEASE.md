# CORE-03 — bounded transport release through the existing CORE task

30 September 2026. TL releases a limited implementation slice of existing
CORE-03 while CORE-05 awaits provider clarification. CORE-03 depends on frozen
TL-02, which is satisfied at 8b85aeac9c4516fd1c5d944c69f2667056fc67fb. It does not
require accepted CORE-05. This is the separate manual release permitted by
TL-02_FREEZE_NOTICE.md; no baseline, contract or owner assignment changes.

The Symphony canary reservation is preserved: the new request-schema validation
helper and its synthetic checks stay reserved and undispatched. This manual
slice operates on existing HTTP transport byte/time boundaries and safe failures,
not new schema-validation primitives. General Symphony dispatch stays disabled.
Completion of this slice cannot accept full CORE-03 or the canary.

## Owner, base and allowed work

Use the registered IMULAB – CORE task and its existing worktree99f4. Preserve
codex/sprint-core-access at975adda5c2dd8293b8fec1666cd33142544902fc, including all
unintegrated CORE-05 work. From a clean checkout, create
codex/sprint-core-request-bounds at the integration commit containing this release.
If the checkout is dirty or that branch already has work, stop and report rather
than reset it. Submit one scoped commit for TL review; do not merge anything.

Permitted files:

- imulab-backend/src/http.mjs
- imulab-backend/src/server.mjs
- imulab-backend/test/core/request-bounds/ (new focused tests and handoff)
- imulab-backend/test/core/auth.test.mjs — 30 September narrow test-only addition:
  change probe JSON string chunks to Buffer.from(JSON.stringify(body)), matching
  actual IncomingMessage bytes. Existing expectations remain unchanged. This fixes
  the synthetic fixture compatibility found by TL without weakening production
  transport checks.

Implement bounded byte accumulation and an absolute read deadline for the
existing JSON body reader. Reject oversized known-length and streamed/chunked
bodies before unbounded allocation; count bytes, not Unicode characters. Ensure
a stalled/aborted/malformed request cannot leave timers, listeners or indefinite
reads running, and that transport termination does not prevent a safe error
response when one can still be sent. Retain the valid empty/small-body behavior.

Use explicit conservative local defaults and document them as provisional
transport ceilings, not vendor-approved route limits. Allow only validated,
bounded internal configuration; caller-supplied body/headers must not choose a
larger ceiling. Do not invent accepted lab payload sizes. All live routes still
need their reviewed route-specific size/time/rate/origin registration before
release, and expensive/vendor paths remain gated.

Map transport failures to the frozen safe error envelope/codes without echoing
raw parser messages, request bodies, tokens, vendor payloads or stacks. Generate
safe request correlation identifiers, never blindly reflect an arbitrary supplied
identifier. Preserve applicable status semantics and healthy controls; do not
silently add normative error codes. If a caller catches and changes transport
errors, identify the path and provide a minimal TL/owner integration proposal.
Shared router/contract/provider changes are proposals only; TL applies them.

Server-level header/request deadlines may be configured within server.mjs as
needed for this bounded slice. No database, identity, session, authorization,
vendor, deployment, environment-mode or paid infrastructure changes. No generic
schema validator, rate-limiter, CORS policy or new feature implementation in this
slice; those remain outstanding parts of CORE-03, not implicitly accepted.

## Required evidence and handoff

Use synthetic data and actual local HTTP/stream behavior. Cover exact byte limit,
one byte above, multibyte UTF-8, absent/misleading Content-Length, chunked input,
malformed JSON, stream abort, a client that stalls without ending, and a healthy
request immediately after each denial group. Verify safe response/log capture
omits deliberately injected token/health/parser detail; record timer/socket
cleanup and useful request correlation. Use bounded tests rather than sleeps
matching production deadlines. Test relevant existing CORE/backend regressions
and the ownership gate. Do not rerun unrelated managed-bridge or broad QA suites.

Report the exact commit, changed paths, commands/results, chosen ceilings,
remaining whole-ticket gaps and any shared-file patch. TL independently reviews
and exercises integration before accepting this limited runtime slice. No fixture
success can waive the existing security matrix or accept a staging deployment.

CORE-05 remains unaccepted and its managed project-change hold remains intact.
CORE-06/07, FE-02 and their downstream runtime tickets remain held. Supabase support
submission d11fdd5 and any eventual response are a separate workstream; the reply
must be preserved verbatim and reviewed before any managed operation.
