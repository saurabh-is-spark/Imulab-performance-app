// FE-02 groundwork: provider sign-in, application session activation and logout.
// Supabase project URL and public anon key come from build configuration, never from source.

import { TOKEN_PATTERN, createAuthenticatedClient } from "../lib/authenticatedClient";

export type SessionUserView = { id: string; role: string; displayName: string; capabilities: string[] };
const REFRESH_PATTERN = /^[A-Za-z0-9._-]{1,512}$/;

export type SignInOutcome =
  | { ok: true; accessToken: string; refreshToken: string | null; user: SessionUserView; expiresAt: string }
  | { ok: false; reason: "invalid_credentials" | "unavailable" };

export type SessionApiOptions = {
  apiBaseUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export function createSessionApi(options: SessionApiOptions) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const supabaseUrl = options.supabaseUrl.trim().replace(/\/+$/, "");
  if (!/^https:\/\/[^/\s\\?#@]+$/.test(supabaseUrl) || !options.supabaseAnonKey.trim()) throw new TypeError("Invalid provider configuration.");
  const timeoutMs = options.timeoutMs ?? 8000;

  type Grant = { accessToken: string; refreshToken: string | null };

  async function providerToken(grant: "password" | "refresh_token", body: Record<string, string>): Promise<Grant | "invalid" | "unavailable"> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(`${supabaseUrl}/auth/v1/token?grant_type=${grant}`, {
        method: "POST",
        headers: { apikey: options.supabaseAnonKey, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        redirect: "error",
        cache: "no-store",
        signal: controller.signal,
      });
      if (response.status === 400 || response.status === 401 || response.status === 403 || response.status === 422) return "invalid";
      if (!response.ok) return "unavailable";
      const payload = await response.json();
      const accessToken = payload?.access_token;
      if (typeof accessToken !== "string" || !TOKEN_PATTERN.test(accessToken)) return "unavailable";
      const refreshToken = payload?.refresh_token;
      return { accessToken, refreshToken: typeof refreshToken === "string" && REFRESH_PATTERN.test(refreshToken) ? refreshToken : null };
    } catch {
      return "unavailable";
    } finally {
      clearTimeout(timer);
    }
  }

  function apiFor(token: string, onUnauthorized?: () => void) {
    return createAuthenticatedClient({ baseUrl: options.apiBaseUrl, getToken: () => token, onUnauthorized, fetchImpl, timeoutMs });
  }

  return Object.freeze({
    /** Provider password sign-in, then server-side session activation. No token is stored or logged here. */
    async signIn(email: string, password: string): Promise<SignInOutcome> {
      const granted = await providerToken("password", { email, password });
      if (granted === "invalid") return { ok: false, reason: "invalid_credentials" };
      if (granted === "unavailable") return { ok: false, reason: "unavailable" };
      const token = granted.accessToken;
      try {
        const result = await apiFor(token).request<{ user: SessionUserView; expiresAt: string }>("/auth/session", { method: "POST", body: {} });
        if (typeof result?.user?.id !== "string" || typeof result.expiresAt !== "string") return { ok: false, reason: "unavailable" };
        return { ok: true, accessToken: token, refreshToken: granted.refreshToken, user: result.user, expiresAt: result.expiresAt };
      } catch (error) {
        const denied = (error as { code?: string })?.code;
        return { ok: false, reason: denied === "ACCESS_DENIED" || denied === "SESSION_EXPIRED" ? "invalid_credentials" : "unavailable" };
      }
    },
    /**
     * Renews the access token. `invalid` means the refresh token was rejected (the session is over);
     * `unavailable` means try again later and keep the session. The rotated refresh token must be stored
     * before the new access token is used.
     */
    async refresh(refreshToken: string): Promise<(Grant & { refreshToken: string }) | "invalid" | "unavailable"> {
      if (!REFRESH_PATTERN.test(refreshToken)) return "invalid";
      const granted = await providerToken("refresh_token", { refresh_token: refreshToken });
      if (typeof granted === "string") return granted;
      return granted.refreshToken ? { accessToken: granted.accessToken, refreshToken: granted.refreshToken } : "unavailable";
    },
    /** Revokes the server session. Callers must clear local state whether or not this succeeds. */
    async signOut(token: string): Promise<boolean> {
      try {
        await apiFor(token).request("/auth/logout", { method: "POST", body: {} });
        return true;
      } catch {
        return false;
      }
    },
  });
}
