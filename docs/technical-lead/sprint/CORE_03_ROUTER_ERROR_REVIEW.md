# CORE-03 TL router exception redaction

30 September 2026. **ACCEPTED: three shared AI-route error paths only.**
This is a narrow TL-owned part of the existing CORE-03 error-redaction requirement,
not AI functionality or CORE-12 acceptance. No provider client, model/prompt,
identity policy or dependency was changed.

The summary, recommendations and QA catches in src/router.mjs previously returned
Error.message verbatim and used legacy string errors for other thrown values.
TL's independent actual-server reproducer found9 failures and10 passing controls
on92b8e0b: raw exception details could reach responses, and all exception cases
lacked the frozen safe error envelope.

The three catches now use the accepted sendRequestError boundary. Unknown errors
become fixed500/INTERNAL_ERROR with a server-generated request ID and no raw text,
stack, health input or vendor details. Non-Error objects cannot choose a public
status/code. Existing typed body failures retain400/413. No semantic status from
an untrusted vendor exception is inferred. A typed unavailable-provider adapter
is a later owner integration concern, not invented in this patch.

## Evidence and limits

checks/core03-router-error-probe.mjs executes the real HTTP server/router in an
isolated temporary demo directory. Only the external AI function boundary is
substituted using a test-only Node loader. All provider transport is denied and
no real credentials are inherited. For each of the three routes, it proves a
positive stub result, Error/string/object failures, malformed JSON and oversize;
it also checks logs and a healthy request after each group. This is19/19 passing
checks after the patch. Baseline and verified records are preserved in
evidence/core03-router-errors/.

The existing six independent transport probes and all16 CORE/backend checks
also pass. Child processes, sockets and temporary synthetic data were cleaned up.
Exact source and probe hashes are pinned in summary.json. The synthetic provider
substitution proves error handling, not provider compatibility, clinical quality,
authorized stored AI context or an enabled AI feature.

Whole CORE-03 remains OPEN. The origin slice is separately dispatched to CORE;
schema helper stays reserved for Symphony. Rate/concurrency/route registration,
other domain error paths, CORE-05/06/07 and FE-02 gates remain. No canonical
security assertion is waived/reclassified by these focused checks. Main,
production, paid services and external data/actions remain untouched.
