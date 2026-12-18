import type {
  AdminEmailAudience,
  AdminEmailBroadcastLog,
  AuditEvent,
  CarePlan,
  CoachProfile,
  CoachProgrammeSection,
  DataShareScope,
  DataSharingConsent,
  Panel,
  PartnerDirectoryProfile,
  PartnerClientInvite,
  PartnerCoachWorkspace,
  PartnerCommerceSummary,
  PartnerCommissionEntry,
  PartnerNotification,
  PartnerPayoutBankDetails,
  PartnerSubscription,
  PartnerSubscriptionPlanId,
  Product,
  ProductOrder,
  ProgrammeAttachment,
  PurchaseMode,
  Role,
  SessionUser,
  StackItem,
  TestRecommendation,
  SharedPanelPayload,
  WearableAdminClientSnapshot,
  WearableCloudConnectionCallbackInput,
  WearableCloudConnectionResult,
  WearableCloudConnectionSession,
  WearableClientInsight,
  WearableProvider,
  WearableProviderDefinition,
  WearableProviderFlag,
  WearableSyncStatus,
  WebsiteDirectoryExport,
} from "../lib/types";

export interface PartnerMetrics {
  clientCount: number;
  totalPanels: number;
  totalRevenue: number;
  commissionEarned: number;
}

/** Admin console: all commission lines with resolved names. */
export type AdminCommissionLedgerRow = PartnerCommissionEntry & {
  partnerName: string;
  clientName: string;
};

export type PartnerPayoutBankDetailsUpdateInput = Partial<
  Pick<
    PartnerPayoutBankDetails,
    "accountHolderName" | "sortCode" | "accountNumber" | "iban" | "bankName"
  >
>;

export interface AdminEmailBroadcastInput {
  audience: AdminEmailAudience;
  subject: string;
  body: string;
}

export interface AdminEmailBroadcastResult {
  logId: string;
  recipientCount: number;
}

export interface AuthSession {
  token: string;
  user: SessionUser;
}

export interface CarePlanUpdateInput {
  stackItems?: StackItem[];
  testRecommendations?: TestRecommendation[];
  notes?: string;
  recommendationsConfirmedAt?: string | null;
  /** `null` clears the section; omit to leave previous version unchanged. */
  nutritionPlan?: CoachProgrammeSection | null;
  trainingPlan?: CoachProgrammeSection | null;
  programmeAttachments?: ProgrammeAttachment[] | null;
}

export interface ClientCarePlanResponse {
  action: "accept" | "counter" | "reject";
  notes?: string;
  stackItems?: StackItem[];
  testRecommendations?: TestRecommendation[];
}

export interface PurchaseCarePlanResult {
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  orderTotal: number;
  commissionGenerated: number;
  /**
   * When present, open in an in-app browser so the client completes payment on Shopify / web store.
   * Real backend should return a cart or checkout URL; mock returns a demo handoff URL.
   */
  checkoutUrl?: string;
  /** Server-side order id after purchase (for support / receipts). */
  orderId?: string;
}

export interface PartnerClientInviteCreateInput {
  clientFirstName: string;
  clientLastName: string;
  clientEmail: string;
  clientGoal?: string;
  consentToEmailMarketing: boolean;
}

export interface UpsertDataSharingConsentInput {
  clientId: string;
  partnerId: string;
  scope: DataShareScope;
  expiresAt?: string;
}

export interface AuditQuery {
  panelId?: string;
  carePlanId?: string;
}

export type PartnerCoachProfileUpdateInput = Partial<
  Pick<
    CoachProfile,
    | "displayName"
    | "roleTitle"
    | "companyName"
    | "businessAddress"
    | "mapSearchQuery"
    | "onlineCoursesUrl"
    | "discountPercent"
    | "bio"
    | "photoUrl"
    | "socialLinks"
    | "partnerKind"
  >
>;

export interface BackendContract {
  authenticate(email: string, password: string): Promise<AuthSession | null>;
  getUserByEmail(email: string): Promise<SessionUser | null>;
  getPanelsByClientId(clientId: string): Promise<Panel[]>;
  getPanelById(id: string): Promise<Panel | null>;
  getPanelForClientById(panelId: string, clientId: string): Promise<Panel | null>;
  getPanelForPartnerById(panelId: string, partnerId: string): Promise<Panel | null>;
  getPanelsForPartnerClient(partnerId: string, clientId: string): Promise<Panel[]>;
  getPanels(clientId?: string): Promise<Panel[]>;
  getUsersByRole(role: Role): Promise<SessionUser[]>;
  updateUserProfilePhoto(
    userId: string,
    avatarUrl: string | null
  ): Promise<SessionUser | null>;
  linkClientToPartnerByIds(clientId: string, partnerId: string): Promise<void>;
  linkClientToPartner(
    clientEmailOrId: string,
    partnerIdOrInviteCode: string
  ): Promise<boolean>;
  assignClientToPartner(clientId: string, partnerId: string): Promise<void>;
  getClientsByPartnerId(partnerId: string): Promise<SessionUser[]>;
  getPartnerClientInvites(partnerId: string): Promise<PartnerClientInvite[]>;
  createPartnerClientInvite(
    partnerId: string,
    input: PartnerClientInviteCreateInput
  ): Promise<PartnerClientInvite>;
  getPartnerMetrics(partnerId: string): Promise<PartnerMetrics>;
  createPanelForClient(clientId: string, panelName?: string): Promise<Panel>;
  getProductsCatalog(): Promise<Product[]>;
  getCarePlansForClient(clientId: string): Promise<CarePlan[]>;
  getCarePlansForPartnerClient(partnerId: string, clientId: string): Promise<CarePlan[]>;
  createAutoCarePlanDraft(
    partnerId: string,
    clientId: string,
    panelId?: string
  ): Promise<CarePlan>;
  rebuildCarePlanDraftWithAi(
    carePlanId: string,
    partnerId: string,
    goalFocus?: string
  ): Promise<CarePlan>;
  updatePartnerCarePlanDraft(
    carePlanId: string,
    partnerId: string,
    updates: CarePlanUpdateInput
  ): Promise<CarePlan>;
  sendCarePlanToClient(carePlanId: string, partnerId: string): Promise<CarePlan>;
  respondToCarePlan(
    carePlanId: string,
    clientId: string,
    response: ClientCarePlanResponse
  ): Promise<CarePlan>;
  purchaseCarePlanProducts(
    carePlanId: string,
    clientId: string,
    mode: PurchaseMode
  ): Promise<PurchaseCarePlanResult>;
  getProductOrdersForClient(clientId: string): Promise<ProductOrder[]>;
  /** Partner view: orders for a client they serve (validated server-side). */
  getProductOrdersForPartnerClient(partnerId: string, clientId: string): Promise<ProductOrder[]>;
  getPartnerCommissionSummary(partnerId: string): Promise<PartnerCommerceSummary>;
  getPartnerCommissionLedger(partnerId: string): Promise<PartnerCommissionEntry[]>;
  /** Admin: full commission ledger across partners (search / mark paid). */
  getAdminCommissionLedger(): Promise<AdminCommissionLedgerRow[]>;
  /** Admin: mark lines paid and enqueue partner notifications (mock: in-app only). */
  markCommissionsPaid(commissionIds: string[]): Promise<number>;
  getPartnerCoachWorkspace(partnerId: string): Promise<PartnerCoachWorkspace | null>;
  updatePartnerPayoutBankDetails(
    partnerId: string,
    updates: PartnerPayoutBankDetailsUpdateInput
  ): Promise<CoachProfile>;
  getPartnerNotifications(partnerId: string): Promise<PartnerNotification[]>;
  markPartnerNotificationsRead(partnerId: string, notificationIds: string[]): Promise<void>;
  /** Admin: queue mock broadcast (log + in-app copy for partners). Production → ESP/webhook. */
  sendAdminEmailBroadcast(input: AdminEmailBroadcastInput): Promise<AdminEmailBroadcastResult>;
  getAdminEmailBroadcasts(): Promise<AdminEmailBroadcastLog[]>;
  updatePartnerCoachProfile(
    partnerId: string,
    updates: PartnerCoachProfileUpdateInput
  ): Promise<CoachProfile>;
  getPartnerDirectoryProfile(partnerId: string): Promise<PartnerDirectoryProfile | null>;
  preparePartnerDirectoryProfile(partnerId: string): Promise<PartnerDirectoryProfile>;
  getWebsiteDirectoryExport(): Promise<WebsiteDirectoryExport>;
  updatePartnerSubscriptionPlan(
    partnerId: string,
    planId: PartnerSubscriptionPlanId
  ): Promise<PartnerSubscription>;
  getDataSharingConsent(
    clientId: string,
    partnerId: string
  ): Promise<DataSharingConsent | null>;
  upsertDataSharingConsent(
    input: UpsertDataSharingConsentInput
  ): Promise<DataSharingConsent>;
  revokeDataSharingConsent(
    clientId: string,
    partnerId: string,
    actorId?: string
  ): Promise<DataSharingConsent | null>;
  sharePanelWithPartner(
    panelId: string,
    clientId: string,
    scope: DataShareScope
  ): Promise<SharedPanelPayload>;
  getAuditEventsForClient(clientId: string, query?: AuditQuery): Promise<AuditEvent[]>;
  getAuditEventsForPartnerClient(
    partnerId: string,
    clientId: string,
    query?: AuditQuery
  ): Promise<AuditEvent[]>;
  /** Records privacy/terms acceptance during client onboarding (timestamp = audit `createdAt`). */
  logOnboardingPolicyAcceptance(clientId: string): Promise<void>;
  getWearableProviders(): Promise<WearableProviderDefinition[]>;
  getWearableProviderFlags(): Promise<WearableProviderFlag[]>;
  getWearableInsightForClient(clientId: string): Promise<WearableClientInsight>;
  connectWearableProviderForClient(
    clientId: string,
    provider: WearableProvider,
    externalUserId?: string
  ): Promise<WearableClientInsight>;
  disconnectWearableProviderForClient(
    clientId: string,
    provider: WearableProvider
  ): Promise<WearableClientInsight>;
  beginWearableCloudConnection(
    clientId: string,
    provider: WearableProvider,
    redirectUri: string
  ): Promise<WearableCloudConnectionSession>;
  completeWearableCloudConnection(
    clientId: string,
    provider: WearableProvider,
    input: WearableCloudConnectionCallbackInput
  ): Promise<WearableCloudConnectionResult>;
  getWearableSyncStatusesForClient(clientId: string): Promise<WearableSyncStatus[]>;
  getWearableAdminSnapshots(): Promise<WearableAdminClientSnapshot[]>;
  getClientAiSummary(
    clientId: string,
    payload: { period?: string; metrics?: unknown }
  ): Promise<{ summary: string }>;
  getClientAiRecommendations(
    clientId: string,
    payload: { period?: string; metrics?: unknown }
  ): Promise<{ recommendations: string }>;
  getClientAiQaAnswer(
    clientId: string,
    payload: { metrics?: unknown; question: string }
  ): Promise<{ answer: string }>;
}
