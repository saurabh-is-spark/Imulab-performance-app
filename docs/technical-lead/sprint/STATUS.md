# IMULAB current position

10 November, App-Screens demo set extended to ten pages (`output/home-screens-20261110/IMULAB-app-screens-demo.pdf`, PNGs under `app-screens/`, not committed): the eight pages above plus Coach business (a phone page for the PT Tom Okafor: November income, recurring against one-off, what he sold by line, followers, rating and his code) and IMULAB business (the internal revenue board in the coach-workspace tablet format: month to date, subscription against one-off, and ten revenue lines with share and change on October). Same demo caveats; all figures are placeholders.

10 November, demo set in the App-Screens system (`output/home-screens-20261110/IMULAB-app-screens-demo.pdf`, PNGs under `app-screens/`, not committed): Home with the layers labelled Biology, Nutrition, Mind, Training, Recovery; one page per layer in the journey v4 system (Biology with results reviewed by the GP and Dr Karan Rajan as educator, not reader; Nutrition with the iron plan and supplements, lead to be announced; Mind as Maya's page with her offers; Training week with coach, adidas chamber-tested apparel and a word from Fabian of APEX; Recovery reading Garmin sleep, HRV and Body Battery with Oura connected, lead to be announced); and an athletes section (list with each athlete's code, and a profile with bio, socials, sponsors and products priced with the athlete's code applied, the athlete earning a referral fee). Supersedes the pack-style set and the Biology concept rounds. Demo content, same caveats; athlete names, codes and prices are placeholders.

10 November, Biology home in the App-Screens system (`output/home-screens-20261110/IMULAB-biology-system.pdf`, PNGs under `biology-system/`, not committed): the user pointed to `output/pdf/IMULAB-App-Screens.pdf` (journey v4, `app-product-journey-v4/source/build_journey.py`) as the design authority: 390 by 780, the layer fabric framing an ink panel, a coloured tag, a 31 point title, hairline rows, a pale button and the Home, Plan, Community, You nav. Four Biology homes drawn inside that system, with its geometry copied from the builder: the hub (title, three rows, next step), meet Dr Karan (as the system introduces Maya), the number (65 markers large, then rows), the card (a clinician-review style panel for Dr Karan, then rows). The earlier pack-style and concept rounds are superseded. Demo content, same caveats.

10 November, Biology home options, second round (`output/home-screens-20261110/IMULAB-biology-options-2.pdf`, PNGs E to H under `biology-options/`, not committed): the first four were declined as cluttered. Four new concepts built from the home screen's own language, the annotated sculpture: E the layer (red knit as the hero with leader-line labels for Blood, Genetic and Microbiome); F the number (one large 65 markers stat, three tracked choices on a rule); G the cover (a framed duotone portrait of Dr Karan with a segmented strip of choices); H the contents page (dotted leaders from each choice to its status). All use the home screen's outlined pill button. Demo content, same caveats.

10 November, Biology home options (`output/home-screens-20261110/IMULAB-biology-options.pdf`, PNGs under `biology-options/`, not committed): the home screen label changes from Mental fitness to Mind; four alternative Biology home layouts for the user to choose from, each stripped back (A portrait with Dr Karan's photo blended into the layer and text-only choices on hairlines; B a typographic headline with numbered choices; C one dark sheet with a quote and a list; D a large title with three equal tiles). Same demo content and caveats as the fourteen-screen set.

10 November, demo screen set, third edition (`output/home-screens-20261110/IMULAB-demo-screens.pdf`, fourteen pages in the whole-app pack's style; PNGs alongside; not committed; earlier drafts kept under `superseded-*`). Home layer order corrected to Biology, Nutrition, Mental fitness, Training, Recovery. Each pillar opens on its lead: Biology on Dr Karan Rajan with a bio and the choice of blood, genetic or microbiome, outstanding items and the retest offer; a cleaner blood results page with one range bar per marker (lab range and performance target, the pack's draft intervals); Nutrition and Recovery leads as placeholders; Mental fitness on Maya Raichoora with her offers; Training with a coach, adidas apparel testing in the chamber with Shop now, and Fabian of APEX; Recovery reading Garmin Body Battery, sleep score and HRV with Oura as a second device. Coach business is a PT (Tom Okafor) with income and what he sold, one-off and recurring. Community shows top coaches with followers, members, rating and the product they sell; a community board for quarterly meet-ups (mobile centre on site, 5k, food, drinks, DJ); performance centres (Blackburn IMULAB x SIS, The O2, University of Edinburgh, West Calder, Inverness, and the mobile centre moving around David Lloyd clubs) with a booking page; the forum; and a wide internal admin dashboard of incoming revenue by line, subscription against one-off. Wearable numbers are typical Garmin and Oura readings, not a live feed. Web photos of Dr Karan Rajan and David Lloyd Raynes Park are for a private pitch only. Names, numbers, prices, locations and partner arrangements are demo content, not approved facts or agreed partnerships. Static design only, no runtime change.

10 November, SECOND SYNTHETIC ORDER SENT AND ACCEPTED (`LAB08_SECOND_ORDER_PROPOSAL_20261110.md`, record `evidence/first-order-record-IMUSYN-CZ2S9LARXB4L.json`): the user approved one send (approver "IMULAB Test") and ran it from their own Terminal at 18:30 UTC; Alderley answered HTTP 201 "Order created successfully." for `IMUSYN-CZ2S9LARXB4L` with the full PerformanceBaseline panel (65 codes, 288 characters, including APOB, ZN, CU), digest identical to the compared dry run. This proves the vendor accepts the whole panel string in one order. Two synthetic orders now exist at Alderley; result generation for both is on hold at our request until the callback receiver is live. The rotated key was typed in the user's Terminal and has appeared in chat; a further rotation is recommended before any use beyond development. No further send is authorised.

10 November, second synthetic order HELD (`LAB08_SECOND_ORDER_PROPOSAL_20261110.md`): identifier `IMUSYN-CZ2S9LARXB4L`, panel PerformanceBaseline (65 codes, 288 characters), collection instant 12 November 09:00 UTC, payload digest recorded from TL's placeholder dry run. Gates: Alderley's tube answer (optional), the rotated key in the user's shell, the user's compared dry run, a specific yes naming the approver. The user first chose to wait for Alderley's tube answer, then approved one send the same day (approver "IMULAB Test"); the send runs from the user's Terminal and its answer is recorded when read.

10 November, LAB-08 QA: independent review of the code-mapping and PerformanceBaseline panel candidates (`docs/release/LAB08_CODES_PANEL_QA_REVIEW_20261110.md`) returned ACCEPT WITH CONDITIONS at local scope; one should-fix (the prototype adapter's panel-name fallback returned PowerForm's codes for an unknown name) is fixed by reading the order catalogue and refusing unknown names; seven QA probes kept; combined lab run 140 of 140. Both candidates are accepted at local scope. Not ordered, not deployed.

10 November, Performance Baseline becomes an orderable panel (candidate on `claude/core06-lab`): the user confirmed ApoB, zinc and copper belong to the Performance Baseline, so `src/lab/orderCatalog.mjs` gains `PerformanceBaseline` (Alderley, 65 codes in seed order, 288 characters against the vendor's stated limit of about 500, homocysteine excluded) with a test that holds the panel equal to the seed's codes and requires every code to be in the adapter map; the LAB-07 QA probe's expected panel list updated accordingly. Local evidence: 133 core-lab and lab tests, 131 pass, the 2 failures are the known LAB-06 `place once` transaction-conflict flake under the combined run, which passes 11 of 11 alone. Test tooling restored in `/private/tmp` (PostgreSQL 17.6). Not ordered yet: a synthetic order of this panel needs the tube answer from Alderley, the rotated key in the user's shell, and a fresh specific yes; price stays 0 and is not a production fact. Independent QA of this and the code-mapping candidate still to run.

10 November, Alderley's second reply recorded (`ALDERLEY_VENDOR_ANSWERS_20261110.md`): the API key is rotated (the 4 November exposure is closed; the new key was again pasted into chat by the user and is treated as development-only); test results for `IMUSYN-7E2NLCFTFSE2` will be generated manually by Alderley when we say we are ready to receive, so the first delivery can be an end-to-end callback test on request; codes confirmed as `APOB`, `ZN`, `CU`; collection stated as SST with a hedge, to be confirmed because the evidence handover expects trace-element tubes for zinc and copper. Candidate commit: the three codes added to the Alderley adapter map and the marker catalogue (`apob`, `zinc`, `copper`) with a focused test; 76 of 76 lab tests pass locally; no order catalogue change. Side finding: `/private/tmp/imulab-boundary-tools-20261010` is gone again (reboot), so Operation 2 condition 4 must be restored before the deferred run. The tube question (`ALDERLEY_EMAIL_DRAFT_20261110.md`) was sent by the user the same day, with a request to hold result generation until our receiver is live.

4 November, Operation 2 APPROVED, run deferred (`PROFILE_OPERATION2_APPROVAL_20261104.md`): the user approved the proposal's listed changes; network, manifest and tool conditions are met; the run was then postponed by the user before any inventory, hook change or bundle. Nothing on staging has changed. The day-of sequence stands: fresh inventory, hook on, bundle issued (15 minute expiry), operator run from the user's Terminal with three hidden passwords, hook off, inventory again, QA review.

4 November, Operation 2 readiness (`PROFILE_OPERATION2_READINESS_20261104.md`): the accepted package is reserved as a clean worktree `op2-source` at `0e2ac69` (the working branch has moved on, so re-pinning is avoided by running the accepted commit itself); its clean-environment manifest matches all eight accepted values; tool root and real `jose` directory present. Still blocking: this Wi-Fi has no IPv6 and the staging host does not resolve, same as 31 October; the iPhone hotspot was tried the same day and also provides no IPv6 (lookup `ENOTFOUND`); the user enabled the paid Supabase IPv4 add-on (about $4 a month) and the host now resolves to an IPv4 address with a 60 ms credential-free connection to port 5432, so the network condition is met. Remaining: fresh inventory, hook enabled, and the user's specific yes to the proposal's listed changes. Operation 2 remains HELD, not approved, not run.

4 November, FIRST SYNTHETIC ORDER SENT AND ACCEPTED (`LAB06_FIRST_ORDER_PROPOSAL_20261102.md`, record `evidence/first-order-record-IMUSYN-7E2NLCFTFSE2.json`): the user approved one send (approver "IMULAB Test") and ran it from their own Terminal at 14:40 UTC; Alderley's development order address answered HTTP 201 "Order created successfully." for `IMUSYN-7E2NLCFTFSE2`, panel ProEdge, payload digest identical to the compared dry run. This proves the vendor address, the `x-api-key` header, the seven-field layout and the documented 201 answer. It does not prove the reviewed server's own ordering path, result delivery to our callback (no address released), or the phone journey. The replacement key was exposed in chat and Terminal during the session at the user's direction and must be replaced by Alderley before further use. No second send is authorised. The reply to Alderley (`ALDERLEY_EMAIL_DRAFT_20261104.md`) was sent by the user on 4 November: it reports the order, asks for a fresh key, asks them to hold result delivery until our callback is live, and asks for the ApoB, zinc and copper codes.

4 November, first synthetic order dry run compared (`LAB06_FIRST_ORDER_PROPOSAL_20261102.md`): identifier `IMUSYN-7E2NLCFTFSE2`, panel ProEdge, collection instant `2026-11-05T09:00:00Z`, payload digest recorded; TL's placeholder dry run matches the proposal field for field, tool tests 3 of 3. Remaining gates: shell-only environment values and a written yes naming the approver. Not approved, not sent.

4 November, Alderley's 3 November reply recorded (`ALDERLEY_VENDOR_ANSWERS_20261103.md`): the synthetic sample identifier and order codes the user sent are accepted; `62.64.230.90` is the only callback address; results are batched every 30 to 60 minutes and resent until our endpoint answers 2xx (our ingress already answers 2xx for stored, duplicate and quarantined deliveries, so this fits); LIMS timestamps are naive local time, currently UTC+0 (follow-up F1: treat as UTC explicitly in the adapter); the example result JSON matches the shape the adapter and fixtures already use. A replacement order API key arrived in the same email and was pasted into chat; it is recorded nowhere, goes only into the user's shell for the bounded first order, and a further replacement is recommended before live use. The first synthetic order stays HELD: remaining gates are shell-only environment values, a compared dry run and a specific written yes naming the approver.

4 November, Performance Baseline interpretation proposal (`PERFORMANCE_BASELINE_INTERPRETATION_PROPOSAL_20261104.md`, draft rules `performance-baseline-interpretation-rules.draft.json`): the user's evidence handover assessed against the checkout. The reviewed server already shows only the laboratory's own interval and flag (LAB-02 source-range release), so revisions fall on the phone (the legacy "optimal" status and `optimalRange` field, the blanket 60-day retest suggestion, demo bands), the demo seed's hsCRP and B12 rules, and the concept boards. Proposed: three-part result (laboratory result, typed IMULAB interpretation stored separately, personal trend), 16 markers with numerical IMULAB rules (haemoglobin, ferritin, TSAT, testosterone, free testosterone, free T3, vitamin D, active B12, HbA1c, glucose, LDL, non-HDL, triglycerides, ApoB, eGFR, hsCRP), 50 lab only; retired bands ferritin 50 to 150, vitamin D 90 to 120 and 75 to 125, folate, magnesium, hsCRP under 1.0 as an optimum. Seven decisions listed for Alderley and the clinical lead (panel and codes, flags, collection, cardiovascular risk framework, athlete criteria, retest timing and pathways, context fields). All 15 concept boards revised to laboratory range first with typed interpretations. No runtime change; nothing approved. Shareable review copy for the clinical lead: private Claude Docs page https://claude.ai/artifact/7ZjYkoS7ZzA86eKvRY8A21 (same content as the note; the repository note stays the record of truth).

4 November, LAB-07 multi-laboratory candidate on branch `claude/core06-lab` (`LAB07_MULTI_LAB_CANDIDATE_20261104.md`): the order flow, policies and configuration readers no longer assume Alderley. A laboratory is a row in `src/lab/labs.mjs` (identifier, integration principal, environment prefix, each unique), an order transport (payload, request, answer classification, bounded by the sender), a results adapter and catalogue entries naming it; service policies are composed per laboratory so a second laboratory cannot replace the first's. Alderley's variables, record identifiers, payload, header and answers are unchanged; the first-order tool is unchanged. Independent QA (`docs/release/LAB07_MULTI_LAB_QA_REVIEW_20261104.md`): ACCEPT WITH CONDITIONS at local scope, no cross-laboratory access, no key leak; F1 to F3 and F5 fixed, F4 decided (no laboratory is deconfigured while it has open orders; cancel route first). Local evidence only: 40 of 40 order tests and probes, full backend 729 of 739 with the 10 failures pre-existing. Eurofins still needs its row, transport, adapter and catalogue entries once their API is known; production wiring of laboratory configuration stays outside the reviewed server until the managed runtime is accepted.

3 November, Performance Baseline marker set: the user confirmed apolipoprotein B, zinc and copper join the baseline; homocysteine is suspended until its reference range is agreed and is excluded from the seed, the concept boards and any Alderley test order (none of the order catalogue codes ever included it). Demo seed now 65 markers in the full payload. Alderley analyte codes for the three additions unconfirmed; order catalogue unchanged. Five journey boards added to the results concept canvas (waiting state, notification, home card, panel overview, system level). Eurofins: the lab adapter registry, canonical result form, per-lab configuration, labId-fenced service authority, order state machine and quarantine are reusable; a second lab needs its own adapter (order payload, answer codes, callback shape) and the single-lab assumptions in the application order flow lifted (`LAB_ID` constant, `order:alderley:` policy prefix, Alderley-named environment variables).

2 November, Performance Baseline results concepts (`PERFORMANCE_BASELINE_RESULTS_CONCEPTS_20261102.md`): ten phone artboards on a private design canvas showing how one baseline test's results could be displayed against both the standard range and a future performance range, with out-of-range markers flagged for retest in 8 to 10 weeks. Shared illustrative data set across all ten; marker names and units from the baseline seed; every range, value and explanation is illustrative, not approved. No code changed. Next: the user picks a direction, then performance-range definition and flag computation become a CORE task.

2 November, first synthetic order package HELD (`LAB06_FIRST_ORDER_PROPOSAL_20261102.md`, tool `imulab-backend/test/lab/first-order/`): a one-shot tool that shows the exact seven-field order and sends nothing by default, and with `--send --approved-by` posts once to Alderley's development address with the key in `x-api-key`, never retries, and writes a record without the key. Conditions before any yes: Alderley's replacement key and confirmation of prefix `IMUSYN` and the panel code (prepared note in the proposal, not sent), the identifier and collection instant written into the proposal, the three environment values set only in the user's shell, a compared dry run, then a specific yes naming the approver. Not approved, not run, no order sent. It proves the vendor connection only, not the reviewed server path, callbacks or the phone.

2 November, LAB-06 ordering candidate on branch `claude/core06-lab` (`LAB06_ORDERS_CANDIDATE_20261102.md`): `POST` and `GET /clients/:clientId/orders` for the athlete's own account with a `blood.order` grant. The order record and a server-minted sample identifier in the configured namespace are committed before any vendor call; the send runs as the Alderley service principal behind the same fence as callbacks; the vendor's 201 is ordered, a rejection is failed and never ordered, a transport or configuration failure stays pending with backoff and is resent with the same identifier, and a resend answered "already exists" confirms the order. Name, date of birth and sex come from records or the request is refused; nothing is defaulted. Independent QA (`docs/release/LAB06_ORDERS_QA_REVIEW_20261102.md`): ACCEPT WITH CONDITIONS, no bypass; seven findings fixed, one decided, follow-ups recorded (cancel route, background recovery, patient reference before real data). Phone (branch `claude/iphone-build`): the order screen places the laboratory order first and only opens checkout when it is ordered or pending; refusals and rejections are shown in plain words. Local evidence only: the backend suite on disposable PostgreSQL 17.6, 26 client transport tests, type check clean. Not done: no order has been sent to Alderley; that needs the three order environment values, a recorded sample prefix, the `blood.order` grant and a bounded first synthetic order under the 9 October handoff; Operation 2 re-pin and QA re-check still gate the merge.

2 November, phone wired to real results (branch `claude/iphone-build`, `84c21a9`, which also carries the knit design): in server mode the results screen reads `GET /clients/:clientId/panels` over the authenticated client, checks the shape, keeps nonnumeric results uncharted, shows corrected or partial state and "Not yet reviewed by a practitioner", and explains a missing `blood.read` grant instead of failing. Demo and legacy modes are unchanged. The CORE-07 transport now allows `:` and `.` inside path segments for server identifiers (dot segments and encoding still refused). Evidence: 24 transport tests, type check clean, simulator check on demo data. Not proven: a real session against the reviewed server; that needs the staging run and a `blood.read` grant. See `imulab-client/test/transport/WIRING-HANDOFF.md` on that branch.

2 November, CORE-06 and LAB-04/05 candidate on branch `claude/core06-lab` (`CORE06_LAB_INGRESS_CANDIDATE_20261102.md`): every route the application server answers is classified in one table (public, protected, service or unavailable; unknown 404, wrong method 405, prototype routes 503 for everyone), the athlete can read only their own blood results with a `blood.read` grant, Alderley callbacks are verified by a shared-secret header plus optional sending-address allowlist and an operator fence before any body is read, and results are stored in the repository with inbox deduplication, (`sampleID`, result time) ordering per the vendor's answer, quarantine for unknown accessions or unrepresentable deliveries, and corrections that supersede without deleting. Migration 0005 `lab_quarantine` added. Adapter now sends `x-api-key`. Independent QA (`docs/release/CORE06_LAB_QA_REVIEW_20261102.md`): ACCEPT WITH CONDITIONS, no bypass found; four findings fixed, two decided, one (B12 identities) open for the LAB-02 owner. Local evidence only: 312 tests pass on disposable PostgreSQL 17.6; operator-package suites match the untouched baseline plus Operation 2's expected pin mismatch. Not done: the phone still reads mock results, no order is sent (LAB-06), no runtime entry point yet calls the reviewed server, nothing has touched staging or Alderley. Merging to `claude/integration` requires re-pinning Operation 2 and a QA re-check.

2 November, Alderley answered: the user sent the six vendor questions and Alderley replied the same day (`ALDERLEY_VENDOR_ANSWERS_20261102.md`). Settled: header `x-api-key` (the prototype Bearer header is wrong), test data isolated, test orders never chargeable, orders idempotent by `sampleID` with documented 201 and 409 bodies, 100 per second and 10,000 per month limits, no partial results, corrections arrive as a full identical-shaped result with a later result time and prior human notice. Open: callback authentication method is ours to choose (recommendation recorded), callback acknowledgement and retry, other error bodies, time zone, example JSONs pending. No order has been sent.

2 November, position record: after a full read of the handover, backlog, journey milestone, status history, git history and code, `POSITION_20261102.md` records every pilot ticket's status with evidence. Of 37 pilot tickets: 12 accepted, 9 partial or local only, 16 not started. It corrects a verbal summary given the same day that wrongly said lab integration had not started: Alderley is the primary laboratory with vendor documents, an integration pack, adapter code and accepted LAB-01, LAB-02 slice and LAB-03; no order has been sent and six vendor questions are unanswered.

31 October, Operation 2 package: QA rejected two candidates (`7edf65d`, `3d83633`) and accepted `0e2ac69` with conditions (`PROFILE_OPERATION2_PROPOSAL_20261031.md`). Local evidence only: disposable PostgreSQL shaped like staging, synthetic provider. HELD: not approved and not run, and staging is unchanged since Operation 1. iPhone build under way on branch `claude/iphone-build` in demo mode, with nothing compiled yet.

31 October, Operation 1 COMPLETE: the user approved and ran `install.sql` on staging, and the read-only `verify.sql` then passed every guard with the expected output (ledger of four rows, exact table ACL, 0 profile rows, 2 principals, 4 capabilities, 0 sessions). See the run record in `PROFILE_OPERATION1_APPROVAL_20261031.md`. Staging now has the profile table and athlete B's binding, but no profile has been saved and nothing has been tested through the API. Next: Operation 2 (the profile run) has to be built, reviewed and separately approved, and the IPv6 network finding below still blocks it.

31 October, earlier entry, superseded by the line above. Operation 1 ready for the user's decision: the user ran the read-only staging observations (application state, provider accounts, privileges, metadata digest) in the staging dashboard and every one matches the records; the pinned metadata digest `7248fa89...` is identical on live staging. The install, verifier and rollback also pass locally as a non-superuser owner shaped like staging's `postgres`. Operation 1 remains HELD: not approved, not run, no change has been made to staging. Separate finding: the user's Terminal cannot resolve the IPv6-only staging database host on the current Wi-Fi (no IPv6), the likely cause of the 28 October `ENOTFOUND` (`EH-001_NETWORK_CAUSE_20261031.md`); this blocks Operation 2 and the phone window, not Operation 1.

31 October, Operation 1 (database only) package: the held SQL package for migration 4, athlete B's application binding and the profile capabilities has passed two independent QA passes (first ACCEPT WITH CONDITIONS, second ACCEPT) and a local rehearsal of 12 checks on disposable PostgreSQL 17.6, and is recorded as a held proposal (`PROFILE_OPERATION1_PROPOSAL_20261031.md`). It has NOT been approved or run: no staging, provider or credential access occurred. Before it can be put to the user, the owner's read-only observations of staging (`OWNER_READONLY_OBSERVATIONS_20261031.md`, steps 1 to 5) must be run and compared with the records. Known consequences recorded for the user: athlete A's fence moves from 1 to 3 with two audit rows, the earlier held CORE-05 run becomes unusable, and after a rollback the same install cannot be re-run. Accepted risk: a custom event trigger on DDL could run during the install (cannot read data; any grant it made would fail the exact-ACL check). Operation 2 (the profile run) and the phone window are not yet built.

31 October correction: the acceptance entry below said "all database-backed suites" pass, but it did not include the operator-package tests (`application-install`, `application-managed`, `application-recovery`). The independent design review found, and TL confirmed, one regression from this work: registering migration 4 changed `migrate.mjs`, which the reviewed install package pins by hash, so `application-install/package.test.mjs` failed (`INSTALL_ACCEPTED_SOURCE_HASH_MISMATCH`) and the builder would have produced a four-migration install. Fixed by freezing the accepted installer inputs inside that package (`application-install/accepted/`, byte-identical to baseline `6955b93`, same pinned hashes). All ten operator-package test files now give the same results as the untouched baseline. Failures that remain identically on the baseline come from this copy lacking the original checkouts and commits (`ed1ef4b`, `310f6ad`, `7d168f5`): direct-connection 3, terminal-input 1, worker-diagnostics 1, owner-diagnostics 4, application-managed package 1, application-recovery package 1. The profile slice acceptance is otherwise unchanged and remains local scope only.

31 October: Claude now acts as Technical Lead in this separate private copy, at the user's direction. The original Codex repository is untouched, nothing is pushed, and no staging, vendor, spending or real-data action was taken. The local server-saved profile slice is ACCEPTED at local scope and integrated on `claude/integration` through `2e1000d` after two independent QA passes by a fresh-context reviewer (`docs/release/PROFILE_CANDIDATE_QA_REVIEW_20261031.md`): no authorization bypass or blocking defect; nine findings fixed and re-verified, the rest recorded with dispositions in `docs/claude-handover/TL_REVIEW_PACKAGE.md`. Accepted slices: profile-save validation, the own-profile access policy, `GET` and `PUT /profile` with versioned saves and safe retry, migration 0004 `athlete_profiles` with per-athlete row-level security, the client transport with session binding and renewal, provider sign-in and sign-out wiring, server-saved final onboarding, and cache clearing. Evidence: all database-backed suites on PostgreSQL 17.6, real-client journey test, access-control matrix, reviewer probes, client type-check and tests. No ticket moves to Done: CORE-05 managed proof, whole CORE-06/07/08, FE-02/03 and the physical-phone journey remain open. Migration 0004 is registered here for local use only and must be applied to staging only inside a reviewed managed operation. Open conditions for TL: retention and erasure for immutable receipts and history, a separate admission bucket for `/profile`, coach or consent-limited access, local-only stores kept on the device at logout, and untested React wiring in `AuthContext`. Next: a reviewed combined managed operation (see `PROFILE_STAGING_PLAN_20261031.md`) which needs your specific approval; no managed attempt is authorised by this entry.

29 October evidence review complete: QA `603901a` (integrated `8f20b09`) ACCEPTS the saved network observations and the unchanged fresh one-run proposal only. QA ran no tests or network calls. Specific new human approval, actual readiness, fresh operator safeguards, managed proof and independent cleanup acceptance remain required. Held primary `262a4eab-bc49-482f-b5d2-7ad06dda0e3d` and conditional recovery `210d948a-c6f8-404a-bb6c-8ebf28435f27` are not executable or issued. See CORE05_APPLICATION_PROPOSAL_20261029.md and docs/release/CORE05_NETWORK_READINESS_REVIEW_20261029.md. The proposal's pending-review line is historical; its reviewed bytes are retained. No passwords requested or application authentication attempted in this continuation. No new athlete-facing capability is delivered.

29 October continuation: one assigned credential-free DNS lookup and one actual pinned TCP/TLS observation now pass in the recorded Codex context. The original resolver cause and user-Terminal equivalence remain unknown; no login, SQL or managed application attempt was made. Exact accepted primary/recovery manifests still match. CORE05_APPLICATION_PROPOSAL_20261029.md prepares a fresh one-use action with rejected/non-executable held records; specific permission/readiness and fresh operator preflight remain required. QA is reviewing existing receipts only. The initial diagnostic preflight and local manifest invocation mistakes are retained, with zero managed dispatch. No new app feature is claimed; CORE-05/06/07 and phone/profile gates remain open. Further helper adoption was not forced into unfinished domain routes.

29 October completed build work: the CORE-03 request-validation helper is ACCEPTED and integrated through `2ab3de2` (CORE `c72bedf`, QA `075cd40`). Six owner checks and three distinct independent QA probes pass. TL verified exact reviewed bytes for all five files and the unchanged HTTP dependency, without repeating suites. The helper rejects invalid input safely; routes have not adopted it yet, so this adds no athlete-facing or phone capability. See CORE_03_VALIDATION_ACCEPTANCE_20261029.md. This is manual delivery, not Symphony progress. EH-001 remains ready for assignment; CORE-05 and phone/profile gates remain open. No new resources, managed calls or passwords were used.

29 October build resumption: TL releases the independent CORE-03 request-validation helper through the existing CORE -> QA -> TL workflow, under CORE_03_VALIDATION_RELEASE_20261029.md. This replaces the old exclusive Symphony reservation for that slice; it is not Symphony delivery or activation. Only the helper, synthetic tests and scoped handoff are released. No existing session/runtime wiring changes, managed calls or new resources. EH-001 holds the staging resolver blocker for bounded specialist assignment; cleanup remains reconciled and managed application/phone acceptance remains open. FE-02 still requires accepted CORE-07. No new user-facing capability is claimed at dispatch.

28 October managed result: corrected launcher reached the database connection boundary, which failed with the retained driver error `ENOTFOUND`. One owner connection attempt, zero SQL, no runtime provisioning or athlete login. This is a name-resolution failure, not a password rejection. Hook restored disabled; the three normal postflight reads confirm unchanged baseline and zero sessions/connections/locks. Command retired; one-use permission consumed; no retry. Independent QA has reconciled cleanup and confirmed the run failed and its permission is consumed. CORE traced the actual OS-backed dns.lookup path and proposed one matching credential-free lookup before any further password window. No further probe, managed retry or code change has been made. See CORE05_APPLICATION_MANAGED_RESULT_20261028.md. Managed CORE-05 and the phone/profile journey remain unaccepted.

28 October: the user-run command stopped before password input or any managed application request. TL reproduced a shell-wrapper defect: changing directory adds `OLDPWD`, which the accepted clean-environment guard rejects. Resetting the environment immediately before Node fixes all local pre-input checks without changing the guard or accepted application code. Independent QA has ACCEPTED this one-line wrapper correction only, reproducing the host guard failure/pass independently. Hook restored disabled; normal postflight verifies unchanged baseline and zero sessions/connections. The original result is preserved and the command retired. No password failure or new phone capability is claimed. See CORE05_LAUNCHER_FINDING_20261028.md.

27 October: the current network blocker is cleared. One credential-free direct IPv6/TLS check passed in 482 ms with the accepted CA. A missing temporary test-dependency folder was restored to the exact reviewed bytes, with a persistent local cache retained. The real primary/recovery manifest check matches every accepted pin. No password entry, managed application attempt, behaviour-suite rerun or new agent turn occurred. The prepared one-use operation remains held for specific approval/readiness and fresh managed preflight. See the 27 October update in CORE05_NETWORK_FINDING_20261021.md and readiness-20261027.json. No new phone/profile capability is accepted.

21 October 16:21 UTC: a credential-free check establishes a current network blocker. The staging hostname has an IPv6 DNS record, but the Mac's normal lookup fails and an explicit IPv6 TCP connection returns EHOSTUNREACH. No password, SQL or managed application run was attempted. The Supabase banner concerns project lifecycle operations, not a published Postgres/Auth incident. See CORE05_NETWORK_FINDING_20261021.md. Next: use a trusted IPv6-capable network and verify reachability before private entry; the reviewed managed run remains held for specific approval/readiness. Earlier statements that only permission/readiness remain are superseded by this observed network prerequisite. No new phone capability is accepted.

21 October release preparation complete: the accepted correction is integrated and the clean reviewed CORE checkout 310f6ad is reserved as the execution source. Its actual primary/recovery source inspection matches independent QA pins; both fresh held records reject execution and their run IDs are unclaimed. See CORE05_APPLICATION_NEXT_RUN_20261021.md for the concrete one-use operation, exact manifests, limits and cleanup. Specific managed permission and readiness are the only release holds; no password window is open. The optional new copy failed with a local Git mmap timeout and is absent from the worktree registry; the verified existing CORE checkout avoids that copy and remains ready. Previous failures remain consumed; no phone capability is newly accepted.

21 October local correction complete: CORE's safe parent error reporting and exact driver-timeout classification are independently ACCEPTED by QA 4b29c358 and integrated through d05726e. Four focused CORE checks plus one recovery-binding check pass; QA's actual-driver reproduction passes 1/1 with no network. TL matched exact reviewed package/QA bytes; application runtime, dependencies and security controls are unchanged. Both earlier staging attempts remain failed and cleanup-reconciled, with consumed approvals. The actual connection cause is still unknown. TL is preparing fresh isolated execution manifests and held records for one specifically approved corrected attempt. No private input, new managed run, paid resource or production/main change. Phone/profile acceptance remains open.

21 October continuation: the user resumed the work needed to resolve the failed connection stage. TL dispatched one bounded local correction to the existing CORE specialist and an independent evidence-only cleanup review to QA. CORE may change only application-managed test/operator files to preserve a safe fixed-enum failure category with focused synthetic tests; no timeout, TLS, permission, runtime or provider changes. QA will review the actual candidate before release. Both previous managed approvals remain consumed. No private input or additional managed attempt is authorised by this local continuation. Accepted provider/direct/database/application evidence is reused. No new infrastructure or broad suite is required.

21 October, after the explicit retry: both staging application-session runs failed at the owner connection boundary before runtime provisioning or athlete login (one connection, zero SQL, no child proof). The second run db1c5aeb-896e-4c27-81ad-47c59b0be87a used the unchanged accepted package after the user explicitly requested a fresh password attempt and stopped diagnostic work. Both approvals are consumed and launchers retired. Hook restored disabled; post-run installation/hook checks passed; final inventory is unchanged except timestamp, with zero sessions/connections/locks and disabled restricted roles. TL cleanup confirmed; independent QA pending. Neither wrong password nor network/TLS cause is established because the underlying error was discarded. No further attempt, diagnostic work or agent dispatch is running. Next proposed CORE action is a minimal local safe-error correction then focused QA, held after the user's stop-diagnosis instruction. No password entry is requested. See CORE05_APPLICATION_MANAGED_RESULT_20261021.md. No new athlete/phone capability, paid resource or main/production change. Attributable coding cost remains unknown.

17 October continuation: both saved execution manifests were regenerated locally
and exactly match the reviewed 13 October records. The isolated checkout remains
clean at 52aac715a63956ce5583935868731257f54cfc1d; dependencies are present. The two
prepared run IDs have no ledger entries. No test suite was repeated, no executable
window was issued and no credentials were entered. Storage reports 3.5 GiB free.

Managed preflight cannot yet start: the Supabase dashboard session has expired.
Its GitHub login offered a new Supabase authorization for imulabAdminSupport,
which is the portal account. TL cancelled that authorization and left the existing
Supabase sign-in tab ready for the user to restore the staging-owner login.
No hook, database role, project setting or application data was changed. The exact
reviewed operation remains the next step after correct dashboard access and private
input readiness. No new agent turn, paid resource or managed test was started.
Unrelated untracked docs/commercial, output and sites directories were untouched.

13 October preparation complete: the corrected recovery command is independently
accepted and integrated (CORE 1ae6bd7, QA 5d0dd94, integration 3cd8e27; TL record
52aac71). The new clean execution checkout is pinned to
52aac715a63956ce5583935868731257f54cfc1d. Both source manifests verify the unchanged
accepted dependency/configuration/Node pins. Both held approval records were
rejected by their real validators, with no claim, private input or managed call.

The next action requires specific approval for one synthetic staging application
API check and its exact temporary hook/runtime-role changes, inventories and
conditional failure cleanup. See CORE05_APPLICATION_MANAGED_OPERATOR.md for the
concrete envelope, source hashes and new primary/conditional run IDs. No further
technical decision, new service or spending commitment is being requested.
Existing direct/provider evidence is reused. Profile and phone acceptance remain
open; there is no new athlete-facing behavior from local preparation. Storage is
restored, the QA usage interruption is superseded by completed independent review,
and no further agent work is running for this package.

13 October: the independent recovery command is ACCEPTED locally. CORE
04dd6b5 plus correction 1ae6bd7 and QA a6cdd05/5d0dd94 are integrated through
3cd8e27. QA reproduced and closed a malformed-JWK metadata defect using one
focused regression; the original red evidence is preserved. TL matched all six
CORE and two QA files exactly, with accepted application/primary-operator bytes
unchanged. No redundant suite or managed test was run by TL.

Storage is now 13 GiB free. The removed temporary dependency tree was restored
from eleven identical local packages and three integrity-pinned archives from the
saved tooling lock, with no install scripts. QA independently reproduced the
exact accepted dependency aggregate. The restoration receipt is
 evidence/core05-application-staging/tool-restoration-20261013.json.
No database server was needed or restored for this step.

Next: TL completes the clean execution manifests and held records, then presents
one specific staging application-session approval. Local code acceptance does not
establish managed cleanup readiness, staging API acceptance or the phone journey.
No password entry, managed request, new resource, main merge or production change
occurred. The previous direct-run approval remains consumed. QA/CORE turn durations
were 207.349s, 91.507s and 64.114s for initial review, correction and final review;
these are elapsed time, not measured credit or cash charges. Task-attributable
coding cost remains unknown. Symphony did not gate this work.

12 October latest: CORE completed the recovery-only package at
04dd6b5d0280a9638bc80f0f8e92e1969df05f72. Independent QA has NOT accepted it.
QA's resumed narrow review stopped at the account usage limit after 20.841 seconds,
before new evidence or a commit. The tool reported retry after 13 October 2026
01:49 AM; its timezone was not supplied and this is not a capacity guarantee.
No further retry, replacement agent or model change was started.

TL completed the proposed staging action/cleanup envelope in
CORE05_APPLICATION_MANAGED_OPERATOR.md, including the distinct conditional
recovery boundary and independent final inventory. Recovery integration, exact
clean execution/source pins and held approval records remain pending QA. No
managed approval is being requested prematurely, no password prompt is active,
and no managed request or resource change occurred. Existing local application,
primary operator and direct/provider acceptances remain valid.

A fresh local disk check reports only 305 MiB available. Do not create an execution
checkout or start database tests until adequate space is restored. No user files
were deleted. Next: available QA reviews the preserved candidate; TL integrates
accepted bytes and completes final pins, then requests the specific staging
approval. No new athlete-facing runtime behavior was delivered in this turn.
The QA turn duration is elapsed time, not a measured coding charge. Attributable
credit/cash spend is unknown; no credit purchase or infrastructure spending changed.

12 October: storage and the primary repository are restored. CORE's blocked
PostgreSQL checks now pass and their disposable databases/sockets were removed.
The bounded application staging package a51ef06 is ACCEPTED locally after independent
QA 876687a, integrated as 304872a/0ad8ec5. TL matched all 17 reviewed files exactly.
The accepted application runtime is unchanged; no managed calls or private input.

Managed release remains held for an independent cleanup command if a login token
is lost or logout becomes uncertain. CORE is preparing that narrow contingency
under CORE05_APPLICATION_RECOVERY_SCOPE.md (b74f1aa, clarified 649ac34), reusing the
accepted run8 global-signout evidence. It cannot rerun a failed application test.
QA reviews the new command next. TL then pins both packages and requests specific
one-use managed approval. No user action or credentials are needed now. Phone/profile
acceptance and downstream dependencies remain open. See CORE05_APPLICATION_MANAGED_OPERATOR.md.

12 October application API: ACCEPTED locally after CORE e9fc54c and independent
QA 78e2f02, integrated through 6ba5e78. Real local HTTP now activates and reads the
prebound athlete using persisted session authority, survives reconstruction,
logs out and enforces tested expiry/revocation/A-B isolation. QA found and verified
a narrow deadline correction; original red evidence is retained. TL matched all
14 CORE and 2 QA files, with syntax checks and no redundant suite rerun.

The factory uses synthetic provider transport only in local tests. Actual staging
application-session execution, profile and physical-phone evidence remain open.
The unused router export patch stays unapplied. CORE/TL next own the exact bounded
managed package and QA release gaps, followed by specific user approval. No managed
activation, password entry, paid resource or downstream gate waiver occurred.
See CORE05_APPLICATION_API_RESULT.md. Earlier entries below are retained history.

12 October managed result: the ONE approved direct staging check PASSED at its
bounded database/bootstrap scope. Both restricted roles connected, transaction
clocks and default denial passed, and the synthetic identity has one durable
principal/mapping/fence/audit with no application session. Cleanup is confirmed:
credentials disabled/cleared, both fresh credential attempts denied, and independent
07:04:27 UTC read-only inventory found both roles NOLOGIN/expired, zero role backends
and zero guard locks. Original user/approval history is retained. The command is
consumed and retired, with no retry. Independent QA eed4e97 is ACCEPTED and
integrated at ff59963; TL verified all 11 receipt hashes against that review.
See CORE05_DIRECT_CONNECTION_RESULT.md. Whole CORE-05, active API/profile and phone
acceptance remain open; no downstream runtime gate is waived. Earlier entries are
historical and superseded at this scope. No new resource or spending commitment.

12 October 07:02 UTC: the user confirmed private-input readiness. The single direct
check window is issued until 07:17:05 UTC, with exact executable approval/launcher
and receipt preserved. No managed outcome is yet available. Await the user's
manual private entry and then independently reconcile result, ledger and cleanup.
Do not rerun the command. The earlier waiting-for-readiness entry is superseded.

12 October authorization: the user approved ONE direct staging connection and
synthetic identity-link execution, exact run
5ab11197-73b8-4dff-8ea2-5f3954b9a302 and the published pins. TL rechecked the clean
execution manifest and unused ledger without managed calls. Waiting only for
private database-owner-password readiness before issuing the bounded window.
No retry, wider change or new resource is released. Required cleanup and independent
QA outcome review remain. See CORE05_DIRECT_CONNECTION_OPERATOR.md.

12 October latest: the direct helper is ACCEPTED locally and integrated.
CORE f2a97db / QA 1c94d88 integrated at f54e650 / 66b0d75. All eleven CORE
and both QA files match exact reviewed bytes. Five focused local results reused,
zero QA/TL test-suite reruns. Real private-child SCRAM success, wrong-secret
rejection and cleanup denial close the distinct local delivery gap. Direct TCP
and verified TLS evidence is separate; managed authentication is not yet proven.

The clean execution checkout is pinned to 66b0d7536b2dc29b1d00ccb6dd3d3986742c4863.
Source/configuration/dependency/Node hashes and fresh UUID exclusions are complete
in CORE05_DIRECT_CONNECTION_OPERATOR.md. The held template is rejected by the
real validator; no executable approval, ledger claim or managed call was created.
The required specific permission is now recorded above; private owner-password
readiness remains. No athlete-password or key re-entry is needed.
Both old approvals remain consumed. No new resource, spend commitment or main
merge. CORE-05, active staging/profile and physical-phone acceptance remain open.
The earlier usage interruption is superseded by completed CORE and QA turns.

12 October current execution: direct staging TCP and verified TLSv1.3 both
PASSED with the existing pinned CA/hostname and zero authentication attempts.
The intended narrow next step is the direct helper in
CORE05_DIRECT_CONNECTION_PACKAGE.md. No new service or spend was introduced.
CORE's implementation turn stopped at the account usage limit before edits; it
has NOT implemented this package. QA's source/log review also stopped at the limit.
Its exact partial report is preserved as an interrupted draft in evidence; the
stale reachability paragraph and direct-only assessment are not final acceptance.
No replacement agent, model change, managed retry, password prompt or extra test.
Next owner actions: CORE implements the bounded direct helper; QA independently
reviews it before TL integration and a concrete managed approval. Existing provider
and local session evidence remains accepted; staging binding and phone remain open.
The tools reported retry after 12:14 PM on 12 October; this is a usage-system
message, not a guarantee that capacity is then available or an automatic resumption.

11 October log finding: the consumed continuation has exact-run-correlated
Supavisor password-authentication rejection for imulab_session_runtime, including
28P01 in one matching client event. The owner connection succeeded. Four safe
CSV projections and all six read-only queries are preserved with hashes in
CORE05_POOLER_LOG_FINDING.md. No raw logs or credentials exported, no new login,
managed mutation, password entry or test retry. Pooler password-cache lag is a
documented hypothesis, not a proven cause. CORE owns a bounded source/evidence
review and smallest supported correction proposal; QA independently reviews it.
Managed execution remains held and phone acceptance remains open.

11 October latest managed result: the single corrected continuation FAILED at
RESTRICTED_PROOF/PROOF_FAILED. Provisioning and credential-disable/password-clear
COMMITs were acknowledged, but no verified connection identity or completed binding
was returned. A later read-only staging observation at 21:49:29 UTC found both
restricted roles disabled/expired, no role backends or guard locks, and the retained
user/approval without a completed principal/mapping/audit/session. No recovery write.

The one-use approval is consumed and its launcher retired. No managed retry or
further password entry is released. CORE diagnosis 9dfdd0c and QA reconciliation
6317e1e are complete, integrated 0b522df/e722c09; TL verified 11 receipt hashes and
both handoff/report files. No tests or managed checks were repeated by either agent.
Confirmed tooling defect: worker error reporting loses the failing substage/class
and can replace it during teardown. The underlying operational cause is unproven.
The bounded local diagnostic correction is now ACCEPTED: CORE 92e8544,
QA e2c9058, integrated b102496/320ee72. TL verified all eight changed files against
QA hashes. Ten focused local tests passed and were reused without QA/TL reruns,
including actual child IPC, redaction and separate work/teardown failures. Complete
synthetic proof telemetry fits 2352/4096 bytes; reply fits 361/4096. Diagnostics
never authorize cleanup and runtime/privileges remain unchanged.

TL's separate catalog-only staging read at 22:18:15 UTC confirmed both roles still
NOLOGIN and all six listed connection-metadata privileges present. QA reconciled
its three saved artifact hashes. This establishes no missing listed grant now;
it is not authentication, query-execution or historical-cause proof. No broader
permission is justified. The original connection cause remains unproven and no
managed retry, new approval window or credential request has been started. See
CORE05_WORKER_DIAGNOSTICS.md for the accepted scope and evidence. The next managed
proposal must identify the still-missing child stage/error classification, reuse
accepted evidence and obtain its own bounded release; consumed commands stay retired.
See CORE05_APPLICATION_CONTINUATION_RESULT.md.
Whole CORE-05 and phone acceptance remain open. Existing provider/local evidence
is preserved; no new paid resource, deployment or main merge occurred.
Earlier execution entries below are retained history, superseded where stated.

11 October approval update: the user approved the exact bounded staging database
connection/bootstrap check and then instructed TL to continue. The execution
package and source pins are unchanged. Only private-entry readiness for the existing
database owner password remains; no executable window or managed call has started.
No athlete Auth passwords, key re-entry or repeated provider tests are required.
See CORE05_APPLICATION_CONNECTION_OPERATOR.md for the recorded scope and reference.

11 October: the application store is installed in actual Supabase staging and
independently accepted (QA a0101a2). The exact catalog, migrations 1/2/3 and two
restricted NOLOGIN roles match the saved receipts. No application credentials,
identity rows, hook activation, deployment or new spending were introduced.

The bounded application connection/bootstrap helper is now independently accepted
and integrated: CORE 337b86b, QA 7fb9b76, integration 79d0fc3/68faeb2. TL caught an
integration-only input conflict before any private entry. CORE a50a829 fixes it;
QA 002c91d accepts the fix, integrated ae5f732/09316e8. The final reader and both
validator dependencies match QA's exact hashes. Reused 20 original local results
and six targeted correction checks; QA/TL reran no tests. Credential-free TLS to
the staging pooler also passed at 1a10008. This is not database authentication.

Next: the exact bounded temporary database-role connection and synthetic identity
link check in CORE05_APPLICATION_CONNECTION_OPERATOR.md. Its managed credential
and data changes require the separate approval reserved by the previous NOLOGIN
installation decision. No athlete Auth passwords or repeated provider tests are
requested. The helper is not yet executed in staging. Whole CORE-05 and the phone
milestone remain open. CORE-06/07/08 and FE-02/03 retain their prerequisites.

The10 October entries below describe accepted preparation before this installation.

10 October: local session lifecycle is ACCEPTED for inactive integration.
CORE `bc4b352`, independent QA `6bfca69`, integrated `948503c`/`cf25367`.
Activation, durable expiry/revocation and logout-before-provider-cleanup are
implemented; all seven integrated tested hashes match. Reused 64 local results
(62 leaves plus two parents), with zero QA/TL reruns or managed calls.
The supported Supabase verifier/current-user/local-logout adapter is also accepted:
CORE through `86a0938`, QA `e9c1222`, integrated through `b91fcdc`. The modern/legacy
provider-error and malformed-JWKS findings are fixed, with failure history retained.
Reused 41 owner results; QA reran only its one distinct regression, which passed.
Integrated source/test hashes, dependency pin and QA guard match reviewed evidence.
The local application-store/bootstrap/composition package is now accepted:
CORE `24075d0`, QA `e46425a`, integrated `15e48be`/`2298043`. Its nine tested hashes
match, with original migrations unchanged. Reused 22 store and 22 persistence
results; QA/TL did not rerun them. No managed SQL, private input, new resource or
paid service was used. The three local packages are complete at their stated scope.
Whole CORE-05, staging application and phone/profile acceptance remain open.

Read-only managed inventory now SUCCEEDED using native Chrome controls after the
extension connection timed out. Staging is PostgreSQL17.6; the application schema,
migration ledger and two proposed restricted roles are absent. No login test,
provider setting, privilege or application data changed. Exact receipt and next
bounded CORE installation-package grant: CORE05_APPLICATION_STAGING_INVENTORY.md.
The installation proposal is now accepted: CORE03d7a7f, QA647f572, integrated
ba6da92/0f80e78. One focused local packaging test passed; QA/TL reused it and
verified exact hashes. No managed installation has occurred. Next is the specific
permission for the reviewed private schema and two NOLOGIN roles, followed by
one atomic install and its read-only verifier. See CORE05_APPLICATION_INSTALL_OPERATOR.md.
No password entry or new spending is needed. CORE-06/07 and dependent runtime
work retain their prerequisites.

The user resumed authorised development without a numerical coding-cost cap,
requiring productive bounded work and reuse of valid evidence. No enforceable
pound-denominated cap or verified monetary usage counter is available. Historical
infrastructure approval is separate from coding costs; no new infrastructure
spending commitment has been made. Symphony remains off this milestone's path.

The inactive database session clock is ACCEPTED: CORE 7bcd84d, QA 22e1e9f,
integrated c89bf83/1e6edb8. Ten focused local tests are reused; integrated hashes
match reviewed source. No provider checks were repeated. TL c712162 adopts the
online/signed-anchor direction for inactive implementation only, explicitly
replacing the old SQL-reader mechanism and allowing only bounded read-only Auth
checks inside SQL. Frozen security outcomes and active release holds remain.
The inactive session-authority adapter and final pre-COMMIT check are also
ACCEPTED: CORE e802cb0, QA 41a3ba3, integrated fda47ec/771f89c. Its 32 focused
local results include expiry during receipt/audit/activity writes, safe replay,
retry/uncertain-COMMIT handling and corrected server-side timeout containment.
Integrated hashes match reviewed source. No managed test was repeated.
The lifecycle increment is now accepted as recorded above. All application
routes remain inactive pending full binding.

Run13 independent QA review is COMPLETE: 79bfbbee928433f6e3574e0f6f2b325a20be6c65,
integrated at 9acadda. TL accepts the observed source-value provenance for all
three synthetic sessions and the unchanged original anchor across A1 refresh.
All four signed samples match; all 38 artifact hashes reconcile. Scoped cleanup
is verified. This completes the bounded evidence review without another login,
password entry, test or managed call. See E1_RUN13_RESULT.md and
../../release/PLATFORM_E1_RUN13_REVIEW.md.

The complete in-window receipt procedure FAILED: capture completed 69 ms late.
Its original record stays failed. QA distinguishes that procedure from the
frozen security guarantees; no 45-second browser interval is prescribed by
those guarantees. This is not whole E1-02, CORE-05, runtime clock binding or
phone acceptance. CORE owns the separately gated runtime/clock work; TL owns
its reviewed adoption and release decision. No managed retry or private input
is released. Any later request for further proof must identify the specific
unmet guarantee and reuse this accepted provenance evidence.

The execution entries below are retained history where superseded.

Current local follow-through: the run12 collection repair is committed at
d6792fb. Twelve focused offline checks pass; the source manifest matches all
11 committed files. The local browser rehearsal recovered a displaced target
and captured within 17,291 ms of the 45-second cue. No managed call was made.
QA wrote tooling-only acceptance with no concrete blockers, but its turn hit
the account usage limit before commit/final message. TL preserves the unchanged
review and its provenance. See E1_COLLECTION_REPAIR.md. The automatic approval
review could not send QA the additional rehearsal note because of that usage
limit. No replacement agent, additional spending or managed retry was used.
CORE-05 and the physical-phone milestone remain open.

Run12 completed the 16-call managed observation schedule: three logins,
current-user checks, refresh with the original-session claim preserved, and
three cleanup responses followed by rejection of the exact signed-out tokens.
QA independently reconciled the saved evidence and scoped cleanup at cf93b0f,
integrated as b6f31a1. See E1_RUN12_RESULT.md and
../../release/PLATFORM_E1_RUN12_REVIEW.md.

The required independent database comparison was missed during the 45-second
window. TL's temporary observer hid a process-enumeration error, and Chrome was
no longer on the prepared query. This is TL-owned collection failure. A local,
non-network diagnosis at 3dd925f confirmed process lookup works in the scoped
escalated context. Stable query targeting and observer error handling still
need proving locally before another managed proposal.

The token hook is disabled; email denial remains enabled. The final inventory
at 18:38:55.755889 UTC has zero sessions for the five named fixtures and no
canary account. QA relied on retained accessibility text for hook status:
the screenshots alone obscure that badge. No tests or managed calls were
repeated by QA. No new spending or runtime changes were made.

The original disposition remains OBSERVED_NOT_ACCEPTED. CORE-05, authoritative
session source, runtime clock binding, D02/D03 and phone acceptance remain open.
The one-use approval is consumed. No further password entry or managed retry
is released. TL owns the collection remedy; no user action is needed now.

## Historical execution notes

The following entries preserve earlier states and permissions. The current
disposition above supersedes conflicting preparation or pending-review claims.

Current operator update: the user approved the one new bounded staging window
and confirmed private-input readiness. Chrome automation is unavailable: session
setup/tab discovery timed out even after selecting the current Chrome binding.
No staging action, credential entry, approval claim or Auth request started.
The new approval is unconsumed. TL must restore browser access and gather fresh
safeguards before releasing a command; no approval repeat is needed. Last verified
state remains hook disabled with zero fixture sessions. Earlier NOT APPROVED
statements below are superseded only for this exact next window.

10 October current position: both synthetic accounts successfully signed in to
actual Supabase staging in run11. The collector stopped at the B1 local-clock
comparison before refresh and the independent database inventory window. QA
accepted the retained run11 evidence and cleanup at a0dab3c (integration a77dc2c).
The hook is disabled, email denial remains enabled, and the five-fixture inventory
shows zero remaining sessions. No physical-phone capability is accepted yet.

The narrowly scoped non-authorizing collector correction 6a31912 is independently
accepted by QA954fd9f (integration150606e). TL released its exact source pin at
9c70d85. The one held pin check and clean launcher manifest passed. Together with
retained results,39 distinct checks have passing evidence; no full suite or
managed check was repeated. Initial failed assertions and their corrections are
preserved. See evidence/platform-e1/run11-clock-release-2026-10-10.json.

Remaining authentication proof: collect the original-session claims and compare
three sessions/four samples with the independent database inventory inside the
fixed45-second window. Runtime clock authority and CORE-05 acceptance remain
separate gates. Run11's one-use permission is consumed; the next specific window
is prepared but NOT APPROVED in CORE05_MANAGED_HOOK_OPERATOR.md. No private entry
or activation is released. TL owns the next managed action after approval; QA
owns independent acceptance. CORE retains runtime ownership and is currently
usage-blocked. No replacement agent, paid resource or new spending was started.

## Historical execution notes

The following entries preserve earlier states. The current disposition above
supersedes conflicting preparation, activation and pending-review statements.

Run11 evidence and scoped cleanup are independently reconciled by QAa0dab3c,
integrateda77dc2c. TL begins the exact local non-authorizing collector correction
in PHONE_AUTH_FOCUSED_ATTEMPT.md. Both cross-clock relations remain explicit
diagnostics; source/runtime acceptance stays gated on independent evidence.
No managed retry, private entry, runtime change or new spending is released.

Run11 completed and stopped at the B1 original-session clock check:
AFTER_VALIDATOR_CLOCK. All three actual staging logins returned200; A1/A2 online
checks passed. No refresh or independent anchor window was reached. Cleanup
returned204 then exact-token403 for each session; hook is disabled and the
18:11:32 UTC fixed-five-fixture inventory shows zero sessions. See E1_RUN11_RESULT.md.
Approval is consumed; no retry or password entry is released. QA independently
reviews retained evidence and the bounded clock-validation technical question.
A single later read-only clock observation cannot prove the earlier skew amount.
No phone/CORE-05 acceptance, new resource, spending or security relaxation.
TL owns follow-through; no user action or product decision is needed now.

Run11 is PREPARED, NOT EXECUTED. Source078483e; runf588aaeb-00dd-4914-897e-3401f140d076.
User explicitly approved the single window. Fresh signup/Data API safeguards,
five-fixture zero inventory, one provider403 email-denial event and hook package
verification are retained. Token hook is temporarily ENABLED for this approved
attempt; email denial stays enabled. No launcher claim or provider login yet.
The new command must finish private entry before19:18:42 London. Immediately
on completion/failure/expiry, TL must disable the hook and perform scoped cleanup
inventory; do not replay or reset a consumed claim. SQL tab459155505 is prepared
with the exact anchor inventory, NOT RUN, for the fixed45s observation window.
Existing Chrome tab459155502 is on hook controls. Do not commit/change source
before this approved command is consumed or explicitly withdrawn.

10 October19:03 London: user explicitly approves one fresh bounded staging
window with the accepted input correction2885dfa/QAeadab93. TL prepares fresh
actual safeguards, email denial, hook verification and source-bound launcher.
Only the existing v2 A/B, reserved canary, reviewed hook and cleanup are in scope.
No new privilege, resource, account/password, spending or runtime acceptance.
No test has executed yet; previous run10 remains consumed and must not be replayed.

10 October: the local private-entry correction is ACCEPTED AS TEST TOOLING.
TL2885dfa is independently reviewed by QAeadab93, integrated8e8de40. The entry
screen now checks each hidden field immediately and permits correction within
the original deadline, without printing values or weakening final validation.
Focused local evidence: 11 input test nodes and6 affected binding/composition
checks passed. QA reused valid results without reruns. No managed action ran.

Run10 remains BLOCKED BEFORE PROVIDER DISPATCH, with accepted scoped cleanup.
The user confirms intended formats; the actual rejected field is still unknown.
Run9's session-anchor cause is also unresolved. Existing staging login/refresh/
logout evidence is retained; CORE-05 and the physical-phone milestone stay open.
TL owns the next bounded managed check; QA owns independent result acceptance.
A further specific window is prepared in CORE05_MANAGED_HOOK_OPERATOR.md but is
NOT APPROVED. Do not request private input or replay the consumed run10 command.
No new resource, privilege, password change or spending commitment is needed.
Earlier entries below are history, superseded by this current disposition.

10 October run10: BLOCKED BEFORE PROVIDER DISPATCH, PROTECTED_BINDING_INVALID,
zero probe-dispatched Auth calls. QA e7cb48f, integrated12646c3, independently
accepts the retained evidence/cleanup with the documented null-ledger limitation.
Token hook is disabled; email denial remains enabled; five-fixture inventory
shows zero sessions. No runtime/CORE-05/phone acceptance or managed retry follows.

User confirms the intended key/password formats meet the stated rules. The exact
entered field remains unknown and must not be recovered or guessed. TL takes a
narrow local test-tool assignment to check each hidden entry immediately and
allow correction inside the existing deadline. CORE remains idle; its domain
ownership is unchanged. Existing QA will independently review the small delta.
No private entry, provider action, new paid resource or replacement agent needed.

10 October: the small diagnostic correction is ACCEPTED FOR TEST TOOLING ONLY.
CORE1b08e48 is integrated f4554ab; independent QA4ea90cf is integrated3d0c33a.
Fifteen existing focused passes were reused; no tests or managed calls repeated.
TL centrally updates only the operator's exact accepted probe digest under the
recorded one-file assignment. The proposed single diagnostic staging window is
described in CORE05_MANAGED_HOOK_OPERATOR.md; activation/execution remains held
for specific approval because run9 consumed the previous one-attempt permission.
No phone/runtime acceptance, new paid resource or password entry is claimed.

10 October: CORE completed the local diagnostic change and 15 focused tests
passed before its chat hit the usage limit. TL preserved the unchanged tested
bytes in CORE candidate 1b08e48b869256fbf1359548eee3f4b5ec3a1b71; its worktree
is clean. Ownership passed for exactly three granted files. Independent review
is dispatched to existing QA; candidate is not integrated or accepted yet.
No tests or managed login were repeated. Run9 remains stopped; hook stays disabled.

User operating instruction: keep updates brief, continue authorised work, reuse
valid evidence, and avoid unnecessary agent turns, repeated checks and broad
reviews. Preserve security, ownership and independent acceptance. Do not infer
authorisation for new spending or relax gates to reduce cost.

10 October next action: TL releases the local-only run9 diagnostic correction
to existing CORE, scoped in PHONE_AUTH_FOCUSED_ATTEMPT.md. It must identify the
failed timestamp guard without changing checks, cleanup or exposing values.
QA reviews the small committed delta afterward. No managed retry, hook activation
or password entry is released. This is not a phone/runtime acceptance.

10 October, run9 current result: **BLOCKED / SESSION_ANCHOR_INVALID** after a
successful actual staging login (HTTP 200). Fresh email denial passed (403).
The timestamp numeric/time guard failed before refresh or anchor comparison;
the report does not retain the precise failed predicate. CORE diagnosis e8c68805
is integrated as919b8d9. See E1_RUN9_RESULT.md for exact source/evidence and the
bounded backend-engineer handover. Do not infer a password failure or a working app.

The custom-token hook is disabled, email denial remains enabled, and the separate
11:45:31 UTC inventory shows zero sessions across the five synthetic fixtures.
The one-use approval is consumed. No managed retry or further private entry is
released. QA source a81d35e4, integrated a548cc1, independently reconciles all preserved
artifacts and scoped cleanup without mismatch. CORE and QA are complete.
TL owns the next bounded technical action after review. No user product decision
or password is needed now. CORE-05 and the phone milestone remain unaccepted;
run7/run8 acceptance is preserved. No new paid resource/service or runtime change.
Coding token/currency cost remains unknown; no date forecast is made.

Earlier entries below are historical and superseded where they conflict.

10 October11:01 UTC: scoped session-anchor mode CORE46238820d61d709e7efe9cc346c0f989dcb19def
and independent QAa531307142c8a18c276b8245c911ac7babd7be5b are ACCEPTED AS TEST
INSTRUMENTATION/REVIEW ONLY, integrated asf297735 and7b0065a. CORE23 local tests
and QA7 independent focused cases pass. No prior baseline or managed schedule was
repeated. TL verified exact source hashes/10-file scope and unchanged launcher,
private-input and hook SQL. QA found no blocking issue in the mode, disabled
installation record or one-attempt procedure. No runtime/CORE-05/phone acceptance.

The exact next gate is user approval for one temporary activation and bounded
synthetic session-anchor attempt, followed by disable/verification and actual
cleanup inventory. Existing approval covered installation while disabled only.
TL owns activation/proof after approval; QA owns independent result acceptance.
CORE/QA are now completed. No new service, paid resource or spending commitment.
Elapsed specialist turns: CORE599.616s, QA411.899s. Task monetary usage is unknown.

10 October10:52 UTC: the approved private session-start function is now INSTALLED
AND VERIFIED on the existing Supabase staging project rmypuzdijophgopiyixy.
Fresh signup/Data API/email safeguards and fixed-fixture inventory passed; the
exact installer succeeded once, and the verifier returned the reviewed body hash
with matching ownership, SECURITY INVOKER/search path and direct/effective ACLs.
Custom Access Token remains unconfigured and inactive; Send Email denial remains
enabled. No login/refresh was run, no role/bypass grant or paid resource was added.
Evidence: `evidence/platform-e1/session-claim-disabled-install-2026-10-10.json`.

The installation gate is complete. CORE owns the bounded session-anchor test
mode; QA owns its independent review; TL owns the future approval-gated activation
and one managed attempt after that review. No new password entry is needed now.
CORE-05 and the physical-phone profile milestone remain unaccepted.

10 October current action: independent QA closed the hook-package review at
c967ad5e5f3a6c41d3fcf04e6720dc8eb07d78d5 with no blocking findings, reusing saved
results without a test rerun. CORE d66942b is integrated as0d4ad54; QA is integrated
asd22a67f. The user has explicitly APPROVED installing and verifying this exact
private function in existing synthetic staging WHILE DISABLED, including guarded
removal of unchanged test objects if needed. Activation remains unapproved.
TL owns fresh settings/preflight, one installation attempt and exact verification.

CORE is actively implementing the bounded session-anchor observation mode under
PHONE_AUTH_FOCUSED_ATTEMPT.md, turn01a1256b-acf3-79f0-9075-8042aec60011.
It adds the original-session claim check and fixed independent inventory window;
no runtime, hook SQL, frozen semantics or launcher credential mechanism changes.
QA will review only the new behavior after the source is committed. No password
entry is requested while that tool remains incomplete. Phone sign-in/profile/
restart remains undemonstrated; run7/8 login/refresh/logout evidence is preserved.
No new paid resources or spending commitment. Earlier usage-blocked/unintegrated
entries below are historical and superseded by this update.

10 October latest: CORE's hook package is committed at d66942b, with42 local
checks. TL's revised read-only preflight passes on actual managed staging.
QA independently reproduced42 package checks and passed6 additional cases
(7 reported nodes including their container). Its turn then failed on usage
before the final review/commit. TL preserved original/corrected outputs, exact
test source, hashes and verified empty temporary state under
`evidence/core05-managed-hook-qa/`. No successful test was repeated.

Final QA disposition and specific managed approval remain open. d66942b is on
CORE's clean branch, not yet integrated; no installation/activation is authorized.
An attempted TL clarification to QA also failed at automatic approval review
because of usage, not an unsafe-action determination. No retry, new agent or
purchase is used to bypass that failure. Current specialist turns are stopped.
See CORE05_MANAGED_HOOK_RELEASE.md and CORE05_MANAGED_HOOK_OPERATOR.md.

Managed login/refresh/local/global logout evidence remains independently verified.
The hook and application boundary proof remain unfinished, so CORE-05 and phone
sign-in/profile/restart are not accepted. Remaining order is CORE-05/06/07/08,
FE-02/03 and device checks. No new password entry or user product decision is
needed now. No new paid service/resource was created. CORE package turn elapsed
854.814s; QA turn elapsed767.111s, including its wait for the source pin. These
are elapsed times, not billable token/currency measurements. Task coding cost
remains unknown; no new infrastructure charge or completion-date claim is made.

10 October local CORE experiment ACCEPTED AS TEST EVIDENCE ONLY: corrected source
0efac8b70f3845d0b8e108b9e2b13c8dbe74e4e3 and independent QA0c98948 are integrated
at36b3366. QA reproduced69 original SQL results, found a verifier uncertainty
mapping defect, and independently passed6 focused correction cases. Original red
evidence is preserved. TL's one combined integration run passes75/75, with zero
failures/skips, private-socket cluster removal and no external network attempts.
Runtime and managed settings are unchanged; whole CORE-05 is NOT accepted.

See CORE05_BOUNDARY_BINDING_PROPOSAL.md for the exact proposed D-02/D-03 changes
and next gate: reviewed real-adapter/managed-hook package with body/hash, ACLs,
synthetic restrictions, rollback and specific managed approval before execution.
The proposal is NOT IN FORCE. No new user product decision or password entry is
needed now; do not ask for a blanket grant approval. CORE-06/07/08 and FE-02/03
retain their dependencies. The next visible demonstration remains phone sign-in,
server-persisted profile and restart. No new visible app capability is claimed
from local SQL or fixtures. Current specialist turns are completed, not running.

10 October continuation: QA source a776790089e0810e1d5a5b4c11553259e01d8cef,
integrated as a4fdf9c, independently verifies run8's exact artifacts, chronology,
source/approval/ledger pins and global-logout observations. No blocking inconsistency
was found; no managed test was repeated. Both local/global schedules now have
independent artifact review. CORE-05 and phone/runtime acceptance remain open.

TL restored isolated pg8.23.0 and PostgreSQL17.6, with scripts disabled then the
inspected relative-link step. The existing disposable helper passed actual
version, no TCP, private0700 socket, runtime no super/bypass and full cluster
removal. Exact pins/lock/results are committed at d1e3735. No repository dependency
or cloud resource changed. The environment blocker is resolved. CORE resumed in
turn01a1253d-9d5f-7c23-a0d7-371065a6d6ab and a completed file-change tool confirms
implementation is actually continuing under the existing bounded test-only grant.
No completed candidate test result is claimed yet. No further user action or
password entry is needed for this local work. Earlier blocked/pending entries
below describe their recorded time and are superseded where noted here.

10 October run8 completed: the managed global-logout schedule succeeds. A1's
original/refreshed credentials and A2 are denied after global logout; A1 refresh
is denied; B remains valid until cleanup. All 22 calls completed, ledger exit 0,
exact source/report pins reconciled. Separate read-only inventory at09:48:15 UTC
confirms zero session rows for the five named fixtures. See E1_RUN8_RESULT.md.
Run7's local logout is independently QA verified. Run8's independent QA review
is pending; TL reconciliation does not replace it. No further private entry or
managed replay is requested. The command is consumed and source hold released.

CORE began the local boundary experiment but turn01a12531 failed on usage after
137.659 seconds. Three incomplete, untested CORE files are preserved only on
codex/core05-boundary-candidate at071070b84a383fe895b49bb5bb6624eb4d36717a.
No candidate tests or runtime acceptance are claimed. Disposable PostgreSQL/pg
tooling is missing; TL owns restoration/release, CORE owns implementation and QA
owns independent review. No specialist retry, dependency install or credit
purchase occurred. G1/G2, CORE-05 and downstream phone gates remain open. No new
user product decision is required now. Earlier preparation entries below are
historical where superseded by this result.

10 October next critical-path work: CORE disposition `96c0cba` confirms the
existing bridge cannot be installed unchanged with current managed authority.
TL proposes a supported invoker token hook for the original-time source and
a fresh provider check at each SQL authorization boundary. QA `cf1f615` finds
no specific weaker provider-only logout ordering in the inspected comparison,
but equivalence is unproved and both D-02/D-03 currently prohibit integration.
TL releases only the bounded local experiment in CORE05_LOCAL_EXPERIMENT_RELEASE.md.
No contract, runtime or managed setting is changed. The original Supabase support
inquiry remains unanswered in recorded evidence; it need not block this local
experiment. Global logout subsequently completed in run8 above.

10 October run7 provider observations succeeded: A1/A2/B1 login and online
identity checks, A1 refresh, selected local logout, original/refreshed token
denial, preservation of A2/B1 before cleanup, and revoked-refresh denial all
completed against managed Supabase.22 calls, matched consumed ledger, exit0.
Separate read-only inventory at09:26:39 UTC confirms zero session rows for the
five named fixtures; accounts/identities remain. Exact report retains
OBSERVED_NOT_ACCEPTED/API_OBSERVATIONS_ONLY, with no CORE-05 acceptance.
See E1_RUN7_RESULT.md and run7-reconciliation evidence. Independent QA source
`b8b3db9` verifies the artifacts, pins, chronology and bounded observations;
no tests or managed calls were repeated. No new private entry is requested.
CORE-owned G1/G2 and downstream phone prerequisites remain open; global logout
is subsequently observed in run8 above. Source hold released after
reconciliation. Main, production and frozen contracts unchanged.

10 October independent QA completed: source `bbcb5c3`, integrated as `7917da5`,
accepts the bounded E1 parser correction and verifies the preserved run6 evidence.
Two focused independent tests pass; no broad suite or managed call was repeated.
The user is ready for the remaining checks. TL is preparing one fresh, source-bound
local-logout run with the same working v2 synthetic accounts and refreshed safeguards.
No command has yet been issued. Global logout, G1/G2 and phone/runtime acceptance
remain separate gates. See docs/release/PLATFORM_E1_ERROR_CODE_RUN6_REVIEW_2026-10-10.md.
No new paid resource or service has been created; task-attributable coding cost
remains unknown. Older blocks below are historical where superseded.

10 October local logout-check correction completed: supported Supabase legacy
responses put numeric HTTP status in `code` and machine reason in `error_code`;
the probe selected the number first. Two focused regressions failed before the
fix and all46 affected local checks now pass. Only probe parsing, its tests and
the exact operator hash pin changed under recorded three-file TL reassignment.
Unknown/malformed/conflicting errors still fail closed. See
E1_ERROR_CODE_CORRECTION.md. No new agents, managed calls or password entry for
this step. Correction source is `c25fa2dc6da6791471b88a0e5b86016458287345`; the
additional committed receipt/TTY check, pinned bootstrap manifest and ownership
gate also pass. Full live logout, independent QA and CORE-05 G1/G2 remain open;
old managed evidence and main are unchanged.

10 October actual managed login now demonstrated: run6 at approximately08:53 UTC
completed18 requests. A1/A2/B1 sign-in and online identity checks returned200;
refresh returned200 with stable subject/session and changed refresh token. Local
logout returned204; subsequent original-token online check returned403. The probe
stopped on unrecognised error classification, retaining BLOCKED rather than
waiving the check. Provider Auth log says Session not found for a cleanup/user403.
Separate read-only inventory at08:54:49 UTC proves zero residual sessions for
new and prior A/B, with no canary account. See E1_RUN6_RESULT.md and exact report,
ledger, provider log and inventory in run6-reconciliation evidence.
CORE owns the narrow test-response parsing issue; raw managed body absent, numeric
code precedence remains a hypothesis. No further agent or retry started. Remaining
logout assertions, G1 transaction-current authority, G2 original session start,
registered QA review and CORE-05/phone acceptance remain open. Do not rerun the
consumed command; source hold is released after reconciliation. No secrets retained.

10 October run6 READY FOR PRIVATE ENTRY: v2 A/B verified confirmed, unbanned,
one identity and zero sessions by actual read-only inventory at 08:46:42 UTC;
prior run5 A/B also have zero sessions. CORE literal binding update `318cf44`
integrated as `d30e1ce1b8dc3edab114591f001265305c74d51e`; TL independently reviewed
all six changed lines against actual evidence. Ownership and one focused binding
test pass. Additional child review failed on usage, was not retried, and is not
claimed as passed. No further agents or broad test cycles are authorized for this
immediate operator attempt. Fresh flags remain signup/Data API disabled and
constant-denial email hook enabled; synthetic canary returned exact403 at
08:51:24 UTC. One-use run `d023f34b-b8e3-4cbb-b979-a0955eae2624` is NOT_RUN, issued
08:52:08 UTC, latest receipt deadline 09:01:42 UTC (10:01:42 London). Preserve
HEAD until execution/reconciliation/expiry; do not reuse approval or old credentials.
See `evidence/platform-e1/run6-approval-2026-10-10.json`. Three private inputs only.
CORE-05 and phone login remain unaccepted pending actual managed evidence.
User reports £200 spent and cannot sustain this cost; no itemised task billing
is available. No new paid infrastructure/service created; no cost guarantee.

10 October password handoff correction: actual current Supabase account details
provide email recovery only, with no direct password-change field. Email delivery
remains blocked. TL corrected its prior instruction and opened Create new user
for `e1-athlete-a-20261010-v2@imulab.invalid`, Auto confirm checked, entering
only the synthetic email. User must enter/save a unique password of at least
12 characters and submit. No v2 account creation is claimed yet; no deletion,
credential read, recovery email or managed security-setting change occurred.
Use v2 A/B only after actual creation/inventory and scoped source binding review.
No further test is running or issued.

10 October run5 result: local `PROTECTED_BINDING_INVALID`, zero managed calls,
cleanup NOT_NEEDED and CORE-05 unaccepted. Matching one-use ledger claims are
consumed; null ledger outcome matches the pre-dispatch validation path. The user
confirms one or both replacement passwords are shorter than the tool minimum
of 12 characters, and elects to change both privately in Supabase. No password
is read/requested and no completed credential change is claimed. Independent
source review found no three-field mapping defect. See
`evidence/platform-e1/run5-reconciliation-2026-10-10.json`.
Post-run read-only inventory remains pending because the user took control of
Chrome. No managed lifecycle/phone milestone acceptance, automatic retry or
security-rule change. New actual receipts and a new source-bound one-use command
will be required after confirmed private changes. Existing approval/source hold
is closed for this consumed pre-dispatch failure; ledger bytes remain untouched.

10 October 08:37 UTC run5 release: source `ba93dd1fefed41d620d4d7b72bda0aa1595034f9`
is pinned after independent source attestation and 29 passing affected integration
checks. Actual preflight at 08:35 UTC retains signup/Data API off and the approved
email-denial hook on. One synthetic canary was rejected with exact Auth403 at
08:36:11 UTC. Read-only inventory at 08:36:44 UTC confirms replacement A/B each
confirmed, unbanned, one identity and zero sessions; canary absent. Fresh one-use
`logout-local` approval `43da41f9-5a82-49ad-9ead-efdab701ec28` awaits user private
entry. Latest receipt deadline 08:50:34 UTC (09:50:34 London), with two-minute
field and existing overall entry limits. See `evidence/platform-e1/run5-approval-2026-10-10.json`.
Exactly three fields and a double-exec dedicated-terminal command apply.
Execution is NOT_RUN, managed lifecycle/CORE-05 remain unaccepted. Hold HEAD and
reviewed source until the run is reconciled or expires. No new resources or paid
services; attributable coding cost remains unknown. Symphony is not a dependency.

10 October replacements verified: user privately created A and B. Actual
read-only SQL inventory at 08:30:51 UTC confirms A subject
`877d91bc-055f-4be0-b1aa-b8f6ea21dd4a` and B subject
`7072de1c-eb1f-442c-bd3f-756a769777ec`, each confirmed, unbanned, with one identity
and zero sessions. Canary remains absent. See replacement-fixtures and
replacement-inventory evidence dated 2026-10-10. No credentials were read.

CORE's four-file three-entry correction `93fec5d` is independently accepted for
test-tool integration only and integrated as `42982a5`. The independent reviewer
ran all 29 affected offline/PTY checks with zero failures/skips. TL's ownership
check passes for all four granted files. This preserves the original execution
gates, binds known synthetic identities before prompting and uses dedicated-shell
`exec` so late input cannot execute as commands. No runtime/CORE-05 acceptance.
The replacement binding source `fefc6ff95a5ab47e525555d213ca5011852ac1de`
is independently accepted and integrated as `3c8f2d9c30b5a8675ef144d51704ee1f3f4b33aa`.
Its three-file ownership gate passes. All 29 affected checks also pass on integration
with no failures/skips. Only fresh managed receipts and a one-use approval remain
before the next bounded test. E1_PRIVATE_ENTRY.md now describes three fields and the stopped state.
No managed lifecycle call has yet succeeded; phone dependencies remain unchanged.
The CORE correction turn took 430,332 ms elapsed, not a monetary usage estimate.
Coding cost remains unknown; no new resource/service or Symphony work occurred.

10 October 08:22 UTC containment: automatic approval review initially rejected
blocking the old test accounts because testing authority did not explicitly
cover revocation. TL then obtained the user's specific approval for a 24-hour
block of A and B. Both dashboard operations succeeded and each now displays
`User banned until 11 Oct, 2026 09:22` (London). No account was deleted, no password
was read, and no signup/email/project-security setting changed. See
`evidence/platform-e1/synthetic-account-blocks-2026-10-10.json`.

The block is temporary and does not rotate passwords or erase shell history.
The old subjects must remain excluded from future managed runs; any extension,
deletion or permanent credential remediation requires an explicit scoped action.
Historical containment step, now superseded by the verified replacement inventory above:
TL prepared replacement A's dashboard Create user form for
`e1-athlete-a-20261010@imulab.invalid`, with Auto confirm user checked. The user
must privately create/submit its password; no creation is claimed yet. B will
follow, then authoritative inventory and exact-source fixture rebinding. No new
timed run is issued while user input/review prerequisites remain unresolved.
CORE's granted three-field test-tool correction is confirmed in progress in
turn `01a124e4-d1c3-7ba1-9870-e7ba9af11c0f`, not merely dispatched. Runtime
acceptance and the phone milestone remain open.

10 October operator clarification: the user confirms `command not found`
appeared after entering the athlete login and password. The test had returned
to an ordinary shell after timeout. Treat the test password(s) as potentially
recorded in local shell history; no history or secret is inspected or requested.
Do not reuse these passwords in a fresh run. User was asked to stop entering
values. The supported password-recovery route is being checked; the dashboard
offers email recovery only, so no reset email was sent and the denial hook was
not changed. Any new credential entry/submission remains the user's action.

CORE has been dispatched through its existing specialist chat for the exact
four-file test-tool correction in AGENT_ROSTER.md: three private fields, fixed
synthetic identities checked against approval before entry, and dedicated-terminal
`exec` launch preventing late input from returning to an interactive shell.
All existing execution/security gates remain. No managed run or dependent app
ticket is released. This corrects the operator workflow, not delivered identity
or phone functionality; coding cost is unknown, no resource/service was added.

Run4 follow-up: the user reports Terminal displays `command not found`.
Which entry produced that message remains unknown. TL asked whether it followed
the starting command, a requested value, or `finished`, with no credentials or
raw Terminal output requested. Do not issue another run until this is resolved.
Independent read-only reconciliation agrees the captured launcher run stopped
before network dispatch and its report/ledger/inventory are consistent. This is
not registered QA acceptance of managed identity.

10 October run4 result: the redacted launcher report records
`TERMINAL_INPUT_TIMEOUT`, `managedCalls: 0`, `cleanup: NOT_NEEDED` and
`core05Accepted: false`. Matching run/approval claims show the one-use approval
was consumed; the null outcome fields match the reviewed pre-dispatch failure
path. The attempt stopped 120,018 ms after claim. This does not by itself prove
which input field was reached. TL requested only the safe step/status line from
Terminal, never credentials, to diagnose the entry issue before another attempt.

Separate read-only managed inventory at 08:10:24 UTC confirms both confirmed
synthetic subjects still have one identity each and zero sessions; canary remains
absent. See `evidence/platform-e1/run4-reconciliation-2026-10-10.json` and its exact
report/inventory links. Login, online validation, refresh and logout remain
unexecuted. This is not a demonstrated provider compatibility failure. No cleanup
mutation, new approval or retry was performed. The source hold is released; old
approval and ledger bytes remain unchanged. No resource/service was created;
coding charges remain unknown. Symphony was not involved. Phone dependencies
and CORE-05 acceptance remain open.

10 October 08:03 UTC fresh bounded run4 release: the visible staging UI again
confirms public signup and Data API disabled, with the approved constant-denial
email hook enabled. One synthetic invitation at 08:01:51 UTC returned the exact
403 denial. Read-only inventory at 08:02:47 UTC confirms the expected confirmed
A/B subjects, one identity each, zero sessions, and no canary account. Evidence
is in `evidence/platform-e1/*run4-2026-10-10*`. No settings changed.

TL released one `logout-local` invocation, run
`d4c66a71-a7e8-4398-bdd1-794b8d06e19a`, pinned to
`497e34c349aaf6fd0f5c6cecc96086e13649f928`. Independent read-only source review
matched all 11 working/committed files and the Node binary. Credential-free
approval/receipt validation passes. The conservative receipt deadline is
08:15:57.699 UTC (09:15:57 London); private entry and final validation must finish
before it. Execution is NOT_RUN at release. Preserve HEAD and all approval/ledger
bytes until reconciliation. The designated redacted report is
`/private/tmp/imulab-e1-run4-report-d4c66a71.json`. No CORE-05, dependent runtime,
phone or release acceptance is implied. No new resource/service cost was incurred;
coding cost is unknown. Symphony was not involved.

The following browser interruption is resolved by the user's bringing the
Supabase tab forward; retained here as execution history.

10 October phone-login resumption: the user's next priority is a working phone
login. The actual prerequisite remains managed identity verification, followed
by accepted CORE-06/07 and the session/profile tickets. The two synthetic account
passwords are now confirmed found by the user, who is reopening Terminal for
private entry. No password is requested in chat or read by tooling. Fresh run4
preparation encountered a browser-control interruption and then a blank staging
page. No run4 invitation, managed lifecycle call or timed approval has been
issued. The immediate blocker is fresh browser evidence, owned by TL; the user
has been asked only to bring the existing Supabase tab forward. The prior
source manifest is not permission to execute without fresh managed receipts.
Read-only iPhone build preparation is complete: the existing EAS preview targets
a physical iPhone, while development targets the simulator. Exact signed build,
device provisioning, preview environment bindings and phone-reachable staging
API still require evidence. The older hybrid preview example is unsuitable for
this milestone. See ATHLETE_JOURNEY_MILESTONE.md. No build or dependent runtime
is released. No new resource/service was created; coding charges are unknown.

Run3 is reconciled as expired with no designated report, run claim, approval
claim or outcome file present at 07:49:57 UTC on 10 October. See
`evidence/platform-e1/run3-expiry-reconciliation-2026-10-10.json`. No managed
lifecycle execution is recorded for that invocation; this is not a fresh
provider-session inventory. The source hold is released and old approval bytes
remain unchanged. Any new run requires fresh observations and an exact new
source approval. The prior independent credential-free review passed all run3
digest, source, fixture and freshness bindings; it did not execute the test.

9 October run3 release: the user confirmed private-entry readiness after the
usability correction. Fresh UI observations show public signup/Data API disabled
and the reviewed email-denial hook enabled. One canary at 20:24:02 UTC returned
403 with the exact constant denial message. Read-only inventory at 20:24:43 UTC
shows A/B each have one confirmed user/identity and zero sessions; canary absent.
TL issued run `2d2acc5a-22ee-4a7f-b639-37f8742bd4af`, `logout-local`, bound to
accepted source `4df9ad12945c7e86e50fdbefd132045ba5a9fc51` and current observations.
The credential-free bundle passes schema and digest validation. Its conservative
receipt deadline is 20:38:21.964 UTC. All private entry and the final validation
must finish before then. Preserve HEAD until this run is reconciled. No ledger
claim or managed lifecycle execution has occurred at issuance; run2 remains
consumed. Evidence and approval are under `evidence/platform-e1/*run3*`.
No runtime, CORE-05, phone or release gate is waived.

9 October private-entry usability correction: CORE delivered `ff97a46`,
integrated as `2f4f1f8`, with numbered steps, hidden-entry instructions and safe
progress/failure messages. No entered value or length is displayed. Each field
allows two minutes, within a seven-minute overall cap. Approval consumption,
final freshness checks and provider/security scope are unchanged. All 27 affected
integration checks passed. Independent source review identified one test timing
race; CORE corrected it at `6d654fb`, integrated as `e14b8cd`, and the reviewer
confirmed closure. All 15 affected launcher checks then passed on integration.
Only three granted CORE test-tool files changed; ownership and source identity
checks pass. This correction is ACCEPTED FOR TEST-TOOL INTEGRATION ONLY.

See `evidence/core-e1-harness-2026-10-09/private-entry-review.json` and the updated
`E1_PRIVATE_ENTRY.md`. No managed call or new execution approval was issued.
Run2 remains consumed and closed. Next action is fresh managed receipts and a
new source-bound approval when the user is ready for private input. CORE-05 and
the phone milestone remain open. CORE's two scoped turns took 190,825 ms and
38,456 ms; these are elapsed durations, not billable cost. Actual coding charges
are unknown. No paid resource or service was created; Symphony was not involved.

9 October 19:46 UTC actual execution result: run
`b953c99b-d412-4a0f-999b-c4247ee90c91` stopped with
`TERMINAL_INPUT_TIMEOUT` before managed dispatch. The exact report records
`managedCalls: 0`, `cleanup: NOT_NEEDED` and `core05Accepted: false`.
The durable approval was consumed before private input and will not be reset or
retried. Null outcome fields match the pre-dispatch failure path. A separate
read-only managed inventory at 19:46:19 UTC confirms A/B each still have one
confirmed user, one identity and zero session rows; the canary remains absent.
See `evidence/platform-e1/run2-reconciliation-2026-10-09.json` and the exact
report and post-run inventory linked there. Independent source review agrees
with this classification; it is not registered QA acceptance of managed identity.

The email-denial safeguard is demonstrated. Login, online session validation,
refresh and logout remain unexecuted. This is an operator-input blocker, not an
observed Supabase compatibility failure. TL is awaiting clarification of the
Terminal prompts before issuing another window. No further provider, spending
or privilege approval is needed for the existing bounded scope. The source hold
for run2 is released; its approval and ledger remain unchanged. CORE-05 remains
open and the recorded phone milestone dependencies remain in force.

Execution/cost: this attempt made no managed Auth calls and created no paid
resource. Additional coding cost is unknown. Symphony was not involved. The
following entries are historical observations and superseded release statuses.

9 October 19:35 UTC replacement release: the user confirmed Terminal/private
input readiness. Fresh managed checks again show signup/Data API disabled and
the reviewed denial hook enabled. One canary at 19:32:39 UTC was denied with the
exact 403 hook message. Read-only inventory at 19:34:38 UTC shows A/B each have
one confirmed user/identity and zero sessions; the canary remains absent.
Evidence is in `evidence/platform-e1/*run2*`.

Run `b953c99b-d412-4a0f-999b-c4247ee90c91` is released for one `logout-local`
invocation against source `11b47e025c0d9170e730c4862b0dfec472b81796`.
Credential-free bundle checks pass without network. The conservative receipt
deadline is 19:46:39 UTC, including the check after hidden credential entry.
Execution remains NOT_RUN pending the user's local terminal command. Preserve
HEAD until execution/expiry is reconciled. No CORE-05 or phone gate is waived.

9 October 19:29 UTC expiry reconciliation: the user reported the first test
window expired. The designated local report, run claim, approval claim and
outcome file are all absent. No execution of that launcher invocation is
recorded; this does not replace a fresh managed session inventory. The original
approval and evidence remain unchanged. See
`evidence/platform-e1/run1-expiry-reconciliation-2026-10-09.json`.
No replacement approval has been issued. TL will wait for private operator
readiness, then refresh the actual preflight/canary/inventory and issue a new
run UUID/source approval. Old timestamps and the expired command must not be
reused. Login, refresh and logout remain unexecuted, and CORE-05 remains open.

9 October 15:35 UTC bounded run release: exiting Chrome full-screen restored
native page navigation. Fresh signup, Data API and enabled-denial-hook checks
are retained in `evidence/platform-e1/preflight-run1-2026-10-09.json` and its
supporting artifacts. One fresh canary at 15:29:25 UTC returned Auth `/invite`
403 with the exact constant denial message. Read-only inventory at 15:34:03 UTC
again confirmed A/B each have one confirmed user and identity, zero sessions;
the canary has no user, identity or session. No project configuration changed.

TL issued run `6e75338a-77a7-4cb7-90a2-a5878b6fac33`, `logout-local`, against
reviewed committed source `cc248f956566262be00ada886be5b1bd9c759bbd`. The
credential-free bundle passed schema and digest checks without network. Its
unused execution window has now expired. All input had to finish before the
conservative receipt freshness deadline of 15:40:29 UTC. Evidence
and approval are under `evidence/platform-e1/*run1*` and
`run1-approval-2026-10-09.json`. The source hold for that expired run is released.
No lifecycle or CORE-05 acceptance follows from issuing the approval.

9 October demonstrated managed result: the actual Supabase Auth invitation
request returned 403 with the exact message **Email delivery is disabled in
synthetic staging.** The two Auth log entries at 15:13:45 London time describe
one submitted request, not two invitations. TL preserved the screenshot and
exact UI text. Fresh SQL verification independently matched the reviewed constant
body and restricted ACLs. The completed dashboard filter shows no matching canary
account; a database session inventory has not yet run. See
[evidence/platform-e1/email-canary-managed-2026-10-09.json](evidence/platform-e1/email-canary-managed-2026-10-09.json).
QA independently accepted the bounded historical hook-path observation at
`2a30581`, integrated as `7746683`. All four reviewed artifact hashes match.
This is not a current timed receipt, SMTP audit or authoritative zero-session
inventory. See docs/release/PLATFORM_E1_EMAIL_CANARY_2026-10-09.md. No managed
access was delegated to QA.

The earlier missing-log cause is resolved. Native browser access was restored
when the user brought the tab forward. The old unsaved query tabs remain intact.
The read-only public signing-key endpoint also returned HTTP200 with one
ES256/P-256 key. These checks do not establish login/session compatibility.
Login, online session validation, refresh and logout remain NOT_RUN.

CORE's protected operator `c52215a` is integrated as `00b2675` with its prior
independent review. CORE then delivered the executable launcher `b6d3aca`, now
integrated as `029aca3`: clean startup, pinned Node, disabled core dumps, hidden
terminal input, a durable one-use approval ledger and isolated credential FD.
TL independently reviewed source, ran all 22 focused tests successfully and
passed three additional adversarial groups. Integration files are byte-identical;
the actual clean-host check and committed-source manifest pass. A separate review
subagent hit usage before completion and was not retried; no acceptance is
attributed to it. This is test-tool acceptance only, with no runtime/shared/
migration/frozen-contract change. See
[evidence/core-e1-harness-2026-10-09/launcher-integration.json](evidence/core-e1-harness-2026-10-09/launcher-integration.json).

9 October fixture provisioning verified: after the user reported creation, TL
executed the prepared read-only exact-fixture inventory in staging. At
15:09:23 UTC, A and B each had exactly one confirmed user, one identity and zero
session rows. The canary had zero users, identities and sessions. The immutable
synthetic subjects and exact query reference are retained in
[evidence/platform-e1/fixture-inventory-managed-2026-10-09.json](evidence/platform-e1/fixture-inventory-managed-2026-10-09.json).
The existing access-token lifetime is 900 seconds; refresh replay detection is
enabled, with a 10-second reuse interval. No setting was changed. See
[evidence/platform-e1/session-settings-managed-2026-10-09.txt](evidence/platform-e1/session-settings-managed-2026-10-09.txt).

Next executable input is private operator entry of the two passwords and public
publishable key. The user has been asked only whether the passwords are available,
never to disclose them in chat. Fresh timed preflight/canary/inventory receipts
and an exact source approval are still required before launch. Current Chrome
navigation stopped rendering after the verified observations: the settings URL
changed but its body remained stale, then blank after reload; direct tab binding
timed out. Native Terminal control was explicitly unavailable for safety reasons,
so the user must open/use the ordinary local terminal for hidden credential entry.
No launcher approval was consumed, login attempted or password accessed. These
are operator/tool limitations, not a demonstrated provider login failure. The
historical canary and inventory must not be re-dated to satisfy a fresh receipt.
No provider, spending or privilege decision is required for the approved scope.

Execution/cost: CORE's operator and launcher turns took 662,893 ms and 932,573 ms.
QA's narrow evidence review took164,094ms. These are elapsed durations, not
billable token or cash amounts. Actual coding
charges remain unknown. No new paid service/resource was created.

LAB completed the targeted existing-document review in 254,379 ms and commit
`3ef1242` is integrated. It supplies six redacted questions with source locators
and supported mapping decisions, with no credential access, vendor call or runtime
change. Alderley owns answers to the undocumented vendor details; LAB owns their
reconciliation. The phone profile milestone remains gated by CORE-05/06/07/08,
FE-02/03 and applicable QA/device checks. FE-02 remains held until CORE-07 passes.
No new paid resource or service, main merge, deployment or runtime acceptance.
Actual additional coding cost is unknown. Symphony is not a dependency or a
contributor to these changes. No completion-date forecast is claimed.

9 October integration: the corrected CORE E1 test harness is **ACCEPTED FOR
TEST-ONLY INTEGRATION** at `001bf27`. QA's original findings (`9afa54b`) and
corrected delta (`e2073dc`) are integrated as `cfc2cec` and `89f39f0`.
All 15 harness tests pass on integration. QA independently passed all eight
unchanged adversarial probe groups against the exact corrected source. CORE and
QA ownership gates pass; all four CORE and six QA files match their reviewed
commits. No application runtime, frozen contract, migration or main change.
See [CORE_E1_HARNESS_REVIEW_2026-10-09.md](CORE_E1_HARNESS_REVIEW_2026-10-09.md).

The user has parked remote design-preview sharing and wants the two prospective
athletes to receive a complete session. The first phone milestone remains:
synthetic invited athlete signs in, saves a profile, restarts and sees that same
profile. CORE-05 managed proof is still required, followed by the recorded
CORE-06/07/08 and FE prerequisites in ATHLETE_JOURNEY_MILESTONE.md. FE-02 is held
until CORE-07 is accepted. No managed or athlete runtime acceptance follows from
these local tests.

Next technical action: complete the controlled synthetic fixture provisioning,
collect fresh bounded-run receipts and run the reviewed launcher. The canary
Auth cause and launcher implementation are resolved. No phone gate is waived.

Alderley's supplied test endpoint and response IP are recorded without its key in
ALDERLEY_TEST_HANDOFF_2026-10-09.md. Exact auth header, agreed synthetic panel/sample
identifiers and callback authentication remain unverified. No lab call or order
was sent. The key was not placed in source, evidence or specialist instructions.

Execution/cost: CORE's actual turn ran 433,930 ms before a usage failure; QA's
independent review and delta turn ran 701,115 ms. These are elapsed tool-reported
turn durations, not billable token or price measurements. Actual coding charges
are unknown. No new paid resource or service was created. Existing approved
Supabase/Render estimates are unchanged and are not a verified invoice. Symphony
made no delivery contribution to this change and was not a dependency. There is
no new pilot completion-date forecast.

8 October design correction: the current runtime preview does not implement the
user's later V2 Performance Map brief. The missing uncommitted design prototype
has been recovered from the design chat and rendered locally. The user's supplied
Performance Centre page is now a concrete visual reference; the reference-to-app
mapping and first three-screen review scope are recorded in
[DESIGN_RECONCILIATION_2026-10-08.md](DESIGN_RECONCILIATION_2026-10-08.md).
This is recovered design work, not application implementation or acceptance.

8 October visible preview: the unchanged athlete prototype is open locally at
http://localhost:8088/ with verified synthetic mock-provider sign-in. This is a
web design preview, not managed staging or physical-device acceptance. See the
resumption record for launch conditions and the development-bundle configuration
defect found during setup. No new runtime feature is accepted.

8 October execution result: the approved staging Send Email denial hook is now
**ENABLED**, with fresh before/after body/ACL verification and public signup
still disabled. See evidence/platform-e1/email-denial-binding-2026-10-08.json.
Managed email canary and identity lifecycle remain NOT_RUN. CORE's explicit
resumption reached initial inspection then hit execution usage; no candidate
or worktree change, no automatic retry. See BUILD_RESUMPTION_2026-10-08.md.

**8 October build resumption:** the user's Supabase direction supersedes the
older provider-selection hold below. Frozen security semantics and CORE-05
managed evidence/privilege gates remain. Alderley is primary; live Inuvi is
optional; no live Acculabs connector is planned. Historical Inuvi and Acculabs
records are both in migration assessment scope. Portal code is reference-only
unless a component proves useful; the read-only assessment added no app runtime.
See [BUILD_RESUMPTION_2026-10-08.md](BUILD_RESUMPTION_2026-10-08.md) for the exact
CORE test-harness release, milestone, authority and cost reconciliation. The
integration runtime remains e0dae743 before this documentation update; no new
identity, lab, phone or release acceptance is claimed. Symphony is not a dependency.

Historical dated records below retain their evidence; where they say neither
provider is selected, the 8 October user-direction reconciliation supersedes that
statement only. It does not turn unexecuted managed checks into accepted work.

**4 October independent archive design:** TL confirms the additive boundary in
[S3_ARCHIVE_DESIGN.md](S3_ARCHIVE_DESIGN.md): a separate Node recovery process and
private London S3 archive, with no live API fallback, provider migration or change
to TL-02. The design, bounded ARCH-01–07 tasks, threat model, current price model
and independent synthetic acceptance plan are complete. No S3 implementation,
resource creation or managed recovery acceptance is claimed. Account/access,
IAM owner, recovery operator and worker isolation remain unverified; the user
has been asked for non-secret account/owner references. See
[S3_ARCHIVE_TICKETS.md](S3_ARCHIVE_TICKETS.md),
[S3_ARCHIVE_COSTS.md](S3_ARCHIVE_COSTS.md) and
[S3_ARCHIVE_ACCEPTANCE.md](S3_ARCHIVE_ACCEPTANCE.md).
The next archive demonstration is a synthetic report/correction, primary-file
loss and exact-version restore with real permission-denial evidence. It is
separate from the still-blocked athlete staging journey and Symphony activation.
No Object Lock, real-data retention duration, broader AWS stack or recurring
service has been enabled. Eligible app work keeps its existing releases.

**3 October E1 safeguard reconciliation:** QA's exact SQL/ACL delta review
`0fcc4cf` is integrated as `c072131`. The constant email-denial function was
installed and read-only verified in the already approved synthetic staging
project. It remains **unbound to the Send Email hook**; no synthetic identity
lifecycle test has run. Installation is not proof of email-hook execution,
provider session compatibility or CORE-05 acceptance. The managed bridge hold
and all downstream identity/policy gates remain. The protected test-credential
mechanism is still unresolved; no credentials are requested in chat.

**2 October platform decision update:** the user has approved the business
requirements for E2 (recovery/residency), E3 (history/retention/key separation)
and E4 (managed operations), and bounded E1 identity evidence work. The exact
approval and final decision standard are preserved in
[PLATFORM_REQUIREMENTS_2026-10-02.md](PLATFORM_REQUIREMENTS_2026-10-02.md).
These business questions are closed; technical recovery/control evidence,
managed identity compatibility and support quotations remain outstanding.
Neither provider is selected. The historical 1 October review's
**INSUFFICIENT EVIDENCE** conclusion remains pending this evidence, not pending
repeat approval of the same business requirements. The final recommendation must
choose a five-year architecture after independent QA/red-team review.

[PLATFORM_E1_EXECUTION.md](PLATFORM_E1_EXECUTION.md) releases test/review work
without provider-specific runtime changes. QA completed its independent review at fc0a33b, integrated as6467b4d; five
protocol checks pass, all nine managed groups remain unexecuted.
CORE's 1 October attempt and single 2 October retry failed on account usage
before tools; no CORE evidence was produced and no further retry was sent.
TL continues the staging preflight and narrowly scoped safeguard proof.
The existing Pro/Micro Frankfurt project remains the approved E1 target. The
2 October no-email candidate subsequently passed the final 3 October QA review
and installation checks recorded above; hook binding and managed lifecycle
evidence remain outstanding. A fresh read-only catalog preflight also passed. Supabase confirmed
submission of the authorized recovery/support quotation inquiry; reply pending.
The user requested a finished review and clear decision, citing credit cost.
No further broad review runs are dispatched; managed evidence gates remain open. See PLATFORM_DECISION_CLOSEOUT_2026-10-02.md.
The managed session-bridge privilege hold remains. Existing app acceptance,
main, frozen TL-02 1.0.0 and downstream dependency holds are unchanged.

Reconciled 30 September 2026 against current branches and registered tasks.
Local identity correction and independent evidence now include 29 September. This current-state record replaces the accumulated
historical status paragraphs; the exact reviews/evidence and Git history retain
those events. Cost/timing questions do not pause or reduce authorized work.

TL-02 **1.0.0 FROZEN** at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`.
Local CORE-05 candidate: `dfc91087b7850244b5203e2448fd77091b2f2e6d` (local review passes; unintegrated).
Runner integration: `8a77cb8af6303336df76cbe4165c90d0f185bc20`; QA design review: `dbad9b2`.
Main remains `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`.
SPRINT_PLAN.md, BACKLOG.md and OWNERSHIP.md remain authoritative; all seven
baseline hashes, seven freeze artifact hashes and 186 original assignments are
preserved. TL alone integrates, edits shared files and accepts Done.

## What works and what the evidence establishes

| Category | Current position | Evidence and limit |
|---|---|---|
| Existing prototype | Athlete/results/plan/coach screens predate this sprint | Screen presence is not staging persistence, trusted identity or release acceptance. |
| Accepted athlete/reviewer/coach safety behavior | Tab-bar hook fix; truthful Garmin availability; false reviewer attribution removed; privacy-safe coach avatars/empty roster; unsafe product suggestions suppressed | FE-01/FE-T01, LAB-01, COACH-01, WEAR-01, COM-01 in INTEGRATION_REVIEW.md. Focused/local integration proof; no phone journey claimed. |
| Accepted backend runtime foundation | Safe user responses, enumeration/seed/startup guards, transactional repositories, bounded HTTP body transport, explicit browser origins, safe AI-route exceptions and fixed request/concurrency limits | CORE-01/02/04 plus CORE-03 transport20a4b19, shared catches58eef2d, origins ef94ee7 and admission9f2c678. CORE_04_REVIEW.md and the CORE_03_*_REVIEW.md records contain independent evidence. Whole CORE-03 and trusted identity/policy cutover remain open. |
| Specifications/fixtures | LAB-03, COACH-02, EXP-01, QA-02 unbound scaffold, COM-02/03 and WEAR-02 preparation accepted | WAVE_2_PREPARATION_REVIEW.md and evidence/wave2-preparation. No parent runtime acceptance inferred. |
| Candidate identity runtime | CORE-05 dfc9108 corrects two independently found authority/guard defects; TL executes 92 passing regression results and 8 passing independent probe groups | CORE05_LOCAL_BRIDGE_REVIEW.md. Local correction review passes. Actual managed defaults conflict with this candidate; four focused PostgreSQL 17.6 tests reproduce the restrictions. Managed installation and lifecycle remain unproven. Not integrated or accepted as whole CORE-05; no new visible staging journey. |
| Real staging / physical journey | No accepted complete athlete, authored-review or scoped-coach journey on managed staging/physical phone | Managed session, profile, ingress, publication, plan/response and open-screen revoke proof remains outstanding. |
| Release/security | NOT PASSED: canonical 13 pass / A45 failures / 300 blocked | evidence/core04-acceptance; no waiver. C10 fixture incompatibilities resolved separately. Device, recovery, support and final release gates remain. |

## Next demonstration and release order

**Independent work accepted:** CORE-03's bounded HTTP transport slice is
integrated at **20a4b19965e2da45884a8879390c166d5d3c730f** (CORE source357e892,
cherry-pick73a3180). TL reviewed the owner code, applied the shared router adapter
and passed 15 focused, 16 existing CORE, 14 integration and 6 independent actual-server
checks. See CORE_03_TRANSPORT_REVIEW.md and evidence/core03-request-bounds/.
The subsequent origin-policy slice is integrated at
**ef94ee76256d2976e16baeb42b2784cad1ab669c** (CORE source4e157b4). TL preserved
the exact owner files after a usage interruption, reviewed them and passed15
origin tests,15 existing transport tests and16 CORE/backend tests. Independent
checks on the combined actual local server passed20 origin,19 shared-router error
and6 transport checks. The three shared AI-route error catches were separately
accepted at58eef2d. See CORE_03_ORIGIN_REVIEW.md and CORE_03_ROUTER_ERROR_REVIEW.md.
The rate/concurrency slice is now integrated at
**9f2c6782d19215ab1d45100adcc71bf010ae8ff2** (CORE source597361f), with the TL route
classifier at bb2fa9b. Fixed shared budgets reject excess work before dispatch,
retain slots across disconnect until actual settlement and reserve bounded
health capacity. Seven independent actual-server scenarios passed on an immutable
candidate matching integration exactly;46 admission/origin/transport and16 CORE
tests passed. Integrated origin/error/transport checks remain20/19/6 passing.
See CORE_03_ADMISSION_REVIEW.md. No new staging athlete, reviewer or coach journey
is claimed. LAB's scoped order-exception correction is also accepted at
**2b04c4d2270506b595e472098fd6d9a50252b1c9** (source7894399): vendor exception text
is no longer saved, proven duplicates receive safe409 and unknown persistence
exceptions receive safe500. TL independently passed11 cases, plus2 integrated LAB
runtime regressions and16 CORE/backend checks. See CORE_03_LAB_ERROR_REVIEW.md.
The prototype's local201 after a provider failure and outbound-before-persist
ordering remain explicitly unaccepted LAB-06 lifecycle behavior; no real order
or live lab acceptance follows. Whole CORE-03 remains OPEN: schema helper/canary, complete route
registration, remaining domain error/log controls and deployment/provider limits.
Approved deployment origins and proxy behavior also require review. No dependent runtime is released.
CORE-05 is not a prerequisite for these completed local safety slices.

**Latest TL-owned client correction:** shared HTTP errors no longer copy request
paths/email queries, response bodies, network exception text or JSON parser output
into displayable errors. Existing login/missing-workspace/success behavior is
preserved. Thirteen focused tests and all14 unchanged shared-provider regressions
pass; full client typecheck and focused lint pass. See CORE_03_CLIENT_ERROR_REVIEW.md
and evidence/client-error-redaction/. This is local client safety evidence, not
CORE-07/FE-02 or a staging journey. The remaining outbound order state/retry work
is LAB-06 under the authoritative backlog; it remains Conditional and held for
CORE-06/TL-03. Earlier references to LAB-04/05 for that lifecycle were inaccurate.

**LAB source-range correction accepted:** source d2ec101 plus test reconciliation
7d3ae41 are integrated through5f0d12c. The prototype no longer overwrites supplied
vitamin D/folate/ferritin ranges and pre-overlay statuses with unapproved targets.
TL independently passed8 cases;18 integrated LAB checks and the backend check
including16 CORE tests pass. Existing stored fields are preserved, not recovered
or clinically approved. See LAB_02_SOURCE_RANGE_REVIEW.md. Whole LAB-02 remains
OPEN for source flags, analyte/unit identity and approved versioned interpretation;
no live ingress, staging or phone acceptance follows.

**TL diagnostic correction:** getGarminBackendHealth now requires the expected
literal health response, redacts exceptions and retains its abort timer through
body parsing with cleanup on failure. Eight focused and14 existing provider tests
pass; client typecheck passes. Focused lint has0 errors/2 unchanged import warnings.
See BACKEND_HEALTH_REVIEW.md. This is local diagnostic correctness, not Garmin,
identity, database or staging readiness. The user confirms no Supabase reply;
TL's read-only support UI check exposed only the email-routed submission form.

**Alderley documentation now reviewed:** the user confirmed the lab and TL located
IT-INT-001 v1.0 and IT-INT-002 Imulab v1.1 in Downloads. ALDERLEY_INTEGRATION_REVIEW.md
records the exact source comparison; a six-page Word pack and ZIP with three
synthetic JSON examples are ready for the user to share. This advances vendor
mapping, not ingestion acceptance. The pack requests auth/ACK/retry/revision/
time-zone/catalogue confirmation and resolves neither the contradictory arrival
wording nor the missing correction metadata by assumption. No live endpoint,
credential or vendor message issued. LAB-02/04/05 and clinical/staging gates remain.

The next visible demonstration is **an invited synthetic athlete signs in, saves
a profile, restarts the physical-phone app and returns to the persisted profile**,
with logout/account isolation also shown. It requires CORE-05/06/07/08,
FE-02/03 and applicable FE-05/QA-04/device configuration. CORE-04 is accepted.
Before that phone milestone, the first achievable real-service checkpoint is
managed login/current-session validation, refresh and logout with synthetic users.
It now first needs the authorized supported bridge-free identity assessment,
verified mail denial, protected synthetic fixture configuration, actual provider
executions and independent review. No bridge installation is presumed necessary;
any changed frozen semantics still require explicit review.

The complete requested blood → authored review → versioned plan/response → scoped
coach sharing/revoke → corrected-history journey is mapped, with every dependency
and evidence requirement, in ATHLETE_JOURNEY_MILESTONE.md. Synthetic ingress is
never reported as live lab integration. The map identifies COACH-07/08 Full-scope
reassessment/adherence separately from Pilot plan responses. No automatic
personalisation or clinical ranking is claimed or newly added.

The approved local bridge correction is complete at dfc9108. CORE wrote the
bounded changes; after its usage interruption TL reviewed and recorded those
exact files, then independently tested an immutable archive: 92/92 regression
results and 8/8 independent probe groups pass. Both QA findings are locally
resolved. QA's original execution evidence is preserved at a66af76, integrated
as 1caf148; historical findings on 5a07ba0 remain intact. The corrected CORE worktree is clean. See CORE05_LOCAL_BRIDGE_REVIEW.md and
evidence/core05-bridge-recheck/. The approved Supabase project now exists and is
Healthy. Actual read-only preflight found PUBLIC privilege and installer-role
constraints that the current candidate correctly rejects. CORE began the bounded
compatibility follow-up, then hit an account usage limit after writing its tests.
TL preserved those tests at **975adda5c2dd8293b8fec1666cd33142544902fc**, fixed one
CREATE DATABASE test-setup error and independently passed all four on PostgreSQL
17.6, with 75 candidate source/test blobs unchanged and disposable clusters removed.
These tests prove the restrictions, not a compatible managed installation.
See CORE05_MANAGED_FINDINGS.md and evidence/core05-managed-feasibility/.
No managed-provider compatibility or complete CORE-05 acceptance is claimed.

The user approved the bounded local bridge implementation on 25 September;
CORE_05_BRIDGE_DECISION.md records the exact boundary. CORE-05 requires compatible local code, a reviewed immutable managed-verification
candidate, actual isolated Supabase proof and independent acceptance. Then release
CORE-06; TL CORE-07 follows CORE-05/02 and protected wiring needs CORE-06.
FE-02 remains held until accepted CORE-07. CORE-08/11 follow CORE-06/04.
COACH-03 still needs CORE-06; LAB-05 still needs LAB-02. No CORE-05-dependent runtime is
released by this status update. Existing specialist delivery does not depend on
Symphony; eligible work can use the approved worktree/TL review workflow.

## Blockers, ownership and decisions

| Item | Owner / exact next step | User action |
|---|---|---|
| E1 supported identity compatibility | CORE + TL + QA: evaluate bridge-free supported APIs first against frozen guarantees; provider-check timing and trusted session-start age require exact proof. Historical installer restrictions remain evidence, not proof all Supabase designs fail | No new product decision at this step. Bounded existing-staging synthetic verification is approved. The managed bridge privilege hold remains; no broader grants or semantic relaxation. Original support reply is still unverified. |
| Managed compatibility / staging | TL: imulab-staging / rmypuzdijophgopiyixy is Healthy, Micro/Frankfurt. Public signup and Data API disabled; token expiry900 seconds saved/reload-verified. Read-only metadata collected; no bridge installed or Auth lifecycle run. Mail-denial hook remains unverified | Password/project handoff is COMPLETE; no new password, billing or baseline spending approval requested. A feasible exact managed operation and mail-denial installation still need their recorded release/approval gates. |
| Lab/clinical source interpretation | LAB + TL + Alderley: supplied master/intake now reviewed; pack ready for mapping. Alderley must confirm auth/retry/revisions, status meaning/time zones and catalogue; LAB retains runtime ownership | User can share the Word/ZIP pack with the existing lab contact. Named integration contact and clinical reviewer remain unverified. No credentials in chat; no new clinical approval inferred. |
| Phone and release operations | QA + TL: identify actual device, build/signing access and named operator; then staged flow, recovery and release proof | Device/signing and named operational/review ownership remain unverified; no new paid signing purchase authorized here. |
| Symphony Apps / control link | TL + Symphony operator: approved secure intake and exact repository-only App grants | Existing specific operator-link/private-App approval remains pending; no secret/link disclosed. |
| Specialist execution / tool access | LAB's d2ec101/7d3ae41 are accepted through5f0d12c. A later311.666s turn failed on usage with no new code/commit; the worktree is clean and no retry was dispatched. TL completed the shared diagnostic fix independently | No purchase/reset/model change made by TL. Previously accepted corrections remain accepted; provider compatibility remains separate. Account credits do not prove availability of every execution/approval service. |

Optional Garmin, SiS/Nike, payments, mental content and expert booking retain
TL-03 vendor/rights/policy gates and stay unavailable. Their absence is not a new
prerequisite for the identity/profile demonstration.

## Staging approval reconciliation

STAGING_APPROVAL.md and STAGING_RESOURCE_PLAN.md were reconciled from Symphony
commits 15f1813 and 2a52967. The user already approved one Render Starter API,
one Supabase Pro/Micro Frankfurt project and Expo Free, expected **USD $32/month**
base, subject to checkout/taxes/FX and an immutable TL-approved release. Account
access was verified on 21 September; current provisioning is recorded below.
Historical 21/25 September inventories and the earlier 29 September checkout/form
records remain evidence of those moments. The user has since completed billing
and project creation. Current organization **jmqomwigqnlmtjjvqwot / IMULAB Staging**
is Pro with Spend Cap enabled; **rmypuzdijophgopiyixy / imulab-staging** is Healthy,
Micro in Frankfurt (eu-central-1). Current/projected billing is **$25** for
September 29–October 29; no settled invoice verified. One Micro is covered by the
included compute credit. No Render service, Expo staging build or application
release is recorded. TL release 2f886d6 permits provisioning/read-only assessment,
not managed privilege changes. See CORE05_MANAGED_PREFLIGHT_RELEASE.md,
CORE05_MANAGED_FINDINGS.md and evidence/build-progress/staging-config-2026-09-29.json.
Two actual read-only catalog transactions completed; neither read Auth rows or
password values nor changed database objects. Mail denial and runtime secret
configuration are not verified. Existing managed DDL/deployment holds remain.

Managed verification must not be circularly blocked on final CORE-05 acceptance:
a reviewed local candidate can receive a narrow isolated verification release,
while public Render deployment awaits accepted policy/startup configuration.
This refinement neither accepts the held candidate nor bypasses privilege approval.

## Symphony contribution, separately measured

Accepted preparation maps all 72 tickets. TL integrated the protected runner at
8a77cb8: 185 local regressions plus actual VM launcher/model-command/worker,
filesystem, secret, egress and cleanup evidence. Latest no-inference **initialize
and fresh thread/start proof passes**, with exact effective workspace/profile,
UID 999, unchanged protected records and quiescent cleanup in 0.523 seconds.
See evidence/symphony-activation/thread-protocol-verified.json and its probe.

On 25 September Symphony independently compared the protected VM proof and
committed pins: no discrepancy, zero model/worker processes, runner disabled and
no model-auth file. It did not launch, reset, retire or repeat the consumed run.

The specialist protocol turn had failed on usage after 27.825 seconds of initial inspection, producing
no protocol evidence; TL subsequently ran the authorized check directly. Earlier bounded
runner-proposal task elapsed time was approximately 24m41s. These are observed
execution durations, not billable hours or task-level credit usage.

Demonstrated benefit: executable enforcement/reproducible evidence for isolation
and a compatible fresh-thread boundary. **No autonomous app ticket has yet been
delivered and accepted through the GitHub-backed pipeline.** Builtin tools,
authenticated model turn, scoped credentials, GitHub safe canary and bounded
CORE-03 engineering canary still gate normal dispatch. Runner/general dispatch
remain disabled. No automatic integration/main merge, Done or deployment.

CORE-03's helper subset remains the explicit user-nominated canary reservation;
its full ticket still needs additional request/logging/origin/rate controls.
This reservation does not gate otherwise eligible app tickets. A future change
of dispatch reservation must be recorded explicitly, without duplicate work.

## Costs and forecast

10 October completed continuation: CORE local implementation took440.675 seconds
and its focused fix76.361 seconds; QA run8 review80.121 seconds and local candidate
review/correction506.688 seconds. These are recorded turn durations, not token,
credit or cash charges. Exact attributable coding usage/cost remains unknown.
The integrated focused suite took3.203 seconds; its75 results are local security
evidence, not a completion percentage. No cloud resource, add-on, credit purchase
or paid service was created. Symphony was not involved and did not gate this work.
No calendar completion forecast is justified before managed compatibility and
the actual phone milestone. Infrastructure amounts below retain their dates.

10 October current execution: run8 completed 22 provider requests in one bounded
run with the final observation at5.282 seconds; no managed replay was performed.
CORE's separate local experiment failed on usage after137.659 seconds, with a
partial draft preserved, no completed candidate tests and no automatic retry.
These durations do not measure billable credits. Task-attributable coding cost
remains unknown; the user's reported approximately £200 is not independently
itemised here. No credit purchase, new service or cloud resource was created.
Existing infrastructure figures below are historical quotes/dashboard observations,
not a freshly verified invoice. No Symphony work or delivered app functionality
is attributable to this provider test. No completion-date forecast is supported.

2 October execution evidence: CORE and QA's first E1 turns failed on usage after31.567s/26.639s with no output; CORE's one retry failed after17.481s. QA completed its review in501.022s on its retry; five protocol checks pass. Its
source fc0a33b is integrated as6467b4d. This is independent review evidence, not
managed identity acceptance. These are elapsed durations, not credit/currency costs. No purchase, reset, paid model/plan change, or new infrastructure was made. Exact current task-attributable coding cost remains unknown. Support quotations are now authorized; no contract purchase is authorized without quote approval.

Historical 30 September17:36 UTC account observation: ordinary usage is unavailable;
five-hour quota100% used, weekly40% used (60% remaining), credit balance382.3949
and reset credits0. No reset, credit purchase or model/plan change by TL.
The16:23 observation was26%/27% used with0 credits. Earlier observations of100%/20%
with421.7363 credits, and09:51's36%/50% with0,
are historical and cannot support current remaining-allowance claims. Account
movements cannot be attributed to this task or converted into cash cost.
The16:52 credit balance294.8078 and17:04 zero-credit observation are historical.
LAB's subsequent source-range and
exact check turns completed in202.482s and51.021s respectively; both succeeded.
No attributable credit/currency cost is available and no purchase/reset was made.
After those accepted turns, a later LAB turn01a0f34e failed on usage after311.666s,
with no additional code or commit in its clean worktree. TL did not retry it;
earlier acceptance is unchanged. The diagnostic correction was performed by TL
in its assigned shared file, without dispatching another specialist.
The LAB review interruption returned no review; TL reused the available originals
and finished the pack. CORE's completed transport turn was395.335 seconds; its
origin turn ran321.675 seconds and admission turn317.650 seconds before their
usage failures. TL tested each preserved implementation directly without a broad
retry or purchase. Admission regression approval timed out once; its permitted
retry passed. No new infrastructure or vendor charge was incurred by these local tests.
LAB's subsequent order-redaction turn completed successfully in351.939 seconds;
TL independently checked its exact commit and integrated it. This is separate
from LAB's earlier unsuccessful documentation-review turn.
These elapsed times are not billable hours or measured token/credit charges.

Historical 29 September account snapshot: five-hour quota **100% used**, weekly
quota **26% used**, and **369.5367 credits** reported. At that historical observation, ordinary usage was unavailable;
credits do not guarantee separate specialist or approval-service availability.
These are account-wide measurements, not IMULAB cash spend. No task-attributable
agent bill or defensible credit-to-currency conversion is available. TL reused
existing CORE/QA output and finished tests directly, without another broad agent
review. No agent-credit purchase, reset or paid model/plan change was made. The user has now activated the separately approved Supabase Pro organization, as recorded below.

Infrastructure: $32/month remains the **approved expected combined base**.
Supabase Pro is now active: the organization dashboard shows current/projected
$25 for September 29–October 29; no settled invoice was verified. Micro is quoted
$0.01344/hour (~$10/month), covered by the included $10 organization compute
credit for this first project. The single project is now provisioned and Healthy.
Render Starter remains uncreated; its $7 is a forecast, and Expo remains Free.
No add-on or additional paid project was created. The
local Symphony VM has no new cloud-hosting purchase recorded; electricity/device
cost and attributable agent spend are unknown. External lab/clinical/vendor/content,
signing/distribution and support charges are unknown and are not included in $32.
Provider quotes must be checked before creation; material increases require the
existing approval rule. No live vendor activation follows from a hosting budget.

Forecast: dependency ordering is high-confidence; calendar duration and total
remaining cost are low-confidence/unknown until managed operator feasibility, provider
compatibility and staging/device execution are measured. No ticket percentage or
unit-test count is converted to a completion date. Reforecast after real managed
CORE-05 evidence and again after the physical-phone profile milestone.

The sprint heartbeat remains PAUSED following its completed freeze-notice purpose.
That is not a pause of authorized build work. Main/production/real data/vendor
and external-message boundaries remain unchanged.
