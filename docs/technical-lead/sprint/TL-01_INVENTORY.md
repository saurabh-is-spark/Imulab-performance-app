# TL-01 — platform inventory and pilot boundary

Current reconciliation — 25 September: D-01/02/03 were resolved at TL-02 freeze.
Company Render, Supabase and Expo account access and the $32/month expected staging
baseline were already verified/approved on 21 September in the Symphony task.
See STAGING_APPROVAL.md and STAGING_RESOURCE_PLAN.md (source 15f1813/2a52967).
No staging project/service or accepted deployable release is recorded. The account
observations are historical, not a new dashboard inspection. Named clinical and
operations ownership, exact privilege approvals and managed/device/recovery proof
remain. Earlier unresolved-design/no-cost-approval paragraphs below are historical.

Status: local inventory and D-01 planning basis recorded; operational readiness remains separate. Updated 21 September 2026. No cloud resources were created, modified or replaced. No real patient store was loaded into an application process. The dated closure below supersedes historical requests for missing estate information.

## Observed inventory

| Area | Evidence | Conclusion / missing evidence |
|---|---|---|
| Source | Local `main` at `a6f4acf` on entry; only `docs/` untracked; one worktree | Application baseline preserved; local integration branch created at that commit |
| API | Node HTTP router in `imulab-backend/src/{server,router}.mjs`; local backend URL points to localhost | Local prototype exists. No deployed API host verified |
| Client | Expo application; local backend mode is `http`; both API base hosts are localhost | Current local settings do not identify staging or production |
| Infrastructure | No tracked AWS/Lambda, Terraform, CDK, container deployment or CI configuration found | Absence in this repository is not evidence that no external estate exists |
| Cloud access | No local AWS CLI, AWS profile config or credentials file found; no relevant provider environment keys observed | No account inventory can be authenticated from this local configuration |
| Identity | Repository implements prototype login; no external identity configuration identified | Provider/tenant, user migration and session authority must be decided after inventory |
| Data | Repository uses JSON lab store and in-memory Garmin structures; ignored local lab-store file exists | Existing IDs/history must be preserved. Store contents were not printed or modified. External database, backups and migration boundary unknown |
| Build/distribution | EAS development/preview/production profiles exist; no EAS project ID or Expo owner in app config; local Expo state has no auth entry; EAS CLI absent | Profile presence does not prove signing, account ownership or a successful distributed build |
| Mobile identifiers | iOS and Android identifier `co.imulab.client` | Confirm actual Apple/Google project ownership and signing access before QA release work |
| Lab | Local Alderley key and webhook secret are placeholders; order and GET URLs blank | Adapter is a prototype boundary; no usable approved sandbox verified |
| Garmin | Local client ID/secret are placeholders; production-ready and callback-pull flags false | No approved OAuth/data connection verified |
| Payment/content | No deployed processor/supplier/content service located in the audited repository | Vendor register remains unavailable for integration |

Only credential presence/placeholder status and nonsensitive configuration metadata were recorded. No credential values were exported. Cloud console/browser sessions, remote data stores and vendor accounts have not been inspected because their location and authority are unknown.

## Decisions required before TL-02 freeze

| ID | Decision | Current state | Evidence needed / accountable party |
|---|---|---|---|
| D-01 | Existing hosting/API estate and reuse | CLOSED for design: user directs no-verified-estate planning; retain Expo/Node, no assumed AWS reuse | Exact user instruction relayed from Set up Symphony orchestration on 21 September |
| D-02 | Trusted identity authority and user-ID mapping | SELECTED: Supabase Auth, current provider/application session checks, immutable internal mapping | TL-02_PLATFORM_BINDING.md; CORE technical review complete, runtime/provisioning proof still required |
| D-03 | Durable store and transaction implementation | SELECTED: Supabase PostgreSQL, pg/Supavisor session pooling, serializable repositories | TL-02_PLATFORM_BINDING.md; CORE technical review complete, migrations and behavioral/recovery proof still required |
| D-04 | Pilot scope and accountable owners | Accepted minimum used as working boundary; names pending | User: must-live exceptions, pilot decision-maker, operational owner; no need to repeat the accepted baseline approval |
| D-05 | Review authority and publication capability | No named authority confirmed | User/review owner: who may publish, accountability and review workflow; preserve unreviewed status until real review exists |

D-01 through D-03 are now recorded design decisions; the immutable contract freeze and explicit dispatch remain required. D-04/D-05 must be recorded for pilot operation; unresolved capabilities stay unavailable. Any later-discovered estate needs separate read-only verification before reuse or migration. No historical resources are removed or replaced by this design.

## Pilot capability disposition

| Capability | Working disposition | Gate |
|---|---|---|
| Invited athlete identity/profile | Mandatory target | Trusted sessions, safe user DTO, durable profile, cross-user policy |
| Blood history and honest review status | Mandatory target | Trusted matching, replay/correction/source fidelity; authored publication only |
| Coach sharing | Mandatory target | Independent explicit grants, expiry/revoke on every access |
| Reviewed plans and retesting | Conditional within minimum pilot | Durable versions/evidence, approved workflow; ordering separately requires verified vendor contract |
| Garmin/native wearable summaries | Gated | Verified provider/native permission, provenance, durable ingestion and revocation |
| Payments/SiS/benefits | Gated | Verified processor events, approved catalogue/rights and atomic entitlements |
| AI context | Gated | Authorized source context, safe unavailable state, approved service configuration |
| Mental programmes/expert booking | Gated | Approved content/availability, isolated data, booking capacity and applicable entitlement proof |

No current application capability is declared release-ready by this inventory. Existing audit failures carry forward. No live calls or orders were made for this inventory.

## Integration update

First-wave safety fixes and draft domain packages are now integrated (see `INTEGRATION_REVIEW.md`). CORE independently found no additional deployed hosting, trusted identity or database evidence in its committed review. New local CI/fixture code does not identify external infrastructure. D-01/02/03 therefore remain unresolved; local baseline checks cannot close this inventory. The user/platform owner was asked for existing account/project names and staging URLs, or confirmation that none exists. Identity/store design remains a TL/CORE responsibility once that information is available.

20 September read-only follow-up: separate preview commit `b512f29` documents an isolated synthetic preview, not a deployed pilot estate. Its `preview/project.json` still has null projectId/owner and PREVIEW.md states no EAS project was created, linked, built or published. This supplies no new verified API, identity, database or signing ownership. Preview changes are not integrated into the sprint branch or treated as release evidence here.

## D-01 closure and technical selections — 21 September 2026

In **Set up Symphony orchestration** (`01a0b573-3b7e-75c0-9d4e-38843e9925b5`), the user directed planning on no verified staging/production API, identity project or durable database, with prior AWS/Lambda unverified. The user authorized inspection, a staging proposal and nonsensitive account guidance, and requires approval before paid resources or deployment. Symphony relayed the exact instruction to TL at TL's request. This is sufficient planning input, not proof that historical resources do not exist.

Candidate `650ec023f258794cdafd1499bcefeddfdd172cbd`, integrated at `66dfebf00cc0a38380d90f772914f91b4a9e9235`, records the sanitized inventory and proposal. CORE endorsed Supabase Auth/PostgreSQL behind the existing Node API with Render synthetic staging. TL records the selected session, mapping, repository and test-adapter interfaces in `TL-02_PLATFORM_BINDING.md`. Actual account/region/secret bindings and runtime, migration, recovery and managed-provider verification are later acceptance gates; they are not fabricated existing infrastructure.

The user no longer needs to answer the repeated existing-estate question to permit design/implementation planning. Named operational/review owners and actual provisioning/deployment approval remain necessary before operation. Proposed account names appear in `docs/symphony/STAGING_PROPOSAL.md`; none claims an existing or reserved resource.
