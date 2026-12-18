# IMULAB whole-app visual journey - tinted buttons

28 October 2026. 41 screens in two PDFs. Each page shows one app screen; the annotated edition adds short user-action notes. Option 2's tinted rounded buttons, Manrope and crisp cut arrows are used throughout. The approved home sculpture is retained. Existing fabric image assets are reused without generative changes.

## Deliverables
- `../pdf/IMULAB-Whole-App-Search-With-Notes.pdf`
- `../pdf/IMULAB-Whole-App-Search-Screens.pdf`

Both files have navigation bookmarks and selected internal links. These are product concepts, not a build of the app. Static controls that are not linked do not perform an action. No payment, booking or message has been sent.

## Journey
Home; Biology overview, blood results, standard/performance comparison, evidence status, ferritin history, methylation/nutrient concept; Recovery overview, wearables, HRV and connections; Training overview, session and feedback; Nutrition overview, plan, meals and recipe; Mental fitness overview, Maya biography, practice player, plans and additional access; Performance Plan, progress and permissions; two coach screens; the five-step centre booking flow; return to the plan.

## Sample content
All member data, service details, centres, prices and availability are fictional. The selected booking is Wednesday 4 November 2026, 09:30-09:50 GMT, to keep the example in the future relative to the visual-pack date.

The previously authorised draft performance intervals are retained: vitamin D 90-120 nmol/L; ferritin 50-150 µg/L; folate 10-20 µg/L. They are separate from the example laboratory ranges and are not clinically validated universal targets. Active B12 and homocysteine do not receive a performance interval. The methylation page shows measured nutrients and genetic context separately, not a methylation score.

Maya's factual biography was checked against her official website on 28 October 2026. Partnership, content, plan names, access, quarterly events and a Maya-trained centre coach offer are proposals, subject to agreement. Subscription and coaching prices are not represented as confirmed. Centre service prices are labelled examples.

Sources checked for context, not validation of the draft performance ranges:
- https://mayaraichoora.com/
- https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/
- https://www.endocrine.org/clinical-practice-guidelines/vitamin-d-for-prevention-of-disease

## Authoring and validation
Native vector UI and text are authored with ReportLab; original supplied/generated fabric assets are embedded as JPEGs for a smaller PDF. Poppler is used for visual verification. Checks include 34 pages/bookmarks per edition, link bounds, required range labels, no side-note leakage into the screens edition and no overlapping text boxes. Source scripts and check records are in `source/`.


## Search addition

A visible search field is added to Home without changing the sculpture. Every phone layer has a labelled Search control in the header. Seven example screens follow Home: search entry, genetic matches, variant detail, blood marker quick result, wearable lookup with an agreed action, no matching result, and a clinical question with selected attachment. This is a static PDF journey, not a working search engine. Existing layer and plan flows remain in the complete pack.

Personal records are the default scope. General educational material is separate. Names and recognised aliases are intended to match the same canonical record; gene, variant and rsID search are planned. Filters separate blood, genetics and wearables. A full implementation would also need debounced matching, typo suggestions, exact variant identity, permission-aware indexing and indexing status; these are not implemented by this visual task.

The illustrated medical data stays unchanged from the previous concept: Vitamin D 65 nmol/L, MTHFR C677T C/T, etc. Example Lab and report IDs are fictional. The genetic example is a lookup of a reported finding, not an endorsement of MTHFR screening or a claim that a common variant diagnoses a deficiency. No supplement, medicine or training recommendation is generated from that finding alone. A clinical question does not itself change the plan. No message has been sent.

Search rules for development:
- Show result type, source report/device, collection/measurement date and review status. Distinguish measurement date from import or sync date.
- Show the latest available observation without implying it is current enough for every decision. Keep older data and missing values explicit.
- Use the source laboratory units and reference interval. Never reuse another laboratory's interval silently.
- Keep standard reference and performance comparison distinct; a draft range must not drive an automatic action.
- Do not conflate genetic variants, measured nutrients, methylation measurements and educational content.
- A personal query searches only authorised linked records. No match does not prove the marker has never been tested or that its level is normal.
- Clinical recommendations require their source, review status, applicable context and date. Search can surface an existing agreed action or offer review; it must not invent one.
- Core fields and controls need accessible names, keyboard support, at least 44-point touch targets and appropriate contrast in the app implementation.

Additional primary sources checked 28 October 2026:
- https://medlineplus.gov/genetics/understanding/testing/interpretingresults/
- https://medlineplus.gov/lab-tests/mthfr-gene-test/

These support interpretation boundaries, not the draft performance interval numbers.
