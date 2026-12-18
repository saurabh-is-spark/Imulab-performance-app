# IMULAB — proposed agent allocation and seven-day sprint

This is an execution proposal following the audit, not authorization to begin feature development. No feature branches/worktrees or live resources were created during the audit. The existing app is the baseline.

## 1. Staffing and boundaries

Use a Technical Lead integrator and eight bounded workstreams. CORE, LAB and QA are critical; ATHLETE and COACH reuse existing screens; WEAR and COMMERCE are gated by external access; EXPERIENCE starts with contracts/content fixtures and proceeds after the core gates. If capacity is limited, run EXPERIENCE after the pilot and allocate its engineer to QA. Splitting missing mental and booking domains into competing agents now would introduce shared expert/entitlement conflicts without shortening the critical path.

`C` means `/Users/christymarshall/Desktop/IMULAB_app/imulab-client`; `B` means `/Users/christymarshall/Desktop/IMULAB_app/imulab-backend`. A trailing `/**` includes descendants except the explicitly centralized files below. `OWNERSHIP.md` resolves every current tracked file to one primary editor. Proposed files are clearly marked and do not exist yet.

| Agent | Branch / proposed sibling worktree | Core responsibility |
|---|---|---|
| TL — Technical Lead / Integration | `codex/sprint-integration` / `../IMULAB-sprint-integration` | Scope, contracts, shared edits, migration/permission review, merge decisions and release gates. |
| CORE — Identity, Data & Access | `codex/sprint-core-access` / `../IMULAB-sprint-core-access` | Trusted sessions, durable repositories, centralized authorization, profile authority and operational foundation. |
| ATHLETE — Athlete Experience | `codex/sprint-athlete` / `../IMULAB-sprint-athlete` | App stability, auth/profile UX, honest live mode, shared visual components. |
| LAB — Bloods, Review & Retesting | `codex/sprint-bloods` / `../IMULAB-sprint-bloods` | Lab integrity, result history, authored reviews, reliable ordering and retesting. |
| WEAR — Wearables | `codex/sprint-wearables` / `../IMULAB-sprint-wearables` | Garmin lifecycle/ingestion/history and native health correctness. |
| COACH — Coach, Consent & Plans | `codex/sprint-coach-plans` / `../IMULAB-sprint-coach-plans` | Relationship/grant workflow, coach screens, persisted performance plans and operational admin surfaces. |
| COMMERCE — Billing & SiS | `codex/sprint-commerce-sis` / `../IMULAB-sprint-commerce-sis` | Catalogue, billing events, entitlements, SiS stack fulfilment and purchase UI modules. |
| EXPERIENCE — Mental & Expert Access | `codex/sprint-mental-experts` / `../IMULAB-sprint-mental-experts` | Generic expert/mental domains, goal/session progress and booking workflow. |
| QA — Security, Integration & Release | `codex/sprint-qa-release` / `../IMULAB-sprint-qa-release` | Independent regression/security evidence, CI, builds, staging and release rehearsal. |

Create each worktree from an agreed integration commit only when implementation is authorized. Each small ticket gets a PR; domain branches regularly consume the accepted integration baseline. Do not let multiple agents edit the same checkout. No force pushes to shared integration branches, no unrelated dependency upgrades, and no PR considered complete on mock-only evidence.

## 2. Detailed agent contracts

### TL — Technical Lead / Integration

- **Own:** `C/lib/types.ts`, `lib/mockDb.ts`, `lib/roleRouting.ts`; `C/services/{api,backend,contracts}.ts`; all three `C/services/providers/*.ts`; all `C/app/**/_layout.tsx`; `B/src/router.mjs`, `B/src/handlers/panelHandlers.mjs`; root `.gitignore` and both packages' manifests, locks, environment examples, app/build/compiler/lint configuration. New shared `contracts/**` and migration index, if agreed.
- **Features:** publish actor/permission, DTO, transaction, event and entitlement interfaces; apply minimal glue changes on behalf of domain agents; preserve existing screen/API compatibility or explicitly version breaking changes.
- **Preserve:** app architecture, canonical lab identity, provider seam, accepted baseline; no sweeping framework migration.
- **Dependencies/APIs:** all domain RFCs; existing cloud/vendor inventory. Resolve conflicting actor, ID, unit, time-zone and version semantics first.
- **Read-only:** all domain implementations; changes outside shared ownership go through that owner.
- **Approval:** final reviewer for shared files, schema migrations, role/capability changes, live/demo flags and external checkout/callback URL policy. This is proposed engineering coordination, not a request for repeated user approval.
- **Acceptance:** every file has one editor, contracts have representative success/error fixtures, no unresolved cross-agent interface changes, required checks and release gates recorded for the exact commit.

### CORE — Identity, Data & Access

- **Own existing:** `B/src/{server,env,http,claudeClient}.mjs`, `B/src/handlers/authHandlers.mjs`, `B/src/lab/{db,seed,performanceBaselineSeed}.mjs`; `B/testClaudeConnection.mjs`; `C/app/(protected)/(admin)/email-broadcast.tsx` (gate unsupported operation, do not send messages).
- **Own proposed:** `B/src/auth/**`, `persistence/**`, `profiles/**`, `authorization/**`, `audit/**`, `admin/**`; `B/test/core/**` and owner-scoped migration files registered by TL.
- **Features:** trusted identity/login/register/recovery/session revocation; actor middleware and policy primitives; safe DTOs; server athlete profile; persistent transactional repository and audit; production config/seed guard; bounded requests/log redaction. Actual email/identity provisioning remains dependent on the configured provider and explicit operational authorization.
- **Preserve:** lab schema meaning and adapter outputs, local session-lock UX (owned by ATHLETE), client role compatibility; separate demo fixtures from runtime.
- **Dependencies/APIs:** TL identity/hosting decision; exposes `RequestActor`, policy check, transaction/repository, profile revision, safe error and audit contracts to every domain.
- **Read, do not modify:** lab adapters/upsert/mapping, Garmin modules, app views other than assigned admin file, native health readers, domain plan/billing/booking logic.
- **Shared approval:** `B/src/lab/db.mjs` repository/schema changes require TL review even though CORE is primary editor; all router, client token transport, contract and package edits go through TL.
- **Acceptance:** missing/forged/expired/revoked sessions fail; athlete A cannot access B; role/admin escalation denied; no password/hash response; profile survives device change; restart/concurrent writes/backup restore verified; no demo reseed or silent corruption reset in production.

### ATHLETE — Athlete Experience

- **Own existing:** `C/auth/AuthContext.tsx`; `C/app/(auth)/{login,signup}.tsx`; `C/app/index.tsx`; client `index.tsx`, `onboarding.tsx`, `profile.tsx`, `profile-preview.tsx`, `coach.tsx`, `coach-history.tsx`; protected `privacy-policy.tsx`; `services/{clientOnboarding,demoProfilePreview,jamesHistoryStorage,skipClientOnboarding,nutrition}.ts`; shared presentation components except LAB/COACH assignments; theme, scaffold/tab style, support and Sentry utilities; images/assets.
- **Own proposed:** `C/features/profile/**`, `C/features/auth/**`, `C/test/athlete/**`.
- **Features:** existing hook/lint issues in shared components, live-mode truthfulness, session recovery/logout/cache boundaries, account creation/reset/claim UX, durable profile UI, accessibility and navigation regression.
- **Preserve:** typography/design system, role navigation, result/plan entry points, native lock/biometric interaction, error boundary.
- **Dependencies/APIs:** CORE session/register/verify/recovery/profile endpoints; TL transport and navigation wiring; feature owners supply summaries for Home.
- **Read, do not modify:** backend sources; blood result/detail screens; coach/commerce/wearable screens; providers/types/contracts/layouts; other agents' domain modules.
- **Shared approval:** new auth routes/layout entries and profile DTO changes via TL. Resolve server contract before changing local persisted profile format.
- **Acceptance:** real account flow does not report success without API success; expired/revoked session and account switching clear unauthorized views/caches; profile reloads across devices; no fake patient/task data in live Home; applicable type/lint/mobile checks pass.

### LAB — Bloods, Review & Retesting

- **Own existing backend:** `B/src/lab/{canonical,ids,upsert,mapToPanel,markerCatalog,check}.mjs`, `lab/adapters/**`, `handlers/{labOrderHandlers,labWebhookHandlers}.mjs`.
- **Own existing client:** client `results.tsx`, `panel/[id].tsx`, `order-blood-test.tsx`, `retest-calendar.tsx`; protected `panel.tsx`; partner `retest-alerts.tsx`; `C/lib/marker*.ts`, `panelPdf.ts`, `testCatalog.ts`, `retestCalendar.ts`; components `MarkerCard.tsx`, `MarkerRangeBar.tsx`, `MarkersImprovementModal.tsx`, `TrendChart.tsx`, `HealthScoreBadge.tsx`.
- **Own proposed:** `B/src/reviews/**`, `retesting/**`, `B/test/lab/**`; `C/features/reviews/**`; admin `reviews/**` and `results/**` routes; `C/test/lab/**`.
- **Features:** secure lab integration and any genuinely required HL7 adapter; accession match/quarantine; partial/corrected/replay handling; source ranges and analyte/unit identity; result display/history/PDF; authored review lifecycle; duplicate-safe orders and retest state.
- **Preserve:** canonical lab model and vendor adapter registry, raw/numeric distinction, reusable charts, existing visual drilldown, ordering and retest navigation.
- **Dependencies/APIs:** CORE transaction/actor/store; TL marker DTO and consent policy; vendor-approved auth/fixtures; named review authority; COMMERCE test entitlement reservation.
- **Read, do not modify:** `lab/db.mjs`, seed runtime, router, shared panelHandlers; partner `clients/client-results.tsx` (COACH applies shared chart changes); auth/payment/wearable internals.
- **Shared approval:** canonical key or API field changes, database migration, clinician capability model, shared panel routes and package/parser dependency changes via TL.
- **Acceptance:** trusted order match; invalid/unmatched/duplicate/stale/partial/corrected fixtures behave predictably; source interpretation preserved; no invented doctor comments; only published review visible/exported; compatible trends only; one vendor order per idempotency key; no false ordered status after rejection.

### WEAR — Wearables

- **Own existing backend:** `B/src/{garmin,store}.mjs`; handlers `garminAuthHandlers.mjs`, `garminWebhookHandlers.mjs`, `wearableHandlers.mjs`; `workers/garminQueueWorker.mjs`.
- **Own existing client:** `C/services/{deviceHealth,nativeCycleSync,cycleInsights}.ts`; `lib/{deviceHealth,wearableProviders,garminContract}.ts`; client `device-health.tsx`, `garmin-debug.tsx`; admin `wearables.tsx`; Garmin integration/contract docs.
- **Own proposed:** `B/src/wearables/**`, `B/test/wearables/**`, `C/test/wearables/**`.
- **Features:** real Garmin authorization/token renewal and revocation; authenticated bounded webhooks/callbacks; durable retry/deduplication; sleep, activity, recovery/history DTOs; accurate readiness; native permission/provenance/cache handling.
- **Preserve:** provider-neutral descriptors and sync-state interface; existing HealthKit/Health Connect readers; explicit cycle permissions and platform-unavailable handling.
- **Dependencies/APIs:** approved Garmin partner access/spec; CORE actor/token vault/repository; COACH resource grants; TL date/unit/method/provenance contract and direct cycle transport fix.
- **Read, do not modify:** lab sources, central persistence/schema, AuthContext, providers/API facade, build plugins/dependency files, plan engine.
- **Shared approval:** native dependency/config changes, provider flags, API glue and migration registration require TL. Do not make `GARMIN_PRODUCTION_READY=true` a substitute for a verified connection.
- **Acceptance:** real sandbox/account handshake proven; invalid/expired/replayed state fails; sleep/activity/recovery histories represent observed data; jobs survive restart; revoke prevents access and further ingestion; unsupported providers unavailable; physical-device permission matrix documented.

### COACH — Coach, Consent & Plans

- **Own existing:** partner route screens except `products.tsx`, `retest-alerts.tsx` and every `_layout.tsx`; client `link-partner.tsx`, `consent-center.tsx`, `share-results.tsx`, `plans.tsx`, `stack.tsx`; admin `index.tsx`, `assign-client.tsx`; components `AuditTimeline.tsx`, `ProgrammeSectionCard.tsx`, `CoachRecruitModal.tsx`, `WellnessDisclaimer.tsx`; `C/lib/{imulabPulse,allergyRisk}.ts`, `services/allergyRiskCheck.ts`.
- **Own proposed:** `B/src/coach/**`, `consents/**`, `plans/**`; `B/src/handlers/coachHandlers.mjs` after TL wires it; `C/features/coach/**`, `features/plans/**`; tests under corresponding `test/coach/**` and `test/plans/**`.
- **Features:** invitations/approval/revoke, roster and verified profiles; scoped blood/wearable/plan access; persisted draft → sent → athlete response/version lifecycle; adherence/update requests; input provenance/reassessment; operational relationship/admin UI.
- **Preserve:** practitioner draft/review and athlete accept/reject/counter workflow, scope/expiry screens, programme sections, plan versions and retest context.
- **Dependencies/APIs:** CORE actor/policy/audit/profile/store; LAB authorized result/review summaries; WEAR normalized histories; COMMERCE catalogue, checkout and entitlements; EXPERIENCE opt-in mental progress summaries.
- **Read, do not modify:** existing shared backend panelHandlers until TL extraction; mockBackend recommendation rules (submit suppression patch to TL); lab/wearable/billing internals; client contracts/types/providers.
- **Shared approval:** permission granularity/schema/role changes, plan DTO and central routes via TL. COACH alone edits plans/stack/settings surfaces; COMMERCE supplies isolated widgets and integration requests.
- **Acceptance:** athlete approval precedes access; revoke/expiry works on every API and clears cached views; no avatar email leakage or live fake roster; independent data grants enforced; accepted plan version immutable; new results create reviewable reassessment with provenance; admin action audited.

### COMMERCE — Billing & SiS

- **Own existing:** `C/app/(protected)/(partner)/products.tsx`, admin `payouts.tsx`; `C/lib/{openExternalCheckout,currency}.ts`; `C/docs/PRODUCT_ORDERS_API.md` and commercial programme docs.
- **Own proposed:** `B/src/commerce/**` (catalogue, quotes, checkout, billing, entitlements, fulfilment), `B/test/commerce/**`; `C/features/commerce/**`, `services/commerce.ts`, `C/test/commerce/**`; new admin commerce visibility components/routes.
- **Features:** approved SiS product/SKU catalogue and optional authorized co-brand metadata; real complete-cart checkout; signed billing lifecycle events; athlete/partner tiers; entitlement balances/reservations; renewal/cancel/failed-payment/refund states; fulfilment/reorder and stack-version links.
- **Preserve:** generic Product and historical ESN identities/orders; GBP display, stack rationale and subscription eligibility UX. Never relabel old ESN orders as SiS.
- **Dependencies/APIs:** supplier and processor agreements/credentials; CORE actor/store/audit; COACH accepted plan revision; LAB test redemption; EXPERIENCE session redemption. Own the entitlement service used by both.
- **Read, do not modify:** plans.tsx, stack.tsx and partner settings (COACH embeds modules); mock DB/provider implementations, central types/contracts/router; lab or booking state machines.
- **Shared approval:** payment/provider dependencies, environment names, legacy ProductOrder compatibility and shared contract additions via TL.
- **Acceptance:** paid status only from verified provider evidence; duplicate/out-of-order events safe; amount/SKU/quantity match quote; no commission on abandonment; server tier gates; exactly-once test/session reservation/consume/release; fulfilment and reorder status linked to accepted stack; no invented SiS/Nike availability.

### EXPERIENCE — Mental & Expert Access

- **Own existing:** no exclusive runtime domain exists; existing coach/profile files are read-only reference.
- **Own proposed:** `B/src/mental/**`, `B/src/experts/**`, `B/test/mental/**`, `B/test/experts/**`; `C/features/mental-performance/**`, `features/expert-access/**`; `C/services/{mentalPerformance,expertSessions}.ts`; `C/lib/{mentalPerformanceTypes,expertSessionTypes}.ts`; client `mental/**`, `experts/**`, new expert route screens and admin expert/session screens, with TL-owned layouts.
- **Features:** six generic MentalFitness entities; expert identity/content assignment; goals/programmes/sessions/completions/check-ins; availability, 1:1 request/instant booking, approval, group capacity/waitlist, cancellation/rescheduling/history and remote/in-person session details.
- **Preserve:** existing athlete/coach flows and shared design system; do not hard-code Maya in schema or infer expert access from being a coach.
- **Dependencies/APIs:** approved content/rights and expert availability; CORE identity/repository/authorization; COACH explicit expert-athlete grants; COMMERCE entitlement/paid-session reservation; TL timezone/booking state contracts.
- **Read, do not modify:** coach routes/profiles, billing internals, central user role union/types/API/providers/layouts; no schema piggybacking on lab rows.
- **Shared approval:** expert capability model, shared entitlement/cancellation policy, new routes, migrations and notifications via TL. No messages to experts or athletes are authorized by this audit.
- **Acceptance:** persisted isolated athlete goals/progress; repeated completion idempotent; generic expert IDs/content versions; atomic booking/capacity; UTC/time-zone and DST cases; proper waitlist promotion and entitlement refunds/releases; explicit grants control expert data visibility. Full scope is follow-on unless independently ready before gates.

### QA — Security, Integration & Release

- **Own existing:** release/privacy/Sentry/QA/demo docs, README verification updates and audit evidence. Runtime source remains with its owner.
- **Own proposed:** root `tests/security/**`, `tests/e2e/**`, `tests/contracts/**`, `.github/workflows/**`, `ops/**`, `docs/release/**`. Domain owners retain their own unit/integration test folders.
- **Features:** baseline type/lint/syntax CI, route/DTO contract tests, privacy/auth matrix, restart/replay/payment/booking scenarios, reproducible staging deployment, signed build/device evidence, restore/rollback drills and release checklist.
- **Preserve:** existing lab check and useful manual flow checklists; convert business-critical checks to automation rather than deleting them.
- **Dependencies/APIs:** frozen contract fixtures and test identities; domain owners' deterministic fake vendor adapters; provisioned staging/signing/monitoring.
- **Read, do not modify:** application runtime modules; report failures and request owner fixes. QA can propose build/config patches, but TL is the editor/approver of shared manifest/build files.
- **Shared approval:** CI tool/dependency changes, production environment configuration and operational migrations via TL/CORE.
- **Acceptance:** exact commit and environment recorded; no unauthorized live calls in tests; adversarial tests pass; iOS/Android evidence covers pilot flows; restore and rollback measured; remaining exceptions explicit with owner and feature disabled when needed.

## 3. Shared interfaces to freeze on Day 1

| Interface | Owner | Contract required by other agents |
|---|---|---|
| Identity | CORE + TL | Server-derived subject/role/capabilities; authentication header, expiry/revoke behaviour; 401/403/404 semantics. Path IDs are resource selectors, never proof of actor identity. |
| Resource policy | CORE; COACH supplies grant workflow | `authorize(actor, action, resource)`; athlete owner, explicitly granted coach/expert scopes, audited admin/reviewer capabilities; revocation checks on every read/write. |
| Repository transaction | CORE + TL | Unit-of-work/transaction, immutable IDs, unique constraints, optimistic version, idempotency reservation, atomic outbox; no direct domain writes to lab-store.json. |
| Blood result | LAB + TL | Analyte key, numeric/raw, unit, source reference/status, collectedAt, source/revision; published review independent of auto insight. |
| Wearable summary | WEAR + TL | Provider/method/unit, observedAt/time zone, sample period, missing/stale status, consent scope; SDNN and RMSSD remain distinguishable. |
| Plan evidence | COACH + TL | Draft/sent/accepted versions, input references, rationale, review state, reassessment trigger; never overwrite accepted history. |
| Entitlement | COMMERCE + TL | Check/reserve/consume/release with idempotency key; tier, quantity, validity, source payment and benefit type (test/product/session). Provider event is authority for paid state. |
| Expert/content | EXPERIENCE + TL | Generic expert ID/capabilities, content version, UTC instant + display time zone, capacity and approval mode; explicit data grants separate from booking. |
| API errors/config | TL + CORE | Safe structured errors, pagination/limits, unavailable vs empty states, no sensitive logs, production cannot silently select mock mode. |

Use existing route shapes where correct. New domain routers/modules can be wired into the current router one patch at a time. This is a small integration boundary, not an application rebuild. Do not commit to Lambda until the existing infrastructure inventory and durable-storage choice support it.

## 4. Dependency map and critical path

```mermaid
flowchart TD
  TL[Scope + cloud inventory + contracts] --> CORE[Identity + policy + durable store]
  FIX[Type/lint + honest UI + remove false attribution] --> GATE[Integrated pilot checks]
  CORE --> LAB[Verified lab ingestion + authored review]
  CORE --> CONSENT[Approved coach relationships + scopes]
  LAB --> PLAN[Persisted reviewed plan]
  CONSENT --> PLAN
  CORE --> WEAR[Garmin OAuth + ingestion + history]
  GV[Garmin approval and credentials] --> WEAR
  CORE --> BILL[Payments + entitlements]
  CV[SiS and payment inputs] --> BILL
  BILL --> FULFIL[Stack fulfilment + test/session benefits]
  CORE --> MENTAL[Mental goals + programme + progress]
  CONTENT[Approved expert content] --> MENTAL
  BILL --> BOOK[Booking + capacity + changes]
  CONSENT --> BOOK
  LAB --> GATE
  CONSENT --> GATE
  PLAN --> GATE
  GATE --> RESTORE[Staging restore + signed device regression]
  RESTORE --> PILOT[Go/no-go for limited pilot]
```

**Critical path:** Day-1 contract/cloud/identity/storage decision → authenticated API and durable migration → trusted lab/result/reviewer flow and scoped coach access → integrated cross-user/revocation tests → staging restore and device build → pilot decision. UI baseline fixes and fixture creation run alongside it. Garmin and commerce are separate gated paths; they become release-critical only if included in the chosen pilot. Mental/expert release depends on additional domain work and approved inputs, so it must not hold the blood-result safety work hostage.

**Immediate parallel work:** baseline compilation/hook fixes; remove credential output and production demo fallbacks; remove false clinician attribution and avatar-email URL; source-range/analyte fixtures; lab replay/partial/correction fixtures; truthful wearable capability flags; vendor contract inventory; SiS/entitlement schemas; mental/expert state-machine and content contracts; automated negative API matrix and CI design. See the `Start` field on every ticket.

**Must wait for dependencies:** live session restoration/registration waits for CORE; consent and coach reads wait for trusted policy/store; durable ingest/order/review waits for transaction contract; live Garmin waits for credentials and OAuth; checkout waits for real SKU/quote/payment backend; plan reassessment waits for versioned data inputs; expert paid booking waits for capacity plus entitlement reservation; release waits for demonstrated gates. Mock fixtures allow development while waiting, but never constitute completion.

## 5. Seven-day schedule and stop gates

Days are relative sprint days, not a promised store-release calendar. TL should choose the Day-1 start after staffing and infrastructure access are ready.

| Day | Parallel work and integration target | Gate / consequence |
|---|---|---|
| 1 | Inventory existing cloud/services and credentials; freeze pilot/DTO/policy/store contracts. Fix compile/hook defects. Remove unsafe exposure, fake attribution and live demo fallbacks. Begin isolated security/lab fixtures. | No exposed real-data service until auth/credential leaks are closed. If identity/store/vendor ownership remains unknown, classify schedule as blocked for real-data pilot and continue synthetic-only work. |
| 2 | CORE trusted sessions, transport integration, safe DTOs, seed/config guard, durable repository/migration. ATHLETE account/profile integration. LAB replay/range/identity work. COACH grant workflow. | Authenticated actor and transactional repository must work in staging. Otherwise reduce downstream feature work and concentrate team on these blockers. |
| 3 | LAB authenticated ingress/order identity/revision rules and result UI. COACH scoped grant/revoke and roster. Reviewer draft/publication. WEAR sandbox handshake if provisioned. | Two-athlete/two-coach access matrix and source-result fidelity pass; no unknown patient auto-attachment. |
| 4 | Persist plan draft/send/respond with input provenance; retest workflow. Reviewed results/PDF end to end. Billing/SiS and Garmin may integrate only after their independent proofs. | One real authenticated result-to-review-to-athlete-to-authorized-coach flow in staging; unavailable features stay hidden. |
| 5 | Integration freeze for pilot. Run revocation/restart/replay/error tests and native device flows. Optional mental programme or session-request slice only if fully persisted and approved. | No late feature additions. Failed paid/Garmin/mental/booking path is excluded, not replaced by a demo success. |
| 6 | Full HTTP-mode regression, backup restoration, deployment/rollback drill, privacy logging check, signed internal builds and operator rehearsal. | Zero open P0 issues; restore evidence and named operational owner. Any failed mandatory gate means no real-data pilot. |
| 7 | Fix verified release defects only; repeat affected checks; tag/review exact release commit; limited invited pilot and monitoring if gates pass. | Record go/no-go and disabled capabilities. Store review/vendor approval can extend delivery beyond Day 7. |

**Minimum pilot:** verified invited athlete login/profile; trustworthy blood-result history; clearly unreviewed or actually published clinician commentary; athlete-controlled narrow coach access; an operator-supported reviewed plan/retest path only if its state is durable. No obligation to activate payments, real Garmin, mental programmes or booking merely to complete the calendar. This pilot is deliberately smaller than the full user brief; BACKLOG retains every outstanding requirement.

## 6. Recommended merge order

1. Baseline type/hook fixes and test harness/CI; false attribution, avatar privacy and demo-mode guard fixes. Integrate shared-file patches centrally, even when their feature ticket is owned elsewhere.
2. Frozen shared contracts, actor/safe DTO transport, startup guards, durable repository/migrations and authorization framework. One accepted integration baseline for every domain.
3. Lab authenticity/identity/idempotency/source fidelity; athlete profile/session UI; consent relationship/grant workflow. Integrate in small compatible PRs.
4. Authored review, result/history UI and coach reads; persisted plan workflow and retest state.
5. Wearable OAuth/events/history/revocation and commerce catalogue/payment/entitlements as separate feature-gated increments; neither may weaken core policy or data integrity.
6. SiS fulfilment/reassessment, mental programmes and expert booking only after dependent services/tests pass; otherwise next release.
7. Release configuration, staging migrations, build artifacts and final regression evidence for the exact candidate.

Migration changes are additive first. Backfill/verify before switching readers, and retain compatibility through rollback. Domain PRs must not directly compete for router/types/providers/package edits; submit an interface patch for TL integration. No merge on UI screenshots alone.

## 7. Testing strategy

| Level | Required scenarios | Owner / gate |
|---|---|---|
| Baseline | Typecheck, lint, all backend module syntax, existing lab assertions; verify no hidden mock import/fallback in production paths | ATHLETE/LAB/COACH fixes; QA automation; every PR |
| Auth/policy | Anonymous, forged, expired, revoked; athlete A vs B; coach A vs B; expert/admin/reviewer capability; guessed path IDs; alternate endpoint bypass; field redaction | CORE + independent QA; every protected API |
| Consent | Request/approve/revoke/expiry; blood vs wearable vs plan vs mental; cached open screens; export/AI/admin reads; no access implied by roster/booking/payment | COACH/CORE/QA; integrated pilot |
| Labs | Vendor-auth failure, schema/size bounds, unknown accession/quarantine, replay, partial/final/corrected/stale, active/total B12, nonnumeric/units/ranges, duplicate external order | LAB; deterministic fixtures + vendor sandbox proof |
| Persistence | Restart and two concurrent writers; transaction failure; idempotency retries; migration old-to-new; corrupt-data fail-fast; backup restore into clean staging | CORE/QA; release gate |
| Wearables | OAuth reject/expiry/replay, callback allowlist, malicious callback target, duplicate/late/unknown-user events, retry/dead letter, token expiry/revoke, actual sleep/activity/recovery data, stale vs empty | WEAR/QA; enabled providers only |
| Billing/SiS | Full-cart quote matching; abandonment; duplicate/out-of-order events; renew/cancel/past-due/refund; server benefit checks; simultaneous redemption; fulfilment/reorder and historical stack revisions | COMMERCE/QA; required before money/benefits enabled |
| Plans/content | Published review authorship; deterministic source snapshot; no-data/partial-data rules; product/rationale consistency; accepted version immutable; mental completion idempotency and authorised visibility | LAB/COACH/EXPERIENCE; relevant feature gate |
| Booking | Same-slot races, group capacity, approvals, waitlist promotion, entitlement/payment reserve/release, timezone/DST, cancellation/reschedule history and explicit expert access | EXPERIENCE/COMMERCE/QA; required before booking enabled |
| Device/E2E | Fresh empty account, actual populated flow, logout/background lock, offline/outage, returning from checkout, local data cleanup, iOS/Android native grant/deny/revoke and accessibility | QA + owners; signed internal candidate |

Use synthetic fixtures and stub vendor transports in CI; production data never enters test snapshots. At least one thin end-to-end scenario must use strict HTTP mode rather than mock/hybrid. AI tests should use approved fixtures and verify safety/provenance boundaries; they must not make unbounded paid calls. The existing Claude connectivity script is not a regression suite.

## 8. Release strategy

1. Inventory and reuse the existing production platform if there is one; otherwise provision one agreed staging/deployment path. No speculative Lambda migration this week.
2. Separate demo, staging and production identities, data and secrets. Validate configuration before importing modules that capture environment variables. Missing live backend configuration must stop startup/build promotion.
3. Run migration and restore drill against synthetic staging data; publish signed internal build with the exact API environment and feature capabilities recorded.
4. Release only to a small invited cohort with named reviewer and support/operations owner. Start with minimum-data access and only passed capabilities. Provide disable switches for Garmin, AI, checkout and booking.
5. Observe safe operational metrics: auth failures, ingestion backlog/quarantine, review backlog, API error/latency, stale sync, payment-event mismatch and booking failures. Redact health data, tokens, email and raw payloads from ordinary telemetry.
6. Keep last working app/API version and tested rollback route; prefer additive schema rollback compatibility. Stop new ingestion/checkout safely if integrity fails; preserve queued events for recovery.
7. Expand only after reviewed pilot evidence. Report remaining full-brief tickets explicitly; do not describe internal build delivery as full production completion.

Go/no-go requires all mandatory pilot tickets and security/data-integrity checks, zero open P0 issues, tested restore, clear data ownership/retention/consent operations, signed device evidence and a named operational decision-maker. Legal/clinical/commercial approvals are recorded by their accountable owners; this engineering audit does not substitute for them.
