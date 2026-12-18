# CORE-05 application binding after accepted provider evidence

## Supported provider adapter grant

10 October 2026: the user explicitly resumed authorised development without a
numerical coding budget, requiring focused work and reuse of valid evidence.
Lifecycle `bc4b352` is independently accepted by QA `6bfca69` and integrated at
`948503c`/`cf25367`. TL concurs; all seven tested hashes match. The next adapter
uses the accepted interfaces and does not activate routes. The 64 local results
(62 leaves plus two parents) are reused without a QA or TL test rerun.

CORE may add `src/auth/supabaseProvider.mjs`, focused local tests and a concise
handoff under `test/core/sessions/`. TL centrally pins `jose` 6.2.12 in the backend
package/lock files (one dependency, no lifecycle scripts). Reuse that verifier
library and the useful retained credential/managed-transport logic; do not promote
test-only JWT cryptography or the obsolete credential receipt/provider SQL bridge.

Supply the actual `verify(token, {nowMs, issuer, signal})`, `provider.check` and
`provider.signOut` bindings expected by the accepted session components. Require
explicit fixed project/issuer/publishable-key configuration, ES256/configured
JWKS, authenticated audience and the existing claims/time rules. Only the
configured JWKS, current-user and local sign-out endpoints are permitted; no
request-selected origin, redirects, admin key, signup, email or database access.
Current-user authority must be uncached and use the exact request token. Keep
credentials out of returned values, logs and errors. Preserve known invalid401
versus uncertainty503, subject isolation, response-size bounds, cancellation,
late-response denial and bounded key rotation. Bounded public-key caching must
not become cached session authority. Provider cleanup has no automatic retry.
Budgets must be explicit configuration, not invented production defaults.

Verify these new binding risks with synthetic signatures and local transport
doubles, including the retained safe provider error mappings. Reuse the accepted
managed run7/8/13 facts; no provider request or private input is released. Return
one scoped tested commit. Do not edit packages, routes/startup, existing schemas,
other session components, frozen contracts or managed configuration. Actual
application schema/bootstrap, deployment binding and staged activation remain
separate gates. Resolve any lifecycle QA blocker before extending that code.

## Next local application-store package

This package is now ACCEPTED for inactive integration: CORE `24075d0`, QA
`e46425a`, integrated `15e48be`/`2298043`. TL concurs. All nine tested hashes and
the unchanged first two migrations match. The 22 store and 22 persistence results
are reused without QA/TL reruns. The grant below is retained as the completed scope.
See `imulab-backend/test/core/sessions/APPLICATION-STORE-HANDOFF.md` and
`docs/release/PLATFORM_E1_APPLICATION_STORE_24075D_REVIEW.md` for remaining managed
installation, binding and route/policy gates. No active runtime adoption follows.

The provider adapter is now accepted through CORE `86a0938`, QA `e9c1222`,
integrated through `b91fcdc`; TL concurs and releases this package to CORE.
The 41 owner results are reused; QA's one targeted JWKS regression passed.
Both concrete error-classification findings are closed and their history retained.
It closes the remaining local database/bootstrap binding rather than
adding another provider observation schedule. Allowed paths are new auth runtime
configuration/composition and operator-bootstrap modules under `src/auth/`,
`src/persistence/migrations/0003_trusted_sessions.sql`, the migration registration
and explicit role grants in `src/persistence/migrate.mjs`, and focused tests/handoff
under `test/core/sessions/`. Existing migration checksums must remain unchanged.

The grant also covers narrowly necessary compatibility edits to
`test/core/persistence/postgres.mjs` and `repository.test.mjs`: the shared helper
currently applies every registered migration before historical session fixtures
create their own identity tables, and repository tests pin version 2. Historical
component fixtures may explicitly select the unchanged two-migration prefix;
default full-manifest checks must exercise migration 3. Verify this affected
integration, preserve earlier evidence, and do not weaken runtime identity
permissions to keep a historical import/fixture assertion passing.

Reuse and adapt the retained `975adda` application identity schema and bootstrap
constraints to the accepted lifecycle. Do not restore its `0004` provider bridge,
Auth-schema access, broad privileges or stale credential receipts. Register only
the application-owned schema locally. Runtime cannot create/alter principals,
approvals, roles or assignments, delete history/tombstones, assume the operator,
own the schema or bypass RLS. Replace the migrator's generic future-table grants
for these new identity tables with explicit least-privilege grants. Bootstrap is
a separate audited operator operation for an explicitly approved immutable
subject/client mapping, never automatic on sign-in or API startup.

Compose the accepted actual provider, clock, lifecycle and authority factories
against the registered application schema with explicit project/database/hook
bindings and bounded configuration. Configuration must fail closed when missing
or inconsistent. No route/startup wiring or managed SQL follows. Test this actual
composition with synthetic cryptographic credentials and local provider transport,
including runtime privilege denials, bootstrap isolation, restart persistence and
local logout containment. Reuse unchanged component tests. Keep unsupported
operations denied and do not invent domain policy to bypass CORE-06.

Return one reviewable package plus the exact managed application installation
steps and remaining access/configuration inputs. These are proposals for TL
review, not permission to apply managed roles/schema, enable the hook, create
resources or deploy. No passwords or private values belong in the handoff.

## Accepted adapter and next lifecycle grant

QA 41a3ba3 accepts CORE e802cb0c98de57ad7d43674034faef45f2c267e0 as inactive
code; integrated fda47ec/771f89c. TL concurs. The 32 focused results are local
PostgreSQL/provider-double evidence, not managed application acceptance.

CORE's next bounded local increment is initial activation and durable terminal
session transitions, preserving the mandatory final checkpoint. Allowed:

- New `imulab-backend/src/auth/sessionLifecycle.mjs`.
- Narrow refactoring of `sessionAuthority.mjs` into one private shared helper
  under `src/auth/` only if needed to reuse its bounded connection, verification,
  clock and error handling; no independent duplicate authority implementation.
- Focused tests, local-only schema fixtures and handoff under
  `imulab-backend/test/core/sessions/`.

Reuse the useful retained 975adda identity/session/audit design and its reviewed
constraints. The existing migration may be inspected/copied as a local test
fixture only: do not register/apply a migration, restore the provider bridge,
or change provider-owned tables/roles. No active application composition follows.

Initial activation requires a verified token, fresh same-token authority and an
already approved bound principal. Anchor creation and initial activity to the
immutable original source; delayed first use/refresh cannot restart either
deadline. Existing revoked/expired state must never be recreated. Serialize
activation/terminal transitions through the identity/session fences and preserve
subject/environment isolation and exact deadlines.

Expiry/revocation must persist a terminal state and required audit/fence changes
without committing denied business work. Application logout reports success only
after its local revoke/fence/audit commit; provider cleanup is outside SQL and a
failure cannot restore access. Keep uncertain COMMIT contained and retries bounded.
No automatic principal creation or user-selected role/capability is permitted.
The operator bootstrap/import mechanism and real deployment binding remain
separately reviewed gates. Verify only the new lifecycle/refactor risks locally;
reuse unchanged provider/clock evidence. Return a scoped tested commit for QA.

## TL adoption for inactive implementation

QA 22e1e9f accepts CORE 7bcd84d818ff61517c0b82f6ed9026550285a000 as an
inactive clock component, reusing its ten focused passes. TL concurs and adopts
the following explicit implementation direction for the next inactive increment:

- Replace the literal D-02 provider SQL reader with fresh same-token online
  authority at the fenced protected boundaries, plus the reviewed signed original
  creation anchor immutably bound to subject/session/application state.
- Permit only that bounded read-only Auth verification inside the D-03 business
  transaction. Other external effects and provider sign-out remain outside SQL.

These are explicit exceptions to the original implementation mechanisms, not a
claim that they implement the old clauses literally. Frozen security outcomes
remain unchanged. This adoption releases local code and review only; it does not
activate an application route, hook or managed database change, accept general
cross-store equivalence, or close CORE-05. The original frozen package is retained
unchanged; active runtime adoption requires its separately reviewed release record.

## Next CORE implementation grant

Build the inactive session-authority adapter, reusing the accepted boundary
ordering, clock and useful retained identity/session code. Allowed changes:

- New `imulab-backend/src/auth/sessionAuthority.mjs`.
- `imulab-backend/src/persistence/repository.mjs`, only to add a reviewed final
  pre-COMMIT callback after operation-receipt/audit INSERTs and before setting
  commit-sent state or dispatching COMMIT. Preserve existing callers' behavior;
  the session-authority composition must require its final check.
- Focused tests/fixtures and the handoff under `imulab-backend/test/core/sessions/`.

Keep raw credentials request-local and outside cloned repository contexts,
receipts, logs and public values. Never invent session_id in a provider response.
Require fresh same-token authority, valid verified source and current application
mapping/fences/tombstones at protected boundaries and every retry. Preserve
pre-renewal deadlines, accepted-only activity, exact expiry, 401/503 distinction,
bounded waits, cancellation/disposal and no cached or late authority fallback.
The final checkpoint must cover time spent in the receipt/audit writes. Known
failure before COMMIT dispatch rolls back as its known denial/unavailability;
only actually sent uncertain COMMIT receives unknown-outcome handling.

Use existing local synthetic PostgreSQL tools and deterministic provider doubles.
Reuse earlier proofs; test the new composition risks, including expiry during
receipt/audit SQL, retry, cancellation and unknown commit. Actual managed pool,
issuer/hook binding and production budgets remain external runtime gates; the
adapter must not supply guessed defaults or represent local doubles as provider
evidence. No router/startup/shared provider, package, existing migration, provider
schema/privilege, secret, managed service, resource or deployment change is granted.
No provider bridge restoration. Return a scoped tested commit for independent QA.

## Initial proposal and retained constraints

10 October 2026. **Local implementation review in progress; not active runtime
adoption or whole CORE-05 acceptance.** TL record 8469d0f closes the scoped
original-source review. This document continues the implementation proposal in
CORE05_BOUNDARY_BINDING_PROPOSAL.md. Supabase remains selected. The frozen
domain guarantees and source documents are unchanged.

## Evidence to reuse

| Evidence | Established scope | Still separate |
| --- | --- | --- |
| Run7, QA b8b3db9 | Managed login, same-token current-user check, refresh, local logout with other-session/account controls | Application authorization and durable state |
| Run8, QA a776790 | Managed global logout with other-account control | Application logout ordering and fences |
| Run13, QA 79bfbbe; TL 8469d0f | Three observed original database values match four signed samples, including refresh; exact source/ACL and scoped cleanup evidence | Broader source flows, application clock and deployment binding |
| Local boundary, CORE 0efac8b; QA 0c98948; combined integration 75 passes | Actual disposable PostgreSQL ordering, tombstones, exact injected-clock deadlines, bounded failure cases | Managed application execution and real transport budgets |

Run13's late receipt remains a failed historical collection procedure. No new
password entry, provider call or attempt to recreate that historical receipt is
needed to establish the accepted source-value fact. Later evidence requests
must identify an unmet application/security guarantee, not repeat this proof.

## Proposed implementation binding

Keep configured-project ES256/JWKS signature, issuer, audience, subject, session,
assurance and token-time validation. A signed original-creation claim is trusted
only from the exact reviewed hook and configured issuer, with subject/session
binding and an immutable match to stored application session state. Never use
refresh, first-use or token issuance time as original creation.

Replace the unworkable application SQL reader of provider-owned session rows
only through explicit adoption of the reviewed online boundary proposal. Each
protected boundary/SQL retry must perform fresh same-token online authority
verification after applicable application fences; cached initial verification
is insufficient. The managed observations establish exact-token session denial
for the tested local/global logout schedules. A provider user response must not
be represented as carrying an invented session_id. No distributed transaction
or revocation through COMMIT is claimed.

The proposed D-03 exception covers only bounded read-only Auth verification
within the application transaction. All vendor effects remain outside SQL.
Retain SERIALIZABLE, deterministic fences, fully rolled-back retry boundaries,
uncertain-commit handling, cancellation and late-response denial. Synthetic
timeout settings are not production transport budgets.

## First implementation increment: application clock

CORE evaluates and implements a small inactive clock component. Prefer an
explicitly bound clock from the same PostgreSQL database that supplies the
original creation anchor. Do not compare the source to an operator Mac clock
or introduce a guessed tolerance. Use a fresh database time observation after
waits and immediately before commit; a transaction-start timestamp is not a
fresh clock. Monotonic process time bounds request duration only.

The component must validate its input/output and failure behavior. Exact token,
12-hour absolute and 30-minute inactivity deadlines remain unchanged; equality
denies. A fresh timestamp does not prove authority by itself. Unknown clock,
connection or source identity must not authorize a request, renew activity or
create a false revocation. Describe backwards-clock behavior and the limits of
any continuity check without claiming that local tests prove managed time health.

Current scoped ownership grant: new `imulab-backend/src/auth/sessionClock.mjs`,
focused files under `imulab-backend/test/core/sessions/`, and
`CORE05-RUNTIME-HANDOFF.md` in that test directory. CORE may implement and test
locally using existing pinned tools and disposable synthetic PostgreSQL. It may
read/reuse the retained session candidate 975adda, but not restore its rejected
bridge or silently merge it. No startup composition, routers, shared files,
package changes, existing migrations, provider/schema/privilege changes,
credentials, managed calls, resource creation or deployment is released.
If that increment is unsuitable, CORE returns the precise alternative before
speculative code. The implementation remains inactive until reviewed.

## Review and release order

1. CORE returns one scoped tested increment and exact remaining application gaps,
   separating existing code, local evidence, managed evidence and missing proof.
2. QA independently reviews the changed component and this proposed binding,
   reusing prior evidence. No broad suite or managed run is requested by default.
3. TL records the exact accepted component and explicit D-02/D-03 implementation
   adoption only after owner/QA review. Any uncovered guarantee remains a named
   blocker; no frozen semantic change or security waiver follows automatically.
4. CORE completes session integration under a subsequent scoped implementation
   grant, preserving the useful existing code. Any staging activation or managed
   application verification must have a concrete reviewed procedure within the
   existing approval boundary. No paid resource or broader access is implied.
5. CORE-06 and TL CORE-07 follow accepted CORE-05; then CORE-08 and FE-02/03 follow
   their recorded prerequisites. Physical-phone evidence remains required for
   sign-in, persisted profile, restart, logout and account separation.

No new business decision or private user input is needed for this local increment.
Symphony, optional integrations, main and production remain outside its scope.
