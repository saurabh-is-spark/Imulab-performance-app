import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Linking, Platform } from "react-native";
import type {
  DeviceHealthAvailability,
  DeviceHealthDayMetric,
  DeviceHealthInsight,
  DeviceHealthProvider,
  DeviceHealthSummary,
} from "../lib/deviceHealth";
import { getWearableProviderDefinition } from "../lib/wearableProviders";

const STORAGE_PREFIX = "imulab_device_health";
const WINDOW_DAYS = 7;
const HEALTHKIT_TYPES = [
  "HKQuantityTypeIdentifierStepCount",
  "HKQuantityTypeIdentifierRestingHeartRate",
  "HKQuantityTypeIdentifierHeartRateVariabilitySDNN",
  "HKQuantityTypeIdentifierOxygenSaturation",
  "HKCategoryTypeIdentifierSleepAnalysis",
  "HKWorkoutTypeIdentifier",
] as const;
const HEALTH_CONNECT_PERMISSIONS = [
  { accessType: "read", recordType: "SleepSession" },
  { accessType: "read", recordType: "Steps" },
  { accessType: "read", recordType: "ExerciseSession" },
  { accessType: "read", recordType: "RestingHeartRate" },
  { accessType: "read", recordType: "HeartRateVariabilityRmssd" },
  { accessType: "read", recordType: "OxygenSaturation" },
] as const;

interface StoredDeviceHealthConnection {
  provider: DeviceHealthProvider;
  connectedAt: string;
}

type HealthKitModule = typeof import("@kingstinct/react-native-healthkit");
type HealthConnectModule = typeof import("react-native-health-connect");

let healthKitModulePromise: Promise<HealthKitModule> | null = null;
let healthConnectModulePromise: Promise<HealthConnectModule> | null = null;

function toSafeKeySegment(value: unknown): string {
  const text = typeof value === "string" ? value : String(value ?? "");
  const sanitized = text.replace(/[^A-Za-z0-9._-]/g, "_").replace(/^_+|_+$/g, "");
  return sanitized.length > 0 ? sanitized : "unknown";
}

function getStorageKey(userId: unknown) {
  return `${STORAGE_PREFIX}.${toSafeKeySegment(userId)}`;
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

/** Removes this device's cached health snapshot for a user. It is rebuilt from the device on the next sync. */
export async function clearDeviceHealthCache(userId: string): Promise<void> {
  await deleteItemSafe(getStorageKey(userId));
}

function providerForPlatform(): DeviceHealthProvider | null {
  if (Platform.OS === "ios") return "apple_health";
  if (Platform.OS === "android") return "health_connect";
  return null;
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

export function getDeviceHealthProviderLabel(provider: DeviceHealthProvider | null): string {
  return provider ? getWearableProviderDefinition(provider)?.label ?? "Device Health" : "Device Health";
}

function isExpoGo(): boolean {
  return Constants.appOwnership === "expo";
}

function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function dayKey(value: Date | string): string {
  return new Date(value).toISOString().slice(0, 10);
}

function createMetricWindow(days: number = WINDOW_DAYS): Map<string, DeviceHealthDayMetric> {
  const today = new Date();
  const map = new Map<string, DeviceHealthDayMetric>();
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = dayKey(addDays(today, -index));
    map.set(date, { date });
  }
  return map;
}

function average(values: Array<number | undefined>): number | undefined {
  const valid = values.filter((value): value is number => typeof value === "number" && !Number.isNaN(value));
  if (!valid.length) return undefined;
  return Number((valid.reduce((sum, value) => sum + value, 0) / valid.length).toFixed(1));
}

function latestDefined(values: Array<number | undefined>): number | undefined {
  for (const value of values) {
    if (typeof value === "number" && !Number.isNaN(value)) return value;
  }
  return undefined;
}

function toHours(millisecondsOrSeconds: number): number {
  if (millisecondsOrSeconds > 24 * 60 * 60) {
    return Number((millisecondsOrSeconds / (1000 * 60 * 60)).toFixed(1));
  }
  return Number((millisecondsOrSeconds / (60 * 60)).toFixed(1));
}

function toMinutesFromDuration(quantity: { quantity: number; unit: string } | undefined): number {
  if (!quantity) return 0;
  switch (quantity.unit) {
    case "min":
    case "minute":
    case "minutes":
      return quantity.quantity;
    case "h":
    case "hr":
    case "hour":
    case "hours":
      return quantity.quantity * 60;
    case "s":
    case "sec":
    case "second":
    case "seconds":
      return quantity.quantity / 60;
    default:
      if (quantity.quantity > 1000) return quantity.quantity / 60;
      return quantity.quantity;
  }
}

function toPercent(value: number | undefined): number | undefined {
  if (typeof value !== "number") return undefined;
  return Number((value <= 1 ? value * 100 : value).toFixed(1));
}

function buildSummary(metrics: DeviceHealthDayMetric[]): DeviceHealthSummary {
  return {
    avgSleepHours: average(metrics.map((entry) => entry.sleepHours)),
    avgSteps: average(metrics.map((entry) => entry.steps)),
    totalWorkoutMinutes: Number(
      metrics.reduce((sum, entry) => sum + (entry.workoutMinutes ?? 0), 0).toFixed(0)
    ),
    avgRestingHeartRate: average(metrics.map((entry) => entry.restingHeartRate)),
    avgHrv: average(metrics.map((entry) => entry.hrv)),
    latestOxygenSaturation: latestDefined(metrics.map((entry) => entry.oxygenSaturation)),
  };
}

function buildInsight(
  provider: DeviceHealthProvider,
  status: DeviceHealthInsight["status"],
  metrics: DeviceHealthDayMetric[],
  connection?: StoredDeviceHealthConnection,
  unavailableReason?: string
): DeviceHealthInsight {
  const sortedMetrics = metrics.slice().sort((a, b) => b.date.localeCompare(a.date));
  return {
    provider,
    providerLabel: getDeviceHealthProviderLabel(provider),
    status,
    connectedAt: connection?.connectedAt,
    lastSyncedAt: status === "connected" ? new Date().toISOString() : undefined,
    unavailableReason,
    metrics: sortedMetrics,
    summary: buildSummary(sortedMetrics),
  };
}

async function getStoredConnection(userId: string): Promise<StoredDeviceHealthConnection | null> {
  const raw = await getItemSafe(getStorageKey(userId));
  if (!raw) return null;

  try {
    return JSON.parse(raw) as StoredDeviceHealthConnection;
  } catch {
    await deleteItemSafe(getStorageKey(userId));
    return null;
  }
}

async function setStoredConnection(userId: string, connection: StoredDeviceHealthConnection) {
  await setItemSafe(getStorageKey(userId), JSON.stringify(connection));
}

async function clearStoredConnection(userId: string) {
  await deleteItemSafe(getStorageKey(userId));
}

async function ensureIosAuthorization() {
  if (isExpoGo()) {
    throw new Error("Apple Health requires an IMULAB development build. Expo Go cannot access HealthKit.");
  }

  const { isHealthDataAvailableAsync, requestAuthorization } = await loadHealthKitModule();
  const available = await isHealthDataAvailableAsync();
  if (!available) {
    throw new Error("Apple Health data is not available on this device.");
  }

  const granted = await requestAuthorization({
    toRead: [...HEALTHKIT_TYPES],
  });

  if (!granted) {
    throw new Error("Apple Health access was not granted.");
  }
}

async function readIosMetrics(): Promise<DeviceHealthDayMetric[]> {
  const {
    CategoryValueSleepAnalysis,
    getMostRecentQuantitySample,
    queryCategorySamples,
    queryStatisticsCollectionForQuantity,
    queryWorkoutSamples,
  } = await loadHealthKitModule();
  const endDate = endOfDay(new Date());
  const startDate = startOfDay(addDays(endDate, -(WINDOW_DAYS - 1)));
  const metricsByDate = createMetricWindow();

  const [
    stepStats,
    restingStats,
    hrvStats,
    workoutSamples,
    sleepSamples,
    latestOxygen,
  ] = await Promise.all([
    queryStatisticsCollectionForQuantity(
      "HKQuantityTypeIdentifierStepCount",
      ["cumulativeSum"],
      startDate,
      { day: 1 },
      { filter: { date: { startDate, endDate } }, unit: "count" }
    ),
    queryStatisticsCollectionForQuantity(
      "HKQuantityTypeIdentifierRestingHeartRate",
      ["discreteAverage"],
      startDate,
      { day: 1 },
      { filter: { date: { startDate, endDate } }, unit: "count/min" }
    ),
    queryStatisticsCollectionForQuantity(
      "HKQuantityTypeIdentifierHeartRateVariabilitySDNN",
      ["discreteAverage"],
      startDate,
      { day: 1 },
      { filter: { date: { startDate, endDate } }, unit: "ms" }
    ),
    queryWorkoutSamples({
      limit: -1,
      ascending: false,
      filter: { date: { startDate, endDate } },
    }),
    queryCategorySamples("HKCategoryTypeIdentifierSleepAnalysis", {
      limit: -1,
      ascending: false,
      filter: { date: { startDate, endDate } },
    }),
    getMostRecentQuantitySample("HKQuantityTypeIdentifierOxygenSaturation", "%"),
  ]);

  for (const entry of stepStats) {
    const key = dayKey(entry.startDate ?? startDate);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.steps = Number((entry.sumQuantity?.quantity ?? 0).toFixed(0));
  }

  for (const entry of restingStats) {
    const key = dayKey(entry.startDate ?? startDate);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.restingHeartRate = Number((entry.averageQuantity?.quantity ?? 0).toFixed(0));
  }

  for (const entry of hrvStats) {
    const key = dayKey(entry.startDate ?? startDate);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.hrv = Number((entry.averageQuantity?.quantity ?? 0).toFixed(0));
  }

  for (const workout of workoutSamples) {
    const key = dayKey(workout.startDate);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.workoutMinutes = Number(
      ((metric.workoutMinutes ?? 0) + toMinutesFromDuration(workout.duration)).toFixed(0)
    );
  }

  const sleepValues = new Set<number>([
    CategoryValueSleepAnalysis.asleepUnspecified,
    CategoryValueSleepAnalysis.asleepCore,
    CategoryValueSleepAnalysis.asleepDeep,
    CategoryValueSleepAnalysis.asleepREM,
  ]);

  for (const sample of sleepSamples) {
    if (!sleepValues.has(sample.value)) continue;
    const key = dayKey(sample.endDate);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    const hours =
      (new Date(sample.endDate).getTime() - new Date(sample.startDate).getTime()) /
      (1000 * 60 * 60);
    metric.sleepHours = Number(((metric.sleepHours ?? 0) + hours).toFixed(1));
  }

  const oxygenPercent = toPercent(latestOxygen?.quantity);
  if (typeof oxygenPercent === "number") {
    const latestMetric = metricsByDate.get(dayKey(new Date()));
    if (latestMetric) latestMetric.oxygenSaturation = oxygenPercent;
  }

  return Array.from(metricsByDate.values());
}

async function ensureAndroidAuthorization() {
  if (isExpoGo()) {
    throw new Error("Android device health requires an IMULAB development build. Expo Go cannot access Health Connect.");
  }

  const { SdkAvailabilityStatus, getSdkStatus, initialize, requestPermission } =
    await loadHealthConnectModule();
  const sdkStatus = await getSdkStatus();
  if (sdkStatus === SdkAvailabilityStatus.SDK_UNAVAILABLE) {
    throw new Error("Health Connect is not available on this Android device.");
  }

  if (sdkStatus === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
    throw new Error("Health Connect needs to be installed or updated before IMULAB can connect.");
  }

  const initialized = await initialize();
  if (!initialized) {
    throw new Error("Unable to initialise Health Connect.");
  }

  await requestPermission([...HEALTH_CONNECT_PERMISSIONS]);
}

async function readAndroidMetrics(): Promise<DeviceHealthDayMetric[]> {
  const { aggregateGroupByPeriod, readRecords } = await loadHealthConnectModule();
  const endDate = endOfDay(new Date());
  const startDate = startOfDay(addDays(endDate, -(WINDOW_DAYS - 1)));
  const startTime = startDate.toISOString();
  const endTime = endDate.toISOString();
  const metricsByDate = createMetricWindow();

  const [steps, sleep, exercise, resting, hrv, oxygen] = await Promise.all([
    aggregateGroupByPeriod({
      recordType: "Steps",
      timeRangeFilter: { operator: "between", startTime, endTime },
      timeRangeSlicer: { period: "DAYS", length: 1 },
    }),
    aggregateGroupByPeriod({
      recordType: "SleepSession",
      timeRangeFilter: { operator: "between", startTime, endTime },
      timeRangeSlicer: { period: "DAYS", length: 1 },
    }),
    aggregateGroupByPeriod({
      recordType: "ExerciseSession",
      timeRangeFilter: { operator: "between", startTime, endTime },
      timeRangeSlicer: { period: "DAYS", length: 1 },
    }),
    readRecords("RestingHeartRate", {
      timeRangeFilter: { operator: "between", startTime, endTime },
      pageSize: 200,
      ascendingOrder: false,
    }),
    readRecords("HeartRateVariabilityRmssd", {
      timeRangeFilter: { operator: "between", startTime, endTime },
      pageSize: 200,
      ascendingOrder: false,
    }),
    readRecords("OxygenSaturation", {
      timeRangeFilter: { operator: "between", startTime, endTime },
      pageSize: 50,
      ascendingOrder: false,
    }),
  ]);

  for (const entry of steps) {
    const key = dayKey(entry.startTime);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.steps = Number((entry.result.COUNT_TOTAL ?? 0).toFixed(0));
  }

  for (const entry of sleep) {
    const key = dayKey(entry.startTime);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.sleepHours = toHours(entry.result.SLEEP_DURATION_TOTAL ?? 0);
  }

  for (const entry of exercise) {
    const key = dayKey(entry.startTime);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.workoutMinutes = Number(
      (((metric.workoutMinutes ?? 0) + (entry.result.EXERCISE_DURATION_TOTAL?.inSeconds ?? 0) / 60)).toFixed(0)
    );
  }

  for (const record of resting.records) {
    const key = dayKey(record.time);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.restingHeartRate = Number(record.beatsPerMinute.toFixed(0));
  }

  for (const record of hrv.records) {
    const key = dayKey(record.time);
    const metric = metricsByDate.get(key);
    if (!metric) continue;
    metric.hrv = Number(record.heartRateVariabilityMillis.toFixed(0));
  }

  const latestOxygen = oxygen.records[0];
  if (latestOxygen) {
    const key = dayKey(latestOxygen.time);
    const metric = metricsByDate.get(key);
    if (metric) {
      metric.oxygenSaturation = Number((latestOxygen.percentage * 100).toFixed(1));
    }
  }

  return Array.from(metricsByDate.values());
}

export async function getDeviceHealthAvailability(): Promise<DeviceHealthAvailability> {
  const provider = providerForPlatform();
  const providerLabel = getDeviceHealthProviderLabel(provider);

  if (!provider) {
    return {
      supported: false,
      provider: null,
      providerLabel,
      unavailableReason: "Device health integration is only available on iPhone and Android.",
    };
  }

  try {
    if (provider === "apple_health") {
      if (isExpoGo()) {
        return {
          supported: false,
          provider,
          providerLabel,
          unavailableReason: "Build IMULAB as a development app to test Apple Health on your phone.",
        };
      }

      const { isHealthDataAvailableAsync } = await loadHealthKitModule();
      const available = await isHealthDataAvailableAsync();
      return {
        supported: available,
        provider,
        providerLabel,
        unavailableReason: available ? undefined : "Apple Health is not available on this device.",
      };
    }

    if (provider === "health_connect") {
      if (isExpoGo()) {
        return {
          supported: false,
          provider,
          providerLabel,
          unavailableReason: "Build IMULAB as a development app to test Health Connect on your phone.",
        };
      }

      const { SdkAvailabilityStatus, getSdkStatus } = await loadHealthConnectModule();
      const sdkStatus = await getSdkStatus();
      if (sdkStatus === SdkAvailabilityStatus.SDK_AVAILABLE) {
        return { supported: true, provider, providerLabel };
      }

      return {
        supported: false,
        provider,
        providerLabel,
        unavailableReason:
          sdkStatus === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED
            ? "Install or update Health Connect before connecting IMULAB."
            : "Health Connect is not available on this Android device.",
      };
    }
  } catch (error) {
    return {
      supported: false,
      provider,
      providerLabel,
      unavailableReason: error instanceof Error ? error.message : "Device health is unavailable right now.",
    };
  }

  return {
    supported: false,
    provider,
    providerLabel,
    unavailableReason: "Device health is unavailable right now.",
  };
}

async function fetchLiveInsight(
  provider: DeviceHealthProvider,
  connection?: StoredDeviceHealthConnection
): Promise<DeviceHealthInsight> {
  if (provider === "apple_health") {
    await ensureIosAuthorization();
    const metrics = await readIosMetrics();
    return buildInsight(provider, "connected", metrics, connection);
  }

  if (provider === "health_connect") {
    await ensureAndroidAuthorization();
    const metrics = await readAndroidMetrics();
    return buildInsight(provider, "connected", metrics, connection);
  }

  return buildInsight(provider, "unavailable", [], connection, "This provider is not yet available in IMULAB.");
}

export async function getDeviceHealthInsight(userId: string): Promise<DeviceHealthInsight> {
  const availability = await getDeviceHealthAvailability();
  const provider = availability.provider ?? providerForPlatform();
  const fallbackProvider: DeviceHealthProvider = provider ?? "apple_health";

  if (!provider) {
    return buildInsight(fallbackProvider, "unavailable", [], undefined, availability.unavailableReason);
  }

  if (!availability.supported) {
    return buildInsight(provider, "unavailable", [], undefined, availability.unavailableReason);
  }

  const connection = await getStoredConnection(userId);
  if (!connection) {
    return buildInsight(provider, "disconnected", []);
  }

  try {
    return await fetchLiveInsight(connection.provider, connection);
  } catch (error) {
    return buildInsight(
      connection.provider,
      "unavailable",
      [],
      connection,
      error instanceof Error ? error.message : "Device health could not be refreshed."
    );
  }
}

export async function connectDeviceHealth(userId: string): Promise<DeviceHealthInsight> {
  const provider = providerForPlatform();
  if (!provider) {
    throw new Error("Device health integration is only available on iPhone and Android.");
  }

  const connection: StoredDeviceHealthConnection = {
    provider,
    connectedAt: new Date().toISOString(),
  };

  const insight = await fetchLiveInsight(provider, connection);
  await setStoredConnection(userId, connection);
  return insight;
}

export async function disconnectDeviceHealth(userId: string): Promise<DeviceHealthInsight> {
  const provider = providerForPlatform();
  if (!provider) {
    throw new Error("Device health integration is only available on iPhone and Android.");
  }

  if (provider === "health_connect") {
    try {
      const { initialize, revokeAllPermissions } = await loadHealthConnectModule();
      await initialize();
      await revokeAllPermissions();
    } catch {
      // Ignore revoke failures and still clear the local link.
    }
  }

  await clearStoredConnection(userId);
  return buildInsight(provider, "disconnected", []);
}

export async function openDeviceHealthManagement() {
  const provider = providerForPlatform();
  if (provider === "health_connect") {
    const { initialize, openHealthConnectDataManagement } = await loadHealthConnectModule();
    await initialize();
    openHealthConnectDataManagement();
    return;
  }

  if (provider === "apple_health") {
    await Linking.openSettings();
  }
}
