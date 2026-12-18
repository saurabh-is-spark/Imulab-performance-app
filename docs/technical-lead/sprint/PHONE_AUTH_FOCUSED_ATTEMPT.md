# One focused authentication attempt for the phone milestone

10 October 2026. User directs the existing TL/CORE/QA workflow to the first phone
milestone. Supabase is selected. No platform review, Symphony dependency, new paid
resource, optional integration or wider feature work belongs to this release.

## Existing evidence and remaining demonstration

Run7/run8 establish real staging login, online identity, refresh, local/global
logout and other-device/subject controls; independent reviews are accepted.
The local boundary experiment passes75 checks with independent review. The new
hook package d66942b passes42 checks plus6 independent cases and a real read-only
managed preflight. Final QA package closeout c967ad5e is integrated at d22a67f without reruns.
None of these is physical-phone evidence or whole CORE-05 acceptance.

The milestone is provisioned synthetic athlete sign-in, server-persisted profile,
close/reopen restoring that profile, logout and cross-account denial. The recorded
prerequisites remain CORE-05, CORE-06, TL CORE-07, CORE-08 and FE-02/03 plus device
verification. CORE-04 is accepted. No scope/prerequisite is silently waived.

## Next bounded CORE grant

Prepare one source-pinned `session-anchor` observation mode using the accepted
private launcher, fixed staging origin and v2 A/B. This is test-tool work only.
Allowed existing files under `imulab-backend/test/core/platform-e1/`:
`probe.mjs`, `probe.test.mjs`, `fixture.mjs`, `operator-policy.mjs`, `operator.mjs`,
`operator.test.mjs`, `managed-transport.mjs`, `launcher.test.mjs`, `OPERATOR.md`,
`LAUNCHER.md`. New tests/handoff may be under `session-anchor-candidate/`.
The previous three-file TL parsing assignment returns to CORE for this grant.
No hook SQL changes, runtime, shared provider, frozen contract, QA protocol,
launcher credential mechanism, storage or deployment change is allowed.

Keep existing modes/denial classification unchanged. New mode requires the
reviewed signed `imulab_session_started_ms` claim, verifies valid integer/subject/
session binding and refresh stability, and records only synthetic aliases,
irreversible session/subject digests and original milliseconds needed for
independent inventory comparison. Missing/malformed/conflicting claim fails;
do not label the source authoritative merely because it is signed.
Digest each lowercase UUID's UTF-8 text separately with SHA-256 (no salt or JSON
wrapper for this synthetic-only comparison). TL's fixed read-only query is
`checks/staging-session-anchor-inventory.sql`; it emits only aliases, digests,
original milliseconds, validity and observation time, not credentials/raw IDs.

Require a fresh source-bound hook verification receipt for this mode, including
exact reviewed body digest, project, enabled state and evidence hash, in addition
to existing email/settings/inventory controls. No manufactured receipts or
automatic approval. Preserve hidden entry, one-use ledger, runtime/source pins,
request/response/HTTPS bounds, cleanup and the existing120s launcher ceiling.

Use at most one fixed45s inventory window after successful A1/A2/B1 issuance and
A1 refresh, before cleanup. TL separately reads only those synthetic sessions
through the existing approved SQL operator and compares the report after the run.
No secret output, new credential file, polling service, managed callback, extra
operator input or indefinite wait. Test the wait via injected local timing;
managed execution must use the fixed bound. On failure/cancellation retain
cleanup/reconciliation requirements. No selected logout repeat is needed beyond
cleanup unless a changed behavior makes it necessary; reuse run7/8 otherwise.

CORE must return one tested commit or a concrete implementation blocker. QA
reviews only changed behavior and the exact operator boundary, not the entire
already-passing baseline. No managed call is released by this preparation.

## One managed attempt and stop rule

After independent package/tool acceptance and the specific still-needed managed
configuration approval, TL may stage one fresh source/receipt-bound attempt.
User passwords stay private in the existing terminal mechanism. Keep public
signup, Data API and outbound email off; no provider-owned table/role changes.
If the attempted supported hook installation or actual token flow fails, retain
exact non-secret operation, source, result and cleanup evidence. Do not rerun
unchanged or weaken the checks to get a pass. Distinguish confirmed failure from
hypotheses, identify the smallest secure fix and any exact missing approval.

If outside expertise is needed, prepare a self-contained read-only handover for
an experienced backend engineer. No contact, procurement or paid engagement is
authorized. The narrow question is supported managed original-session timestamp
and exact-token current authority under the retained application guarantees.

## TL scoped local diagnostic grant after run9

10 October 2026, after independently reconciled run9 and the user's request for
the next action. Base integration b71e943. CORE may change only
`imulab-backend/test/core/platform-e1/probe.mjs` and add
`session-anchor-candidate/rejection-diagnostic.test.mjs` and a short
`session-anchor-candidate/DIAGNOSTIC-HANDOFF.md`. This is local test instrumentation,
not a managed attempt or a domain/frozen-contract amendment.

Preserve the SESSION_ANCHOR_INVALID reason, every rejection predicate, evaluation
order, clock read, cleanup behavior and request schedule. Add only a fixed
allowlisted session-anchor failure subtype identifying the first failed guard:
subject/session format, missing claim, non-safe-integer, negative, later than
validator clock, or later than issuance second. No raw claims, token, subject,
session ID, timestamps, arbitrary messages or numeric values in this diagnostic.
Do not add network calls, retry, clock tolerance, coercion or fallback values.
Successful observations and other modes remain unchanged.

Use existing signed synthetic fixture helpers for focused local regression checks
of the new classifications and unchanged rejection/cleanup; test output redaction
and positive/boundary behavior. Do not rerun provider schedules or full baseline.
Return one small commit with exact check results. QA independently reviews only
this delta using its existing QA-owned paths, then TL integrates if accepted.
No hook SQL, operator/launcher, credentials, provider setting, runtime or shared
files may change. The consumed managed approval remains consumed. A future
managed attempt requires a reviewed new procedure and specific release.

## TL scoped local input correction after run10

Run10 stopped in private-field validation before provider dispatch. The user
confirms intended formats; actual rejected bytes/field are unknown and will not
be recovered. The confirmed tool defect is accepting all three entries with
"received" before reporting only PROTECTED_BINDING_INVALID.

TL temporarily owns exactly terminal-input.mjs, operator-policy.mjs,
launcher.test.mjs and LAUNCHER.md under test/core/platform-e1, as enforced by
ownership.json. CORE stays idle with runtime/domain ownership unchanged. Factor
only the existing key/password format predicates for reuse at each private
prompt; report only fixed field guidance; permit correction within the original
field/total deadlines. Discard the invalid chunk so a pasted following field
cannot silently become its replacement. Preserve raw no-echo entry, buffer
clearing, cancellation, exec closure, final full binding validation, source pins
and consumed approval ledger. Do not trim, normalise or print secret values.

Run only affected offline input/operator tests. Existing QA independently reviews
the exact delta and may add a focused missing case, reusing valid results. No
managed retry, new credentials, hook activation, frozen/domain changes, resource
or spending authority is granted by this assignment. No new specialist/model
is started to work around CORE's usage limit.

## TL scoped non-authorizing collector correction after run11

QAa0dab3c, integrateda77dc2c, independently reconciles run11 and conditionally
supports this narrowly separated collection correction. TL assigns itself
probe.mjs and the two existing session-anchor-candidate tests named explicitly
in ownership.json. CORE retains runtime/domain ownership and remains idle;
no replacement agent/model is started. Existing QA reviews the exact change.

For session-anchor observation only, report BOTH comparisons of the original
start against local Date.now and JWT issuance-second end as fixed non-authorizing
clock diagnostics. Neither outcome is a claim of runtime clock safety. Do not
claim a historic skew bound. Keep signature/issuer/subject/audience/exp/nbf/iat,
UUID, safe integer/nonnegative source, distinct-session, unchanged refresh and
current-token checks mandatory. Preserve sourceAuthoritative:false, pending
independent inventory status, null application effects, CORE05:false, same
request schedule, timeouts, one-use ledger, window and cleanup. No hook SQL,
runtime, frozen contract, credential entry, expiry grace or provider change.

The existing database hook's source-future denial and independent same-database
inventory remain untouched. Acceptance still requires exact three-session/four-
sample row/digest/time matching, source_valid and observation inside the actual
bounded window, with timing uncertainty reconciled. This change only allows
collecting that evidence; missing/late/mismatched source evidence cannot pass.
Any trusted runtime-clock binding and D02/D03 adoption are separate gates.

Run only the two affected local suites. Retain all run11 failure evidence;
never relabel it. Update the central operator's literal probe pin only after
independent QA accepts the exact new collector. No managed attempt is released.
