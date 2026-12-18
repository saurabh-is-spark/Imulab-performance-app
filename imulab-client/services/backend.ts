import type { AuthSession, BackendContract } from "./contracts";
import { validateClientBackend } from "../config/backendPolicy";
import { resolveApiBaseUrl } from "../lib/apiBaseUrl";
import { createHttpBackend } from "./providers/httpBackend";
import { createHybridBackend } from "./providers/hybridBackend";
import { createMockBackend } from "./providers/mockBackend";

const configuration = validateClientBackend({
  runtimeMode: process.env.EXPO_PUBLIC_IMULAB_RUNTIME_MODE,
  backendMode: process.env.EXPO_PUBLIC_IMULAB_BACKEND,
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL,
  garminBaseUrl: process.env.EXPO_PUBLIC_GARMIN_API_BASE_URL,
});

export const backendRuntimeMode = configuration.runtimeMode;

/** Validated API origin for the HTTP backend, or null for mock and hybrid. Production uses the raw validated origin. */
export const apiOrigin: string | null = configuration.backendMode === "http"
  ? (configuration.runtimeMode === "demo" ? resolveApiBaseUrl(configuration.baseUrl) : configuration.baseUrl)
  : null;

function createBackend(): BackendContract {
  const { backendMode, runtimeMode, baseUrl } = configuration;
  if (runtimeMode === "demo") {
    console.warn(`[IMULAB] Explicit demo mode (${backendMode}); synthetic data may be displayed.`);
  }
  if (backendMode === "http") {
    // Production uses the validated raw origin; only explicit demo resolves Metro.
    return createHttpBackend(runtimeMode === "demo" ? resolveApiBaseUrl(baseUrl) : baseUrl);
  }
  if (backendMode === "hybrid") {
    return createHybridBackend(resolveApiBaseUrl(baseUrl));
  }

  return createMockBackend();
}

export const backend = createBackend();

/**
 * Legacy export name retained for callers. Authentication uses only the explicitly
 * selected backend; __DEV__ never permits credential fallback.
 */
export async function authenticateWithDevFallback(
  email: string,
  password: string
): Promise<AuthSession | null> {
  return backend.authenticate(email, password);
}
