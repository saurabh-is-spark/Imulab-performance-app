import type {
  AuditEvent,
  CarePlan,
  CoachProfile,
  DataShareScope,
  DataSharingConsent,
  Panel,
  PartnerDirectoryProfile,
  PartnerClientInvite,
  PartnerCoachWorkspace,
  PartnerCommerceSummary,
  PartnerCommissionEntry,
  PartnerNotification,
  PartnerSubscription,
  PartnerSubscriptionPlanId,
  Product,
  ProductOrder,
  PurchaseMode,
  SharedPanelPayload,
  SessionUser,
  Role,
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
import { authenticateWithDevFallback, backend } from "./backend";
import { serverOrdersApi, serverResultsApi } from "./serverSession";
import { orderablePanelFor } from "./ordersApi";
import { newIdempotencyKey } from "./serverProfile";
import type { LabOrder } from "../lib/types";
import { rejectGarmin } from "./providers/garminHold";
import type {
  AdminCommissionLedgerRow,
  AdminEmailBroadcastInput,
  AdminEmailBroadcastResult,
  AuthSession,
  AuditQuery,
  CarePlanUpdateInput,
  ClientCarePlanResponse,
  PartnerCoachProfileUpdateInput,
  PartnerClientInviteCreateInput,
  PartnerMetrics,
  PartnerPayoutBankDetailsUpdateInput,
  PurchaseCarePlanResult,
  UpsertDataSharingConsentInput,
} from "./contracts";
import type { AdminEmailBroadcastLog } from "../lib/types";

// ======================
// AUTH
// ======================

export async function authenticateUser(
  email: string,
  password: string
): Promise<AuthSession | null> {
  return authenticateWithDevFallback(email, password);
}

export async function getUserByEmail(email: string): Promise<SessionUser | null> {
  return backend.getUserByEmail(email);
}

// ======================
// PANELS
// ======================

// In server mode an athlete's own panels come from the reviewed authenticated routes; the legacy backend
// routes for panels are classified unavailable there, so they are never tried.
export async function getPanelsByClientId(clientId: string): Promise<Panel[]> {
  if (serverResultsApi) return serverResultsApi.list(clientId);
  return backend.getPanelsByClientId(clientId);
}

export async function getPanelById(id: string): Promise<Panel | null> {
  return backend.getPanelById(id);
}

export async function getPanelForClientById(
  panelId: string,
  clientId: string
): Promise<Panel | null> {
  if (serverResultsApi) return serverResultsApi.read(clientId, panelId);
  return backend.getPanelForClientById(panelId, clientId);
}

export async function getPanelForPartnerById(
  panelId: string,
  partnerId: string
): Promise<Panel | null> {
  return backend.getPanelForPartnerById(panelId, partnerId);
}

export async function getPanelsForPartnerClient(
  partnerId: string,
  clientId: string
): Promise<Panel[]> {
  return backend.getPanelsForPartnerClient(partnerId, clientId);
}

export async function getPanels(clientId?: string): Promise<Panel[]> {
  return backend.getPanels(clientId);
}

// ======================
// USERS / ROLES
// ======================

export async function getUsersByRole(role: Role): Promise<SessionUser[]> {
  return backend.getUsersByRole(role);
}

export async function updateUserProfilePhoto(
  userId: string,
  avatarUrl: string | null
): Promise<SessionUser | null> {
  return backend.updateUserProfilePhoto(userId, avatarUrl);
}

export async function linkClientToPartnerByIds(
  clientId: string,
  partnerId: string
): Promise<void> {
  return backend.linkClientToPartnerByIds(clientId, partnerId);
}

export async function linkClientToPartner(
  clientEmailOrId: string,
  partnerIdOrInviteCode: string
): Promise<boolean> {
  return backend.linkClientToPartner(clientEmailOrId, partnerIdOrInviteCode);
}

export async function assignClientToPartner(
  clientId: string,
  partnerId: string
): Promise<void> {
  return backend.assignClientToPartner(clientId, partnerId);
}

export async function getClientsByPartnerId(
  partnerId: string
): Promise<SessionUser[]> {
  return backend.getClientsByPartnerId(partnerId);
}

export async function getPartnerClientInvites(
  partnerId: string
): Promise<PartnerClientInvite[]> {
  return backend.getPartnerClientInvites(partnerId);
}

export async function createPartnerClientInvite(
  partnerId: string,
  input: PartnerClientInviteCreateInput
): Promise<PartnerClientInvite> {
  return backend.createPartnerClientInvite(partnerId, input);
}

export const getPartnerClients = getClientsByPartnerId;
export const getClientPanels = getPanelsByClientId;

export async function getPartnerMetrics(
  partnerId: string
): Promise<PartnerMetrics> {
  return backend.getPartnerMetrics(partnerId);
}

// ======================
// PANEL CREATION
// ======================

export async function createPanelForClient(
  clientId: string,
  panelName?: string
): Promise<Panel> {
  return backend.createPanelForClient(clientId, panelName);
}

/**
 * Places a laboratory order. In server mode this is the truthful LAB-06 route: the answer is the order's
 * real state (ordered, pending or failed), never a panel. Outside server mode the legacy backend mints
 * its prototype panel and null is returned, so callers can tell the two apart. A catalogue name that is
 * not an orderable family is refused before anything is sent.
 */
export async function placeLabOrder(clientId: string, catalogueName?: string): Promise<LabOrder | null> {
  if (!serverOrdersApi) {
    await backend.createPanelForClient(clientId, catalogueName);
    return null;
  }
  const panel = orderablePanelFor(catalogueName);
  if (!panel) throw new Error("This test cannot be ordered from the laboratory yet.");
  return serverOrdersApi.place(clientId, panel, newIdempotencyKey());
}

export async function getLabOrdersForClient(clientId: string): Promise<LabOrder[]> {
  if (!serverOrdersApi) return [];
  return serverOrdersApi.list(clientId);
}

// ======================
// CARE PLANS / PRODUCTS
// ======================

export async function getProductsCatalog(): Promise<Product[]> {
  return backend.getProductsCatalog();
}

export async function getCarePlansForClient(clientId: string): Promise<CarePlan[]> {
  return backend.getCarePlansForClient(clientId);
}

export async function getCarePlansForPartnerClient(
  partnerId: string,
  clientId: string
): Promise<CarePlan[]> {
  return backend.getCarePlansForPartnerClient(partnerId, clientId);
}

export async function createAutoCarePlanDraft(
  partnerId: string,
  clientId: string,
  panelId?: string
): Promise<CarePlan> {
  return backend.createAutoCarePlanDraft(partnerId, clientId, panelId);
}

export async function rebuildCarePlanDraftWithAi(
  carePlanId: string,
  partnerId: string,
  goalFocus?: string
): Promise<CarePlan> {
  return backend.rebuildCarePlanDraftWithAi(carePlanId, partnerId, goalFocus);
}

export async function updatePartnerCarePlanDraft(
  carePlanId: string,
  partnerId: string,
  updates: CarePlanUpdateInput
): Promise<CarePlan> {
  return backend.updatePartnerCarePlanDraft(carePlanId, partnerId, updates);
}

export async function sendCarePlanToClient(
  carePlanId: string,
  partnerId: string
): Promise<CarePlan> {
  return backend.sendCarePlanToClient(carePlanId, partnerId);
}

export async function respondToCarePlan(
  carePlanId: string,
  clientId: string,
  response: ClientCarePlanResponse
): Promise<CarePlan> {
  return backend.respondToCarePlan(carePlanId, clientId, response);
}

export async function purchaseCarePlanProducts(
  carePlanId: string,
  clientId: string,
  mode: PurchaseMode
): Promise<PurchaseCarePlanResult> {
  return backend.purchaseCarePlanProducts(carePlanId, clientId, mode);
}

export async function getProductOrdersForClient(clientId: string): Promise<ProductOrder[]> {
  return backend.getProductOrdersForClient(clientId);
}

export async function getProductOrdersForPartnerClient(
  partnerId: string,
  clientId: string
): Promise<ProductOrder[]> {
  return backend.getProductOrdersForPartnerClient(partnerId, clientId);
}

export async function getPartnerCommissionSummary(
  partnerId: string
): Promise<PartnerCommerceSummary> {
  return backend.getPartnerCommissionSummary(partnerId);
}

export async function getPartnerCommissionLedger(
  partnerId: string
): Promise<PartnerCommissionEntry[]> {
  return backend.getPartnerCommissionLedger(partnerId);
}

export async function getAdminCommissionLedger(): Promise<AdminCommissionLedgerRow[]> {
  return backend.getAdminCommissionLedger();
}

export async function markCommissionsPaid(commissionIds: string[]): Promise<number> {
  return backend.markCommissionsPaid(commissionIds);
}

export async function updatePartnerPayoutBankDetails(
  partnerId: string,
  updates: PartnerPayoutBankDetailsUpdateInput
): Promise<CoachProfile> {
  return backend.updatePartnerPayoutBankDetails(partnerId, updates);
}

export async function getPartnerNotifications(partnerId: string): Promise<PartnerNotification[]> {
  return backend.getPartnerNotifications(partnerId);
}

export async function markPartnerNotificationsRead(
  partnerId: string,
  notificationIds: string[]
): Promise<void> {
  return backend.markPartnerNotificationsRead(partnerId, notificationIds);
}

export async function sendAdminEmailBroadcast(
  input: AdminEmailBroadcastInput
): Promise<AdminEmailBroadcastResult> {
  return backend.sendAdminEmailBroadcast(input);
}

export async function getAdminEmailBroadcasts(): Promise<AdminEmailBroadcastLog[]> {
  return backend.getAdminEmailBroadcasts();
}

export async function getPartnerCoachWorkspace(
  partnerId: string
): Promise<PartnerCoachWorkspace | null> {
  return backend.getPartnerCoachWorkspace(partnerId);
}

export async function updatePartnerCoachProfile(
  partnerId: string,
  updates: PartnerCoachProfileUpdateInput
): Promise<CoachProfile> {
  return backend.updatePartnerCoachProfile(partnerId, updates);
}

export async function getPartnerDirectoryProfile(
  partnerId: string
): Promise<PartnerDirectoryProfile | null> {
  return backend.getPartnerDirectoryProfile(partnerId);
}

export async function preparePartnerDirectoryProfile(
  partnerId: string
): Promise<PartnerDirectoryProfile> {
  return backend.preparePartnerDirectoryProfile(partnerId);
}

export async function getWebsiteDirectoryExport(): Promise<WebsiteDirectoryExport> {
  return backend.getWebsiteDirectoryExport();
}

export async function updatePartnerSubscriptionPlan(
  partnerId: string,
  planId: PartnerSubscriptionPlanId
): Promise<PartnerSubscription> {
  return backend.updatePartnerSubscriptionPlan(partnerId, planId);
}

// ======================
// CONSENT / AUDIT / SHARING
// ======================

export async function getDataSharingConsent(
  clientId: string,
  partnerId: string
): Promise<DataSharingConsent | null> {
  return backend.getDataSharingConsent(clientId, partnerId);
}

export async function upsertDataSharingConsent(
  input: UpsertDataSharingConsentInput
): Promise<DataSharingConsent> {
  return backend.upsertDataSharingConsent(input);
}

export async function revokeDataSharingConsent(
  clientId: string,
  partnerId: string,
  actorId?: string
): Promise<DataSharingConsent | null> {
  return backend.revokeDataSharingConsent(clientId, partnerId, actorId);
}

export async function sharePanelWithPartner(
  panelId: string,
  clientId: string,
  scope: DataShareScope
): Promise<SharedPanelPayload> {
  return backend.sharePanelWithPartner(panelId, clientId, scope);
}

export async function getAuditEventsForClient(
  clientId: string,
  query?: AuditQuery
): Promise<AuditEvent[]> {
  return backend.getAuditEventsForClient(clientId, query);
}

export async function getAuditEventsForPartnerClient(
  partnerId: string,
  clientId: string,
  query?: AuditQuery
): Promise<AuditEvent[]> {
  return backend.getAuditEventsForPartnerClient(partnerId, clientId, query);
}

export async function logOnboardingPolicyAcceptance(clientId: string): Promise<void> {
  return backend.logOnboardingPolicyAcceptance(clientId);
}

export async function getWearableInsightForClient(
  clientId: string
): Promise<WearableClientInsight> {
  return backend.getWearableInsightForClient(clientId);
}

export async function getWearableProviders(): Promise<WearableProviderDefinition[]> {
  return backend.getWearableProviders();
}

export async function getWearableProviderFlags(): Promise<WearableProviderFlag[]> {
  return backend.getWearableProviderFlags();
}

export async function connectWearableProviderForClient(
  clientId: string,
  provider: WearableProvider,
  externalUserId?: string
): Promise<WearableClientInsight> {
  return backend.connectWearableProviderForClient(clientId, provider, externalUserId);
}

export async function disconnectWearableProviderForClient(
  clientId: string,
  provider: WearableProvider
): Promise<WearableClientInsight> {
  return backend.disconnectWearableProviderForClient(clientId, provider);
}

export async function beginWearableCloudConnection(
  clientId: string,
  provider: WearableProvider,
  redirectUri: string
): Promise<WearableCloudConnectionSession> {
  return backend.beginWearableCloudConnection(clientId, provider, redirectUri);
}

export async function completeWearableCloudConnection(
  clientId: string,
  provider: WearableProvider,
  input: WearableCloudConnectionCallbackInput
): Promise<WearableCloudConnectionResult> {
  return backend.completeWearableCloudConnection(clientId, provider, input);
}

export async function getWearableSyncStatusesForClient(
  clientId: string
): Promise<WearableSyncStatus[]> {
  return backend.getWearableSyncStatusesForClient(clientId);
}

export interface GarminCycleSummary {
  cycleLengthDays?: number;
  currentCycleDay?: number;
  lastPeriodStartDate?: string;
  updatedAt?: string;
  rawEventCount?: number;
  source?: string;
}

export interface GarminCycleSummaryResponse {
  clientId: string;
  provider: "garmin";
  connected: boolean;
  activeApis: string[];
  cycleSummary: GarminCycleSummary | null;
}

function resolveGarminBaseUrl(): string {
  return (
    process.env.EXPO_PUBLIC_GARMIN_API_BASE_URL ??
    process.env.EXPO_PUBLIC_API_BASE_URL ??
    ""
  )
    .trim()
    .replace(/\/+$/, "");
}

export async function getGarminCycleSummaryForClient(
  clientId: string
): Promise<GarminCycleSummaryResponse | null> {
  rejectGarmin("garmin");
  const baseUrl = resolveGarminBaseUrl();
  if (!baseUrl) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(
      `${baseUrl}/clients/${encodeURIComponent(clientId)}/wearables/garmin/cycle`,
      {
        method: "GET",
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (!response.ok) return null;

    const payload = (await response.json()) as Partial<GarminCycleSummaryResponse>;
    if (!payload || typeof payload !== "object") return null;

    return {
      clientId: payload.clientId ?? clientId,
      provider: "garmin",
      connected: Boolean(payload.connected),
      activeApis: Array.isArray(payload.activeApis)
        ? payload.activeApis.filter((entry): entry is string => typeof entry === "string")
        : [],
      cycleSummary:
        payload.cycleSummary && typeof payload.cycleSummary === "object"
          ? {
              cycleLengthDays:
                typeof payload.cycleSummary.cycleLengthDays === "number"
                  ? payload.cycleSummary.cycleLengthDays
                  : undefined,
              currentCycleDay:
                typeof payload.cycleSummary.currentCycleDay === "number"
                  ? payload.cycleSummary.currentCycleDay
                  : undefined,
              lastPeriodStartDate:
                typeof payload.cycleSummary.lastPeriodStartDate === "string"
                  ? payload.cycleSummary.lastPeriodStartDate
                  : undefined,
              updatedAt:
                typeof payload.cycleSummary.updatedAt === "string"
                  ? payload.cycleSummary.updatedAt
                  : undefined,
              rawEventCount:
                typeof payload.cycleSummary.rawEventCount === "number"
                  ? payload.cycleSummary.rawEventCount
                  : undefined,
              source:
                typeof payload.cycleSummary.source === "string"
                  ? payload.cycleSummary.source
                  : undefined,
            }
          : null,
    };
  } catch {
    return null;
  }
}

export async function getGarminBackendHealth(): Promise<{
  ok: boolean;
  service?: string;
  error?: string;
}> {
  const baseUrl = resolveGarminBaseUrl();

  if (!baseUrl) {
    return { ok: false, error: "EXPO_PUBLIC_GARMIN_API_BASE_URL is not set." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const timeoutMessage = "Health check timed out. Confirm backend is running.";
  try {
    const response = await fetch(
      `${baseUrl}/health`,
      {
        method: "GET",
        signal: controller.signal,
      }
    );
    if (!response.ok) {
      return { ok: false, error: `HTTP ${response.status}` };
    }

    const data = (await response.json()) as { ok?: unknown; service?: unknown } | null;
    if (controller.signal.aborted) {
      return { ok: false, error: timeoutMessage };
    }
    if (data?.ok !== true || data.service !== "imulab-backend") {
      return { ok: false, error: "Backend health could not be verified." };
    }
    return { ok: true, service: "imulab-backend" };
  } catch {
    return {
      ok: false,
      error: controller.signal.aborted ? timeoutMessage : "Backend health check is unavailable.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function getWearableAdminSnapshots(): Promise<WearableAdminClientSnapshot[]> {
  return backend.getWearableAdminSnapshots();
}

// ======================
// AI / HEALTH SCORE
// ======================

export function computeHealthScore(markers: Panel["markers"]): number {
  const scored = markers.filter((marker) => marker.numeric !== false);
  if (!scored.length) return 0;
  const weights = { optimal: 1, borderline: 0.6, high: 0.3, low: 0.3 };
  const sum = scored.reduce((acc, m) => acc + (weights[m.status] ?? 0.5), 0);
  return Math.round((sum / scored.length) * 100);
}

export function getAIInterpretation(panel: Panel): string {
  const score = computeHealthScore(panel.markers);
  const low = panel.markers.filter((m) => m.status === "low");
  const high = panel.markers.filter((m) => m.status === "high");
  const borderline = panel.markers.filter((m) => m.status === "borderline");

  const parts: string[] = [];
  if (score >= 85) parts.push("Overall results look strong.");
  else if (score >= 60) {
    parts.push(
      "Some markers may need attention. Consider discussing with your practitioner."
    );
  } else {
    parts.push("Several markers warrant follow-up. We recommend a consultation.");
  }

  if (low.length) {
    parts.push(
      `Low: ${low.map((m) => m.name).join(", ")}, may indicate deficiency or need for support.`
    );
  }
  if (high.length) {
    parts.push(
      `Elevated: ${high.map((m) => m.name).join(", ")}, review with your care team.`
    );
  }
  if (borderline.length) {
    parts.push(
      `Borderline: ${borderline.map((m) => m.name).join(", ")}, monitor and consider retesting in 3-6 months.`
    );
  }

  return parts.join(" ");
}

export async function getClientAiSummary(
  clientId: string,
  payload: { period?: string; metrics?: unknown }
): Promise<{ summary: string }> {
  return backend.getClientAiSummary(clientId, payload);
}

export async function getClientAiRecommendations(
  clientId: string,
  payload: { period?: string; metrics?: unknown }
): Promise<{ recommendations: string }> {
  return backend.getClientAiRecommendations(clientId, payload);
}

export async function getClientAiQaAnswer(
  clientId: string,
  payload: { metrics?: unknown; question: string }
): Promise<{ answer: string }> {
  return backend.getClientAiQaAnswer(clientId, payload);
}

export type {
  AuthSession,
  AuditQuery,
  CarePlanUpdateInput,
  ClientCarePlanResponse,
  PartnerCoachProfileUpdateInput,
  PartnerMetrics,
  UpsertDataSharingConsentInput,
} from "./contracts";
