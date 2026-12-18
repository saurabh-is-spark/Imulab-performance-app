# Staging approval record

## Current authorization — initial stable staging

21 September 2026, later user instruction. This supersedes the earlier architecture-only spending restriction **only for the named staging baseline below**. It authorizes creation and initial staging deployment once TL confirms an immutable implementation/release commit is ready. It is not a release acceptance or evidence that a resource exists. Do not ask for the same $32 baseline approval again; obtain a new decision only for a material cost increase or an action outside this authorization.

### Exact latest user instruction

> I approve the initial stable IMULAB staging environment and staging deployment within the proposed baseline.
>
> Approved resources:
>
> - Render workspace: IMULAB Staging
> - Render API: imulab-api-staging
> - Render Starter 0.5 CPU / 512 MB instance
> - Supabase organisation: IMULAB Staging
> - Supabase project: imulab-staging
> - Supabase Pro with one Micro eu-central-1 project
> - Expo/EAS staging project on the Free plan
>
> Approved expected recurring base:
> USD $32/month, subject to the provider checkout price, taxes and FX.
>
> This approval includes creating and deploying the STAGING environment once the Technical Lead confirms the implementation/release commit is ready.
>
> It does NOT authorise:
>
> - production resources
> - a production database
> - production deployment
> - real athlete/client data
> - live payments
> - live Garmin
> - real outbound email
> - paid Expo upgrades
> - Render Pro workspace upgrade
> - additional workers
> - Supabase add-ons
> - custom domains
> - additional paid infrastructure
>
> Please:
>
> 1. Use existing company-owned accounts if they already exist.
> 2. Create only the minimum approved staging resources.
> 3. Keep Supabase spend cap enabled.
> 4. Keep Render automatic deployments OFF.
> 5. Deploy only an immutable TL-approved commit.
> 6. Use synthetic staging identities/data only.
> 7. Keep public signup disabled.
> 8. Do not send real emails.
> 9. Record actual project/service IDs and staging endpoints once created.
> 10. Stop and ask me before anything would take the recurring base materially above $32/month.
>
> Symphony activation remains a separate process and this approval does not authorise paid Symphony infrastructure, automatic merges or production deployment.

### Current execution gate

TL-02's design freeze `8b85aeac9c4516fd1c5d944c69f2667056fc67fb` is accepted. TL's release notice `ce3fffd` releases CORE-04 for implementation; CORE-05/06 and shared startup/transport acceptance remain subsequent gates. **No TL-approved deployable staging commit is recorded.** Do not deploy either the design-freeze commit or the current prototype as a substitute. Account discovery and local preparation can continue; resource creation/deployment waits for that implementation/release confirmation. The existing empty Render Hobby workspace has been renamed to the approved `IMULAB Staging` name as no-cost preparation; no new resource, paid plan or deployment was created.

The [resource plan and environment register](STAGING_RESOURCE_PLAN.md) record observed account access, actual identifiers where known, uncreated resources, the checkout-cost check and release evidence required. A browser login or this approval never marks a backlog dependency accepted. Existing sprint agents continue unchanged; TL alone integrates and approves releases. Live Symphony remains disabled.

## Historical architecture-only approval

21 September 2026. User instruction received in the Symphony setup task after source `650ec023f258794cdafd1499bcefeddfdd172cbd` was accepted and integrated at `66dfebf00cc0a38380d90f772914f91b4a9e9235`. This records architecture approval and its exact boundaries; it is not resource, runtime, release or Symphony activation approval.

### Earlier exact user approval

> I approve the proposed staging architecture direction:
>
> - Render for the existing Node API
> - Supabase for authentication, PostgreSQL and private file storage
> - Expo/EAS for the mobile client/preview layer
> - separate staging and production environments
> - synthetic/test data only in staging initially
>
> This is approval of the ARCHITECTURE DIRECTION only.
>
> It is NOT approval to:
>
> - create paid resources
> - deploy production
> - create production databases
> - migrate real athlete/client data
> - configure live payments
> - enable live Garmin
> - send real emails
> - create production secrets
> - incur material costs
>
> Please:
>
> 1. Complete your review of commit 650ec02.
> 2. Accept/reconcile the staging proposal if technically sound.
> 3. Incorporate it into the foundation/TL-02 plan.
> 4. Resolve remaining technical architecture questions yourself where possible.
> 5. Tell me only if there is a genuine product/business decision you need from me.
> 6. Once the foundation is accepted, give me the exact minimal account/resource creation steps needed for staging, including any expected costs, before creating paid resources.
> 7. Continue preparing Symphony activation in parallel, but keep live dispatch disabled until its remaining gates pass.
>
> You retain ownership of shared integration paths and any required pin updates.

## Technical review disposition at architecture approval

Accept the architecture direction. It fits the existing Node/Expo boundaries, supplies managed identity and transactional relational storage, supports private documents and keeps vendor-specific integrations separately gated. No framework rewrite or speculative revival of historical AWS is needed. The earlier no-verified-estate instruction remains the inventory basis, not proof of absence of old resources.

Source `650ec02` was already integrated by TL. This follow-up rechecked its mapping/preflight behavior against the accepted integration baseline: 57 tests pass, all 72 manifest records and source pins pass, installed binary pins pass, and dispatch remains disabled. No blocking local implementation finding was found in the offline preparation scope. It is not operational runner/isolation proof.

Reconcile the proposal with these concrete technical limits rather than reopening product questions:

1. Separate provider **design selection** from actual project/issuer/endpoint verification, implementation acceptance and deployment. Unknown generated identifiers become deployment manifest inputs and must fail startup when absent, not invented values or a reason to delay all design work.
2. Supabase JWT signature verification is insufficient for immediate logout/role/grant revocation. CORE/TL must bind current session, principal and current authorization state, with fail-closed reads and transaction fences; provider session timeout cleanup is not immediate revocation proof.
3. Node keeps API authorization and projections. PostgreSQL access must be least-privilege and transaction-safe; provider auth tables and private file access require narrow reviewed boundaries. No privileged key in Expo. Existing roles/capabilities/IDs and TL-02 semantics remain authoritative.
4. Render/Supabase are separate networks. Use verified TLS and the supported pooler as needed. A Hobby Render workspace has one member and does not provide Pro environment-network isolation; use a **staging-only workspace**, with future production separately provisioned. No account sharing.
5. Public signup and mail delivery remain disabled. Use synthetic admin-created, auto-confirmed identities plus a tested email-denial boundary; merely omitting custom SMTP does not disable Supabase's default mail service.
6. No deployed prototype: current startup guards remain until CORE/store/policy and TL configuration are accepted. Render service creation itself deploys. Stable staging's minimal proposed bill is $32/month before taxes/usage under the assumptions in `STAGING_RESOURCE_PLAN.md`; no spending approval is implied.
7. Database backup and Storage object recovery are separate. No real-data or live-vendor release follows from synthetic tests or architecture acceptance.

There is no unresolved product/business question needed to record these architecture choices. Budget approval and actual provider-account ownership/access are later explicit operational inputs. Any future real-data retention, clinical authority, commercial terms or UK-only residency requirement remains a separate scope decision, not an inferred approval here.

TL retains the canonical foundation decision/freeze record and all shared integration paths. Active TL/CORE work is not interrupted or replaced by this approval record. A formal freeze must cite the technical choices and exact reviewed commit; architecture approval alone does not mark backlog prerequisites Done or release runtime tickets. Keep Symphony disabled and preserve vendor/user holds.

## Foundation reconciliation completed

TL published contract **1.0.0 FROZEN** at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`, following CORE acknowledgement of platform binding `ff86b14994e4ad22994e7be34e6be4fac33022e3`. The [canonical platform binding](TL-02_PLATFORM_BINDING.md) supplies D-01/D-02/D-03 and takes precedence over the initial staging proposal. All seven freeze artifact hashes match; the frozen validator passes 117 unique specifications/80 supplemental cases. These are specification checks, not runtime policy acceptance.

Selected technical details include ES256/fixed issuer and audience verification; 15-minute access tokens; current provider/application session checks; 12-hour absolute and 30-minute idle application limits with revoke tombstones; SQL-backed role/capability/grant checks and MFA for privileged actions; `pg` with a five-connection process pool over certificate-verified Supavisor session mode; SERIALIZABLE transactions and shared revocation/admission fences; at most three bounded attempts for fully rolled-back serialization/deadlock failures; separate migration identity and registered immutable migrations; durable inbox/outbox and reconciliation of uncertain effects. No additional product decision is needed for this design baseline.

The resource plan refines operational choices without altering the frozen contracts: specific Frankfurt staging, a staging-only Render workspace, synthetic identities, a PostgreSQL mail-denial hook and minimal initial resource count. Managed-provider/schema verification, implementation/security proof and operational recovery remain acceptance work. The disabled Symphony example records the current design version only, retaining no approved freeze commit, released tickets or operational grants; canonical design acceptance cannot auto-activate the controller. No ownership-map change is needed for the two new records because the accepted TL documentation prefix covers them. Existing ownership/source pins remain valid.
