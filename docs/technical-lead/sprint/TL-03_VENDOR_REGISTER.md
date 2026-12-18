# TL-03 — vendor and content inputs

9 October: Alderley supplied an order endpoint, API key and response source IP.
The key is excluded from this register, source and specialist instructions.
LAB's targeted document review is integrated at `3ef1242`; its six unresolved
questions and exact source locators are in
`imulab-backend/test/lab/alderley-vendor-questions.md`. Header/value format, approved
synthetic identifiers and charge treatment, callback authentication, retry/ACK and
correction identity still require vendor answers. No order or vendor message has
been sent. An endpoint and key do not by themselves release the receiver.

Supabase's email-denial hook was enabled and verified on 8 October. Current
managed Auth lifecycle verification uses supported APIs and does not wait for
approval of the held database bridge. The single no-email canary now has its exact Auth403 denial in provider logs.
QA accepted that bounded historical hook-path evidence (2a30581, integrated7746683). Protected synthetic credential binding and
managed login/refresh/logout still need execution evidence. No additional baseline spending
or platform-choice decision is requested. Historical records below retain their
dated evidence and do not supersede this update.

Current reconciliation — 30 September: Alderley is confirmed by the user and
its supplied IT-INT-001 v1.0 / IT-INT-002 v1.1 documents have now been read and
hashed. A lab-facing JSON mapping pack is ready for the user to share; delivery
authentication, correction/replay identity, timestamp rules and customer-specific
configuration still need Alderley confirmation. See ALDERLEY_INTEGRATION_REVIEW.md.
This supersedes earlier claims that only prototype source material was available.

Approved staging resources are no longer an initial budget/account decision:
imulab-staging is Healthy, Micro/Frankfurt under the approved Supabase Pro budget.
CORE-05 managed permission/default compatibility remains unproven and held. The
approved support inquiry was submitted with project diagnostic access OFF;
provider response is pending. No managed role/function changes or Auth lifecycle
have been run. See CORE05_MANAGED_FINDINGS.md and CORE05_PROVIDER_QUERY.md.
Symphony preparation/isolated local proofs remain separate; general dispatch,
GitHub/model canary and operator-link gates are unchanged. STATUS.md carries the
current cost, usage and runtime evidence. Named clinical/operations owners and
other vendor/content/rights inputs remain unverified.

Started 18 September 2026. `Unavailable for integration` means approved usable inputs have not been verified in this task; it does not mean no commercial relationship exists. The accountable business owners are not yet identified. Historical initial observation: no vendor had been contacted. The specifically approved Supabase inquiry was later sent on 29 September; no Alderley message has been sent by TL.

| ID / integration | Current evidence and disposition | Required information / secure access | Engineering owner | Blocks |
|---|---|---|---|---|
| V-01 Lab / Alderley | User confirmed lab; supplied master v1.0 (16Jun2026) and intake v1.1 (9Jun2026) reviewed. Word/JSON mapping pack ready; adapter remains prototype, no released staging receiver | Alderley confirms customer sandbox/API URI, secure auth, callback ACK/retry, accession/observation/event/revision identity, partial/final/correction examples, catalogue/error flags, time zones and contradictory arrival/format wording. Named integration contact pending. JSON proposed; LAB-11 not N/A without agreement | LAB + TL | Verified ingestion/order contract and clinical history; mapping may proceed now |
| V-02 Garmin | Partner/OAuth placeholders; readiness false. Unavailable | Account/program owner, approved API products, current partner specs, sandbox application, redirect allowlist, credential delivery through secure store, webhook trust/retry rules, token lifecycle, supported summary units/methods and test account | WEAR | Live Garmin authorization, ingestion and summaries; provider-neutral DTO can remain vendor-independent |
| V-03 Payments/subscriptions | Mock commerce only; processor unknown. Unavailable | Processor/account owner, sandbox/project, webhook verification spec, product/price/tier IDs, quote/currency/tax authority, benefit schedules, cancellation/refund/past-due policy, reconciliation proof | COMMERCE | Checkout, subscription authority, paid benefits |
| V-04 SiS / fulfilment / co-brand | Historical ESN catalogue is not SiS. SiS supply and rights unverified. Unavailable | Supplier owner, approved SKUs/variants, stock/pricing/feed/checkout/fulfilment contract, territory, subscription support, returns; written co-brand/trademark permissions and approved assets (including any Nike claim) or explicit no-use decision | COMMERCE | SiS availability/recommendations/fulfilment and branded claims |
| V-05 Clinical/review | No authored-review service or confirmed publisher. Publication unavailable | Named review authority and authorized reviewers, role/capability verification, review/publication/withdrawal process, agreed test fixtures; approved product/rationale mappings before activation | LAB + COACH | Published clinician commentary and reviewed recommendations; unreviewed status remains honest |
| V-06 Mental Performance / Maya content | No implemented domain; content/rights unknown. Unavailable | Content owner, approved versioned programme/session material, usage rights and approval record, expert IDs/qualifications/capabilities, assigned visibility and completion semantics | EXPERIENCE | Mental content publication, approved progress/evidence inputs |
| V-07 Expert sessions | No booking service or approved availability. Unavailable | Expert/service owners, availability/time zones, capacity, request/approval policy, cancellation/reschedule/waitlist/refund policy, delivery location/method, approved session benefit mapping | EXPERIENCE + COMMERCE | Live booking and paid session redemption |
| V-08 Identity/email | Supabase selected; isolated Pro/Micro Frankfurt project provisioned and Healthy; managed bridge compatibility and mail denial not accepted | Provider-supported install/authority treatment, exact reviewed managed operation approval, runtime secret binding, synthetic login/session/refresh/logout/failure evidence and mail-denial verification. Support inquiry submitted; response pending | CORE + TL | Managed-provider acceptance and identity/session-dependent runtime |
| V-09 Release/operations | EAS profiles exist; no configured project/account/signing evidence | Platform/operations owner, staging/deployment access, Expo/Apple/Google project IDs and signing access, monitoring/backup ownership and support route | QA + CORE + TL | Staging, signed builds, restore/rollback and pilot release |
| V-10 Symphony orchestration | Setup 99a3575/2255ce1 plus 650ec02 integrated as accepted disabled preparation; 57 local tests pass; offline preflight/direct coding canary are not GitHub/runner proof | Repository-scoped GitHub credentials via secret mechanism; operations-owned isolated runner and sanitized mirror; protected control/receipts, filesystem/secrets/egress denial evidence; GitHub-backed safe canary; exact TL acceptance and applicable freeze | Symphony setup + operations + TL | Any live Symphony dispatch; no autonomous main/integration merge or deployment |

## Resolution rules

1. For each row record an accountable business owner, evidence location/specification version and a confirmed disposition: available for sandbox verification, or unavailable/disabled for the pilot. Do not substitute a populated environment variable for a successful verification.
2. Store secrets in the approved provider/secret store. This register contains only secret reference names, access ownership and readiness evidence. Never commit `.env`, tokens, signed URLs or vendor patient payloads.
3. Vendor-neutral contracts may freeze while optional integrations remain disabled. Do not invent vendor authentication, HL7 requirements, payment policies, content rights or co-brand approval.
4. Enabling a capability requires its backlog acceptance evidence and explicit runtime gates across UI, APIs and workers. This register alone does not implement those gates.
5. TL-03 remains in progress until each affected integration has approved inputs or an accountable explicit unavailable decision; report which enabled pilot capability is blocked. Unknown owners are not sign-offs.

Next action: share the completed Alderley mapping pack through the existing contact; record its response and the pending Supabase response before releasing the corresponding runtime verification. TL must preserve exact source evidence and the existing dependency/approval gates.

## First-wave evidence update

COMMERCE `aea2f40` confirms repository Shopify/Stripe references are proposals, not approved processor contracts. No verified SiS supplier SKU/feed/terms, clinical mapping approval or Nike × SiS rights/approved metadata were supplied. Approved catalogue fixtures are intentionally empty. TL applied automatic mapping suppression at `ac5c491`; no re-enable authority follows from COM-01 acceptance.

EXPERIENCE `453c042` / `26c3c07` supplies synthetic generic-expert contracts only. Still required under V-06/V-07: approved Maya/programme/session/goal/check-in rights and exact content versions; verified expert identity/capabilities; real time-zone/availability/capacity/approval rules; final cancellation, rescheduling, no-show and refund terms; prices, session entitlement/eligibility and consumption rules. Fixture durations/prices/cutoffs are not approved commercial policy. EXP-02+ remains gated.

WEAR-01 and shared guards force Garmin unavailable regardless of flags or old records. LAB's examples remain synthetic; contracted source comparison, lab acknowledgement, clinical authority and HL7 need/version are unverified. No new vendor access or business approval was inferred during integration.

21 September: TL-02 1.0.0 is frozen. D-01 planning and D-02/03 architecture are resolved; no old estate information is required to permit scoped implementation. Supabase/Render company accounts, actual project/region/secret bindings, cost approval, identity/email and deployment proof remain unverified. Paid resources/deployment require user approval. Symphony's GitHub safe canary can be prepared independently of application hosting, but actual isolation/credential prerequisites still gate execution. CORE-03 is nominated for the later single engineering canary; no live dispatch is authorized.

22 September: CORE-04 local PostgreSQL foundation is accepted at 65374f6 and CORE-05 implementation is released. This supplies no managed-project/session-schema/logout proof. V-08 still gates CORE-05 acceptance: name the platform owner, authorize the isolated company-owned test project and secure bindings when the concrete request is ready. No further estate-selection answer or product decision is required for local implementation. Vendor/commercial/content approvals remain unchanged.
