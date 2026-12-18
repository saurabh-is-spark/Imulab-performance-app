import * as SecureStore from "expo-secure-store";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Platform } from "react-native";
import { authenticateUser } from "../services/api";
import {
  clearClientOnboardingProfile,
  clearOnboardingCompletionCache,
} from "../services/clientOnboarding";
import { seedSkipClientOnboardingIfNeeded } from "../services/skipClientOnboarding";
import { clearRegenerableUserCaches } from "../services/deviceCaches";
import { serverSessionMode, sessionApi } from "../services/serverSession";
import { createSessionRenewal } from "../services/sessionRenewal";
import {
  advanceSessionEpoch,
  getSessionEpoch,
  setSessionRefresher,
  setSessionToken,
  setUnauthorizedHandler,
} from "../services/sessionToken";
import type { AuthSession } from "../services/contracts";
import type { Role, SessionUser, User } from "../lib/types";

const SERVER_ROLES: readonly string[] = ["admin", "partner", "client"];

const TOKEN_KEY = "imulab_token";
const USER_KEY = "imulab_user";
const SESSION_HINT_KEY = "imulab_session_hint";
const REFRESH_KEY = "imulab_refresh_token";

const SECURE_AUTH_OPTIONS: SecureStore.SecureStoreOptions =
  Platform.OS === "ios" || Platform.OS === "android"
    ? {
        requireAuthentication: true,
        authenticationPrompt: "Unlock IMULAB with Face ID or your device passcode",
      }
    : {};

export type SignInResult =
  | { ok: true }
  | { ok: false; reason: "invalid_credentials" }
  | { ok: false; reason: "unavailable"; detail?: string };

type AuthContextType = {
  user: SessionUser | null;
  token: string | null;
  isBootstrapping: boolean;
  hasStoredSession: boolean;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  unlockStoredSession: () => Promise<boolean>;
  updateSessionUser: (updates: Partial<SessionUser>) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function toSessionUser(rawUser: User | SessionUser): SessionUser {
  const { password: _password, ...safeUser } = rawUser as User;
  return safeUser;
}

async function readStoredSession(): Promise<{ token: string; user: SessionUser; refreshToken: string | null } | null> {
  try {
    const [storedToken, storedUser, storedRefresh] = await Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY, SECURE_AUTH_OPTIONS),
      SecureStore.getItemAsync(USER_KEY, SECURE_AUTH_OPTIONS),
      SecureStore.getItemAsync(REFRESH_KEY, SECURE_AUTH_OPTIONS).catch(() => null),
    ]);

    if (!storedToken || !storedUser) return null;

    const parsedUser = JSON.parse(storedUser) as SessionUser | User;
    return { token: storedToken, user: toSessionUser(parsedUser), refreshToken: storedRefresh };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [hasStoredSession, setHasStoredSession] = useState(false);
  const userRef = useRef<SessionUser | null>(null);
  const tokenRef = useRef<string | null>(null);
  // The provider refresh token lives only here and in secure storage; it is cleared when the app locks.
  const refreshRef = useRef<string | null>(null);
  const persistedRef = useRef(false);
  // Kept across a lock so sign-out and account switches still know whose device caches to clear. Id only.
  const lastUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    userRef.current = user;
    tokenRef.current = token;
    // Transport reads the current credential from here; a locked or signed-out app holds none.
    setSessionToken(token);
  }, [token, user]);

  useEffect(() => {
    persistedRef.current = hasStoredSession;
  }, [hasStoredSession]);

  useEffect(() => {
    // A 401 from any protected call ends the session locally; the server already rejected the token.
    setUnauthorizedHandler(() => endSession(false));
    // Renewal is shared by concurrent callers. The rotated refresh token is stored before the new access
    // token is used, because the provider invalidates the old one.
    setSessionRefresher(createSessionRenewal({
      refresh: async (refreshToken) => (sessionApi ? sessionApi.refresh(refreshToken) : "unavailable"),
      getRefreshToken: () => refreshRef.current,
      getEpoch: getSessionEpoch,
      accept: async (accessToken, refreshToken) => {
        refreshRef.current = refreshToken;
        if (persistedRef.current) {
          try {
            await Promise.all([
              SecureStore.setItemAsync(REFRESH_KEY, refreshToken, SECURE_AUTH_OPTIONS),
              SecureStore.setItemAsync(TOKEN_KEY, accessToken, SECURE_AUTH_OPTIONS),
            ]);
          } catch {
            // The old stored refresh token is now invalid. Keep this session in memory only and stop offering
            // a stored session, so the next launch asks for sign-in instead of failing on a dead token.
            persistedRef.current = false;
            setHasStoredSession(false);
            await Promise.all([
              SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {}),
              SecureStore.deleteItemAsync(REFRESH_KEY).catch(() => {}),
              SecureStore.deleteItemAsync(SESSION_HINT_KEY).catch(() => {}),
            ]);
          }
        }
        tokenRef.current = accessToken;
        setSessionToken(accessToken);
        setToken(accessToken);
      },
    }));
    return () => {
      setUnauthorizedHandler(null);
      setSessionRefresher(null);
    };
  }, []);

  useEffect(() => {
    async function bootstrap() {
      try {
        const sessionHint = await SecureStore.getItemAsync(SESSION_HINT_KEY);
        const hasHint = sessionHint === "1";
        setHasStoredSession(hasHint);

        if (!hasHint) return;

        const restored = await readStoredSession();
        if (!restored) return;

        advanceSessionEpoch();
        refreshRef.current = restored.refreshToken;
        lastUserIdRef.current = restored.user.id;
        setToken(restored.token);
        setUser(restored.user);
        try {
          await seedSkipClientOnboardingIfNeeded(restored.user);
        } catch (e) {
          console.warn("[auth] skip onboarding seed (restore):", e);
        }
      } catch (error) {
        console.log("Auth bootstrap error:", error);
      } finally {
        setIsBootstrapping(false);
      }
    }

    bootstrap();
  }, []);

  useEffect(() => {
    // Native-only: lock session when app backgrounds (Face ID / passcode flow on return).
    // On web, AppState flips away from "active" on tab blur; clearing here would log users out immediately after sign-in.
    if (Platform.OS === "web") {
      return;
    }

    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active" && token && user) {
        advanceSessionEpoch();
        refreshRef.current = null;
        setToken(null);
        setUser(null);
      }
    });

    return () => sub.remove();
  }, [token, user]);

  async function unlockStoredSession(): Promise<boolean> {
    const restored = await readStoredSession();
    if (!restored) return false;
    advanceSessionEpoch();
    refreshRef.current = restored.refreshToken;
    lastUserIdRef.current = restored.user.id;
    setToken(restored.token);
    setUser(restored.user);
    setHasStoredSession(true);
    return true;
  }

  async function signIn(email: string, password: string): Promise<SignInResult> {
    try {
      if (serverSessionMode === "unconfigured" || (serverSessionMode === "server" && !sessionApi)) {
        return { ok: false, reason: "unavailable", detail: "Sign-in is not configured." };
      }
      let session: AuthSession | null;
      let refreshToken: string | null = null;
      if (serverSessionMode === "server" && sessionApi) {
        const outcome = await sessionApi.signIn(email.trim(), password);
        if (!outcome.ok) return { ok: false, reason: outcome.reason };
        if (!SERVER_ROLES.includes(outcome.user.role)) return { ok: false, reason: "unavailable" };
        refreshToken = outcome.refreshToken;
        session = {
          token: outcome.accessToken,
          user: { id: outcome.user.id, name: outcome.user.displayName || email.trim(), email: email.trim(), role: outcome.user.role as Role },
        };
      } else {
        session = await authenticateUser(email, password);
      }
      if (!session) return { ok: false, reason: "invalid_credentials" };
      // A new sign-in never inherits another account's in-memory profile state or device caches.
      clearOnboardingCompletionCache();
      const previousUserId = lastUserIdRef.current;
      if (serverSessionMode === "server" && previousUserId && previousUserId !== session.user.id) {
        await clearClientOnboardingProfile(previousUserId).catch(() => {});
        await clearRegenerableUserCaches(previousUserId);
      }

      let persistedWithSecureAuth = false;
      try {
        await Promise.all([
          SecureStore.setItemAsync(TOKEN_KEY, session.token, SECURE_AUTH_OPTIONS),
          SecureStore.setItemAsync(USER_KEY, JSON.stringify(session.user), SECURE_AUTH_OPTIONS),
          refreshToken
            ? SecureStore.setItemAsync(REFRESH_KEY, refreshToken, SECURE_AUTH_OPTIONS)
            : SecureStore.deleteItemAsync(REFRESH_KEY).catch(() => {}),
        ]);
        persistedWithSecureAuth = true;
      } catch {
        await Promise.all([
          SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {}),
          SecureStore.deleteItemAsync(USER_KEY).catch(() => {}),
        ]);
      }

      try {
        await SecureStore.setItemAsync(SESSION_HINT_KEY, persistedWithSecureAuth ? "1" : "0");
      } catch {
        // Hint is optional; failing here must not block an in-memory session.
      }

      advanceSessionEpoch();
      refreshRef.current = refreshToken;
      persistedRef.current = persistedWithSecureAuth;
      lastUserIdRef.current = session.user.id;
      setSessionToken(session.token);
      tokenRef.current = session.token;
      setUser(session.user);
      setToken(session.token);
      setHasStoredSession(persistedWithSecureAuth);

      try {
        await seedSkipClientOnboardingIfNeeded(session.user);
      } catch (e) {
        console.warn("[auth] skip onboarding seed (sign-in):", e);
      }

      return { ok: true };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.warn("[IMULAB] signIn unavailable:", detail);
      return { ok: false, reason: "unavailable", detail };
    }
  }

  async function updateSessionUser(updates: Partial<SessionUser>) {
    if (!user) return;
    const nextUser: SessionUser = { ...user, ...updates };
    setUser(nextUser);

    if (!token || !hasStoredSession) return;

    try {
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(nextUser), SECURE_AUTH_OPTIONS);
    } catch {
      // Keep in-memory state even if secure persistence fails.
    }
  }

  /**
   * Ends the session. `remote` revokes it on the server first (best effort); local state is cleared either
   * way. In server mode the saved profile lives on the server, so this device's copy is removed too.
   */
  async function endSession(remote: boolean) {
    const endingUserId = userRef.current?.id ?? lastUserIdRef.current;
    const endingToken = tokenRef.current;
    // Anything still in flight now belongs to a finished session and cannot be retried or renewed.
    advanceSessionEpoch();
    setSessionToken(null);
    refreshRef.current = null;
    lastUserIdRef.current = null;
    if (remote && serverSessionMode === "server" && sessionApi && endingToken) {
      await sessionApi.signOut(endingToken);
    }
    clearOnboardingCompletionCache();
    if (serverSessionMode === "server" && endingUserId) {
      await clearClientOnboardingProfile(endingUserId).catch(() => {});
      await clearRegenerableUserCaches(endingUserId);
    }
    await Promise.all([
      SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {}),
      SecureStore.deleteItemAsync(USER_KEY).catch(() => {}),
      SecureStore.deleteItemAsync(SESSION_HINT_KEY).catch(() => {}),
      SecureStore.deleteItemAsync(REFRESH_KEY).catch(() => {}),
    ]);
    setUser(null);
    setToken(null);
    setHasStoredSession(false);
  }

  function signOut() {
    return endSession(true);
  }

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      token,
      isBootstrapping,
      hasStoredSession,
      signIn,
      unlockStoredSession,
      updateSessionUser,
      signOut,
    }),
    [hasStoredSession, isBootstrapping, token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
