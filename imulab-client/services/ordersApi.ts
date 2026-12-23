import { ClientRequestError } from "../lib/authenticatedClient";
import type { LabOrder, LabOrderState, OrderablePanel } from "../lib/types";

// Laboratory orders over the authenticated client (LAB-06 routes). The server reserves, sends and records;
// this module checks the shape of what comes back and never invents a state. A reply the server did not
// make is UNAVAILABLE, never shown as ordered.

type Requester = { request<T>(path: string, init?: { method?: "GET" | "POST" | "PUT"; body?: unknown }): Promise<T> };

const ID_PATTERN = /^[A-Za-z0-9:._-]{1,160}$/;
const STATES: ReadonlySet<string> = new Set(["pending", "sending", "ordered", "failed"]);
export const ORDERABLE_PANELS: readonly OrderablePanel[] = ["ProEdge", "StrongState", "PowerForm"];

/** The catalogue shows "ProEdge Performance Panel" or "StrongState: Drive"; the server orders by family name. */
export function orderablePanelFor(catalogueName: string | undefined): OrderablePanel | null {
  const head = (catalogueName ?? "").trim().split(/[\s:]/)[0];
  return (ORDERABLE_PANELS as readonly string[]).includes(head) ? (head as OrderablePanel) : null;
}

function text(value: unknown, max: number): string | null {
  return typeof value === "string" && value.length <= max ? value : null;
}

export function toLabOrder(value: unknown): LabOrder | null {
  const v = value as Record<string, unknown> | null;
  if (!v || typeof v !== "object") return null;
  const id = text(v.id, 160); const externalSampleId = text(v.externalSampleId, 64); const panelName = text(v.panelName, 120);
  const labId = text(v.labId, 64); const createdAt = text(v.createdAt, 40); const updatedAt = text(v.updatedAt, 40);
  if (!id || !ID_PATTERN.test(id) || !externalSampleId || !panelName || !labId || !createdAt || !updatedAt) return null;
  if (typeof v.state !== "string" || !STATES.has(v.state)) return null;
  if (!Number.isInteger(v.attempts) || (v.attempts as number) < 0) return null;
  const out: LabOrder = { id, externalSampleId, panelName, labId, state: v.state as LabOrderState, attempts: v.attempts as number, createdAt, updatedAt,
    message: text(v.message, 200) ?? "", detail: text(v.detail, 200), lastAttemptAt: text(v.lastAttemptAt, 40) };
  return out;
}

export function createOrdersApi(client: Requester) {
  const clientPath = (clientId: string) => {
    if (!ID_PATTERN.test(clientId)) throw new ClientRequestError("REJECTED", 0);
    return `/clients/${clientId}/orders`;
  };
  return Object.freeze({
    /** One idempotencyKey per tap; reuse it only to retry a request whose answer was lost. */
    async place(clientId: string, panel: OrderablePanel, idempotencyKey: string): Promise<LabOrder> {
      if (!ORDERABLE_PANELS.includes(panel)) throw new ClientRequestError("REJECTED", 0);
      const order = toLabOrder(await client.request<unknown>(clientPath(clientId), { method: "POST", body: { panel, idempotencyKey } }));
      if (!order) throw new ClientRequestError("UNAVAILABLE", 201);
      return order;
    },
    async list(clientId: string): Promise<LabOrder[]> {
      const value = await client.request<unknown>(clientPath(clientId));
      if (!Array.isArray(value) || value.length > 200) throw new ClientRequestError("UNAVAILABLE", 200);
      const orders: LabOrder[] = [];
      for (const entry of value) { const order = toLabOrder(entry); if (!order) throw new ClientRequestError("UNAVAILABLE", 200); orders.push(order); }
      return orders;
    },
  });
}

export type OrdersApi = ReturnType<typeof createOrdersApi>;
