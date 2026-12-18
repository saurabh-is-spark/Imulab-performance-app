# IMULAB app: onboarding for a new developer

IMULAB is a performance health app for athletes. Members get blood, genetic and microbiome testing, then a plan across five layers: Biology, Nutrition, Mind, Training and Recovery. Coaches work with their clients inside the app, and IMULAB runs physical performance centres plus a mobile centre.

This guide covers what is built, what is proven, what is open and where to start. It contains no credentials. Ask the owner for anything that needs access.

## Where the code is

- GitHub account IMULABUK holds two repositories:
  - `IMULAB-performance-app`, the original repository. Do not push to it.
  - `IMULAB-performance-app-claude`, the private evaluation copy. Current work is on branch `claude/core06-lab`, based on `codex/claude-baseline`.
- `imulab-client` is the Expo / React Native phone app. `imulab-backend` is the Node server, lab integration and tests. Backend platform is Supabase (selected, do not reopen).

## Read first, in this order

1. `CLAUDE.md`, the working rules for this copy.
2. `docs/claude-handover/MASTER_HANDOVER.md`, the overall state.
3. The owner handoff for your area in `docs/claude-handover/agents/` (CORE, LAB, QA, COACH, ATHLETE, WEAR, COMMERCE, EXPERIENCE, DESIGN).
4. `docs/technical-lead/SPRINT_PLAN.md`, `BACKLOG.md` and `OWNERSHIP.md` for scope and who owns which files.
5. `docs/technical-lead/sprint/STATUS.md`, newest entry at the top.
6. `docs/release/` for independent QA reviews of each accepted piece.

## How work is run

Every change goes CORE (or the owning area) to independent QA to Technical Lead acceptance. Nothing counts as done because local tests pass. Frozen interface contracts (TL-02, frozen at `8b85aea`) are not changed silently.

## What is proven

- Identity safeguards, transactional storage and the session machinery, accepted locally.
- A full application session (sign in, profile state, logout, expiry, revocation, athlete A kept apart from athlete B) running on a laptop with a synthetic provider.
- Lab ordering with Alderley: two synthetic orders accepted by the vendor, including the full 65-marker Performance Baseline panel. Results come back by callback, which is not live yet.
- Coach, wearable, commerce and Mind/expert features exist as accepted specifications and test fixtures only.

## What is not proven yet

- Nothing has run end to end on the managed staging server.
- Server-saved profile, phone-to-server connection, and account isolation on a physical phone.
- Garmin, payments, Mind programmes and booking are not live.

## Next milestone

An invited synthetic athlete signs in on a phone, saves a profile to the server, closes and reopens the app and sees it, logs out, and a second account is denied. The steps to get there:

1. Operation 2, an approved one-off test on staging: two synthetic athletes sign in, save profiles and log out through the real server, and B cannot reach A. It needs the owner at the Terminal for about an hour.
2. CORE-06 resource policy and revocation, then CORE-07 authenticated client transport.
3. CORE-08 server-saved profile and the FE-02/03 phone screens (FE-02 is held until CORE-07 is accepted).
4. Demonstrate the journey on a real phone against staging.

After that come the pilot gates in `SPRINT_PLAN.md`: lab results flowing back and shown truthfully, athlete-controlled coach access, restore and regression drills, signed phone builds and a named go/no-go owner.

## Rules that matter

- No secrets in code, prompts, logs, documents or the phone app. Credentials come only through an approved private route.
- No pushes to the original repository, no merge to main, no production deployment.
- No real athlete data, payments, vendor calls or messages without a specific approval from the owner.
- Never run migration, install, recovery or operator scripts as general setup.
- Only one person or tool changes the staging environment at a time.
- Demo designs use placeholder names, prices and clinical ranges. They are not approved facts.

## Local test notes

Database tests need PostgreSQL 17.6 embedded binaries (`@embedded-postgres/darwin-arm64@17.6.0-beta.15`) and `pg@8.23.0`, installed outside the repository; the 18.x version fails on version checks alone. Suites that import client TypeScript need `--import ../imulab-client/test/transport/register.mjs`. Run with `--test-concurrency=1`.

## Design references

- `output/home-screens-20261110/IMULAB-app-screens-demo.pdf`: ten demo screens (Home, the five layers, athletes, athlete profile, coach business, IMULAB business). Downloadable concepts, not built into the app.
- `output/pdf/IMULAB-App-Screens.pdf` and `output/app-product-journey-v4/` are the design-system authority for screen layout.
