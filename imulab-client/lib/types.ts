export type Role = "admin" | "partner" | "client";

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;

  linkedPartnerId?: string;
  inviteCode?: string;
  avatarUrl?: string;
}

/** Partner account flavour, drives default data-sharing and directory labels. */
export type PartnerKind = "coach" | "gym" | "clinic";

// Public user projection is independent of the internal demo credential record.
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  linkedPartnerId?: string;
  inviteCode?: string;
  avatarUrl?: string;
  /** Set when `role === \"partner\"` (enriched in API / mock). */
  partnerKind?: PartnerKind;
}

export type ClientBiologicalSex =
  | "female"
  | "male"
  | "intersex"
  | "prefer_not_to_say";

export type ClientTrainingPhase =
  | "base_build"
  | "intensification"
  | "competition_peak"
  | "deload"
  | "off_season";

export type ClientPrimarySport =
  | "hyrox"
  | "running"
  | "cycling"
  | "triathlon"
  | "crossfit"
  | "strength_training"
  | "football"
  | "rugby"
  | "combat_sports"
  | "general_fitness"
  | "swimming"
  | "skiing"
  | "endurance";

export type ClientDietStyle =
  | "balanced"
  | "keto"
  | "low_carb"
  | "high_carb"
  | "mediterranean"
  | "plant_focused"
  | "vegetarian"
  | "vegan"
  | "pescatarian"
  | "carnivore"
  | "gluten_free"
  | "dairy_free"
  | "intermittent_fasting"
  | "other";

export type ClientWearableProvider = "garmin" | "apple_health" | "health_connect";

export type ClientWearableSetupTiming = "now" | "later";

export interface ClientWearablePreferences {
  connectWearables: boolean;
  providers: ClientWearableProvider[];
  consentToShare: boolean;
  setupTiming?: ClientWearableSetupTiming;
}

export type FemaleCyclePattern =
  | "regular"
  | "irregular"
  | "post_menopause"
  | "no_cycle"
  | "prefer_not_to_say";

export type FemaleContraceptionStatus = "none" | "hormonal" | "non_hormonal" | "unsure";

export interface ClientFemaleHealthProfile {
  cyclePattern: FemaleCyclePattern;
  averageCycleLengthDays?: number;
  currentCycleDay?: number;
  contraceptionStatus: FemaleContraceptionStatus;
  contraceptionDetail?: string;
  irregularCycleNotes?: string;
  postMenopauseNotes?: string;
  cycleSymptoms?: string[];
}

export type HealthQuestionId = "allergies" | "medicines" | "pregnancy" | "conditions";

/** Safety answers. A missing question means "not answered", which is never the same as "none". */
export interface HealthScreening {
  answers: Partial<Record<HealthQuestionId, string[]>>;
  details: Partial<Record<HealthQuestionId, string>>;
}

export interface ClientOnboardingProfile {
  clientId: string;
  createdAt: string;
  updatedAt: string;
  /** @deprecated Prefer `dateOfBirthIso`; kept for older stored profiles. */
  age?: number;
  /** ISO date `YYYY-MM-DD` (UK DOB collected as DD/MM/YYYY in UI). */
  dateOfBirthIso?: string;
  biologicalSex?: ClientBiologicalSex;
  heightCm?: number;
  weightKg?: number;
  femaleHealth?: ClientFemaleHealthProfile;
  healthScreening?: HealthScreening;
  primarySport?: ClientPrimarySport;
  trainingPhase?: ClientTrainingPhase;
  dietStyle?: ClientDietStyle;
  /** When `dietStyle === "other"`, user-entered description. */
  dietStyleOther?: string;
  trainingDaysPerWeek?: number;
  sessionMinutes?: number;
  wearablePreferences?: ClientWearablePreferences;
  goals: string[];
  /** Free text when user picks “Other” on goals or adds detail. */
  goalNotesOther?: string;
  mainIssues: string[];
  /** Free text for “What is holding you back”. */
  issuesFreeText?: string;
  notes?: string;
  completedAt?: string;
}

export type MarkerStatus = "optimal" | "borderline" | "high" | "low";

export interface Marker {
  id: string;
  /**
   * IMULAB marker identity for trends across labs and panels.
   * Lab vendor codes are never used here.
   */
  key?: string;
  name: string;
  value: number;
  unit: string;
  status: MarkerStatus;
  /** Reference range for display, e.g. "50-150 nmol/L" */
  referenceRange?: string;
  /** Optional optimal range for practitioners */
  optimalRange?: string;
  /** Original lab result text when the value is not a chartable number. */
  rawResult?: string;
  /** False when the lab returned a non-numeric / error result. */
  numeric?: boolean;
}

/** Server report state (TL-02 blood-result contract). Null when the source did not say. */
export type PanelReportState = "partial" | "final" | "corrected";

export interface Panel {
  id: string;
  clientId: string;
  name: string;
  price: number;
  date: string;
  markers: Marker[];
  reportState?: PanelReportState | null;
  /** Review is a separate state from the result; "unreviewed" until a practitioner records a review. */
  review?: { status: "unreviewed" | "reviewed" };
}

/** Panels the server will order from the laboratory (LAB-06). The catalogue's variants map to one of these. */
export type OrderablePanel = "ProEdge" | "StrongState" | "PowerForm";

/** The server's truthful order state: pending and sending are open, ordered means the laboratory accepted, failed means it rejected. */
export type LabOrderState = "pending" | "sending" | "ordered" | "failed";

export interface LabOrder {
  id: string;
  labId: string;
  externalSampleId: string;
  panelName: string;
  state: LabOrderState;
  attempts: number;
  lastAttemptAt: string | null;
  message: string;
  /** Only for a failed order: the laboratory's reason, as the server sanitised it. */
  detail: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `none` = linked for plans & affiliate; no blood markers shared until client widens consent. */
export type DataShareScopeMode = "full_panel" | "systems" | "markers" | "none";

export interface DataShareScope {
  mode: DataShareScopeMode;
  panelId?: string;
  systems?: string[];
  markerIds?: string[];
  markerNames?: string[];
}

export interface DataSharingConsent {
  id: string;
  clientId: string;
  partnerId: string;
  scope: DataShareScope;
  grantedAt: string;
  updatedAt: string;
  expiresAt?: string;
  revokedAt?: string;
}

export interface SharedPanelPayload {
  panel: Panel;
  scope: DataShareScope;
  sharedAt: string;
}

export type AuditEventType =
  | "consent_granted"
  | "consent_revoked"
  | "panel_shared"
  | "care_plan_sent"
  | "care_plan_countered"
  | "care_plan_partner_updated"
  | "onboarding_policy_accepted";

export type AuditActorRole = Role | "system";

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  createdAt: string;
  clientId: string;
  partnerId?: string;
  panelId?: string;
  carePlanId?: string;
  actorRole: AuditActorRole;
  actorId?: string;
  summary: string;
  metadata?: {
    scopeMode?: DataShareScopeMode;
    markerCount?: number;
    systemCount?: number;
  };
}

export type RecommendationTiming = "immediate" | "30d" | "60d" | "90d";
export type PurchaseMode = "one_time" | "subscription";

export interface TestRecommendation {
  id: string;
  name: string;
  reason: string;
  timing: RecommendationTiming;
  scheduledFor?: string;
  purchaseUrl?: string;
  reminderOffsetsDays?: number[];
  remindersDisabled?: boolean;
  purchasedAt?: string;
}

export interface Product {
  id: string;
  brand: string;
  name: string;
  category: "protein" | "recovery" | "micronutrient" | "performance";
  description: string;
  price: number;
  subscriptionEligible: boolean;
  imageUrl: string;
  sourceUrl: string;
  currency: "GBP" | "EUR";
  details: string[];
  badges: string[];
  livePriceSyncedAt?: string;
}

export interface StackItem {
  id: string;
  productId: string;
  quantity: number;
  frequency: string;
  reason: string;
  timing: RecommendationTiming;
}

/** Coach-authored programme copy (Markdown-friendly plain text in v1). */
export interface CoachProgrammeSection {
  title?: string;
  phaseLabel?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  bodyMarkdown: string;
}

export type ProgrammeAttachmentCategory = "nutrition" | "training" | "general";

export interface ProgrammeAttachment {
  id: string;
  label: string;
  fileName: string;
  mimeType: string;
  url: string;
  category: ProgrammeAttachmentCategory;
  createdAt: string;
}

export type CarePlanStatus =
  | "draft"
  | "sent"
  | "client_countered"
  | "partner_updated"
  | "accepted"
  | "rejected";

export interface CarePlanVersion {
  id: string;
  version: number;
  createdAt: string;
  createdByRole: "partner" | "client";
  notes?: string;
  stackItems: StackItem[];
  testRecommendations: TestRecommendation[];
  recommendationsConfirmedAt?: string;
  /** Optional training block (e.g. sessions, loads, phase notes). */
  trainingPlan?: CoachProgrammeSection;
  /** Optional nutrition / diet block. */
  nutritionPlan?: CoachProgrammeSection;
  /** PDFs or other files attached to this version (upload flow TBD). */
  programmeAttachments?: ProgrammeAttachment[];
}

export interface CarePlan {
  id: string;
  clientId: string;
  partnerId: string;
  /** Omitted for wellness-only / gym plans with no shared blood data. */
  panelId?: string;
  status: CarePlanStatus;
  createdAt: string;
  updatedAt: string;
  activeVersionId: string;
  versions: CarePlanVersion[];
}

export interface ProductOrderItem {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface ProductOrder {
  id: string;
  clientId: string;
  partnerId: string;
  carePlanId: string;
  mode: PurchaseMode;
  items: ProductOrderItem[];
  total: number;
  createdAt: string;
}

export type PartnerCommissionSource = "esn" | "blood_test" | "coach_referral_blood_test";

export type PartnerCommissionPayoutStatus = "pending" | "paid";

export interface PartnerCommissionEntry {
  id: string;
  partnerId: string;
  clientId: string;
  orderId: string;
  source: PartnerCommissionSource;
  purchaseMode?: PurchaseMode;
  grossRevenue: number;
  partnerRate: number;
  partnerCommission: number;
  platformCommission: number;
  createdAt: string;
  /** Admin payout queue, omit or `pending` until marked paid. */
  payoutStatus?: PartnerCommissionPayoutStatus;
  paidAt?: string;
  /** Blood panel that generated this line (blood_test / referral). */
  panelId?: string;
  /** Selling coach when this line is a referring-coach override on their blood-test sale. */
  sellingPartnerId?: string;
}

/** UK-first; production should tokenize / vault via PSP, mock stores plain text. */
export interface PartnerPayoutBankDetails {
  accountHolderName?: string;
  sortCode?: string;
  accountNumber?: string;
  iban?: string;
  bankName?: string;
  updatedAt?: string;
}

export type PartnerNotificationKind = "payout_paid" | "system";

export interface PartnerNotification {
  id: string;
  partnerId: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  kind: PartnerNotificationKind;
}

/** Admin console: who receives a broadcast (mock, logs + optional in-app for partners). */
export type AdminEmailAudience = "partners" | "clients" | "both";

export interface AdminEmailBroadcastLog {
  id: string;
  createdAt: string;
  audience: AdminEmailAudience;
  subject: string;
  body: string;
  recipientEmails: string[];
}

export interface PartnerCommerceSummary {
  partnerId: string;
  orders: number;
  grossRevenue: number;
  partnerCommissionTotal: number;
  platformCommissionTotal: number;
}

export type PartnerSubscriptionPlanId = "starter" | "coach_pro";

export interface PartnerSubscriptionPlan {
  id: PartnerSubscriptionPlanId;
  name: string;
  monthlyPrice: number;
  description: string;
  featureBullets: string[];
}

export type PartnerSubscriptionStatus = "active" | "inactive" | "past_due";

export interface PartnerSubscription {
  partnerId: string;
  planId: PartnerSubscriptionPlanId;
  status: PartnerSubscriptionStatus;
  startedAt: string;
  renewsAt?: string;
}

export interface CoachSocialLinks {
  instagram?: string;
  tiktok?: string;
  youtube?: string;
  website?: string;
}

export type ConsultationMode = "online" | "in_person";
export type DirectorySyncStatus = "draft" | "ready_for_next_website_build" | "published";

export interface PartnerDirectoryProfile {
  partnerId: string;
  slug: string;
  displayName: string;
  roleTitle: string;
  partnerKind?: PartnerKind;
  companyName?: string;
  headline: string;
  bio: string;
  photoUrl: string;
  city?: string;
  region?: string;
  country?: string;
  searchableLocations: string[];
  specialties: string[];
  consultationModes: ConsultationMode[];
  socialLinks: CoachSocialLinks;
  websiteUrl?: string;
  onlineCoursesUrl?: string;
  inviteCode?: string;
  appProfilePath: string;
  status: DirectorySyncStatus;
  targetSite: "next_website_build";
  payloadVersion: number;
  sourceProfileUpdatedAt: string;
  preparedAt?: string;
  lastSyncedAt?: string;
}

export interface WebsiteDirectoryExport {
  generatedAt: string;
  targetSite: "next_website_build";
  profiles: PartnerDirectoryProfile[];
}

export interface CoachProfile {
  partnerId: string;
  displayName: string;
  roleTitle: string;
  /** For monthly commission / referral bank transfers (partner-entered). */
  payoutBankDetails?: PartnerPayoutBankDetails;
  /** Partner who recruited this coach (single-level). Used for blood-test referral commission. */
  referredByPartnerId?: string;
  /** ISO timestamp, start of 1-year window for referrer % on this coach's blood test sales. */
  partnerJoinedAt?: string;
  /** Defaults to coach behaviour when omitted (legacy seeds). */
  partnerKind?: PartnerKind;
  companyName?: string;
  businessAddress?: string;
  mapSearchQuery?: string;
  onlineCoursesUrl?: string;
  discountPercent?: number;
  bio: string;
  photoUrl: string;
  specialties: string[];
  socialLinks: CoachSocialLinks;
}

export interface PartnerCapabilityFlags {
  ownSupplementSuppliers: boolean;
  sellOnlineCoachingPlans: boolean;
  customCheckoutBranding: boolean;
  advancedClientAutomation: boolean;
}

export interface PartnerCoachWorkspace {
  profile: CoachProfile;
  directoryProfile: PartnerDirectoryProfile;
  subscription: PartnerSubscription;
  plans: PartnerSubscriptionPlan[];
  capabilities: PartnerCapabilityFlags;
}

export type PartnerClientInviteStatus = "pending" | "accepted" | "cancelled";

export interface PartnerClientInvite {
  id: string;
  partnerId: string;
  clientFirstName: string;
  clientLastName: string;
  clientEmail: string;
  clientGoal?: string;
  consentToEmailMarketing: boolean;
  gdprConsentConfirmedAt: string;
  inviteCode: string;
  appDownloadUrl: string;
  qrCodeUrl: string;
  status: PartnerClientInviteStatus;
  createdAt: string;
  acceptedAt?: string;
}

export type WearableProvider =
  | "apple_health"
  | "health_connect"
  | "garmin"
  | "oura";

export type WearableProviderConnectionMode =
  | "native_permissions"
  | "oauth_cloud"
  | "sdk_partner";

export type WearableProviderAvailabilityStatus =
  | "live"
  | "partner_pending"
  | "planned";

export type WearableProviderFeatureState = "enabled" | "pilot" | "hidden";

export type WearableNotificationMode = "native" | "oauth_callback" | "ping" | "push";

export interface WearableProviderCapabilities {
  readDailyHealth?: boolean;
  readActivities?: boolean;
  readActivityFiles?: boolean;
  pushWorkouts?: boolean;
  pushCourses?: boolean;
  readWomensHealth?: boolean;
}

export interface WearablePolicyLink {
  label: string;
  href: string;
  kind: "internal" | "external";
}

export interface WearableProviderDefinition {
  provider: WearableProvider;
  label: string;
  description: string;
  connectionMode: WearableProviderConnectionMode;
  availabilityStatus: WearableProviderAvailabilityStatus;
  featureState?: WearableProviderFeatureState;
  supportedPlatforms: Array<"ios" | "android" | "backend">;
  requiresPartnerApproval?: boolean;
  cloudProgram?: "garmin_connect" | "oura_cloud";
  capabilities?: WearableProviderCapabilities;
  policyLinks?: WearablePolicyLink[];
  attributionText?: string;
}

export type WearableConnectionStatus = "connected" | "disconnected";

export interface WearableConnection {
  id: string;
  clientId: string;
  provider: WearableProvider;
  status: WearableConnectionStatus;
  connectionMode: WearableProviderConnectionMode;
  externalUserId?: string;
  connectedAt?: string;
  lastSyncedAt?: string;
}

export interface WearableMetricDay {
  id: string;
  clientId: string;
  provider: WearableProvider;
  date: string;
  sleepHours?: number;
  steps?: number;
  workoutMinutes?: number;
  restingHr?: number;
  hrv?: number;
  oxygenSaturation?: number;
}

export interface WearableClientInsight {
  clientId: string;
  provider: WearableProvider;
  providerDefinition?: WearableProviderDefinition;
  connection: WearableConnection | null;
  metrics: WearableMetricDay[];
}

export interface WearableProviderFlag {
  provider: WearableProvider;
  state: WearableProviderFeatureState;
  visibleToRoles: Role[];
  testerAllowlistUserIds?: string[];
  rolloutNote?: string;
}

export interface WearableCloudConnectionSession {
  provider: WearableProvider;
  redirectUri: string;
  state: string;
  expiresAt: string;
  scopes: string[];
  requestedApis?: string[];
  authorizationUrl?: string;
}

export interface WearableCloudConnectionCallbackInput {
  state: string;
  code?: string;
  error?: string;
  errorDescription?: string;
}

export type WearableCloudConnectionResultStatus =
  | "connected"
  | "pending_partner_review"
  | "requires_backend";

export interface WearableCloudConnectionResult {
  provider: WearableProvider;
  status: WearableCloudConnectionResultStatus;
  message: string;
  insight?: WearableClientInsight;
}

export type WearableSyncState = "idle" | "queued" | "syncing" | "healthy" | "degraded" | "error";

export interface WearableSyncStatus {
  clientId: string;
  provider: WearableProvider;
  state: WearableSyncState;
  notificationMode: WearableNotificationMode;
  lastEventAt?: string;
  lastSuccessAt?: string;
  lastErrorAt?: string;
  lastErrorMessage?: string;
}

export interface WearableAdminClientSnapshot {
  clientId: string;
  clientName: string;
  provider: WearableProvider;
  providerDefinition?: WearableProviderDefinition;
  status: WearableConnectionStatus;
  linkedPartnerName?: string;
  connectedAt?: string;
  lastSyncedAt?: string;
  avgSleepHours7d?: number;
  avgRestingHr7d?: number;
  avgHrv7d?: number;
  avgSteps7d?: number;
  totalWorkoutMinutes7d?: number;
  latestOxygenSaturation?: number;
}
