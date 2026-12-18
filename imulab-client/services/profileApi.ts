import { ClientRequestError } from "../lib/authenticatedClient";

// FE-03 groundwork: server-saved athlete profile over the authenticated client.
// Only the fields the server accepts are sent; identity and timestamps are never client-supplied.

export type ServerProfile = {
  dateOfBirthIso?: string;
  biologicalSex?: string;
  heightCm?: number;
  weightKg?: number;
  primarySport?: string;
  trainingPhase?: string;
  dietStyle?: string;
  dietStyleOther?: string;
  trainingDaysPerWeek?: number;
  sessionMinutes?: number;
  goals: string[];
  goalNotesOther?: string;
  mainIssues: string[];
  issuesFreeText?: string;
  notes?: string;
};

export type SavedProfile = { version: number; profile: ServerProfile | null; updatedAt: string | null };

type Requester = { request<T>(path: string, init?: { method?: "GET" | "POST" | "PUT"; body?: unknown }): Promise<T> };

const OPTIONAL_FIELDS = ["dateOfBirthIso", "biologicalSex", "heightCm", "weightKg", "primarySport", "trainingPhase",
  "dietStyle", "dietStyleOther", "trainingDaysPerWeek", "sessionMinutes", "goalNotesOther", "issuesFreeText", "notes"] as const;

/**
 * Projects a local onboarding profile to the server allowlist. femaleHealth, wearablePreferences, the
 * deprecated age, clientId and all timestamps are dropped: they have no server contract yet.
 */
export function toServerProfile(local: Record<string, unknown>): ServerProfile {
  const out: Record<string, unknown> = {
    goals: Array.isArray(local.goals) ? [...local.goals] : [],
    mainIssues: Array.isArray(local.mainIssues) ? [...local.mainIssues] : [],
  };
  for (const field of OPTIONAL_FIELDS) {
    if (local[field] !== undefined && local[field] !== null) out[field] = local[field];
  }
  return out as ServerProfile;
}

function isSaved(value: unknown): value is SavedProfile {
  const v = value as Partial<SavedProfile> | null;
  return !!v && typeof v === "object" && Number.isSafeInteger(v.version) && (v.version as number) >= 0 &&
    (v.profile === null || (typeof v.profile === "object" && v.profile !== null && !Array.isArray(v.profile))) &&
    (v.updatedAt === null || typeof v.updatedAt === "string");
}

export function createProfileApi(client: Requester) {
  async function checked(promise: Promise<unknown>): Promise<SavedProfile> {
    const value = await promise;
    if (!isSaved(value)) throw new ClientRequestError("UNAVAILABLE", 200);
    return { version: value.version, profile: value.profile, updatedAt: value.updatedAt };
  }
  return Object.freeze({
    read: () => checked(client.request("/profile")),
    /**
     * expectedVersion 0 means no profile is saved yet. A 409 surfaces as a CONFLICT error: reload, never overwrite.
     * idempotencyKey (one UUID per logical save) makes a retry of an ambiguous save safe.
     */
    save: (expectedVersion: number, local: Record<string, unknown>, idempotencyKey?: string) =>
      checked(client.request("/profile", { method: "PUT", body: {
        expectedVersion, profile: toServerProfile(local), ...(idempotencyKey ? { idempotencyKey } : {}),
      } })),
  });
}
