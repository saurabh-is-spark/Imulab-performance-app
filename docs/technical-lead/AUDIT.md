# IMULAB Performance — Technical Lead audit

Date: 18 September 2026. Audited checkout: `a6f4acf`, origin `https://github.com/IMULABUK/IMULAB-performance-app.git`.

## Decision

Preserve the existing application. It contains substantial athlete, partner and admin UI, useful lab adapters, biomarker history utilities, consent screens, native health readers and a versioned care-plan prototype. It is **not ready for real athlete data or a production launch**. The principal gap is trusted, durable backend behaviour, not screen count.

The full requested application is not a credible seven-day production commitment from this checkout. A tightly controlled pilot is the recommended seven-day target, conditional on security, lab integrity, persistence and release gates passing. Garmin, billing, SiS fulfilment, mental programmes and expert booking must not be represented as live until each is independently verified. The supplied brief expands substantially beyond the older `MVP_TRACKER.md`; that document is historical context, not authority to omit the new requirements.

Deliverables in this folder:

- `AUDIT.md`: architecture, all 22 area assessments, evidence, blockers and risks.
- `SPRINT_PLAN.md`: agent ownership, interfaces, dependencies, daily gates, merge/test/release strategy.
- `BACKLOG.md`: small tickets covering the entire requested scope, including work that cannot fit the pilot.
- `OWNERSHIP.md`: proposed primary editor for every existing tracked file.
- `evidence/API_CROSSWALK.md`, `api-probe-results.json`, `audit-probe.mjs`, `VERIFICATION.md`: reproducible local evidence.

No application features were changed, no production services were contacted, and no credentials were inspected. This is a source audit with local checks and isolated synthetic-data probes. It does not certify deployed infrastructure, real vendor accounts, physical-device behaviour, payment processing, medical interpretation or regulatory compliance. AWS or other services outside this repository remain **unverified**, not proven absent from the business.

## 1. Repository architecture

The checkout has 186 tracked files and 42 tracked TSX route/layout files. There are two independent npm packages, no root workspace manifest and no checked-in CI pipeline or infrastructure deployment definition.

| Layer | Existing implementation | Implication |
|---|---|---|
| Client | `imulab-client/`: Expo SDK 54, React Native 0.81.5, React 19.1, TypeScript, Expo Router | Preserve the app and route groups; local type/lint checks currently fail. |
| Navigation | `app/(auth)`, `app/(protected)/(client)`, `(partner)`, `(admin)` with role layouts | UI gates improve UX; they do not enforce API authorization. |
| Session UX | `auth/AuthContext.tsx`, SecureStore, native biometric/background lock | Useful foundation; restored tokens are not validated by a trustworthy server session. |
| Service boundary | `services/api.ts` → `BackendContract` → mock, HTTP or hybrid provider | Good seam for incremental replacement; shared monolithic files are major parallel-edit hotspots. |
| Demo runtime | `lib/mockDb.ts` and 2,577-line `mockBackend.ts` | Contains much of the apparent coach, plan, commerce and subscription functionality. Memory state is not production persistence. |
| Local athlete data | Onboarding, nutrition, device health and cycle services | Some profile/history data lives only on device or browser; it is not authoritative cross-device athlete history. |
| Server | `imulab-backend/src/server.mjs`, hand-written Node HTTP `router.mjs` | Keep the server shape initially; add authenticated domain boundaries instead of rebuilding frameworks. |
| Labs | `src/lab/{canonical,upsert,mapToPanel,markerCatalog,db}.mjs`, `adapters/alderley.mjs` | JSON adapter with canonical Patient → Order → Sample → MarkerResult structure, raw payload retention and history. |
| Persistence | Cached JSON file `data/lab-store.json`; atomic file rename; Garmin maps/queue in memory | Single-process prototype. No transactional multi-instance durability or restore proof. |
| Garmin | OAuth/callback handlers, webhook handlers, polling queue worker and descriptors | Scaffold; not a verified token exchange or general wearable metrics pipeline. |
| AI | `claudeClient.mjs`, three caller-supplied-metrics endpoints | Text generation is separate from a persisted longitudinal plan; no secure server-assembled athlete context. |
| Commerce | Generic product/care-plan types, ESN catalogue, mock orders/commissions and browser handoff | No real athlete billing/entitlement/fulfilment implementation. |
| Delivery | EAS preview/production profiles, app identifiers, optional Sentry and manual QA docs | Useful configuration, but no evidence of successful signed builds, production backend deployment or rollback rehearsal. |

```mermaid
flowchart LR
  UI[Expo role screens] --> API[services/api + BackendContract]
  API --> MOCK[Mock provider and in-memory catalogue]
  API --> HTTP[HTTP provider]
  API --> HYBRID[Hybrid provider with mock fallback]
  HTTP --> ROUTER[Node HTTP router]
  HYBRID --> ROUTER
  ROUTER --> LAB[Lab adapters and canonical data]
  LAB --> JSON[Local cached JSON file]
  ROUTER --> GARMIN[Garmin state and queue in memory]
  ROUTER --> AI[Anthropic text calls]
  UI --> LOCAL[Local profile, nutrition and native health services]
```

There is also a direct Garmin cycle fetch in `services/api.ts:469` that bypasses the HTTP-provider helper. Centralizing authentication must cover it. The backend package depends on Expo 55 despite being a Node server; treat that as dependency debt and review after release-critical work, not grounds to rewrite the app. Two ignored root `responses*` scratch files are unrelated to the tracked application runtime.

## 2. Current state and completion estimates

These are approximate engineering estimates of reusable implementation against the **full supplied requirements**, rounded to avoid false precision; allow roughly ±10 percentage points for nonzero areas. They are not percentages of tests passed, and overlapping areas must not be averaged. `WORKING` means the assessed capability was demonstrated at its stated scope; `PARTIALLY WORKING` means useful code exists but important requirements are absent/unverified; `BROKEN` means a required behaviour is demonstrably incorrect or unsafe; `MISSING` means no substantive implementation was found. No complete production area earns WORKING. The narrow lab fixture transformation does work locally.

| # | Area | Classification | Estimate | What exists / what prevents completion |
|---|---|---|---:|---|
| 1 | Frontend | PARTIALLY WORKING | 60% | Substantial role screens/design system; type/lint failures, demo fallbacks and incomplete server workflows. |
| 2 | Backend | PARTIALLY WORKING | 25% | Node routing, lab persistence, Garmin/AI shells; most commercial/plan/permission mutations absent. |
| 3 | Authentication | BROKEN | 15% | Login/session-lock UI; plaintext passwords, nonvalidated tokens, no real registration/reset or authenticated routes. |
| 4 | AWS / Lambda services | MISSING in repository | 0% evidenced | No AWS/Lambda implementation, IaC or deployment definition found; external deployment unknown. |
| 5 | Database / data models | PARTIALLY WORKING | 25% | Canonical labs and rich client types; JSON/memory/local-device fragmentation, no transactional production store. |
| 6 | APIs | PARTIALLY WORKING | 30% | 63 client provider methods; 33 have missing methods/routes, one is a no-op; routed methods include stubs. |
| 7 | HL7 / lab ingestion | PARTIALLY WORKING | 35% | Alderley JSON ingestion is substantive; HL7 itself is MISSING (0%); authenticity, identity matching and revisions unsafe. |
| 8 | Blood-test results | PARTIALLY WORKING | 60% | Multiple sample display, raw/numeric values, ranges, PDF and ordering surfaces; ingestion/review/authorization defects. |
| 9 | Biomarkers / historical trends | PARTIALLY WORKING | 65% | Stable keys, charts, nonnumeric exclusion and ordering; missing unit compatibility and source-range fidelity. |
| 10 | Doctor/reviewer commentary | BROKEN | 5% | Generated text labelled as doctor commentary, invented fallback reviewer, no server-authored review model. |
| 11 | Athlete profiles | PARTIALLY WORKING | 40% | Detailed intake and local storage; no durable server profile authority or safe cross-device sync. |
| 12 | Wearable integrations | PARTIALLY WORKING | 25% | Native readers and provider abstractions; Garmin scaffold ~20%, no real history/revocation pipeline verified. |
| 13 | Coach functionality | PARTIALLY WORKING | 30% | Roster/profile/consent/plan UX; insecure read APIs, missing grant/revoke writes, blood-only scopes and single partner link. |
| 14 | Subscriptions / payments | MISSING for athlete billing | 10% reusable | Partner-tier and purchase-mode prototypes; no verified recurring payments, lifecycle or entitlement ledger. |
| 15 | Science in Sport | MISSING | 5% reusable | Generic product/stack types; actual catalogue is ESN. No SiS/Nike x SiS catalogue, fulfilment or reassessment integration. |
| 16 | Performance plan | PARTIALLY WORKING | 35% | Versioned CarePlan, blood-history rules, coach editing, athlete response, retests; no persisted unified data-driven engine. |
| 17 | Mental Performance / Maya | MISSING | 0% | No requested models, programmes, session completion or check-in persistence. |
| 18 | Expert booking / sessions | MISSING | 0% | Coach directory is adjacent groundwork; availability/booking/capacity/waitlist/session entitlements absent. |
| 19 | Admin functionality | PARTIALLY WORKING | 20% | Assignment, wearable, payout/broadcast UI; major management/reviewer/session features absent and actions mostly mocked. |
| 20 | Testing | PARTIALLY WORKING | 10% | Lab fixture assertions and manual checklists; no existing broad automated security/domain/E2E suite or CI. |
| 21 | Deployment / production configuration | PARTIALLY WORKING | 20% | EAS profiles/identifiers, optional Sentry; production service/configuration/backup/restore not established in repo. |
| 22 | Security / permissions | BROKEN | 5% | Useful consent intent/native lock; proven anonymous health reads/password disclosure, fail-open webhooks and no session validation. |

Overall, roughly **25–35% of the full production brief has reusable implementation**, with the visible UI materially further ahead. This is a judgment about the breadth of remaining work, not a weighted project accounting metric.

## 3. Verified checks

| Check | Result | Meaning |
|---|---|---|
| Client `tsc --noEmit` | FAIL: 3 errors | Duplicate `markerRangeOptimal` style, missing `TrendPoint`, duplicate `hba1c` property. |
| Client `CI=1 npm run lint` | FAIL: 12 errors, 4 warnings | Duplicate key plus 11 conditional-hook violations in SlidingPillTabBar. |
| Backend `npm run check` | PASS | Configured syntax checks and lab adapter/canonical fixture checks pass; not a security/release pass. |
| All 27 tracked backend `.mjs` files | PASS syntax | Each additionally checked with `node --check`; no execution of vendor services. |
| In-process route probes | Confirmed unsafe access | Anonymous and invalid-token reads return 200; user lookup includes password field. |
| Consent probe | Confirmed bypass and scope issue | Revoked partner route returns zero panels, but anonymous client route returns three; system-scoped route returns none. |
| HTTP-provider inventory | 63 methods mapped | 29 routed, 33 missing route/method, one no-op; counts are methods, not unique endpoints. |

The inventory does not invoke live order, OAuth or AI actions. Missing-route probes and all fixture writes use a fresh temporary store, with outbound fetch prohibited. Real AWS, labs, Garmin, email, billing, device permissions, application launch and signed builds were not exercised.

## 4. Prioritized findings and evidence

All paths below are relative to the repository root. Line references identify the audited checkout; the complete API crosswalk and safe probe are in `evidence/`.

### P0 — release blockers

| ID | Finding and impact | Evidence | Required outcome |
|---|---|---|---|
| F01 | Login tokens are never validated; health/user/admin routes accept anonymous callers. Partner filtering is bypassed through global/client routes. | `imulab-backend/src/router.mjs:51`; `handlers/authHandlers.mjs:22`; `handlers/panelHandlers.mjs:42`; probe evidence | Trusted request actor, authentication on every protected route, role/resource authorization, deny-by-default policy. |
| F02 | Public user-by-email returns plaintext password; client transport sends no bearer token. | `imulab-backend/src/handlers/authHandlers.mjs:33`; `imulab-client/services/providers/httpBackend.ts:74,98`; `services/api.ts:480` | Safe user DTOs; password hashing/identity provider; authenticated transport including direct cycle path. |
| F03 | Startup always seeds known demo users, full-panel demo consent and recreated demo results. Missing/invalid HTTP configuration falls back to mock; hybrid converts service failures to mock successes. | Backend `server.mjs:9`, `lab/seed.mjs:58,80,108`; client `services/backend.ts:15`, `providers/hybridBackend.ts:9` | Explicit separate demo environment; production fails closed; no fabricated records or success on outage. Existing revokedAt fields are not necessarily reset by seeding. |
| F04 | Generic text is represented as authored doctor commentary, including PDF and fallback clinician identity. | Client `app/(protected)/(client)/panel/[id].tsx:87,234,315,602,666`; `lib/types.ts:151` | Unreviewed state until authenticated reviewer publishes; retain clear distinction between automated explanation and clinician review. |
| F05 | A magnesium product ID is assigned EPA/DHA recommendation text/dose. | Client `services/providers/mockBackend.ts:815,834,843`; `lib/mockDb.ts:754` | Disable unapproved recommendation mapping; approved product identity/rationale/dose rules and a regression fixture. This audit does not endorse any dose. |
| F06 | Lab webhook accepts missing/placeholder secret; unsafe matching can attach results by name with optional DOB; source lab ranges/status are overwritten by fixed performance rules. | Backend `lab/adapters/alderley.mjs:241`; `lab/upsert.mjs:19,59`; `lab/markerCatalog.mjs:145` | Verify vendor auth; trusted order/accession matching and quarantine; preserve source interpretation and separately version approved performance interpretation. |
| F07 | Repeated/partial result callbacks replace all marker rows; remote order submission occurs before local duplicate validation and failed/skipped orders can still appear ordered. | Backend `lab/upsert.mjs:123,222,238`; `handlers/labOrderHandlers.mjs:89,126` | Transactional idempotency, correction/partial semantics, reservation before external order, truthful pending/failed status. |
| F08 | JSON corruption silently becomes an empty store; cached file/memory state cannot safely support concurrent production instances. | Backend `lab/db.mjs:33,44`; `store.mjs:19` | Durable transactional repository with migration, restart/concurrency tests and proven restore. Never silently replace a corrupt dataset. |
| F09 | Garmin flag can permit connection with any nonempty code; no verified token exchange, state expiry enforcement or disconnect. Unsigned webhook callbacks can cause unvalidated outbound fetch if pull is enabled. | Backend `handlers/garminAuthHandlers.mjs:189`; `store.mjs:100`; `handlers/garminWebhookHandlers.mjs:16`; `workers/garminQueueWorker.mjs:9,29` | Real provider-approved OAuth, bounded trusted callbacks, durable encrypted tokens, replay protection, revocation; keep unavailable until verified. |
| F10 | Mock checkout creates order/commission before payment and hands off only first product; hybrid can use that mock result after live failure. | Client `providers/mockBackend.ts:1544,1574,1576`; `providers/hybridBackend.ts:78`; `client/plans.tsx:232,250` | Distinct checkout intent/paid order; authoritative complete cart, signed idempotent payment events and explicit failure states. |
| F11 | Client release checks fail. | Client `panel/[id].tsx:1535`, `partner/clients/client-results.tsx:275`, `lib/markerSystems.ts:109`, `components/SlidingPillTabBar.tsx:128` | Fix existing defects and pass type/lint checks before feature merges. |
| F12 | Coach roster sends athlete/prospect email to third-party avatar URLs. | Client `app/(protected)/(partner)/clients/index.tsx:46,118` | Local initials or nonpersonal identifier; no personal data in avatar URL or telemetry. |

### P1 — completion, reliability and privacy gaps

- **Broken signup promises:** `signup.tsx:116–152` delays and displays signup/inbox messages without account or email operations. Demo signup signs into seeded identities. Preserve layout, wire real verified registration/recovery/claim flows, or hide unsupported actions.
- **Scopes are incomplete:** `DataShareScope` is blood-focused; no independent wearable, plan, mental or expert grants. `panelHandlers.mjs:18` tests `marker.system`, which `mapToPanel.mjs:24` omits. Client-side scope filtering cannot secure server records. Consent PUT/revoke/share endpoints are absent.
- **Trend identity:** active B12 and B12 both map to `b12` in `alderley.mjs:23`; `markerTrends.ts:21` joins by key without unit compatibility. Confirm analyte identity with lab fixtures and segregate/convert units explicitly.
- **Misleading empty states:** partner dashboard inserts invented tasks/clients when real lists are empty (`partner/index.tsx:298,514`). Catalogue flags advertise Garmin readiness beyond the server implementation (`lib/wearableProviders.ts:32,87`). Replace live fallbacks with genuine empty/unavailable states.
- **Provider event loss:** unknown Garmin users and failed jobs are dropped without durable retry; general sleep/activity payloads can mark sync healthy without usable normalized metrics (`garminQueueWorker.mjs:21,33`; `store.mjs:69`).
- **Sensitive local caches:** profile may fall back to browser localStorage/memory (`services/clientOnboarding.ts:80`); cycle cache survives separate connection changes (`nativeCycleSync.ts:357,376`). Define cross-account cleanup, stale visibility, retention and revocation semantics; assess cycle data separately.
- **Native health provenance:** iOS HRV uses SDNN, Android uses RMSSD; do not silently merge these as identical metrics. Native reads are substantive but physical-device permission and pagination behaviour are unverified (`services/deviceHealth.ts:18,28,417`).
- **Prototype entitlements:** partner capabilities depend on plan ID, not verified payment/status (`mockBackend.ts:290,1975`). Athlete recurring/test/session benefits do not exist. Banking details in mock profile types must not become broadly readable production fields.
- **Pricing drift:** ESN scraping can stamp fallback data as synchronized (`mockBackend.ts:658,748`); displayed prices and seed-order prices can differ (`:1527`). Preserve historical ESN records; SiS requires authoritative SKU/price/fulfilment inputs, not relabelling existing products.
- **AI security/reliability:** unbounded request bodies and unauthenticated AI calls expose resource/cost abuse; error strings are surfaced. SDK construction precedes dotenv loading (`claudeClient.mjs:3`, `server.mjs:8`), so a key only in `.env` is loaded too late. No external AI connection was tested.
- **Clinical governance:** published commentary, source range provenance, recommendation mappings and high-risk/unavailable-data behaviour require named reviewer approval. Disclaimers alone do not correct wrong data or fabricated authorship. Mental/wearable outputs must remain performance guidance and avoid unsupported diagnosis.

## 5. Required model and interface evolution

Preserve current canonical IDs, app roles and provider seam. Add domain modules behind those seams; do not spread new entities through mockDb or a single router. The following is a proposed contract, not implemented functionality.

| Domain | Existing reusable model | Add / clarify |
|---|---|---|
| Identity/profile | User, SessionUser, athlete intake | Trusted subject, role/capability grants, verified account, server profile revision, audit events and session lifecycle. |
| Consent | DataSharingConsent, marker scope | Relationship request/approve/revoke plus resource grants for blood, wearable, plan and separately mental data; expiry, revocation and actor. Admin assignment cannot itself constitute athlete permission. |
| Bloods | Patient, Order, Sample, MarkerResult | Trusted accession link; analyte/unit identity; partial/final/corrected result version; raw lab interpretation; published review version and reviewer identity. |
| Wearables | Provider, connection, sync status | Durable provider identity/token vault, observedAt/source/method/unit metadata, normalized daily data/history, ingestion event/idempotency, revocation tombstone. |
| Plans | CarePlan and versions, stack, retests | Input snapshot references for blood/profile/wearables/mental/coach; rationale/provenance; accepted version immutable; new data triggers reviewable reassessment. |
| Commerce | Product, ProductOrder, PartnerSubscription | Athlete Subscription, Price/Quote, CheckoutIntent, PaymentEvent, Entitlement ledger/reservation, Fulfilment and Reorder; cancellation/renewal/failed-payment states. |
| SiS | Generic product/brand/rationale | Approved supplier SKU and optional approved co-brand metadata; stack revision linked to fulfilment and tier benefit. No invented Nike partnership or products. |
| Mental | No dedicated domain | MentalFitnessProfile, MentalFitnessGoal, MentalFitnessProgramme, MentalFitnessSession, MentalFitnessCompletion, MentalFitnessCheckIn; versioned content and generic expert ID. Maya is a configured expert/content association. |
| Experts | Coach profile/directory concepts | ExpertProfile, Availability, SessionType, Session, Booking, GroupSession, Waitlist, SubscriptionEntitlement; time zones, capacity, approval mode, remote/in-person mode, history and authorized access. |
| Admin | Role/navigation | Audited resource-scoped management for users/coaches/experts, results/reviews, consents, subscriptions, stacks, retests and sessions. |

The intended longitudinal loop should link immutable input versions to a reviewed plan and accepted stack, then a confirmed fulfilment/order and retest. A later result or wearable update creates a reassessment request; it must not silently rewrite a previously accepted plan or paid order.

## 6. Blockers and feasibility

| Blocker | Needed from / decision | Consequence if unavailable |
|---|---|---|
| Existing cloud inventory | Technical Lead + infrastructure/account owner: deployed API, AWS/Lambda, data stores, identity and environments | Audit those systems before choosing replacement infrastructure; repository alone cannot prove their state. |
| Production identity/storage/hosting | Technical Lead decision on Day 1 using existing provisioned services where possible | No safe real-data pilot until trusted sessions and durable restore-tested storage work. |
| Lab vendor contract | Lab owner: auth mechanism, payloads, accession rules, correction/partial semantics, credentials and test environment | Run verified synthetic fixtures; do not claim live orders/results. Determine whether HL7 is actually required or approved JSON is sufficient. |
| Garmin partner access | Integration owner: approved scopes, OAuth version/docs, test credentials, callback registration | Keep Garmin unavailable; implement/verify fixtures, not fake connections. |
| SiS commercial inputs | Product/commercial owner: approved catalogue, co-brand permission, prices, subscription inclusion, fulfilment/reorder contract | Catalogue/stack schema work only; no invented availability or fulfilment. |
| Billing provider/account | Commercial owner: chosen existing processor, sandbox, webhook secrets, tiers, refund/cancellation/benefit rules | No paid launch or automatic entitlements. |
| Reviewer/content ownership | Named reviewer; Maya/other expert content rights and availability | No attributed doctor review, published programme or confirmed booking without actual approved records. |
| Mobile release accounts | App owner: EAS/Apple/Google signing and tester access; physical devices | Internal source checks only; store review timelines are outside the sprint's control. |

Even with multiple agents, shared contracts, schema migration, authentication, permission correctness, vendor approval and integration testing are sequential constraints. New mental/booking/billing domains cannot be counted as finishing existing code. More agents writing the same six shared files would increase conflict and verification work. The seven-day plan therefore has explicit go/no-go gates and optional feature streams; a secure pilot is an outcome to validate, not a promised date.

## 7. Preserve versus tolerate temporarily

**Preserve:** Expo/React Native architecture and design system; role navigation; native session-lock UX; backend contract/provider seam; canonical lab/adapters/raw payload concepts; stable marker identities and numeric/raw distinction; results/charts/PDF utilities; native health readers; consent UX; versioned CarePlan and coach/athlete review flow; manual QA docs as inputs to automation.

**Temporarily tolerable for a controlled pilot:** current hand-written router with explicit policy checks; existing large screen files; one configured lab/provider; modest duplicate read-only presentation helpers; a single application deployment with a transactional durable store; manual clinician review and explicitly recorded manual fulfilment if operationally staffed; deferred cosmetic warnings after blocking checks are fixed. Record each exception, owner and follow-up ticket.

**Not tolerable:** anonymous health access, credential disclosure, fake clinician attribution, synthetic data shown as real, unverified payments/entitlements, silent data loss, insecure callback fetch, incorrect product identity/dose mapping, or a mock fallback that turns a failed real action into apparent success.

The detailed ownership, scheduling and ticket plan follows in `SPRINT_PLAN.md` and `BACKLOG.md`.
