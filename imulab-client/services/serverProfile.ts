// FE-03: server profile read/save with a short in-memory cache and version tracking.
// The server is the authority; this cache is never persisted and is cleared on sign-out.

import { toServerProfile, type SavedProfile } from "./profileApi";

type ProfileApi = {
  read(): Promise<SavedProfile>;
  save(expectedVersion: number, local: Record<string, unknown>, idempotencyKey?: string): Promise<SavedProfile>;
};

/** A random UUID v4. Uses the platform source when present; the key only needs to be unique, not secret. */
export function newIdempotencyKey(): string {
  const platform = (globalThis as { crypto?: { randomUUID?: () => string; getRandomValues?: (bytes: Uint8Array) => Uint8Array } }).crypto;
  if (typeof platform?.randomUUID === "function") return platform.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof platform?.getRandomValues === "function") platform.getRandomValues(bytes);
  else for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createServerProfileStore(
  api: ProfileApi,
  options: { now?: () => number; ttlMs?: number; newKey?: () => string; getEpoch?: () => number } = {}
) {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? 15000;
  const newKey = options.newKey ?? newIdempotencyKey;
  let cached: { clientId: string; at: number; saved: SavedProfile } | null = null;
  // A save whose outcome is unknown (network loss, timeout, 5xx). Retrying the same content reuses its
  // key and version, so the server returns the original result instead of applying it twice.
  let pending: { clientId: string; expectedVersion: number; content: string; key: string } | null = null;

  // A request remembers when it began. If the session changed or the store was cleared (sign-out) since,
  // its result is returned to the caller but never kept.
  let generation = 0;
  const stamp = () => ({ epoch: options.getEpoch?.(), generation });
  const unchanged = (since: { epoch: number | undefined; generation: number }) =>
    since.epoch === options.getEpoch?.() && since.generation === generation;
  const remember = (clientId: string, saved: SavedProfile, since: { epoch: number | undefined; generation: number }) => {
    if (unchanged(since)) cached = { clientId, at: now(), saved };
    return saved;
  };

  return Object.freeze({
    async read(clientId: string): Promise<SavedProfile> {
      if (cached && cached.clientId === clientId && now() - cached.at < ttlMs) return cached.saved;
      cached = null;
      const since = stamp();
      return remember(clientId, await api.read(), since);
    },
    /** Saves against the last known version. A conflict clears the cache and surfaces; it never overwrites. */
    async save(clientId: string, local: Record<string, unknown>): Promise<SavedProfile> {
      const since = stamp();
      const content = JSON.stringify(toServerProfile(local));
      const retry = pending && pending.clientId === clientId && pending.content === content ? pending : null;
      let attempt = retry;
      if (!attempt) {
        pending = null;
        const known = cached && cached.clientId === clientId ? cached.saved : await api.read();
        attempt = { clientId, expectedVersion: known.version, content, key: newKey() };
      }
      try {
        const saved = remember(clientId, await api.save(attempt.expectedVersion, local, attempt.key), since);
        if (unchanged(since)) pending = null;
        return saved;
      } catch (error) {
        if (unchanged(since)) {
          cached = null;
          pending = (error as { code?: string })?.code === "UNAVAILABLE" ? attempt : null;
        }
        throw error;
      }
    },
    clear(): void {
      generation += 1;
      cached = null;
      pending = null;
    },
  });
}

/** The fields the server stores, taken from a local profile (everything else stays on the device). */
export function toServerProfileFields(local: Record<string, unknown>): Record<string, unknown> {
  return toServerProfile(local) as unknown as Record<string, unknown>;
}

const LOCAL_ONLY_FIELDS = ["femaleHealth", "healthScreening", "wearablePreferences"] as const;

/**
 * Builds the local profile shape from a saved server profile. Server fields come only from the server;
 * the local-only sections are carried over. The server record exists only after the final onboarding
 * save, so its presence marks completion and its time is the completion time.
 */
export function localFromServer(saved: SavedProfile, local: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!saved.profile) {
    if (!local) return null;
    return { ...local, completedAt: undefined };
  }
  const carried: Record<string, unknown> = {};
  for (const field of LOCAL_ONLY_FIELDS) if (local?.[field] !== undefined) carried[field] = local[field];
  return { ...carried, ...saved.profile, createdAt: local?.createdAt ?? saved.updatedAt ?? undefined,
    updatedAt: saved.updatedAt ?? undefined, completedAt: saved.updatedAt ?? undefined };
}
