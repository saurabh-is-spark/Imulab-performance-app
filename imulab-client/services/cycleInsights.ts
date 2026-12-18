import type { ClientWearableProvider, FemaleCyclePattern, WearableProvider } from "../lib/types";
import { GARMIN_UNAVAILABLE_REASON, getWearableProviderDefinition } from "../lib/wearableProviders";
import { getGarminCycleSummaryForClient, getWearableInsightForClient } from "./api";
import { getClientOnboardingProfile } from "./clientOnboarding";
import { getNativeCycleProfile } from "./nativeCycleSync";

export type CycleTimingDataSource =
  | "manual_profile"
  | "garmin"
  | "apple_health"
  | "health_connect";

export type CycleTimingAction = "complete_setup" | "connect_wearables";

export interface CycleTimingInsight {
  available: boolean;
  source: CycleTimingDataSource;
  sourceLabel: string;
  sourceNote: string;
  cyclePattern?: FemaleCyclePattern;
  cycleLengthDays?: number;
  currentCycleDay?: number;
  recommendedWindowStartDay?: number;
  recommendedWindowEndDay?: number;
  guidance: string;
  nextWindowText?: string;
  action?: CycleTimingAction;
  actionLabel?: string;
}

function toPositiveInteger(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const integer = Math.floor(value);
  if (integer <= 0) return undefined;
  return integer;
}

function formatMonthDay(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatSyncTimestamp(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function cycleSourceFromProvider(provider: WearableProvider): CycleTimingDataSource | null {
  switch (provider) {
    case "garmin":
      return "garmin";
    case "apple_health":
      return "apple_health";
    case "health_connect":
      return "health_connect";
    default:
      return null;
  }
}

function cycleSourceFromClientProvider(provider: ClientWearableProvider): CycleTimingDataSource {
  switch (provider) {
    case "garmin":
      return "garmin";
    case "apple_health":
      return "apple_health";
    case "health_connect":
      return "health_connect";
  }
}

function sourceLabelFor(source: CycleTimingDataSource): string {
  switch (source) {
    case "garmin":
      return "Garmin";
    case "apple_health":
      return "Apple Health";
    case "health_connect":
      return "Android Health Connect";
    default:
      return "Manual profile";
  }
}

function buildNonCycleInsight(
  cyclePattern: FemaleCyclePattern,
  source: CycleTimingDataSource,
  sourceNote: string
): CycleTimingInsight {
  if (cyclePattern === "post_menopause" || cyclePattern === "no_cycle") {
    return {
      available: false,
      source,
      sourceLabel: sourceLabelFor(source),
      sourceNote,
      cyclePattern,
      guidance:
        "Cycle-based timing is not required for your current profile. For consistency, test in the morning under similar fasting and training conditions.",
    };
  }

  if (cyclePattern === "irregular") {
    return {
      available: false,
      source,
      sourceLabel: sourceLabelFor(source),
      sourceNote,
      cyclePattern,
      guidance:
        "Your cycle is marked irregular, so a fixed day range is less reliable. Use a low-symptom morning and keep collection conditions consistent each test.",
    };
  }

  return {
    available: false,
    source,
    sourceLabel: sourceLabelFor(source),
    sourceNote,
    cyclePattern,
    guidance:
      "Complete cycle setup to receive a day-window recommendation for blood test timing.",
    action: "complete_setup",
    actionLabel: "Complete setup",
  };
}

function buildRegularCycleInsight(
  source: CycleTimingDataSource,
  sourceNote: string,
  cycleLengthDays: number,
  currentCycleDay?: number,
  action?: CycleTimingAction
): CycleTimingInsight {
  const recommendedWindowStartDay = Math.min(
    cycleLengthDays,
    Math.max(4, Math.round(cycleLengthDays * 0.18))
  );
  const recommendedWindowEndDay = Math.min(cycleLengthDays, recommendedWindowStartDay + 3);

  let nextWindowText: string | undefined;
  if (currentCycleDay) {
    if (currentCycleDay > cycleLengthDays) {
      nextWindowText =
        "Current cycle day is above your cycle length. Update your cycle details in setup.";
    } else if (
      currentCycleDay >= recommendedWindowStartDay &&
      currentCycleDay <= recommendedWindowEndDay
    ) {
      nextWindowText = "You are currently inside your preferred blood-test window.";
    } else {
      const daysUntilStart =
        currentCycleDay < recommendedWindowStartDay
          ? recommendedWindowStartDay - currentCycleDay
          : cycleLengthDays - currentCycleDay + recommendedWindowStartDay;
      const startDate = addDays(new Date(), daysUntilStart);
      const endDate = addDays(startDate, recommendedWindowEndDay - recommendedWindowStartDay);
      nextWindowText =
        daysUntilStart === 0
          ? "Your preferred window starts today."
          : `Next preferred window starts in ${daysUntilStart} day${daysUntilStart === 1 ? "" : "s"} (${formatMonthDay(startDate)}-${formatMonthDay(endDate)}).`;
    }
  } else {
    nextWindowText =
      "Add your current cycle day in setup to show a calendar date for your next best window.";
  }

  return {
    available: true,
    source,
    sourceLabel: sourceLabelFor(source),
    sourceNote,
    cyclePattern: "regular",
    cycleLengthDays,
    currentCycleDay,
    recommendedWindowStartDay,
    recommendedWindowEndDay,
    guidance:
      "For consistency, target an early-follicular test window where possible (typically lower hormone variability).",
    nextWindowText,
    action,
    actionLabel: action === "connect_wearables" ? "Connect wearables" : undefined,
  };
}

function hasSupportedWearablePreference(providers: ClientWearableProvider[]): boolean {
  return providers.some(
    (provider) =>
      provider === "garmin" || provider === "apple_health" || provider === "health_connect"
  );
}

function getSourcePriority(
  preferredProviders: ClientWearableProvider[],
  connectedSource: CycleTimingDataSource | null
): CycleTimingDataSource[] {
  const unique = new Set<CycleTimingDataSource>();
  if (connectedSource) unique.add(connectedSource);
  for (const provider of preferredProviders) {
    unique.add(cycleSourceFromClientProvider(provider));
  }
  return Array.from(unique);
}

export async function getCycleTimingInsightForClient(
  clientId: string
): Promise<CycleTimingInsight> {
  const profile = await getClientOnboardingProfile(clientId);

  if (!profile || profile.biologicalSex !== "female") {
    return {
      available: false,
      source: "manual_profile",
      sourceLabel: sourceLabelFor("manual_profile"),
      sourceNote:
        "Cycle-aware timing is only shown for clients who complete female-cycle profile setup.",
      guidance:
        "If cycle-aware blood-test timing is needed, complete setup and add cycle details.",
      action: "complete_setup",
      actionLabel: "Complete setup",
    };
  }

  const femaleHealth = profile.femaleHealth;
  if (!femaleHealth?.cyclePattern || femaleHealth.cyclePattern === "prefer_not_to_say") {
    return {
      available: false,
      source: "manual_profile",
      sourceLabel: sourceLabelFor("manual_profile"),
      sourceNote: "No cycle pattern was saved yet.",
      guidance:
        "Add cycle details in setup so IMULAB can suggest a consistent blood-test day range.",
      action: "complete_setup",
      actionLabel: "Complete setup",
    };
  }

  const manualCycleLengthDays = toPositiveInteger(femaleHealth.averageCycleLengthDays);
  const manualCurrentCycleDay = toPositiveInteger(femaleHealth.currentCycleDay);

  const wearablePreferences = profile.wearablePreferences;
  const wantsWearableLink = Boolean(
    wearablePreferences?.connectWearables &&
      wearablePreferences.consentToShare &&
      hasSupportedWearablePreference(wearablePreferences.providers)
  );

  let source: CycleTimingDataSource = "manual_profile";
  let sourceNote =
    "Using manual cycle data from setup. This path works even when no wearable is connected.";
  let action: CycleTimingAction | undefined;
  let cycleLengthDaysFromWearable: number | undefined;
  let currentCycleDayFromWearable: number | undefined;

  if (wantsWearableLink) {
    const preferredProviders = wearablePreferences?.providers ?? [];
    let connectedSource: CycleTimingDataSource | null = null;

    try {
      const wearableInsight = await getWearableInsightForClient(clientId);
      if (wearableInsight.connection?.status === "connected") {
        connectedSource = cycleSourceFromProvider(wearableInsight.provider);
      }
    } catch {
      // Fallback to configured provider preferences if the API is unavailable.
    }

    const sourcePriority = getSourcePriority(preferredProviders, connectedSource);
    let fallbackNote: string | undefined;
    let suggestConnectAction = false;
    let garminTried = false;
    let nativeTried = false;
    let garminCycleCache: Awaited<ReturnType<typeof getGarminCycleSummaryForClient>> | undefined;
    let nativeCycleCache: Awaited<ReturnType<typeof getNativeCycleProfile>> | undefined;

    for (const candidate of sourcePriority) {
      if (candidate === "garmin") {
        garminTried = true;
        if (getWearableProviderDefinition("garmin")?.capabilities?.readWomensHealth !== true) {
          fallbackNote ||= GARMIN_UNAVAILABLE_REASON;
          continue;
        }
        if (garminCycleCache === undefined) {
          garminCycleCache = await getGarminCycleSummaryForClient(clientId);
        }
        const garminCycle = garminCycleCache;
        if (!garminCycle) {
          fallbackNote ||= "Garmin cycle sync is currently unavailable.";
          suggestConnectAction = true;
          continue;
        }
        if (!garminCycle.connected) {
          fallbackNote ||= "Garmin is selected but not connected yet.";
          suggestConnectAction = true;
          continue;
        }

        const wearableCycleLength = toPositiveInteger(garminCycle.cycleSummary?.cycleLengthDays);
        const wearableCycleDay = toPositiveInteger(garminCycle.cycleSummary?.currentCycleDay);
        if (wearableCycleLength || wearableCycleDay) {
          const syncedAt = formatSyncTimestamp(garminCycle.cycleSummary?.updatedAt);
          source = "garmin";
          sourceNote = syncedAt
            ? `Using Garmin cycle sync data. Last sync ${syncedAt}.`
            : "Using Garmin cycle sync data.";
          cycleLengthDaysFromWearable = wearableCycleLength;
          currentCycleDayFromWearable = wearableCycleDay;
          break;
        }

        fallbackNote ||= "Garmin is connected, but no cycle events have synced yet.";
        continue;
      }

      if (candidate === "apple_health" || candidate === "health_connect") {
        nativeTried = true;
        if (nativeCycleCache === undefined) {
          nativeCycleCache = await getNativeCycleProfile(clientId);
        }
        const nativeCycle = nativeCycleCache;
        if (!nativeCycle || nativeCycle.source !== candidate) {
          fallbackNote ||=
            `${sourceLabelFor(candidate)} is selected, but cycle data is unavailable on this device or permissions are missing.`;
          suggestConnectAction = true;
          continue;
        }

        const wearableCycleLength = toPositiveInteger(nativeCycle.cycleLengthDays);
        const wearableCycleDay = toPositiveInteger(nativeCycle.currentCycleDay);
        if (wearableCycleLength || wearableCycleDay) {
          const syncedAt = formatSyncTimestamp(nativeCycle.updatedAt);
          source = candidate;
          sourceNote = syncedAt
            ? `Using ${sourceLabelFor(candidate)} cycle data from your device. Last sync ${syncedAt}.`
            : `Using ${sourceLabelFor(candidate)} cycle data from your device.`;
          cycleLengthDaysFromWearable = wearableCycleLength;
          currentCycleDayFromWearable = wearableCycleDay;
          break;
        }

        fallbackNote ||= `${sourceLabelFor(candidate)} is connected, but no cycle data was found yet.`;
      }
    }

    if (source === "manual_profile") {
      if (fallbackNote) {
        sourceNote = `${fallbackNote} Timing is using your manual cycle profile.`;
        if (suggestConnectAction) action = "connect_wearables";
      } else if (!garminTried && !nativeTried) {
        sourceNote =
          "Wearable sharing is enabled, but no supported provider was selected. Timing is using your manual cycle profile.";
      } else {
        sourceNote =
          "Wearable sharing is enabled, but cycle data was not available yet. Timing is using your manual cycle profile.";
      }
    }
  }

  if (femaleHealth.cyclePattern !== "regular") {
    const insight = buildNonCycleInsight(femaleHealth.cyclePattern, source, sourceNote);
    return action ? { ...insight, action, actionLabel: "Connect wearables" } : insight;
  }

  const cycleLengthDays = cycleLengthDaysFromWearable ?? manualCycleLengthDays;
  if (!cycleLengthDays) {
    return {
      available: false,
      source,
      sourceLabel: sourceLabelFor(source),
      sourceNote,
      cyclePattern: "regular",
      guidance:
        "Add your average cycle length to calculate an exact day range for blood-test timing.",
      action: "complete_setup",
      actionLabel: "Complete setup",
    };
  }

  const currentCycleDay = currentCycleDayFromWearable ?? manualCurrentCycleDay;
  return buildRegularCycleInsight(source, sourceNote, cycleLengthDays, currentCycleDay, action);
}
