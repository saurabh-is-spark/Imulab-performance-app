import {
  adminEmailBroadcasts,
  auditEvents,
  carePlans,
  coachProfiles,
  dataSharingConsents,
  esnProducts,
  panels,
  partnerDirectoryProfiles,
  partnerClientInvites,
  partnerCommissions,
  partnerNotifications,
  partnerSubscriptionPlans,
  partnerSubscriptions,
  productOrders,
  users,
  wearableConnections,
  wearableMetrics,
} from "../../lib/mockDb";
import { convertToGbp, formatGbp } from "../../lib/currency";
import { IMULAB_PULSE_DISCLAIMER, IMULAB_PULSE_NAME } from "../../lib/imulabPulse";
import { enforceWearableDefinition, enforceWearableFlag, enforceWearableInsight, enforceWearableSync, rejectGarmin } from "./garminHold";
import { getSystemForMarker } from "../../lib/markerSystems";
import {
  getWearableProviderFlag,
  getWearableProviderDefinition,
  wearableProviderFlags,
  wearableProviderCatalog,
} from "../../lib/wearableProviders";
import type {
  AuditEvent,
  AuditEventType,
  CarePlan,
  CarePlanVersion,
  CoachProgrammeSection,
  CoachProfile,
  ConsultationMode,
  DataShareScope,
  DataSharingConsent,
  DirectorySyncStatus,
  Panel,
  PartnerDirectoryProfile,
  PartnerClientInvite,
  PartnerCoachWorkspace,
  PartnerCommissionEntry,
  PartnerNotification,
  PartnerSubscription,
  PartnerKind,
  PartnerSubscriptionPlanId,
  Product,
  ProductOrder,
  ProgrammeAttachment,
  SessionUser,
  SharedPanelPayload,
  StackItem,
  TestRecommendation,
  User,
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
  AdminEmailBroadcastInput,
  AdminEmailBroadcastResult,
  AuthSession,
  AuditQuery,
  BackendContract,
  CarePlanUpdateInput,
  ClientCarePlanResponse,
  PartnerClientInviteCreateInput,
  PartnerCoachProfileUpdateInput,
  AdminCommissionLedgerRow,
  PartnerMetrics,
  PartnerPayoutBankDetailsUpdateInput,
  PurchaseCarePlanResult,
  UpsertDataSharingConsentInput,
} from "../contracts";
import type { AdminEmailBroadcastLog } from "../../lib/types";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nowIso(): string {
  return new Date().toISOString();
}

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(isoDate);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

/** Selling partner share of blood test gross (matches panel-based dashboard model). */
const BLOOD_TEST_SELLING_PARTNER_RATE = 0.2;
/**
 * Referring coach: share of blood test gross only, not supplements.
 * Applies for 365 days after the recruited coach’s `partnerJoinedAt`.
 */
const COACH_REFERRAL_BLOOD_TEST_RATE = 0.03;

function isWithinOneYearOfPartnerJoined(
  partnerJoinedAtIso: string | undefined,
  saleAtIso: string
): boolean {
  if (!partnerJoinedAtIso) return false;
  const start = Date.parse(partnerJoinedAtIso);
  const sale = Date.parse(saleAtIso);
  if (Number.isNaN(start) || Number.isNaN(sale)) return false;
  const windowEnd = start + 365 * 86_400_000;
  return sale >= start && sale <= windowEnd;
}

/** Idempotent per panel, creates selling-coach + optional referrer lines. */
function recordBloodTestCommissionsFromPanel(panel: Panel, saleAtIso: string): void {
  const correlationId = `blood-${panel.id}`;
  if (partnerCommissions.some((c) => c.orderId === correlationId)) {
    return;
  }
  const client = getClientById(panel.clientId);
  if (!client?.linkedPartnerId) return;

  const sellingPartnerId = client.linkedPartnerId;
  const gross = panel.price;

  const sellingCommission = Number((gross * BLOOD_TEST_SELLING_PARTNER_RATE).toFixed(2));
  const platformOnSale = Number((gross * 0.15).toFixed(2));

  partnerCommissions.push({
    id: makeId("comm"),
    partnerId: sellingPartnerId,
    clientId: panel.clientId,
    orderId: correlationId,
    source: "blood_test",
    grossRevenue: gross,
    partnerRate: BLOOD_TEST_SELLING_PARTNER_RATE,
    partnerCommission: sellingCommission,
    platformCommission: platformOnSale,
    createdAt: saleAtIso,
    panelId: panel.id,
  });

  const sellerProfile = coachProfiles.find((p) => p.partnerId === sellingPartnerId);
  const referrerId = sellerProfile?.referredByPartnerId;
  if (!referrerId || referrerId === sellingPartnerId) return;
  if (!isWithinOneYearOfPartnerJoined(sellerProfile?.partnerJoinedAt, saleAtIso)) return;

  const referralCommission = Number((gross * COACH_REFERRAL_BLOOD_TEST_RATE).toFixed(2));
  partnerCommissions.push({
    id: makeId("comm"),
    partnerId: referrerId,
    clientId: panel.clientId,
    orderId: correlationId,
    source: "coach_referral_blood_test",
    grossRevenue: gross,
    partnerRate: COACH_REFERRAL_BLOOD_TEST_RATE,
    partnerCommission: referralCommission,
    platformCommission: 0,
    createdAt: saleAtIso,
    panelId: panel.id,
    sellingPartnerId: sellingPartnerId,
  });
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function toSessionUser(user: User): SessionUser {
  const safeUser: SessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    linkedPartnerId: user.linkedPartnerId,
    inviteCode: user.inviteCode,
    avatarUrl: user.avatarUrl,
  };
  if (user.role === "partner") {
    const profile = coachProfiles.find((c) => c.partnerId === user.id);
    return { ...safeUser, partnerKind: profile?.partnerKind ?? "coach" };
  }
  return safeUser;
}

function getClientById(clientId: string): User | undefined {
  return users.find((u) => u.role === "client" && u.id === clientId);
}

function getPartnerById(partnerId: string): User | undefined {
  return users.find((u) => u.role === "partner" && u.id === partnerId);
}

function buildPartnerDirectoryProfile(
  profile: CoachProfile,
  partner: User,
  existing?: PartnerDirectoryProfile,
  options?: {
    status?: DirectorySyncStatus;
    incrementVersion?: boolean;
    preparedAt?: string;
    lastSyncedAt?: string;
    sourceProfileUpdatedAt?: string;
  }
): PartnerDirectoryProfile {
  const baseLocation = deriveDirectoryLocation(profile.businessAddress ?? profile.mapSearchQuery);
  const sourceProfileUpdatedAt =
    options?.sourceProfileUpdatedAt ??
    (existing && !options?.incrementVersion ? existing.sourceProfileUpdatedAt : nowIso());

  return {
    partnerId: profile.partnerId,
    slug: slugify(profile.displayName),
    displayName: profile.displayName,
    roleTitle: profile.roleTitle,
    partnerKind: profile.partnerKind ?? "coach",
    companyName: profile.companyName,
    headline: profile.companyName
      ? `${profile.roleTitle} at ${profile.companyName}`
      : profile.roleTitle,
    bio: profile.bio,
    photoUrl: profile.photoUrl,
    city: baseLocation.city,
    region: baseLocation.region,
    country: baseLocation.country,
    searchableLocations: uniqueStrings([
      ...baseLocation.searchableLocations,
      profile.mapSearchQuery,
    ]),
    specialties: clone(profile.specialties),
    consultationModes: inferConsultationModes(profile),
    socialLinks: clone(profile.socialLinks),
    websiteUrl: profile.socialLinks.website,
    onlineCoursesUrl: profile.onlineCoursesUrl,
    inviteCode: partner.inviteCode,
    appProfilePath: `/directory/${slugify(profile.displayName)}`,
    status: options?.status ?? existing?.status ?? "draft",
    targetSite: "next_website_build",
    payloadVersion:
      existing?.payloadVersion && !options?.incrementVersion
        ? existing.payloadVersion
        : (existing?.payloadVersion ?? 0) + 1,
    sourceProfileUpdatedAt,
    preparedAt: options?.preparedAt ?? existing?.preparedAt,
    lastSyncedAt: options?.lastSyncedAt ?? existing?.lastSyncedAt,
  };
}

function ensurePartnerDirectoryProfile(
  partnerId: string,
  options?: {
    prepare?: boolean;
    incrementVersion?: boolean;
  }
): PartnerDirectoryProfile | null {
  const partner = getPartnerById(partnerId);
  const profile = coachProfiles.find((entry) => entry.partnerId === partnerId);
  if (!partner || !profile) return null;

  const existingIndex = partnerDirectoryProfiles.findIndex((entry) => entry.partnerId === partnerId);
  const existing = existingIndex >= 0 ? partnerDirectoryProfiles[existingIndex] : undefined;
  const preparedAt = options?.prepare ? nowIso() : existing?.preparedAt;
  const nextStatus: DirectorySyncStatus =
    options?.prepare ? "ready_for_next_website_build" : existing?.status ?? "draft";

  const next = buildPartnerDirectoryProfile(profile, partner, existing, {
    status: nextStatus,
    incrementVersion: options?.incrementVersion,
    preparedAt,
    lastSyncedAt: existing?.lastSyncedAt,
    sourceProfileUpdatedAt:
      existing && !options?.incrementVersion ? existing.sourceProfileUpdatedAt : undefined,
  });

  if (existingIndex >= 0) {
    partnerDirectoryProfiles[existingIndex] = next;
  } else {
    partnerDirectoryProfiles.push(next);
  }

  return next;
}

function getPartnerSubscription(partnerId: string): PartnerSubscription | undefined {
  return partnerSubscriptions.find((entry) => entry.partnerId === partnerId);
}

function computePartnerCapabilities(
  planId: PartnerSubscriptionPlanId
): PartnerCoachWorkspace["capabilities"] {
  const isPro = planId === "coach_pro";
  return {
    ownSupplementSuppliers: isPro,
    sellOnlineCoachingPlans: isPro,
    customCheckoutBranding: isPro,
    advancedClientAutomation: isPro,
  };
}

function isClientLinkedToPartner(clientId: string, partnerId: string): boolean {
  const client = getClientById(clientId);
  return !!client && client.linkedPartnerId === partnerId;
}

function getLatestPanelForClient(clientId: string): Panel | undefined {
  return panels
    .filter((panel) => panel.clientId === clientId)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

function dedupeByName<T extends { name: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function toOptionalTrimmed(value?: string): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function uniqueStrings(values: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const value of values) {
    const trimmed = toOptionalTrimmed(value);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(trimmed);
  }
  return next;
}

function deriveDirectoryLocation(input?: string): {
  city?: string;
  region?: string;
  country?: string;
  searchableLocations: string[];
} {
  if (!input) {
    return { searchableLocations: [] };
  }

  const parts = input
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const city = parts[parts.length >= 2 ? parts.length - 2 : 0];
  const region = parts.length >= 3 ? parts[parts.length - 3] : undefined;
  const country = parts.length ? parts[parts.length - 1] : undefined;

  return {
    city,
    region,
    country,
    searchableLocations: uniqueStrings([city, region, country, input]),
  };
}

function inferConsultationModes(profile: CoachProfile): ConsultationMode[] {
  const modes: ConsultationMode[] = [];
  if (profile.onlineCoursesUrl || /online/i.test(profile.bio)) {
    modes.push("online");
  }
  if (profile.businessAddress || profile.mapSearchQuery) {
    modes.push("in_person");
  }
  return modes.length ? modes : ["online"];
}

function normalizeList(values?: string[]): string[] {
  if (!values?.length) return [];
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(trimmed);
  }
  return normalized;
}

function normalizeScope(scope: DataShareScope): DataShareScope {
  if (scope.mode === "none") {
    return { mode: "none" };
  }

  if (scope.mode === "full_panel") {
    return {
      mode: "full_panel",
      panelId: scope.panelId,
    };
  }

  if (scope.mode === "systems") {
    return {
      mode: "systems",
      panelId: scope.panelId,
      systems: normalizeList(scope.systems),
    };
  }

  return {
    mode: "markers",
    panelId: scope.panelId,
    markerIds: normalizeList(scope.markerIds),
    markerNames: normalizeList(scope.markerNames),
  };
}

function scopesEqual(left: DataShareScope, right: DataShareScope): boolean {
  return JSON.stringify(normalizeScope(left)) === JSON.stringify(normalizeScope(right));
}

function ensureValidScope(scope: DataShareScope): void {
  if (scope.mode === "none") {
    return;
  }
  if (scope.mode === "systems" && !scope.systems?.length) {
    throw new Error("At least one system must be selected.");
  }
  if (
    scope.mode === "markers" &&
    !(scope.markerIds?.length || scope.markerNames?.length)
  ) {
    throw new Error("At least one marker must be selected.");
  }
}

function getConsentRecord(
  clientId: string,
  partnerId: string
): DataSharingConsent | undefined {
  return dataSharingConsents.find(
    (consent) => consent.clientId === clientId && consent.partnerId === partnerId
  );
}

function isConsentActive(consent: DataSharingConsent | undefined): consent is DataSharingConsent {
  if (!consent) return false;
  if (consent.revokedAt) return false;
  if (consent.expiresAt && new Date(consent.expiresAt).getTime() <= Date.now()) return false;
  return true;
}

function countUniqueSystems(markers: Panel["markers"]): number {
  return new Set(markers.map((marker) => getSystemForMarker(marker))).size;
}

function markerAllowedByScope(marker: Panel["markers"][number], scope: DataShareScope): boolean {
  if (scope.mode === "none") return false;
  if (scope.mode === "full_panel") return true;

  if (scope.mode === "systems") {
    const systems = new Set((scope.systems ?? []).map((entry) => entry.toLowerCase()));
    return systems.has(getSystemForMarker(marker).toLowerCase());
  }

  const markerIds = new Set((scope.markerIds ?? []).map((entry) => entry.toLowerCase()));
  const markerNames = new Set((scope.markerNames ?? []).map((entry) => entry.toLowerCase()));
  return markerIds.has(marker.id.toLowerCase()) || markerNames.has(marker.name.toLowerCase());
}

function filterPanelByScope(panel: Panel, scope: DataShareScope): Panel {
  const scopedMarkers = panel.markers.filter((marker) => markerAllowedByScope(marker, scope));
  return {
    ...panel,
    markers: scopedMarkers,
  };
}

function appendAuditEvent(input: {
  type: AuditEventType;
  clientId: string;
  partnerId?: string;
  panelId?: string;
  carePlanId?: string;
  actorRole: AuditEvent["actorRole"];
  actorId?: string;
  summary: string;
  metadata?: AuditEvent["metadata"];
}): AuditEvent {
  const entry: AuditEvent = {
    id: makeId("audit"),
    createdAt: nowIso(),
    type: input.type,
    clientId: input.clientId,
    partnerId: input.partnerId,
    panelId: input.panelId,
    carePlanId: input.carePlanId,
    actorRole: input.actorRole,
    actorId: input.actorId,
    summary: input.summary,
    metadata: input.metadata,
  };
  auditEvents.push(entry);
  return entry;
}

function getActiveConsentForPartner(
  clientId: string,
  partnerId: string
): DataSharingConsent | null {
  const consent = getConsentRecord(clientId, partnerId);
  if (!isConsentActive(consent)) return null;
  return consent;
}

function requirePartnerActiveConsent(clientId: string, partnerId: string): DataSharingConsent {
  if (!isClientLinkedToPartner(clientId, partnerId)) {
    throw new Error("Client is not linked to this partner.");
  }
  const consent = getActiveConsentForPartner(clientId, partnerId);
  if (!consent) {
    throw new Error("Client consent is required before partner access.");
  }
  return consent;
}

/** Blood markers / panels, not available when client chose `none` (e.g. gym affiliate). */
function requirePartnerBloodConsent(clientId: string, partnerId: string): DataSharingConsent {
  const consent = requirePartnerActiveConsent(clientId, partnerId);
  if (consent.scope.mode === "none") {
    throw new Error("This client has not shared blood test data.");
  }
  return consent;
}

function getPartnerKindForPartnerId(partnerId: string): PartnerKind {
  const profile = coachProfiles.find((entry) => entry.partnerId === partnerId);
  return profile?.partnerKind ?? "coach";
}

function defaultConsentScopeForPartnerLink(partnerId: string, clientId: string): DataShareScope {
  const kind = getPartnerKindForPartnerId(partnerId);
  if (kind === "gym") {
    return { mode: "none" };
  }
  const latestPanel = getLatestPanelForClient(clientId);
  return {
    mode: "full_panel",
    panelId: latestPanel?.id,
  };
}

function upsertConsentRecord(
  input: UpsertDataSharingConsentInput,
  actorRole: AuditEvent["actorRole"],
  actorId?: string
): DataSharingConsent {
  const now = nowIso();
  const normalizedScope = normalizeScope(input.scope);
  ensureValidScope(normalizedScope);

  const panel =
    normalizedScope.panelId &&
    panels.find(
      (panelEntry) =>
        panelEntry.id === normalizedScope.panelId &&
        panelEntry.clientId === input.clientId
    );

  const existing = getConsentRecord(input.clientId, input.partnerId);
  if (existing) {
    existing.scope = normalizedScope;
    existing.updatedAt = now;
    existing.expiresAt = input.expiresAt;
    existing.revokedAt = undefined;
    if (!existing.grantedAt) {
      existing.grantedAt = now;
    }
    appendAuditEvent({
      type: "consent_granted",
      clientId: input.clientId,
      partnerId: input.partnerId,
      panelId: normalizedScope.panelId,
      actorRole,
      actorId,
      summary: "Client consent preferences were updated.",
      metadata: panel
        ? {
            scopeMode: normalizedScope.mode,
            markerCount: filterPanelByScope(panel, normalizedScope).markers.length,
            systemCount: countUniqueSystems(filterPanelByScope(panel, normalizedScope).markers),
          }
        : { scopeMode: normalizedScope.mode },
    });
    return existing;
  }

  const created: DataSharingConsent = {
    id: makeId("consent"),
    clientId: input.clientId,
    partnerId: input.partnerId,
    scope: normalizedScope,
    grantedAt: now,
    updatedAt: now,
    expiresAt: input.expiresAt,
  };
  dataSharingConsents.push(created);
  appendAuditEvent({
    type: "consent_granted",
    clientId: input.clientId,
    partnerId: input.partnerId,
    panelId: normalizedScope.panelId,
    actorRole,
    actorId,
    summary: "Client consent was granted for data sharing.",
    metadata: panel
      ? {
          scopeMode: normalizedScope.mode,
          markerCount: filterPanelByScope(panel, normalizedScope).markers.length,
          systemCount: countUniqueSystems(filterPanelByScope(panel, normalizedScope).markers),
        }
      : { scopeMode: normalizedScope.mode },
  });
  return created;
}

function filterAuditByQuery(events: AuditEvent[], query?: AuditQuery): AuditEvent[] {
  return events.filter((event) => {
    if (query?.panelId && event.panelId !== query.panelId) return false;
    if (query?.carePlanId && event.carePlanId !== query.carePlanId) return false;
    return true;
  });
}

const ESN_LIVE_SYNC_ENABLED =
  (process.env.EXPO_PUBLIC_ESN_LIVE_SYNC ?? "true").toLowerCase() !== "false";
const ESN_SYNC_TTL_MS = 1000 * 60 * 20;
const APP_DOWNLOAD_URL = "https://www.imulab.co";

let cachedLiveCatalog: Product[] | null = null;
let cachedLiveCatalogAt = 0;

function buildInviteLink(inviteCode: string, clientEmail: string): string {
  const encodedEmail = encodeURIComponent(clientEmail);
  const encodedCode = encodeURIComponent(inviteCode);
  return `${APP_DOWNLOAD_URL}?invite=${encodedCode}&email=${encodedEmail}`;
}

function buildInviteQrUrl(inviteCode: string, clientEmail: string): string {
  const encodedInviteLink = encodeURIComponent(buildInviteLink(inviteCode, clientEmail));
  return `https://api.qrserver.com/v1/create-qr-code/?size=420x420&data=${encodedInviteLink}`;
}

function parseDecimalPrice(value: string): number | null {
  const normalized = value.replace(/\s+/g, "").replace(",", ".");
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

async function fetchLiveEsnMeta(
  sourceUrl: string
): Promise<
  Partial<Pick<Product, "name" | "description" | "price" | "imageUrl" | "currency">>
> {
  const response = await fetch(sourceUrl, {
    headers: {
      Accept: "text/html,application/xhtml+xml",
    },
  });
  if (!response.ok) {
    throw new Error(`Unable to sync ESN product (${response.status})`);
  }

  const html = await response.text();
  const ogTitleMatch = html.match(/property="og:title"\s+content="([^"]+)"/i);
  const ogDescriptionMatch = html.match(
    /property="og:description"\s+content="([^"]+)"/i
  );
  const ogImageMatch = html.match(/property="og:image"\s+content="([^"]+)"/i);
  const metaPriceMatch = html.match(
    /property="product:price:amount"\s+content="([^"]+)"/i
  );
  const displayPriceMatch = html.match(/€\s*([0-9]+(?:[.,][0-9]{1,2})?)/i);

  const price =
    (metaPriceMatch && parseDecimalPrice(metaPriceMatch[1])) ||
    (displayPriceMatch && parseDecimalPrice(displayPriceMatch[1])) ||
    undefined;

  return {
    name: ogTitleMatch?.[1]?.trim(),
    description: ogDescriptionMatch?.[1]?.trim(),
    imageUrl: ogImageMatch?.[1]?.trim(),
    price,
    currency: "EUR" as const,
  };
}

async function getLiveSyncedCatalog(): Promise<Product[]> {
  const now = Date.now();
  if (cachedLiveCatalog && now - cachedLiveCatalogAt < ESN_SYNC_TTL_MS) {
    return clone(cachedLiveCatalog);
  }

  const syncedAt = nowIso();
  const synced = await Promise.all(
    esnProducts.map(async (product) => {
      try {
        const liveMeta = await fetchLiveEsnMeta(product.sourceUrl);
        const livePriceGbp =
          typeof liveMeta.price === "number"
            ? convertToGbp(liveMeta.price, liveMeta.currency ?? "EUR")
            : undefined;

        return {
          ...product,
          name: liveMeta.name ?? product.name,
          description: liveMeta.description ?? product.description,
          imageUrl: liveMeta.imageUrl ?? product.imageUrl,
          price: livePriceGbp ?? product.price,
          currency: "GBP" as const,
          livePriceSyncedAt: syncedAt,
        };
      } catch {
        return {
          ...product,
          currency: "GBP" as const,
          livePriceSyncedAt: product.livePriceSyncedAt ?? syncedAt,
        };
      }
    })
  );

  cachedLiveCatalog = synced;
  cachedLiveCatalogAt = now;
  return clone(synced);
}

function getPanelHistoryUpTo(clientId: string, upToDate: string): Panel[] {
  return panels
    .filter((entry) => entry.clientId === clientId && entry.date <= upToDate)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
}

function markerDeltaFromPreviousTests(history: Panel[], markerName: string): number | null {
  const key = markerName.trim().toLowerCase();
  const values = history
    .map((panel) => panel.markers.find((marker) => marker.name.trim().toLowerCase() === key)?.value)
    .filter((value): value is number => typeof value === "number");

  if (values.length < 2) return null;
  const delta = values[values.length - 1] - values[values.length - 2];
  return Number(delta.toFixed(2));
}

function isWorseningTrend(status: Panel["markers"][number]["status"], delta: number | null): boolean {
  if (delta === null) return false;
  if (status === "high") return delta > 0.05;
  if (status === "low") return delta < -0.05;
  if (status === "borderline") return Math.abs(delta) > 0.1;
  return false;
}

function buildAiPlanFromHistory(panel: Panel, history: Panel[], goalFocus?: string): {
  stackItems: StackItem[];
  testRecommendations: TestRecommendation[];
  notes: string;
} {
  const tests: TestRecommendation[] = [];
  const needsReview = panel.markers.filter((marker) => marker.status !== "optimal");
  const needsReviewList = needsReview.map((marker) => marker.name).join(", ");
  const worseningMarkers: string[] = [];
  const focus = toOptionalTrimmed(goalFocus);

  for (const marker of needsReview) {
    const delta = markerDeltaFromPreviousTests(history, marker.name);
    if (isWorseningTrend(marker.status, delta)) worseningMarkers.push(marker.name);
  }

  if (focus && /energy|recovery|performance|muscle|wellness/i.test(focus.toLowerCase())) {
    tests.push({
      id: makeId("test"),
      name: `${panel.name} Goal Progress Review`,
      reason: `Assess progress for goal focus: ${focus}.`,
      timing: "60d",
    });
  }

  if (worseningMarkers.length > 0) {
    tests.push({
      id: makeId("test"),
      name: `${panel.name} Early Check-In`,
      reason: `Early retest recommended due to worsening markers: ${worseningMarkers.join(", ")}.`,
      timing: "30d",
    });
  }

  if (needsReview.length > 0) {
    tests.push({
      id: makeId("test"),
      name: `${panel.name} Focused Follow-Up`,
      reason: `Re-test markers needing review: ${needsReviewList}.`,
      timing: "60d",
    });
  }

  tests.push({
    id: makeId("test"),
    name: `${panel.name} Full Retest`,
    reason: "Validate blood-marker response to the full intervention plan.",
    timing: "90d",
  });

  return {
    stackItems: [],
    testRecommendations: dedupeByName(tests),
    notes: [
      "Automatic product recommendations are unavailable pending approved product and clinical mappings.",
      needsReview.length > 0
        ? `${IMULAB_PULSE_NAME} reviewed ${history.length} blood tests${focus ? ` with focus on ${focus}` : ""}. Focus markers: ${needsReviewList}. ${IMULAB_PULSE_DISCLAIMER}`
        : `${IMULAB_PULSE_NAME} reviewed ${history.length} blood tests${focus ? ` with focus on ${focus}` : ""}. Current profile mostly optimal. ${IMULAB_PULSE_DISCLAIMER}`,
    ].join(" "),
  };
}

function getActiveVersion(plan: CarePlan): CarePlanVersion {
  const active = plan.versions.find((version) => version.id === plan.activeVersionId);
  if (!active) {
    throw new Error("Care plan active version missing.");
  }
  return active;
}

function patchProgrammeField<T>(
  base: T | undefined,
  patch: T | null | undefined
): T | undefined {
  if (patch === undefined) return base;
  if (patch === null) return undefined;
  return clone(patch);
}

function createVersionFromBase(
  base: CarePlanVersion,
  createdByRole: "partner" | "client",
  updates?: {
    stackItems?: StackItem[];
    testRecommendations?: TestRecommendation[];
    notes?: string;
    recommendationsConfirmedAt?: string | null;
    nutritionPlan?: CoachProgrammeSection | null;
    trainingPlan?: CoachProgrammeSection | null;
    programmeAttachments?: ProgrammeAttachment[] | null;
  }
): CarePlanVersion {
  return {
    id: makeId("planv"),
    version: base.version + 1,
    createdAt: nowIso(),
    createdByRole,
    notes: updates?.notes ?? base.notes,
    stackItems: updates?.stackItems ? clone(updates.stackItems) : clone(base.stackItems),
    testRecommendations: updates?.testRecommendations
      ? clone(updates.testRecommendations)
      : clone(base.testRecommendations),
    recommendationsConfirmedAt:
      updates?.recommendationsConfirmedAt === null
        ? undefined
        : updates?.recommendationsConfirmedAt ?? base.recommendationsConfirmedAt,
    trainingPlan: patchProgrammeField(base.trainingPlan, updates?.trainingPlan),
    nutritionPlan: patchProgrammeField(base.nutritionPlan, updates?.nutritionPlan),
    programmeAttachments: patchProgrammeField(
      base.programmeAttachments,
      updates?.programmeAttachments
    ),
  };
}

async function authenticate(
  email: string,
  password: string
): Promise<AuthSession | null> {
  await delay(300);
  const normalizedEmail = email.trim().toLowerCase();
  const user = users.find((u) => u.email.trim().toLowerCase() === normalizedEmail);
  if (!user || user.password !== password) return null;
  return {
    token: "imulab_dev_token",
    user: toSessionUser(user),
  };
}

async function getUserByEmail(email: string): Promise<SessionUser | null> {
  await delay(300);
  const user = users.find((u) => u.email === email);
  return user ? toSessionUser(user) : null;
}

async function getPanelsByClientId(clientId: string): Promise<Panel[]> {
  await delay(300);
  return clone(panels.filter((panel) => panel.clientId === clientId));
}

async function getPanelById(id: string): Promise<Panel | null> {
  await delay(300);
  const panel = panels.find((entry) => entry.id === id);
  return panel ? clone(panel) : null;
}

async function getPanelForClientById(
  panelId: string,
  clientId: string
): Promise<Panel | null> {
  await delay(300);
  const panel = panels.find((entry) => entry.id === panelId && entry.clientId === clientId);
  return panel ? clone(panel) : null;
}

async function getPanelForPartnerById(
  panelId: string,
  partnerId: string
): Promise<Panel | null> {
  await delay(300);
  const panel = panels.find((entry) => entry.id === panelId);
  if (!panel) return null;
  try {
    const consent = requirePartnerBloodConsent(panel.clientId, partnerId);
    return clone(filterPanelByScope(panel, consent.scope));
  } catch {
    return null;
  }
}

async function getPanelsForPartnerClient(
  partnerId: string,
  clientId: string
): Promise<Panel[]> {
  await delay(300);
  try {
    const consent = requirePartnerBloodConsent(clientId, partnerId);
    return clone(
      panels
        .filter((panel) => panel.clientId === clientId)
        .map((panel) => filterPanelByScope(panel, consent.scope))
    );
  } catch {
    return [];
  }
}

async function getPanels(clientId?: string): Promise<Panel[]> {
  await delay(300);
  if (clientId) return clone(panels.filter((panel) => panel.clientId === clientId));
  return clone(panels);
}

async function getUsersByRole(role: User["role"]): Promise<SessionUser[]> {
  await delay(300);
  return users
    .filter((u) => u.role === role)
    .map((u) => {
      const base = toSessionUser(u);
      if (role !== "partner") return base;
      const profile = coachProfiles.find((c) => c.partnerId === u.id);
      return {
        ...base,
        partnerKind: profile?.partnerKind ?? "coach",
      };
    });
}

async function updateUserProfilePhoto(
  userId: string,
  avatarUrl: string | null
): Promise<SessionUser | null> {
  await delay(180);
  const user = users.find((entry) => entry.id === userId);
  if (!user) return null;
  user.avatarUrl = avatarUrl || undefined;
  return toSessionUser(user);
}

async function linkClientToPartnerByIds(
  clientId: string,
  partnerId: string
): Promise<void> {
  await delay(300);
  const client = getClientById(clientId);
  const partner = getPartnerById(partnerId);
  if (client && partner) {
    client.linkedPartnerId = partner.id;
    const pendingInvite = partnerClientInvites.find(
      (invite) =>
        invite.partnerId === partner.id &&
        invite.clientEmail.toLowerCase() === client.email.toLowerCase() &&
        invite.status === "pending"
    );
    if (pendingInvite) {
      pendingInvite.status = "accepted";
      pendingInvite.acceptedAt = nowIso();
    }
    upsertConsentRecord(
      {
        clientId: client.id,
        partnerId: partner.id,
        scope: defaultConsentScopeForPartnerLink(partner.id, client.id),
      },
      "admin",
      "admin-link"
    );
  }
}

async function linkClientToPartner(
  clientEmailOrId: string,
  partnerIdOrInviteCode: string
): Promise<boolean> {
  await delay(300);
  const partner = users.find(
    (user) =>
      user.role === "partner" &&
      (user.id === partnerIdOrInviteCode || user.inviteCode === partnerIdOrInviteCode)
  );
  const client = users.find(
    (user) =>
      user.role === "client" &&
      (user.id === clientEmailOrId || user.email === clientEmailOrId)
  );

  if (!partner || !client) return false;
  client.linkedPartnerId = partner.id;
  const matchingInvite = partnerClientInvites.find(
    (invite) =>
      invite.partnerId === partner.id &&
      invite.clientEmail.toLowerCase() === client.email.toLowerCase() &&
      invite.status === "pending"
  );
  if (matchingInvite) {
    matchingInvite.status = "accepted";
    matchingInvite.acceptedAt = nowIso();
  }
  upsertConsentRecord(
    {
      clientId: client.id,
      partnerId: partner.id,
      scope: defaultConsentScopeForPartnerLink(partner.id, client.id),
    },
    "client",
    client.id
  );
  return true;
}

async function assignClientToPartner(clientId: string, partnerId: string): Promise<void> {
  await linkClientToPartnerByIds(clientId, partnerId);
}

async function getClientsByPartnerId(partnerId: string): Promise<SessionUser[]> {
  await delay(300);
  return users
    .filter((user) => user.role === "client" && user.linkedPartnerId === partnerId)
    .map(toSessionUser);
}

async function getPartnerClientInvites(
  partnerId: string
): Promise<PartnerClientInvite[]> {
  await delay(220);
  return clone(
    partnerClientInvites
      .filter((invite) => invite.partnerId === partnerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  );
}

async function createPartnerClientInvite(
  partnerId: string,
  input: PartnerClientInviteCreateInput
): Promise<PartnerClientInvite> {
  await delay(260);
  const partner = getPartnerById(partnerId);
  if (!partner) {
    throw new Error("Partner account not found.");
  }

  if (!input.consentToEmailMarketing) {
    throw new Error("GDPR consent confirmation is required before sending an invite.");
  }

  const trimmedFirstName = input.clientFirstName.trim();
  const trimmedLastName = input.clientLastName.trim();
  const trimmedEmail = input.clientEmail.trim().toLowerCase();

  if (!trimmedFirstName || !trimmedLastName || !trimmedEmail) {
    throw new Error("Client first name, last name, and email are required.");
  }

  const inviteCode = partner.inviteCode ?? "IMULAB";
  const invite: PartnerClientInvite = {
    id: makeId("invite"),
    partnerId,
    clientFirstName: trimmedFirstName,
    clientLastName: trimmedLastName,
    clientEmail: trimmedEmail,
    clientGoal: toOptionalTrimmed(input.clientGoal),
    consentToEmailMarketing: input.consentToEmailMarketing,
    gdprConsentConfirmedAt: nowIso(),
    inviteCode,
    appDownloadUrl: buildInviteLink(inviteCode, trimmedEmail),
    qrCodeUrl: buildInviteQrUrl(inviteCode, trimmedEmail),
    status: "pending",
    createdAt: nowIso(),
  };

  partnerClientInvites.push(invite);
  return clone(invite);
}

async function getPartnerMetrics(partnerId: string): Promise<PartnerMetrics> {
  await delay(300);
  const clients = users.filter(
    (user) => user.role === "client" && user.linkedPartnerId === partnerId
  );
  const clientIds = clients.map((client) => client.id);
  const partnerPanels = panels.filter((panel) => clientIds.includes(panel.clientId));
  const totalRevenue = partnerPanels.reduce((sum, panel) => sum + panel.price, 0);
  const commission = Number((totalRevenue * 0.2).toFixed(2));

  return {
    clientCount: clients.length,
    totalPanels: partnerPanels.length,
    totalRevenue,
    commissionEarned: commission,
  };
}

async function createPanelForClient(clientId: string, panelName?: string): Promise<Panel> {
  await delay(300);
  const client = getClientById(clientId);
  if (!client) {
    throw new Error("Client not found.");
  }

  const template = panels[0];
  const panel: Panel = {
    id: makeId("panel"),
    clientId,
    name: panelName ?? template?.name ?? "ProEdge",
    price: template?.price ?? 249,
    date: new Date().toISOString().split("T")[0],
    markers: template?.markers?.map((marker) => ({ ...marker })) ?? [],
  };
  panels.push(panel);
  recordBloodTestCommissionsFromPanel(panel, nowIso());
  return clone(panel);
}

async function getProductsCatalog(): Promise<Product[]> {
  await delay(180);
  if (!ESN_LIVE_SYNC_ENABLED) {
    return clone(esnProducts);
  }

  try {
    return await getLiveSyncedCatalog();
  } catch {
    return clone(esnProducts);
  }
}

async function getCarePlansForClient(clientId: string): Promise<CarePlan[]> {
  await delay(220);
  return clone(
    carePlans
      .filter((plan) => plan.clientId === clientId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  );
}

async function getCarePlansForPartnerClient(
  partnerId: string,
  clientId: string
): Promise<CarePlan[]> {
  await delay(220);
  if (!isClientLinkedToPartner(clientId, partnerId)) return [];
  return clone(
    carePlans
      .filter((plan) => plan.clientId === clientId && plan.partnerId === partnerId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  );
}

async function createAutoCarePlanDraft(
  partnerId: string,
  clientId: string,
  panelId?: string
): Promise<CarePlan> {
  await delay(260);
  const consent = requirePartnerActiveConsent(clientId, partnerId);

  let panel: Panel | undefined;
  if (consent.scope.mode !== "none") {
    panel =
      (panelId ? panels.find((entry) => entry.id === panelId && entry.clientId === clientId) : undefined) ??
      getLatestPanelForClient(clientId);
    if (!panel) {
      throw new Error("No blood panel is available for this client yet.");
    }
  }

  const version: CarePlanVersion = {
    id: makeId("planv"),
    version: 1,
    createdAt: nowIso(),
    createdByRole: "partner",
    notes: "",
    stackItems: [],
    testRecommendations: [],
    recommendationsConfirmedAt: undefined,
  };

  const plan: CarePlan = {
    id: makeId("plan"),
    clientId,
    partnerId,
    ...(panel ? { panelId: panel.id } : {}),
    status: "draft",
    createdAt: nowIso(),
    updatedAt: nowIso(),
    activeVersionId: version.id,
    versions: [version],
  };

  carePlans.push(plan);
  return clone(plan);
}

async function rebuildCarePlanDraftWithAi(
  carePlanId: string,
  partnerId: string,
  goalFocus?: string
): Promise<CarePlan> {
  await delay(240);
  const plan = carePlans.find((entry) => entry.id === carePlanId);
  if (!plan || plan.partnerId !== partnerId) {
    throw new Error("Care plan not found.");
  }

  if (plan.status === "accepted" || plan.status === "rejected") {
    throw new Error("Cannot rebuild a closed care plan.");
  }

  requirePartnerActiveConsent(plan.clientId, partnerId);
  if (!plan.panelId) {
    throw new Error(
      "AI-assisted rebuild needs blood markers. Build this plan manually or ask the client to share results."
    );
  }
  const panel = panels.find((entry) => entry.id === plan.panelId && entry.clientId === plan.clientId);
  if (!panel) {
    throw new Error("Linked blood test is unavailable.");
  }

  const history = getPanelHistoryUpTo(plan.clientId, panel.date);
  const aiPlan = buildAiPlanFromHistory(panel, history, goalFocus);
  const base = getActiveVersion(plan);
  const previousStatus = plan.status;
  const nextVersion = createVersionFromBase(base, "partner", {
    stackItems: aiPlan.stackItems,
    testRecommendations: aiPlan.testRecommendations,
    notes: aiPlan.notes,
    recommendationsConfirmedAt: null,
  });

  plan.versions.push(nextVersion);
  plan.activeVersionId = nextVersion.id;
  plan.status = plan.status === "client_countered" ? "partner_updated" : "draft";
  plan.updatedAt = nowIso();

  appendAuditEvent({
    type: "care_plan_partner_updated",
    clientId: plan.clientId,
    partnerId: plan.partnerId,
    panelId: plan.panelId,
    carePlanId: plan.id,
    actorRole: "system",
    actorId: partnerId,
    summary:
      previousStatus === "client_countered"
        ? `${IMULAB_PULSE_NAME} refreshed the partner update using current and previous test trends${goalFocus ? ` (${goalFocus})` : ""}.`
        : `${IMULAB_PULSE_NAME} refreshed this draft using current and previous test trends${goalFocus ? ` (${goalFocus})` : ""}.`,
  });

  return clone(plan);
}

async function updatePartnerCarePlanDraft(
  carePlanId: string,
  partnerId: string,
  updates: CarePlanUpdateInput
): Promise<CarePlan> {
  await delay(220);
  const plan = carePlans.find((entry) => entry.id === carePlanId);
  if (!plan || plan.partnerId !== partnerId) {
    throw new Error("Care plan not found.");
  }

  if (plan.status === "accepted" || plan.status === "rejected") {
    throw new Error("Cannot edit a closed care plan.");
  }

  const base = getActiveVersion(plan);
  const previousStatus = plan.status;
  const nextVersion = createVersionFromBase(base, "partner", {
    stackItems: updates.stackItems,
    testRecommendations: updates.testRecommendations,
    notes: updates.notes,
    recommendationsConfirmedAt: updates.recommendationsConfirmedAt,
  });

  plan.versions.push(nextVersion);
  plan.activeVersionId = nextVersion.id;
  plan.status = plan.status === "client_countered" ? "partner_updated" : "draft";
  plan.updatedAt = nowIso();
  appendAuditEvent({
    type: "care_plan_partner_updated",
    clientId: plan.clientId,
    partnerId: plan.partnerId,
    panelId: plan.panelId,
    carePlanId: plan.id,
    actorRole: "partner",
    actorId: partnerId,
    summary:
      previousStatus === "client_countered"
        ? "Partner updated the care plan in response to client feedback."
        : "Partner updated the draft care plan.",
  });

  return clone(plan);
}

async function sendCarePlanToClient(
  carePlanId: string,
  partnerId: string
): Promise<CarePlan> {
  await delay(180);
  const plan = carePlans.find((entry) => entry.id === carePlanId);
  if (!plan || plan.partnerId !== partnerId) {
    throw new Error("Care plan not found.");
  }

  if (plan.status === "accepted" || plan.status === "rejected") {
    throw new Error("This care plan is already closed.");
  }

  plan.status = "sent";
  plan.updatedAt = nowIso();
  appendAuditEvent({
    type: "care_plan_sent",
    clientId: plan.clientId,
    partnerId: plan.partnerId,
    panelId: plan.panelId,
    carePlanId: plan.id,
    actorRole: "partner",
    actorId: partnerId,
    summary: "Partner sent a care plan to the client for review.",
  });
  return clone(plan);
}

async function respondToCarePlan(
  carePlanId: string,
  clientId: string,
  response: ClientCarePlanResponse
): Promise<CarePlan> {
  await delay(220);
  const plan = carePlans.find((entry) => entry.id === carePlanId);
  if (!plan || plan.clientId !== clientId) {
    throw new Error("Care plan not found.");
  }

  if (plan.status === "accepted" || plan.status === "rejected") {
    throw new Error("This care plan is already closed.");
  }

  if (response.action === "accept") {
    plan.status = "accepted";
    plan.updatedAt = nowIso();
    return clone(plan);
  }

  if (response.action === "reject") {
    plan.status = "rejected";
    plan.updatedAt = nowIso();
    return clone(plan);
  }

  const base = getActiveVersion(plan);
  const nextVersion = createVersionFromBase(base, "client", {
    stackItems: response.stackItems,
    testRecommendations: response.testRecommendations,
    notes: response.notes ?? base.notes,
  });

  plan.versions.push(nextVersion);
  plan.activeVersionId = nextVersion.id;
  plan.status = "client_countered";
  plan.updatedAt = nowIso();
  appendAuditEvent({
    type: "care_plan_countered",
    clientId: plan.clientId,
    partnerId: plan.partnerId,
    panelId: plan.panelId,
    carePlanId: plan.id,
    actorRole: "client",
    actorId: clientId,
    summary: "Client proposed updates to the care plan.",
  });
  return clone(plan);
}

async function purchaseCarePlanProducts(
  carePlanId: string,
  clientId: string,
  mode: "one_time" | "subscription"
): Promise<PurchaseCarePlanResult> {
  await delay(260);
  const plan = carePlans.find((entry) => entry.id === carePlanId);
  if (!plan || plan.clientId !== clientId) {
    throw new Error("Care plan not found.");
  }
  if (plan.status !== "accepted") {
    throw new Error("Care plan must be accepted before purchase.");
  }

  const active = getActiveVersion(plan);
  const orderItems = active.stackItems
    .map((stackItem) => {
      const product = esnProducts.find((entry) => entry.id === stackItem.productId);
      if (!product) return null;
      return {
        productId: product.id,
        quantity: stackItem.quantity,
        unitPrice: convertToGbp(product.price, product.currency),
      };
    })
    .filter((item): item is { productId: string; quantity: number; unitPrice: number } => !!item);

  const subtotal = Number(
    orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2)
  );
  const discountRate = mode === "subscription" ? 0.1 : 0;
  const discountAmount = Number((subtotal * discountRate).toFixed(2));
  const total = Number((subtotal - discountAmount).toFixed(2));

  const orderId = makeId("order");
  productOrders.push({
    id: orderId,
    clientId: plan.clientId,
    partnerId: plan.partnerId,
    carePlanId: plan.id,
    mode,
    items: orderItems,
    total,
    createdAt: nowIso(),
  });

  const partnerRate = 0.05;
  const platformRate = 0.15;
  const partnerCommission = Number((total * partnerRate).toFixed(2));
  const platformCommission = Number((total * platformRate).toFixed(2));

  const commissionEntry: PartnerCommissionEntry = {
    id: makeId("comm"),
    partnerId: plan.partnerId,
    clientId: plan.clientId,
    orderId,
    source: "esn",
    purchaseMode: mode,
    grossRevenue: total,
    partnerRate,
    partnerCommission,
    platformCommission,
    createdAt: nowIso(),
  };
  partnerCommissions.push(commissionEntry);

  const firstLine = orderItems[0];
  const firstProduct = firstLine
    ? esnProducts.find((entry) => entry.id === firstLine.productId)
    : undefined;
  let checkoutUrl: string;
  if (firstProduct?.sourceUrl?.trim()) {
    const trimmed = firstProduct.sourceUrl.trim();
    checkoutUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const sep = checkoutUrl.includes("?") ? "&" : "?";
    checkoutUrl = `${checkoutUrl}${sep}imulab_checkout=demo&imulab_mode=${encodeURIComponent(mode)}`;
  } else {
    checkoutUrl = `https://www.imulab.co/?imulab_checkout=demo&imulab_mode=${encodeURIComponent(mode)}`;
  }

  return {
    subtotal,
    discountRate,
    discountAmount,
    orderTotal: total,
    commissionGenerated: partnerCommission,
    checkoutUrl,
    orderId,
  };
}

async function getProductOrdersForClient(clientId: string): Promise<ProductOrder[]> {
  await delay(120);
  return productOrders
    .filter((entry) => entry.clientId === clientId)
    .slice()
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map((entry) => clone(entry));
}

async function getProductOrdersForPartnerClient(
  partnerId: string,
  clientId: string
): Promise<ProductOrder[]> {
  await delay(120);
  if (!isClientLinkedToPartner(clientId, partnerId)) {
    throw new Error("Client is not linked to this partner.");
  }
  return productOrders
    .filter((entry) => entry.clientId === clientId && entry.partnerId === partnerId)
    .slice()
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map((entry) => clone(entry));
}

async function getPartnerCommissionSummary(partnerId: string) {
  await delay(200);
  const entries = partnerCommissions.filter((entry) => entry.partnerId === partnerId);
  const grossRevenue = Number(
    entries.reduce((sum, entry) => sum + entry.grossRevenue, 0).toFixed(2)
  );
  const partnerCommissionTotal = Number(
    entries.reduce((sum, entry) => sum + entry.partnerCommission, 0).toFixed(2)
  );
  const platformCommissionTotal = Number(
    entries.reduce((sum, entry) => sum + entry.platformCommission, 0).toFixed(2)
  );
  const uniqueOrders = new Set(entries.map((entry) => entry.orderId));

  return {
    partnerId,
    orders: uniqueOrders.size,
    grossRevenue,
    partnerCommissionTotal,
    platformCommissionTotal,
  };
}

async function getPartnerCommissionLedger(
  partnerId: string
): Promise<PartnerCommissionEntry[]> {
  await delay(200);
  return clone(
    partnerCommissions
      .filter((entry) => entry.partnerId === partnerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  );
}

async function getAdminCommissionLedger(): Promise<AdminCommissionLedgerRow[]> {
  await delay(200);
  const rows: AdminCommissionLedgerRow[] = partnerCommissions.map((entry) => {
    const partner = users.find((u) => u.id === entry.partnerId && u.role === "partner");
    const client = users.find((u) => u.id === entry.clientId && u.role === "client");
    return {
      ...clone(entry),
      partnerName: partner?.name ?? `Partner ${entry.partnerId}`,
      clientName: client?.name ?? `Client ${entry.clientId}`,
    };
  });
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return rows;
}

async function markCommissionsPaid(commissionIds: string[]): Promise<number> {
  await delay(220);
  const uniqueIds = [...new Set(commissionIds)];
  let updated = 0;
  const byPartner = new Map<string, PartnerCommissionEntry[]>();

  for (const id of uniqueIds) {
    const entry = partnerCommissions.find((c) => c.id === id);
    if (!entry) continue;
    if (entry.payoutStatus === "paid") continue;
    entry.payoutStatus = "paid";
    entry.paidAt = nowIso();
    updated += 1;
    const bucket = byPartner.get(entry.partnerId) ?? [];
    bucket.push(entry);
    byPartner.set(entry.partnerId, bucket);
  }

  for (const [partnerId, entries] of byPartner) {
    if (entries.length === 0) continue;
    const total = Number(entries.reduce((s, e) => s + e.partnerCommission, 0).toFixed(2));
    partnerNotifications.push({
      id: makeId("notif"),
      partnerId,
      title: "Commission payout marked paid",
      body: `IMULAB marked ${entries.length} commission line(s) as paid (total ${formatGbp(
        total
      )}). Monthly BACS transfers use the bank details saved in Partner settings.`,
      createdAt: nowIso(),
      read: false,
      kind: "payout_paid",
    });
  }

  return updated;
}

async function updatePartnerPayoutBankDetails(
  partnerId: string,
  updates: PartnerPayoutBankDetailsUpdateInput
): Promise<CoachProfile> {
  await delay(200);
  const profile = coachProfiles.find((p) => p.partnerId === partnerId);
  if (!profile) {
    throw new Error("Coach profile not found.");
  }

  const trim = (v: string | undefined) => (typeof v === "string" ? v.trim() : "");
  const prev = profile.payoutBankDetails ?? {};
  const next = { ...prev };

  if ("accountHolderName" in updates) {
    const t = trim(updates.accountHolderName);
    next.accountHolderName = t || undefined;
  }
  if ("sortCode" in updates) {
    const t = trim(updates.sortCode);
    next.sortCode = t || undefined;
  }
  if ("accountNumber" in updates) {
    const t = trim(updates.accountNumber);
    next.accountNumber = t || undefined;
  }
  if ("iban" in updates) {
    const t = trim(updates.iban);
    next.iban = t || undefined;
  }
  if ("bankName" in updates) {
    const t = trim(updates.bankName);
    next.bankName = t || undefined;
  }

  next.updatedAt = nowIso();
  profile.payoutBankDetails = next;
  ensurePartnerDirectoryProfile(partnerId, { incrementVersion: true });
  return clone(profile);
}

async function getPartnerNotifications(partnerId: string): Promise<PartnerNotification[]> {
  await delay(120);
  return clone(
    partnerNotifications
      .filter((n) => n.partnerId === partnerId)
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  );
}

async function markPartnerNotificationsRead(partnerId: string, notificationIds: string[]): Promise<void> {
  await delay(100);
  const idSet = new Set(notificationIds);
  for (const n of partnerNotifications) {
    if (n.partnerId === partnerId && idSet.has(n.id)) {
      n.read = true;
    }
  }
}

async function sendAdminEmailBroadcast(
  input: AdminEmailBroadcastInput
): Promise<AdminEmailBroadcastResult> {
  await delay(240);
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (!subject) {
    throw new Error("Subject is required.");
  }
  if (!body) {
    throw new Error("Message body is required.");
  }

  const wantPartners = input.audience === "partners" || input.audience === "both";
  const wantClients = input.audience === "clients" || input.audience === "both";

  const recipientEmails: string[] = [];
  for (const u of users) {
    if (wantPartners && u.role === "partner") {
      recipientEmails.push(u.email);
    }
    if (wantClients && u.role === "client") {
      recipientEmails.push(u.email);
    }
  }

  const logId = makeId("email");
  const entry: AdminEmailBroadcastLog = {
    id: logId,
    createdAt: nowIso(),
    audience: input.audience,
    subject,
    body,
    recipientEmails,
  };
  adminEmailBroadcasts.unshift(entry);

  for (const u of users) {
    if (!wantPartners || u.role !== "partner") continue;
    partnerNotifications.push({
      id: makeId("notif"),
      partnerId: u.id,
      title: subject.length > 64 ? `${subject.slice(0, 61)}…` : subject,
      body: `Admin broadcast (mock, production would email you):\n\n${body}`,
      createdAt: nowIso(),
      read: false,
      kind: "system",
    });
  }

  return { logId, recipientCount: recipientEmails.length };
}

async function getAdminEmailBroadcasts(): Promise<AdminEmailBroadcastLog[]> {
  await delay(120);
  return clone(adminEmailBroadcasts);
}

async function getPartnerCoachWorkspace(
  partnerId: string
): Promise<PartnerCoachWorkspace | null> {
  await delay(180);
  const partner = getPartnerById(partnerId);
  if (!partner) return null;

  const profile = coachProfiles.find((entry) => entry.partnerId === partnerId);
  if (!profile) return null;

  const subscription =
    getPartnerSubscription(partnerId) ??
    ({
      partnerId,
      planId: "starter",
      status: "active",
      startedAt: nowIso(),
      renewsAt: addDaysIso(nowIso(), 30),
    } satisfies PartnerSubscription);

  const capabilities = computePartnerCapabilities(subscription.planId);
  const directoryProfile = ensurePartnerDirectoryProfile(partnerId) ?? undefined;
  if (!directoryProfile) return null;
  return clone({
    profile,
    directoryProfile,
    subscription,
    plans: partnerSubscriptionPlans,
    capabilities,
  });
}

async function updatePartnerCoachProfile(
  partnerId: string,
  updates: PartnerCoachProfileUpdateInput
): Promise<CoachProfile> {
  await delay(200);
  const profile = coachProfiles.find((entry) => entry.partnerId === partnerId);
  if (!profile) {
    throw new Error("Coach profile not found.");
  }

  const displayName = toOptionalTrimmed(updates.displayName);
  if (displayName) profile.displayName = displayName;

  const roleTitle = toOptionalTrimmed(updates.roleTitle);
  if (roleTitle) profile.roleTitle = roleTitle;

  if ("companyName" in updates) {
    profile.companyName = toOptionalTrimmed(updates.companyName);
  }
  if ("businessAddress" in updates) {
    profile.businessAddress = toOptionalTrimmed(updates.businessAddress);
  }
  if ("mapSearchQuery" in updates) {
    profile.mapSearchQuery = toOptionalTrimmed(updates.mapSearchQuery);
  }
  if ("onlineCoursesUrl" in updates) {
    profile.onlineCoursesUrl = toOptionalTrimmed(updates.onlineCoursesUrl);
  }

  const bio = toOptionalTrimmed(updates.bio);
  if (bio) profile.bio = bio;

  const photoUrl = toOptionalTrimmed(updates.photoUrl);
  if (photoUrl) profile.photoUrl = photoUrl;

  if (updates.socialLinks) {
    profile.socialLinks = {
      ...profile.socialLinks,
      ...updates.socialLinks,
    };
  }

  if (typeof updates.discountPercent === "number" && Number.isFinite(updates.discountPercent)) {
    profile.discountPercent = Math.max(0, Math.min(10, Math.round(updates.discountPercent)));
  }

  if (updates.partnerKind !== undefined) {
    const k = updates.partnerKind;
    if (k === "coach" || k === "gym" || k === "clinic") {
      profile.partnerKind = k;
    }
  }

  ensurePartnerDirectoryProfile(partnerId, { incrementVersion: true });

  return clone(profile);
}

async function getPartnerDirectoryProfile(
  partnerId: string
): Promise<PartnerDirectoryProfile | null> {
  await delay(120);
  const profile = ensurePartnerDirectoryProfile(partnerId);
  return profile ? clone(profile) : null;
}

async function preparePartnerDirectoryProfile(
  partnerId: string
): Promise<PartnerDirectoryProfile> {
  await delay(160);
  const profile = ensurePartnerDirectoryProfile(partnerId, {
    prepare: true,
    incrementVersion: true,
  });
  if (!profile) {
    throw new Error("Partner directory profile not found.");
  }
  return clone(profile);
}

async function getWebsiteDirectoryExport(): Promise<WebsiteDirectoryExport> {
  await delay(140);
  const profiles = coachProfiles
    .map((profile) => ensurePartnerDirectoryProfile(profile.partnerId))
    .filter((entry): entry is PartnerDirectoryProfile => entry !== null)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return clone({
    generatedAt: nowIso(),
    targetSite: "next_website_build",
    profiles,
  });
}

async function updatePartnerSubscriptionPlan(
  partnerId: string,
  planId: PartnerSubscriptionPlanId
): Promise<PartnerSubscription> {
  await delay(200);
  const partner = getPartnerById(partnerId);
  if (!partner) {
    throw new Error("Partner account not found.");
  }

  const plan = partnerSubscriptionPlans.find((entry) => entry.id === planId);
  if (!plan) {
    throw new Error("Subscription plan not found.");
  }

  const existing = getPartnerSubscription(partnerId);
  const now = nowIso();
  const nextRenewal = addDaysIso(now, 30);

  if (existing) {
    existing.planId = plan.id;
    existing.status = "active";
    existing.renewsAt = nextRenewal;
    return clone(existing);
  }

  const created: PartnerSubscription = {
    partnerId,
    planId: plan.id,
    status: "active",
    startedAt: now,
    renewsAt: nextRenewal,
  };
  partnerSubscriptions.push(created);
  return clone(created);
}

async function getDataSharingConsent(
  clientId: string,
  partnerId: string
): Promise<DataSharingConsent | null> {
  await delay(180);
  const consent = getConsentRecord(clientId, partnerId);
  return consent ? clone(consent) : null;
}

async function upsertDataSharingConsent(
  input: UpsertDataSharingConsentInput
): Promise<DataSharingConsent> {
  await delay(200);
  if (!isClientLinkedToPartner(input.clientId, input.partnerId)) {
    throw new Error("Client is not linked to this partner.");
  }
  const consent = upsertConsentRecord(input, "client", input.clientId);
  return clone(consent);
}

async function revokeDataSharingConsent(
  clientId: string,
  partnerId: string,
  actorId?: string
): Promise<DataSharingConsent | null> {
  await delay(180);
  const consent = getConsentRecord(clientId, partnerId);
  if (!consent) return null;
  if (consent.revokedAt) return clone(consent);

  const revokedAt = nowIso();
  consent.revokedAt = revokedAt;
  consent.updatedAt = revokedAt;

  appendAuditEvent({
    type: "consent_revoked",
    clientId,
    partnerId,
    panelId: consent.scope.panelId,
    actorRole: "client",
    actorId: actorId ?? clientId,
    summary: "Client revoked practitioner access to shared medical data.",
    metadata: {
      scopeMode: consent.scope.mode,
    },
  });

  return clone(consent);
}

async function sharePanelWithPartner(
  panelId: string,
  clientId: string,
  scope: DataShareScope
): Promise<SharedPanelPayload> {
  await delay(220);
  const panel = panels.find((entry) => entry.id === panelId && entry.clientId === clientId);
  if (!panel) {
    throw new Error("Panel not found.");
  }

  const client = getClientById(clientId);
  if (!client?.linkedPartnerId) {
    throw new Error("No linked practitioner found.");
  }

  const consent = getActiveConsentForPartner(clientId, client.linkedPartnerId);
  if (!consent) {
    throw new Error("Active consent is required before sharing.");
  }

  const normalizedScope = normalizeScope(scope);
  ensureValidScope(normalizedScope);
  if (!scopesEqual(consent.scope, normalizedScope)) {
    throw new Error("Share scope does not match saved consent preferences.");
  }

  const scopedPanel = filterPanelByScope(panel, consent.scope);
  if (!scopedPanel.markers.length) {
    throw new Error("No markers available for the selected share scope.");
  }

  const sharedAt = nowIso();
  appendAuditEvent({
    type: "panel_shared",
    clientId,
    partnerId: client.linkedPartnerId,
    panelId,
    actorRole: "client",
    actorId: clientId,
    summary: "Client shared panel results with linked practitioner.",
    metadata: {
      scopeMode: consent.scope.mode,
      markerCount: scopedPanel.markers.length,
      systemCount: countUniqueSystems(scopedPanel.markers),
    },
  });

  return clone({
    panel: scopedPanel,
    scope: consent.scope,
    sharedAt,
  });
}

async function getAuditEventsForClient(
  clientId: string,
  query?: AuditQuery
): Promise<AuditEvent[]> {
  await delay(180);
  const byClient = auditEvents.filter((event) => event.clientId === clientId);
  return clone(
    filterAuditByQuery(byClient, query).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  );
}

async function getAuditEventsForPartnerClient(
  partnerId: string,
  clientId: string,
  query?: AuditQuery
): Promise<AuditEvent[]> {
  await delay(180);
  if (!isClientLinkedToPartner(clientId, partnerId)) return [];
  const byClient = auditEvents.filter(
    (event) => event.clientId === clientId && (!event.partnerId || event.partnerId === partnerId)
  );
  return clone(
    filterAuditByQuery(byClient, query).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  );
}

async function logOnboardingPolicyAcceptance(clientId: string): Promise<void> {
  await delay(120);
  appendAuditEvent({
    type: "onboarding_policy_accepted",
    clientId,
    actorRole: "client",
    actorId: clientId,
    summary: "Client accepted IMULAB privacy policy and terms of service during onboarding.",
  });
}

function getWearableConnection(clientId: string, provider?: WearableProvider) {
  const connections = wearableConnections
    .filter(
      (entry) =>
        entry.clientId === clientId && (!provider || entry.provider === provider)
    )
    .sort((a, b) => (b.connectedAt ?? "").localeCompare(a.connectedAt ?? ""));

  return connections[0];
}

function getWearableMetrics(clientId: string, provider: WearableProvider) {
  return wearableMetrics
    .filter((entry) => entry.clientId === clientId && entry.provider === provider)
    .sort((a, b) => b.date.localeCompare(a.date));
}

function seedWearableMetrics(clientId: string, provider: WearableProvider) {
  if (provider === "garmin") return;
  if (getWearableMetrics(clientId, provider).length) return;

  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date();
    day.setDate(day.getDate() - offset);
    const date = day.toISOString().slice(0, 10);
    const drift = (offset % 5) - 2;
    wearableMetrics.push({
      id: makeId("wearable-day"),
      clientId,
      provider,
      date,
      sleepHours: Number((7.1 + drift * 0.16).toFixed(1)),
      steps: Math.max(5400, 10250 + drift * 900),
      workoutMinutes: Math.max(20, 46 - drift * 4),
      restingHr: 56 + drift,
      hrv: 73 - drift * 2,
      oxygenSaturation: Math.max(96, 98 + (drift > 1 ? -1 : 0)),
    });
  }
}

function resolveWearableProvider(
  clientId: string,
  preferredProvider?: WearableProvider
): WearableProvider {
  return (
    preferredProvider ??
    getWearableConnection(clientId)?.provider ??
    wearableProviderCatalog.find((entry) => entry.availabilityStatus === "live")
      ?.provider ??
    "apple_health"
  );
}

function buildWearableInsight(
  clientId: string,
  provider = resolveWearableProvider(clientId)
): WearableClientInsight {
  if (provider === "garmin") {
    return enforceWearableInsight({ clientId, provider, connection: null, metrics: [],
      providerDefinition: getWearableProviderDefinition(provider) });
  }
  const connection = getWearableConnection(clientId, provider);
  const metrics = getWearableMetrics(clientId, provider).slice(0, 21);
  return {
    clientId,
    provider,
    providerDefinition: getWearableProviderDefinition(provider)
      ? clone(getWearableProviderDefinition(provider))
      : undefined,
    connection: connection ? clone(connection) : null,
    metrics: clone(metrics),
  };
}

async function getWearableProviders(): Promise<WearableProviderDefinition[]> {
  await delay(120);
  return clone(wearableProviderCatalog.map(enforceWearableDefinition));
}

async function getWearableProviderFlags(): Promise<WearableProviderFlag[]> {
  await delay(120);
  return clone(wearableProviderFlags.map(enforceWearableFlag));
}

async function getWearableInsightForClient(clientId: string): Promise<WearableClientInsight> {
  await delay(160);
  const client = getClientById(clientId);
  if (!client) {
    throw new Error("Client account not found.");
  }

  const provider = resolveWearableProvider(clientId);
  const connection = getWearableConnection(clientId, provider);
  if (provider !== "garmin" && connection?.status === "connected") {
    seedWearableMetrics(clientId, provider);
  }
  return buildWearableInsight(clientId, provider);
}

async function connectWearableProviderForClient(
  clientId: string,
  provider: WearableProvider,
  externalUserId?: string
): Promise<WearableClientInsight> {
  rejectGarmin(provider);
  await delay(420);
  const client = getClientById(clientId);
  if (!client) {
    throw new Error("Client account not found.");
  }

  const providerDefinition = getWearableProviderDefinition(provider);
  if (!providerDefinition) {
    throw new Error("Wearable provider is not supported.");
  }

  if (providerDefinition.availabilityStatus !== "live") {
    throw new Error(
      `${providerDefinition.label} is not live yet. The integration hook is ready, but partner access is still pending.`
    );
  }

  const normalizedExternalId = externalUserId?.trim();
  if (
    providerDefinition.connectionMode === "oauth_cloud" &&
    !normalizedExternalId
  ) {
    throw new Error(`${providerDefinition.label} requires an external account identifier.`);
  }

  const now = nowIso();
  const existing = getWearableConnection(clientId, provider);
  if (existing) {
    existing.status = "connected";
    existing.connectionMode = providerDefinition.connectionMode;
    existing.externalUserId = normalizedExternalId;
    existing.connectedAt = existing.connectedAt ?? now;
    existing.lastSyncedAt = now;
  } else {
    wearableConnections.push({
      id: makeId("wearable-conn"),
      clientId,
      provider,
      status: "connected",
      connectionMode: providerDefinition.connectionMode,
      externalUserId: normalizedExternalId,
      connectedAt: now,
      lastSyncedAt: now,
    });
  }

  seedWearableMetrics(clientId, provider);
  return buildWearableInsight(clientId, provider);
}

async function disconnectWearableProviderForClient(
  clientId: string,
  provider: WearableProvider
): Promise<WearableClientInsight> {
  rejectGarmin(provider);
  await delay(240);
  const client = getClientById(clientId);
  if (!client) {
    throw new Error("Client account not found.");
  }
  const connection = getWearableConnection(clientId, provider);
  if (connection) {
    connection.status = "disconnected";
    connection.lastSyncedAt = nowIso();
  }
  return buildWearableInsight(clientId, provider);
}

async function beginWearableCloudConnection(
  clientId: string,
  provider: WearableProvider,
  redirectUri: string
): Promise<WearableCloudConnectionSession> {
  rejectGarmin(provider);
  await delay(180);
  const client = getClientById(clientId);
  if (!client) {
    throw new Error("Client account not found.");
  }

  const providerDefinition = getWearableProviderDefinition(provider);
  if (!providerDefinition) {
    throw new Error("Wearable provider is not supported.");
  }

  if (providerDefinition.connectionMode !== "oauth_cloud") {
    throw new Error(`${providerDefinition.label} does not use a cloud OAuth flow.`);
  }

  const scopesByProvider: Record<Extract<WearableProvider, "garmin" | "oura">, string[]> = {
    garmin: ["activity_api", "health_api", "training_api", "courses_api"],
    oura: ["daily", "heartrate", "workout", "spo2"],
  };

  const authUrlByProvider: Record<Extract<WearableProvider, "garmin" | "oura">, string> = {
    garmin: "https://connect.garmin.com/oauthConfirm",
    oura: "https://cloud.ouraring.com/oauth/authorize",
  };

  const cloudProvider = provider as Extract<WearableProvider, "garmin" | "oura">;
  const scopes = scopesByProvider[cloudProvider] ?? ["cloud_oauth"];
  const baseAuthUrl = authUrlByProvider[cloudProvider];
  const authorizationUrl = baseAuthUrl
    ? `${baseAuthUrl}?provider=${provider}`
    : undefined;

  return {
    provider,
    redirectUri,
    state: makeId("wearable-oauth-state"),
    expiresAt: addDaysIso(nowIso(), 1),
    scopes,
    authorizationUrl:
      providerDefinition.availabilityStatus === "live"
        ? authorizationUrl
        : undefined,
  };
}

async function completeWearableCloudConnection(
  clientId: string,
  provider: WearableProvider,
  input: WearableCloudConnectionCallbackInput
): Promise<WearableCloudConnectionResult> {
  rejectGarmin(provider);
  await delay(220);
  const providerDefinition = getWearableProviderDefinition(provider);
  if (!providerDefinition) {
    throw new Error("Wearable provider is not supported.");
  }

  if (input.error) {
    return {
      provider,
      status: "requires_backend",
      message: input.errorDescription ?? `${providerDefinition.label} authorization was not completed.`,
    };
  }

  if (providerDefinition.availabilityStatus !== "live") {
    return {
      provider,
      status: "pending_partner_review",
      message:
        `${providerDefinition.label} is wired as a cloud provider in IMULAB, but the live backend flow is still blocked on partner approval and production review.`,
    };
  }

  const insight = await connectWearableProviderForClient(
    clientId,
    provider,
    input.code ? `${provider}-oauth-user` : undefined
  );
  return {
    provider,
    status: "connected",
    message: `${providerDefinition.label} connected.`,
    insight,
  };
}

async function getWearableSyncStatusesForClient(clientId: string): Promise<WearableSyncStatus[]> {
  await delay(120);
  const client = getClientById(clientId);
  if (!client) {
    throw new Error("Client account not found.");
  }

  return clone(
    wearableProviderCatalog.map((providerDefinition) => {
      if (providerDefinition.provider === "garmin") {
        return enforceWearableSync({ clientId, provider: "garmin", state: "degraded", notificationMode: "ping" });
      }
      const connection = getWearableConnection(clientId, providerDefinition.provider);
      const featureFlag = getWearableProviderFlag(providerDefinition.provider);
      if (!connection || connection.status !== "connected") {
        return {
          clientId,
          provider: providerDefinition.provider,
          state:
            providerDefinition.availabilityStatus === "live"
              ? "idle"
              : featureFlag?.state === "pilot"
                ? "queued"
                : "idle",
          notificationMode:
            providerDefinition.connectionMode === "native_permissions" ? "native" : "ping",
        };
      }

      return {
        clientId,
        provider: providerDefinition.provider,
        state: "healthy",
        notificationMode:
          providerDefinition.connectionMode === "native_permissions" ? "native" : "ping",
        lastEventAt: connection.lastSyncedAt,
        lastSuccessAt: connection.lastSyncedAt,
      };
    })
  );
}

function rollingAverage(numbers: Array<number | undefined>): number | undefined {
  const valid = numbers.filter((value): value is number => typeof value === "number");
  if (!valid.length) return undefined;
  return Number((valid.reduce((sum, current) => sum + current, 0) / valid.length).toFixed(1));
}

async function getWearableAdminSnapshots(): Promise<WearableAdminClientSnapshot[]> {
  await delay(150);
  const snapshots = users
    .filter((entry) => entry.role === "client")
    .filter((entry) => resolveWearableProvider(entry.id) !== "garmin")
    .map<WearableAdminClientSnapshot>((client) => {
      const provider = resolveWearableProvider(client.id);
      const providerDefinition = getWearableProviderDefinition(provider);
      const connection = getWearableConnection(client.id, provider);
      const recentMetrics = getWearableMetrics(client.id, provider).slice(0, 7);
      const partner = client.linkedPartnerId ? getPartnerById(client.linkedPartnerId) : undefined;

      return {
        clientId: client.id,
        clientName: client.name,
        provider,
        providerDefinition: providerDefinition ? clone(providerDefinition) : undefined,
        status: connection?.status ?? "disconnected",
        linkedPartnerName: partner?.name,
        connectedAt: connection?.connectedAt,
        lastSyncedAt: connection?.lastSyncedAt,
        avgSleepHours7d: rollingAverage(recentMetrics.map((entry) => entry.sleepHours)),
        avgRestingHr7d: rollingAverage(recentMetrics.map((entry) => entry.restingHr)),
        avgHrv7d: rollingAverage(recentMetrics.map((entry) => entry.hrv)),
        avgSteps7d: rollingAverage(recentMetrics.map((entry) => entry.steps)),
        totalWorkoutMinutes7d: Number(
          recentMetrics
            .reduce((sum, entry) => sum + (entry.workoutMinutes ?? 0), 0)
            .toFixed(0)
        ),
        latestOxygenSaturation: recentMetrics[0]?.oxygenSaturation,
      };
    })
    .sort((a, b) => {
      if (a.status === b.status) return a.clientName.localeCompare(b.clientName);
      return a.status === "connected" ? -1 : 1;
    });

  return clone(snapshots);
}

function getClientAiSummary(
  clientId: string,
  payload: { period?: string; metrics?: unknown }
): Promise<{ summary: string }> {
  const period = payload.period ?? "recent weeks";
  return Promise.resolve({
    summary: `This is a mock summary of your blood results and wearable context over the ${period}. In the live app, James will use your actual markers, goals, and activity context to provide a fuller explanation.`,
  });
}

function getClientAiRecommendations(
  clientId: string,
  payload: { period?: string; metrics?: unknown }
): Promise<{ recommendations: string }> {
  const period = payload.period ?? "recent weeks";
  return Promise.resolve({
    recommendations:
      `These are mock lifestyle pointers based on your ${period}. In the live app, James will translate your markers and wearable data into training, recovery and nutrition actions to discuss with your clinician.`,
  });
}

function getClientAiQaAnswer(
  clientId: string,
  payload: { metrics?: unknown; question: string }
): Promise<{ answer: string }> {
  const q = payload.question?.trim();
  const safeQuestion = q ? `about “${q}”` : "about your blood results and wearable context";
  return Promise.resolve({
    answer:
      `This is a mock James reply ${safeQuestion}. In the live IMULAB app, James will use your actual markers, symptoms, goals and wearable trends to give you a clearer explanation to review alongside your healthcare professional.`,
  });
}

export function createMockBackend(): BackendContract {
  return {
    authenticate,
    getUserByEmail,
    getPanelsByClientId,
    getPanelById,
    getPanelForClientById,
    getPanelForPartnerById,
    getPanelsForPartnerClient,
    getPanels,
    getUsersByRole,
    updateUserProfilePhoto,
    linkClientToPartnerByIds,
    linkClientToPartner,
    assignClientToPartner,
    getClientsByPartnerId,
    getPartnerClientInvites,
    createPartnerClientInvite,
    getPartnerMetrics,
    createPanelForClient,
    getProductsCatalog,
    getCarePlansForClient,
    getCarePlansForPartnerClient,
    createAutoCarePlanDraft,
    rebuildCarePlanDraftWithAi,
    updatePartnerCarePlanDraft,
    sendCarePlanToClient,
    respondToCarePlan,
    purchaseCarePlanProducts,
    getProductOrdersForClient,
    getProductOrdersForPartnerClient,
    getPartnerCommissionSummary,
    getPartnerCommissionLedger,
    getAdminCommissionLedger,
    markCommissionsPaid,
    getPartnerCoachWorkspace,
    updatePartnerCoachProfile,
    updatePartnerPayoutBankDetails,
    getPartnerNotifications,
    markPartnerNotificationsRead,
    sendAdminEmailBroadcast,
    getAdminEmailBroadcasts,
    getPartnerDirectoryProfile,
    preparePartnerDirectoryProfile,
    getWebsiteDirectoryExport,
    updatePartnerSubscriptionPlan,
    getDataSharingConsent,
    upsertDataSharingConsent,
    revokeDataSharingConsent,
    sharePanelWithPartner,
    getAuditEventsForClient,
    getAuditEventsForPartnerClient,
    logOnboardingPolicyAcceptance,
    getWearableProviders,
    getWearableProviderFlags,
    getWearableInsightForClient,
    connectWearableProviderForClient,
    disconnectWearableProviderForClient,
    beginWearableCloudConnection,
    completeWearableCloudConnection,
    getWearableSyncStatusesForClient,
    getWearableAdminSnapshots,
    getClientAiSummary,
    getClientAiRecommendations,
    getClientAiQaAnswer,
  };
}
