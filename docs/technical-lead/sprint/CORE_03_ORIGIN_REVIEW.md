# CORE-03 explicit browser-origin policy acceptance

30 September 2026. **ACCEPTED: the bounded origin-policy slice only.**
Whole CORE-03 remains open. This is local runtime evidence, not staging identity,
authorization, CSRF protection or a complete athlete journey.

CORE authored five files under CORE_03_ORIGIN_RELEASE.md, on a branch from
92b8e0be3b8a04d142284f74ef94ed4ad3f85ef6. Its task stopped on a usage limit after
321.675 seconds, before committing or returning a handoff. TL preserved hashes,
reviewed the implementation and ran the tests directly. All five files passed
without any TL code/test repair. TL committed this exact owner work as
**4e157b4abc48ccabe9f6f4f1504963228dc64973**, then cherry-picked it into
codex/sprint-integration as **ef94ee76256d2976e16baeb42b2784cad1ab669c**.
The held CORE-05 branch and the earlier transport branch are preserved.

## Behavior and scope

IMULAB_ALLOWED_ORIGINS is a bounded, exact JSON allowlist, checked before runtime
imports. Unset or [] admits no browser origin. Unsafe, duplicate, noncanonical or
excessive configuration fails with a fixed message that omits submitted values.
HTTP origins are limited to canonical loopback/localhost in demo mode. No real
staging origin is selected or approved by this change.

Requests with absent Origin retain native/service behavior without a CORS grant.
Present origins must match exactly; unknown, null, duplicate and malformed values
receive a correlated safe 403 before body processing or router dispatch. Preflight
accepts only the released methods and headers, with no domain side effects. It
never emits wildcard or credential grants. Vary preserves existing fields and
includes Origin on allowed, native and denied responses; existing star semantics
are retained. Direct helpers cannot grant CORS without request admission.

TL updated the shared .env.example with the empty default and an explicit local
preview example. Anyone using the local browser preview must deliberately set
their exact origin. This does not change native authentication or approve public
deployment. The three shared AI-route exception fixes at58eef2d remain intact.

## Evidence

Evidence is in evidence/core03-origins/. The owner path gate passes for all five
files, preserving all 186 original assignments. Owner candidate hashes match the
integrated source. Focused tests cover configuration-before-imports, exact/opaque/
duplicate origins, preflight, positive controls, no dispatch, concurrency, Vary,
safe errors and the actual server entrypoint.

| Check | Result | Execution scope |
|---|---|---|
| Owner origin regressions | 15 passed | Exact CORE candidate, synthetic local HTTP |
| Existing transport regressions | 15 passed | Same candidate; prior transport behavior preserved |
| Backend check and existing CORE regressions | Passed / 16 passed | Same candidate; syntax, lab check and CORE baseline |
| Independent TL actual-server origin probe | 20 passed | Combined integration ef94ee7, provider transport blocked |
| Independent shared-router error probe | 19 passed | Combined integration, synthetic AI boundary substitution |
| Independent actual-server transport probe | 6 passed | Combined integration, provider transport blocked |

The independent origin probe was written from the TL release decisions. Its
pre-change run on58eef2d produced 1 passing control and19 failures against the old
wildcard behavior; the same probe passes20/20 after integration. These reproducer
results do not replace or reclassify the canonical security matrix. Child
processes and disposable synthetic data were removed. No real credentials,
provider data, vendor call or managed project change was used for these checks.
summary.json pins the reviewed commits, source/probe hashes and governance checks.

## Remaining gates

Schema primitives remain reserved for the nominated Symphony canary. Rate and
concurrency limits, route-specific registration, remaining domain error/log
controls and complete CORE-03 acceptance still require work. This slice does not
release LAB-04, CORE-12 or any CORE-05-dependent runtime. The canonical security
gate stays NOT PASSED: 13 pass / A45 failures / 300 blocked, with no waiver.
CORE-05 managed compatibility and CORE-06/07/FE-02 holds remain. Main and
production are untouched; general Symphony dispatch remains disabled.

No new service, reset, model change or credit purchase was made. Specialist
elapsed time is recorded separately from cost; task-attributable coding cost is
unknown. The accepted local server protection is useful app foundation work,
not a newly demonstrated athlete/reviewer/coach screen or journey.
