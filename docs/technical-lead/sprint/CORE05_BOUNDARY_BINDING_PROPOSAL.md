# CORE-05 boundary binding: proposed next gate

10 October 2026. **PROPOSED, NOT IN FORCE.** TL accepts corrected candidate
`0efac8b70f3845d0b8e108b9e2b13c8dbe74e4e3` as local experimental evidence only.
QA source `0c98948cc41756c1a14284e0ea898b6fbdf9bde0`, integrated `36b3366`,
independently reproduces the original SQL cases and verifies the correction.
The single combined focused run on integration `36b3366` passes 75/75 with zero
failures/skips and verified disposable cluster removal. Exact output and hashes:
`evidence/core05-boundary-local/integration-summary-2026-10-10.json`.

The original 69-test result and QA's two original failures remain preserved.
The two-line verifier correction keeps explicit invalid credentials at401 and
maps verifier uncertainty/internal failures to503. QA's six focused checks close
that finding. No additional allow/revocation-ordering counterexample was found
in the reviewed schedules. General cross-store equivalence is not established.

## Proposed D-02 replacement for the literal SQL session reader

Retain initial configured-project ES256/JWKS verification and exact-token online
current-user verification before SQL. Keep the credential request-local, outside
serialized repository contexts, DTOs, logs, audit and idempotency receipts.

After acquiring applicable application authorization fences, require a fresh,
uncached provider check of that same verified access token at every protected
boundary and on every transaction attempt. The adapter must establish current
session authority for the token's verified subject/session; a user-only response
or an invented response session_id is insufficient. Managed tests must show
revocation of one session denying its exact token while another session of that
same subject remains valid. This is a proposed replacement for the SQL reader,
not a claim that an HTTP call joins PostgreSQL's snapshot.

Obtain the original creation anchor through a separately approved private,
fixed-search-path SECURITY INVOKER token hook under the provider's existing Auth
execution identity. Read only the exact auth.sessions id/user_id/created_at tuple,
add a signed IMULAB claim, preserve standard claims and round timestamps down.
Deny missing, invalid, conflicting or unbound source metadata. Do not use iat,
AMR, refresh time or first use as the original anchor. Do not grant runtime Auth
reads, create a bypass role or modify provider-owned schemas/rows. The actual
managed function, ownership, ACLs and issuance visibility still require proof.

Retain authoritative SQL principal/capability/assignment state, environment and
subject isolation, fences, tombstones, 12-hour absolute/30-minute inactivity
limits and exact upper-bound denial. Re-read trusted time after waits and just
before COMMIT using deadlines from before activity renewal. Unknown dependency
state fails503, known invalid credentials401; no cached authorization fallback.
Application logout still commits revoke/fence/audit first and signs out at the
provider outside SQL. No provider-logout atomicity through COMMIT is promised.

## Proposed narrow D-03 exception

Permit only the above read-only Auth verification inside the business transaction.
Other provider/network actions remain outside it. Preserve SERIALIZABLE, one
checked-out client, deterministic fences, at most three fully rolled-back
40001/40P01 attempts and fresh authority on each attempt. Never retry a network
effect or uncertain COMMIT blindly. Preserve dispatch-admission ordering and
current publication/replay restrictions.

Require bounded pool, request, Auth and SQL waits; cancellation/late replies must
not revive work or retain locks. Candidate 100ms/2000ms values are synthetic test
settings, not approved production budgets. Select and verify real transport
budgets using managed observations and pool/lock tests. An outage must fail closed
without silently turning uncertainty into a bad-credential decision.

## Exact remaining owners and order

1. TL prepares the concrete combined implementation-binding and managed-verification
   package; CORE reviews the provider adapter/source assumptions, QA independently
   reviews guarantees and the exact change. The frozen D-02/D-03 files remain
   unchanged pending that review and explicit adoption record.
2. The package must contain actual managed hook SQL/body/hash, owner/ACL and
   project/fixture restrictions, read-only preflight, rollback, cleanup, and
   synthetic issuance/refresh/device/MFA/age comparison against authoritative
   inventory. The current hook-proposal.sql is synthetic-only, not deployable.
3. TL presents that exact managed hook configuration for specific user approval.
   Existing email-denial/API-testing approval does not authorize a new token hook.
   No privilege/configuration change, fresh password entry or managed run is
   released by this document. There is no missing business/product choice now.
4. CORE proves the real adapter and managed session anchor, including outages,
   revoked credentials, application tombstones, retained history and expiry.
   QA independently verifies those results before whole CORE-05 acceptance.
5. Only then release CORE-06 and TL CORE-07 in their recorded order, followed by
   CORE-08 and FE-02/03 for phone sign-in, persisted profile and restart. FE-02
   remains held until CORE-07. The wider journey/release gates remain unchanged.

Supabase remains selected. This proposal creates no new domain semantics,
permission expansion, production release, resource purchase or AWS migration.
It is the next technical review package, not another platform comparison.
