# Bounded archive work and ownership

4 October 2026 · Supplemental ARCH work, authorised by the user's archive request.
The original 72-ticket backlog, Pilot/Conditional/Full scopes and 186 existing-file
assignments are unchanged. These are operational recovery tasks; their completion
does not accept CORE-05, QA-03, QA-06 or the application platform.

TL has confirmed S3_ARCHIVE_DESIGN.md v1 does not alter the proposed live platform
or frozen domain semantics. This satisfies the requested **TL design boundary**.
It does not satisfy missing AWS resource/access, operational ownership, retention
or managed recovery gates. Work must be released with exact ownership before edits;
proposed paths below are not a grant to edit arbitrary sibling files.

| ID / owner | Bounded output and acceptance | Prerequisites / current state |
|---|---|---|
| ARCH-01 / TL contract, CORE implementation | Provider-neutral artifact descriptor, manifest/receipt validation, append/reconcile/isolated-restore interface; synthetic tests for hashes, revision conflicts, provenance, idempotency and environment separation. No application imports/routes. | TL design confirmation complete. **READY for a scoped local implementation release**, after exact file grants. Neither AWS nor CORE-05 needed for offline contract work. |
| ARCH-02 / TL + named AWS security owner | Small reviewed infrastructure definition for private London staging archive/audit, versioning, SSE-S3, enforced conditional creation, separated IAM/trust and no Object Lock/expiry. Record account IDs, policies, worker host and cost scope; inspect actual deployed settings. | Drafting can start after ARCH-01 contract. **PROVISIONING HELD** for verified existing account/access, IAM/recovery owners, worker boundary and recorded complete resource estimate. No broader AWS services. |
| ARCH-03 / CORE | S3 adapter confined to archive module; bounded file size, SHA-256/readback, immutable receipt, unknown-outcome reconciliation and isolated restore. Node runner outside normal API process. No live domain hooks or automatic scheduling initially. | ARCH-01 accepted; local adapter development possible with synthetic transport. Real S3 execution requires ARCH-02. **No mock result establishes S3/IAM acceptance.** |
| ARCH-04 / CORE, LAB, COACH, TL shared integration | Domain owners propose exact archive intents for committed final/corrected reports, published reviewer artifacts and issued plan artifacts; CORE adds durable worker/reconciliation and receipt persistence; TL owns shared integration. Preserve fencing, transactions, revisions and current access checks. | Accepted ARCH-03 and CORE-04/06; applicable LAB-04/05/07/08 or COACH-05 must satisfy their own prerequisites. New persistence migration requires separate exact TL registration/review. **LIVE HOOKS HELD.** Can prepare fixture mappings now. |
| ARCH-05 / QA + named recovery operator | Independently execute the real S3 synthetic loss/restore and privilege-denial matrix; preserve exact commit/environment/policy/evidence, measured lag/restore times and audit records. TL reviews failures and decides acceptance. | ARCH-02/03 and named operators. **MANAGED TESTS BLOCKED by account/access gate**. Plan review may proceed now; evidence cannot be signed off by implementation owner alone. |
| ARCH-06 / TL + CORE + QA | Separate PostgreSQL backup/export feasibility and tested recovery proposal: supported source, consistent checkpoint, encryption/key recovery, schema/identity boundaries, independent copy, measured RPO/RTO and cost. | **DESIGN ONLY**; approved E2/E3 requirements apply. No exports, new backup roles, provider-owned schema changes or retention policy are authorised by this ticket definition. |
| ARCH-07 / privacy/clinical owner + operations owner, QA/TL review | Approved finite retention/erasure/legal-hold matrix; access escalation, restore runbook, alerts, drills and documented cleanup. Decide any later Object Lock request explicitly, including existing copies. | **REAL-DATA ACTIVATION HELD** until policy and operations gates pass. Synthetic canary can precede a clinical retention schedule; cleanup remains controlled and recorded. |

## Exact ownership at implementation release

- TL: this design pack, supplemental archive contract/schema, shared package/env
  changes and final integration. Never place archive credentials in client env.
- Proposed CORE new files: `imulab-backend/src/archive/adapter.mjs`,
  `imulab-backend/src/archive/worker.mjs`, `imulab-backend/src/archive/recovery.mjs`
  and `imulab-backend/test/core/archive/`. Register the exact source paths with
  TL review before dispatch. No grants to routers, identity, vendor integration,
  deployment configuration or persistence migrations are implied.
- QA: `tests/security/archive/` and `docs/release/S3_ARCHIVE_*`, already within QA
  prefixes; limited to this recovery work. Infrastructure under `ops/` remains
  QA-owned, with the named AWS security owner and TL reviewing execution.
- LAB and COACH keep their existing domain paths. They submit shared changes to
  TL; archive work does not waive their identity/resource-policy gates.
- CORE-07/FE-02 holds, main protection, production restriction and TL sole
  integration/Done authority continue. Symphony does not become a prerequisite
  or acquire archive secrets. Existing approved specialist workflow is sufficient.

## Order and stop conditions

ARCH-01 → reviewed ARCH-02/03 → independent ARCH-05 synthetic demonstration.
ARCH-04 live hooks follow accepted domain prerequisites; ARCH-07 gates all real
customer data. ARCH-06 remains a separate database-recovery decision.

Stop the managed run if account/environment differs, any real data is present,
versioning/BPA/encryption/audit is missing, a forbidden IAM operation succeeds,
a checksum/revision conflict appears, or access crosses environments. Preserve
redacted evidence and return the failure to TL; do not broaden permissions,
disable protections or overwrite content to finish the demonstration.
