# Local correction after the bounded connection failure

11 October 2026. The original managed run remains FAILED/CLEANUP_REQUIRED.
Its one-use approval is consumed. This grant is local implementation/review only;
no new credential entry, managed retry, role activation or provider request follows.

The 13:42:28 UTC observation showed both roles NOLOGIN/expired, the exact synthetic
user/approval present, no committed principal/mapping/audit/session, and one idle
Supavisor-labelled runtime backend. At 13:53:51 UTC the two roles remain disabled,
no backend for either role is present, and the exact retained user/approval match.
No manual termination or other recovery mutation was performed. Original CSV/JSON
receipts and failed report must remain unchanged. Observed containment does not
establish the unperformed former-credential denial checks or successful binding.

CORE may correct only the helper, its focused checks and handoff under
`imulab-backend/test/core/sessions/application-install/`, based on current integration.
Synchronize the existing CORE checkout with accepted integration using a normal
merge, preserving all existing commits. Do not execute from the older branch's
incompatible terminal-policy dependency. Shared/runtime/domain/schema/route changes
remain out of scope. TL remains integration authority.

Required correction:

- Keep primary work failure, cleanup failure and acknowledged cleanup stages
  separately in the redacted result. Preserve progress when a later cleanup stage
  fails. Use fixed safe failure/phase codes, never raw SQL/driver errors or secrets.
- Authenticate the actual connection with the existing TLS, configured wire user,
  current database and exact current role checks. Record its PID/start/role/database
  identity before application-name diagnostics can fail. Pooler application names
  are not reliable proof of run ownership. Retain narrowly bounded label diagnostics.
- Any future termination must be limited to the exact identity recorded from an
  already verified connection, with database/role/PID/backend-start rechecked at
  the action. No role-wide or PID-only termination, extra role grants, owner fallback
  or weaker TLS. Retain no-cache-assumption and explicit denial-check requirements.
- The existing synthetic user and approval must not be recreated or deleted. Provide
  a narrowly reviewed continuation design that verifies their exact known values
  and absence of completed binding, preserving original approval provenance and
  immutable history. A future execution needs a new single-use run approval.
  Do not silently allow an arbitrary occupied target or add an automatic retry.

Only focused local tests for pooler label differences, identity mismatch/reuse,
partial cleanup/failure evidence and exact-state continuation are authorized.
Reuse accepted runtime/provider/database evidence and unrelated helper tests.
Return one scoped correction commit and its exact managed delta for QA/TL review.
Do not ask the user for any credential or start a managed attempt.

Provider implementation reference: Supabase's public Supavisor db_handler source
sets a pooler application name. It corroborates compatibility risk, but does not
establish the deployed staging version or the name at the original failure instant:
https://github.com/supabase/supavisor/blob/main/lib/supavisor/db_handler.ex
