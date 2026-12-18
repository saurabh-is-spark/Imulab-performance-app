import * as FileSystem from "expo-file-system/legacy";
import { printToFileAsync } from "expo-print";
import { computeHealthScore } from "../services/api";
import { UNREVIEWED_RESULT } from "../features/reviews/reviewPresentation";
import { getSystemForMarker, SYSTEM_ORDER } from "./markerSystems";
import { getMarkerTrendData as getTrendPoints, isChartableMarker } from "./markerTrends";
import { formatMarkerValue as formatMarkerDisplay } from "./markerValue";
import type { DataShareScopeMode, Marker, MarkerStatus, Panel } from "./types";

interface PanelPdfInput {
  panel: Panel;
  allPanels: Panel[];
  selectedMarkers: Marker[];
  scopeMode: DataShareScopeMode;
  clientName?: string;
}

interface PanelPdfResult {
  uri: string;
  filename: string;
}

interface MarkerTrendSummary {
  values: number[];
  delta: number | null;
}

const SCOPE_LABELS: Record<DataShareScopeMode, string> = {
  none: "No lab data (linked only)",
  full_panel: "Full Panel",
  systems: "Selected Systems",
  markers: "Selected Markers",
};

const STATUS_META: Record<
  MarkerStatus,
  { label: string; className: string; stroke: string }
> = {
  optimal: { label: "Optimal", className: "status-optimal", stroke: "#22C55E" },
  borderline: { label: "Borderline", className: "status-borderline", stroke: "#F59E0B" },
  high: { label: "High", className: "status-high", stroke: "#EF4444" },
  low: { label: "Low", className: "status-low", stroke: "#EF4444" },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatGeneratedAt(value: Date): string {
  return value.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMarkerValue(value: number): string {
  if (!Number.isFinite(value)) return "-";
  const abs = Math.abs(value);
  if (abs >= 100) return value.toFixed(1).replace(/\.0$/, "");
  if (abs >= 10) return value.toFixed(2).replace(/\.00$/, "");
  return value.toFixed(2).replace(/\.00$/, "");
}

function formatSigned(value: number): string {
  const rounded = Math.abs(value) >= 10 ? value.toFixed(1) : value.toFixed(2);
  return `${value > 0 ? "+" : ""}${rounded.replace(/\.00$/, "").replace(/\.0$/, "")}`;
}

function getMarkerTrendSummary(panels: Panel[], marker: Marker): MarkerTrendSummary {
  const values = getTrendPoints(panels, marker).map((point) => point.value);

  if (values.length < 2) {
    return { values, delta: null };
  }

  return {
    values,
    delta: values[values.length - 1] - values[0],
  };
}

function buildSparklineSvg(values: number[], stroke: string): string {
  if (values.length < 2) {
    return '<span class="trend-baseline">Baseline</span>';
  }

  const width = 108;
  const height = 28;
  const padX = 3;
  const padY = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const points = values
    .map((value, index) => {
      const x = padX + (index / (values.length - 1)) * (width - padX * 2);
      const y = padY + (1 - (value - min) / range) * (height - padY * 2);
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  const finalPoint = points.split(" ").pop() ?? "0,0";
  const [cx, cy] = finalPoint.split(",");

  return `
    <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="trend">
      <polyline points="${points}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${cx}" cy="${cy}" r="2.6" fill="${stroke}" />
    </svg>
  `;
}

function buildScoreTrendSvg(scores: number[]): string {
  if (scores.length < 2) {
    return '<p class="trend-chart-empty">Score trend unlocks after your next completed panel.</p>';
  }

  const width = 620;
  const height = 180;
  const padding = { top: 20, right: 20, bottom: 28, left: 34 };
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const range = max - min || 1;
  const safeMin = Math.max(0, min - range * 0.18);
  const safeMax = Math.min(100, max + range * 0.18);
  const safeRange = safeMax - safeMin || 1;

  const points = scores
    .map((score, index) => {
      const x =
        padding.left +
        (index / (scores.length - 1)) * (width - padding.left - padding.right);
      const y =
        padding.top +
        (1 - (score - safeMin) / safeRange) * (height - padding.top - padding.bottom);
      return { x, y };
    })
    .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));

  const linePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    `${linePath} L${points[points.length - 1]?.x.toFixed(1)} ${(height - padding.bottom).toFixed(1)} ` +
    `L${points[0]?.x.toFixed(1)} ${(height - padding.bottom).toFixed(1)} Z`;

  const endPoint = points[points.length - 1];

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="180" role="img" aria-label="health score trend">
      <line x1="${padding.left}" y1="${height - padding.bottom}" x2="${width - padding.right}" y2="${height - padding.bottom}" stroke="rgba(18, 18, 18, 0.2)" stroke-width="1" />
      <line x1="${padding.left}" y1="${padding.top}" x2="${padding.left}" y2="${height - padding.bottom}" stroke="rgba(18, 18, 18, 0.2)" stroke-width="1" />
      <path d="${areaPath}" fill="rgba(212, 188, 98, 0.2)" />
      <path d="${linePath}" fill="none" stroke="#b89a4a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${endPoint?.x.toFixed(1)}" cy="${endPoint?.y.toFixed(1)}" r="4" fill="#b89a4a" />
    </svg>
  `;
}

function sanitizeFileName(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "")
    .slice(0, 48);
}

function createFilename(panel: Panel): string {
  const panelPart = sanitizeFileName(panel.name) || "panel";
  const datePart = panel.date.replace(/[^0-9]/g, "") || "report";
  const generatedPart = new Date().toISOString().replace(/[:.]/g, "-");
  return `imulab-${panelPart}-${datePart}-${generatedPart}.pdf`;
}

function buildHtml({
  panel,
  allPanels,
  selectedMarkers,
  scopeMode,
  clientName,
}: PanelPdfInput): string {
  const markerById = new Set(selectedMarkers.map((marker) => marker.id));
  const orderedMarkers = panel.markers.filter((marker) => markerById.has(marker.id));

  const groupedMarkers = new Map<string, Marker[]>();
  for (const marker of orderedMarkers) {
    const system = getSystemForMarker(marker);
    groupedMarkers.set(system, [...(groupedMarkers.get(system) ?? []), marker]);
  }

  const sortedGroups = Array.from(groupedMarkers.entries()).sort(
    (a, b) => SYSTEM_ORDER.indexOf(a[0] as never) - SYSTEM_ORDER.indexOf(b[0] as never)
  );

  const statusCount = {
    optimal: orderedMarkers.filter((marker) => marker.status === "optimal").length,
    borderline: orderedMarkers.filter((marker) => marker.status === "borderline").length,
    outOfRange: orderedMarkers.filter((marker) => marker.status === "high" || marker.status === "low")
      .length,
  };

  const dedupedPanels = [panel, ...allPanels].reduce<Panel[]>((acc, entry) => {
    if (acc.some((existing) => existing.id === entry.id)) return acc;
    return [...acc, entry];
  }, []);

  const sortedPanels = dedupedPanels.slice().sort((a, b) => a.date.localeCompare(b.date));
  const scoreSeries = sortedPanels.map((entry) => computeHealthScore(entry.markers));
  const scoreTrendSvg = buildScoreTrendSvg(scoreSeries);

  const rowsHtml = sortedGroups
    .map(([system, markers]) => {
      const markerRows = markers
        .map((marker) => {
          const statusMeta = STATUS_META[marker.status];
          const trend = getMarkerTrendSummary(sortedPanels, marker);
          const trendSvg = buildSparklineSvg(trend.values, statusMeta.stroke);
          const trendDeltaText =
            trend.delta === null
              ? "Baseline"
              : `${formatSigned(trend.delta)} ${escapeHtml(marker.unit)}`;
          const displayValue = isChartableMarker(marker)
            ? formatMarkerValue(marker.value)
            : formatMarkerDisplay(marker);

          return `
            <tr>
              <td>
                <div class="marker-name">${escapeHtml(marker.name)}</div>
                <div class="marker-system-hint">${escapeHtml(system)}</div>
              </td>
              <td class="value-cell">
                <strong>${escapeHtml(displayValue)}</strong>
                <span>${escapeHtml(marker.unit)}</span>
              </td>
              <td>${escapeHtml(marker.referenceRange ?? marker.optimalRange ?? "-")}</td>
              <td>
                <span class="status-badge ${statusMeta.className}">${statusMeta.label}</span>
              </td>
              <td>
                <div class="trend-wrap">${trendSvg}</div>
                <div class="trend-delta">${escapeHtml(trendDeltaText)}</div>
              </td>
            </tr>
          `;
        })
        .join("");

      return `
        <section class="system-block">
          <div class="system-title-row">
            <h2>${escapeHtml(system)}</h2>
            <span>${markers.length} marker${markers.length === 1 ? "" : "s"}</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Marker</th>
                <th>Value</th>
                <th>Reference</th>
                <th>Status</th>
                <th>Trend</th>
              </tr>
            </thead>
            <tbody>
              ${markerRows}
            </tbody>
          </table>
        </section>
      `;
    })
    .join("");

  const generatedAt = formatGeneratedAt(new Date());

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(panel.name)} Report</title>
        <style>
          @page {
            margin: 22px;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            color: #0c141a;
            background: #eef2f5;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            font-size: 12px;
            line-height: 1.45;
          }

          .hero {
            background: #060d12;
            color: #f3f3f3;
            border-radius: 16px;
            padding: 18px 20px;
            margin-bottom: 14px;
          }

          .brand-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 12px;
          }

          .brand {
            font-size: 10px;
            letter-spacing: 2.1px;
            text-transform: uppercase;
            color: rgba(243, 243, 243, 0.65);
            margin-bottom: 6px;
          }

          .panel-name {
            font-size: 25px;
            font-weight: 700;
            line-height: 1.1;
            margin: 0 0 8px;
          }

          .meta {
            font-size: 12px;
            color: rgba(243, 243, 243, 0.82);
          }

          .scope-badge {
            background: rgba(243, 243, 243, 0.14);
            border-radius: 999px;
            padding: 7px 11px;
            font-size: 10px;
            letter-spacing: 0.8px;
            text-transform: uppercase;
            white-space: nowrap;
          }

          .summary {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 10px;
            margin-bottom: 14px;
          }

          .summary-card {
            border-radius: 12px;
            padding: 12px;
            background: #ffffff;
            border: 1px solid rgba(12, 12, 12, 0.08);
          }

          .summary-card .label {
            color: #5f6c78;
            text-transform: uppercase;
            font-size: 9px;
            letter-spacing: 0.7px;
            margin-bottom: 5px;
          }

          .summary-card .value {
            color: #0c141a;
            font-size: 18px;
            font-weight: 700;
          }

          .chart-card {
            background: #ffffff;
            border: 1px solid rgba(12, 12, 12, 0.08);
            border-radius: 12px;
            padding: 12px;
            margin-bottom: 14px;
          }

          .chart-card h2 {
            margin: 0 0 4px;
            font-size: 13px;
            color: #0f1820;
          }

          .chart-subtitle {
            margin: 0 0 10px;
            color: #5d6a76;
            font-size: 11px;
          }

          .trend-chart-empty {
            margin: 8px 0 0;
            color: #5d6a76;
            font-size: 11px;
          }

          .system-block {
            background: #ffffff;
            border: 1px solid rgba(12, 12, 12, 0.08);
            border-radius: 12px;
            padding: 12px;
            margin-bottom: 12px;
            break-inside: avoid;
          }

          .system-title-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            margin-bottom: 8px;
          }

          .system-title-row h2 {
            margin: 0;
            font-size: 13px;
            color: #0f1820;
          }

          .system-title-row span {
            color: #5d6a76;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.7px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          thead th {
            text-align: left;
            color: #5d6a76;
            font-size: 9px;
            text-transform: uppercase;
            letter-spacing: 0.6px;
            padding: 7px 0;
            border-bottom: 1px solid rgba(12, 12, 12, 0.12);
          }

          tbody td {
            padding: 9px 0;
            vertical-align: top;
            border-bottom: 1px solid rgba(12, 12, 12, 0.08);
          }

          tbody tr:last-child td {
            border-bottom: none;
          }

          .marker-name {
            font-weight: 600;
            color: #0d171f;
            margin-bottom: 3px;
          }

          .marker-system-hint {
            color: #74818d;
            font-size: 10px;
          }

          .value-cell strong {
            display: block;
            font-size: 13px;
            color: #0d171f;
          }

          .value-cell span {
            color: #74818d;
            font-size: 10px;
          }

          .status-badge {
            display: inline-flex;
            align-items: center;
            padding: 4px 8px;
            border-radius: 999px;
            font-size: 9px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            font-weight: 700;
          }

          .status-optimal {
            color: #176435;
            background: rgba(34, 197, 94, 0.14);
          }

          .status-borderline {
            color: #845108;
            background: rgba(245, 158, 11, 0.16);
          }

          .status-high,
          .status-low {
            color: #8f1f1f;
            background: rgba(239, 68, 68, 0.16);
          }

          .trend-wrap {
            min-height: 28px;
          }

          .trend-baseline {
            font-size: 10px;
            color: #73808c;
            display: inline-block;
            margin-top: 8px;
          }

          .trend-delta {
            font-size: 10px;
            color: #5d6a76;
            margin-top: 2px;
          }

          .footer {
            margin-top: 10px;
            color: #566370;
            font-size: 10px;
          }

          .footer strong {
            color: #111a22;
          }
        </style>
      </head>
      <body>
        <section class="hero">
          <div class="brand-row">
            <div>
              <div class="brand">IMULAB PERFORMANCE</div>
              <h1 class="panel-name">${escapeHtml(panel.name)} Result Report</h1>
              <div class="meta">
                Date: ${escapeHtml(formatDateLabel(panel.date))}<br/>
                Client: ${escapeHtml(clientName?.trim() || "Client")}
              </div>
            </div>
            <div class="scope-badge">${escapeHtml(SCOPE_LABELS[scopeMode])}</div>
          </div>
        </section>

        <section class="summary">
          <article class="summary-card">
            <div class="label">Markers Included</div>
            <div class="value">${orderedMarkers.length}</div>
          </article>
          <article class="summary-card">
            <div class="label">Health Score</div>
            <div class="value">${computeHealthScore(panel.markers)}</div>
          </article>
          <article class="summary-card">
            <div class="label">Optimal</div>
            <div class="value">${statusCount.optimal}</div>
          </article>
          <article class="summary-card">
            <div class="label">Out Of Range</div>
            <div class="value">${statusCount.outOfRange + statusCount.borderline}</div>
          </article>
        </section>

        <section class="chart-card">
          <h2>Health Score Trajectory</h2>
          <p class="chart-subtitle">Trend across completed panels for context.</p>
          ${scoreTrendSvg}
        </section>

        <section class="chart-card">
          <h2>${escapeHtml(UNREVIEWED_RESULT.title)}: ${escapeHtml(UNREVIEWED_RESULT.status)}</h2>
          <p class="chart-subtitle">${escapeHtml(UNREVIEWED_RESULT.message)}</p>
        </section>

        ${rowsHtml}

        <p class="footer">
          <strong>Confidential medical data.</strong> Generated ${escapeHtml(generatedAt)}.
          Share only with authorised recipients.
        </p>
      </body>
    </html>
  `;
}

export async function createPanelResultsPdf(input: PanelPdfInput): Promise<PanelPdfResult> {
  if (!input.selectedMarkers.length) {
    throw new Error("Select at least one marker before generating a PDF.");
  }

  const html = buildHtml(input);
  const filename = createFilename(input.panel);
  const file = await printToFileAsync({ html });

  return {
    uri: file.uri,
    filename,
  };
}

/** Deletes report PDFs saved inside the app's documents folder. They can be generated again from results. */
export async function clearSavedPanelReports(): Promise<void> {
  if (!FileSystem.documentDirectory) return;
  await FileSystem.deleteAsync(`${FileSystem.documentDirectory}reports/`, { idempotent: true });
}

export async function savePanelPdfToDocuments(
  sourceUri: string,
  filename: string
): Promise<string> {
  if (!FileSystem.documentDirectory) {
    throw new Error("This device does not expose a writable documents directory.");
  }

  const reportsDir = `${FileSystem.documentDirectory}reports/`;
  await FileSystem.makeDirectoryAsync(reportsDir, { intermediates: true });

  const destinationUri = `${reportsDir}${filename}`;
  await FileSystem.copyAsync({ from: sourceUri, to: destinationUri });
  return destinationUri;
}
