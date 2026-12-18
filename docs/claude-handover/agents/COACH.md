# COACH handoff

## Owner response

COACH owns coach relationships, athlete-controlled sharing and performance-plan workflows. Existing ownership includes partner screens except products, retest alerts and layouts; athlete consent/link/share/plans/stack screens; assigned admin screens and coach components. Proposed coach/consent/plan modules and domain tests are COACH-owned. Shared routers, providers, types, configuration and migration registration remain TL-owned.

Accepted work:

- **COACH-01:** `8b4171495cb8a888c5d0e8c73866ae7e1141126b` removes email-derived avatar requests, replaces roster avatars with local initials, removes fabricated dashboard clients/tasks, preserves empty views and fixes the undefined `TrendPoint` assertion. Runtime changes are confined to the [dashboard](imulab-client/app/(protected)/(partner)/index.tsx:1), [roster](imulab-client/app/(protected)/(partner)/clients/index.tsx:1) and [client results](imulab-client/app/(protected)/(partner)/clients/client-results.tsx:1).
- **Contract review:** `867fc36f427cbe0e4a4489ea06e4eb1e7e7da740` records draft.2 acknowledgement. Subsequent frozen semantics supersede historical qualifications.
- **COACH-02:** `f65f6ed9014dbb4908689a1b23f57b1394e85631` aligns fixtures/specifications with frozen TL-02 1.0.0 after merging dispatch `ce3fffd`. Correction `debdc1b53b7100e31596174cd3e6b41e2ddaabbd` pairs the read-only send denial with an explicitly approved `plans.send` positive control using the same coach and safe plan. TL accepted both, merged at `07d7da0`, and recorded acceptance in `41e67d7`.

The final packet contains **112 COACH specifications: 60 shared and 52 owned**, with **12 passing focused specification checks**. It preserves independent blood/wearables/plans/mental grants, exact observation selectors, expiry, overlapping-grant revocation, atomic stop-sharing and immutable plan content. Athlete self-response is not automatically revoked by withdrawing coach sharing. Details and adapter requirements are in [COACH-02-FROZEN.md](imulab-backend/test/coach/COACH-02-FROZEN.md:1).

Evidence boundaries:

- **Local:** synthetic fixtures, normalization/hash checks, ownership checks and screen-function tests with stubbed hooks/native components passed. Initial client typecheck retained two unrelated LAB errors; TL subsequently reported passing integrated typecheck. The final acceptance notice reported 290 passing domain/shared checks.
- **Managed:** no COACH Supabase/provider integration or authorization-enforcement proof. Fixture cases remain `BLOCKED_DRIVER_BINDING`.
- **Physical phones:** no COACH device-rendering or native-flow evidence.

No relationship/grant/plan persistence runtime was implemented. Historical draft fixtures are explicitly superseded. Current TL integration is reported as `660278a99d0515951fa9d03fa0fa1422e9299753`; it was not re-audited for this handoff. Managed app-session acceptance remains outstanding, its latest one-run proposal is HELD, and FE-02 remains held until CORE-07. These notices provide no provider-access permission.

**Next smallest authorised task:** this evidence-only handoff. COACH-03 requires accepted CORE-04/06 and explicit TL dispatch; COACH-02 is already a satisfied design prerequisite.

Previously used focused commands, from repository root:

```sh
node imulab-client/test/coach/check-ui.mjs
node imulab-backend/test/coach/check-fixtures.mjs
node --test imulab-backend/test/coach/frozen-contract.test.mjs
node docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs
node docs/technical-lead/sprint/check-ownership.mjs --owner COACH --base f65f6ed --head debdc1b --committed-only
git diff --check f65f6ed..debdc1b
```
