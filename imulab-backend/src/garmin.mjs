import { GARMIN_UNAVAILABLE_REASON } from "./wearables/garminReadiness.mjs";

export const GARMIN_PHASE_ONE_APIS = ["activity_api"];
export const GARMIN_SUPPORTED_APIS = [
  "activity_api",
  "training_api",
  "courses_api",
  "health_api",
  "womens_health_api",
];

export const GARMIN_PHASE_ONE_SUMMARY_TYPES = [
  "activities",
  "activityDetails",
  "activityFiles",
  "moveIQActivities",
  "manuallyUpdatedActivities",
];

export function isGarminProductionReady() {
  return false;
}

export function shouldPullCallbacks() {
  return false;
}

export function normalizeRequestedApis(requestedApis) {
  const normalized = Array.isArray(requestedApis)
    ? requestedApis.map((entry) => String(entry).trim())
    : GARMIN_PHASE_ONE_APIS;
  const supported = normalized.filter((entry) => GARMIN_SUPPORTED_APIS.includes(entry));
  if (!supported.length) return GARMIN_PHASE_ONE_APIS;
  return [...new Set(supported)];
}

export function buildGarminAuthorizationUrl() {
  throw new Error(GARMIN_UNAVAILABLE_REASON);
}

export function parseGarminWebhookPayload() {
  throw new Error(GARMIN_UNAVAILABLE_REASON);
}
