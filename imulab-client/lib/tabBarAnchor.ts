/**
 * When the focused tab route is hidden from the bar (`href: null`), the pill and
 * icon focus state still follow a logical “home” tab so navigation stays legible.
 */
export function tabBarPillAnchorRouteName(
  segments: readonly string[]
): string | null {
  const leaf = segments.filter((s) => !s.startsWith("("));

  if (segments.includes("(client)")) {
    if (
      leaf.some((s) =>
        ["panel", "order-blood-test", "share-results"].includes(s)
      )
    ) {
      return "results";
    }
    if (leaf.includes("plans")) return "stack";
    if (leaf.some((s) => ["coach", "coach-history"].includes(s))) {
      return "stack";
    }
    if (
      leaf.some((s) =>
        [
          "profile",
          "profile-preview",
          "link-partner",
          "consent-center",
          "device-health",
          "retest-calendar",
          "garmin-debug",
          "onboarding",
        ].includes(s)
      )
    ) {
      return "index";
    }
    return null;
  }

  if (segments.includes("(partner)")) {
    if (leaf.includes("retest-alerts")) return "clients";
    return null;
  }

  return null;
}
