# Performance Baseline results: ten display concepts

2 November 2026. Design exploration only. No runtime, contract or catalogue change. Nothing here is an approved product fact.

## Product intent (from the user)

One comprehensive baseline blood test, "Performance Baseline". From that single draw, any marker outside the standard range, or outside an evidence-based performance range IMULAB will define, is flagged for retest in 8 to 10 weeks. The display should read as high tech, clean and minimal editorial.

## Where the concepts are

Design canvas (private to the owner until shared): https://claude.ai/artifact/K77gCdrwy8eUTAmLx1ZgC4

Fifteen phone artboards, 390 by 844, in the knit biology palette (dark #0f0807 and panels #221816, cream text #F6F3EC, line #917971, accent #FF5049 for outside standard, amber #DFCBA6 for outside performance, Manrope). All of them use the same illustrative data set so they can be compared like for like: 66 markers, 2 outside the standard range (ferritin, LDL), 3 outside the performance range (vitamin D, hsCRP, folate), 5 to retest.

| No. | Concept | What it emphasises |
| --- | --- | --- |
| 01 | Baseline verdict | One headline sentence, three counts, the five flagged markers, one retest action |
| 02 | Two-range bands | Each marker as a dot on a track showing the standard band and the narrower performance band |
| 03 | Retest plan | Pale screen: the 8 to 10 week window as dates, a timeline, one card per marker with baseline and target |
| 04 | Systems map | Ten body systems, every marker a square; flagged systems outlined |
| 05 | One marker | Deep dive: large value, both ranges, distance to performance, plain explanation, related markers |
| 06 | Editorial report | Cream print-style page with a headline, a short paragraph and a flagged list |
| 07 | Radial map | One ring per system; the shape of the whole baseline at a glance |
| 08 | Trajectory | Baseline to retest for one marker, with the two bands as shaded zones |
| 09 | Data sheet | Dense tabular view of every marker against both ranges, filterable |
| 10 | Priority stack | Ranked: two to act on, three to watch, the rest collapsed |

Journey boards added 3 November, showing the levels an athlete moves through:

| No. | Level | What it shows |
| --- | --- | --- |
| 15 | Before results | Lock-free waiting state: kit collected, received, analysing, review, ready; and what they will see |
| 11 | Notification | Lock-screen push: "Your Performance Baseline is ready", count to look at first |
| 12 | Home, results ready | Pale home screen with the dark results card: verdict line, proportion bar, three counts, retest and practitioner tiles, timeline |
| 13 | Panel overview | The panel they had, one row per system with a coloured ring saying what to expect before tapping in |
| 14 | System level | One system (iron): a sentence on the pattern, every marker on a two-range track, flagged one first |
| 05 | Marker level | Existing deep dive for one marker |

## Revised 4 November

After the evidence handover of 4 November (`PERFORMANCE_BASELINE_INTERPRETATION_PROPOSAL_20261104.md`) every board was revised: the laboratory range is the primary band with the laboratory's flag; an IMULAB interpretation appears only where a rule exists and is typed (athlete review, nutrient adequacy, cardiovascular target, clinical threshold); counts read "outside laboratory range" and "IMULAB review threshold"; the illustrative flagged set is ferritin (below lab range and the AIS athlete review threshold), LDL (above lab range; cardiovascular target needs a risk assessment), vitamin D (25 to 50 potentially insufficient) and active B12 (25 to 70 indeterminate under NICE). The 50 to 150, 75 to 125 and 6 to 20 bands are gone. The retest view shows a practitioner-set plan with 8 to 10 weeks as a proposal for iron and vitamin D only. Thresholds are draft for clinical review.

## Facts and non-facts

- Marker names and units follow `imulab-backend/src/lab/performanceBaselineSeed.mjs`. On 3 November the user added apolipoprotein B, zinc and copper to the Performance Baseline; the demo seed and the data-sheet board carry them (65 markers). Homocysteine is suspended until its reference range is agreed and is not in the seed, the boards or any Alderley order. Alderley analyte codes for the three additions are not yet confirmed.
- Every range value, result value and explanatory sentence on the boards is illustrative. The performance ranges do not exist yet; defining them from evidence is product and clinical work outside this repository's current scope.
- "Practitioner review pending" appears on several boards because results need a reviewer before explanations are shown to an athlete; that rule is a design assumption to confirm.
- None of this is wired to the client. The results route in the app still renders the existing panel view.

## What would follow a choice

Pick one or two directions (or a combination, for example 01 as the landing screen, 05 as the marker detail, 03 as the retest view). Then: define the performance range source and format in the seed, add a flag computation (standard, performance, retest due) on the reviewed server, and build the chosen screens in `imulab-client/features/knit`. That is a CORE task with QA, not part of this note.
