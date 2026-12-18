# Audit verification record

Date: 18 September 2026. Baseline: `a6f4acf`. Node v24.13.0; npm 11.6.2; installed local dependencies. Repository was clean at audit start. No application code was changed.

## Client typecheck

Command from `imulab-client`: `./node_modules/.bin/tsc --noEmit`.

Exit 2:

```text
app/(protected)/(client)/panel/[id].tsx(1535,3): TS1117 duplicate object property
app/(protected)/(partner)/clients/client-results.tsx(275,57): TS2304 cannot find name TrendPoint
lib/markerSystems.ts(109,3): TS1117 duplicate object property
```

## Client lint

Command from `imulab-client`: `CI=1 npm run lint`.

Exit 1: **12 errors, 4 warnings**.

- Duplicate `markerRangeOptimal` at client panel detail line 1535.
- Conditional hooks in `components/SlidingPillTabBar.tsx` at lines 132, 133, 169, 178, 185, 193, 194, 195, 196, 198, 207. The early return at line 128 precedes these hooks.
- Warnings: unused ScrollView in panel detail; unused HealthScoreBadge in results; unstable stackItems useMemo dependency in stack; unused privacyGateAcknowledged in partner client-results.

Expo loaded the existing local client environment for lint; no environment values or credentials are reproduced in this record.

## Backend check

Command from `imulab-backend`: `npm run check`.

Exit 0: configured module syntax checks and `src/lab/check.mjs` passed (`lab adapter/canonical checks passed`). The lab script uses a temporary fixture file and removes it. This command covers selected source files, not every runtime behaviour.

Additional syntax-only pass: all 27 tracked backend `.mjs` files checked individually with `node --check`; zero failures. This does not execute handlers or vendor calls.

## API and security probe

Command from repository root: `node docs/technical-lead/evidence/audit-probe.mjs`.

The probe creates a temporary synthetic lab store, does not load `.env`, does not start a listening server, and prohibits outbound fetch. It checks present behaviour rather than claiming desirable security tests pass. Raw password values or health measurements are not printed. It deletes only its own temporary fixture directory.

Observed:

- Anonymous `/panels` and `/clients/3/panels`: 200 with three synthetic panels.
- Anonymous `/users`: 200 with five synthetic users.
- Anonymous `/admin/wearables/clients`: 200 (empty array).
- Anonymous user-by-email: 200, password field present.
- Invalid bearer token on client panels: 200.
- System-only consent: zero panels, consistent with missing `system` in mapped marker DTO.
- Revoked partner consent: zero panels through partner route, three still available through anonymous client route.
- HTTP provider inventory: 63 methods; 33 missing method/route, one no-op, 29 routed including six unconditional-empty methods and a generated coach workspace.

Full results are in `api-probe-results.json` and `API_CROSSWALK.md`. `build-inventories.mjs` generates the latter and the existing-file ownership map; it does not change application source.

## Not performed

No production/cloud account inspection, dependency vulnerability registry scan, lab/Garmin/payment/email/AI live request, app launch, physical-device permission test, web export, native build, store submission, production deployment or real-data migration. Type/lint failure alone prevents declaring the client release-ready; passing the backend fixture check does not establish secure production behaviour. Vendor credentials and actual deployed service state are external evidence still required.

This report is a point-in-time baseline. After implementation, CI and the negative tests must verify the exact release commit rather than reusing these results as a pass.

## Deliverable integrity

The backlog contains 72 unique ticket IDs, all with owner, description, dependencies, acceptance, priority, scope and start status. Referenced dependencies exist and the dependency graph has no cycle. The ownership map contains 186 unique existing-file links, one per tracked baseline file; all targets exist. Only the new `docs/technical-lead/` deliverables were added; tracked application files remain unchanged.
