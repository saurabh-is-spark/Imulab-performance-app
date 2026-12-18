import type { Marker } from "./types";

export type RangeMode = "range" | "upper" | "lower";

export type ParsedRange = {
  min: number;
  max: number;
  mode: RangeMode;
};

export type RangeBand = {
  left: number;
  width: number;
};

export type MarkerScale = {
  scaleMin: number;
  scaleMax: number;
  valuePct: number;
  standardBand: RangeBand | null;
  performanceBand: RangeBand | null;
  ticks: { label: string; pct: number }[];
};

export function parseReferenceBounds(referenceRange?: string): ParsedRange | null {
  if (!referenceRange) return null;
  const cleaned = referenceRange.replace(/,/g, ".").replace(/\s+/g, " ").trim();
  const upperMatch = cleaned.match(/<\s*(-?\d+(?:\.\d+)?)/);
  if (upperMatch) {
    const max = Number(upperMatch[1]);
    if (!Number.isFinite(max)) return null;
    return { min: 0, max, mode: "upper" };
  }

  const lowerMatch = cleaned.match(/>\s*(-?\d+(?:\.\d+)?)/);
  if (lowerMatch) {
    const min = Number(lowerMatch[1]);
    if (!Number.isFinite(min)) return null;
    const max = min + Math.max(min * 0.6, 20);
    return { min, max, mode: "lower" };
  }

  const hyphenRangeMatch = cleaned.match(
    /(-?\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)/i
  );
  if (hyphenRangeMatch) {
    const min = Number(hyphenRangeMatch[1]);
    const max = Number(hyphenRangeMatch[2]);
    if (Number.isFinite(min) && Number.isFinite(max)) {
      return { min: Math.min(min, max), max: Math.max(min, max), mode: "range" };
    }
  }

  const tokens = cleaned.match(/-?\d+(?:\.\d+)?/g) ?? [];
  const values = tokens.flatMap((token) => {
    const denseDecimalPair = token.match(/^(-?\d+\.\d{2})(\d+\.\d{2})$/);
    if (denseDecimalPair) {
      return [Number(denseDecimalPair[1]), Number(denseDecimalPair[2])];
    }

    const mergedRangePair = token.match(/^(-?\d+)\.(\d{2})(\d{2,4})$/);
    if (mergedRangePair) {
      return [Number(`${mergedRangePair[1]}.${mergedRangePair[2]}`), Number(mergedRangePair[3])];
    }

    const value = Number(token);
    return Number.isFinite(value) ? [value] : [];
  });

  if (values.length >= 2) {
    const first = values[0];
    const second = values[1];
    return { min: Math.min(first, second), max: Math.max(first, second), mode: "range" };
  }

  if (!values.length) return null;
  const pivot = values[0];
  return { min: Math.max(0, pivot * 0.5), max: pivot * 1.5, mode: "range" };
}

function pct(value: number, scaleMin: number, scaleMax: number) {
  const span = scaleMax - scaleMin;
  if (span <= 0) return 50;
  return Math.max(0, Math.min(100, ((value - scaleMin) / span) * 100));
}

function formatTick(value: number) {
  if (!Number.isFinite(value)) return "";
  if (Math.abs(value) >= 100) return String(Math.round(value));
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(value >= 10 ? 1 : 2).replace(/\.0$/, "");
}

function bandFromRange(range: ParsedRange, scaleMin: number, scaleMax: number): RangeBand {
  const left = pct(range.min, scaleMin, scaleMax);
  const right = pct(range.max, scaleMin, scaleMax);
  return { left, width: Math.max(3, right - left) };
}

function dedupeTicks(ticks: { label: string; pct: number }[]) {
  const seen = new Set<string>();
  return ticks.filter((tick) => {
    const key = `${tick.label}:${Math.round(tick.pct)}`;
    if (seen.has(key) || tick.pct < 0 || tick.pct > 100) return false;
    seen.add(key);
    return true;
  });
}

export function buildMarkerScale(marker: Marker): MarkerScale | null {
  const standard = parseReferenceBounds(marker.referenceRange);
  const performance = parseReferenceBounds(marker.optimalRange);
  if (!standard && !performance) return null;

  const points: number[] = [];
  if (typeof marker.value === "number" && Number.isFinite(marker.value)) {
    points.push(marker.value);
  }
  for (const range of [standard, performance]) {
    if (!range) continue;
    if (Number.isFinite(range.min)) points.push(range.min);
    if (Number.isFinite(range.max)) points.push(range.max);
  }
  if (!points.length) return null;

  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const pad = Math.max((hi - lo) * 0.16, Math.abs(hi) * 0.04, 0.8);
  let scaleMin = lo - pad;
  const scaleMax = hi + pad;
  if (lo >= 0) scaleMin = Math.max(0, scaleMin);

  const ticks: { label: string; pct: number }[] = [];
  if (standard) {
    ticks.push({ label: formatTick(standard.min), pct: pct(standard.min, scaleMin, scaleMax) });
    if (standard.mode !== "lower") {
      ticks.push({ label: formatTick(standard.max), pct: pct(standard.max, scaleMin, scaleMax) });
    }
  }
  if (performance?.mode === "range") {
    ticks.push({
      label: formatTick(performance.min),
      pct: pct(performance.min, scaleMin, scaleMax),
    });
    ticks.push({
      label: formatTick(performance.max),
      pct: pct(performance.max, scaleMin, scaleMax),
    });
  }

  return {
    scaleMin,
    scaleMax,
    valuePct: pct(marker.value, scaleMin, scaleMax),
    standardBand: standard ? bandFromRange(standard, scaleMin, scaleMax) : null,
    performanceBand: performance ? bandFromRange(performance, scaleMin, scaleMax) : null,
    ticks: dedupeTicks(ticks).sort((a, b) => a.pct - b.pct),
  };
}
