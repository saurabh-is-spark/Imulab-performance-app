import { getSyncStatusesForClient } from "../store.mjs";
import { GARMIN_UNAVAILABLE_REASON } from "../wearables/garminReadiness.mjs";

function featureState(value, fallback) {
  switch (String(value || "").trim().toLowerCase()) {
    case "enabled":
    case "hidden":
    case "pilot":
      return String(value).trim().toLowerCase();
    default:
      return fallback;
  }
}

const WEARABLE_PROVIDERS = [
  {
    provider: "apple_health",
    label: "Apple Health",
    description:
      "Read sleep, activity, heart metrics, and oxygen saturation already stored on iPhone and Apple Watch.",
    connectionMode: "native_permissions",
    availabilityStatus: "live",
    featureState: "enabled",
    supportedPlatforms: ["ios"],
    capabilities: { readDailyHealth: true, readActivities: true },
  },
  {
    provider: "health_connect",
    label: "Health Connect",
    description:
      "Read Android device and wearable health data through Health Connect with on-device permissions.",
    connectionMode: "native_permissions",
    availabilityStatus: "live",
    featureState: "enabled",
    supportedPlatforms: ["android"],
    capabilities: { readDailyHealth: true, readActivities: true },
  },
  {
    provider: "garmin",
    label: "Garmin",
    description: GARMIN_UNAVAILABLE_REASON,
    connectionMode: "oauth_cloud",
    availabilityStatus: "partner_pending",
    featureState: "hidden",
    supportedPlatforms: ["backend", "ios", "android"],
    requiresPartnerApproval: true,
    cloudProgram: "garmin_connect",
    capabilities: {
      readDailyHealth: false,
      readActivities: false,
      readActivityFiles: false,
      pushWorkouts: false,
      pushCourses: false,
      readWomensHealth: false,
    },
  },
  {
    provider: "oura",
    label: "Oura",
    description:
      "Oura cloud integration for sleep architecture, readiness context, resting heart rate, and HRV.",
    connectionMode: "oauth_cloud",
    availabilityStatus: "partner_pending",
    featureState: featureState(process.env.EXPO_PUBLIC_WEARABLE_OURA_STATE, "pilot"),
    supportedPlatforms: ["backend", "ios", "android"],
    requiresPartnerApproval: true,
    cloudProgram: "oura_cloud",
    capabilities: { readDailyHealth: true, readActivities: true },
  },
];

function wearableFlags() {
  return WEARABLE_PROVIDERS.map((provider) => ({
    provider: provider.provider,
    state: provider.featureState ?? "enabled",
    visibleToRoles: ["admin", "partner", "client"],
    ...(provider.provider === "garmin" ? { rolloutNote: GARMIN_UNAVAILABLE_REASON } : {}),
  }));
}

export function handleGetWearableProviders({ res, sendJson }) {
  sendJson(res, 200, WEARABLE_PROVIDERS);
}

export function handleGetWearableFlags({ res, sendJson }) {
  sendJson(res, 200, wearableFlags());
}

export function handleGetAdminWearableClients({ res, sendJson }) {
  sendJson(res, 200, []);
}

export async function handleGetWearableSyncStatuses({ res, clientId, sendJson }) {
  sendJson(res, 200, getSyncStatusesForClient(clientId));
}

export async function handleGetClientWearables({ res, clientId, sendJson }) {
  sendJson(res, 200, {
    clientId,
    provider: "garmin",
    providerDefinition: WEARABLE_PROVIDERS.find((provider) => provider.provider === "garmin"),
    connection: null,
    metrics: [],
  });
}

export async function handleGetGarminCycleSummary({ res, clientId, sendJson }) {
  sendJson(res, 200, {
    clientId,
    provider: "garmin",
    connected: false,
    activeApis: [],
    cycleSummary: null,
  });
}
