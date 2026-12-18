# CORE-05 and staging — current execution pack

**Historical 11:06 UTC snapshot.** The user subsequently approved local bridge
work. Current implementation, tests and staging inventory are in STATUS.md and
CORE05_LOCAL_BRIDGE_REVIEW.md; the unanswered-approval text below is superseded.
The copied milestone/cost sections below are retained as the original share pack.

Prepared 25 September 2026, after the 11:06 UTC checks. This contains the full
current ATHLETE_JOURNEY_MILESTONE.md and verbatim execution/cost sections of
STATUS.md below. The execution summary here distinguishes known observations
from unverified present state. No credential or setup link is included.

## Actions and decisions

- Presented the exact CORE-05 approval through an interactive approval card.
  Smallest action: permit CORE to change its existing unaccepted bridge candidate
  and prove the narrowly privileged non-login role in a disposable local database
  with synthetic data. Managed grants/provisioning/deployment are excluded.
  No answer has arrived; execution HOLD remains.
- The bridge is needed because provider row security hides valid session rows.
  Three column reads behind one fixed private function preserve the current-session
  check without giving the app broad provider-table access. BYPASSRLS can expand
  exposure if future grants widen; effective-grant, role-membership, function-owner
  and privilege-loss tests must reject that drift. Full design:
  CORE_05_BRIDGE_DECISION.md. The earlier automatic-review rejection requires
  this explicit separate approval; it was not covered by the CORE-03 canary.
- Supabase dashboard inventory refresh was blocked before execution by the
  automatic approval service's usage limit. No alternate access route was used.
  Last verified inventory (21 September): Render's empty IMULAB Staging workspace
  exists; no Render API, Supabase organization/project or Expo/EAS project existed
  in the inspected company accounts. Current provisioning is therefore NOT
  freshly confirmed. No resource has been provisioned by this TL work.
- The approved expected $32/month baseline remains valid for its exact scope;
  no repeat spending approval is requested. Provisioning also needs an immutable
  TL-approved compatibility/release candidate, which does not yet exist because
  CORE-05 local compatibility and its privilege hold are unresolved. Public Render
  deployment additionally needs accepted policy/startup/transport. These are
  implementation gates, not a requirement to pass managed tests before creating
  the test environment.
- Symphony independently confirmed the existing protocol proof and disabled VM
  state, with no discrepancy or repeated run. This is orchestration evidence,
  not newly delivered athlete/reviewer/coach functionality.

## First service-backed checkpoint, then first phone demonstration

The earliest real-service checkpoint is an isolated **managed Supabase identity
rehearsal**: a provisioned synthetic athlete logs in, the app checks the actual
provider/application session, refresh works, logout blocks reuse, and provider or
permission failures fail safely without false durable revocation. It can precede
public API and phone release. It is not yet a complete athlete journey.

| Order | Owner | Precise remaining work / evidence |
|---|---|---|
| 1 | User, then CORE | Answer the pending local bridge approval; implement only its bounded role/function and synthetic negative/positive tests. Existing 82 containment checks do not prove compatibility. |
| 2 | TL + CORE | Review exact candidate, ownership/migration hashes, least-privilege tests and operator preflight/rollback; identify an immutable managed-verification SHA. |
| 3 | TL + operator | Regain approved provider-console access, confirm inventory and checkout, provision only the approved Supabase staging resource, record real IDs/region and secure secret references. Keep public signup/mail disabled and real data absent. Do not invent endpoints or create a second project. |
| 4 | TL + operator + CORE | Review exact managed role setup against actual server/operator capabilities; obtain the separately required managed privilege authorization before applying it. Local approval is not managed approval. Run login/session/refresh/logout/failure proof on real Supabase. |
| 5 | QA + TL | Independently verify managed evidence and accept CORE-05 only if it passes. Release CORE-06; TL CORE-07 follows CORE-05/02 with protected integration needing CORE-06. |
| 6 | CORE + ATHLETE + TL | CORE-08 profile after CORE-06; FE-02 after accepted CORE-07; FE-03 after CORE-08/07; applicable truthful-state/configuration work. Deploy only reviewed immutable staging API/client releases using the already approved baseline. |
| 7 | QA + TL/device operator | Real phone/build and synthetic account: sign in, save profile, restart/return, logout and switch accounts without stale protected data. Record build/device/commit and failures. This is an early QA-05 subset, not Pilot release. |

No eligible app ticket is blocked by Symphony itself. CORE-03's nominated helper
canary reservation is the one explicit dispatch relationship; full CORE-03 later
blocks LAB-04 by the original backlog. The critical-path runtime tickets above
are held by identity/policy/acceptance prerequisites, not runner completion.
No dependent runtime work was started while the approval is unanswered.

The exact documents below cover the full blood/review/plan/coach/correction journey,
its owners and gates, and distinguish authored plans from undelivered automated
personalisation. Cost figures are approved estimates or account snapshots; actual
IMULAB agent cash spend and external-service fees remain unknown. No date forecast
can be responsibly made from ticket/test counts.

---

## Full current ATHLETE_JOURNEY_MILESTONE.md

# Physical-phone athlete journey — execution and evidence

24 September 2026. This is a TL sequencing/acceptance map of the existing backlog,
reconciled with the user's requested milestone. It creates no new feature ticket,
ownership grant, contract version or release waiver. TL-02 remains 1.0.0 at
`8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. The authoritative BACKLOG.md and
OWNERSHIP.md remain unchanged. Current acceptance is in STATUS.md.

## Nearest demonstration

**A provisioned, invited synthetic athlete signs in on a physical phone, saves a
profile, closes/restarts the app and returns to the same server-persisted profile.**
Also show logout/revocation denying access and a different athlete receiving no
cached data from the first. No demo provider or mock fallback is permitted.

This has not passed yet. Prerequisites are accepted CORE-05, CORE-06, CORE-07,
CORE-08, FE-02 and FE-03, plus the applicable QA-04 staging/build configuration and
an identified phone/build. CORE-04 is already accepted. FE-05 supplies truthful
empty/error states. QA-05 may record this early subset, but its whole ticket is
not accepted until the blood/review/coach journey and its other dependencies pass.
An early single-phone demonstration does not replace iOS/Android release proof.

“Invited” here means a synthetic account provisioned through the controlled
staging bootstrap. Real invitation/recovery email is still prohibited. Public
signup and outbound email remain disabled; CORE-09/FE-04 Full-scope registration
and recovery are not silently included in this milestone.

## Identity first: real managed compatibility

The CORE-05 candidate `982ed71764f2bfbb48a523319a5cdc030db068a1` has 82 locally
verified checks. It prevents a failed provider-session lookup from falsely
revoking a valid session, but still rejects the RLS-enabled provider configuration.
It is unintegrated and unaccepted. The selected bridge design and security reason
are in CORE_05_BRIDGE_DECISION.md; its specific privilege-change approval hold
remains binding. This milestone does not authorize that held implementation.

After that approval and local candidate review, TL must select an exact immutable
candidate for **managed compatibility verification**, with registered migration
checksums, operator instructions and a rollback/cleanup plan. This is a narrower
gate than public API deployment or final CORE-05 acceptance. Verify the already
approved single Supabase staging resource/checkout before provisioning; do not
create a second test project or deploy Render/the prototype to obtain evidence.
The specific database role/grant operation must also clear its recorded approval
and operator preflight. No final managed acceptance is claimed before running it.

The older resource plan's “accepted implementation” wording must not create a
cycle requiring managed CORE-05 proof before the environment exists. TL can
approve a reviewed candidate for an isolated synthetic verification run while
leaving CORE-05, API deployment and downstream runtime acceptance pending.
The existing $32 baseline approval remains conditional on that TL release; no
resource is being created by this document.

Required evidence from the actual managed project:

| Proof | Required observation |
|---|---|
| Provenance and isolation | Actual project/region/PostgreSQL and Auth configuration, immutable candidate SHA, migration/function/ACL hashes, synthetic dataset revision, timestamp and operator. Secret reference names only; no tokens/passwords in evidence. |
| Privilege preflight | Verify operator authority and exact session schema/RLS; bridge role's effective column grants, PUBLIC/default privileges, ownership and membership; runtime cannot read Auth tables, assume bridge role, replace the function or widen grants. Do not modify provider-owned tables/policies. |
| Login/current session | A real provider-created synthetic account obtains a real signed session; app validates signature, issuer/audience, subject and current provider/application session and maps the correct athlete. Run a valid control before each denial group. |
| Refresh/restart | Real provider refresh preserves the intended subject/session binding; application restart retains durable state. Refresh cannot resurrect an application tombstone or expired application lifetime. Record provider behavior, not assumptions from a double. |
| Logout | Application logout and provider-only sign-out each make the relevant old credential unusable; demonstrate subsequent protected request and attempted refresh/reuse, including already-open client behavior when FE-02/CORE-07 exist. |
| Failure handling | Missing/wrong-subject/revoked/expired credentials deny; unavailable bridge/JWKS/provider and lost privileges fail safely, without durable false revocation or partial commits. Any destructive permission test needs the reviewed isolated operator script and restore verification. |
| Environment boundaries | Wrong issuer/project, self-selected roles, insufficient MFA and cross-athlete binding fail; no service key reaches client/logs; public signup/mail denial are verified before externally accessible auth use. |

Local tests remain useful regression evidence but cannot establish these managed
observations. QA independently verifies the managed evidence before TL accepts
CORE-05. Then CORE-06 may start; TL may implement CORE-07 after CORE-05/CORE-02,
with protected endpoint integration gated on CORE-06. FE-02 stays held until
CORE-07 is accepted. CORE-08/11 follow accepted CORE-06/04. No prerequisite is
waived to make a demonstration run.

## Complete requested journey

Use two synthetic athletes, two scoped coach identities and a separately granted
reviewer. Keep synthetic provenance in stored results, derived views and exports.
Use the actual implemented HTTP/persistence path and approved staging services.
Each row needs exact commit/build/device, sanitized evidence, positive controls,
negative cases and restart proof; fixtures alone are insufficient.

| Step and owner | Existing prerequisite tickets | Demonstration acceptance |
|---|---|---|
| Athlete identity/profile — CORE, TL, ATHLETE | CORE-05/06/07/08; FE-02/03/05; QA-04 subset | Invited synthetic athlete signs in, saves/reloads profile after app restart; conflict/failure visible; logout and account switch clear protected state. |
| Blood ingestion — LAB + TL | CORE-03/04/06; LAB-02/03/04/05; applicable TL-03 source/clinical decisions | Authenticated synthetic test input uses the implemented ingestion route and trusted accession association; only the intended athlete receives it. Preserve raw value, source unit/range/status and source/internal revisions. Wrong/ambiguous identity quarantines; replay and partial updates do not duplicate/erase. No direct database seeding as a substitute for ingress. |
| Reviewer publication — LAB | LAB-07/08; CORE-07, inherited CORE-04/06/LAB-05 | Authorized reviewer authors and publishes an immutable version linked to the exact result revision. Athlete screen and PDF agree; draft/withdrawn commentary stays private. Wrong role cannot publish. |
| Plan and athlete response — COACH | COACH-05/06; CORE-11/07; COACH-03; LAB-02 and inherited CORE-04/06 | Real draft/send/accept/reject/counter round trip persists exact content version, author, allowed evidence/rationale and response across restart. Stale response/edit conflicts and unauthorized authors fail; accepted content is immutable. |
| Coach sharing and withdrawal — COACH, QA | COACH-02/03/04; CORE-07; LAB-02; QA-02 | Explicit athlete grant permits only selected scopes. Other athlete/coach, direct URL and export paths deny. Revocation removes access on fresh requests and removes protected details from an already-open screen within the frozen freshness policy; stale cached details must not remain usable. |
| Corrected result/history — LAB, COACH | LAB-02/05/07/08/09; COACH-05; COACH-07 for longitudinal trigger/proposal behavior | Original result/review/accepted plan remains auditable. Corrected result becomes current; old published review is visibly stale with no current commentary text. Plan evidence pins the original revision; any implemented reassessment is explicit and deduplicated, never a silent rewrite. |

Synthetic ingestion is a staging integration test, **not a live contracted lab
integration**. LAB-04/TL-03 vendor authentication, accession/revision rules and
LAB-02 approved interpretation gates remain. If unavailable, report the stage
blocked or explicitly a synthetic subset; do not mark LAB-04/live lab acceptance.
No performance/clinical ranges or automatic recommendations may be invented to
populate the demonstration.

The correction/reassessment requirement crosses an existing scope boundary:
COACH-07 is **Full**, while immutable plan/evidence and stale review semantics are
already frozen. Show those Pilot semantics first. A demonstration claiming a
new longitudinal proposal after a correction must wait for accepted COACH-07;
a manual explanation or fixture is not that runtime. This prioritization does
not relabel COACH-07 as Pilot or claim all Full work is necessary for Pilot release.
COACH-08's persisted adherence/update requests are also Full and distinct from
COACH-05's accept/reject/counter response. No new AI feature is added here.

## Where the distinctive experience is defined

| Athlete question | Existing roadmap / contract | Delivered versus still required |
|---|---|---|
| What changed for me? | LAB-02/05/09; versioned source values, compatible history and correction lineage; COACH-07 longitudinal evidence | Prototype history screens and synthetic contracts exist; unit-safe persisted history/correction journey is not accepted runtime. Verify compatible comparisons and retained source provenance. |
| What deserves attention, and why? | FE-05 honest unavailable/stale state; LAB-07/08 authored review; COACH-05 evidence/rationale; COACH-07 reassessment | Removal of false attribution/demo claims is accepted. Authored persisted explanations remain planned. No approved cross-domain attention-ranking or clinical prioritization engine is defined/delivered; such an addition needs explicit scope/clinical reconciliation. |
| What should I do next? | COACH-05/06 versioned reviewed plan; LAB-10 conditional retest lifecycle | Existing plan UX/specification is not a durable accepted action service. Authored authorized plan, version and response are the next planned evidence; retest/order/reminder and commercial actions retain their own gates. |
| How do responses and later results inform future plans? | COACH-05 response; COACH-07 deduplicated reassessment and proposed new version; COACH-08 adherence/update requests | Frozen semantics preserve accepted history and require reviewable changes. Runtime feedback/reassessment is not yet accepted. Clinical decision rules, validated personalization outcomes and automatic adaptive recommendations remain undefined/unapproved. |

“Personalised intelligence delivered” would require identified authorized inputs,
source/version/rationale provenance, approved rules or authored decisions,
missing-data behavior, revocation checks, repeatability/correction tests and
accepted runtime outcome evidence. Screen appearance or a large fixture suite
does not supply this proof. CORE-12 remains Conditional and does not replace
reviewer authorship or clinical approval.

## Delivery and release boundaries

The existing specialist workflow remains available; Symphony is not a dependency
of CORE-05/06/07/08, LAB or COACH functionality. CORE-03's helper subset is reserved
for the user-nominated Symphony canary; that is a dispatch reservation, not a new
architecture dependency. Full CORE-03 acceptance still needs its remaining limits,
errors/logging/origin controls before LAB-04 can rely on it. A canary delay must
not hold other eligible tickets. Changing that explicit canary reservation would
need a recorded TL/user reconciliation; it is not changed here.

No runtime ticket is newly released by this document. Independent work completed
now is reconciliation, managed acceptance planning and actual no-inference runner
protocol verification. Do not repeatedly launch agents against usage-limit or
approval failures. Next runtime release follows the genuine predecessor gates.

Pilot release still needs QA-02 authorization/security, QA-03 crash/recovery,
QA-04 deployment/rollback, full QA-05 physical iOS/Android evidence and QA-06 data
lifecycle/release review, named clinical/operations owners and no applicable open
P0. The current A45/300-blocked security baseline is not waived. A compelling
demonstration is an intermediate product milestone, not permission to release.

---

## Current STATUS.md — execution and costs (verbatim)

## Next demonstration and release order

The next visible demonstration is **an invited synthetic athlete signs in, saves
a profile, restarts the physical-phone app and returns to the persisted profile**,
with logout/account isolation also shown. It requires CORE-05/06/07/08,
FE-02/03 and applicable FE-05/QA-04/device configuration. CORE-04 is accepted.

The complete requested blood → authored review → versioned plan/response → scoped
coach sharing/revoke → corrected-history journey is mapped, with every dependency
and evidence requirement, in ATHLETE_JOURNEY_MILESTONE.md. Synthetic ingress is
never reported as live lab integration. The map identifies COACH-07/08 Full-scope
reassessment/adherence separately from Pilot plan responses. No automatic
personalisation or clinical ranking is claimed or newly added.

CORE-05 requires compatible local code, a reviewed immutable managed-verification
candidate, actual isolated Supabase proof and independent acceptance. Then release
CORE-06; TL CORE-07 follows CORE-05/02 and protected wiring needs CORE-06.
FE-02 remains held until accepted CORE-07. CORE-08/11 follow CORE-06/04.
COACH-03 still needs CORE-06; LAB-05 still needs LAB-02. No runtime dependency is
released by this status update. Existing specialist delivery does not depend on
Symphony; eligible work can use the approved worktree/TL review workflow.

## Blockers, ownership and decisions

| Item | Owner / exact next step | User action |
|---|---|---|
| CORE-05 bridge privilege design | CORE + TL: dedicated non-login owner with only three session-column reads, restricted function and no runtime role-assumption path; verify effective grants and fail safely on drift | Exact bounded local implementation/testing approval card presented again at the user's request on 25 September; unanswered, HOLD preserved. Details: CORE_05_BRIDGE_DECISION.md. No managed grants authorized. |
| Managed compatibility / staging | TL + CORE + QA: local candidate review, exact compatibility release, isolated approved project, secure operator setup and actual login/session/refresh/logout/failure proof | No repeat architecture or $32 baseline decision needed. Managed privilege operation still needs its recorded approval/preflight; no credentials in chat. |
| Lab/clinical source interpretation | LAB + named lab/review authority: trusted accession/auth/revision inputs and approved analyte/interpretation rules | Approved lab/clinical inputs and accountable reviewer remain unverified. Synthetic preparation does not waive them. |
| Phone and release operations | QA + TL: identify actual device, build/signing access and named operator; then staged flow, recovery and release proof | Device/signing and named operational/review ownership remain unverified; no new paid signing purchase authorized here. |
| Symphony Apps / control link | TL + Symphony operator: approved secure intake and exact repository-only App grants | Existing specific operator-link/private-App approval remains pending; no secret/link disclosed. |
| Specialist execution capacity | Latest Symphony specialist turn failed during initial inspection on account usage | No purchase/model change made or requested. TL completed the credential-free protocol check directly; no background task is represented as running. |

Optional Garmin, SiS/Nike, payments, mental content and expert booking retain
TL-03 vendor/rights/policy gates and stay unavailable. Their absence is not a new
prerequisite for the identity/profile demonstration.

## Staging approval reconciliation

STAGING_APPROVAL.md and STAGING_RESOURCE_PLAN.md were reconciled from Symphony
commits 15f1813 and 2a52967. The user already approved one Render Starter API,
one Supabase Pro/Micro Frankfurt project and Expo Free, expected **USD $32/month**
base, subject to checkout/taxes/FX and an immutable TL-approved release. Account
access was verified on 21 September; no project/service or deployment is recorded.
A fresh 25 September Supabase dashboard check was not executed: automatic approval
review failed on its usage limit, not on a safety determination. No workaround
was attempted. The 21 September inventory cannot be presented as a fresh confirmation
of today's resources. No resource was created in this reconciliation. Older blanket “no paid staging
authorized” text was stale; exclusions and specific privilege/release holds remain.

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

At 25 September 11:06 UTC, the fresh account snapshot reports five-hour use 100%,
weekly use 88% (12% remaining), additional-credit balance 1250 and ordinary usage
unavailable. The preceding 10:51 snapshot is retained as history, not current
capacity. See evidence/build-progress/usage-snapshot-2026-09-25-1106.json. A browser
automatic-approval attempt failed on usage despite the available credit balance;
credit presence does not establish that approval review can run. This is account-wide,
not IMULAB-attributable usage or a cash amount. No task-level spend or defensible
credit-to-currency conversion is available. TL made no credit purchase, reset
redemption or paid model/plan change. Changes elsewhere on the account are not
attributed to this task.

Infrastructure: $32/month is the **approved expected base**, not a verified bill.
No paid resource creation is recorded; actual billing remains unverified. The
local Symphony VM has no new cloud-hosting purchase recorded; electricity/device
cost and attributable agent spend are unknown. External lab/clinical/vendor/content,
signing/distribution and support charges are unknown and are not included in $32.
Provider quotes must be checked before creation; material increases require the
existing approval rule. No live vendor activation follows from a hosting budget.

Forecast: dependency ordering is high-confidence; calendar duration and total
remaining cost are low-confidence/unknown until the privilege decision, managed
compatibility and staging/device execution are measured. No ticket percentage or
unit-test count is converted to a completion date. Reforecast after real managed
CORE-05 evidence and again after the physical-phone profile milestone.

The sprint heartbeat remains PAUSED following its completed freeze-notice purpose.
That is not a pause of authorized build work. Main/production/real data/vendor
and external-message boundaries remain unchanged.
