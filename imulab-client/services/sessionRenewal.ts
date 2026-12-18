// Renews the access token for the current session only. Dependency-free so it can be checked under Node.

type RenewalOutcome = { accessToken: string; refreshToken: string } | "invalid" | "unavailable";

export type SessionRenewalDeps = {
  refresh: (refreshToken: string) => Promise<RenewalOutcome>;
  getRefreshToken: () => string | null;
  getEpoch: () => number;
  /** Stores the rotated refresh token and the new access token, then makes the new token current. */
  accept: (accessToken: string, refreshToken: string) => Promise<void>;
};

/**
 * Resolves a new access token, null when the refresh token was rejected (the session is over), and rejects
 * when renewal could not be completed. If the session changes while renewing (sign-out, lock, another
 * account) nothing is stored and it rejects, so a late result can never revive or replace a session.
 */
export function createSessionRenewal(deps: SessionRenewalDeps): () => Promise<string | null> {
  return async () => {
    const stored = deps.getRefreshToken();
    if (!stored) return null;
    const epoch = deps.getEpoch();
    const outcome = await deps.refresh(stored);
    if (epoch !== deps.getEpoch()) throw new Error("The session changed while renewing.");
    if (outcome === "unavailable") throw new Error("Session renewal is unavailable.");
    if (outcome === "invalid") return null;
    await deps.accept(outcome.accessToken, outcome.refreshToken);
    if (epoch !== deps.getEpoch()) throw new Error("The session changed while renewing.");
    return outcome.accessToken;
  };
}
