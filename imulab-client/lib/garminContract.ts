import type { WearableProvider, WearableSyncStatus } from "./types";

export const GARMIN_PHASE_ONE_APIS = ["activity_api"] as const;
export const GARMIN_PHASE_TWO_APIS = ["training_api", "courses_api"] as const;
export const GARMIN_PHASE_THREE_APIS = ["health_api"] as const;
export const GARMIN_PHASE_FOUR_APIS = ["womens_health_api"] as const;

export type GarminApiProduct =
  | "activity_api"
  | "training_api"
  | "courses_api"
  | "health_api"
  | "womens_health_api";

export type GarminNotificationTransport = "ping" | "push";

export type GarminPhaseOneSummaryType =
  | "activities"
  | "activityDetails"
  | "activityFiles"
  | "moveIQActivities"
  | "manuallyUpdatedActivities";

export type GarminHealthSummaryType =
  | "dailies"
  | "epochs"
  | "sleeps"
  | "bodyComps"
  | "stressDetails"
  | "userMetrics"
  | "pulseox"
  | "allDayRespiration"
  | "healthSnapshot"
  | "hrv"
  | "bloodPressures"
  | "skinTemp";

export type GarminWomensHealthSummaryType = "mct";

export type GarminSummaryType =
  | GarminPhaseOneSummaryType
  | GarminHealthSummaryType
  | GarminWomensHealthSummaryType;

export interface GarminOAuthStartRequest {
  redirectUri: string;
  requestedApis?: GarminApiProduct[];
}

export interface GarminOAuthStartResponse {
  provider: WearableProvider;
  authorizationUrl?: string;
  state: string;
  redirectUri: string;
  requestedApis: GarminApiProduct[];
  expiresAt: string;
}

export interface GarminOAuthCompleteRequest {
  state: string;
  code?: string;
  error?: string;
  errorDescription?: string;
}

export interface GarminOAuthCompleteResponse {
  provider: "garmin";
  status: "connected" | "pending_partner_review" | "requires_backend";
  message: string;
}

export interface GarminWebhookNotificationItem {
  userId: string;
  callbackURL?: string;
  summaryId?: string;
  fileType?: "FIT" | "TCX" | "GPX";
  activityType?: string;
  deviceName?: string;
  startTimeInSeconds?: number;
  activityId?: string | number;
  activityName?: string;
  manual?: boolean;
  [key: string]: unknown;
}

export type GarminPingNotificationPayload = Partial<
  Record<GarminSummaryType, GarminWebhookNotificationItem[]>
>;

export type GarminPushNotificationPayload = Partial<
  Record<GarminSummaryType, GarminWebhookNotificationItem[]>
>;

export interface GarminWebhookAck {
  accepted: true;
  provider: "garmin";
  transport: GarminNotificationTransport;
  receivedAt: string;
  queuedCount: number;
}

export interface GarminAccountLink {
  id: string;
  clientId: string;
  provider: "garmin";
  garminUserId: string;
  externalUserId?: string;
  connectedAt: string;
  disconnectedAt?: string;
  lastSyncedAt?: string;
  activeApis: GarminApiProduct[];
  primaryDeviceName?: string;
  consentVersion: string;
}

export interface GarminSyncCursor {
  clientId: string;
  provider: "garmin";
  summaryType: GarminSummaryType;
  lastUploadStartTimeInSeconds?: number;
  lastUploadEndTimeInSeconds?: number;
  lastSummaryId?: string;
  lastSuccessAt?: string;
  lastErrorAt?: string;
}

export interface GarminRawEvent {
  id: string;
  clientId?: string;
  provider: "garmin";
  transport: GarminNotificationTransport;
  summaryType: GarminSummaryType;
  receivedAt: string;
  payload: Record<string, unknown>;
  processingState: "queued" | "processed" | "failed";
  processingError?: string;
}

export interface GarminNormalizedActivitySummary {
  id: string;
  clientId: string;
  provider: "garmin";
  garminActivityId: string;
  summaryId: string;
  activityType: string;
  activityName?: string;
  deviceName?: string;
  startedAt: string;
  durationSeconds?: number;
  distanceMeters?: number;
  activeKilocalories?: number;
  averageHeartRateBpm?: number;
  maxHeartRateBpm?: number;
  averageSpeedMetersPerSecond?: number;
  sourceManual: boolean;
  attributionText: string;
  rawEventId: string;
}

export interface GarminNormalizedActivityDetail {
  id: string;
  clientId: string;
  provider: "garmin";
  garminActivityId: string;
  summaryId: string;
  startTimeInSeconds: number;
  durationSeconds?: number;
  maxMotionIntensity?: number;
  avgSpeedMetersPerSecond?: number;
  maxSpeedMetersPerSecond?: number;
  avgHeartRateBpm?: number;
  maxHeartRateBpm?: number;
  rawEventId: string;
}

export interface GarminTrainingPlanDraft {
  id: string;
  clientId: string;
  partnerId: string;
  provider: "garmin";
  workoutName: string;
  sport:
    | "RUNNING"
    | "CYCLING"
    | "LAP_SWIMMING"
    | "STRENGTH_TRAINING"
    | "CARDIO_TRAINING"
    | "GENERIC"
    | "YOGA"
    | "PILATES"
    | "MULTI_SPORT";
  description?: string;
  scheduledDate?: string;
  sourcePlanId?: string;
}

export interface GarminClientReadModel {
  clientId: string;
  provider: "garmin";
  link: GarminAccountLink | null;
  sync: WearableSyncStatus | null;
  latestActivities: GarminNormalizedActivitySummary[];
  latestActivityDetails: GarminNormalizedActivityDetail[];
}
