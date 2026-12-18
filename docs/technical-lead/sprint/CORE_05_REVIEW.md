# CORE-05 independent review — 24 September 2026

Follow-up: correction `982ed71764f2bfbb48a523319a5cdc030db068a1` is independently
verified for containment: 82/82 tests, nine-path ownership and whitespace checks
pass. It prevents false revocation but rejects active provider RLS and is not a
managed compatibility solution. Log: `evidence/core05-review/correction-tests.txt`.
TL selected the bounded next implementation in `CORE_05_BRIDGE_DECISION.md`.
CORE-05 remains incomplete and neither candidate is integrated or ticket-accepted.

Candidate `7daf456272c14b55cf3b6967042c8cf1a374a4e9` on
`codex/sprint-core-access` is **NEEDS FIX**, not accepted or integrated.
Review integration baseline: `a95daeea3b95716965fdd18ca7eea0dc5827ef48`.

All 79 candidate session, persistence, CORE and shared integration tests pass
independently; the committed-only ownership gate passes all 16 paths against
`ae8f7879a857d75533da5ed5580d6b8732386dd7`. Whitespace checks pass. These are
synthetic/local PostgreSQL results, not managed Supabase acceptance.

## Blocking finding: row security hides a valid provider session

The candidate's provider double creates `auth.sessions` without RLS. The bridge
function owner is a non-owner, non-BYPASSRLS role. Column SELECT permissions do
not make provider rows visible when RLS is enabled without an applicable policy.
Supabase's upstream [Auth migration](https://github.com/supabase/auth/blob/master/migrations/20240612123726_enable_rls_update_grants.up.sql)
enables RLS on `auth.sessions`; the actual managed project's schema has not yet
been inspected.

TL reproduced the consequence using the candidate's disposable real PostgreSQL
fixture. A valid request first succeeds. Enabling RLS on the synthetic provider
table with zero policies leaves its valid session row present, but the next
request fails with `AUTHENTICATION_REQUIRED` and durably marks the application
session `provider_revoked`. This conflates an unsupported bridge configuration
with actual provider revocation. It is a login compatibility blocker, not a
demonstrated unauthorized-access exploit.

Evidence: `evidence/core05-review/local-tests.txt`, `rls-reproduction.txt` and
`rls-reproduction.mjs`. The reproducer takes the candidate worktree as its first
argument; use the candidate's session dependency loader and the same local
PostgreSQL tool roots as its suite. It alters only a disposable synthetic table.

CORE received one bounded correction/proposal request: add representative RLS
coverage, distinguish unsupported bridge configuration from revocation, and
propose a provider-compatible least-privilege resolution. If frozen constraints
need amendment, return exact technical options to TL. No provider-owned DDL,
runtime BYPASSRLS, broadened grants, fallback or shared-contract edits are
authorized by this review. Managed schema/logout/refresh proof remains required.

## Scope and cost control

The Symphony task delivered its bounded runner proposal at
`/private/tmp/imulab-symphony-runner-review` and stopped. Its 168 reported offline
checks are not independently accepted live-runner evidence. Nothing from that
proposal is installed or integrated by this review. Additional orchestration
preparation is held while submitted Pilot runtime work is reviewed.

CORE-06/07 and FE-02 remain held. Security failures remain unwaived. Main and
production are untouched. No new paid resources or expanded feature scope were
approved or created by this review.
