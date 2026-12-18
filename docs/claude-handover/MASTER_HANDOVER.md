# IMULAB build handover

30 October 2026. Prepared by Technical Lead for Christy Marshall and the developer working in the separate Claude repository.

## Starting position

Continue the agreed IMULAB build from integration commit `660278a99d0515951fa9d03fa0fa1422e9299753`. Supabase is selected. The next product checkpoint is an invited synthetic athlete signing in on a phone, saving a profile to the server, reopening the app to see that profile, logging out and proving account isolation. That complete journey is not yet accepted.

The separate repository preserves the integration branch and its reachable Git history. It adds this handover and selected design references. It is a one-time independent copy, with no automatic synchronisation or upstream write access. Existing runtime source and frozen contracts remain unchanged. Other specialist branches, local credentials, installed dependencies, databases, VM disks and unrelated temporary files are not copied. Historical evidence commits are preserved where they are ancestors of integration.

The current implementation and review records take precedence over old chat summaries. `docs/technical-lead/sprint/STATUS.md` is chronological with newest entries first. Read its opening, not every historical update. Some owner handoffs have not received the latest central acceptance notices; the reconciliation notes in the specialist pack resolve those differences.

## Authority and boundaries

Read these repository-relative files first:

- `docs/technical-lead/SPRINT_PLAN.md`
- `docs/technical-lead/BACKLOG.md`
- `docs/technical-lead/OWNERSHIP.md`
- `docs/technical-lead/sprint/STATUS.md`
- `docs/technical-lead/sprint/TL-02_FREEZE_NOTICE.md`
- `docs/technical-lead/sprint/contract-freeze.json`
- `docs/technical-lead/sprint/ATHLETE_JOURNEY_MILESTONE.md`
- `docs/technical-lead/sprint/ENGINEERING_HANDOVER_QUEUE.md`

TL-02 version 1.0.0 is frozen at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. Preserve identity, authorization, transaction, result, wearable, plan-evidence, entitlement, expert/content and API-error/config semantics. Shared files remain TL-owned. CORE implements its released scope; QA independently reviews changed behaviour; TL alone integrates and marks work accepted.

Do not merge into the original repository, main or production. Do not create paid resources, purchase services, contact vendors, send messages, handle real athlete data or enable payments. Managed credentials, security settings and one-use test approvals do not transfer with this repository. Historical approval records are evidence, not permission to execute them. Do not activate Symphony or bypass security failures. FE-02 remains explicitly held until CORE-07 is accepted.

The user wants productive work without repeated investigations or requests for already-granted routine permission. Reuse accepted evidence. Request a specific decision only when the next action exceeds the existing scope. Cost and timing questions do not pause authorised work, but no exact coding bill or enforceable monetary cap is available in the recorded evidence.

## Architecture and current capability

The live direction remains Expo and React Native, an authoritative Node API, Supabase Auth, PostgreSQL and primary object storage. Authorization and domain rules belong in the API. Database transactions, durable application sessions and resource/grant checks remain necessary even when provider identity succeeds. Mobile clients must not carry provider administration, database or laboratory credentials.

The repository contains working local components, fixtures and prototypes at different maturity levels:

- CORE-01/02 safeguards and CORE-04 transactional persistence are accepted. CORE-03 transport, origin/admission, safe-error and request-validation slices are accepted. The new validator is not adopted by routes; CORE-03 as a whole remains open.
- Managed Supabase provider login, current-user/session-related checks, refresh and logout have earlier bounded accepted evidence. The 12 October direct database/bootstrap check is accepted. These are separate proofs from the application journey.
- The real local HTTP application-session composition is accepted with synthetic provider transport and durable session authority. It identifies a prebound athlete, reconstructs state and exercises logout, expiry, revocation and A/B isolation locally.
- Managed application-session composition is not accepted. Server-saved profile, integrated phone transport, reopening and physical-phone account-isolation evidence remain open.
- FE-01 fixes conditional hooks; FE-T01 removes misleading Garmin onboarding. LAB source-fidelity and truthfulness corrections are accepted within their scopes. COACH removes fabricated live clients/tasks. WEAR keeps Garmin unavailable. COMMERCE suppresses unapproved automatic product recommendations.
- Coach, wearable, commerce and expert specifications have accepted fixtures. That does not establish persistence, permissions, vendor integration or runtime acceptance.

Detailed owner handoffs, exact commits and previously used focused commands are in `docs/claude-handover/agents/`. Do not rerun all those commands simply to begin work.

## Immediate blocker and shortest sound route

The 28 October staging application-session run `fe2b156e-4ce0-4d75-bf5b-401107739016` failed with `ENOTFOUND` during owner connection acquisition. There was one connection attempt, zero SQL and no athlete login or runtime provisioning. This was not a demonstrated password rejection. Its permission was consumed, its launcher retired and cleanup independently reconciled. The token hook was disabled and scoped sessions, connections and locks were absent.

The separate pre-input launcher environment defect was fixed and accepted. On 29 October, credential-free DNS and exact CA/hostname TLS observations passed in the recorded Codex execution context. They do not identify the earlier root cause or prove the user's Terminal will behave identically. QA `603901a`, integrated `8f20b09`, accepted those saved observations and the unchanged proposal only.

The next managed operation is fully described in `docs/technical-lead/sprint/CORE05_APPLICATION_PROPOSAL_20261029.md`, with independent review in `docs/release/CORE05_NETWORK_READINESS_REVIEW_20261029.md`. It remains HELD for specific human permission and readiness. No password window is active. Do not reuse previous approval IDs or start another managed attempt from this handover. The reviewed execution source is the reserved CORE commit `310f6ad03a93a7db2f419edb17220591d7d546dd`, not simply whichever checkout is newest. The operator file records exact source, dependency, Node, configuration and cleanup pins.

After that proof and independent acceptance, advance the recorded prerequisites:

1. CORE-05 managed application proof and QA/TL disposition, including containment and cleanup evidence.
2. CORE-06 resource policy and immediate revocation enforcement. CORE-07 authenticated client/API transport follows its recorded CORE-05/02 prerequisites; protected integration also needs accepted policy.
3. CORE-08 server-saved profile and FE-02/03 client work under their recorded releases. FE-02 cannot start before accepted CORE-07.
4. Demonstrate synthetic athlete A sign-in, save, close/reopen, logout and athlete B denial on a physical phone against the actual staging services. Record build, environment, actors, results and cleanup.

The larger athlete journey then needs accepted lab ingestion/history, authored versioned reviewer publication, persisted plan/response, consent-limited coach access, revocation on an already-open screen and correction/history effects. `ATHLETE_JOURNEY_MILESTONE.md` maps those dependencies. Synthetic delivery must never be described as a live laboratory integration.

## Laboratory integration handover

Alderley is the primary new-app laboratory. Inuvi is a possible later connector and a source of existing historical results. Acculabs is not a new-app live integration target. Preserve separate provider adapters and a common results model; reuse portal code only where it meets the new architecture and quality requirements.

The existing portal repositories are `imulabAdminSupport/imulab-admin`, `imulabAdminSupport/imulab-backend` and `imulabAdminSupport/im_admin`. They are separate from this app and are not mirrored here. Their assessment and any customer-history migration remain read-only until separately scoped. No patient export is included.

Verified documentation and supplied connection facts:

- Alderley order address: `https://hppcb8osge.execute-api.eu-west-2.amazonaws.com/dev/orders/imulab`
- Vendor-supplied response source IP: `62.64.230.90`. This is a possible network allowlist input, not authentication.
- Vendor documents: IT-INT-001 Systems Integration Master v1.0, dated 16 June 2026, and IT-INT-002 Imulab intake v1.1, dated 9 June 2026. Source hashes and reconciliation are retained in the integration-pack evidence.
- The source documents describe JSON orders, status and results. Orders require `sampleID`, `testPanel`, `firstName`, `lastName`, `Gender`, `DOB` and `sampleTaken`. `sampleID` must be unique; HTTP 201 is documented success. Panel mnemonics or analytes may be joined with `+`.
- Exact wire casing varies: orders/results use `sampleID`; status/GET use `sampleid`. Keep the original payload and context. Preserve source value strings, units, ranges, flags, collection times and demographic context.

The API key was supplied privately in the original conversation for the Alderley test connection only. It is intentionally absent from this repository and these documents. No value, credential file or reusable authentication payload has been transferred. Supply it later only through the approved server-side secret mechanism for a specifically authorised lab operation. Never place it in an Expo bundle, Git commit, document, log or Claude chat.

The actual API header and value format remain unconfirmed. The prototype's Bearer header is an assumption; an AWS URL does not prove `x-api-key`. Do not try several headers or undocumented GET requests. The `/dev/` path does not prove sandbox isolation or non-chargeable processing.

Unresolved vendor questions already prepared by LAB:

1. Exact API-key header/value format, with a redacted example.
2. Permitted synthetic sample namespace, unique-ID rules, approved dummy panels and isolation.
3. Whether dummy orders cause chargeable laboratory work.
4. Supported status/results callback authentication and verification.
5. Order success/duplicate/error bodies, ambiguous-timeout reconciliation, callback acknowledgement/retry limits and recovery.
6. Stable event/report/revision/observation identity, partial/final/corrected/withdrawn states and ordering.

Also unresolved are timestamp/time-zone authority, source flag/error dictionaries, analyte/method/unit catalogue, reference context, physical-arrival versus electronic-receipt status meaning and the actual full-results recovery route. Do not manufacture correction order from timestamps, payload hashes or the status tracker ID.

Use the existing pack rather than inventing another protocol:

- `docs/technical-lead/lab-integration/alderley/IMULAB_Alderley_Integration_Pack.docx`
- `docs/technical-lead/lab-integration/alderley/examples/01-order.json`
- `docs/technical-lead/lab-integration/alderley/examples/02-status.json`
- `docs/technical-lead/lab-integration/alderley/examples/03-results.json`
- `imulab-backend/test/lab/alderley-vendor-questions.md`
- `docs/technical-lead/sprint/ALDERLEY_TEST_HANDOFF_2026-10-09.md`
- `docs/technical-lead/sprint/ALDERLEY_INTEGRATION_REVIEW.md`

The example ID `IMU000000001` and panel `BIC+CL` are illustrative, not reserved vendor fixtures. No callback base URL is released. The prototype route shapes `/integrations/alderley/webhooks/results` and `/status` are planning information only. Supabase is not the lab callback receiver. Missing-secret acceptance, permissive identity association and unresolved correction rules must not become operational behaviour. LAB-04/05/06 retain their security, persistence and vendor gates.

## Product and visual direction

The latest DESIGN handoff supersedes the earlier stone-only summary: the user selected fine performance knit with fuller pebble-shaped layers, retaining an editorial art-gallery character. Layers lift and separate like an accordion, settle together, brighten on interaction and lead into readable content. Biology uses red. Preserve the human, photographic quality and restrained copy. Avoid blurred overlapping rings, crowded explanations and em dashes.

The latest 41-screen search/app PDFs, assets and authoring sources are supplied as design references under `output/` in the copy. The earlier interactive prototype is under `sites/imulab-performance-demo`. These are not accepted runtime features. Search screens, genetic examples, performance intervals, booking prices and Maya-related offers are concepts or draft examples. Content rights, clinical validation, commercial terms and final acceptance remain separate. See the DESIGN handoff for exact qualifications.

## Release and external gates

The security gate has not passed. The recorded frozen baseline of 13 pass, 45 fail and 300 blocked is historical, not a new measurement. No waiver is permitted. Native rendering, recovery, account isolation, consent revocation, operational readiness and real staging verification remain release conditions.

Garmin partner approval/protocol, SiS catalogue and clinical mappings, Nike rights, payment contract, expert/content rights, availability/cancellation terms and operational ownership remain external dependencies. Approved-live fixture collections stay empty where those inputs are absent.

The S3 independent archive has design, tickets and recovery acceptance documents. It is not an AWS platform migration or an accepted implementation. Resource/account, region, volume/cost, IAM owner and recovery operator gates still apply. Do not enable retention locks or create resources from this handover.

Symphony setup and local runner evidence are separate from delivered app functionality. General live dispatch is disabled and optional for this milestone. The CORE-03 helper was delivered manually and is no longer an unused Symphony canary. A future canary needs a fresh bounded scope. TL remains sole integration and Done authority.

## Working in parallel without losing progress

Use only the private Claude repository for Claude changes. Start a task branch from `codex/claude-baseline`. Give each tool the same bounded task, acceptance criteria and baseline; compare reviewed changes, demonstrated behaviour and actual usage rather than prose or line counts. Keep evidence and candidate commits distinct until TL reviews them. Do not let two agents mutate the same staging environment concurrently.

The copy carries source and historical evidence, not installed services. Follow existing package locks and recorded tool versions. Do not run migration/install/operator scripts as a generic setup step. Node 24.13.0 is the existing reviewed baseline for the relevant backend evidence; dependency-specific hashes and host safeguards remain in each operator package. Historical absolute Mac paths must be mapped carefully in a new environment, not silently edited in pinned packages.

This handover used existing evidence and one documentation response per specialist. No application tests, lab calls, managed authentication attempts or runtime changes were needed. Exact coding-credit charges are unavailable; no new infrastructure or support contract was purchased.
