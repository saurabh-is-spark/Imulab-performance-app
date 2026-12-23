# IMULAB in simple English

This is an easy version of `IMULAB_FEATURE_REFERENCE.md`. It is written for new team members and interns. The original document is unchanged and has the full detail. If the two ever disagree, trust the original and the handover documents.

Important: this is a reading guide. It is not an approved specification.

## 1. How to read the labels

The repository mixes three different things. Do not confuse them.

| Label | What it means |
|---|---|
| DESIGN | Shown only in pictures and PDFs under `output/`. It is an idea with made-up data. It is not built. |
| CODE | Already exists in `imulab-client` or `imulab-backend` as code, test data or written specs. Some parts are more complete than others. |
| GATED | We cannot build or switch it on until someone approves it, a vendor answers our questions, or a ticket is accepted. |

All people, prices, centres, health ranges and offers in the designs are fake or draft. They are not real, approved facts.

## 2. What is IMULAB?

IMULAB is a health and performance app for athletes. It takes data from blood tests, genetic tests and wearables (such as a Garmin watch). It turns that data into a plan. It also connects athletes with coaches, experts, performance centres and a community.

There are three kinds of users:

- **Athlete or member**: the person using the plan.
- **Coach or partner**: a person who helps athletes.
- **Admin or business owner**: a person who runs the business.

### The five layers

The plan has five parts, called layers. In the design, each layer is a knitted "pebble" on the home screen. Tapping a pebble opens that layer.

| Layer | Colour | What it covers | Expert shown in design |
|---|---|---|---|
| Biology | Red | Blood, genetic and microbiome results | Dr Karan Rajan |
| Nutrition | Blue | Meals and supplements | To be announced |
| Mind | Sand and purple | Mental practice, such as visualisation | Maya Raichoora |
| Training | Olive and amber | Training sessions and coaches | Tom Okafor |
| Recovery | Charcoal and navy | Sleep, heart rate and device data | To be announced |

Look and feel: calm, simple, with real photos, and the Manrope font. The design brief asks for smooth, soft animation when layers open.

## 3. Home screen (DESIGN)

- IMULAB name at the top, a label "Your performance", and a search box that says "Search genes and markers".
- The five pebbles.
- A "Your Performance Plan" button at the bottom.
- Another set of designs adds a bottom menu: Home, Plan, Community and You.

## 4. Search (DESIGN, seven screens)

Search is on the home screen and at the top of every layer.

1. **Search entry**: finds genes, variants, marker names and other names for them. You can filter by Blood, Genetics and Wearables. General learning content is kept separate from the person's own results. Recent searches can be reopened.
2. **Genetic match**: example is the MTHFR C677T gene variant. It shows the report, the lab, the date and whether it has been reviewed yet.
3. **Genetic detail**: shows what the report found. It does not call it good or bad. It does not invent a nutrient level. It links to real measured blood values and lets the user ask the clinical team a question.
4. **Blood marker**: example is Vitamin D. It shows the value, the lab's normal range and a separate "performance" range.
5. **Wearable reading**: example is HRV (heart rate variability). It is compared to the person's own average over 28 days, on the same device. One reading never changes the plan on its own.
6. **No result**: says which reports were searched. A missing value is never shown as "normal".
7. **Ask about a result**: the user writes a short question and sends it with the report attached. The question does not change treatment, supplements or training.

Rules for search:

- Always show the type of result, where it came from (report or device), when it was measured, and whether it was reviewed.
- Use the units and normal range from the lab that did the test. Never use another lab's range.
- Keep the normal range and the performance range apart. A draft range must never trigger an automatic action.
- Do not mix gene variants, measured nutrients and general learning content.
- Search only covers records the user is allowed to see.
- If we build it: delay search slightly while typing, suggest fixes for typos, match exact variants, respect permissions, make buttons at least 44 points big, and give controls proper names for screen readers.

## 5. Biology layer

### Design

The Biology screen is titled "Biology with Dr Karan Rajan". It has three entries:

- **Blood**: for example "Performance Baseline, 65 markers".
- **Genetic**: for example "Report ready, 42 variants explained".
- **Microbiome**: for example "Kit posted, return by 20 November".

It also shows tasks (return the kit), a retest reminder, and a button to book a retest with a discount. There are many layout options (BIO-A to BIO-H and SYS-1 to SYS-4). The content is decided. The final layout is not.

**Blood results**

- A summary such as "62 in range, 3 to look at".
- Two kinds of range are shown on one bar: the "Lab range" (grey) and the "Performance" range (gold).
- Examples of items to look at: ferritin, vitamin D and folate. They are inside the lab range but below the performance target.
- A marker page shows both ranges and how strong the evidence is. Draft ranges are labelled as drafts.
- Trends compare tests taken in the same way over time.
- Active B12 and homocysteine have no performance range.
- The three draft performance ranges are vitamin D 90 to 120 nmol/L, ferritin 50 to 150 µg/L and folate 10 to 20 µg/L. They are examples only. They are not clinically proven targets for everyone.

### Code and gated

- The client has screens for results, panel detail, ordering a blood test, a retest calendar and sharing results.
- The backend has lab connectors, a way to bring lab data in, and a list of markers. It keeps the original values, units, ranges and flags and never overwrites them.
- Alderley is the main lab. Inuvi might come later. Acculabs is not a target.
- The Alderley connection is GATED. We are waiting on vendor answers (how the API key is sent, rules for test samples, charges, how callbacks are checked, how corrections are identified).

## 6. Nutrition layer

### Design

- Title: "Fuel built from your results". Four entries: Your plan, Iron-rich meals, Supplements, and Progress.
- Example plan: a vegetarian plan with four meals around an 18:00 training session, with more iron while ferritin is low.
- The user can open a meal, swap it, see ingredients and allergens, and add ingredients to a shopping list.
- Supplement subscriptions renew monthly and can be cancelled any time.

### Code and gated

- A care-plan flow exists. A partner drafts a plan from blood results, edits recommended tests and sends supplement advice. The athlete accepts, rejects or counters. Accepted plans can be bought once or as a subscription.
- There is a supplement catalogue (ESN) with fake data and fake commission splits.
- Automatic product recommendations are switched off because the mapping was unsafe.
- Saving the catalogue, checkout, the payment provider and supplier terms are GATED.

## 7. Mental fitness layer

### Design

- Title: "With Maya Raichoora". It offers daily visualisations, race preparation packs, 1:1 coaching and live events.
- A practice player has play, pause, 15 second back and forward, a transcript, and save to plan.
- Access levels: the current plan has an introduction and two practices. Daily adds the core library. Plus adds live online practice and replays. Packs, events and coaching are bought separately.

### Status

Maya's partnership, content, plan names, prices and events are only proposals. Nothing is agreed. In code there are only specs, types and fake test data. No working feature exists.

## 8. Training layer

### Design

- Overview: "Base build, week 3 of 8".
- Cards for: the coach (Tom Okafor), find a coach, invite a coach, plans, an adidas clothing test, a video from Fabian (Head of APEX), and today's session.
- Week view: days with a session type letter, today's session and the coach link.
- Session screen: time, effort, stages (warm-up, main part, cool-down), start and record.
- Feedback: an effort scale and a note about energy or pain, saved with the workout.
- The adidas card has claims such as "core temperature 0.4°C lower". This is example text only. It is not an approved claim.

## 9. Recovery layer

### Design

- Shows data from a device, for example a Garmin watch: Body Battery, Sleep score and HRV, plus resting heart rate and sleep time.
- A "Last night" screen shows sleep and HRV charts.
- The HRV trend compares each night to the person's own baseline. Missing nights stay empty. We never guess them.
- A connected devices screen shows connection state, last sync, and separate switches for sleep, heart rate, HRV and workouts.

### Code and gated

- Garmin is deliberately switched off. Fake "connected" messages were removed. Garmin approval is an outside dependency.
- There are 43 wearable test scenarios. All are blocked until a real device driver exists.
- A Garmin debug screen and a device health screen exist in the client.

## 10. Your Performance Plan, progress and sharing

### Design

- **Plan**: one daily view of training, food, mental practice, recovery and clinical follow-ups. Each item opens its layer. Booked appointments appear here.
- **Progress**: completed sessions, practices and check-ins.
- **Sharing**: separate switches for wearables, blood results and mental activity, for each coach. Buying a service never shares records automatically.

### Code

A consent centre, share results, link partner, coach and coach history screens exist. Linking a coach or sharing results needs clear GDPR consent. Sharing rules are written as 112 test fixtures. Nothing is saved on a server yet.

## 11. Coach features

### Design, athlete side

- The athlete can show a coach shared data: sessions done, energy and sleep. Blood follow-up stays with the clinical team.
- A coach can propose a plan change. The athlete sees the current and new session and can Accept or Reply. The old plan stays until the athlete accepts.

### Design, coach business

- Monthly income (example only), split into recurring and one-off.
- What was sold: coaching plans, digital programmes, nutrition plans, supplements and mental fitness referrals.
- Stats: number of clients, followers, rating and a personal discount code.

### Code (partner role)

Screens for dashboard, clients, client results, recommend plan, plan review, products, retest alerts and settings. Fake clients and tasks were removed.

## 12. Community, athletes, events, centres and forum (DESIGN)

- **Community home**: top coaches of the month, with followers, rating and a main product. Links to the community board and forum. Following a coach adds their sessions to your plan.
- **Our athletes**: athlete bios, sponsors and products with a personal code (example JESS10). Athletes earn a referral fee when someone uses their code.
- **Community board**: meet-ups with RSVP and places left.
- **Forum**: tabs for All, Bloods, Training and Meet-ups. Posts have likes and replies.
- **Performance centres**: six sites plus a mobile centre, with a "nearest to you" line and booking.
- **Mobile centre**: blood draw, heat and altitude chamber, and body composition scan.

### Booking flow (five screens)

1. Find a centre.
2. Choose a service (price is visible).
3. Choose a day and time in the centre's local time zone.
4. Review and pay. The button clearly says it books and pays.
5. Confirmation with a reference, directions, calendar, reschedule and cancel. The booking then shows in the plan.

Prices, availability and terms are examples. Payments are not enabled.

## 13. Business and admin (DESIGN)

- An admin revenue dashboard with fake numbers: total revenue, subscription versus one-off, and a 12 month chart.
- Revenue by line: subscriptions, blood tests, coaching, programmes, nutrition, genetics, supplements, mental fitness and apparel.
- Tabs: Overview, By line, Centres and Coaches. This is an internal finance view.

Code for the admin role: dashboard, assign client to partner, payouts, wearables and email broadcast screens.

## 14. Rules that apply everywhere

These rules appear across the designs. Follow them.

1. **Be honest about data.** Show the date, source and review status of every result. A missing result is never "normal".
2. **Two ranges, never merged.** The lab range and the performance range stay separate.
3. **Genes are findings, not scores.** Do not call them diagnoses. One finding must not trigger a supplement or training advice.
4. **The member controls sharing.** They choose per category and per coach. Buying something does not mean consent.
5. **One reading never rewrites a plan.**
6. **Draft ranges, clothing claims and partner offers need clinical and rights approval** before they go live.

## 15. Roles, login and security (CODE)

- Roles are `client`, `partner` and `admin`. Screens are locked by role.
- Login and signup screens exist. The app can lock with Face ID or a passcode, and locks again when you leave the app.
- The backend has three modes: `mock` (default), `http` and `hybrid`.
- Tech stack: Expo SDK 54, React Native 0.81, TypeScript, Node API, Supabase Auth, PostgreSQL and object storage.
- Security and business rules belong in the API, not in the phone app.

## 16. Where are we now?

| Area | State |
|---|---|
| Designs (41 screens, home, biology options) | Delivered as pictures only. Search screens not formally accepted. |
| Core safety, saving data, secure transport | Accepted locally. CORE-03 overall is still open. |
| Supabase login, refresh and logout | Accepted for a limited managed scope. |
| App session on a local setup | Accepted using fake transport. |
| App session proven on a real managed setup (CORE-05) | Not accepted. The last staging run failed at DNS. The next run is waiting for permission. |
| CORE-06 (policy and revocation), CORE-07 (client transport), CORE-08 (server profile) | Not started, or waiting on earlier work. |
| FE-02 and FE-03 (client work) | FE-02 is on hold until CORE-07 is accepted. |
| Coach, wearable, shop, expert and mental specs | Written specs and test data only. |
| Real lab, Garmin, payments, expert content | Waiting for outside approval. |
| Security gate | Not passed. |

## 17. The one goal that matters now

The next product checkpoint is a simple journey on a real phone:

1. An invited test athlete signs in.
2. They save their profile to the server.
3. They close and reopen the app and still see the profile.
4. They log out.
5. A second account is denied access to that profile.

Everything else in this document is future work. Tests that run only on a laptop, and static designs, do not prove this journey.

## 18. Where to find more

- Images: `output/home-screens-20261110/`. Folders called `superseded-first-draft` and `superseded-second-draft` are old drafts. Do not use them.
- Search journey text: `output/app-marker-search-v6/source/pages.json` and `output/app-marker-search-v6/README.md`.
- Handover: `docs/claude-handover/MASTER_HANDOVER.md` and `docs/claude-handover/agents/`.
- Milestone map: `docs/technical-lead/sprint/ATHLETE_JOURNEY_MILESTONE.md`.
- Client README: `imulab-client/README.md`.

## Small glossary

- **Marker**: one measured value from a blood test, such as vitamin D.
- **Variant**: a specific difference in a gene, such as MTHFR C677T.
- **HRV**: heart rate variability. A measure often used to judge recovery.
- **Ferritin**: a blood marker for stored iron.
- **Layer**: one of the five parts of the plan.
- **Mock**: fake data or a fake service used for building and testing.
- **Gated**: blocked until an approval or answer arrives.
- **Fixture**: fake test data stored in the repository.
