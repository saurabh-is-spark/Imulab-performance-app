import type { Marker } from "../../lib/types";

export type Range = { low: number; high: number };

/** Only a single plain range is read. One that depends on something else, such as sex, is left out rather than guessed. */
export function parseRange(text?: string): Range | null {
  const match = text?.trim().match(/^(\d+(?:\.\d+)?)\s*[-\u2013]\s*(\d+(?:\.\d+)?)(?:\s+\S+)?$/);
  if (!match) return null;
  const [low, high] = [Number(match[1]), Number(match[2])];
  return low < high ? { low, high } : null;
}

export type Position = "Below" | "Within" | "Above";
export function positionIn(value: number, range: Range): Position {
  return value < range.low ? "Below" : value > range.high ? "Above" : "Within";
}

/** Counts against the laboratory's own range only. A draft performance range never flags a result. */
export function outsideLabRange(markers: Marker[]): number {
  return markers.filter(marker => {
    const range = parseRange(marker.referenceRange);
    return marker.numeric !== false && range !== null && positionIn(marker.value, range) !== "Within";
  }).length;
}
