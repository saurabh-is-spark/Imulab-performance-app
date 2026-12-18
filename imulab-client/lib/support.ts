/**
 * Single place for tester-facing URLs and support contact.
 * Update these to your real production values before App Store / public TestFlight.
 */
export const SUPPORT_EMAIL = "support@imulab.co";

/** Public privacy policy (App Store, GDPR, mirrors in-app policy). */
export const PRIVACY_POLICY_URL = "https://www.imulab.co/privacy-policy";

/** In-app policy screen (all authenticated roles). */
export const IN_APP_PRIVACY_POLICY_PATH = "/(protected)/privacy-policy" as const;

/** Optional: terms of use, same host pattern as IMULAB marketing site. */
export const TERMS_OF_USE_URL = "https://www.imulab.co/terms";

export function supportMailto(subject: string, body?: string): string {
  const q = new URLSearchParams();
  q.set("subject", subject);
  if (body) q.set("body", body);
  return `mailto:${encodeURIComponent(SUPPORT_EMAIL)}?${q.toString()}`;
}
