# Design reconciliation — 8 October 2026

## Direction and evidence

The user says the current app does not meet the assigned design brief and supplied
https://imulab.co/pages/imulab-performance-centres-coming-soon as a liked visual
reference. TL inspected the actual page in the in-app browser, including its
hero, service selection, illustrative blood visual and first-access section.
No registration, contact, purchase or business action was performed.

The latest user-authored Product Design / UI/UX brief explicitly supersedes the
older neutral-card proposal. It requests a cinematic athlete-led experience,
Performance Map, meaningful restrained colour, Know → Act → Become, progressive
result disclosure and measured retest storytelling. It requires direction review
before a broad application rewrite. Source: attachment
6e1daca5-1588-41f5-a1b0-056803377df6/Pasted text.txt.

## Why the visible app was different

The integration preview used existing application screens. Design branch
codex/sprint-uiux at181bee4 contains only the initial audit/backlog and neutral
reference (9763ccf,181bee4); neither commit is in integration. ATHLETE's accepted
hook/truthfulness fixes did not implement a visual redesign.

The design chat, “Audit IMULAB client UI” (01a0bf34-9302-74c1-8534-e2e941a539ca),
received the later V2 brief and created a21-section strategy, ten-screen HTML/CSS/JS
prototype and original artwork on23 September. Its run failed during verification;
these files were uncommitted, and /private/tmp/imulab-sprint-uiux is now absent.
This was a design delivery/integration gap, not evidence of completed app work.

TL recovered the final completed file-add contents from that exact chat's saved
history without replaying commands. Source hashes and event IDs are recorded in
RECOVERY_MANIFEST.json. Existing generated artwork and installed fonts/licenses
were recovered. The initial recovery omitted styles.css; this was identified by
browser inspection, recovered from its completed event and then visually checked.
Final strategy/prototype source is preserved outside the application in:

/Users/christymarshall/.codex/visualizations/2026/09/18/01a0b485-5d37-7282-a078-c7fcb674e957/recovered-uiux-v2/

The recovered prototype runs locally at http://127.0.0.1:8090/#B. JavaScript syntax
passes; Home selection and styled rendering are verified. This is recovery and a
limited smoke check, not full prototype, accessibility, native or runtime acceptance.
The prototype has not yet been revised to match the newly supplied website reference.

## Website-to-app interpretation for review

| Observed reference | Proposed application use |
|---|---|
| Full-bleed moving athlete close-ups and directional light | Opening and occasional meaningful session moments; keep dense results readable on solid surfaces |
| Oversized, tight off-white headlines; small monospaced labels | Strong message hierarchy with readable mobile body/metadata, named navigation and scalable text |
| Dark hero, light-grey service section, dark illustrative panel and closing section | Explore a graphite Home/Map with a light evidence surface for results; this is a proposal, not a silently approved all-app colour change |
| Numbered rows, fine rules, clear selected state | Biological-system navigation, plan actions and dated result history with fewer nested cards |
| Sharp rectangular CTA hierarchy | Clear primary app action and restrained secondary actions; preserve touch targets and native behaviour |
| Selected service changes its illustrative instrument | Selected biological layer brings forward its corresponding evidence; actual dates, units, source/review state remain explicit |
| Monochrome marketing base | Retain restrained domain colour from V2 where it adds meaning: biology, recovery and training; no inferred clinical severity or invented readiness score |

The website's automatic capability cycling, very small labels and long marketing
scroll are not app acceptance criteria. App selections must remain stable for
reading; reduced motion, text alternatives and meaningful focus must be supported.
Website service claims do not authorize new app integrations, bookings, clinical
interpretation or supplier availability. The illustrative marker matrix must not
be presented as real athlete evidence.

## Concrete next design deliverable

Produce one coherent, reviewable phone-scale pass covering:

1. Today/Home: Performance Map, one important item, one next action.
2. Results/system: progressive disclosure and clear dated evidence on the proposed
   contrasting surface; source ranges remain accessible and unchanged.
3. Individual marker: Now / Trend / Context / Plan / Recheck, with unavailable or
   unreviewed content represented truthfully.

Use the recovered V2 work where it helps. Record changes against the website
reference and the latest brief; do not revive the rejected monochrome-card plan.
No fabricated recommendations, commercial promises or clinical scoring.

Presentation prototypes and specification can proceed independently of CORE-05.
Application adoption still needs exact file reservations and owner review under
OWNERSHIP.md, with TL editing shared layouts centrally. UIUX-03 was never completed;
no new editor or broad ownership override is granted by this record. Preserve
FE-02/CORE-07 and all provider/security dependencies for actual connected behaviour.

Before visual adoption: review the three screens with the user, check normal,
empty, loading, error and unreviewed states, enlarged text and reduced motion, then
run relevant client regressions. Actual native rendering remains a release gate.
No app/runtime files, contracts, main or production were changed in this design
reconciliation; no new infrastructure or paid service was purchased.
