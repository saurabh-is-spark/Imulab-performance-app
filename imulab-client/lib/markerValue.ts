import { isChartableMarker } from "./markerTrends";
import type { Marker } from "./types";

export function formatMarkerValue(marker: Marker, digits = 2): string {
  if (!isChartableMarker(marker)) {
    const raw = marker.rawResult?.trim();
    return raw || "—";
  }
  if (Number.isInteger(marker.value)) return String(marker.value);
  if (Math.abs(marker.value) >= 100) return String(Math.round(marker.value));
  if (Math.abs(marker.value) >= 10) return marker.value.toFixed(1);
  return String(Number(marker.value.toFixed(digits)));
}
