# Performance Baseline interpretation: proposed reporting rules for clinical review

4 November 2026. Prepared by TL from the evidence handover received the same day ("IMULAB Performance Baseline handover for Claude"). **Status: proposal for the clinical lead and the reporting laboratory. Nothing here is an approved reporting rule, and no runtime behaviour has changed.** Companion draft data file: `performance-baseline-interpretation-rules.draft.json` beside this note. A shareable copy for the clinical lead is published as a private Claude Docs page (owner: the user's claude.ai account; shared only from the page's Share menu): https://claude.ai/artifact/7ZjYkoS7ZzA86eKvRY8A21

## 1. Where the product stands against the evidence

The handover asked which existing rules agree with the evidence, which need revision, and which need a clinical decision. Checked against the working checkout on 4 November:

**Agrees already.**

- The reviewed server stores and projects the laboratory's own reference interval, units and flag for every marker and adds nothing. The old prototype overlay of IMULAB "optimal" ranges was removed on 30 September (`LAB_02_SOURCE_RANGE_RELEASE.md`); `applyImulabDisplayRanges` is a no-op and the hard-coded range catalogue is gone. Requirement 1 is met at the data layer, and there is nothing to overwrite a laboratory flag (requirement 2).
- Results are quarantined, corrected without deletion and marked "not yet reviewed by a practitioner" until reviewed; that is the hook requirement 9 and 10 need.

**Needs revision.**

| Where | Today | Problem | Proposed change |
| --- | --- | --- | --- |
| Phone marker type `imulab-client/lib/types.ts` | `status: "optimal" \| "borderline" \| "high" \| "low"` and an `optimalRange` string | "optimal" is the legacy word for the laboratory's N flag, and `optimalRange` is prototype data. Both say more than the evidence does. | Keep the laboratory flag as its own field (`labFlag`: normal, low, high, critical, or none when the laboratory sent none). Replace `optimalRange` with an `interpretation` object (section 3). Retire the word "optimal" from every user-facing string. |
| Phone retest rule `imulab-client/lib/retestCalendar.ts` | Any marker not "optimal" suggests a retest at 60 days, otherwise 90, with the copy "outside the optimal range". | A blanket interval for every abnormal result is what the handover says not to do. | Retest timing becomes per interpretation rule, set or confirmed by the practitioner; the client shows the practitioner's plan and otherwise shows "timing to be agreed". The 8 to 10 week window remains the product's default *proposal* for the iron and vitamin D rules only, as those are the ones with a plausible response time, and is marked as a proposal in the draft file. |
| Phone demo data `imulab-client/lib/mockDb.ts` | `optimalRange: "75-125 nmol/L"` (vitamin D), `"50-150 µg/L"` (ferritin) | The bands the evidence review retires. | Remove on the next client pass; demo data carries the laboratory range only. |
| Backend demo seed `performanceBaselineSeed.mjs` | hsCRP `<1.0`, Active B12 `>37.5`, ApoB `<1.30`, zinc `11.0 - 18.0`, copper `11.0 - 22.0` presented as the laboratory's rule | These are demo values, not Alderley's intervals. hsCRP `<1.0` in particular reads as a performance optimum. | Leave the seed as demo inventory but mark it so in its header (done 3 November). Replace with Alderley's actual intervals when their example result files arrive. |
| Concept boards (design canvas, 2 to 3 November) | A second "performance range" band on every marker; ferritin 50 to 150, vitamin D 75 to 125, folate 6 to 20; counts of "outside performance" | The framing the handover retires. | Revised today: the second band is now a typed interpretation shown only where one exists, with the evidence's thresholds (section 5). |
| Backlog and design handoffs (`BACKLOG.md`, `agents/DESIGN.md`, Symphony imports) | Speak of a "performance range" | Vocabulary | Reword to "IMULAB interpretation" at the next sweep; no behaviour. |

**Needs a clinical or laboratory decision** (section 6). In short: the real panel, codes, assays, units and demographic intervals from Alderley; which cardiovascular risk framework the product uses, and how it learns a person's risk category; approval of the athlete review criteria and wording; confirmation, referral and critical-result pathways; retest timing policy per rule.

## 2. The three things a result can show

Following the handover's requirement 3, every marker result carries, separately:

1. **Laboratory result.** Value, unit, the reporting laboratory's reference interval and its flag. Always shown. Never altered.
2. **IMULAB interpretation.** Zero or one rule outcome, typed as one of: `athlete_review`, `nutrient_adequacy`, `cardiovascular_target`, `clinical_threshold`, `none`. Shown only when its conditions are satisfied; when they are not, the type is shown with "context needed" rather than a guessed verdict.
3. **Personal trend.** Earlier results of the same marker, like for like, as context only.

Outcomes an interpretation rule can produce: `meets`, `review`, `indeterminate`, `context_missing`, `not_applicable`. There is no "optimal". There is no global score.

## 3. Proposed data shape

To be stored beside the laboratory result, never in its place:

```json
{
  "markerKey": "ferritin",
  "rule": "ferritin.athlete_review.ais",
  "type": "athlete_review",
  "outcome": "review",
  "threshold": { "comparison": "<", "value": 35, "unit": "µg/L" },
  "conditions": { "population": "adult athlete", "requires": ["no_inflammation"] },
  "source": { "id": "AIS", "version": "2026-11-04 check", "population": "athletes" },
  "approval": "draft_for_clinical_review",
  "explanation": "Within the laboratory range. Your iron stores warrant review in the context of your training and symptoms."
}
```

Units and comparison are explicit per rule; a rule never converts the laboratory's unit, so a result in another unit yields `context_missing`, not a converted verdict (requirement 5).

## 4. Rule proposed for each marker

Units follow the seed and the handover. "Lab only" means: show the laboratory result and flag, add context text, no numerical IMULAB rule. Sources are the handover's identifiers. Population is adult unless stated. Every numerical rule is `draft_for_clinical_review`.

### Blood count (lab only, 15 markers)

RBC, haematocrit, MCV, MCH, MCHC, RDW, platelets, MPV, white cells, neutrophils, lymphocytes, monocytes, eosinophils, basophils: lab only, context text about hydration, plasma expansion and reading the count together. **Haemoglobin** adds a `clinical_threshold`: `< 130 g/L` men, `< 120 g/L` non-pregnant women aged 15 to 65 (WHO 2024), outcome `review`; requires sex and pregnancy status known, otherwise `context_missing`. No high-normal target.

### Iron

| Marker | Rule | Threshold and conditions | Source |
| --- | --- | --- | --- |
| Iron | Lab only | Context: varies with timing and intake; read with ferritin and TSAT. | BSGIRON, AIS |
| Ferritin | `athlete_review` | `< 35 µg/L` outcome `review` (athlete iron assessment); `35 to 50 µg/L` outcome `review` with the lighter text "dietary and fuelling review". Both require hsCRP not raised in the same sample; otherwise `indeterminate` ("inflammation can raise ferritin"). Second rule `clinical_threshold`: `≤ 30 µg/L` outcome `review` for all adults (ASH 2026, conditional); `≤ 50 µg/L` only when symptoms or ongoing risk are recorded, otherwise `context_missing`. No upper target. Altitude `≥ 50` is a practitioner protocol, not a product rule. | AIS, AISFOOD, ASH26, ALTITUDE, IRONRCT |
| Transferrin saturation | `clinical_threshold` | `< 20 %` outcome `review`, read with ferritin. No upper target. | BSGIRON |
| UIBC, TIBC, Transferrin | Lab only | Part of iron studies, not independent targets. | BSGIRON |

### Hormones

| Marker | Rule | Threshold and conditions | Source |
| --- | --- | --- | --- |
| Testosterone | `athlete_review` | Male athletes only, in a REDs assessment context: result in the lowest quarter of the laboratory's own interval, outcome `review` ("repeat on a separate fasting morning; discuss with your practitioner"). Requires sex male, morning sample, and the laboratory's interval; else `context_missing`. No high-normal target. | REDS, TEST |
| Free testosterone | `athlete_review` | Same as testosterone; additionally requires knowing whether calculated or measured. | CAT2, TEST |
| FAI, SHBG, oestradiol, progesterone, FSH, LH, prolactin, DHEA-S, cortisol | Lab only | Context: cycle stage, contraception, time of collection (cortisol), age and sex. Oestradiol and progesterone outcomes are `context_missing` unless cycle stage is recorded. | CYCLE, TEST, CORT, DHEAS, REDMETHOD |

### Thyroid

| Marker | Rule | Threshold and conditions | Source |
| --- | --- | --- | --- |
| TSH | Lab only | No 1 to 2 target. | THYROID |
| Free T3 | `athlete_review` | Lowest quarter of the laboratory's interval, or below it, outcome `review` within a REDs assessment; never a treatment prompt. | CAT2, THYROID |
| Free T4 | Lab only | Read with TSH, medication, biotin interference. | THYROID |

### Nutrients

| Marker | Rule | Threshold and conditions | Source |
| --- | --- | --- | --- |
| 25-OH vitamin D | `nutrient_adequacy` | `< 25 nmol/L` outcome `review` ("deficient"); `25 to 50 nmol/L` outcome `review` ("potentially insufficient"); `> 50` outcome `meets` ("sufficient for bone health"); `> 125 nmol/L` outcome `review` ("above the level NIH associates with possible harm"). No 90 to 120 or 75 to 125 band. An individually chosen higher goal is a practitioner note, typed as such. | DUK, DES, DNIH, DTRIAL, DMETA |
| Active B12 | `clinical_threshold` | `< 25 pmol/L` outcome `review` ("deficiency likely"); `25 to 70 pmol/L` outcome `indeterminate` ("review symptoms; further assessment may be needed"); `> 70` outcome `meets` ("deficiency unlikely"). Applies to active B12 only; a total B12 result yields `not_applicable`. | B12 |
| Folate (serum) | Lab only | `> 3 µg/L` is an adequacy threshold, not a target; no 6 to 20 or 10 to 20 band. Context: recent intake; read with B12. | FOLATE |
| Magnesium (serum) | Lab only | No 0.85 to 1.00 band. Context: serum does not reflect stores. | MG, MINERALS |
| Zinc | Lab only | No upper-third target. Context: sampling time, contamination, inflammation; excess zinc lowers copper. Laboratory interval must be Alderley's, not the seed's. | ZN, ZNNHS, MINERALS |
| Copper | Lab only | Context: oestrogen and inflammation raise it. | CU, CUNHS |
| Homocysteine (deferred) | Lab only | No 5 to 8 or `< 8` target. Context: read with B12, folate, kidney function, sample handling. Enters the panel only when Alderley's interval and processing requirements are confirmed. | HCYNHS, B12, HOPE2 |

### Glycaemia

| Marker | Rule | Threshold and conditions | Source |
| --- | --- | --- | --- |
| HbA1c | `clinical_threshold` | `42 to 47 mmol/mol` outcome `review` ("higher risk"); `≥ 48` outcome `review` ("diagnostic threshold; needs confirmation"). No 25 to 32 band. Context: iron deficiency and red-cell turnover distort it. | DIABETES, HBA1C |
| Glucose | `clinical_threshold` | Fasting samples only: `5.5 to 6.9 mmol/L` outcome `review`; `≥ 7.0` outcome `review` ("diagnostic threshold; needs confirmation"). Non-fasting or unknown fasting status yields `context_missing`. | DIABETES, DIAGGLU |

### Lipids

| Marker | Rule | Threshold and conditions | Source |
| --- | --- | --- | --- |
| Total cholesterol, HDL, cholesterol/HDL ratio | Lab only | Read within the risk assessment; HDL never cancels raised ApoB or LDL. | NICECV, ESC19 |
| LDL (calculated) | `cardiovascular_target` | Only once the product's risk framework is chosen and the person's category is recorded. ESC/EAS: `< 3.0 mmol/L` low, `< 2.6` moderate, `< 1.8` high, `< 1.4` very high. Without a category: `context_missing` ("a target depends on your cardiovascular risk, which needs a practitioner assessment"). | ESC19, ESC25, NICECV, AHA26 |
| Non-HDL | `cardiovascular_target` | Same condition. ESC: `< 3.4` moderate, `< 2.6` high, `< 2.2` very high. NICE secondary prevention `≤ 2.6`. | ESC19, NICECV |
| Triglycerides | `clinical_threshold` | `≥ 1.7 mmol/L` outcome `review`, with fasting status shown. No `< 1.0` optimum. | ESC19, NICECV |
| ApoB | `cardiovascular_target` | Same condition as LDL. ESC: `< 1.00 g/L` moderate, `< 0.80` high, `< 0.65` very high. Unit g/L only; a mg/dL result yields `context_missing`. The seed's `< 1.30` is a laboratory limit, not a target. | ESC19, AHA26 |

### Liver, proteins, kidney, urate

ALT, AST, ALP, gamma GT, bilirubin, total protein, albumin, globulin, urea, creatinine: lab only. Context text: exercise within the past week can raise ALT, AST, CK and LDH; creatinine reflects muscle mass and creatine use. **eGFR** `clinical_threshold`: `60 to 89` outcome `review` ("G2: not kidney disease on its own; persistence and other evidence matter"), `< 60` outcome `review`. **Uric acid** lab only; the gout targets (`< 360`, `< 300 µmol/L`) apply only to a recorded gout diagnosis, otherwise `not_applicable`.

### Inflammation and muscle

| Marker | Rule | Threshold and conditions | Source |
| --- | --- | --- | --- |
| hsCRP | `clinical_threshold` | `≥ 2 mg/L` outcome `review` only when persistent across two rested samples (otherwise `indeterminate`, "repeat when well and rested"); `> 10 mg/L` outcome `review` ("assess for other inflammation"). `< 1` is not a recovery score and gets no `meets` badge. | AHA26, CRP |
| Creatine kinase | Lab only | Personal rested baseline as trend context; marked elevations are not dismissed as training. | CK, EXERCISE |
| LDH | Lab only | Nonspecific; haemolysis and exercise. | EXERCISE, LABGUIDE |

Count: 66 markers. Numerical IMULAB rules proposed for 15 (haemoglobin, ferritin, TSAT, testosterone, free testosterone, free T3, vitamin D, active B12, HbA1c, glucose, LDL, non-HDL, triglycerides, ApoB, eGFR, hsCRP is the sixteenth). Lab only for the remaining 50, with context text.

## 5. How the presentation preserves flags and shows uncertainty

The revised concept boards (design canvas, 4 November) now show, per marker: the laboratory range as the primary band with the laboratory's flag colour; an IMULAB interpretation only where a rule exists, labelled by type ("Athlete review threshold", "Nutrient adequacy", "Cardiovascular target", "Clinical threshold"); and a grey "context needed" state where a rule's condition is unmet (cardiovascular targets without a risk category, glucose without fasting status, cycle hormones without cycle stage). The headline counts become "outside the laboratory range" and "flagged for review", never "outside performance". The retest view shows a practitioner-set plan, with the 8 to 10 week window shown as the product's proposal for iron and vitamin D only, and "assessment, not just a retest" for an indeterminate B12. No percentage "in range" figure is shown anywhere.

## 6. Decisions needed before any of this runs

For the reporting laboratory (Alderley, later Eurofins):

1. Final panel, analyte codes (ApoB, zinc, copper and, when reinstated, homocysteine are unconfirmed), specimen types, assays, units, and demographic reference intervals with sex and age splits.
2. Which flags they send (L, H, critical) and whether intervals arrive with each result or must be held by IMULAB.
3. Collection requirements: trace-element tubes for zinc and copper, separation time for homocysteine, fasting and morning guidance.

For the clinical lead:

4. The cardiovascular risk framework (ESC/EAS, NICE or ACC/AHA) and how a person's category is established before any LDL, non-HDL or ApoB target shows.
5. Approval of the athlete review criteria (ferritin, testosterone, free T3) and their wording, including that they prompt assessment and never treatment.
6. Retest timing per rule, and the confirmation, referral and critical-result pathways.
7. Which context fields the app must capture at collection (sex, pregnancy status, fasting, cycle stage, time of day, recent strenuous exercise, medications and supplements) for the conditional rules to apply.

## 7. Engineering follow-ups once approved

- Server: a versioned interpretation rules file, stored outcomes beside results (not on them), context capture at order time, and the review gate before explanations show.
- Phone: retire `optimalRange` and the "optimal" status; render the three-part result; replace the blanket retest suggestion.
- Both are CORE tasks with independent QA. Nothing starts before decisions 4 to 7.
