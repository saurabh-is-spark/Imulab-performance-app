# IMULAB MVP Tracker (7-Day TestFlight Plan)

## North Star
Ship a stable TestFlight build in 7 days with only core flows.

**Product north star (single-screen focus):** Client Home — see `docs/NORTH_STAR.md`. When in doubt, improve *that* screen first; park everything else.

## Scope Freeze (IN)
- Client login
- Partner login
- Admin login
- Wearable integration: Apple Health, Health Connect (Android), Garmin
- Blood test results (including reference and optimal ranges where available)
- Retest alerts and ordering flow
- AI-supported supplement stack building (wellness-only positioning)
- Shopify off-app cart/checkout with subscription support
- Results sharing with consent/scope controls

## Scope Freeze (OUT for this week)
- **James** — UI parked (`coach` / `coach-history` redirect home); see `PARKING_LOT.md`. Mock `getClientAi*` can stay for future wiring.
- New experimental screens
- Nice-to-have animations not required for flow completion
- New feature requests not listed in "IN"

## Rules (Anti-Scope-Creep)
1. If it does not unblock an "IN" item, it goes to `PARKING_LOT.md`.
2. No new tabs/routes this week unless required for an "IN" flow.
3. Polish only after flow works end-to-end.
4. Each day ends with one quick build check on iOS + Android.

## Daily Execution Plan

### Day 1 - Auth + Routing Lock
- [ ] Verify client, partner, admin login success/failure states
- In progress: Login distinguishes **invalid credentials** vs **unreachable server** (`SignInResult` in `auth/AuthContext.tsx`); `eas.json` + `app.json` bundle IDs for EAS; TestFlight steps in `README.md`.
- [x] Confirm role redirects and protected route behavior
- [x] Remove/hide all non-MVP entry points from nav
- [ ] Smoke test sign-in/sign-out for all 3 roles

### Day 2 - Wearables Stability
- [ ] Apple Health connect/disconnect and status refresh
- [ ] Android Health Connect connect/disconnect and status refresh
- [x] Garmin connect/disconnect and sync state
- [x] Device Health screen copy and error states

### Day 3 - Results + Sharing
- [ ] Results list and panel detail readability + contrast
- [ ] Reference/optimal range display correctness
- [ ] Share results flow (scope, consent, status)
- [ ] Partner receives shared results correctly
- In progress: Partner-side results readability pass completed in `app/(protected)/(partner)/clients/client-results.tsx`.
- In progress: Added partner-side consent scope enforcement (panel + marker/system filtering) in `app/(protected)/(partner)/clients/client-results.tsx`.
- In progress: Partner marker-detail contrast pass completed (tokenized active states + stronger range/value legibility) in `app/(protected)/(partner)/clients/client-results.tsx`.
- In progress: Client panel detail contrast pass completed (tokenized active states + improved range label readability) in `app/(protected)/(client)/panel/[id].tsx`.
- Pending runtime checks: client share action -> partner receipt visibility -> scope restriction enforcement.

### Day 4 - Retest + Ordering
- [ ] Retest alert logic and schedule display
- [ ] Retest calendar + CTA path to ordering
- [ ] Order blood test flow validation (empty, loading, success)
- In progress: Retest calendar now includes direct "Order Retest" CTA for next and upcoming entries in `app/(protected)/(client)/retest-calendar.tsx`.
- In progress: Order flow now has explicit loading/error/empty catalog states in `app/(protected)/(client)/order-blood-test.tsx`.
- In progress: Partner retest planner now validates future dates and previews reminder dates (14/10/7/3/1 days) in `app/(protected)/(partner)/clients/plan-review.tsx`.

### Day 5 - Stack Builder + AI Inputs
- [ ] Stack build inputs from markers + onboarding profile
- [ ] Wellness-only guardrails in generated recommendations
- [ ] Edge cases: no data, partial data, out-of-range heavy panel
- [ ] Confirm "reference range" and "optimal range" handling
- In progress: Added builder data-quality states (no data / partial / high-risk panel) and no-data build block in `app/(protected)/(partner)/clients/recommend-plan.tsx`.
- In progress: Client Stack empty-state now routes to actionable next steps for no-plan vs no-items states in `app/(protected)/(client)/stack.tsx`.
- In progress: Partner plan confirmation + send: `WellnessDisclaimer`, `PARTNER_PLAN_WELLNESS_COPY` / Pulse disclaimer in `lib/imulabPulse.ts`, notes placeholder/hint, and send confirmation alert in `recommend-plan.tsx` + `plan-review.tsx`.

### Day 6 - Shopify + Subscriptions
- [ ] Off-app cart handoff links
- [ ] Subscription create/manage path
- [ ] Error and fallback handling for checkout redirects
- [ ] Partner/client visibility of subscription state where required
- In progress: `PurchaseCarePlanResult.checkoutUrl` + mock handoff URL; client Plans screen opens in-app browser via `lib/openExternalCheckout.ts`, try/catch on purchase + open; subscribe CTA gated when any stack line is not `subscriptionEligible`; blood-test order reuses shared opener.
- In progress: `getProductOrdersForClient` + Plans screen **Your supplement orders** (mode, total, date, lines); purchase returns `orderId`; mock seed `productOrders` for demo clients; HTTP `GET /clients/:id/product-orders` contract for live backend.
- In progress: `getProductOrdersForPartnerClient` + partner **client results** “Supplement orders” card; HTTP `GET /partners/:partnerId/clients/:clientId/product-orders`; spec in `docs/PRODUCT_ORDERS_API.md`.

### Day 7 - Award-Level UI/UX Pass + Release Candidate
- [ ] Full visual pass across all in-scope screens
- [ ] Typography and contrast pass for accessibility/readability
- [ ] Interaction polish (spacing, hierarchy, consistency)
- [ ] Final regression pass on iOS and Android
- [ ] TestFlight candidate checklist complete
- In progress: Structured sweep doc `docs/QA_TESTFLIGHT_CHECKLIST.md` (role flows Days 1–6 + cross-cutting).
- In progress: Hybrid backend falls back to mock for `purchaseCarePlanProducts`, `getProductOrdersForClient`, `getProductOrdersForPartnerClient` when HTTP API returns errors (e.g. routes not deployed yet).
- In progress: Root `SafeAreaProvider`; native splash + `userInterfaceStyle` aligned to dark brand (`#0c0c0c`); scope creep list in `PARKING_LOT.md`.
- In progress: UX pass — `theme` surface hierarchy + `layout` / `lineHeight` / `letterSpacing`; `Card` + `ScreenScaffold` + floating tab bar + login; subtler press motion; `docs/DESIGN_UX_PRINCIPLES.md`.
- In progress: UX pass 2 — `expo-blur` **editorial** tab dock (`FloatingTabBarBackground` — light blur, hairline border), **sliding neutral pill** (`SlidingPillTabBar`), refreshed gold accent elsewhere in app, bezier `AnimatedEntrance`, shimmer `SkeletonBlock`, login CTA glow, card top highlight, nav title 17/600.
- In progress: Launch kit — `lib/support.ts`; error screen **Email support**; optional `@sentry/react-native` + `app.config.js` plugin when `SENTRY_ORG`/`SENTRY_PROJECT` set; docs: `HAPPY_PATH_DEMO_SCRIPT.md`, `EAS_PREVIEW_BUILD.md`, `APP_STORE_PRIVACY.md`, `SENTRY_SETUP.md`.

## Definition of Done (for TestFlight Candidate)
- [ ] All "IN" flows complete end-to-end
- [ ] No blocking runtime errors in console during normal flows
- [ ] Readability/contrast accepted on key screens
- [ ] Tabs/navigation only expose MVP flows
- [ ] Smoke tested on iOS and Android

