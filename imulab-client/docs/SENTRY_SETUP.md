# Sentry (optional crash reporting)

The app includes **`@sentry/react-native`** and initializes **only** when `EXPO_PUBLIC_SENTRY_DSN` is set. In **`__DEV__`**, Sentry is **off** unless you set `EXPO_PUBLIC_SENTRY_DEV=1`.

## 1. Create a Sentry project

1. [sentry.io](https://sentry.io) → create org + **React Native** project.
2. Copy the **DSN** (looks like `https://xxxx@xxxx.ingest.sentry.io/xxxx`).

## 2. Local / EAS environment

Add to `.env` (never commit real DSN to public repos if the repo is public):

```bash
EXPO_PUBLIC_SENTRY_DSN=https://YOUR_KEY@YOUR_ORG.ingest.sentry.io/YOUR_PROJECT_ID
# Optional: capture errors while developing
# EXPO_PUBLIC_SENTRY_DEV=1
```

For **EAS Build**:

```bash
eas secret:create --scope project --name EXPO_PUBLIC_SENTRY_DSN --value "https://..."
```

## 3. Native plugin (recommended for full crash capture)

Without the Expo plugin, you still get **many** JS-layer errors. For **native** crashes, add the Sentry config plugin at **prebuild** time.

Set **build-time** env (EAS or local shell):

```bash
export SENTRY_ORG=your-org-slug
export SENTRY_PROJECT=imulab-client
```

`app.config.js` appends the `@sentry/react-native/expo` plugin **only when both are set**.

Then run a **new** native build:

```bash
eas build --profile preview --platform ios
```

## 4. Verify

- Trigger a test error in a **release/preview** build (not Expo Go if you need native symbolication).
- Check Sentry **Issues** dashboard.

## Privacy

Update **App Store / Play data safety** if you enable Sentry (diagnostics). See `docs/APP_STORE_PRIVACY.md`.

---

*DSN is not a secret in the same class as API keys, but keep repos private or use EAS secrets for hygiene.*
