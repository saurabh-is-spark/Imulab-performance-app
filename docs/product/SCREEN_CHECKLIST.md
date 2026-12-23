# Screen checklist

Tracks every screen in the design and every existing screen without a new design. Updated 23 December 2026.

- `app-screens/NN` and `NN-Name` are in `output/home-screens-20261110/`.
- `journey N` is page N of the 41-screen journey, `output/app-marker-search-v6/source/pages.json`. Its content is redrawn in the `app-screens/` look.
- "Ready for review" means it was compared with its image in a browser at 390 x 780. It has not been checked on a phone.
- A screen is Done only when it meets the finish list in `ACTION_PLAN.md` and has been approved.

## Batch 1: entry, Home and tabs

| Screen | Source image | Route | Status |
|---|---|---|---|
| Launch | No new design | `AppLaunchScreen` | Ready for review |
| App lock | No new design | `/login` | Ready for review, Face ID needs a phone |
| Login | No new design | `/login` | Ready for review |
| Forgot password | No design | `/forgot-password` | Placeholder until Phase 4 |
| Signup | No new design | `/signup` | Ready for review, opens a demo member |
| Onboarding | No new design | `/onboarding` | Ready for review, health questions added |
| Home | app-screens/01 | `/` | Ready for review |
| Four tabs | app-screens/02 | `KnitTabBar` | Ready for review |
| You | No design | `/you` | Ready for review |
| Settings | No design | `/settings` | Ready for review, some rows not available yet |
| Health answers | No design | `/health-details` | Ready for review, wording needs sign-off |
| Profile and edit | No new design | `/profile`, `/profile-edit` | Ready for review |
| Privacy policy | No new design | `/privacy-policy` | Old look |
| Ask James | No new design | `/coach` | Old look |

## Batch 2: Biology and Search

| Screen | Source image | Route | Status |
|---|---|---|---|
| Biology hub | app-screens/02 | `/layer/biology` | Ready for review |
| Blood results | journey 10, 03-Blood | `/results` | First version, needs "to look at" summary |
| Lab order | No new design | `/order-blood-test` | Old look |
| Full report | No new design | `/panel/[id]` | Old look |
| All 65 markers | No design | Not built | To do |
| Marker detail | journey 11 | Not built | To do |
| Evidence and context | journey 12 | Not built | To do |
| Blood trends | journey 13 | Not built | To do |
| Nutrient pathways | journey 14 | Not built | To do |
| Genetic report | No design | `/not-available` | To do |
| Microbiome | No design | `/not-available` | To do |
| Retest | No new design | `/retest-calendar` | Old look |
| Search | journey 2 | `/search` | Placeholder only |
| Find a genetic result | journey 3 | Not built | To do |
| Genetic detail | journey 4 | Not built | To do |
| Look up a marker | journey 5 | Not built | To do |
| Wearable lookup | journey 6 | Not built | To do |
| No result | journey 7 | Not built | To do |
| Ask about a result | journey 8 | Not built | To do |

## Batch 3: Plan and Training

| Screen | Source image | Route | Status |
|---|---|---|---|
| Performance Plan | journey 31 | `/performance-plan` | First version |
| Evening check-in | No design | Not built | To do |
| Progress | journey 32 | Not built | To do |
| Sharing permissions | journey 33 | `/consent-center` | Old look |
| Share results and PDF | No new design | `/share-results` | Old look |
| Training hub | app-screens/05 | `/layer/training` | Simple list only |
| Today's session | journey 20 | Not built | To do |
| Session feedback | journey 21 | Not built | To do |
| Link a coach | No new design | `/link-partner` | Old look |
| Apparel and Fabian video | 06-Training | Not built | To do |

## Batch 4: Nutrition, Recovery and Mind

| Screen | Source image | Route | Status |
|---|---|---|---|
| Nutrition hub | app-screens/03 | `/layer/nutrition` | Simple list only |
| Nutrition plan | journey 23 | Not built | To do |
| Meals for the day | journey 24 | Not built | To do |
| Meal details | journey 25 | Not built | To do |
| Supplement plan | 04-Nutrition | `/stack` | Old look, becomes the automatic plan |
| Basket and subscription | No design | Not built | To do |
| Recovery hub | app-screens/06 | `/layer/recovery` | Simple list only |
| Last night | journey 16 | Not built | To do |
| HRV trend | journey 17 | Not built | To do |
| Connected devices | journey 18 | `/device-health` | Old look |
| Mind hub | app-screens/04 | `/layer/mind` | Simple list only |
| Meet Maya | journey 27 | Not built | To do |
| Practice player | journey 28 | Not built | To do |
| Plans and access | journey 29 | Not built | To do |
| Events and coaching | journey 30 | Not built | To do |

## Batch 5: Community and Booking

| Screen | Source image | Route | Status |
|---|---|---|---|
| Community hub | 09-Community | `/community` | Menu only |
| Athletes | app-screens/07 | Not built | To do |
| Athlete profile | app-screens/08 | Not built | To do |
| Coach page | app-screens/09 | Not built | To do |
| Board | 10-Board | Not built | To do |
| Forum | 13-Forum | Not built | To do |
| Centres | journey 36, 11-Centres | Not built | To do |
| Mobile centre | 12-Mobile | Not built | To do |
| Choose a service | journey 37 | Not built | To do |
| Choose a time | journey 38 | Not built | To do |
| Review and pay | journey 39 | Not built | To do |
| Booking confirmed | journey 40 | Not built | To do |
| Back in your plan | journey 41 | Not built | To do |

## Batch 6: Coach and Admin

| Screen | Source image | Route | Status |
|---|---|---|---|
| Coach business | app-screens/10, 08-Coach | Not built | To do |
| Clients and client view | journey 34 | `(partner)` | Old look |
| Plan proposal | journey 35 | `(partner)` | Old look |
| Centre staff availability | No design | Not built | To do |
| Super admin prices and rules | No design | Not built | To do |
| Admin revenue | 14-Admin | Not built | To do |
| Existing admin tools | No new design | `(admin)` | Old look |

Journey pages 1, 9, 15, 19, 22 and 26 are the older Home and layer hubs, replaced by `app-screens/01` to `06`.
