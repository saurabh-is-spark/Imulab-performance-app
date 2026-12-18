# Proposed IMULAB staging architecture

Current execution record (24 September): the $32 expected monthly staging baseline
was already approved on 21 September. See [STAGING_APPROVAL.md](../technical-lead/sprint/STAGING_APPROVAL.md)
and [STAGING_RESOURCE_PLAN.md](../technical-lead/sprint/STAGING_RESOURCE_PLAN.md),
reconciled from Symphony commit `2a529677b14cfcbfb33763b5ae7e1692b285eff8`.
No provisioned service/project or immutable deployable release is recorded.
Historical architecture-only restrictions below do not revoke that later budget
approval. Specific privilege, implementation, secret and release gates remain.

21 September 2026. **PROPOSED — NOT PROVISIONED, NOT DEPLOYMENT-READY.** Based on the user's no-verified-estate instruction and `INFRASTRUCTURE_REVIEW.md`. Technical Lead retains provider/contract/migration approval and integration authority. No account, paid resource, deployment, DNS change or application change is authorized by this document.

## Recommendation

Keep the existing Expo client and Node HTTP API. Use **Render for the Node service**, and **Supabase for managed Auth, PostgreSQL and private object storage**. Start with one synthetic staging environment and build production separately after staging acceptance. This keeps the current API/ownership seams and avoids adding a custom password system or moving every handler to Lambda.

Render supports Node web services; Supabase supports server-side PostgreSQL connections alongside Auth. These are platform capabilities, not claims that the IMULAB adapters are implemented. [Render web services](https://render.com/docs/web-services), [Supabase database access](https://supabase.com/docs/guides/database/secure-data).

```mermaid
flowchart LR
  Client[Expo staging build] -->|Login and refresh| Auth[Supabase staging Auth]
  Client -->|Bearer session over HTTPS| API[Render staging Node API]
  API -->|Verified identity and current session| Auth
  API -->|Scoped transactions over TLS| DB[(Supabase staging PostgreSQL)]
  API -->|Authorized private documents| Files[Supabase private Storage]
  Worker[Separate ingestion worker when required] -->|Claim durable jobs| DB
  Worker -->|Synthetic adapters initially| Fixtures[Synthetic lab and wearable events]
```

Use **specific Frankfurt regions** for the initial synthetic proposal: Render Frankfurt and Supabase `eu-central-1`. This keeps application and primary database in the same geography but does **not** create a private network between vendors; connections still require TLS, least-privilege database accounts, connection limits and verified network restrictions. Render does not currently list a UK region. If UK-only hosting is required, revisit the API host before provisioning; Supabase lists London `eu-west-2`. Region selection is not a compliance approval. [Render regions](https://render.com/docs/regions), [Supabase regions](https://supabase.com/docs/guides/platform/regions).

## Identity, roles and consent

Use managed Supabase Auth login/recovery and rotating refresh sessions with PKCE where applicable. Keep tokens in native secure storage; use a separately reviewed web session boundary for web clients. Require MFA for privileged reviewers/admins, invitation-controlled privileged access and rate limits. CORE must select exact token lifetime, session lifetime/inactivity rules, allowed redirects and MFA policy in D-02. Some session controls require a paid plan. [Supabase sessions](https://supabase.com/docs/guides/auth/sessions).

The API must verify signature against the configured project's keys, exact issuer/environment, audience, expiry and current session validity. JWT signature/expiry alone is insufficient for IMULAB's immediate revocation requirement. Maintain/check authoritative revocation and privilege state on every protected request; fail closed if that state cannot be verified. Account/session shutdown and role/grant removal take effect on the next request, including replay/export/background effects. Do not assume provider logout instantly invalidates an already-issued JWT. CORE/TL must approve and test the selected current-session check and its least-privilege implementation.

Map `(environment, issuer, external subject)` uniquely to an immutable internal principal; keep existing `clientId`/`partnerId` mappings. Never match users by email alone or import seeded plaintext passwords/prototype sessions. Any real user migration is a separate verified, approved process; staging uses synthetic accounts only.

Preserve TL's existing navigation roles `client | partner | admin`. Reviewer/expert authority is a server-assigned capability plus an explicit resource assignment, not a client-editable role string.

| Person | Required application authority |
|---|---|
| Athlete (`client`) | Own profile and permitted published results; manages sharing grants; no private review drafts or vendor secrets |
| Coach (`partner` + capability) | Active athlete-approved relationship and independent blood/wearable/plan/mental grants; resource/field selectors, expiry and revocation enforced on each request |
| Reviewer | Verified reviewer capability and case assignment; separate publish authority; authored, versioned review history; no blanket coach access |
| Expert | Verified expert capability, assigned programme/session and explicit athlete grant; no default blood or cycle access |
| Admin | Narrow operational capabilities, MFA, reason/evidence and audit for privileged action; admin status alone does not grant unrestricted athlete-record access |

CORE owns central authorization; COACH owns resource-grant workflow; LAB owns reviews; TL approves capability changes. Permissions, entitlements, consent and authentication are separate checks. A subscription never grants access to another athlete.

## Data and asynchronous work

Use PostgreSQL transactions, foreign keys, uniqueness constraints and expected revisions through CORE-owned repositories. Proposed logical areas (TL registers exact migrations): principals/subject mappings/sessions; athlete profiles; relationships/grants; lab orders/accessions/samples/observations/revisions/reviews; wearable connections/events/observations; plans; subscription events/entitlements/reservations; audit; idempotency/inbox/outbox. Preserve TL-02 identifiers, source units/methods, revisions and canonical accession rules.

Keep health/domain tables in an unexposed application schema. Access them through the existing API using non-owner, non-superuser, non-BYPASSRLS database roles; migration credentials are separate. Disable the Data API if unused, or exclude all domain schemas and revoke public/anon/authenticated grants. Apply deny-by-default RLS with explicit per-transaction actor context where used, and reset that context safely under pooling. RLS does not replace API field projection or immediate grant checks. Never send a service-role key or database connection string to Expo. [Supabase data security](https://supabase.com/docs/guides/database/secure-data), [connection methods](https://supabase.com/docs/guides/database/connecting-to-postgres).

Blood results retain raw/source interpretation, correction history and approved publication state; mismatched accession identity goes to quarantine. Wearable events retain consent, provenance, metric/method/units and replay keys; provider tokens stay server-only with encryption keys outside the database. Subscriptions use an auditable entitlement ledger driven by verified provider events, with transactional reservation/consume/release and reconciliation. No processor or Garmin account is assumed selected or approved.

Store file payloads/PDFs in **private** buckets; use opaque object names and authorized API streaming for sensitive downloads so every request can recheck access. Avoid long-lived signed links that outlive revocation. File-type/size limits and quarantine/scanning belong in the upload acceptance criteria. [Private buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals).

Implement inbox/outbox and a PostgreSQL-backed job queue before relying on ingestion/retries. A separate Render background worker can claim jobs with leases/locking, retry limits, deduplication and dead-letter/reconciliation states; it is not the current in-memory Garmin queue. This avoids Redis for the first staging scope. Add that service only when the worker implementation is accepted; initial identity/store testing needs just the API and database. No network call occurs inside a database transaction and ambiguous external effects never trigger blind retries. [Render workers](https://render.com/docs/background-workers).

Garmin, SiS, payments, lab orders and Maya/content remain independently disabled until their real approvals/contracts and ticket acceptance exist. Synthetic events test internal data behavior without performing external actions.

## Audit, recovery and environment separation

Write append-only audit events for sensitive reads/exports, grant changes, review publication, privilege changes, entitlement transitions and operational actions: actor, action, resource reference, timestamp, request/correlation ID, outcome and reason. Runtime roles cannot update/delete audit rows. Keep logs free of tokens, raw health payloads and unnecessary personal details. Before real data, add protected export/retention and restoration evidence; a table named audit is not immutable storage by itself.

Staging and production must have separate Supabase projects (Auth users/keys, PostgreSQL and buckets), API/worker services, environment-specific secrets, callback allowlists, build configurations and migration histories. No production data copy to staging and no cross-environment auth acceptance. Runtime credentials cannot migrate schema; TL-approved migrations use a separate controlled job. Never put secrets into Expo public environment variables.

Use paid uptime/backup/session features where required for a stable staging rehearsal, after a current cost quote and user approval. Free disposable experiments are not the recovery baseline. Test database restore and object recovery independently: **Supabase database backups do not include Storage object contents**. Define backup retention and recovery objectives with the operational owner before real-data release. [Supabase backups](https://supabase.com/docs/guides/platform/backups).

Disable automatic deploys from code pushes. TL selects an accepted commit; user approval is required before this task provisions resources or deploys. Keep existing production startup guards until CORE-04/05/06 and TL transport/config changes are accepted. Neither setting `NODE_ENV=production` nor creating Supabase makes the current application safe to host publicly.

## Exact accounts and proposed resource names

Names below are desired display names, **not claims of existing projects or reserved URLs**. Generated project refs/URLs must be copied from each provider's console after authorized creation. Locate existing company-owned accounts first; do not create duplicates. No resource creation is required to continue offline preparation.

| Account to locate/create | Proposed names | When / safe information to record |
|---|---|---|
| Supabase company organization | Organization `IMULAB`; staging project `imulab-staging`; later separate project `imulab-production` | Create projects only after architecture/cost approval. Record org/project display name, generated project ref, region and project URL. Managed Auth and Postgres come from the same project; no separate Auth0/Cognito account is needed for this proposal. |
| Render company workspace | Workspace `IMULAB`; project `IMULAB App`; environments `staging` and later `production`; API `imulab-api-staging`; later worker `imulab-worker-staging`; production counterparts `imulab-api-production` / `imulab-worker-production` | Connect only the IMULAB repo with required deploy access after approval; automatic deployments off. Record workspace/service IDs, region and generated API origin. Do not deploy the current prototype merely to reserve a name. |
| Expo organization/account | Locate ownership of `co.imulab.client`; organization `IMULAB` (slug availability to confirm); staging project `imulab-client-staging`; later production project `imulab-client` | QA/TL must approve a distinct staging bundle/package and deep-link scheme before any build. Existing production-looking identifier is not proof of store ownership. No signing secrets in chat. |
| Domain/DNS administrator and transactional email provider | Locate company ownership of `imulab.co`; proposed API names `api-staging.imulab.co` and later `api.imulab.co`; email project/stream `imulab-auth-staging` | Do not create DNS records now. Use a provider-generated HTTPS origin initially. Before real invite/recovery email testing, select an approved sender/provider and controlled test mailbox. Supabase's default SMTP is restricted; custom SMTP is required for general delivery. [SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp). |
| GitHub organization admin — independently needed for Symphony | Existing `IMULABUK/IMULAB-performance-app`; proposed Apps `imulab-symphony-reader` and `imulab-symphony-controller` (use a suffix if unavailable) | Repository-only installations: Metadata/Issues read for reader; Issues read/write for controller; no Contents/Actions/Deployments write. Installation token issuance runs in the protected supervisor; private keys/tokens go to its secret store. |
| Isolated Symphony runner — independent of application hosting | Logical runner `imulab-symphony-staging` | Dedicated local VM/machine first if suitable capacity is available; no personal-home mounts, production data or deployment/vendor credentials. Platform owner must implement/verify the OS policy described in `ACTIVATION_PREPARATION.md`. No cloud runner has been created. |

A real recovery/invitation flow needs an approved transactional email service; use a dedicated staging stream and explicit test recipients. No messages are sent by this proposal. Production email, payment, Garmin, supplier and content arrangements can remain deferred while synthetic staging is built. Monitoring/account selection is part of QA-04/V-09 before real-data operation, not proof supplied by existing Sentry placeholder docs.

Secrets must be entered directly into the approved provider/runner secret store or a local secure login flow. Chat and tracker records should contain only names, public origins, IDs, regions, owners and secret **reference names**.

## Implementation and approval sequence

1. TL records the user's new planning basis and reviews D-01 Render, D-02 Supabase Auth adapter, D-03 PostgreSQL/private-storage proposal. CORE supplies exact current-session, privilege-change, migration, transaction and restore designs. TL then records the actual freeze; this document grants no dispatch.
2. Before provisioning, present the user with the exact provider plans, regions, resource count, recurring cost estimate and any budget cap. Obtain explicit paid-resource and deployment approval. No infrastructure has been created in this task.
3. Domain owners implement only assigned tickets against the frozen contract. TL owns shared configuration, transport, router and migration registration. No runtime implementation is part of the Symphony setup task.
4. QA verifies with synthetic data: forged/expired/revoked sessions and wrong-environment tokens; athlete A/B isolation; coach consent/revoke/expiry; reviewer/expert/admin capabilities; transaction races; restart/idempotency/replay/correction; entitlement accounting; database **and** object recovery; log redaction; manual release/rollback. Preserve exact commit/environment evidence.
5. Production is a separate explicit decision with separate resources and operational ownership. Do not import real athlete data or enable vendors/commercial actions as a staging shortcut.

The main tradeoff is two managed providers and a secured cross-provider database connection. This is simpler for this repository than introducing an AWS multi-service estate with no verified account or deployment source. If a verified existing platform is later discovered, evaluate reuse before paying for a second platform.
