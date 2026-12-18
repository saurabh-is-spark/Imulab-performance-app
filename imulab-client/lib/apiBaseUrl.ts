import Constants from "expo-constants";
import { Platform } from "react-native";

const FETCH_TIMEOUT_MS = 8000;

function debuggerHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.linkingUri ||
    "";
  const match = String(hostUri).match(/(\d{1,3}(?:\.\d{1,3}){3})/);
  return match?.[1] ?? null;
}

/**
 * Make EXPO_PUBLIC_API_BASE_URL work on web, simulator, and a physical phone.
 * `localhost` on a device is the phone itself, so rewrite to the Metro machine.
 */
export function resolveApiBaseUrl(configured: string): string {
  const trimmed = configured.trim().replace(/\/+$/, "");
  if (!trimmed) return trimmed;

  let resolved = trimmed;
  try {
    const url = new URL(trimmed.includes("://") ? trimmed : `http://${trimmed}`);
    const isLoopback = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    const lanHost = debuggerHost();

    if (Platform.OS !== "web" && isLoopback && lanHost) {
      url.hostname = lanHost;
      resolved = url.toString().replace(/\/+$/, "");
    }
  } catch {
    resolved = trimmed;
  }

  return resolved;
}

export async function fetchWithTimeout(
  input: string,
  init?: RequestInit,
  timeoutMs: number = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
