# Infrastructure evidence and user decision input

Observed 21 September 2026. Repository: `IMULABUK/IMULAB-performance-app`. Read-only inspection of the active integration checkout at `c7c4b50`; concurrent TL documentation edits were left untouched. This report is a proposal on `codex/symphony-setup`, not a change to TL-owned sprint decisions or a deployment authorization.

## Planning basis supplied by the user

There is currently **no verified** staging API, production API, identity/auth provider or project, durable production database/project, or staging database/project. Prior AWS/Lambda work may exist but must not be treated as current or production-ready without verification. This is sufficient to propose a new staging design. It does not prove that historical accounts/resources do not exist, approve expenditure, or close TL-02.

## Evidence register

Every possible external service below is **UNVERIFIED** as an IMULAB staging/production resource. Verified local source observations are not verification of a cloud account, endpoint, deployment, or data owner.

| Area | Repository/local evidence | Disposition |
|---|---|---|
| Staging and production API | `imulab-client/.env:5-6` and `imulab-backend/.env:3` use localhost port 4000. `imulab-client/.env.save:7` contains an old private LAN address on port 4000. `imulab-client/.env.example` uses localhost; client README/build docs use `your-api.example.com` placeholders. | **UNVERIFIED / no identified deployed IMULAB API.** A local/LAN development URL is not staging. No endpoint was probed. |
| Hosting / AWS / Lambda | No tracked Terraform, CloudFormation/SAM, CDK, Serverless, Lambda deployment definition, Amplify project, container deployment, Render/Fly/Vercel/Netlify manifest was found. Relevant source/config text and local commit-message searches supplied no AWS deployment identifier. | **UNVERIFIED.** No account ID, region/resource ARN, API Gateway endpoint, stack or deployment source identified. Local history searches do not exhaust remote branches or other repositories. |
| AWS access | No AWS CLI on PATH; no `~/.aws/config`, `~/.aws/credentials` or SSO cache directory at inspection. | No authenticated inventory route available. Do not create an AWS account merely to continue this task. |
| Identity | `imulab-backend/src/handlers/authHandlers.mjs:21-29` checks a prototype stored password and returns a generated IMULAB token. No Cognito pool, Auth0 tenant, Supabase project, Firebase project or other trusted issuer configured in inspected files. | **UNVERIFIED / prototype only.** Existing token or seeded credential behavior cannot become production authentication. |
| Relational database | `imulab-backend/src/lab/db.mjs:10,37,48` reads/writes `data/lab-store.json`. `src/store.mjs:21-25` uses process-memory Maps. No PostgreSQL/RDS/DynamoDB/Supabase database project or connection configuration identified. | **UNVERIFIED / no durable production or staging database identified.** JSON persistence is not proof of transactional consistency, backup or restore. |
| Lab vendor | `.env.example` and local backend config name `api.alderleylighthouselabs.net`; order and GET URL values are blank; API key and webhook secret are placeholders. | **UNVERIFIED vendor reference**, not IMULAB hosting or approved live ingress/order access. |
| Garmin | `connect.garmin.com` and documentation references to `apis.garmin.com`; local client credentials are placeholders; readiness/callback flags false. | **UNVERIFIED integration.** Credentials, partner access and protocol acceptance remain independent gates. |
| Other URLs | Shopify/Webflow/image CDN, ESN, Oura mock references, IMULAB public website/support links, maps/social/app-store links; Sentry docs contain example DSNs. | **UNVERIFIED as backend infrastructure.** Media, commerce, documentation and public websites do not establish API hosting, identity or a database. |
| Expo/mobile | `app.json`: slug `imulab-client`, scheme `imulabclient`; bundle/package `co.imulab.client`. No configured Expo owner or EAS project ID. `eas.json` has development/preview/production build profiles. | **UNVERIFIED account/signing/distribution.** Profiles and identifiers alone are not deployment evidence. |
| CI | `.github/workflows/qa-baseline.yml` runs read-only source checks and uploads test artifacts. No application deployment job found. | Local CI definition verified; remote runs/settings and deployments **UNVERIFIED**. |
| Runtime launch gate | `imulab-backend/src/env.mjs:63` rejects production until trusted identity, authorization and durable storage are implemented. | Preserve this guard. A new hosting account must not bypass CORE/TL implementation acceptance. |

Inspection included tracked source/configuration, selected docs, `.env` key names and sanitized nonsecret origins, cloud CLI/config-file presence, and local Git history metadata. Credential values were not exported. No ignored lab store, athlete records, vendor payloads, remote database, Keychain, browser session or cloud console was opened. No cloud/API/vendor request, resource creation or runtime process launch was performed for this inventory.

Existing corroborating documents: `docs/technical-lead/sprint/TL-01_INVENTORY.md`, `TL-03_VENDOR_REGISTER.md`, `imulab-backend/test/core/TL-02-REVIEW.md`. Their older request for estate details is now answered by the user's **no verified estate** planning instruction; only TL may update their formal decisions.

## If historical AWS work is located later

Record only nonsensitive account alias/ID, region, repository, stack/function/API names, public endpoint origin, environment classification and named owner. An authorized account owner can then perform read-only resource/deployment inventory. Verification must link the resource to the account and environment, exact deployed source, identity authority, data classification, backup/restore arrangements and operational owner. DNS resolution, an HTTP 200, an old `.env` or an AWS bill does not establish production readiness. Do not fetch athlete data to prove existence.

Do not remove, reuse or migrate historical resources until the owner and data boundary are known. No AWS secrets or passwords are requested in chat.

## Proposed disposition for TL

1. D-01: record user-confirmed absence of **verified** estate and permit a new staging design; retain historical AWS as unverified, with no assumed reuse.
2. D-02/D-03: review the concrete managed-auth/PostgreSQL adapter proposal in `STAGING_PROPOSAL.md`. CORE/TL can decide its design now; no fabricated issuer, account or database endpoint is needed.
3. Record the chosen provider/session/mapping/transaction design and immutable contract freeze through TL's existing process. This report does not mark TL-01, TL-02, CORE tickets or V-09 Done.
4. Separate architecture approval, paid-resource/deployment approval, implementation acceptance, and staging verification. Provisioning alone satisfies none of the implementation or real-data release gates.
