# Approved staging resources and execution register

29 September current state: TL release `2f886d63502ecaaa08ef593afa9405c38189d37f`
selected `dfc91087b7850244b5203e2448fd77091b2f2e6d` for provisioning and read-only
preflight. Organization **jmqomwigqnlmtjjvqwot / IMULAB Staging** is Pro with Spend
Cap on; current/projected bill **$25**, September 29–October 29, no settled invoice
verified. Project **rmypuzdijophgopiyixy / imulab-staging** is Healthy, Micro in
Frankfurt (eu-central-1); URL https://rmypuzdijophgopiyixy.supabase.co.
The user completed password entry/storage/submission. Public signup and Data API
are disabled; 900-second token expiry saved/reload-verified. Automatic table exposure
was off at creation; no GitHub connection. Mail-denial hook, runtime credentials,
managed bridge and real Auth lifecycle remain unverified/uninstalled.
Actual catalog preflight is BLOCKED by the current candidate's PUBLIC and installer
requirements. No managed DDL/grants or app deployment occurred. Render and Expo
staging resources remain uncreated. No repeat baseline budget approval is needed.
See CORE05_MANAGED_PREFLIGHT_RELEASE.md, CORE05_MANAGED_FINDINGS.md and
evidence/build-progress/staging-config-2026-09-29.json. The dated register below
preserves the earlier 21 September observations, superseded by this current entry.

24 September TL reconciliation: imported from source `2a529677b14cfcbfb33763b5ae7e1692b285eff8`;
account observations below were made on 21 September, not freshly revalidated.
CORE-04 is now accepted; CORE-05 remains on its recorded compatibility/approval hold.
The isolated managed verification sequence in ATHLETE_JOURNEY_MILESTONE.md refines
the release gate below: a locally reviewed immutable candidate can be approved for
provider verification before final CORE-05 acceptance. Public API deployment still
requires accepted authorization/configuration. No project/service is created here,
no additional project is authorized, and no database privilege hold is waived.

21 September 2026. **STAGING BASELINE APPROVED; NOT CREATED OR DEPLOYED BY THIS TASK.** The user authorizes one Render Starter API, one Supabase Pro/Micro Frankfurt project and a Free Expo/EAS staging project at an expected **USD $32/month** recurring base, subject to checkout price, taxes and FX. Creation and deployment wait for TL confirmation of an immutable implementation/release commit. The [exact current approval](STAGING_APPROVAL.md) supersedes the earlier architecture-only restriction within this scope. Production, real data/email, live vendors, upgrades, workers, add-ons and additional paid infrastructure remain unauthorized.

Foundation design is accepted as TL-02 `1.0.0`, immutable commit `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. Follow the [selected platform binding](TL-02_PLATFORM_BINDING.md); unknown project IDs and credentials are later verified deployment inputs, not unresolved provider-selection questions. The exact approval history is in [STAGING_APPROVAL.md](STAGING_APPROVAL.md).

## Minimum bill of materials

Initial stable staging needs **one API service and one Supabase project**, plus a free Expo/EAS account/project. Use existing company accounts if present. Desired names do not reserve provider-generated URLs. Keep production absent until its separate approval. The initial operating assumption is one named human Render administrator, with no shared login; a second human team member requires the higher workspace plan.

| Component | Exact initial choice | Expected recurring base, USD/month |
|---|---|---:|
| Render workspace | `IMULAB Staging`, Hobby, one administrator, staging services only | $0 workspace fee |
| Render API | `imulab-api-staging`, Frankfurt, one 512 MB / 0.5 CPU instance (Starter / `0.5c-512mb`), no autoscaling/disk | $7 |
| Supabase organization/project | Organization `IMULAB Staging`, Pro, **one** project `imulab-staging`, Micro compute, specific Frankfurt `eu-central-1` | $25 including the credit covering one Micro project |
| Expo/EAS | Company account/organization `IMULAB` (available slug to confirm), project `imulab-client-staging`, Free | $0 within free quota |
| **Stable staging total** | No worker, production, add-ons or extra build plan | **$32/month** |

Prices checked against [Render pricing](https://render.com/pricing), [Supabase pricing](https://supabase.com/pricing) and [Expo pricing](https://expo.dev/pricing). Render's instance fee is separate from its workspace fee. Supabase subscriptions are organization-level, and extra projects add compute cost; the one-project estimate assumes the organization's compute credit is not already used elsewhere. [Supabase billing FAQ](https://supabase.com/docs/guides/platform/billing-faq).

These are USD base estimates, not a spending cap or a final checkout quote; applicable taxes, FX, usage and provider changes can increase the bill. Supabase Pro is now activated as recorded above; remaining quotes must be checked before creation. Keep Supabase's spend cap on, but **it excludes compute and several opted-in add-ons**, so it does not cap the whole bill. Do not add compute, replicas, branches, IPv4 add-on, custom Supabase domain, log drains or PITR without a new cost approval. [Supabase cost control](https://supabase.com/docs/guides/platform/cost-control).

Render Pro is explicitly **not authorized**. If two or more people need Render console access, stop for a separate decision: Pro would add **$25/month**, making the base **$57/month**. Hobby currently permits one member; do not share that account. Pro also adds platform isolation/audit features, which are distinct from IMULAB's application audit ledger. The initial staging-only workspace avoids promising unavailable Hobby network isolation. Future production should use its own workspace/project boundary or a separately approved isolation configuration. [Render plan features](https://render.com/docs/platform-features-by-plan), [pricing](https://render.com/pricing).

A later separately accepted worker on the same small compute adds about **$7/month**; it is unnecessary for the first identity/database rehearsal. Expo Starter is **$19/month plus potential usage**, and is unnecessary initially. Do not buy Apple/Google distribution subscriptions merely for the first preview: Android APK/emulator and iOS Simulator builds suffice. Physical-device/store acceptance remains a later gate. [Expo plans](https://expo.dev/pricing), [simulator builds](https://docs.expo.dev/build-reference/simulators/).

An all-free disposable experiment is possible within quotas, but is not the recommended stable rehearsal: Render free API sleeps after 15 minutes idle; Supabase Free can pause after one week and lacks automatic database backups and paid session controls. If used later by explicit choice, label that evidence as functional experimentation, not availability, managed-session or recovery acceptance. [Render Free](https://render.com/docs/free), [Supabase Free](https://supabase.com/pricing), [Auth sessions](https://supabase.com/docs/guides/auth/sessions).

## Historical environment register — observed 21 September

Observed 21 September 2026 through the company Chrome session. No passwords, tokens, keys, cookies, payment details or application records were read or copied.

| Item | Actual observed value / current state |
|---|---|
| Render signed-in account | `hello@imulab.co`, display name Christy Marshall; existing account can be reused |
| Render account ID | `usr-daojcerbc2fs73e8leb0` from the account-settings link |
| Existing Render workspace | ID `tea-daojcejbc2fs73e8le7g`, Hobby, one member; formerly `Christy's workspace` |
| Render inventory | Overview explicitly says no services have been created in this workspace |
| Approved staging workspace | **`IMULAB Staging` saved and verified** by renaming the existing empty workspace; no duplicate workspace, new service, plan change or purchase |
| Render cost controls | Existing Starter build pipeline includes 500 free minutes and shows **$0 monthly build spend limit**; preserve this limit |
| Staging Render service ID / HTTPS endpoint | Not created; no service ID or endpoint exists in this record |
| Supabase account / organization / project | **Signed in as `IMULABUK`, `hello@imulab.co`**. Authenticated organization inventory shows no organizations and offers Create an organization. No staging organization/project exists in this account inventory yet; Pro plan and spend cap will be verified on approved creation |
| Supabase project ref / URL / issuer / database pooler / bucket | Not created by this task; actual values pending authenticated inventory and authorized creation |
| Expo account / staging project / EAS project ID | **Signed in as `IMULAB`, owner slug `imulab`**. Project overview has no existing projects. Billing confirms **Free, $0/month**, upcoming estimate $0, 0/30 builds; staging project/EAS ID not created yet |
| Checkout price / actual recurring base | Not yet quoted or purchased; approved expected base $32/month |
| TL-approved staging release SHA / deployment ID | **None recorded**; design freeze `8b85aea` and release notice `ce3fffd` are not deployable implementation approval |
| New resources, deployments or charges made by this task | **None** |

The user confirmed sign-in was already completed. Fresh provider tabs now verify authenticated access to all three company accounts; the earlier sign-in blocker is cleared. Supabase and Expo account creation or repeat login is not required. Browser access is sufficient; a Supabase connector is optional and no connector installation is required for this setup. Never request passwords or secret keys in chat. The organization/project inventory above covers these authenticated accounts only, not undiscovered accounts or historical AWS resources.

On creation, replace pending values with actual workspace/org/project/service/EAS IDs, HTTPS origins, exact issuer and fixed JWKS URL, region, actual plan/compute/quoted base, spend-cap and auto-deploy observations, synthetic dataset revision, migration checksums, release SHA, build/deploy ID and verification timestamp. Record secret-store reference names only. No guessed URL based on a display name is acceptable.

## Release gate — required before provisioning/deployment

| Gate | Current evidence / next action |
|---|---|
| User approval | **Satisfied** for the named baseline; no repeat approval required |
| Foundation design | **Satisfied**: TL-02 1.0.0 freeze `8b85aea` |
| Accepted implementation | **Pending**: CORE-04 persistence, CORE-05 identity, CORE-06 policy, applicable CORE-07 and TL-owned startup/config/transport changes, plus required synthetic QA proof |
| Immutable release | **Pending TL**: full 40-character SHA, accepted source ref, registered migration order/checksums, required checks and explicit staging release confirmation |
| Provider ownership/access | **Satisfied for dashboard preparation**: Render `hello@imulab.co`, Supabase `IMULABUK` / `hello@imulab.co`, Expo `@imulab`; no duplicate company accounts needed. Checkout/payment readiness is not inferred from sign-in |
| Checkout and cost controls | Verify $7 Starter + $25 Pro including one Micro credit + Free Expo, Supabase spend cap on, Render auto-deploy off, no extras; ask before material base increase |
| Provider verification | After provisioning, test managed Auth/session checks, SQL permissions/transactions, mail-denial hook, private objects and approved synthetic-only API behavior before calling staging accepted |

The release can be locally accepted for provisioning while actual managed-provider checks remain pending. Record that distinction explicitly; a reachable API is not security acceptance. Never mark managed checks passed in order to obtain the infrastructure needed to run them. A failed deployment remains failed/held, with no fallback to demo mode, different SHA, larger instance or add-on without the applicable review.

## Exact creation sequence — approved scope, not executed actions

### 1. Identify company account ownership

Locate company-owned Render, Supabase and Expo accounts. Record the owner and nonsecret account/organization IDs; use MFA. If absent, the company owner creates the named accounts. Do not connect broad GitHub access, change the existing mobile identifier, enroll in paid plans or create production projects at this step. No credentials are requested in chat. Provider account verification/security messages are separate from application email testing; this task has sent neither.

### 2. Verify the existing approval against the release and checkout

The user's latest explicit approval covers the one-project/one-service $32 baseline and initial staging deployment. Do not request that approval again. Compare the actual console quote/resource count to the approved baseline; halt for a new decision before material recurring-base increases or any excluded resource. Preserve the existing $0 Render build spend limit. No checkout has been performed.

Account discovery and offline engineering can proceed now. Creation/deployment waits for accepted identity/store/policy/startup implementation and an immutable TL-selected commit. Never deploy the current demo/prototype or disable its production startup guard to make a health check pass. Do not create a Render service just to reserve a name: **Create Web Service starts an initial build/deployment**, even if later auto-deploys are disabled. Configure auto-deploy **Off before initial creation**, and ensure the initial source resolves to the TL-approved SHA. If the console cannot guarantee this, do not create the service until an exact-commit creation path is verified. [Render creation behavior](https://render.com/docs/web-services).

### 3. Create only the Supabase staging project after the TL release gate

In the company dashboard, create/use the `IMULAB Staging` organization on the approved plan, then create **one** project named `imulab-staging`, Micro compute, specific `eu-central-1` region. Confirm the quoted compute size and enable the spend cap. Use generated staging-only database credentials stored directly in the approved password/secret store; do not create production credentials.

Record only project ref, exact project URL, region and owner in the environment register. The issuer is derived from that actual project and must be verified by CORE; do not guess it from the display name. Use the reviewed managed Auth configuration and disable public signup. No SMS/social/phone service, custom SMTP, real invitation, real mailbox, payment or wearable integration is needed initially.

Create staging-only synthetic identities with a protected administrative fixture process, auto-confirmed for tests, using non-deliverable addresses under `example.invalid` and locally stored test passwords. Do not use signup/invite/recovery calls that send email. Supabase's default email service can send mail even without custom SMTP: the selected configuration must deny delivery through a tested PostgreSQL Send Email Hook (safe refusal, no network provider/fallback) and disable public signup before any externally accessible auth flow. The hook's failure behavior must be tested; a UI-hidden button is not an email boundary. Actual recovery/verification delivery tests remain unpassed until separately authorized. [Admin user creation](https://supabase.com/docs/reference/javascript/auth-admin-createuser), [Send Email Hook](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook), [Postgres hook support](https://supabase.com/docs/guides/auth/auth-hooks).

Apply only registered, reviewed staging migrations with a dedicated migration identity. Create least-privilege runtime roles and private bucket `imulab-staging-private` (no public policy). Separate domain schemas from exposed provider APIs. Configure the reviewed current-session and authorization lookup, and verify wrong-environment credentials fail. Store only synthetic files. Database restore and object recovery have separate evidence; daily database backups do not restore object contents. [Supabase backups](https://supabase.com/docs/guides/platform/backups).

### 4. Create the Render API from the exact accepted implementation

Reuse the confirmed company account and existing Hobby workspace `IMULAB Staging` (`tea-daojcejbc2fs73e8le7g`); its name is already prepared. After the TL release gate, create project `IMULAB App`, environment `staging`, service `imulab-api-staging`. Select Frankfurt and the approved single small paid instance. Connect only `IMULABUK/IMULAB-performance-app`. TL supplies a release ref pinned to the accepted commit; do not invent a branch or use a moving main/integration head as release evidence. Verify the provider build/deploy commit equals that full SHA before releasing access, and record the build/deployment ID.

Use the existing backend root `imulab-backend`, its reviewed lockfile install and `npm start` entry point after implementation acceptance. Pin the same Node/npm versions as accepted CI. Configure the API to listen on `0.0.0.0` and the Render-provided `PORT` through TL-owned configuration. Supply accepted staging-mode/identity/store values directly from the secret store; this document introduces no new application environment variable names. Do not set demo flags as a hosting workaround.

Set automatic deployments **Off** and keep subsequent releases manual by exact commit. Confirm the initial creation/deployment in the approved window. Record the actual provider-generated HTTPS origin and service ID; use that origin initially instead of creating DNS/custom-domain resources. Configure only staging callback/origin allowlists. No Render database, persistent disk, Redis, worker, cron job or AI/vendor credentials are needed for the first scope. [Render manual deployments](https://render.com/docs/deploys), [port binding](https://render.com/docs/web-services).

Supabase and Render do not share a private network merely by being in Frankfurt. Use certificate-verified TLS for PostgreSQL, a reviewed connection pool, least-privilege identities and validated network restrictions. Use the supported shared session pooler when IPv4 connectivity requires it; do not purchase a dedicated IPv4 add-on by default. Record the actual endpoint from the project dashboard. [Supabase connection choices](https://supabase.com/docs/guides/database/connecting-to-postgres).

### 5. Link a separate Expo staging project after TL configuration acceptance

Create/link `imulab-client-staging` under the company Expo owner, Free plan. TL registers a distinct staging bundle/package and deep-link scheme before builds, preserving `co.imulab.client` for later production ownership verification. Record the actual EAS project ID. Use accepted staging API/Auth public configuration only; no database connection strings, migration keys or Supabase privileged keys go in `EXPO_PUBLIC_*`.

First preview: Android APK/emulator and iOS Simulator with synthetic users. Do not submit to app stores, publish to production update channels or enroll in a paid build plan. Free plan build quotas stop further builds without overage billing; the current allowance is 15 Android and 15 iOS builds per month. [Expo pricing](https://expo.dev/pricing), [billing behavior](https://docs.expo.dev/billing/faq/).

### 6. Verify staging, then stop at the release boundary

QA records actual account/resource IDs, immutable commit, synthetic dataset version and observed checks: auth signature/issuer/audience/expiry/revoke, role/grant isolation, transaction races/restart, file privacy, audit, recovery, email denial and no vendor/commercial egress. Explicitly distinguish unimplemented tests from failures. A provisioned project or reachable health endpoint is not acceptance.

Do not create `imulab-production`, production API/worker services, production mobile channels or secrets; do not move real athlete data; do not configure live payments/Garmin or send real emails. Further production/resource decisions follow separate approval after evidence.

## Symphony remains separate

The staging budget excludes a paid Symphony runner and any additional Codex usage purchase. No such purchase is authorized. The existing normal ChatGPT access remains the model path; special access programmes are prohibited. The control plane stays `enabled:false`, with no released tickets or dispatch grants. Runner isolation, scoped GitHub credentials and the real tracker canary can be prepared independently of these application resources. A foundation design acceptance does not satisfy those gates or authorize automatic merges/deployments.
