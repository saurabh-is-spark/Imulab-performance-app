# CORE-05 managed hook package

Latest disposition: the revised managed preflight passed, but final independent
QA disposition is still outstanding after a usage interruption. QA completed
the42 package checks and6 additional cases successfully. Exact source/output
and initial fixture failures are preserved by TL in
`evidence/core05-managed-hook-qa/preservation.json`; no test rerun or invented
final approval. Source d66942b remains on CORE's clean branch, unintegrated.
No managed operation is released. The next human approval is not requested
until review closeout makes the exact package ready. Earlier active references
in this document describe the preceding work, not a current running agent.

10 October 2026. **PREPARATION ONLY. Installation and activation not approved.**

TL released the existing CORE specialist to prepare one reviewable package in
`imulab-backend/test/core/platform-e1/managed-hook-candidate/` only. No runtime,
shared contract, migration or provider setting may change. CORE's active turn is
`01a1254f-ec9d-78d0-a7b8-4b6e8121086f`; new files in that directory confirm work
has started. CORE acknowledges the D-02/D-03 proposal without a substantive
objection; that acknowledgement does not adopt it or prove managed compatibility.

## Exact candidate scope

- New private schema `imulab_staging_session_claims`, owned by reviewed operator
  `postgres`, containing `custom_access_token_hook(jsonb)` only.
- SECURITY INVOKER and fixed search path. Existing `supabase_auth_admin` is the
  permitted caller. No new role, BYPASSRLS grant, runtime Auth read, provider schema
  modification or repair of provider-wide default privileges.
- Read only the exact session's `id`, `user_id`, `created_at`. Preserve standard
  token claims and add a conservatively rounded signed original-start claim.
- Only approved v2 synthetic A/B subjects; deny all other subjects. This is an
  isolated staging experiment, not a production hook or general login release.
- Atomic installer, metadata-only preflight and verification, guarded rollback
  without CASCADE or replacement of existing objects. Unexpected authority or
  object state must stop installation, not trigger automatic privilege changes.
- Focused disposable PostgreSQL installer, permissions, failure and rollback
  checks. Reuse the restored local tools; no managed calls or secret handling.

## Operator boundary

Exact project: `rmypuzdijophgopiyixy` (`imulab-staging`, Frankfurt). This is the
existing synthetic project. No new resource or paid service is requested.

Only allowed subjects:

| Fixture | Subject |
|---|---|
| v2 A | `d9cba130-64e3-4a90-87c1-70a362e0b3d6` |
| v2 B | `df80f9df-efc7-4500-99af-b558ce200f65` |

TL must establish fresh project, synthetic-only, signup-off, Data-API-off,
email-denial and token-hook-absent state before installation. Read-only catalog
inspection is already authorized. The existing email hook is preserved.

The new hook would affect every new token issued by this staging project and
deny subjects outside the pair. Installation grants the existing Auth service
access to this one private function/schema. Because that is a new authentication
configuration, existing email-denial and API-testing approval is insufficient.
TL must present exact committed scripts/hashes, independent QA review, effects
and rollback before requesting the specific approval. No password entry now.

Fresh read-only catalog evidence at 10:20:03 UTC is preserved in
`evidence/platform-e1/session-claim-catalog-2026-10-10.json`, with the query and
download hashes. It confirms PostgreSQL 17.6, absent candidate schema, exact
source column types, existing Auth read authority and source RLS/ownership.
The Auth service's existing `CREATEROLE` attribute differs from the first local
draft assumption. CORE must pin the observed shape, document this provider trust
boundary and test it; no provider privilege is being added or removed. The
operator's default function grants apply to public/storage schemas, not globally
to the proposed private schema. Metadata is not evidence of real hook invocation.

The first actual metadata-only candidate preflight (SHA256
`0ce5c9157917bdf5ed515feb701facef62cc7bfb57150d29202137594bd3b113`) failed safely
with SQLSTATE55000 on its membership guard. No installer ran. Diagnosis found
two additional existing read-all roles: `supabase_etl_admin` and
`supabase_read_only_user`. Both have login, bypass and inheritance, but no
CREATEROLE, write-all membership or membership in postgres/Auth/superuser roles.
The full guard query returned only those two unexpected roles, including its
transitive membership checks. Exact rows and failure are preserved in
`evidence/platform-e1/session-claim-preflight-failure-2026-10-10.json`.

Supabase documents [ETL's replication role](https://supabase.com/docs/guides/database/postgres/roles)
and [the Dashboard read-only role](https://supabase.com/docs/guides/platform/access-control).
They belong to the existing provider/administration trust boundary. The package
may account for their observed inherent read/schema access only. It must not
grant either hook EXECUTE/CREATE, allow ordinary roles to assume them, or silently
accept broader attributes/memberships. CORE and QA must test the exact handling.
No role/default grant is repaired and no new replication service is enabled.

CORE committed the reconciled package at
`d66942b2445b9a569158ea6421f6f0387f89e622`: 42 local checks pass; nine-file CORE
ownership check passes. TL ran its exact revised read-only preflight against
actual staging and observed `CANDIDATE_PREFLIGHT_PASSED_NOT_AUTHORIZED`, postgres,
17.6. Evidence is `evidence/platform-e1/session-claim-preflight-pass-2026-10-10.json`.
The output's fixture UUIDs are literals, not fresh account-inventory evidence.
No installer/activation was run. QA is independently reviewing the committed
package; this result does not approve managed writes or the frozen binding.

## Acceptance sequence

1. CORE commits the bounded package and focused local evidence.
2. TL checks ownership, actual read-only managed metadata and source assumptions.
3. QA independently reviews the exact package and proposed binding, including
   installation/rollback restrictions. Fix findings inside the grant.
4. TL records source pins and the concrete operator procedure and requests the
   specific managed change. Frozen binding remains unchanged meanwhile.
5. After approval, perform only the reviewed bounded installation/verification.
   Recheck permissions after dashboard activation, which may apply grants.
6. A separately reviewed bounded proof must verify actual issuance/refresh claim
   against authoritative session inventory, same-user device isolation, failures
   and cleanup. The existing login probe does not validate this new claim.
7. Whole CORE-05 requires the real adapter, required boundary/expiry/revocation
   evidence and independent QA. CORE-06/07/08 and FE-02/03 remain ordered holds.

Local success is not managed provider compatibility. The earlier 75-check local
experiment is preserved and is not repeated for this package review. No main,
production, domain-contract or general runtime change follows from this release.
