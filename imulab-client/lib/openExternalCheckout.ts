import * as WebBrowser from "expo-web-browser";
import { theme } from "./theme";

/** Ensure URL is safe to open (https preferred). */
export function normalizeHttpsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Empty checkout URL");
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/** Open IMULAB / Shopify checkout in an in-app browser (off-app cart handoff). */
export async function openExternalCheckout(url: string): Promise<void> {
  const normalized = normalizeHttpsUrl(url);
  await WebBrowser.openBrowserAsync(normalized, {
    controlsColor: theme.colors.primary,
    showInRecents: true,
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
  });
}
