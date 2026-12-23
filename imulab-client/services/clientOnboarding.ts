import * as SecureStore from "expo-secure-store";
import type {
  ClientOnboardingProfile,
  ClientWearableProvider,
  ClientWearableSetupTiming,
} from "../lib/types";
import { healthQuestionsFor, sanitizeHealthScreening } from "../lib/healthScreening";
import { profileLimitProblems } from "../lib/profileLimits";
import { localFromServer, toServerProfileFields } from "./serverProfile";
import { serverProfileStore, serverSessionMode } from "./serverSession";

const ONBOARDING_KEY_PREFIX = "imulab_client_onboarding_v1";
const ONBOARDING_PREVIEW_FLAG_PREFIX = "imulab_client_onboarding_preview_v1";

/** In-session flag after a successful mark-complete save (helps if storage read lags briefly). */
const onboardingCompleteCache = new Map<string, boolean>();
const memoryStore = new Map<string, string>();

function webStorageGet(key: string): string | null {
  try {
    if (typeof globalThis.localStorage === "undefined") return null;
    return globalThis.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function webStorageSet(key: string, value: string): boolean {
  try {
    if (typeof globalThis.localStorage === "undefined") return false;
    globalThis.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function webStorageRemove(key: string): void {
  try {
    if (typeof globalThis.localStorage === "undefined") return;
    globalThis.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/** Align cache keys with storage keys when `user.id` is number vs string from JSON APIs. */
function onboardingCacheKey(clientId: unknown): string {
  return toSafeKeySegment(clientId);
}

function toSafeKeySegment(value: unknown): string {
  const text = typeof value === "string" ? value : String(value ?? "");
  const sanitized = text.replace(/[^A-Za-z0-9._-]/g, "_").replace(/^_+|_+$/g, "");
  return sanitized.length > 0 ? sanitized : "unknown";
}

function makeStorageKey(clientId: unknown) {
  return `${ONBOARDING_KEY_PREFIX}.${toSafeKeySegment(clientId)}`;
}

function makePreviewFlagKey(clientId: unknown) {
  return `${ONBOARDING_PREVIEW_FLAG_PREFIX}.${toSafeKeySegment(clientId)}`;
}

async function getItemSafe(key: string): Promise<string | null> {
  try {
    const value = await SecureStore.getItemAsync(key);
    if (value != null) {
      memoryStore.set(key, value);
      return value;
    }
  } catch {
    // SecureStore is unavailable on some web/sim builds.
  }
  const fromWeb = webStorageGet(key);
  if (fromWeb != null) {
    memoryStore.set(key, fromWeb);
    return fromWeb;
  }
  return memoryStore.get(key) ?? null;
}

async function setItemSafe(key: string, value: string): Promise<boolean> {
  memoryStore.set(key, value);
  let persisted = webStorageSet(key, value);
  try {
    await SecureStore.setItemAsync(key, value);
    persisted = true;
  } catch {
    // Keep memory/web fallback so setup can still complete.
  }
  return persisted || memoryStore.has(key);
}

async function deleteItemSafe(key: string): Promise<void> {
  memoryStore.delete(key);
  webStorageRemove(key);
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore invalid-key or storage failures to avoid onboarding crashes.
  }
}

function toNumber(value: unknown): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  return parsed;
}

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function sanitizeWearableProviders(value: unknown): ClientWearableProvider[] {
  if (!Array.isArray(value)) return [];
  const allowedProviders = new Set<ClientWearableProvider>([
    "garmin",
    "apple_health",
    "health_connect",
  ]);
  const unique = new Set<ClientWearableProvider>();

  for (const item of value) {
    if (typeof item !== "string") continue;
    if (allowedProviders.has(item as ClientWearableProvider)) {
      unique.add(item as ClientWearableProvider);
    }
  }

  return Array.from(unique);
}

function sanitizeWearableSetupTiming(value: unknown): ClientWearableSetupTiming | undefined {
  if (value === "now" || value === "later") return value;
  return undefined;
}

function sanitizeIsoDate(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : undefined;
}

/** Age in whole years from a `YYYY-MM-DD` date (UK DOB stored as ISO). */
export function ageYearsFromDateOfBirthIso(iso: string | undefined): number | undefined {
  const normalized = sanitizeIsoDate(iso);
  if (!normalized) return undefined;
  const [y, m, d] = normalized.split("-").map(Number);
  const birth = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(birth.getTime())) return undefined;
  const today = new Date();
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 ? age : undefined;
}

function sanitizeProfile(
  clientId: string,
  value: Partial<ClientOnboardingProfile> | null | undefined
): ClientOnboardingProfile {
  const now = new Date().toISOString();
  const wearableProviders = sanitizeWearableProviders(value?.wearablePreferences?.providers);
  const connectWearables = Boolean(value?.wearablePreferences?.connectWearables);
  const wearableSetupTiming = sanitizeWearableSetupTiming(value?.wearablePreferences?.setupTiming);

  return {
    clientId,
    createdAt: value?.createdAt ?? now,
    updatedAt: value?.updatedAt ?? now,
    age: toNumber(value?.age),
    dateOfBirthIso: sanitizeIsoDate(value?.dateOfBirthIso),
    biologicalSex: value?.biologicalSex,
    heightCm: toNumber(value?.heightCm),
    weightKg: toNumber(value?.weightKg),
    femaleHealth: value?.femaleHealth
      ? {
          cyclePattern: value.femaleHealth.cyclePattern,
          averageCycleLengthDays: toNumber(value.femaleHealth.averageCycleLengthDays),
          currentCycleDay: toNumber(value.femaleHealth.currentCycleDay),
          contraceptionStatus: value.femaleHealth.contraceptionStatus,
          contraceptionDetail: value.femaleHealth.contraceptionDetail?.trim() || undefined,
          irregularCycleNotes: value.femaleHealth.irregularCycleNotes?.trim() || undefined,
          postMenopauseNotes: value.femaleHealth.postMenopauseNotes?.trim() || undefined,
          cycleSymptoms: sanitizeStringArray(value.femaleHealth.cycleSymptoms),
        }
      : undefined,
    healthScreening: sanitizeHealthScreening(
      value?.healthScreening,
      healthQuestionsFor({ biologicalSex: value?.biologicalSex, cyclePattern: value?.femaleHealth?.cyclePattern })
    ),
    primarySport: value?.primarySport,
    trainingPhase: value?.trainingPhase,
    dietStyle: value?.dietStyle,
    dietStyleOther: value?.dietStyleOther?.trim() || undefined,
    trainingDaysPerWeek: toNumber(value?.trainingDaysPerWeek),
    sessionMinutes: toNumber(value?.sessionMinutes),
    wearablePreferences:
      value?.wearablePreferences != null
        ? {
            connectWearables,
            providers: connectWearables ? wearableProviders : [],
            consentToShare: connectWearables
              ? Boolean(value.wearablePreferences.consentToShare)
              : false,
            setupTiming: connectWearables ? wearableSetupTiming : undefined,
          }
        : undefined,
    goals: sanitizeStringArray(value?.goals),
    goalNotesOther: value?.goalNotesOther?.trim() || undefined,
    mainIssues: sanitizeStringArray(value?.mainIssues),
    issuesFreeText: value?.issuesFreeText?.trim() || undefined,
    notes: value?.notes?.trim() || undefined,
    completedAt: value?.completedAt,
  };
}

async function readLocalProfile(clientId: string): Promise<ClientOnboardingProfile | null> {
  const raw = await getItemSafe(makeStorageKey(clientId));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<ClientOnboardingProfile>;
    return sanitizeProfile(clientId, parsed);
  } catch {
    await deleteItemSafe(makeStorageKey(clientId));
    return null;
  }
}

/**
 * In server mode the server is the authority: a saved server profile marks onboarding complete, and a
 * local completion with no server record is ignored. If the server cannot be reached the local copy is used.
 */
export async function getClientOnboardingProfile(
  clientId: string
): Promise<ClientOnboardingProfile | null> {
  const local = await readLocalProfile(clientId);
  if (serverSessionMode !== "server") return local;
  try {
    const merged = localFromServer(await serverProfileStore.read(clientId), local as Record<string, unknown> | null);
    return merged ? sanitizeProfile(clientId, merged as Partial<ClientOnboardingProfile>) : null;
  } catch {
    return local;
  }
}

export async function saveClientOnboardingProfile(
  clientId: string,
  updates: Partial<ClientOnboardingProfile>,
  options?: { markComplete?: boolean }
): Promise<ClientOnboardingProfile> {
  const existing = await getClientOnboardingProfile(clientId);
  const now = new Date().toISOString();
  const merged = sanitizeProfile(clientId, {
    ...(existing ?? {
      clientId,
      createdAt: now,
      updatedAt: now,
      goals: [],
      mainIssues: [],
    }),
    ...updates,
    updatedAt: now,
    completedAt: options?.markComplete
      ? now
      : updates.completedAt ?? existing?.completedAt,
    goals: updates.goals ?? existing?.goals ?? [],
    mainIssues: updates.mainIssues ?? existing?.mainIssues ?? [],
  });

  const key = makeStorageKey(clientId);
  if (serverSessionMode === "server" && options?.markComplete) {
    // Drafts stay local; completion exists only once the server has saved the profile.
    try {
      const problems = profileLimitProblems(toServerProfileFields(merged as unknown as Record<string, unknown>));
      if (problems.length > 0) throw new Error(problems.join(" "));
      await serverProfileStore.save(clientId, merged as unknown as Record<string, unknown>);
    } catch (error) {
      await setItemSafe(key, JSON.stringify({ ...merged, completedAt: undefined }));
      if ((error as { code?: string } | null)?.code === "REJECTED") {
        throw new Error("Some of your answers could not be saved. Please check them and try again.");
      }
      throw error;
    }
  }
  const ok = await setItemSafe(key, JSON.stringify(merged));
  if (!ok) {
    throw new Error(
      "Could not save your setup to secure storage. Check device storage permissions and try again."
    );
  }
  if (options?.markComplete) {
    onboardingCompleteCache.set(onboardingCacheKey(clientId), true);
  }
  return merged;
}

export function isOnboardingProfileComplete(
  profile: ClientOnboardingProfile | null
): boolean {
  if (!profile) return false;
  const fromDob = ageYearsFromDateOfBirthIso(profile.dateOfBirthIso);
  const fromLegacyAge = profile.age;
  const ageOk =
    (typeof fromDob === "number" && fromDob >= 16) ||
    (typeof fromLegacyAge === "number" && fromLegacyAge >= 16);
  if (!ageOk) return false;
  if (!profile.biologicalSex) return false;
  return Boolean(profile.completedAt);
}

export async function isClientOnboardingComplete(clientId: string): Promise<boolean> {
  const ck = onboardingCacheKey(clientId);
  if (onboardingCompleteCache.get(ck)) {
    return true;
  }
  const profile = await getClientOnboardingProfile(clientId);
  const complete = isOnboardingProfileComplete(profile);
  if (complete) {
    onboardingCompleteCache.set(ck, true);
  }
  return complete;
}

/** Synchronous gate for layout redirects so Home is not bounced back to setup. */
export function isOnboardingCompleteCached(clientId: string): boolean {
  return onboardingCompleteCache.get(onboardingCacheKey(clientId)) === true;
}

/** Clears the in-memory “setup complete” flag (e.g. on sign-out). */
export function clearOnboardingCompletionCache(): void {
  onboardingCompleteCache.clear();
  serverProfileStore.clear();
}

export async function clearClientOnboardingProfile(clientId: string): Promise<void> {
  onboardingCompleteCache.delete(onboardingCacheKey(clientId));
  await deleteItemSafe(makeStorageKey(clientId));
}

export async function setClientOnboardingPreviewFlag(
  clientId: string,
  enabled: boolean
): Promise<void> {
  const key = makePreviewFlagKey(clientId);
  if (enabled) {
    await setItemSafe(key, "1");
    return;
  }
  await deleteItemSafe(key);
}

export async function consumeClientOnboardingPreviewFlag(clientId: string): Promise<boolean> {
  const key = makePreviewFlagKey(clientId);
  const value = await getItemSafe(key);
  if (value !== "1") return false;
  await deleteItemSafe(key);
  return true;
}
