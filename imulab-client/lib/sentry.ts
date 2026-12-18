import type { ComponentType } from "react";
import { Platform } from "react-native";

let initialized = false;

/**
 * Optional crash reporting. Set EXPO_PUBLIC_SENTRY_DSN in `.env` (and EAS secrets for builds).
 * By default skipped in __DEV__ unless EXPO_PUBLIC_SENTRY_DEV=1.
 * Native builds: add SENTRY_ORG + SENTRY_PROJECT env when running prebuild/EAS so the Sentry Expo plugin is applied (see docs/SENTRY_SETUP.md).
 */
export function initSentry(): void {
  if (initialized) return;

  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn) return;

  const allowDev = process.env.EXPO_PUBLIC_SENTRY_DEV === "1";
  if (__DEV__ && !allowDev) return;

  if (Platform.OS === "web") return;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sentry = require("@sentry/react-native") as typeof import("@sentry/react-native");
    Sentry.init({
      dsn,
      debug: __DEV__,
      enableAutoSessionTracking: true,
      tracesSampleRate: __DEV__ ? 1 : 0.2,
    });
    initialized = true;
  } catch (e) {
    console.warn("[IMULAB] Sentry init skipped:", e);
  }
}

/**
 * Wrap root layout for React error capture (native). No-op if DSN missing or web.
 */
export function wrapWithSentry(Component: ComponentType<object>): ComponentType<object> {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn || Platform.OS === "web") return Component;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sentry = require("@sentry/react-native") as typeof import("@sentry/react-native");
    // Sentry.wrap expects a broad component shape; RootLayout matches at runtime.
    return Sentry.wrap(Component as ComponentType<Record<string, unknown>>) as ComponentType<object>;
  } catch {
    return Component;
  }
}
