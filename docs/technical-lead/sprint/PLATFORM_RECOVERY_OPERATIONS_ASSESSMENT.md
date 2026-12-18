# E2–E4 assessment against approved requirements

2 October 2026. Complements the 1 October comparison; does not replace its
runtime/component inventory or select a provider. Business requirements are
approved in PLATFORM_REQUIREMENTS_2026-10-02.md. Public capability is not a
contractual commitment or evidence of an IMULAB recovery drill.

## E2: concrete recovery design and evidence

| Requirement | Supabase architecture A | AWS architecture B | Acceptance evidence still needed |
|---|---|---|---|
| UK primary; UK/EU/EEA recovery | Select the specific London region for future production. Existing Frankfurt synthetic staging is unchanged. Obtain locations for backup, Auth, objects, logs and support processing. | Select London for Node/RDS/S3/Cognito; explicitly review EU/EEA recovery locations and global/control-plane processing. | Recorded region inventory and privacy/DPA/DPIA review; no broad “Europe” placement assumption. |
| Database RPO ≤5 minutes | PITR is a relevant supported capability; daily backups alone cannot establish the target. Obtain supported recovery topology, writable recovery procedure and independent-copy lag/restore commitments. | RDS Multi-AZ plus PITR is the candidate; independently controlled backup copies are additional protection. Standby availability alone does not prove regional/corruption recovery. | Measure committed synthetic sequence lost, archive lag and latest recoverable point under declared failure scenarios. No claim of meeting RPO from a pricing tier. |
| RTO ≤4 hours | Obtain current supported primary/AZ failure procedure and restore constraints at modeled data sizes. Do not equate an async read replica with automatic writer failover. | Test writer failover and separate restore/reconfiguration of RDS/Node, secrets and policies. | A timed exercise starts at loss/detection and ends at independently verified protected service, including integrity/authorization checks; report detection and operator delay. |
| Files/reports independent recovery | Immutable object names plus separately controlled byte copies and checksum/version manifests. Supabase database restore omits stored object bytes. | Private S3 objects plus versioned independently controlled copies and manifests; retention controls require policy review. | Delete/corrupt a disposable source object, recover its exact bytes/version, reconcile database references, prove runtime cannot purge the recovery copy. |
| Identity continuity | Describe provider outage, Auth recovery, refresh/session uncertainty and forced reauthentication where necessary. No protected access while current identity cannot be established. | Separately test Cognito outage/recovery and assurance. Do not credit RDS Multi-AZ as Cognito HA or presume regional MFA/session portability. | Outage drill, deny protected access, recover identity/mapping without account crossover or revival of revoked application sessions. |
| AZ resilience preferred | Ask for supported multi-AZ/writer recovery arrangement and incremental cost; preference is not an invented zero-downtime requirement. | Multi-AZ database and two API tasks form the modeled baseline. | Document single-AZ failure behavior for API, DB, Auth and object access, including dependencies shared across vendors. |

Supabase supports specific regions and documents PITR, with at least Small
compute required; it also distinguishes Storage bytes from DB backups and
deletes project-associated backups with project deletion.
[Regions](https://supabase.com/docs/guides/platform/regions),
[backups](https://supabase.com/docs/guides/platform/backups).
RDS documents automated backup/PITR and Multi-AZ as distinct facilities.
[Backups](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html),
[Multi-AZ](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html).

Do not assume that the five-minute database target also applies to every
external service, or silently exclude database regional loss from it. The
chosen design must state covered failure classes (AZ loss, corruption, runtime
compromise, regional outage) and evidence any limitation before acceptance.
File and identity continuity need separately documented behavior; no invented
numerical business target is added here.

## E3: authority separation and historical integrity

The common design has three distinct authorities:

1. Application runtime: append authorized domain revisions and security events;
   no migration, archive purge, backup-policy change or unrestricted key authority.
2. Deployment/migration operator: reviewed schema/deployment changes; no routine
   credentials for deleting independent archives. A mistaken runtime deployment
   must not delete the only history copy.
3. Independent recovery/audit custodian: separate credentials/account boundary,
   monitored retention-policy changes and controlled restore procedure. The
   runtime must not assume this authority or erase its access/change evidence.

This is a proposed control design, not proof those identities are configured.
Test both compromised runtime credentials and the ordinary runtime administrator;
testing a narrow application role alone does not establish administrator resistance.
Do not claim protection from every ultimate provider/root administrator.

For A, a separate archive service/account may be necessary; disclose it as part
of A's complete architecture and cost, not as a free built-in Supabase feature.
For B, separate AWS accounts/roles and archive/key policies are still engineering
work; choosing S3 does not configure those controls automatically.

Recovery must reconcile result/correction lineage, published reviewer versions,
plans, grants, entitlements and audit. A restore must not revive revoked access,
replay already-completed external effects or silently discard corrections.
Use an application recovery fence until restored authorization and event
positions are reconciled. External payment/vendor reconciliation remains gated.

Retention periods remain configurable, finite and subject to the formal
privacy/clinical/legal schedule before real-data production. Do not choose a
permanent Object Lock period or claim an erasure exemption without that policy.
Customer-controlled keys are not a launch discriminator by default. Both designs
must separate runtime secrets, archive authority and key administration, retain
auditable key custody, and identify a feasible later strengthening path.

## E4: operations and five-year cost reconciliation

The approved operating model closes the question of whether a large internal
DevOps team is required: it is not. It does not yet name the accountable owner,
secondary contact or contracted cover, or supply an actual support quotation.

Quotes must separate routine maintenance from incident response and cover:
monitoring/alert response hours, response targets versus restoration guarantees,
UK/EU/EEA data access, named escalation, cloud-provider escalation exclusions,
recovery drills, security/access reviews, patching, quota/cost management,
onboarding fees, included hours, overage rates, annual uplift and exit support.
Compare both options at identical workload and recovery assumptions.

The 1 October scenario model remains an estimate in Frankfurt USD, not a London
production quote or an availability-equivalent comparison. Reprice London and
the chosen recovery locations before procurement. The earlier estimates of
2–5 operations days/month for A and 4–8 for B are engineering allowances,
not measured effort, a required headcount or a purchased 24/7 response service.
No customer-controlled-key or global active-active surcharge is mandatory unless
the approved security/recovery assessment establishes its need.

Five-year comparison must include: platform/egress/backup/support charges;
application work common to both shown separately; platform-specific engineering;
loaded routine operations; on-call cover and drills; identity quota costs;
migration cost if switching now; and sensitivity to workload and annual prices.
Do not add an assumed post-Pilot migration to A, or credit sunk work to either.
Unknown support/HA/archive costs remain unknown, not zero. An unpriced essential
control cannot be treated as a completed business gate merely because baseline
cloud hosting is cheap.

## Current disposition

Both options remain candidates. E2–E4 are now concrete technical/procurement
work, with no repeat baseline business approval required. Exact managed identity
evidence, recovery/authority controls and comparable operations costs must be
reviewed independently before the five-year recommendation. No new service,
add-on, contract, production account or deployment has been purchased or created.
