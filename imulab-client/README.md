# IMULAB Client App

IMULAB is an Expo + React Native app for three roles:
- `client`: order lab panels, view results, review trends, link to a practitioner.
- `partner`: monitor linked clients, review client panels, and track referral metrics.
- `admin`: manage client-to-partner assignments.

This build includes:
- Role-gated routing with Expo Router.
- Secure launch + session lock using SecureStore protected access (Face ID/passcode on supported devices).
- Mock API + in-memory data layer for local development.
- Animated premium UI system (aurora backdrop, entrance transitions, floating tab bar).

## Tech Stack

- Expo SDK 58
- React Native 0.88
- Expo Router
- TypeScript
- React Navigation

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Run the app:

```bash
npm run start
```

3. Open in:
- iOS simulator: `npm run ios`
- Android emulator: `npm run android`
- Web: `npm run web`

## Run On Physical Phone (Expo Go)

1. Install Expo Go:
- iOS: App Store
- Android: Google Play
2. Ensure laptop and phone are on the same Wi-Fi network.
3. Start the app:

```bash
npm run start
```

4. Scan the QR code shown in terminal/Expo Dev Tools with Expo Go.

If your network blocks local discovery, press `s` in the Expo terminal to switch to tunnel mode.

## Demo Accounts

- Client: `client@imulab.com` / `client123`
- Partner: `partner@imulab.com` / `partner123`
- Admin: `admin@imulab.com` / `admin123`

## Project Structure

- `app/`: Expo Router routes (`(auth)`, `(protected)`, role groups)
- `auth/`: Auth context and session bootstrap
- `services/`: API facade (mocked async functions + ownership checks)
- `lib/`: typed models, theme, tab bar configuration, mock DB
- `components/`: reusable UI blocks and motion primitives

## Quality Commands

- Lint:

```bash
npm run lint
```

- Typecheck:

```bash
npx tsc --noEmit
```

## Security Model (Current)

- Route-level access is enforced by role layouts.
- Panel reads are ownership-aware:
  - Clients can only read their own panels.
  - Partners can only read panels for linked clients.
  - Admin can read all panels.
- SecureStore persists token + safe session profile only.
- Session is re-locked when app leaves foreground.
- Linking a practitioner and sharing panel results requires explicit GDPR consent confirmation.

## Backend Modes

The app supports three backend modes:
- `mock` (default): in-memory data from `lib/mockDb.ts`
- `http`: all routes use a real backend via REST
- `hybrid`: app stays on mock data except Garmin cloud routes, which are forwarded to a Garmin backend

Set environment variables:

```bash
EXPO_PUBLIC_IMULAB_BACKEND=http
EXPO_PUBLIC_API_BASE_URL=https://your-api.example.com
EXPO_PUBLIC_GARMIN_API_BASE_URL=https://your-garmin-api.example.com
EXPO_PUBLIC_ESN_LIVE_SYNC=true
```

Example Garmin hybrid mode:

```bash
EXPO_PUBLIC_IMULAB_BACKEND=hybrid
EXPO_PUBLIC_GARMIN_API_BASE_URL=http://localhost:4000
```

In hybrid mode, you can open `Profile -> Open Garmin Debug` to verify Garmin backend health and OAuth/session endpoints from Expo.

Contract and providers live in:
- `services/contracts.ts`
- `services/providers/mockBackend.ts`
- `services/providers/httpBackend.ts`
- `services/backend.ts`

## Care Plan + ESN Demo Flows

- Partner can create an auto-generated care plan draft from client panel results.
- Partner can edit recommended tests, add coach comments, and send supplement recommendations.
- Client can accept, reject, or counter-propose stack changes.
- Accepted plans support one-time purchase or subscription purchase flow.
- ESN catalog shows image, details, source URL, and live-sync timestamp where available.
- Display currency is GBP (`£`) while ESN source prices are converted from EUR in mock live-sync mode.
- Commission model in mock flow:
  - ESN offer: `20%`
  - Partner commission: `5%`
  - Platform share: `15%`

## Headspace before you demo

Building under pressure is hard. If this build matters for your family, use **`docs/LAUNCH_CONFIDENCE.md`** — a short, honest checklist (what “good enough” looks like, 30‑minute prep, how to talk about early builds). The app also wraps the tree in an **error boundary** so a React crash shows a **“Try again”** screen instead of a blank app.

**Ship-ready extras (all in `docs/`):**

| Doc | Purpose |
|-----|---------|
| `HAPPY_PATH_DEMO_SCRIPT.md` | What to record for a 3–5 min client/partner screen capture |
| `EAS_PREVIEW_BUILD.md` | Install a **preview** build on a real phone (no Expo Go) |
| `APP_STORE_PRIVACY.md` | Privacy URLs, App Store / Play questionnaires |
| `SENTRY_SETUP.md` | Optional crash reporting (`EXPO_PUBLIC_SENTRY_DSN` + EAS secrets) |

Support contact and policy URLs live in **`lib/support.ts`** (`support@imulab.co`, privacy/terms links — change before public launch).

## UI / theme

- The shell is **dark-first** (`userInterfaceStyle: dark` in `app.json`, splash `#0c0c0c`) to match `lib/theme.ts`.
- Root layout wraps the tree in **`SafeAreaProvider`** for consistent notches and home indicators.
- UX rationale and tokens: **`docs/DESIGN_UX_PRINCIPLES.md`** (spacing, depth, type, motion; includes “modern” pass: blur tab bar, shimmer skeletons, motion curve).
- **expo-blur** powers the floating tab dock on native; run `npm install` after pull if missing.

## TestFlight / EAS Build (iOS)

1. Install [EAS CLI](https://docs.expo.dev/build/setup/) and log in: `npm i -g eas-cli && eas login`
2. Register the project: `eas build:configure` (if not already)
3. **Bundle ID:** `co.imulab.client` is set in `app.json` — change it in Apple Developer / `app.json` if you use a different identifier.
4. Internal build: `eas build --profile preview --platform ios`
5. App Store / TestFlight: `eas build --profile production --platform ios` then `eas submit`

Pre-release QA: use `docs/QA_TESTFLIGHT_CHECKLIST.md`.

## Notes

- Data is currently sourced from `lib/mockDb.ts` (in-memory, non-persistent across reinstall/reset).
- API/service layer is structured so a real backend can replace mocked functions with minimal route changes.
