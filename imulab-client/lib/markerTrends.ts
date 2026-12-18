import { markerKeyOf } from "./markerKeys";
import type { Marker, Panel } from "./types";

export type MarkerTrendPoint = { date: string; value: number };

export function isChartableMarker(marker: Marker): boolean {
  if (marker.numeric === false) return false;
  return Number.isFinite(marker.value);
}

export function getMarkerTrendData(
  panels: Panel[],
  marker: Marker | string,
  upToDate?: string
): MarkerTrendPoint[] {
  const targetKey =
    typeof marker === "string" ? markerKeyOf({ name: marker }) : markerKeyOf(marker);

  return panels
    .filter((panel) => !upToDate || panel.date <= upToDate)
    .map((panel) => {
      const match = panel.markers.find((entry) => markerKeyOf(entry) === targetKey);
      if (!match || !isChartableMarker(match)) return null;
      return { date: panel.date, value: match.value };
    })
    .filter((entry): entry is MarkerTrendPoint => Boolean(entry))
    .sort((a, b) => a.date.localeCompare(b.date));
}
