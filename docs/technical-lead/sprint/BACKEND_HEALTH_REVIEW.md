# Backend diagnostic truthfulness and error handling

30 September 2026. **ACCEPTED: TL-owned diagnostic helper only.**
Baseline b6711181085dbd844ab28dee255f960139ffa0ec. No identity, Garmin capability,
deployment or staging acceptance follows from a successful health response.

The existing getGarminBackendHealth export in services/api.ts used Boolean(ok),
so strings such as "false" could claim success. It returned arbitrary service
text, exposed network/parser exception text, leaked its timer on failed fetch,
and cleared the timeout before reading the response body.

The bounded correction requires literal ok:true and the existing server's exact
service identifier imulab-backend. Unknown/malformed payloads fail with fixed copy;
network/parser errors never expose thrown content. The eight-second abort timer
remains active during response parsing and is cleared in finally on every return.
A response arriving after abort cannot report success. HTTP failures retain their
numeric status and never read the error body. There are no automatic retries.

The export name/configuration and other API methods are unchanged. This verifies
only the expected /health response shape. It is not authentication of the remote
service, database/session readiness, an active Garmin connection or release proof.
Actual cancellation relies on platform fetch/AbortController; native execution is
still a release check, and an abort-ignoring transport is not claimed to settle.

## Evidence

The focused suite transpiles the actual complete api.ts module, replaces only
external module dependencies/fetch and uses deterministic timers plus real Response
JSON decoding. No socket, credential, provider request or real health data is used.

- Immutable baseline:3 controls pass;5 failing groups reproduce the defects.
- Corrected helper:8 focused groups pass, including body-phase timeout, late
  response, malformed/foreign service, hostile exception and no-retry checks.
- All14 existing shared-provider tests pass unchanged; combined22/22.
- Full client typecheck passes. Focused lint has0 errors and2 pre-existing duplicate
  import warnings; running lint on immutable baseline reproduces the same warnings.

Evidence: checks/backend-health.test.mjs and evidence/backend-health/.
The existing CORE-05/06/07 and FE-02 holds, frozen contracts, ownership, security
baseline, main and production remain unchanged. No new service or spending action.

## Provider follow-up and platform question

TL checked the authenticated Supabase support UI for the approved staging project.
The available surface was a new-request form with email response routing; it did
not display a reply/history. No form was submitted, diagnostic access granted or
project setting changed. The user then confirmed no Supabase email had arrived.
The exact observation is in evidence/core05-provider-support/followup-2026-09-30.json.

The user asked why AWS was not being used. TL reconciled the answer with the
21 September frozen platform binding: historical AWS/Lambda resources were
unverified, and TL/CORE selected Supabase Auth/PostgreSQL plus Render while keeping
Expo/Node. This was a technical selection, not a finding that AWS was unsuitable.
Managed bridge compatibility was a later gate and is now blocked. No evidenced
AWS replacement comparison or proof of lower delivery cost/time exists here.
Changing API hosting alone would leave the selected identity-provider binding in
place. A provider replacement needs an explicit reviewed architecture amendment
and compatibility evidence; the user's question did not authorize such a change.
