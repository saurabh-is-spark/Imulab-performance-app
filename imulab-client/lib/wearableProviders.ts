import type {
  WearableProvider,
  WearableProviderDefinition,
  WearableProviderFeatureState,
  WearableProviderFlag,
} from "./types";
import { IN_APP_PRIVACY_POLICY_PATH } from "./support";

function normalizeFeatureState(
  value: string | undefined,
  fallback: WearableProviderFeatureState
): WearableProviderFeatureState {
  switch ((value ?? "").trim().toLowerCase()) {
    case "enabled":
      return "enabled";
    case "hidden":
      return "hidden";
    case "pilot":
      return "pilot";
    default:
      return fallback;
  }
}

function parseAllowlist(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export const GARMIN_UNAVAILABLE_REASON =
  "Garmin is unavailable. Partner approval, secure account authorization, and verified data sync are not yet established.";
const ouraFeatureState = normalizeFeatureState(
  process.env.EXPO_PUBLIC_WEARABLE_OURA_STATE,
  "pilot"
);
const ouraAllowlist = parseAllowlist(process.env.EXPO_PUBLIC_WEARABLE_OURA_ALLOWLIST);

export const wearableProviderCatalog: WearableProviderDefinition[] = [
  {
    provider: "apple_health",
    label: "Apple Health",
    description:
      "Read sleep, activity, heart metrics, and oxygen saturation already stored on iPhone and Apple Watch.",
    connectionMode: "native_permissions",
    availabilityStatus: "live",
    featureState: "enabled",
    supportedPlatforms: ["ios"],
    capabilities: {
      readDailyHealth: true,
      readActivities: true,
    },
    policyLinks: [
      {
        label: "IMULAB privacy policy",
        href: IN_APP_PRIVACY_POLICY_PATH,
        kind: "internal",
      },
    ],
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
    capabilities: {
      readDailyHealth: true,
      readActivities: true,
    },
    policyLinks: [
      {
        label: "IMULAB privacy policy",
        href: IN_APP_PRIVACY_POLICY_PATH,
        kind: "internal",
      },
    ],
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
    policyLinks: [
      {
        label: "IMULAB privacy policy",
        href: IN_APP_PRIVACY_POLICY_PATH,
        kind: "internal",
      },
    ],
  },
  {
    provider: "oura",
    label: "Oura",
    description:
      "Oura cloud integration for sleep architecture, readiness context, resting heart rate, HRV, and overnight oxygen trends.",
    connectionMode: "oauth_cloud",
    availabilityStatus: "partner_pending",
    featureState: ouraFeatureState,
    supportedPlatforms: ["backend", "ios", "android"],
    requiresPartnerApproval: true,
    cloudProgram: "oura_cloud",
    capabilities: {
      readDailyHealth: true,
      readActivities: true,
    },
    policyLinks: [
      {
        label: "IMULAB privacy policy",
        href: IN_APP_PRIVACY_POLICY_PATH,
        kind: "internal",
      },
    ],
    attributionText: "Insights derived in part from Oura-sourced sleep and recovery data.",
  },
];

export function getWearableProviderDefinition(provider: WearableProviderDefinition["provider"]) {
  return wearableProviderCatalog.find((entry) => entry.provider === provider);
}

export const wearableProviderFlags: WearableProviderFlag[] = wearableProviderCatalog.map((provider) => {
  if (provider.provider === "garmin") {
    return {
      provider: provider.provider,
      state: "hidden",
      visibleToRoles: ["admin", "partner", "client"],
      rolloutNote: GARMIN_UNAVAILABLE_REASON,
    };
  }

  if (provider.provider === "oura") {
    return {
      provider: provider.provider,
      state: provider.featureState ?? "pilot",
      visibleToRoles: ["admin", "partner", "client"],
      testerAllowlistUserIds: ouraAllowlist,
      rolloutNote:
        "Keep Oura behind backend readiness and partner approval. Phase 1 should focus on sleep and readiness summaries for blood-context timelines.",
    };
  }

  return {
    provider: provider.provider,
    state: provider.featureState ?? "enabled",
    visibleToRoles: ["admin", "partner", "client"],
  };
});

export function getWearableProviderFlag(provider: WearableProvider) {
  return wearableProviderFlags.find((entry) => entry.provider === provider);
}
