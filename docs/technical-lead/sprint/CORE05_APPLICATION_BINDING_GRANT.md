# Bounded local connection-proof implementation

11 October2026. Managed installation is independently accepted by QAa0101a2,
integrated6eafebf, recorded8491458. CORE's procedure488cedc is accepted by TL as
a local implementation direction only. This grant is not a managed credential,
LOGIN, data bootstrap, provider hook or runtime activation approval.

CORE may implement the minimum helper described in
`imulab-backend/test/core/sessions/application-install/APPLICATION-BINDING-PLAN.md`
under that same application-install directory, with focused local checks and a
short handoff. The only existing-file extension allowed is a fixed owner-only
input variant in `test/core/platform-e1/terminal-input.mjs`, preserving all E1
behavior and schemas. Reuse the existing approval/descriptor utilities without
editing them. No accepted domain/runtime/migration/grant/package/route changes.

Required containment:

- Fixed known project/host/roles and reviewed config/source pins. Separate
  parent owner connection and child restricted pools. Never pass owner credentials
  to application factories or the child. Reject inherited PG connection settings.
- A single hidden owner-password entry after approval; two generated temporary
  restricted credentials in memory. No Auth password or repeated user entry.
  No new manual timed browser choreography or credential storage service.
- Explicit reviewed TLS/hostname/CA verification and actual socket evidence.
  Production remains disabled. No provider Auth or business-policy requests.
- Only the scoped temporary LOGIN/password/validity delta, exact synthetic user/
  approval, accepted operator bind, same-transaction clock proof and empty-policy
  denial. No extra live query permissions or substitute owner success path.
- Fail closed on unknown commit, mismatched routing or policy; no outer retry.
  Always revoke temporary credential usability and close only run-owned connections.
  Retain synthetic immutable history. Missing cleanup is a failure with an exact
  recovery action, not success. Source-pin the cleanup procedure too.
- No secret values or password verifiers in local output, argv, environment,
  traces or persisted artifacts. Do not promise that provider-side logging behavior
  has been independently verified. Account explicitly for that boundary in review.
- The future approval must bind exact non-secret synthetic identifiers, source and
  configuration hashes before input. It must remain executable with no managed
  access merely from importing/testing the module or invoking an unapproved mode.

Test only the new orchestration, privilege transition/cleanup and secret-handling
risks locally, including failure paths. Reuse unchanged store/provider/lifecycle
evidence; no full-suite rerun. Do not fetch credentials, use a managed connection,
activate a role/hook, request private input, reset passwords or create resources.
Return one reviewable commit for existing QA before any managed proposal.
