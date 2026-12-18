import { randomUUID } from "node:crypto";
import { fingerprint } from "../persistence/repository.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { catalogEntry, ORDER_CATALOG } from "../lab/orderCatalog.mjs";
import { mintSampleId } from "../lab/orderTransport.mjs";
import { LAB_IDENTIFIER } from "../lab/labs.mjs";
import { orderablePanels, validateOrderPlace } from "../validation/orderPlace.mjs";

const LEASE_MS = 30000;
// After a transient failure the next attempt waits: one minute, then doubling, capped at an hour (QA F6).
const BACKOFF_BASE_MS = 60000;
const BACKOFF_CAP_MS = 3600000;
const OPEN_STATES = new Set(["pending", "sending"]);
const orderRecordId = (labId, externalSampleId) => `order:${labId}:${externalSampleId}`;
const rawRecordId = (labId, externalSampleId, attempt, suffix = "") => `raw:${labId}:order:${externalSampleId}:${attempt}${suffix}`;
// The laboratory is part of the order identifier, so the dispatcher knows which principal to run as before it reads anything.
const labOf = orderId => { const labId = typeof orderId === "string" ? orderId.split(":")[1] : ""; return orderId?.startsWith(`order:${labId}:`) && LAB_IDENTIFIER.test(labId) ? labId : null; };

const messages = Object.freeze({
  pending: "Waiting to send to the laboratory.",
  sending: "Being sent to the laboratory.",
  ordered: "Order accepted by the laboratory.",
  failed: "The laboratory did not accept this order.",
});

/** What the athlete sees: state and identifiers, never patient details, the vendor body or the request key. */
export function orderView(record) {
  const submission = record.submission ?? {};
  return {
    id: record.id, labId: record.labId, externalSampleId: record.externalSampleId, panelName: record.panelName,
    state: submission.state ?? "pending", attempts: submission.attempts ?? 0, lastAttemptAt: submission.lastAttemptAt ?? null,
    message: messages[submission.state] ?? messages.pending, detail: submission.state === "failed" ? submission.lastOutcome?.message ?? null : null,
    createdAt: record.createdAt, updatedAt: record.updatedAt,
  };
}

/**
 * The patient fields the laboratory's order needs, from the athlete's own records. Each field is checked the
 * way the payload will check it, so a profile that cannot be sent is refused before anything is stored (QA F1).
 * `missing` names what the athlete must change: name, dateOfBirth, sex, or sex_unsupported when the profile
 * holds an answer the laboratory's M/F field cannot carry (QA F3); that is a product limit, not an omission.
 */
export function patientFrom(user, profileRow) {
  const missing = [];
  const words = String(user?.displayName ?? user?.name ?? "").trim().split(/\s+/).filter(Boolean);
  const firstName = words[0] ?? ""; const lastName = words.slice(1).join(" ");
  const name = /^[\p{L}][\p{L}' -]{0,79}$/u;
  if (!name.test(firstName) || !name.test(lastName)) missing.push("name");
  const profile = profileRow?.data?.profile ?? {};
  const sex = { female: "F", male: "M" }[profile.biologicalSex] ?? null;
  if (!sex) missing.push(["intersex", "prefer_not_to_say"].includes(profile.biologicalSex) ? "sex_unsupported" : "sex");
  const dateOfBirth = typeof profile.dateOfBirthIso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(profile.dateOfBirthIso) ? profile.dateOfBirthIso : null;
  if (!dateOfBirth) missing.push("dateOfBirth");
  return { missing, patient: { firstName, lastName, sex, dateOfBirth } };
}

/**
 * LAB-06: truthful, retry-safe laboratory ordering.
 *
 * Placing an order reserves the order record, with a server-minted sample identifier in the configured
 * namespace, before anything is sent. Sending is a separate act by the laboratory's service principal:
 * the record is leased (`sending`), the payload is recorded, the vendor is called once, and the answer is
 * recorded against the same attempt. The vendor refuses a repeated sample identifier (answer 5), so a
 * resend after a lost answer or a crash is told the order already exists, which confirms the earlier send.
 * A transport or configuration failure never marks an order failed and a vendor rejection never shows as ordered.
 *
 * The laboratory is never assumed: each catalogue panel names the laboratory that runs it, the sender knows
 * which laboratories are configured, and every record, fence and payload follows from the panel ordered.
 */
export function createApplicationOrders({ runtime, authority, sender, environment, profileCollection, catalog = ORDER_CATALOG, now = () => new Date() }) {
  if (typeof runtime?.withTransaction !== "function" || typeof authority?.withTransaction !== "function" || typeof sender?.send !== "function" ||
      typeof sender.payload !== "function" || typeof sender.integrationId !== "function" ||
      typeof environment !== "string" || typeof profileCollection !== "string") throw new RepositoryError("AUTHENTICATION_UNAVAILABLE");
  const panels = orderablePanels(catalog);
  const request = input => ({ token: input.token, signal: input.signal, environment });
  const session = (name, extra, key = randomUUID()) => ({ operation: name, key, operationId: randomUUID(), fingerprint: fingerprint({ operation: name, ...extra }), records: [] });
  const service = orderId => ({ operation: "lab.order.dispatch", key: randomUUID(), operationId: randomUUID(),
    fingerprint: fingerprint({ operation: "lab.order.dispatch", orderId }), records: [{ collection: "orders", id: orderId }] });
  const actorFor = labId => Object.freeze({ kind: "service", serviceId: "lab-orders", capability: "lab.order", integrationId: sender.integrationId(labId), labId });
  const owned = (who, clientId) => typeof clientId === "string" && who.subjectId === clientId;
  const due = (submission, at) => {
    if (submission.state === "sending") return !submission.leaseUntil || Date.parse(submission.leaseUntil) <= at.getTime();
    return !submission.notBefore || Date.parse(submission.notBefore) <= at.getTime();
  };
  const backoff = attempts => new Date(now().getTime() + Math.min(BACKOFF_BASE_MS * 2 ** Math.max(0, attempts - 1), BACKOFF_CAP_MS)).toISOString();

  async function dispatch(orderId, signal) {
    const startedAt = now();
    const labId = labOf(orderId);
    if (!labId || !sender.configured(labId)) return;
    const actor = actorFor(labId);
    // The payload stays in this closure: the transaction receipt records only the attempt number (QA F7).
    let payload = null;
    const lease = await authority.withTransaction({ actor, signal }, service(orderId), async tx => {
      const row = await tx.read("orders", orderId);
      const order = row?.data;
      if (!order || order.labId !== labId) return { proceed: false };
      const submission = order.submission ?? { state: "pending", attempts: 0 };
      if (!OPEN_STATES.has(submission.state) || !due(submission, startedAt)) return { proceed: false };
      const attempt = (submission.attempts ?? 0) + 1;
      const at = startedAt.toISOString();
      try {
        payload = sender.payload(labId, { externalSampleId: order.externalSampleId, testPanelCode: order.testPanelCode, patient: order.patient, sampleTakenAt: order.sampleTakenAt });
      } catch {
        await tx.update("orders", { ...order, status: "failed", updatedAt: at, submission: { ...submission, state: "failed", lastAttemptAt: at,
          lastOutcome: { outcome: "rejected", status: null, message: "The order could not be prepared for the laboratory.", at } } }, row.revision);
        return { proceed: false };
      }
      await tx.update("orders", { ...order, updatedAt: at, submission: { ...submission, state: "sending", attempts: attempt, lastAttemptAt: at,
        leaseUntil: new Date(startedAt.getTime() + LEASE_MS).toISOString(), notBefore: null } }, row.revision);
      await tx.insert("rawPayloads", { id: rawRecordId(labId, order.externalSampleId, attempt), labId, externalSampleId: order.externalSampleId,
        direction: "outbound", kind: "order", attempt, sentAt: at, payload });
      return { proceed: true, attempt };
    });
    if (!lease.proceed || !payload) return;
    const answer = await sender.send(labId, payload, { signal });
    await authority.withTransaction({ actor, signal }, service(orderId), async tx => {
      const row = await tx.read("orders", orderId);
      const order = row?.data;
      // Only the attempt that sent may record; a later attempt that took over an expired lease owns the record now.
      if (!order || order.submission?.state !== "sending" || order.submission.attempts !== lease.attempt) return { recorded: false };
      const at = now().toISOString();
      // "Already exists" confirms an order only on a resend, when this server's own earlier send can be what
      // the vendor remembers. On a first attempt it means the identifier is already in use elsewhere (QA F5).
      const confirmed = answer.outcome === "accepted" || answer.outcome === "duplicate" && lease.attempt > 1;
      const state = confirmed ? "ordered" : answer.outcome === "rejected" || answer.outcome === "duplicate" ? "failed" : "pending";
      const outcome = { outcome: answer.outcome, status: answer.status, at,
        message: answer.outcome === "duplicate" && !confirmed ? "This sample identifier is already in use at the laboratory." : answer.message };
      await tx.update("orders", { ...order, status: state, updatedAt: at, submission: { ...order.submission, state, leaseUntil: null, lastOutcome: outcome,
        notBefore: state === "pending" ? backoff(lease.attempt) : null,
        ...(confirmed ? { confirmedBy: answer.outcome === "duplicate" ? "vendor_duplicate" : "vendor_created", orderedAt: at } : {}) } }, row.revision);
      await tx.insert("rawPayloads", { id: rawRecordId(labId, order.externalSampleId, lease.attempt, ":ack"), labId, externalSampleId: order.externalSampleId,
        direction: "inbound", kind: "order_ack", attempt: lease.attempt, receivedAt: at, payload: outcome });
      return { recorded: true, state };
    });
  }

  // Sending is best effort inside the athlete's request: a switched-off fence, a slow vendor or a storage fault
  // leaves the order pending and visible; the next list or place request tries again once it is due.
  const trySend = (orderId, signal) => dispatch(orderId, signal).catch(() => undefined);

  async function ownOrders(input, criteria = {}) {
    let rows = [];
    const receipt = await runtime.withTransaction(request(input), session("lab.order.list", { clientId: input.clientId, ...criteria }), async (tx, who) => {
      if (!owned(who, input.clientId)) return { found: false };
      rows = await tx.find("orders", { client_id: who.subjectId, ...criteria });
      return { found: true, count: rows.length };
    });
    if (!receipt.found) throw new RepositoryError("NOT_FOUND");
    return rows.map(row => row.data).filter(order => order.labId === labOf(order.id)).sort((left, right) => right.createdAt.localeCompare(left.createdAt) || left.id.localeCompare(right.id, "en"));
  }

  // The reasons an order cannot be placed now. Checked first under a throwaway key, so a refusal is never
  // the stored answer for the athlete's idempotency key and clears as soon as its cause does (QA F2).
  async function refusal(tx, who) {
    const { missing } = patientFrom((await tx.read("users", who.subjectId))?.data, await tx.read(profileCollection, who.subjectId));
    if (missing.length) return { code: "PROFILE_INCOMPLETE", missing };
    const open = (await tx.find("orders", { client_id: who.subjectId })).map(row => row.data).find(order => OPEN_STATES.has(order.submission?.state));
    if (open) return { code: "ORDER_IN_PROGRESS" };
    return null;
  }

  return Object.freeze({
    async place(input) {
      const { panel, idempotencyKey, sampleTakenAt } = validateOrderPlace(input.body, { now: () => now().getTime(), panels });
      const entry = catalogEntry(panel, catalog);
      if (!entry || !sender.configured(entry.labId)) throw new RepositoryError("CAPABILITY_UNAVAILABLE");
      const labId = entry.labId;
      const checked = await runtime.withTransaction(request(input), session("lab.order.place", { clientId: input.clientId, check: true }), async (tx, who) => {
        if (!owned(who, input.clientId)) return { found: false };
        return { found: true, refused: await refusal(tx, who) };
      });
      if (!checked.found) throw new RepositoryError("NOT_FOUND");
      if (checked.refused) throw Object.assign(new RepositoryError(checked.refused.code), checked.refused.missing ? { missing: checked.refused.missing } : {});
      const placed = await runtime.withTransaction(request(input), session("lab.order.place", { clientId: input.clientId, panel, sampleTakenAt }, idempotencyKey), async (tx, who) => {
        if (!owned(who, input.clientId)) return { found: false };
        // A cause that appeared between the check and this reservation rolls back without a receipt, so the key stays usable.
        if (await refusal(tx, who)) throw new RepositoryError("INVALID_INPUT", "refused_after_check");
        const { patient } = patientFrom((await tx.read("users", who.subjectId))?.data, await tx.read(profileCollection, who.subjectId));
        const externalSampleId = mintSampleId(sender.samplePrefix(labId));
        const at = now().toISOString();
        const record = { id: orderRecordId(labId, externalSampleId), clientId: who.subjectId, patientId: null, labId, externalSampleId,
          panelName: entry.panelName, testPanelCode: entry.testPanelCode, price: entry.price, status: "pending", patient,
          // Without a planned collection time from the phone the order time stands in; the laboratory's reported
          // collection time replaces it on the sample when results arrive (TL decision on QA F8).
          sampleTakenAt: sampleTakenAt ?? at.replace(/\.\d{3}Z$/, "Z"), sampleTakenAtSource: sampleTakenAt ? "client" : "order_time",
          idempotencyKey, createdAt: at, updatedAt: at,
          submission: { state: "pending", attempts: 0, leaseUntil: null, notBefore: null, lastAttemptAt: null, lastOutcome: null } };
        await tx.insert("orders", record);
        return { found: true, orderId: record.id };
      });
      if (!placed.found) throw new RepositoryError("NOT_FOUND");
      await trySend(placed.orderId, input.signal);
      const [order] = await ownOrders(input, { id: placed.orderId });
      if (!order) throw new RepositoryError("NOT_FOUND");
      return orderView(order);
    },
    async list(input) {
      const orders = await ownOrders(input);
      const next = orders.find(order => OPEN_STATES.has(order.submission?.state) && sender.configured(order.labId) && due(order.submission, now()));
      if (!next) return orders.map(orderView);
      await trySend(next.id, input.signal);
      return (await ownOrders(input)).map(orderView);
    },
  });
}
