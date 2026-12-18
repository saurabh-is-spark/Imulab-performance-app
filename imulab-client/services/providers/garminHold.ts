import { GARMIN_UNAVAILABLE_REASON } from "../../lib/wearableProviders";
import type { WearableProvider, WearableProviderDefinition, WearableProviderFlag, WearableClientInsight, WearableSyncStatus } from "../../lib/types";

// Implementation hold: no environment flag or stale response may lift it.
export function rejectGarmin(provider: WearableProvider): void {
  if (provider === "garmin") throw new Error(GARMIN_UNAVAILABLE_REASON);
}

export function enforceWearableDefinition(value: WearableProviderDefinition): WearableProviderDefinition {
  if (value.provider !== "garmin") return value;
  return { ...value, description: GARMIN_UNAVAILABLE_REASON, availabilityStatus: "partner_pending",
    featureState: "hidden", capabilities: { readDailyHealth: false, readActivities: false,
      readActivityFiles: false, pushWorkouts: false, pushCourses: false, readWomensHealth: false } };
}

export function enforceWearableFlag(value: WearableProviderFlag): WearableProviderFlag {
  if (value.provider !== "garmin") return value;
  return { provider: "garmin", state: "hidden", visibleToRoles: value.visibleToRoles,
    rolloutNote: GARMIN_UNAVAILABLE_REASON };
}

export function enforceWearableInsight(value: WearableClientInsight): WearableClientInsight {
  if (value.provider !== "garmin") return value;
  return { clientId: value.clientId, provider: "garmin", connection: null, metrics: [],
    providerDefinition: value.providerDefinition ? enforceWearableDefinition(value.providerDefinition) : undefined };
}

export function enforceWearableSync(value: WearableSyncStatus): WearableSyncStatus {
  if (value.provider !== "garmin") return value;
  return { clientId: value.clientId, provider: "garmin", state: "degraded", notificationMode: "ping",
    lastErrorMessage: GARMIN_UNAVAILABLE_REASON };
}
