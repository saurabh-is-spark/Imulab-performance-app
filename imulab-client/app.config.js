/**
 * Extends static `app.json` so we can add optional native plugins (e.g. Sentry) via env at build time.
 * @param {{ config: import('@expo/config-types').ExpoConfig }} param0
 */
const { validateClientBackend } = require("./config/backendPolicy");

module.exports = ({ config }) => {
  const backend = validateClientBackend({
    runtimeMode: process.env.EXPO_PUBLIC_IMULAB_RUNTIME_MODE,
    backendMode: process.env.EXPO_PUBLIC_IMULAB_BACKEND,
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL,
    garminBaseUrl: process.env.EXPO_PUBLIC_GARMIN_API_BASE_URL,
    buildProfile: process.env.EAS_BUILD_PROFILE,
  });
  const plugins = [...(config.plugins ?? [])];

  if (process.env.SENTRY_ORG && process.env.SENTRY_PROJECT) {
    plugins.push([
      "@sentry/react-native/expo",
      {
        url: "https://sentry.io/",
        organization: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
      },
    ]);
  }

  return {
    ...config,
    name: backend.runtimeMode === "demo" ? `${config.name} (Demo)` : config.name,
    plugins,
  };
};
