import { createAuthenticatedClient } from "../lib/authenticatedClient";
import { apiOrigin, backendRuntimeMode } from "./backend";
import { createProfileApi } from "./profileApi";
import { createServerProfileStore } from "./serverProfile";
import { createSessionApi } from "./sessionApi";
import { getSessionEpoch, getSessionToken, notifyUnauthorized, refreshSessionToken } from "./sessionToken";

// Expo inlines these only when written as literal property reads.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

/**
 * server: provider sign-in plus the IMULAB application session and server-saved profile.
 * legacy: explicit demo backends only. unconfigured: production without provider settings; sign-in is refused,
 * never routed to a demo or legacy path.
 */
export type ServerSessionMode = "server" | "legacy" | "unconfigured";

export const serverSessionMode: ServerSessionMode =
  apiOrigin && supabaseUrl && supabaseAnonKey ? "server" : backendRuntimeMode === "production" ? "unconfigured" : "legacy";

export const sessionApi = serverSessionMode === "server"
  ? createSessionApi({ apiBaseUrl: apiOrigin as string, supabaseUrl, supabaseAnonKey })
  : null;

export const serverProfileStore = createServerProfileStore(createProfileApi(
  serverSessionMode === "server"
    ? createAuthenticatedClient({ baseUrl: apiOrigin as string, getToken: getSessionToken, onUnauthorized: notifyUnauthorized, refresh: refreshSessionToken, getEpoch: getSessionEpoch })
    : { request: async () => { throw new Error("Server profile is not enabled."); } }
), { getEpoch: getSessionEpoch });
