# Application-session API: local acceptance

12 October 2026. **ACCEPTED for local application HTTP composition only.**
CORE 835b2dd plus correction e9fc54c; independent QA 78e2f02, retaining its original
failure at e9cc483. Integrated as 9527f6d, 56ed4db, b04755e and 6ba5e78.

## What works through the application

Actual Node HTTP requests use the accepted provider adapter, lifecycle, SQL clock
and registered PostgreSQL store. POST /auth/session activates the prebound synthetic
athlete; GET /auth/session returns only the verified own-user session projection.
Persisted sessions survive application/database reconstruction and same-session
refresh. POST /auth/logout durably revokes application access before provider
cleanup. Failed provider cleanup cannot restore it. A/B isolation, role-source
checks, expiry, revocation, invalid credentials and unsupported-route denial are
covered through this local HTTP path. This is not a phone or live staging result.

The new factory is explicit and starts no listener on import. Synthetic provider
transport is accepted only for local-test configuration. Production startup is
still disabled. No route falls through into demo, lab, wearable, AI or admin code.
The safe session response has no contact data, stored role spread or credentials.

## Verification and correction

Reuse CORE's 14 distinct passing HTTP groups across focused runs, with fixture
failure history retained. QA independently found a late-response defect after an
acknowledged COMMIT. CORE's small absolute-deadline correction has four targeted
passing cases; QA reran only its independent reproduction and passed. A late
operation now returns nonretryable 503 with no protected DTO. No whole-suite pass
or broader security acceptance is inferred from these accumulated results.

TL verified all 14 final CORE files and both QA files against exact reviewed Git
bytes. Five changed runtime modules pass syntax checks. Unchanged provider,
database and component tests were not rerun by TL. Local tests used disposable
PostgreSQL and synthetic provider transport, removed their database/socket files,
and recorded zero external network attempts. Accepted managed direct/provider
evidence is retained without another login, password entry or managed call.

TL reviewed and deliberately left application-router.patch unapplied: its unused
reexports add no needed wiring, while importing the legacy router would load an
unnecessary dependency graph. The tested factory directly composes its handlers.
Shared router, startup/environment, dependencies, migrations and privileges remain
unchanged. This preserves the selected architecture and ownership boundary.

## Remaining gate and next concrete action

CORE/TL next prepare the exact bounded managed application-session package using
the accepted A mapping and existing direct staging connection. Before requesting
approval, resolve QA's recorded packaging gaps: final executable/source/config pins,
complete provider/preflight/hook/cleanup call accounting and an enforceable bound,
positive expiry/source evidence, and exact cleanup after unknown outcomes. The
existing managed proposal is a design, not an executable approval package.

Only then request specific approval for one staging application-session sequence:
activate, read, reconstruct/read, logout and denied read, with reviewed temporary
hook/runtime-role changes and cleanup. The prior one-use approval remains consumed.
No managed helper, activation or secret prompt was released in this increment.

Whole CORE-05 and managed application acceptance remain open. After their recorded
gates, CORE-06/07/08 and FE-02/03 connect authorized transport and saved profiles,
then QA verifies the physical-phone sign-in/save/reopen/logout/isolation journey.
FE-02 still waits for CORE-07. No new paid infrastructure, production change or
main merge occurred. No new user decision or credential is needed for this local
acceptance; the next managed operation will need its own concrete approval.

Evidence: docs/release/PLATFORM_E1_APPLICATION_HTTP_REVIEW.md and
imulab-backend/test/core/sessions/APPLICATION-HTTP-{CONTRACT,HANDOFF,DEADLINE-FIX}.md.
