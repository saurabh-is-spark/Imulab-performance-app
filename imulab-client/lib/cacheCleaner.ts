// Runs every cache clearer even if one fails, and reports names only (never errors or user data).

export type CacheClearer = (userId: string) => Promise<void>;

export function createCacheCleaner(clearers: Record<string, CacheClearer>) {
  return async function clearAll(userId: string): Promise<{ failed: string[] }> {
    const names = Object.keys(clearers);
    const results = await Promise.allSettled(names.map(async (name) => clearers[name](userId)));
    return { failed: names.filter((_, index) => results[index].status === "rejected") };
  };
}
