# Five-year platform review — decision close-out

**INSUFFICIENT EVIDENCE. Neither provider is approved for implementation.**

2 October 2026. The user asked to finish the review and conserve credits.
This report closes the comparative review and records its unresolved evidence
gates. No additional broad research or specialist review is needed. The app
build is not cancelled or paused by a cost question.

## What the comparison establishes

| Choice | Strongest evidenced advantage | Unresolved decision risk |
|---|---|---|
| Supabase Auth/PostgreSQL/Storage + Node | Smaller operating surface; retained PostgreSQL/Node domain architecture; favorable modeled authentication cost at higher MAU | Exact bridge-free identity guarantees remain unproven. Supported recovery/independent-copy topology, responsibilities and incremental cost need confirmation. |
| Cognito/RDS/S3 + Node | More direct documented controls for Multi-AZ database operation, archive/account separation, versioned objects and key authority | More infrastructure/IAM/operations work. Equivalent identity/session/MFA design has not been constructed and tested; Cognito does not remove the online-check/SQL ordering issue. |

Your approved recovery, history and managed-operations requirements make the
comparison concrete. They do not, by themselves, demonstrate that either
complete design meets them more safely and economically over five years.
The earlier cost estimates are neither equal-availability quotes nor total
five-year operating costs. Naming a winner from those totals would be misleading.

## Exact evidence still preventing a final choice

1. **E1 — supported identity design.** Independent QA confirms that an earlier
   online `getUser` result cannot establish provider-current session authority
   inside a later SQL transaction. A trusted immutable original session-start
   source is also unproven. Required next evidence is a supported exact mapping
   plus managed synthetic lifecycle/race results and independent QA verification.
   If Supabase cannot supply this, the equivalent Cognito design must be tested
   before recommending a switch. A frozen semantic change requires explicit
   review; moving provider cannot silently solve or waive it. Owner: TL/CORE/QA.
2. **E2/E3 — complete recovery and authority design.** Confirm database RPO ≤5m,
   RTO ≤4h for stated failure classes, separate object and identity recovery,
   independent copies outside runtime-administrator deletion authority and
   supported UK/EU/EEA locations. A supported topology, provider responsibilities
   and a credible tested recovery procedure are needed. Owner: TL/QA/providers.
3. **E4 — comparable full cost and operational cover.** Obtain the missing
   recovery/support/throughput quotations and accountable operational cover.
   Supabase's quotation request is submitted; no quote has arrived. No amount
   is assumed for unknown support or independent archive costs. Owner: TL and
   prospective operations/support providers; purchase remains user-approved.

This is not a finding that Supabase is unsuitable, or that AWS is the winner.
The current CORE-05 conflict partly concerns its specific privileged SQL bridge
and frozen check boundary; independent QA has not established an equivalent
supported alternative on either platform. No further broad platform survey is
needed: the remaining work is the bounded evidence above.

## Delivered evidence and spending boundary

- The full approved requirements, including the final five-year decision rule,
  are preserved in PLATFORM_REQUIREMENTS_2026-10-02.md.
- Independent QA source `fc0a33b` is integrated at `6467b4d`: three scoped files,
  five passing protocol-integrity checks, **zero managed acceptance cases**.
- Existing Supabase staging is confirmed Healthy. The email-denial safeguard
  passed local PostgreSQL17.6 tests, including QA-identified privilege cases;
  it remains uninstalled. Read-only managed metadata preflight succeeded.
- The recovery/support inquiry was submitted with no secrets, attachments,
  diagnostic access, purchase or project-configuration request.
- No new recurring service, credit purchase, reset, provider migration, runtime
  change, main merge or deployment occurred. Task-attributable agent cash cost
  is unavailable. Existing Supabase's last verified projected base is $25/month;
  no new billing observation or settled invoice is claimed here.

References: PLATFORM_ARCHITECTURE_REVIEW_2026-10-01.md (full comparison and cost
model), PLATFORM_RECOVERY_OPERATIONS_ASSESSMENT.md (approved-target mapping),
PLATFORM_E1_EXECUTION.md (execution/limits), and
../../release/PLATFORM_E1_INDEPENDENT_REVIEW.md (independent findings).

The final allowed recommendation, once evidence permits, remains **STAY ON
SUPABASE FOR FIVE YEARS** or **SWITCH TO AWS NOW FOR FIVE YEARS**. No planned
post-Pilot migration, sunk-cost preference or Pilot-speed shortcut is endorsed.
