import { ClientRequestError } from "../lib/authenticatedClient";
import type { Marker, MarkerStatus, Panel, PanelReportState } from "../lib/types";

// Own blood results over the authenticated client (CORE-06 blood routes). The server decides ownership;
// this module only checks the shape of what comes back and never invents a result, a range or a review.

type Requester = { request<T>(path: string, init?: { method?: "GET" | "POST" | "PUT"; body?: unknown }): Promise<T> };

const ID_PATTERN = /^[A-Za-z0-9:._-]{1,160}$/;
const STATUSES: ReadonlySet<string> = new Set(["optimal", "borderline", "high", "low"]);
const REPORT_STATES: ReadonlySet<string> = new Set(["partial", "final", "corrected"]);

function text(value: unknown, max: number): string | null {
  return typeof value === "string" && value.length <= max ? value : null;
}

function marker(value: unknown): Marker | null {
  const v = value as Record<string, unknown> | null;
  if (!v || typeof v !== "object") return null;
  const id = text(v.id, 200); const name = text(v.name, 200); const unit = text(v.unit, 40);
  if (!id || !name || unit === null || typeof v.status !== "string" || !STATUSES.has(v.status)) return null;
  // The server sends null for a result that is not a number (bounded, text or error). The UI type keeps a
  // number for the prototype screens, so a nonnumeric result is 0 with `numeric: false`; charts check the flag.
  const numeric = typeof v.value === "number" && Number.isFinite(v.value);
  if (!numeric && v.value !== null && v.value !== undefined) return null;
  const out: Marker = { id, name, unit, value: numeric ? (v.value as number) : 0, status: v.status as MarkerStatus, numeric };
  const key = text(v.key, 80); if (key) out.key = key;
  const referenceRange = text(v.referenceRange, 80); if (referenceRange) out.referenceRange = referenceRange;
  const optimalRange = text(v.optimalRange, 80); if (optimalRange) out.optimalRange = optimalRange;
  const rawResult = text(v.rawResult, 80); if (rawResult !== null) out.rawResult = rawResult;
  return out;
}

export function toPanel(value: unknown): Panel | null {
  const v = value as Record<string, unknown> | null;
  if (!v || typeof v !== "object" || !Array.isArray(v.markers) || v.markers.length > 500) return null;
  const id = text(v.id, 160); const clientId = text(v.clientId, 160); const name = text(v.name, 120); const date = text(v.date, 10);
  if (!id || !ID_PATTERN.test(id) || !clientId || !name || date === null || !/^(\d{4}-\d{2}-\d{2})?$/.test(date)) return null;
  const markers: Marker[] = [];
  for (const entry of v.markers) { const m = marker(entry); if (!m) return null; markers.push(m); }
  const reportState = typeof v.reportState === "string" && REPORT_STATES.has(v.reportState) ? v.reportState as PanelReportState : null;
  const reviewStatus = v.review && typeof v.review === "object" ? text((v.review as Record<string, unknown>).status, 40) : null;
  return {
    id, clientId, name, date, markers,
    price: typeof v.price === "number" && Number.isFinite(v.price) && v.price >= 0 ? v.price : 0,
    reportState,
    // Anything other than an explicit review status is shown as unreviewed; a review is never assumed.
    review: { status: reviewStatus === "reviewed" ? "reviewed" : "unreviewed" },
  };
}

export function createResultsApi(client: Requester) {
  const clientPath = (clientId: string) => {
    if (!ID_PATTERN.test(clientId)) throw new ClientRequestError("REJECTED", 0);
    // Identifiers are restricted to path-safe characters above, so they travel as written (the transport refuses percent signs).
    return `/clients/${clientId}/panels`;
  };
  return Object.freeze({
    async list(clientId: string): Promise<Panel[]> {
      const value = await client.request<unknown>(clientPath(clientId));
      if (!Array.isArray(value) || value.length > 200) throw new ClientRequestError("UNAVAILABLE", 200);
      const panels: Panel[] = [];
      for (const entry of value) { const panel = toPanel(entry); if (!panel) throw new ClientRequestError("UNAVAILABLE", 200); panels.push(panel); }
      return panels;
    },
    async read(clientId: string, panelId: string): Promise<Panel> {
      if (!ID_PATTERN.test(panelId)) throw new ClientRequestError("REJECTED", 0);
      const panel = toPanel(await client.request<unknown>(`${clientPath(clientId)}/${panelId}`));
      if (!panel) throw new ClientRequestError("UNAVAILABLE", 200);
      return panel;
    },
  });
}

export type ResultsApi = ReturnType<typeof createResultsApi>;
