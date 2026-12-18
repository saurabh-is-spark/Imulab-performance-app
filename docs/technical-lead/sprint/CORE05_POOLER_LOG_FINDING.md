# CORE-05: recorded pooler authentication rejection

11 October 2026. Existing logs now identify a narrower failed operation without
another authentication attempt or private input. The corrected continuation stays
FAILED; whole CORE-05 and phone acceptance remain open.

## Confirmed evidence

TL queried the existing Supabase staging log service through the authenticated
dashboard, restricted to 21:46:40 through 21:47:15 UTC. Six read-only projections
returned metadata, field names and fixed boolean message classifications. No raw
message, statement, parameter, verifier, password or other credential was exported.
The exact SQL and four original CSV downloads are saved under
`evidence/core05-application-staging/continuation-logs-*` with a SHA-256 manifest.

The runtime role `imulab_session_runtime` has three recorded error events:

| UTC time | Event ID | Observed facts |
| --- | --- | --- |
| 21:47:03.513676 | 2868e8f8-ac07-453f-b159-ed3a88914e3f | ClientHandler.Error, auth_scram_final_wait, password-authentication-failed phrase; exact run label matches |
| 21:47:04.014324 | 8b08571e-2136-43f0-b97b-acb3d9107663 | DbHandler, password-authentication-failed phrase and 28P01 token; no application label |
| 21:47:04.014452 | 6657bfdc-bdee-43a2-be72-ecf16cb87f65 | ClientHandler.Error, connecting, password-authentication-failed phrase and 28P01 token; exact run label matches |

The exact label is `imulab-bind-538e1270-6073-46e6-80e9-cfd44a9598d7`.
Correlation for the two client events therefore includes role and exact consumed
run, not just time proximity. The unlabeled DbHandler event is contextual evidence.
The same window records owner-role `postgres` handle_auth_success events and
backend 1244679, consistent with the previously acknowledged owner COMMITs.
The failing role uses helper-generated temporary credentials; this is not evidence
that the user mistyped the database-owner password or athlete passwords.

All three errors match the fixed phrase `password authentication failed`. None
matches the queried expired/EAUTHQUERY/invalid-secret/circuit-breaker indicators.
Absence of those tokens does not prove the corresponding condition impossible.
The metadata query also contains an authenticator 3F000 event after the run's
outcome; it is not attributed to this worker or treated as its failure.

## What remains unproven

The receipt originally omitted the failing child stage. The logs establish that
this run's restricted-role connection encountered authentication rejection; they
do not alone prove why its SCRAM password was rejected or which local call raised.
The worker obtains that connection before emitting any verified identity. This is
consistent with the empty identity receipt, but is not a recovered child stack.

Supabase documents brief stale password caching in its shared pooler immediately
after a role password changes, including SCRAM. It recommends validating direct
connectivity to distinguish incorrect credentials from pooler-cache behaviour and
avoiding repeated password rotations. Our helper rotates a temporary role secret
and immediately connects through the shared pooler. Cache lag is therefore a
specific supported hypothesis, not yet the independently proven root cause.

References retrieved 11 October:
- [Official password-rotation troubleshooting](https://supabase.com/docs/guides/troubleshooting/supavisor-error-password-authentication-failed-after-password-rotation)
- [Official log-query semantics](https://supabase.com/docs/guides/observability/advanced-log-filtering)
- [Official log fields](https://supabase.com/docs/guides/observability/log-field-reference)

No direct connection, reconnect, password rotation, grant, role, provider setting
or application data change was made for this investigation. Existing containment
observations remain the evidence for disabled roles and no remaining backends.

## Narrow CORE and QA follow-up

TL grants the existing CORE specialist one source/evidence review of the generated
credential path and pooler interaction, using these saved receipts and accepted
SCRAM tests. Identify a concrete defect if demonstrable, or the smallest supported
bounded next procedure that distinguishes cache lag from bad secret propagation.
Explicitly account for cleanup and cached credentials; no unbounded retry loop,
broader runtime privilege, new role or indefinite credential is acceptable.
Do not repeat existing tests, managed calls, password prompts or platform review.
Return a concise committed handoff. Implementation needs a concrete finding and
TL scope; managed execution remains separately held. QA independently reviews the
new evidence and recommendation using the saved files, without rerunning tests.

The operational connection fix belongs to CORE; integration/release belongs to TL.
Nothing is required from the user during this bounded review.
