# IMULAB action plan

Started 23 December 2026. Tick an item only when it has been checked, not when the code is written.
Screen-by-screen tracking lives in `SCREEN_CHECKLIST.md`. Feature detail lives in `IMULAB_FEATURE_REFERENCE.md`.

## Decisions

| Topic | Decision |
|---|---|
| Look | `output/home-screens-20261110/app-screens/`. The 41 journey screens supply content and flow, redrawn in that look. |
| Search | On Home and in every layer header. |
| Layer colours | Follow the `app-screens/` images exactly. |
| Performance ranges | Shown beside the lab range, marked "Draft, clinical review pending". Never merged with it and never used to trigger advice. |
| Backend | Our own TypeScript and Express API in `imulab-api/`. Supabase is removed. |
| Database | PostgreSQL, run through Docker. |
| Database library | Drizzle, with SQL migrations kept in the repository. |
| Centre booking | Staff at each centre enter hours, services and availability. Blackburn only at first. |
| Prices | One fixed price per service for every day and time. Only a super admin can change them. |
| Payments | Stripe, for bookings, one-off baskets and supplement subscriptions. Test mode until going live is approved. |
| Supplement plans | Built automatically from client answers and blood results using approved rules, with a basket to buy once or subscribe. |
| Order of work | Design and functionality on demo data first, then the backend. |

## Phase 0: set up

- [x] Create the task branch `task/mobile-design-foundation`.
- [x] Write this action plan.
- [x] Record the backend decision in `CLAUDE.md`, replacing "Supabase selected".
- [x] Create `SCREEN_CHECKLIST.md` with every screen, its source image and its route.
- [x] Correct `IMULAB_FEATURE_REFERENCE.md` where the images or newer records disagree with it.

## Phase 1: design foundation

- [x] Copy the knit screens from `codex/claude-iphone-build-20261210` (IMULABUK repository, read only).
- [x] Move its imports to Expo SDK 58 and keep our SDK 58 edits.
- [x] Run its tests, lint and typecheck.
- [x] Set the design tokens: Manrope, colours, sizes, spacing.
- [x] Build the shared parts: layer frame, header with Search, rows, cards, buttons, four-tab bar, range bar.
- [ ] Build the later shared parts when a screen first needs them: charts, rings, player, booking steps.
- [x] Update Home and the Biology hub to the chosen look.
- [ ] **Review point:** compare Home and Biology with the design.

## Phase 2: screens on demo data

Each batch is reviewed on a phone before the next one starts.

- [ ] **Batch 1:** launch, login, signup, onboarding, app lock, Home, four tabs, You and settings.
  - [x] Built and checked in a browser at 390 x 780.
  - [x] Health questions added to setup: allergies, medicines, pregnancy, conditions.
  - [ ] Checked on a phone, including Face ID, passcode and the keyboard.
  - [ ] Approved.
- [ ] **Batch 2, Biology and Search:** hub, blood results, lab order, all 65 markers, marker detail, evidence, trend, nutrient pathways, genetics, microbiome, retest, seven search screens.
- [ ] **Batch 3, Plan and Training:** daily plan, evening check-in, progress, sharing, training week, session, feedback, coach, apparel, Fabian video.
- [ ] **Batch 4, Nutrition, Recovery and Mind:** nutrition plan, meals, recipe, supplement plan, basket and subscription, last night, HRV trend, devices, Maya, practice player, access, events.
- [ ] **Batch 5, Community and Booking:** coaches, athletes, athlete profile, board, forum, Blackburn centre, mobile centre, five booking steps, booked plan.
- [ ] **Batch 6, Coach and Admin:** coach business, clients, client view, plan proposal, centre staff availability, super admin prices and supplement rules, admin revenue, existing admin tools.

A screen is done when:

- it matches its source image at 390 x 780, and holds up on a small Android phone and an iPhone;
- every button works or says "Not available yet";
- loading, empty, error and offline states exist, plus awaiting review where results are shown;
- it has screen-reader labels, 44-point touch targets, large-text support and reduced motion;
- lint and typecheck pass.

## Phase 3: backend base

Can start once Batch 1 is approved.

- [ ] Create `imulab-api/` with Express and strict TypeScript.
- [ ] Add `docker-compose.yml` for PostgreSQL, with a named volume, a health check and a separate test database.
- [ ] Keep database passwords in a git-ignored `.env`, with a safe `.env.example`.
- [ ] Add Drizzle, the first migration and a synthetic seed.
- [ ] Add config checks, one error format, request checks with Zod, rate limits, and logs without health data.
- [ ] Require login on every route unless it is marked public.
- [ ] Set up unit tests and API tests against the test database.

Structure:

```text
imulab-api/src/
  app.ts            builds the Express app
  server.ts         starts it
  container.ts      wires classes together
  config/  database/  middleware/  shared/
  modules/<feature>/
    <feature>.routes.ts      paths and middleware
    <feature>.controller.ts  HTTP only
    <feature>.service.ts     business rules
    <feature>.repository.ts  database only
    <feature>.schemas.ts     request and response shapes
    <feature>.types.ts       interfaces
```

Clean code rules:

- Each class has one job. Services depend on interfaces passed in through the constructor.
- Controllers never touch the database. Repositories never hold business rules.
- Use a pattern only where it solves a real problem: Adapter for labs, wearables, email and payments; Strategy for range rules; State for orders, plans and bookings.
- No `any`, no global state, no copied logic between features.

## Phase 4: login and first real journey

- [ ] Tables: `users`, `credentials`, `sessions`, `invites`, `password_resets`.
- [ ] Routes: register by invite, login, refresh, logout, me, forgot password, reset password.
- [ ] Argon2id password hashing, 15-minute access tokens, single-use refresh tokens stored hashed.
- [ ] Reusing an old refresh token ends that session.
- [ ] Sign-in limits per account and per address. Replies never reveal whether an email exists.
- [ ] The server sets roles. The app never chooses them.
- [ ] Profile API with version checks, so an old save cannot overwrite a newer one.
- [ ] Switch the app to our API and delete both Supabase settings.
- [ ] **Milestone on a physical phone:** sign in, save profile, close and reopen and see it, log out, second account denied.

## Phase 5: connect each feature

Each one gets a migration, access rules, API and tests before its screens leave demo data.

- [ ] Blood results and lab orders, moved from `imulab-backend/` with their tests
- [ ] Centres, availability and booking, with the database blocking double booking
- [ ] Stripe payments, confirmed only by Stripe's signed message to our server
- [ ] Product catalogue, supplement rules, plans and subscriptions
- [ ] Search
- [ ] Plan and check-ins
- [ ] Sharing and coach
- [ ] Training
- [ ] Nutrition
- [ ] Recovery
- [ ] Mind
- [ ] Community
- [ ] Admin
- [ ] Remove `imulab-backend/` once nothing uses it

## Blocked until someone outside engineering decides

- **Clinical sign-off:** performance ranges and any health wording shown to real members.
- **Partners and rights:** Garmin access, and Maya, Dr Karan, adidas and David Lloyd content and photos.
- **Commercial:** payments, prices, supplement catalogue and centre availability.
- **Infrastructure:** hosting for the API and PostgreSQL, backups, and an email provider for invites and resets.
- **Security:** an independent review of our login before real members use it.

## Waiting for the client's answers

- Where biomarker and genetic marker data comes from. The admin screens in this repo hold none.
- Which company supplies the supplements, and who ships the orders.
- Who signs off the supplement rules, doses and health question wording.
- Blackburn services, prices, opening hours and cancellation terms.
- Updated privacy notice wording covering allergies, medicines, pregnancy and health conditions.

## Risks to watch

- Our own login and database mean we now own password safety, backups and recovery.
- Health answers stay on the device until our own profile API stores them. A missing answer is never treated as "none".
- Draft performance ranges and single genetic findings never trigger a supplement.
- Use one fictional member, Alex Morgan, everywhere. The design images disagree on sample values.
- The IMULABUK repository is read only for us. Never push to it.
- The existing Supabase staging project stays untouched. Closing it is a separate decision.
