import type {
  AdminEmailBroadcastLog,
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
} from "../../lib/types";
import type {
  AdminCommissionLedgerRow,
  AdminEmailBroadcastInput,
  AdminEmailBroadcastResult,
  AuthSession,
  AuditQuery,
  BackendContract,
  CarePlanUpdateInput,
  ClientCarePlanResponse,
  PartnerClientInviteCreateInput,
  PartnerCoachProfileUpdateInput,
  PartnerMetrics,
  PartnerPayoutBankDetailsUpdateInput,
  PurchaseCarePlanResult,
  UpsertDataSharingConsentInput,
} from "../contracts";
import { fetchWithTimeout } from "../../lib/apiBaseUrl";
import { endsSessionOn401, getSessionEpoch, getSessionToken, notifyUnauthorized } from "../sessionToken";
import { enforceWearableDefinition, enforceWearableFlag, enforceWearableInsight, enforceWearableSync, rejectGarmin } from "./garminHold";

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

type SessionUserHttp = Omit<SessionUser, "avatarUrl"> & { avatarUrl?: string | null };

// Preserve the existing UI shape while projecting only public user fields.
function toSessionUser(user: SessionUserHttp): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    linkedPartnerId: user.linkedPartnerId,
    inviteCode: user.inviteCode,
    avatarUrl: user.avatarUrl ?? undefined,
    partnerKind: user.partnerKind,
  };
}

type WearableCloudConnectionSessionHttp = Omit<
  WearableCloudConnectionSession,
  "scopes"
> & {
  scopes?: string[];
  requestedApis?: string[];
};

function buildUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

async function fetchResponse(
  baseUrl: string,
  path: string,
  options?: RequestOptions
): Promise<Response> {
  // CORE-07: protected calls carry the current session credential when one exists.
  const token = getSessionToken();
  const epoch = getSessionEpoch();
  try {
    const response = await fetchWithTimeout(buildUrl(baseUrl, path), {
      method: options?.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options?.body ? JSON.stringify(options.body) : undefined,
    });
    // Only a rejected credential ends the session; a wrong sign-in password sends none.
    // Only if the session that sent the request is still current: a late 401 must not sign out the next account.
    if (endsSessionOn401(Boolean(token), response.status, epoch)) void notifyUnauthorized();
    return response;
  } catch {
    // Transport exceptions may include URLs, credentials or response fragments.
    throw new Error("The service is unavailable.");
  }
}

function checkResponse(response: Response): void {
  if (!response.ok) {
    // Never read an error body or reflect server messages/details into UI/logs.
    throw new Error(`Request failed (HTTP ${response.status}).`);
  }
}

async function readResponse<T>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new Error("The service returned an invalid response.");
  }
}

async function requestAllowMissing<T>(
  baseUrl: string,
  path: string,
  options?: RequestOptions
): Promise<T | null> {
  const response = await fetchResponse(baseUrl, path, options);
  if (response.status === 404) return null;
  checkResponse(response);
  if (response.status === 204) return null;
  return readResponse<T>(response);
}

async function request<T>(
  baseUrl: string,
  path: string,
  options?: RequestOptions
): Promise<T> {
  const response = await fetchResponse(baseUrl, path, options);
  checkResponse(response);

  if (response.status === 204) {
    return undefined as T;
  }

  return readResponse<T>(response);
}

export function createHttpBackend(baseUrl: string): BackendContract {
  function buildAuditQuery(query?: AuditQuery): string {
    if (!query) return "";
    const params = new URLSearchParams();
    if (query.panelId) params.set("panelId", query.panelId);
    if (query.carePlanId) params.set("carePlanId", query.carePlanId);
    const serialized = params.toString();
    return serialized ? `?${serialized}` : "";
  }

  return {
    authenticate(email: string, password: string): Promise<AuthSession | null> {
      return fetchResponse(baseUrl, "/auth/login", {
        method: "POST",
        body: { email, password },
      }).then(async (response) => {
        if (response.status === 401) return null;
        checkResponse(response);
        const session = await readResponse<{ token: string; user: SessionUserHttp }>(response);
        return { token: session.token, user: toSessionUser(session.user) };
      });
    },

    getUserByEmail(email: string): Promise<SessionUser | null> {
      return request<SessionUserHttp | null>(
        baseUrl,
        `/users/by-email?email=${encodeURIComponent(email)}`
      ).then((user) => user ? toSessionUser(user) : null);
    },

    getPanelsByClientId(clientId: string): Promise<Panel[]> {
      return request<Panel[]>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/panels`
      );
    },

    getPanelById(id: string): Promise<Panel | null> {
      return request<Panel | null>(baseUrl, `/panels/${encodeURIComponent(id)}`);
    },

    getPanelForClientById(panelId: string, clientId: string): Promise<Panel | null> {
      return request<Panel | null>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/panels/${encodeURIComponent(panelId)}`
      );
    },

    getPanelForPartnerById(panelId: string, partnerId: string): Promise<Panel | null> {
      return request<Panel | null>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/panels/${encodeURIComponent(panelId)}`
      );
    },

    getPanelsForPartnerClient(partnerId: string, clientId: string): Promise<Panel[]> {
      return request<Panel[]>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/clients/${encodeURIComponent(clientId)}/panels`
      );
    },

    getPanels(clientId?: string): Promise<Panel[]> {
      if (clientId) {
        return request<Panel[]>(
          baseUrl,
          `/clients/${encodeURIComponent(clientId)}/panels`
        );
      }
      return request<Panel[]>(baseUrl, "/panels");
    },

    getUsersByRole(role: Role): Promise<SessionUser[]> {
      return request<SessionUserHttp[]>(
        baseUrl,
        `/users?role=${encodeURIComponent(role)}`
      ).then((users) => users.map(toSessionUser));
    },

    updateUserProfilePhoto(
      userId: string,
      avatarUrl: string | null
    ): Promise<SessionUser | null> {
      return request<SessionUserHttp | null>(
        baseUrl,
        `/users/${encodeURIComponent(userId)}/profile-photo`,
        {
          method: "PUT",
          body: { avatarUrl },
        }
      ).then((user) => user ? toSessionUser(user) : null);
    },

    async linkClientToPartnerByIds(clientId: string, partnerId: string): Promise<void> {
      await request<void>(baseUrl, "/admin/links", {
        method: "POST",
        body: { clientId, partnerId },
      });
    },

    linkClientToPartner(
      clientEmailOrId: string,
      partnerIdOrInviteCode: string
    ): Promise<boolean> {
      return request<boolean>(baseUrl, "/clients/link-partner", {
        method: "POST",
        body: { clientEmailOrId, partnerIdOrInviteCode },
      });
    },

    async assignClientToPartner(clientId: string, partnerId: string): Promise<void> {
      await request<void>(baseUrl, "/admin/links", {
        method: "POST",
        body: { clientId, partnerId },
      });
    },

    getClientsByPartnerId(partnerId: string): Promise<SessionUser[]> {
      return request<SessionUserHttp[]>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/clients`
      ).then((users) => users.map(toSessionUser));
    },

    getPartnerClientInvites(partnerId: string): Promise<PartnerClientInvite[]> {
      return request<PartnerClientInvite[]>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/client-invites`
      );
    },

    createPartnerClientInvite(
      partnerId: string,
      input: PartnerClientInviteCreateInput
    ): Promise<PartnerClientInvite> {
      return request<PartnerClientInvite>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/client-invites`,
        {
          method: "POST",
          body: input,
        }
      );
    },

    getPartnerMetrics(partnerId: string): Promise<PartnerMetrics> {
      return request<PartnerMetrics>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/metrics`
      );
    },

    createPanelForClient(clientId: string, panelName?: string): Promise<Panel> {
      return request<Panel>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/panels`,
        {
          method: "POST",
          body: { name: panelName },
        }
      );
    },

    getProductsCatalog(): Promise<Product[]> {
      return request<Product[]>(baseUrl, "/catalog/products");
    },

    getCarePlansForClient(clientId: string): Promise<CarePlan[]> {
      return request<CarePlan[]>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/care-plans`
      );
    },

    getCarePlansForPartnerClient(partnerId: string, clientId: string): Promise<CarePlan[]> {
      return request<CarePlan[]>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/clients/${encodeURIComponent(clientId)}/care-plans`
      );
    },

    createAutoCarePlanDraft(
      partnerId: string,
      clientId: string,
      panelId?: string
    ): Promise<CarePlan> {
      return request<CarePlan>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/clients/${encodeURIComponent(clientId)}/care-plans/auto-draft`,
        {
          method: "POST",
          body: { panelId },
        }
      );
    },

    rebuildCarePlanDraftWithAi(
      carePlanId: string,
      partnerId: string,
      goalFocus?: string
    ): Promise<CarePlan> {
      return request<CarePlan>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/care-plans/${encodeURIComponent(carePlanId)}/ai-rebuild`,
        {
          method: "POST",
          body: { goalFocus },
        }
      );
    },

    updatePartnerCarePlanDraft(
      carePlanId: string,
      partnerId: string,
      updates: CarePlanUpdateInput
    ): Promise<CarePlan> {
      return request<CarePlan>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/care-plans/${encodeURIComponent(carePlanId)}`,
        {
          method: "PATCH",
          body: updates,
        }
      );
    },

    sendCarePlanToClient(carePlanId: string, partnerId: string): Promise<CarePlan> {
      return request<CarePlan>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/care-plans/${encodeURIComponent(carePlanId)}/send`,
        {
          method: "POST",
        }
      );
    },

    respondToCarePlan(
      carePlanId: string,
      clientId: string,
      response: ClientCarePlanResponse
    ): Promise<CarePlan> {
      return request<CarePlan>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/care-plans/${encodeURIComponent(carePlanId)}/response`,
        {
          method: "POST",
          body: response,
        }
      );
    },

    purchaseCarePlanProducts(
      carePlanId: string,
      clientId: string,
      mode: PurchaseMode
    ): Promise<PurchaseCarePlanResult> {
      return request<PurchaseCarePlanResult>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/care-plans/${encodeURIComponent(carePlanId)}/purchase`,
        {
          method: "POST",
          body: { mode },
        }
      );
    },

    getProductOrdersForClient(clientId: string): Promise<ProductOrder[]> {
      return request<ProductOrder[]>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/product-orders`
      );
    },

    getProductOrdersForPartnerClient(partnerId: string, clientId: string): Promise<ProductOrder[]> {
      return request<ProductOrder[]>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/clients/${encodeURIComponent(clientId)}/product-orders`
      );
    },

    getPartnerCommissionSummary(partnerId: string): Promise<PartnerCommerceSummary> {
      return request<PartnerCommerceSummary>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/commissions/summary`
      );
    },

    getPartnerCommissionLedger(partnerId: string): Promise<PartnerCommissionEntry[]> {
      return request<PartnerCommissionEntry[]>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/commissions/ledger`
      );
    },

    getAdminCommissionLedger(): Promise<AdminCommissionLedgerRow[]> {
      return request<AdminCommissionLedgerRow[]>(baseUrl, "/admin/commissions/ledger");
    },

    markCommissionsPaid(commissionIds: string[]): Promise<number> {
      return request<number>(baseUrl, "/admin/commissions/mark-paid", {
        method: "POST",
        body: { commissionIds },
      });
    },

    getPartnerCoachWorkspace(partnerId: string): Promise<PartnerCoachWorkspace | null> {
      return requestAllowMissing<PartnerCoachWorkspace>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/coach-workspace`
      );
    },

    updatePartnerCoachProfile(
      partnerId: string,
      updates: PartnerCoachProfileUpdateInput
    ): Promise<CoachProfile> {
      return request<CoachProfile>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/coach-profile`,
        {
          method: "PATCH",
          body: updates,
        }
      );
    },

    updatePartnerPayoutBankDetails(
      partnerId: string,
      updates: PartnerPayoutBankDetailsUpdateInput
    ): Promise<CoachProfile> {
      return request<CoachProfile>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/payout-bank-details`,
        {
          method: "PATCH",
          body: updates,
        }
      );
    },

    getPartnerNotifications(partnerId: string): Promise<PartnerNotification[]> {
      return request<PartnerNotification[]>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/notifications`
      );
    },

    markPartnerNotificationsRead(partnerId: string, notificationIds: string[]): Promise<void> {
      return request<void>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/notifications/mark-read`,
        {
          method: "POST",
          body: { notificationIds },
        }
      );
    },

    sendAdminEmailBroadcast(input: AdminEmailBroadcastInput): Promise<AdminEmailBroadcastResult> {
      return request<AdminEmailBroadcastResult>(baseUrl, "/admin/email-broadcasts", {
        method: "POST",
        body: input,
      });
    },

    getAdminEmailBroadcasts(): Promise<AdminEmailBroadcastLog[]> {
      return request<AdminEmailBroadcastLog[]>(baseUrl, "/admin/email-broadcasts");
    },

    getPartnerDirectoryProfile(
      partnerId: string
    ): Promise<PartnerDirectoryProfile | null> {
      return request<PartnerDirectoryProfile | null>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/directory-profile`
      );
    },

    preparePartnerDirectoryProfile(
      partnerId: string
    ): Promise<PartnerDirectoryProfile> {
      return request<PartnerDirectoryProfile>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/directory-profile/prepare`,
        {
          method: "POST",
        }
      );
    },

    getWebsiteDirectoryExport(): Promise<WebsiteDirectoryExport> {
      return request<WebsiteDirectoryExport>(baseUrl, "/website-directory/export");
    },

    updatePartnerSubscriptionPlan(
      partnerId: string,
      planId: PartnerSubscriptionPlanId
    ): Promise<PartnerSubscription> {
      return request<PartnerSubscription>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/subscription`,
        {
          method: "PUT",
          body: { planId },
        }
      );
    },

    getDataSharingConsent(
      clientId: string,
      partnerId: string
    ): Promise<DataSharingConsent | null> {
      return request<DataSharingConsent | null>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/partners/${encodeURIComponent(partnerId)}/consent`
      );
    },

    upsertDataSharingConsent(
      input: UpsertDataSharingConsentInput
    ): Promise<DataSharingConsent> {
      return request<DataSharingConsent>(
        baseUrl,
        `/clients/${encodeURIComponent(input.clientId)}/partners/${encodeURIComponent(input.partnerId)}/consent`,
        {
          method: "PUT",
          body: {
            scope: input.scope,
            expiresAt: input.expiresAt,
          },
        }
      );
    },

    revokeDataSharingConsent(
      clientId: string,
      partnerId: string,
      actorId?: string
    ): Promise<DataSharingConsent | null> {
      return request<DataSharingConsent | null>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/partners/${encodeURIComponent(partnerId)}/consent/revoke`,
        {
          method: "POST",
          body: { actorId },
        }
      );
    },

    sharePanelWithPartner(
      panelId: string,
      clientId: string,
      scope: DataShareScope
    ): Promise<SharedPanelPayload> {
      return request<SharedPanelPayload>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/panels/${encodeURIComponent(panelId)}/share`,
        {
          method: "POST",
          body: { scope },
        }
      );
    },

    getAuditEventsForClient(clientId: string, query?: AuditQuery): Promise<AuditEvent[]> {
      return request<AuditEvent[]>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/audit-events${buildAuditQuery(query)}`
      );
    },

    getAuditEventsForPartnerClient(
      partnerId: string,
      clientId: string,
      query?: AuditQuery
    ): Promise<AuditEvent[]> {
      return request<AuditEvent[]>(
        baseUrl,
        `/partners/${encodeURIComponent(partnerId)}/clients/${encodeURIComponent(clientId)}/audit-events${buildAuditQuery(query)}`
      );
    },

    getWearableProviders(): Promise<WearableProviderDefinition[]> {
      return request<WearableProviderDefinition[]>(baseUrl, "/wearables/providers")
        .then((values) => values.map(enforceWearableDefinition));
    },

    getWearableProviderFlags(): Promise<WearableProviderFlag[]> {
      return request<WearableProviderFlag[]>(baseUrl, "/wearables/flags")
        .then((values) => values.map(enforceWearableFlag));
    },

    getWearableInsightForClient(clientId: string): Promise<WearableClientInsight> {
      return request<WearableClientInsight>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/wearables`
      ).then(enforceWearableInsight);
    },

    async connectWearableProviderForClient(
      clientId: string,
      provider: WearableProvider,
      externalUserId?: string
    ): Promise<WearableClientInsight> {
      rejectGarmin(provider);
      return request<WearableClientInsight>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/wearables/${encodeURIComponent(provider)}/connect`,
        {
          method: "POST",
          body: { externalUserId },
        }
      );
    },

    async disconnectWearableProviderForClient(
      clientId: string,
      provider: WearableProvider
    ): Promise<WearableClientInsight> {
      rejectGarmin(provider);
      return request<WearableClientInsight>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/wearables/${encodeURIComponent(provider)}/disconnect`,
        {
          method: "POST",
        }
      );
    },

    async beginWearableCloudConnection(
      clientId: string,
      provider: WearableProvider,
      redirectUri: string
    ): Promise<WearableCloudConnectionSession> {
      rejectGarmin(provider);
      return request<WearableCloudConnectionSessionHttp>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/wearables/${encodeURIComponent(provider)}/oauth/start`,
        {
          method: "POST",
          body: { redirectUri },
        }
      ).then((session) => ({
        ...session,
        scopes: Array.isArray(session.scopes)
          ? session.scopes
          : Array.isArray(session.requestedApis)
            ? session.requestedApis
            : [],
      }));
    },

    async completeWearableCloudConnection(
      clientId: string,
      provider: WearableProvider,
      input: WearableCloudConnectionCallbackInput
    ): Promise<WearableCloudConnectionResult> {
      rejectGarmin(provider);
      return request<WearableCloudConnectionResult>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/wearables/${encodeURIComponent(provider)}/oauth/complete`,
        {
          method: "POST",
          body: input,
        }
      );
    },

    getWearableSyncStatusesForClient(clientId: string): Promise<WearableSyncStatus[]> {
      return request<WearableSyncStatus[]>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/wearables/sync-status`
      ).then((values) => values.map(enforceWearableSync));
    },

    getWearableAdminSnapshots(): Promise<WearableAdminClientSnapshot[]> {
      return request<WearableAdminClientSnapshot[]>(
        baseUrl,
        "/admin/wearables/clients"
      ).then((values) => values.filter((value) => value.provider !== "garmin"));
    },

    getClientAiSummary(
      clientId: string,
      payload: { period?: string; metrics?: unknown }
    ): Promise<{ summary: string }> {
      return request<{ summary: string }>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/ai/summary`,
        {
          method: "POST",
          body: payload,
        }
      );
    },

    getClientAiRecommendations(
      clientId: string,
      payload: { period?: string; metrics?: unknown }
    ): Promise<{ recommendations: string }> {
      return request<{ recommendations: string }>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/ai/recommendations`,
        {
          method: "POST",
          body: payload,
        }
      );
    },

    getClientAiQaAnswer(
      clientId: string,
      payload: { metrics?: unknown; question: string }
    ): Promise<{ answer: string }> {
      return request<{ answer: string }>(
        baseUrl,
        `/clients/${encodeURIComponent(clientId)}/ai/qa`,
        {
          method: "POST",
          body: payload,
        }
      );
    },

    async logOnboardingPolicyAcceptance(_clientId: string): Promise<void> {
      // Wire to your API when the server exposes onboarding audit logging.
    },
  };
}
