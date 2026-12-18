import type { CarePlan, Panel, TestRecommendation } from "./types";

export type ClientRetestEntry = {
  id: string;
  name: string;
  scheduledFor: string;
  source: "partner_confirmed" | "suggested";
  reason: string;
  purchaseUrl?: string;
  linkedPlanId?: string;
};

function getActiveVersion(plan: CarePlan) {
  return plan.versions.find((entry) => entry.id === plan.activeVersionId) ?? plan.versions[0];
}

function addDays(dateIso: string, days: number): string {
  const next = new Date(dateIso);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

function latestPanelForClient(panels: Panel[]): Panel | null {
  return panels.slice().sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
}

function suggestionForLatestPanel(panel: Panel): ClientRetestEntry {
  const outOfRangeMarkers = panel.markers.filter((marker) => marker.status !== "optimal");
  const daysUntilRetest = outOfRangeMarkers.length > 0 ? 60 : 90;

  return {
    id: `suggested-${panel.id}`,
    name: panel.name,
    scheduledFor: addDays(panel.date, daysUntilRetest),
    source: "suggested",
    reason:
      outOfRangeMarkers.length > 0
        ? `Suggested from your latest results because ${outOfRangeMarkers.length} marker${
            outOfRangeMarkers.length === 1 ? " is" : "s are"
          } outside the optimal range.`
        : "Suggested routine follow-up window based on your latest blood test.",
  };
}

function testRecommendationToEntry(
  planId: string,
  recommendation: TestRecommendation
): ClientRetestEntry | null {
  if (!recommendation.scheduledFor) return null;

  return {
    id: `${planId}-${recommendation.id}`,
    name: recommendation.name,
    scheduledFor: recommendation.scheduledFor,
    source: "partner_confirmed",
    reason: recommendation.reason,
    purchaseUrl: recommendation.purchaseUrl,
    linkedPlanId: planId,
  };
}

export function buildClientRetestEntries(
  carePlans: CarePlan[],
  panels: Panel[]
): ClientRetestEntry[] {
  const plannedEntries = carePlans
    .flatMap((plan) =>
      getActiveVersion(plan).testRecommendations
        .map((recommendation) => testRecommendationToEntry(plan.id, recommendation))
        .filter((entry): entry is ClientRetestEntry => entry !== null)
    )
    .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));

  if (plannedEntries.length) return plannedEntries;

  const latestPanel = latestPanelForClient(panels);
  if (!latestPanel) return [];
  return [suggestionForLatestPanel(latestPanel)];
}

export function formatRetestDate(dateIso: string): string {
  return new Date(dateIso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
