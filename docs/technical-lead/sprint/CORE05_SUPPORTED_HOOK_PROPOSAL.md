# CORE-05: bounded supported-hook candidate

10 October 2026. TL proposal for review and local evidence only. Supabase remains
selected. No frozen file, runtime, provider configuration or privilege is changed.
Run7 and independent QA establish selected provider API behaviour, not this design.

## Why examine this candidate

The original installer cannot run unchanged against the recorded managed defaults.
A grant approval alone would not fix its retained ADMIN edge or PUBLIC authority
checks. The support inquiry has no recorded technical answer. Do not install it,
revoke provider-wide defaults, or keep repeating successful login tests to solve
that incompatibility.

[Supabase's token-hook documentation](https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook)
describes a pre-issuance hook receiving user ID, session-bound claims and an
authentication method including token refresh. The
[Auth Hooks security model](https://supabase.com/docs/guides/auth/auth-hooks)
supports a PostgreSQL invoker function called by `supabase_auth_admin`, with
selective function/schema permissions, and recommends avoiding a broad
postgres-owned definer. These are documented surfaces, not proof that this
particular session query works in our managed deployment.

Current upstream [token service source](https://github.com/supabase/auth/blob/master/internal/tokens/service.go)
creates a session before generating the access token and invokes the custom hook
with the transaction before signing its output. This supports a bounded
experiment. The source is upstream master, not the unknown deployed revision;
initial issuance, refresh and MFA ordering still require actual evidence.

## Candidate, not an accepted replacement

1. A private, fixed-search-path SECURITY INVOKER token hook reads only existing
   `auth.sessions.id`, `user_id` and `created_at` under the provider's existing
   hook execution identity. Bind the row to both event user/sub and session ID.
   Emit a separate signed IMULAB session-start claim while preserving standard
   claims. Reject missing, ambiguous, invalid or null source metadata. No
   provider-owned schema change, new BYPASSRLS role, runtime Auth-table grant,
   first-use timestamp or AMR approximation is proposed.
2. The Node verifier accepts that claim only in an otherwise verified provider
   JWT, with exact subject/session/environment binding and conservative timestamp
   precision. A claim is an age anchor, never current authorization.
3. Examine a fresh online provider check at the actual authorization boundary
   inside each business transaction, after acquiring the application identity
   fence and before protected read/admission/publication. Recheck on transaction
   retries. Preserve SQL-owned principal, grant, tombstone and activity authority;
   retain the earlier verifier as applicable. No pre-transaction cached receipt
   can substitute for the boundary check.

Step3 is deliberately a proposal requiring explicit comparison with D-02's
literal SQL session reader and D-03's prohibition on network calls inside business
transactions. Both remain in force; this candidate is not currently compliant.
An HTTP call inside BEGIN is not part of PostgreSQL's
snapshot or a distributed transaction. It must not be called equivalent merely
because it occurs inside a callback. Review paired provider-logout schedules,
the existing provider-read ordering promise, app fences, transaction retries,
timeouts/pool starvation and publication/replay checks. No promise to undo
previously admitted work is added. If outcomes differ from frozen requirements,
identify that difference for explicit review rather than silently weakening them.

## Smallest next proof and authority

CORE first provides the technical disposition in its owned test directory.
CORE source `96c0cba` records that disposition: G1/G2 remain open, the hook is only
a conditional G2 candidate, and the proposed HTTP path conflicts with D-02/D-03.
QA is separately reviewing whether a specific security counterexample rules out
a bounded local comparison, versus a binding/operational issue requiring review.
If viable, the next local candidate is confined to a hook SQL proposal and focused
synthetic tests there, including ACL restrictions and unchanged standard claims.
No runtime integration or managed hook activation follows from local success.
TL and independent QA must review the proposed implementation binding before a
replacement may affect D-02; the frozen files remain untouched in this stage.

Acceptance evidence must cover initial issuance, refresh, another device's login,
delayed first API use, restart and required MFA flows without moving the original
anchor; denied hook invocation/metadata failure; exact12h/30m application limits;
provider-only logout before the transaction/boundary; application revoke before
and after admission; outages and retries with no protected effects. The managed
test must compare the emitted claim to a read-only authoritative fixture inventory.
Keep global logout as its own required provider schedule.

Before any managed installation, prepare exact SQL/hash, invoker ownership/ACLs,
synthetic scope, hook setting, rollback and verification. Present the specific
new Auth-hook configuration for user approval because existing approval covers
the email-denial hook and bounded verification, not a new token-issuance hook.
Do not ask for that approval until the candidate is reviewed and executable.

No extra password entry, managed retry, resource purchase or service change is
requested by this proposal. CORE-05, CORE-06/07/08 and FE-02/03 remain gated.
