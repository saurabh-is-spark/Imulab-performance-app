# EAS **preview** build on a real phone

Preview builds behave like what testers get: **no Expo Go**, no laptop Wi‑Fi dependency (once installed).

## One-time setup

1. Install EAS CLI: `npm i -g eas-cli`
2. Log in: `eas login`
3. In `imulab-client/`: `eas build:configure` (if you haven’t already)
4. Apple: register **bundle ID** `co.imulab.client` (or change in `app.json`) in the Apple Developer portal; EAS will prompt for credentials.

## iOS (internal / TestFlight-ready profile)

From `imulab-client/`:

```bash
eas build --profile preview --platform ios
```

- When the build finishes, open the link on your **iPhone** → install (EAS / internal distribution).
- First open: trust developer cert if prompted (**Settings → General → VPN & Device Management**).

## Android (APK for side-load)

```bash
eas build --profile preview --platform android
```

Download the **APK** from the EAS page, transfer to phone, allow “install unknown apps” for browser/files, install.

## Environment on the build

Set secrets for production-like API URLs:

```bash
eas secret:create --scope project --name EXPO_PUBLIC_IMULAB_BACKEND --value hybrid
eas secret:create --scope project --name EXPO_PUBLIC_GARMIN_API_BASE_URL --value "https://your-api.example.com"
# etc.
```

Or use **`.env`** locally only for dev; EAS uses **EAS Environment** or secrets for cloud builds — see [Expo EAS Environment variables](https://docs.expo.dev/build-reference/variables/).

## Optional: Sentry on preview builds

Add `EXPO_PUBLIC_SENTRY_DSN` and build-time `SENTRY_ORG` / `SENTRY_PROJECT` per `docs/SENTRY_SETUP.md`.

## Quick sanity check after install

- [ ] App opens without Metro
- [ ] Login works
- [ ] One tab navigation + back
- [ ] No instant crash on **Plans** or **client results** (your riskiest screens)

---

*Bundle IDs and Apple steps change if you rename the app — keep `app.json` and App Store Connect in sync.*
