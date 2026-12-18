import type { WearableProvider } from "./types";

export type DeviceHealthProvider = WearableProvider;

export type DeviceHealthStatus = "connected" | "disconnected" | "unavailable";

export interface DeviceHealthDayMetric {
  date: string;
  sleepHours?: number;
  steps?: number;
  workoutMinutes?: number;
  restingHeartRate?: number;
  hrv?: number;
  oxygenSaturation?: number;
}

export interface DeviceHealthSummary {
  avgSleepHours?: number;
  avgSteps?: number;
  totalWorkoutMinutes?: number;
  avgRestingHeartRate?: number;
  avgHrv?: number;
  latestOxygenSaturation?: number;
}

export interface DeviceHealthInsight {
  provider: DeviceHealthProvider;
  providerLabel: string;
  status: DeviceHealthStatus;
  connectedAt?: string;
  lastSyncedAt?: string;
  unavailableReason?: string;
  metrics: DeviceHealthDayMetric[];
  summary: DeviceHealthSummary;
}

export interface DeviceHealthAvailability {
  supported: boolean;
  provider: DeviceHealthProvider | null;
  providerLabel: string;
  unavailableReason?: string;
}
