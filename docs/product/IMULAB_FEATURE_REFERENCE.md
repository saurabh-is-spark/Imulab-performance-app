# IMULAB feature reference

Working reference compiled on 18 December 2026 from the design images under `output/`, the 41-screen journey source (`output/app-marker-search-v6/source/pages.json`), the `docs/claude-handover/` pack and the client README. It is a reading aid, not an approved specification.

## How to read this document

Three things are mixed together in the repository and must not be confused.

| Label | Meaning |
|---|---|
| DESIGN | Shown in the PDFs and PNGs under `output/`. A product concept with fictional data. Not built. |
| CODE | Exists in `imulab-client` or `imulab-backend` as working code, fixtures or specifications. Maturity varies. |
| GATED | Needs an external approval, vendor answer or accepted ticket before it can be built or enabled. |

All members, prices, centres, ranges and offers in the design images are fictional or draft. The handover says they are not approved production facts. The only milestone in progress is the phone journey in section 15.

## 1. Product idea

IMULAB is a performance and health app for athletes. It turns lab, genetic and wearable data into a plan across five layers. It also connects athletes to coaches, experts, performance centres and a community. Three kinds of user exist: the athlete or member, the coach or partner, and the admin or business owner.

Visual identity: a stack of five knitted "pebbles", one per layer. Each layer opens into its own coloured fabric interior with dark reading surfaces and tinted rounded buttons (Manrope font). The brief asks for tactile accordion-like motion. Biology uses red. The tone is editorial and restrained, with human photography.

| Layer | Colour | Lead shown in design |
|---|---|---|
| Biology | Red | Dr Karan Rajan, surgeon, educator and author |
| Nutrition | Blue (home), olive-green interior | "Nutrition lead", to be announced |
| Mind | Sand (home), purple interior | Maya Raichoora, visualisation coach and author of Visualise |
| Training | Olive (home), amber interior | Tom Okafor, running coach. Fabian, Head of APEX, appears as a video word |
| Recovery | Charcoal (home), navy interior | "Recovery lead", to be announced |

## 2. Home (DESIGN)

- The IMULAB wordmark, a header label "Your performance" and a search field: "Search genes and markers".
- The five-pebble sculpture. Tapping a pebble, its icon or its label opens that layer.
- A "Your Performance Plan" button at the bottom.
- The app-screens set adds a bottom navigation of Home, Plan, Community and You.

## 3. Search (DESIGN, seven screens)

Search sits on Home and in the header of every layer.

1. Search entry. It matches gene names, variants, rsIDs, marker names and recognised aliases. It filters personal results by Blood, Genetics and Wearables. General educational material is kept separate. Recent searches reopen results.
2. Genetic match. Example is MTHFR C677T with a C/T genotype. It shows the report, laboratory, date and pending-interpretation status.
3. Genetic detail. The reported finding has no good or bad score and no invented nutrient level. It links to measured folate, active B12 and homocysteine, and offers a question to the clinical team.
4. Blood marker lookup. Vitamin D also matches "25-OH vitamin D". It shows the value, the lab range and the draft performance comparison separately.
5. Wearable lookup. The latest HRV is compared to the member's own 28-day baseline on the same device. It returns the user to an agreed action, such as an evening check-in. It never rewrites the plan from one reading.
6. No result. It says which linked reports were searched. A missing value is never shown as normal.
7. Ask about a result. The user edits a short question, sees the recipient and the attached report, then sends. The question does not change treatment, supplements or training.

Development rules recorded for search:
- Always show result type, source report or device, measurement date (not import date) and review status.
- Use the source lab's units and reference range. Never reuse another lab's range.
- Keep the standard range and the performance comparison separate. A draft range must not trigger an automatic action.
- Do not mix genetic variants, measured nutrients, methylation and educational content.
- A personal search covers only authorised linked records.
- Needs, if built: debounced matching, typo suggestions, exact variant identity, permission-aware indexing, 44-point touch targets and accessible names.

## 4. Biology layer

### Overview (DESIGN)
Header "Biology with Dr Karan Rajan". A short note says he explains what each result means, which ranges have athlete evidence and what to do next. Three entries:
- Blood: "Performance Baseline, 65 markers, 12 November" (other variants show 12 October).
- Genetic: "Report ready, 42 variants explained".
- Microbiome: "Kit posted, return by 20 November".

Below these are an outstanding-task line (return the microbiome kit), a retest reminder ("Blood retest due 12 February") and a "Book your retest now and save 15%" button. A learning card, "Why your lab range and your performance range differ" (6 min, Dr Karan), appears in one variant.

Eight layout options (BIO-A to BIO-H) and four "system" variants (SYS-1 to SYS-4) explore the same content. Examples are a full-bleed portrait, a tile row, a dotted-leader list, a "Meet Dr Karan" intro and a "Read by" card. The chosen layout is `app-screens/02-Biology.png`. Dr Karan is an educator and a GP reviews results, so do not use "Read by Dr Karan".

### Blood results (DESIGN)
- Summary: 62 in range, 3 to look at. A legend separates "Lab range" (grey) from "Performance" (gold).
- "To look at" cards, each with a position marker on a dual-band bar:
  - Ferritin 38 µg/L. In the lab range, below the performance target of 50 to 150.
  - Vitamin D 74 nmol/L. Target 90 to 120.
  - Folate 7.8 µg/L. Target 10 to 20.
- "All 65 markers" opens the full list.
- Marker detail shows both ranges and evidence status. Draft examples are labelled apart from approved guidance and carry the intended population and context.
- Trends compare like-for-like measurements over time. Ferritin falling from 49 to 24 µg/L is the example. Lower limits are plotted and full intervals listed. The user can save a clinical follow-up to the plan.
- Nutrient pathways (concept): active B12, folate and homocysteine keep their own values, units and references. A genetic variant is never presented as a nutrient level or a methylation score.
- Active B12 and homocysteine receive no performance interval. Homocysteine is suspended, so hide it in the app even though the image shows it.
- The three draft performance intervals are vitamin D 90 to 120 nmol/L, ferritin 50 to 150 µg/L and folate 10 to 20 µg/L. They are authorised draft examples, not clinically validated universal targets.

### What exists in code (CODE)
- Client screens for results, panel detail, order blood test, retest calendar, and share results.
- Backend lab adapters, canonical ingestion and a marker catalogue. Source values, units, ranges and flags are preserved without overwriting.
- Alderley is the primary laboratory. Inuvi is a possible later connector. Acculabs is not a live target. The Alderley connection has its API-key header confirmed and has accepted two synthetic orders. It is still GATED on the remaining vendor answers (charges, callback authentication, correction identity).

## 5. Nutrition layer

DESIGN:
- Overview "Fuel built from your results" with a nutrition lead (to be announced) and four entries: Your plan (4 meals, training at 18:00, iron 18 mg), Iron-rich meals (ferritin 38, target 50 to 150, 4 a week), Supplements (iron, vitamin D, omega 3, shop or subscribe) and Progress (ferritin 29 to 38 in eight weeks).
- Footnote: supplement subscriptions renew monthly and can be cancelled any time. Main button: "Open today's meals".
- Plan page: vegetarian, base build. "Four meals around your 18:00 session. Iron-rich choices while ferritin is low." Includes today's meals (breakfast, lunch, dinner, session snack) and "Book a nutrition consultation".
- Meals for the day: open a meal, swap it, add ingredients to a shopping list.
- Meal detail: ingredients with quantities per serving, allergens, swap or add to list.

CODE and GATED:
- A care-plan flow exists: a partner drafts from panel results, edits recommended tests, adds comments and sends supplement recommendations. The client accepts, rejects or counters. Accepted plans support one-off or subscription purchase.
- ESN supplement catalogue (GBP display, mock live sync, mock commission 20% ESN offer, 5% partner, 15% platform).
- Automatic product recommendations are suppressed centrally because the mapping was unsafe. Catalogue persistence, checkout, processor and supplier terms are GATED.

## 6. Mental fitness layer

DESIGN:
- Overview "With Maya Raichoora": individual coaching, live events and team programmes. Entries are Daily visualisations, Prepare for a race (race-day and goal packs, one-off), 1:1 with Maya (apply for coaching) and Live events (next 14 December, London). Main button: "Start today's practice".
- "Join Maya" screen with biography and current plan inclusions (for example "Find your focus", guided visualisation, 6 min).
- Practice player: play, pause, 15-second back and forward, transcript, and save to the plan.
- Plans and access: the current plan includes an introduction and two practices. Daily adds the core library. Plus adds live online practice and replays. Packs, in-person events and coaching are separate purchases.
- Events and coaching: race-day packs, live events with dates and tickets when confirmed, 1:1 application and centre-based sessions.

Status: Maya's partnership, content, plan names, access tiers, events and the Maya-trained centre coach are proposals, subject to agreement. CODE holds specifications, types and synthetic fixtures for mental performance content and expert booking (versioned content, permissions, daylight-saving handling, approval, capacity, cancellation, waitlists). No runtime exists.

## 7. Training layer

DESIGN:
- Overview "Base build, week 3 of 8". Cards for the coach (Tom Okafor, next session Thu 07:00 at Raynes Park), Find a coach, Send coach invite, Plans, an adidas apparel test, a video "A word from Fabian, Head of APEX" and Today's session (tempo run, 6 x 1 km, 18:00).
- Apparel card: "Adizero heat set in the chamber, 12 members at 32°C, core temperature 0.4°C lower, sweat loss down 6% against the control kit", with "See how it fared" and "Shop now". Source note says chamber findings are from the Raynes Park trial. This is example content and not an approved claim.
- Training week view: a day strip (M to S with session type letters), today's session, coach link, apparel and the Fabian video.
- Session screen: time, effort, stages (warm-up, main, cool-down), start and record.
- Session feedback: a 1 to 5 effort scale, a note about energy or discomfort, saved against the workout.

## 8. Recovery layer

DESIGN:
- Overview "Garmin Forerunner 965, synced 06:40". Rings for Body Battery 78, Sleep score 84 and HRV 64 ms (balanced). "Training readiness: high." Also resting heart rate 49 bpm (usual 51) and sleep 7h 12m (28-day average 7h 05m). Connected devices: Garmin Forerunner 965 and Oura Ring. Button "Explore trends".
- "Last night" screen: sleep bar chart for 4 to 10 Nov, nightly HRV and Body Battery.
- HRV trend: nightly RMSSD in ms against a personal baseline. Missing nights stay empty and are never estimated. The user chooses whether to share with the coach.
- Connected devices: connection state, last sync, and separate switches for sleep, heart rate, HRV and workouts, with change or disconnect.

CODE and GATED:
- Garmin is deliberately unavailable. Fake authorisation success and unrestricted callbacks were removed, and onboarding no longer claims a connection. Garmin partner approval and protocol are an external dependency.
- WEAR has 43 provider-neutral specification scenarios, all blocked until a driver exists. A Garmin debug screen and device-health screen exist in the client.

## 9. Your Performance Plan, progress and sharing

DESIGN:
- Plan: one daily view of training, food, mental practice, recovery and clinical follow-ups. Each item opens its layer. Booked appointments appear here. Centres can be booked from the plan.
- Progress: completed sessions, practices and check-ins. A permissions shortcut sits on the page.
- Sharing permissions: independent switches for wearables, blood results and mental activity per coach. The named coach is shown. Buying a service never shares records automatically.

CODE: consent centre, share-results, link-partner, coach and coach-history screens exist. Linking a practitioner or sharing results needs explicit GDPR consent. Coach sharing, revocation and plan specifications are frozen as 112 fixtures. They have no runtime persistence yet.

## 10. Coach features

DESIGN (athlete side):
- Coach view of shared data: sessions completed, energy and sleep side by side. Blood follow-up stays with the clinical team.
- Plan-change proposal: current versus proposed session, a personal message, and Accept or Reply. The existing plan stays active until the athlete accepts.

DESIGN (coach business, "You" tab and coach home):
- Income for the month (example £5,420, up 18%), split recurring £3,160 and one-off £2,260 with a 12-month bar chart.
- What you sold: coaching plans (24 clients, recurring), digital programmes (Base build, 61 sold), nutrition plans, partner-store supplements and mental fitness referrals to Maya.
- Stats line: 24 clients, 862 followers, rating 4.8, and a code (TOM10). Button "Manage clients and products".

CODE (partner role): dashboard, clients roster, client results, recommend plan, plan review, products, retest alerts and settings screens. COACH-01 removed fabricated clients, tasks and email-based avatars.

## 11. Community, athletes, events, centres and forum (DESIGN)

- Community home: "Top coaches this month" (Leila Brooks strength, Tom Okafor running, Jess Patel triathlon) with followers, members, rating and a flagship product with price. It also links to the Community board and Forum. Following a coach brings their products and sessions into the plan.
- Our athletes: bios, socials, sponsors and products with a personal code (for example JESS10, TOM10). Athletes earn a referral fee on orders made with their code. A "Become an IMULAB athlete" button is present.
- Athlete profile (Jess Patel): triathlete, ferritin story, Instagram, Strava, YouTube, sponsors (adidas, Garmin, David Lloyd) and products with the code applied (Performance Baseline £85.50 against £95, adidas heat set £108 against £120).
- Community board: a quarterly meet-up (Sat 6 December, David Lloyd Raynes Park, mobile centre on site, members 5k, DJ, chamber demo), a spring meet-up in Blackburn, a second chamber trial. RSVP button "I'm in, save my place" with a places-left count.
- Forum: tabs All, Bloods, Training and Meet-ups. Posts from members, coaches and Dr Karan with likes and replies. A "Post to the group" button.
- Performance centres: six sites plus a mobile centre (Blackburn flagship with SIS, The O2 London, University of Edinburgh, West Calder, Inverness, Mobile Performance Centre). A "nearest to you" line and "Book a session".
- Mobile centre: blood draw, environmental chamber (heat and altitude, 45 min with adidas) and body composition scan, with slot selection and a club rate for members.

### Booking flow (DESIGN, five screens)
1. Find a centre. 2. Choose a service (blood testing, nutrition, mental coaching, assessments, price visible). 3. Choose a day and time in the centre's local time zone. 4. Review and pay, with a button that states it books and pays. 5. Confirmation with reference, directions, collection instructions, calendar, reschedule and cancel. The booking then appears in the plan. Prices, availability and terms are examples and need commercial and operational approval. Payments are not enabled.

## 12. Business and admin (DESIGN)

- Admin revenue dashboard for November 2026: incoming revenue £148,620 (up 14%, 2,140 paying members), subscription £81,400 (55%) and one-off £67,220 (45%), plus a 12-month chart.
- By line: client subscriptions, blood testing, coach subscriptions, digital programmes, nutrition plans, genetic testing, supplements (subscription and one-off), mental fitness add-ons and retail apparel. Each shows type, amount, share and change on October.
- Commentary such as "Blood testing up 31%", "adidas heat set sold 211 units in the first week" and "microbiome launches January".
- Tabs: Overview, By line, Centres, Coaches. Button "Open finance view". Marked as an internal finance view.

CODE (admin role): dashboard, assign client to partner, payouts, wearables and email broadcast screens.

## 13. Cross-cutting rules visible in the design

- Honest data: show the date, source and review status of every result. A missing result is never normal.
- Two ranges, never merged: lab reference and performance comparison.
- Genetics are reported as findings, not scores or diagnoses. No supplement or training recommendation comes from one finding.
- The member controls sharing per category and per coach. Purchase does not imply consent.
- One reading never silently rewrites a plan.
- Draft performance ranges, apparel claims and partner offers need clinical and rights approval.

## 14. Roles, auth and security (CODE)

- Roles `client`, `partner`, `admin`, with Expo Router role-gated layouts. Panel reads are ownership-aware.
- Login and signup screens, secure launch with Face ID or passcode, session re-lock when leaving the foreground.
- Backend modes `mock` (default), `http` and `hybrid`.
- Stack: Expo SDK 58, React Native 0.88, TypeScript. The existing Node API and Supabase sign-in are being replaced by our own Express API and login, with PostgreSQL in Docker (see `ACTION_PLAN.md`). Authorisation and domain rules belong in the API.

## 15. Delivery status

| Area | State |
|---|---|
| Design pack (41 search and app screens, home screens, biology options) | Delivered as static concepts. Search screens not formally accepted. |
| Core safeguards, transactional persistence, transport hardening | Accepted locally. CORE-03 overall still open. |
| Supabase provider login, refresh, logout | Accepted at bounded managed scope. |
| Local application-session composition | Accepted with synthetic transport. |
| Managed application-session proof (CORE-05) | Not accepted. Last staging run failed at DNS. Next run held for permission. |
| CORE-06 policy and revocation, CORE-07 client transport, CORE-08 server profile | Not started or pending prerequisites. |
| FE-02 and FE-03 client work | Superseded by our own login, `ACTION_PLAN.md` Phase 4. |
| Coach, wearable, commerce, expert, mental specs | Specifications and fixtures only. No persistence or vendor integration. |
| Live lab, Garmin, payments, expert content | Gated on external approvals. |
| Security gate | Not passed (historic 13 pass, 45 fail, 300 blocked). |

Next product checkpoint: an invited synthetic athlete signs in on a phone, saves a profile to the server, closes and reopens the app and sees it, logs out, and a second account is denied.

## 16. Source index

- Images: `output/home-screens-20261110/` (01 to 14, `app-screens/`, `biology-options/`, `biology-system/`). `superseded-first-draft/` and `superseded-second-draft/` are earlier drafts and were not used as the current reference.
- Journey text: `output/app-marker-search-v6/source/pages.json`, `output/app-marker-search-v6/README.md`.
- Handover: `docs/claude-handover/MASTER_HANDOVER.md` and `docs/claude-handover/agents/`.
- Milestone map: `docs/technical-lead/sprint/ATHLETE_JOURNEY_MILESTONE.md`.
- Client README: `imulab-client/README.md`.

## 17. Additions and corrections, 23 December 2026

Found by comparing this document with every current image.

- Look: `app-screens/` is the chosen look. Layer order is Biology, Nutrition, Mind, Training, Recovery.
- Tabs: Home, Plan, Community, You. Mind also has its own Practice, Explore, Live and Centre tabs.
- Content missing above: Search "Learn" tab, evening check-in, "Why this plan?", habits and routine pages, online consultations, and coach client tabs (Overview, Evidence, Plan, Check-ins).
- Drawn for wide screens only, so they need phone layouts: coach client view, plan proposal, admin revenue.
- Sample values differ between images (vitamin D 74 or 65, HRV 64 or 48). Use one fictional member, Alex Morgan.
- Buttons with no designed destination: all 65 markers, full genetic report, microbiome, supplement shop and basket, meal swap, shopping list, coach finder and invite, event detail, forum thread and composer, athlete application, settings.
- Existing features with no new design, to restyle and keep: login, signup, onboarding, app lock, consent centre, Ask James, supplement stack, order test, retest calendar, PDF export.
- Dr Karan's photo came from the web. Show initials until its rights are cleared.
