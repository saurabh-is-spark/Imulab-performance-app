# IMULAB Performance — build handoff for discussion

Snapshot: 24 September 2026, reconciled 25 September. Prepared for the project owner to upload into another chat.

The next product demonstration and exact evidence/dependency map are in `ATHLETE_JOURNEY_MILESTONE.md`; the current execution/cost record is `STATUS.md`.

## Read this first

We are building the existing IMULAB Performance app into a trustworthy, limited-cohort Pilot. We are preserving its design and Expo/Node architecture. The app has substantial existing screens and prototype behaviour; it is not yet a release-ready product. The current work is turning that prototype into secure, durable, connected functionality.

The user has explicitly confirmed: **continue building the app as agreed. Questions about time or cost are requests for information, not instructions to pause, reduce scope or abandon the build.** The Technical Lead briefly over-applied a cost concern as a pause and has corrected that interpretation. Authorized work is continuing.

This file is a discussion snapshot. The sprint documents and exact acceptance evidence in the repository remain authoritative. Test fixtures, prepared specifications and passing unit tests must not be described as working live integrations.

## What the product is intended to do

IMULAB brings athlete profiles, blood results and history, reviewer input, coach relationships and performance plans together. The wider product also includes wearable data, product/entitlement/commerce services, and mental-performance/expert experiences. Those wider capabilities have their own external agreements and implementation gates.

The agreed Pilot focuses on:

- Invited, verified athlete identity and reliable session handling.
- Durable athlete profiles and appropriate operational administration.
- Trustworthy blood-result identity, source values/ranges, corrections and history.
- Honest review status and real authored, versioned reviewer publication.
- Athlete-controlled coach relationships and explicit data-sharing permissions.
- Persisted, versioned plans with athlete responses and appropriate access checks.
- Truthful empty, unavailable and error states; no invented success or live data.
- Independent security, persistence/recovery, device and release verification.

Retest and ordering capabilities follow their recorded dependencies. Optional vendor integrations are not silently included in Pilot readiness or represented as working before their evidence exists.

The app must not claim Garmin can connect, SiS/Nike products are available, a payment succeeded, or a clinician reviewed a result without verified support for that claim.

## How the build is governed

The audit was accepted as the sprint baseline. The authoritative documents are:

- `docs/technical-lead/SPRINT_PLAN.md`
- `docs/technical-lead/BACKLOG.md`
- `docs/technical-lead/OWNERSHIP.md`
- Current execution records under `docs/technical-lead/sprint/`.

There are 72 backlog tickets, including 37 labelled Pilot. The original seven-day document was a proposed sequence with prerequisites, not a proven completion deadline.

A Technical Lead owns integration and shared files. Eight specialist workstreams are CORE, ATHLETE, LAB, WEAR, COACH, COMMERCE, EXPERIENCE and QA. They use separate branches/worktrees and scoped file ownership. A specialist submission is reviewed and tested before acceptance. The TL remains sole integration and Done authority.

The integration branch is `codex/sprint-integration`. Main must stay untouched. No production deployment, real athlete data, vendor actions, payments or external messaging is authorized by the current activation work.

## Architecture and contracts

- Existing client: Expo/React Native, retaining its current design and navigation.
- Existing backend: Node API, with incremental wiring rather than a framework rewrite.
- Selected identity and durable store: Supabase Auth and PostgreSQL.
- Selected synthetic staging architecture target: Render for the Node API, with Expo for the client build workflow. Actual provisioned resources and access must be verified separately.
- Transactional storage uses reviewed migrations, stable IDs, concurrency controls, audit and durable operation records.
- Runtime access must derive from trusted sessions and current server-side authorization, not request IDs, user-editable roles or prototype session state.

**TL-02 is FROZEN, version 1.0.0, at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`.** It covers identity, resource authorization, repository transactions, blood results, wearable summaries, plan evidence, entitlements, expert/content semantics, and safe API/configuration behaviour. A requirements freeze does not mean those features are implemented or security-approved.

## Work accepted so far

| Area | Accepted result | Important limit |
|---|---|---|
| TL-01 | Inventory/planning basis and retained architecture selected | Actual account, operational-owner and environment readiness still require evidence |
| TL-02 | Shared contracts frozen | Runtime implementation and release gates remain |
| CORE-01 / CORE-02 | Credential-safe responses, enumeration restrictions, explicit demo mode, guarded seeding/startup | Production remains disabled |
| CORE-04 | Durable transactional repository foundation | Existing route cutover still depends on trusted identity/policy wiring |
| FE-01 | Conditional-hook tab-bar defect corrected | Physical-device rendering remains a release check |
| FE-T01 | Garmin onboarding truthfulness correction | Garmin itself remains unavailable |
| LAB-01 | False reviewer attribution and relevant compile errors corrected | Authored review persistence/publication is separate work |
| COACH-01 | Privacy-safe avatars, truthful roster/empty states, relevant type fix | Persisted relationships and grants remain downstream work |
| WEAR-01 | Unverified Garmin connections and metrics suppressed | No real Garmin lifecycle accepted |
| COM-01 | Unsafe automatic product recommendations suppressed; catalogue audit work integrated | Supplier/catalogue/payment/co-brand approvals remain unavailable |

Additional accepted preparation includes LAB-03 and COACH-02 specifications/fixtures, EXP-01 expert/content interfaces/fixtures, QA-02 unbound test scaffolding, COM-02/03 specifications and WEAR-02 provider-neutral specifications. These must retain their scoped acceptance labels; they are not evidence that their parent runtime services are complete.

## Current critical path: trusted login and authorization

CORE-05 implements trusted sessions. Its original candidate passed 79 independent local tests, but TL found a real compatibility issue: Supabase-style row security hid a valid provider session and the app incorrectly recorded it as revoked.

CORE submitted correction `982ed71764f2bfbb48a523319a5cdc030db068a1`. TL independently verified **82/82 tests pass**. The false-revocation issue is contained: an inaccessible provider session check now fails safely without destroying a valid application session. However, that candidate deliberately rejects active provider row security, so it is not yet a compatible managed Supabase solution and CORE-05 is not accepted or integrated.

TL prepared a narrow compatibility proposal: a dedicated non-login function owner can read only the three required provider-session fields, with a carefully bounded RLS-bypass privilege; the application runtime stays non-owner and NOBYPASSRLS and cannot assume that role. No provider-owned table changes, broad credentials or silent fallbacks are permitted. The proposal includes checks for excessive grants, unsafe membership and privilege loss.

**That proposed local implementation is on approval hold.** Automatic approval review rejected sending it to CORE as a database security-boundary change outside the user's limited CORE-03 canary authorization. A specific approval card is pending. No such database role/grant was changed. This is separate from the Symphony canary, whose prohibition on database implementation remains intact.

After a compatible implementation, actual isolated managed Supabase schema/session/logout/refresh proof is still required. Local provider doubles cannot satisfy it.

Dependency order remains:

1. Complete and accept CORE-05 trusted sessions.
2. CORE-06 server authorization and TL-owned CORE-07 authenticated client transport, respecting their exact prerequisites.
3. CORE-08 durable profile and CORE-11 operational administration; dependent domain integrations.
4. ATHLETE FE-02 session restoration/cache cleanup only after accepted CORE-07. This explicit hold remains.
5. Domain end-to-end flows, independent security verification, staging recovery and mobile release checks.

LAB-05 still needs LAB-02; COACH-03 still needs accepted CORE-06. External vendor and clinical requirements are not waived by the identity work.

## Symphony automation: purpose and present state

Symphony is intended to detect eligible Ready tickets, create isolated workspaces, dispatch the correct scoped agent, run tests, preserve commits/evidence and return results to TL review. It does not replace TL integration authority.

The setup maps all 72 tickets and preserves ownership, dependencies, scope, acceptance criteria and start restrictions. TL-02 and the initial disabled configuration have been accepted. **General live dispatch has not been activated.**

The user authorized one bounded CORE-03 engineering canary, restricted to request-validation helpers and synthetic tests in explicitly granted CORE files. It cannot modify routers, shared contracts/providers, identity architecture, databases, vendors, deployment configuration or main.

Operational work completed includes:

- A local isolated Linux VM with no host filesystem mounts and separate model/worker identities.
- Earlier actual standalone sandbox/firewall/proxy checks: 20 sandbox, 6 firewall and 4 transport controls passed. These do not constitute full runner or model acceptance.
- A protected GitHub App credential intake and model network proxy. No secret is to be posted in chat or committed to Git.
- Independent verification of the delivered runner proposal: 168 offline tests, its patch digest and 13 proposed file hashes matched.
- The final corrected central candidate passes 185 local regressions independently.
- The actual candidate launcher is installed in the isolated VM. TL corrected Linux mount-target issues and a denial-test assertion, then verified all eight actual model-side isolation checks, separate worker checks and whole-process cleanup. Earlier failed attempts are retained. This is credential-free local launcher proof, not GitHub admission or model inference; the runner returned to disabled afterward. No live model turn or GitHub-backed canary has passed.

The actual isolated Linux initialize/fresh-thread check now passes with exact workspace/profile, unchanged protected records and complete cleanup. TL performed it without inference or credentials after the specialist task failed during initial inspection on usage. Ordinary usage is available again on 25 September.

Pending gates include actual builtin file-tool and bound turn proof, dedicated model authentication and a real bound model turn, repository-scoped GitHub App installation/token verification, the GitHub-backed safe canary and then the bounded CORE-03 canary.

GitHub Confirm access was completed by the user. A separate approval is pending for transferring the temporary operator setup link and granting the exact private Apps. Automatic review rejected that control-link transfer; no credential/link was disclosed. Planned permissions are repository-only Issues/Metadata read for the reader and Issues write/Metadata read for the controller; no code-write or deployment authority.

Normal dispatch may begin only after the canary passes and TL accepts it, for eligible explicitly granted tickets. No autonomous merge to integration/main, production deployment, external commercial action or automatic Done authority is allowed.

## Security and release truth

The latest accepted canonical QA security evidence remains **13 passing, 45 expected pending-runtime failures, and 300 blocked cases**. Ten contract/fixture incompatibility assertions were resolved separately. No failure has been waived. These are the recorded baseline counts, not a newly completed managed-environment security run.

Previously accepted combined domain/shared and contract checks, client typecheck/lint and backend checks provide useful baseline evidence. They do not replace current-session, cross-athlete/cross-role, revoke-on-open-screen, device, restore or release testing. Native-device rendering and signed iOS/Android Pilot verification remain outstanding.

There is no accepted production deployment or complete real-user Pilot demonstration yet.

## External dependencies

Verified inputs are still needed where applicable for:

- Approved lab authentication/contracts/examples, source interpretation and named clinical/review authority.
- Garmin partner/provider access and supported behaviour.
- Approved SiS catalogue/SKUs and clinical/product mappings.
- Payment processor contracts/credentials and commercial entitlement rules.
- Nike/SiS co-brand rights and approved metadata.
- Maya/content rights, expert availability and cancellation/rescheduling/session terms.
- Isolated identity/store configuration, delivery/recovery settings, signing/devices, and named Pilot/operations owners.

Absent inputs mean the affected capability remains unavailable. Empty approved catalogue fixtures are intentional.

## Progress, time and cost: what can honestly be said

A previous status answer quoted a conservative ticket count of 10/37 Pilot tickets (about 27%) and 10/72 total tickets (about 14%), excluding fixture-only preparation and candidates. **Those are not effort-weighted completion percentages or reliable measures of how much of the user experience is finished.** Several accepted items are safety/foundation work, while existing screens predate the sprint. Do not extrapolate remaining time or cost from those percentages.

A previous 2–3-week estimate was explicitly acknowledged as too rough to justify a budget or completion promise. No reliable fixed completion date or total agent-usage cost has been established. Calendar time is not continuous paid agent runtime.

Separate these cost categories when discussing the build:

1. Coding-agent subscription/usage or credits.
2. Hosting, database and monitoring subscriptions.
3. Signing/store accounts and devices, where needed.
4. Vendor, clinical, content and commercial agreements.
5. Ongoing support and maintenance after launch.

Do not invent subscription rates, credit-to-currency conversions or vendor fees. Confirm the applicable plan, spending approvals and actual consumption before producing a cash estimate. No new paid cloud resource was created during the latest local review/runner checks. The Symphony task already recorded approval for one Render Starter API, one Supabase Pro/Micro Frankfurt project and Expo Free: **USD $32/month expected base**, subject to checkout, taxes and FX. Account access was verified on 21 September; no staging project/service is recorded. The approval is now reconciled in STAGING_APPROVAL.md and STAGING_RESOURCE_PLAN.md; no repeat baseline approval is needed. Actual charges remain unknown.

At 25 September 10:51 UTC, account-wide five-hour usage was 5%, weekly usage 73%, additional-credit balance 0 and ordinary usage available. This is not IMULAB-attributable spend or a currency amount. No credit purchase or model/plan change was made. Calendar completion and total remaining cost remain unforecastable until managed compatibility and real-device progress are measured.

The user wants cost visibility while work continues, not an unsolicited scope cut or pause.

## Useful questions for the discussion chat

- Does the Pilot description communicate the intended athlete and coach value clearly?
- Which specific end-to-end demonstration should show Pilot readiness, beyond ticket/test counts?
- How should progress distinguish existing screens, accepted runtime, fixture preparation, external dependencies and release proof?
- How should costs be reported by agent usage, infrastructure and external services without implying a false fixed-price forecast?
- Are there business decisions or vendor inputs the project owner can resolve in parallel with engineering?

Recommendations may be discussed, but should not silently replace the accepted scope, frozen contracts, ownership map or release gates. Return concrete suggestions to the existing TL task for reconciliation.

## Traceability for someone with repository access

Repository: `IMULABUK/IMULAB-performance-app`.

- Runner implementation and evidence integration checkpoint: `8a77cb8af6303336df76cbe4165c90d0f185bc20`.
- Main preserved at `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`.
- TL-02 freeze: `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`.
- CORE-05 containment candidate: `982ed71764f2bfbb48a523319a5cdc030db068a1`, not integrated.
- Runner implementation and this handoff are committed TL-owned work. TL completed the actual Linux initialize/thread-start protocol check without inference or credentials; no background protocol task is continuing and no full model/GitHub canary is accepted.

Key records: `STATUS.md`, `AGENT_ROSTER.md`, `TL-02_FREEZE_NOTICE.md`, `CORE_04_REVIEW.md`, `CORE_05_REVIEW.md`, `CORE_05_BRIDGE_DECISION.md`, `MIGRATION_REGISTER.md`, `TL-03_VENDOR_REGISTER.md`, `WAVE_2_PREPARATION_REVIEW.md`, and `docs/symphony/ACTIVATION_PREPARATION.md`.

This handoff intentionally contains no credentials, setup links, real athlete records or provider secrets.
