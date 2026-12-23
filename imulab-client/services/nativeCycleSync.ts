import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export type NativeCycleSource = "apple_health" | "health_connect";

export interface NativeCycleProfile {
  clientId: string;
  source: NativeCycleSource;
  cycleLengthDays?: number;
  currentCycleDay?: number;
  lastPeriodStartDate?: string;
  updatedAt: string;
  confidence: "low" | "medium" | "high";
  daysObserved: number;
}

const STORAGE_PREFIX = "imulab_native_cycle_v1";
const LOOKBACK_DAYS = 400;
const STALE_MS = 1000 * 60 * 60 * 12;

const IOS_CYCLE_TYPES = ["HKCategoryTypeIdentifierMenstrualFlow"] as const;
const ANDROID_CYCLE_PERMISSIONS = [
  { accessType: "read", recordType: "MenstruationPeriod" },
  { accessType: "read", recordType: "MenstruationFlow" },
] as const;

type HealthKitModule = typeof import("@kingstinct/react-native-healthkit");
type HealthConnectModule = typeof import("react-native-health-connect");

let healthKitModulePromise: Promise<HealthKitModule> | null = null;
let healthConnectModulePromise: Promise<HealthConnectModule> | null = null;

function toSafeKeySegment(value: unknown): string {
  const text = typeof value === "string" ? value : String(value ?? "");
  const sanitized = text.replace(/[^A-Za-z0-9._-]/g, "_").replace(/^_+|_+$/g, "");
  return sanitized.length > 0 ? sanitized : "unknown";
}

function getStorageKey(clientId: unknown): string {
  return `${STORAGE_PREFIX}.${toSafeKeySegment(clientId)}`;
}

async function getItemSafe(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setItemSafe(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Ignore invalid-key or storage failures to avoid runtime crashes.
  }
}

async function deleteItemSafe(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore invalid-key or storage failures to avoid runtime crashes.
  }
}

/** Removes this device's cached cycle sync for a user. It is rebuilt from the device on the next sync. */
export async function clearCycleSyncCache(clientId: string): Promise<void> {
  await deleteItemSafe(getStorageKey(clientId));
}

function isExpoGo(): boolean {
  return Constants.appOwnership === "expo";
}

function toPositiveInteger(value: unknown): number | undefined {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  const integer = Math.floor(parsed);
  if (integer <= 0) return undefined;
  return integer;
}

function toIsoDate(value: string | Date): string {
  const d = value instanceof Date ? value : new Date(value);
  return d.toISOString().slice(0, 10);
}

function utcDayDifference(fromIsoDate: string, to: Date): number {
  const [year, month, day] = fromIsoDate.split("-").map((entry) => Number(entry));
  const fromUtc = Date.UTC(year, month - 1, day);
  const toUtc = Date.UTC(
    to.getUTCFullYear(),
    to.getUTCMonth(),
    to.getUTCDate()
  );
  return Math.floor((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

function uniqueSortedIsoDates(values: string[]): string[] {
  return Array.from(new Set(values))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

function dayRunsToCycleStarts(dayIsoValues: string[]): string[] {
  const sorted = uniqueSortedIsoDates(dayIsoValues);
  if (!sorted.length) return [];

  const starts: string[] = [sorted[0]];
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    const previousDate = new Date(`${previous}T00:00:00.000Z`);
    const currentDate = new Date(`${current}T00:00:00.000Z`);
    const diffDays =
      (currentDate.getTime() - previousDate.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays > 1.5) {
      starts.push(current);
    }
  }
  return starts;
}

function inferCycleLengthFromStarts(starts: string[]): number | undefined {
  if (starts.length < 2) return undefined;
  const latest = starts[starts.length - 1];
  const previous = starts[starts.length - 2];
  const latestDate = new Date(`${latest}T00:00:00.000Z`);
  const previousDate = new Date(`${previous}T00:00:00.000Z`);
  const diffDays =
    (latestDate.getTime() - previousDate.getTime()) / (1000 * 60 * 60 * 24);
  const rounded = Math.round(diffDays);
  if (!Number.isFinite(rounded) || rounded <= 0) return undefined;
  return rounded;
}

function inferCurrentCycleDay(
  lastPeriodStartDate: string | undefined,
  cycleLengthDays: number | undefined
): number | undefined {
  if (!lastPeriodStartDate) return undefined;
  const diffDays = utcDayDifference(lastPeriodStartDate, new Date());
  if (!Number.isFinite(diffDays) || diffDays < 0) return undefined;
  if (!cycleLengthDays || cycleLengthDays <= 0) return diffDays + 1;
  return (diffDays % cycleLengthDays) + 1;
}

function buildProfile(
  clientId: string,
  source: NativeCycleSource,
  cycleStarts: string[],
  cycleLengthDays?: number
): NativeCycleProfile | null {
  if (!cycleStarts.length) return null;
  const lastPeriodStartDate = cycleStarts[cycleStarts.length - 1];
  const derivedCycleLength =
    cycleLengthDays ?? inferCycleLengthFromStarts(cycleStarts);
  const currentCycleDay = inferCurrentCycleDay(
    lastPeriodStartDate,
    derivedCycleLength
  );

  return {
    clientId,
    source,
    cycleLengthDays: derivedCycleLength,
    currentCycleDay,
    lastPeriodStartDate,
    updatedAt: new Date().toISOString(),
    confidence:
      cycleStarts.length >= 3
        ? "high"
        : cycleStarts.length >= 2
          ? "medium"
          : "low",
    daysObserved: cycleStarts.length,
  };
}

async function loadHealthKitModule(): Promise<HealthKitModule> {
  if (!healthKitModulePromise) {
    healthKitModulePromise = import("@kingstinct/react-native-healthkit");
  }
  return healthKitModulePromise;
}

async function loadHealthConnectModule(): Promise<HealthConnectModule> {
  if (!healthConnectModulePromise) {
    healthConnectModulePromise = import("react-native-health-connect");
  }
  return healthConnectModulePromise;
}

async function ensureIosAuthorization() {
  if (isExpoGo()) {
    throw new Error(
      "Apple Health cycle sync requires an IMULAB development build. Expo Go is not supported."
    );
  }

  const { isHealthDataAvailableAsync, requestAuthorization } =
    await loadHealthKitModule();
  const available = await isHealthDataAvailableAsync();
  if (!available) {
    throw new Error("Apple Health is not available on this device.");
  }

  const granted = await requestAuthorization({
    toRead: [...IOS_CYCLE_TYPES],
  });
  if (!granted) {
    throw new Error("Apple Health cycle permission was not granted.");
  }
}

async function syncIosCycleProfile(clientId: string): Promise<NativeCycleProfile | null> {
  await ensureIosAuthorization();

  const { CategoryValueMenstrualFlow, queryCategorySamples } =
    await loadHealthKitModule();
  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setDate(endDate.getDate() - LOOKBACK_DAYS);

  const samples = await queryCategorySamples(
    "HKCategoryTypeIdentifierMenstrualFlow",
    {
      limit: -1,
      ascending: true,
      filter: { date: { startDate, endDate } },
    }
  );

  const explicitCycleStarts: string[] = [];
  const flowDays: string[] = [];

  for (const sample of samples) {
    const dateIso = toIsoDate(sample.startDate);
    if (sample.metadata.HKMenstrualCycleStart) {
      explicitCycleStarts.push(dateIso);
    }
    if (sample.value !== CategoryValueMenstrualFlow.none) {
      flowDays.push(dateIso);
    }
  }

  const starts = explicitCycleStarts.length
    ? uniqueSortedIsoDates(explicitCycleStarts)
    : dayRunsToCycleStarts(flowDays);

  return buildProfile(clientId, "apple_health", starts);
}

async function ensureAndroidAuthorization() {
  if (isExpoGo()) {
    throw new Error(
      "Health Connect cycle sync requires an IMULAB development build. Expo Go is not supported."
    );
  }

  const { SdkAvailabilityStatus, getSdkStatus, initialize, requestPermission } =
    await loadHealthConnectModule();
  const sdkStatus = await getSdkStatus();
  if (sdkStatus === SdkAvailabilityStatus.SDK_UNAVAILABLE) {
    throw new Error("Health Connect is not available on this Android device.");
  }
  if (sdkStatus === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
    throw new Error("Install or update Health Connect before syncing cycle data.");
  }

  const initialized = await initialize();
  if (!initialized) {
    throw new Error("Unable to initialise Health Connect.");
  }

  await requestPermission([...ANDROID_CYCLE_PERMISSIONS]);
}

async function syncAndroidCycleProfile(
  clientId: string
): Promise<NativeCycleProfile | null> {
  await ensureAndroidAuthorization();

  const { readRecords } = await loadHealthConnectModule();
  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setDate(endDate.getDate() - LOOKBACK_DAYS);
  const startTime = startDate.toISOString();
  const endTime = endDate.toISOString();

  const periodRecords = await readRecords("MenstruationPeriod", {
    timeRangeFilter: { operator: "between", startTime, endTime },
    pageSize: 400,
    ascendingOrder: true,
  });

  let starts = periodRecords.records.map((record) => toIsoDate(record.time));
  if (!starts.length) {
    const flowRecords = await readRecords("MenstruationFlow", {
      timeRangeFilter: { operator: "between", startTime, endTime },
      pageSize: 400,
      ascendingOrder: true,
    });
    starts = dayRunsToCycleStarts(
      flowRecords.records.map((record) => toIsoDate(record.time))
    );
  }

  return buildProfile(clientId, "health_connect", starts);
}

function sanitizeProfile(
  clientId: string,
  profile: NativeCycleProfile | null
): NativeCycleProfile | null {
  if (!profile) return null;
  return {
    clientId,
    source:
      profile.source === "apple_health" || profile.source === "health_connect"
        ? profile.source
        : Platform.OS === "ios"
          ? "apple_health"
          : "health_connect",
    cycleLengthDays: toPositiveInteger(profile.cycleLengthDays),
    currentCycleDay: toPositiveInteger(profile.currentCycleDay),
    lastPeriodStartDate:
      typeof profile.lastPeriodStartDate === "string"
        ? toIsoDate(profile.lastPeriodStartDate)
        : undefined,
    updatedAt:
      typeof profile.updatedAt === "string" && profile.updatedAt
        ? profile.updatedAt
        : new Date().toISOString(),
    confidence:
      profile.confidence === "high" ||
      profile.confidence === "medium" ||
      profile.confidence === "low"
        ? profile.confidence
        : "low",
    daysObserved: toPositiveInteger(profile.daysObserved) ?? 1,
  };
}

export async function getStoredNativeCycleProfile(
  clientId: string
): Promise<NativeCycleProfile | null> {
  const raw = await getItemSafe(getStorageKey(clientId));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as NativeCycleProfile;
    return sanitizeProfile(clientId, parsed);
  } catch {
    await deleteItemSafe(getStorageKey(clientId));
    return null;
  }
}

export async function syncNativeCycleProfile(
  clientId: string
): Promise<NativeCycleProfile | null> {
  let profile: NativeCycleProfile | null = null;
  if (Platform.OS === "ios") {
    profile = await syncIosCycleProfile(clientId);
  } else if (Platform.OS === "android") {
    profile = await syncAndroidCycleProfile(clientId);
  } else {
    return null;
  }

  const sanitized = sanitizeProfile(clientId, profile);
  if (sanitized) {
    await setItemSafe(getStorageKey(clientId), JSON.stringify(sanitized));
  }
  return sanitized;
}

export async function getNativeCycleProfile(
  clientId: string,
  options?: { forceRefresh?: boolean }
): Promise<NativeCycleProfile | null> {
  const stored = await getStoredNativeCycleProfile(clientId);
  const isFresh =
    stored &&
    Date.now() - new Date(stored.updatedAt).getTime() < STALE_MS;

  if (!options?.forceRefresh && isFresh) {
    return stored;
  }

  try {
    const synced = await syncNativeCycleProfile(clientId);
    return synced ?? stored;
  } catch {
    return stored;
  }
}
