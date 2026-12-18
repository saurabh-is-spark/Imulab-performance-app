import { RepositoryError, fail } from "../persistence/errors.mjs";
import { fingerprint } from "../persistence/repository.mjs";
import { SAMPLE_STATUSES } from "./canonical.mjs";

const accession = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const analyteKey = /^[a-z0-9_]{1,80}$/;

export const sampleRecordId = (labId, externalSampleId) => `sample:${labId}:${externalSampleId}`;
const rawRecordId = (labId, eventId) => `raw:${labId}:${eventId}`;
const quarantineRecordId = (labId, eventId) => `quarantine:${labId}:${eventId}`;
const observationId = (sampleId, deliveryKey, key, index) => `observation${sampleId.slice("sample".length)}:${deliveryKey}:${key}:${index}`;

/**
 * The vendor's identity for one delivery of results for one sample. Alderley states that a later result time
 * supersedes an earlier one for the same sample ID and carries the complete result set (vendor answer 6,
 * 2 November 2026). A synthetic source may supply an explicit revision instead. Either way the pair is the
 * event identity for deduplication; neither is ever guessed from receipt time.
 */
export function deliveryIdentity(ingest) {
  const externalSampleId = String(ingest?.externalSampleId ?? "").trim();
  if (!accession.test(externalSampleId)) fail("INVALID_INPUT", "accession");
  if (ingest.sourceRevision !== undefined && ingest.sourceRevision !== null) {
    const revision = Number(ingest.sourceRevision);
    if (!Number.isSafeInteger(revision) || revision < 1) fail("INVALID_INPUT", "source_revision");
    return { externalSampleId, order: revision, kind: "revision", label: String(revision) };
  }
  const time = typeof ingest.processedAt === "string" ? Date.parse(ingest.processedAt) : NaN;
  if (!Number.isFinite(time)) fail("INVALID_INPUT", "result_time");
  return { externalSampleId, order: time, kind: "result_time", label: new Date(time).toISOString() };
}

function reportState(ingest, existing) {
  if (ingest.reportState === "partial") return "partial";
  if (existing?.currentDeliveryKey && existing.reportState !== "partial") return "corrected";
  return "final";
}

function observationRecord(sampleId, deliveryKey, marker, index, labId, receivedAt) {
  const key = String(marker?.markerKey ?? "").trim();
  if (!analyteKey.test(key)) fail("INVALID_INPUT", "analyte_key");
  const numeric = typeof marker.valueNumeric === "number" && Number.isFinite(marker.valueNumeric) ? marker.valueNumeric : null;
  return {
    id: observationId(sampleId, deliveryKey, key, index), sampleId, labId, deliveryKey,
    analyteKey: key, markerKey: key, sourceAnalyteCode: marker.sourceAnalyteCode ?? null, name: String(marker.name ?? key).slice(0, 120),
    valueRaw: String(marker.valueRaw ?? ""), valueNumeric: numeric, unit: String(marker.unit ?? "").slice(0, 32),
    status: marker.status ?? null, referenceRange: marker.referenceRange ?? null, optimalRange: marker.optimalRange ?? null,
    sourceStatus: marker.sourceStatus ?? null, receivedAt,
  };
}

/**
 * Ingests one results delivery inside a service transaction. Returns the decision the vendor is told about.
 * Decisions: applied, duplicate, quarantined (unknown or ambiguous accession), ignored (stale revision).
 * A delivery with the same identity but different content is a collision; the repository records and rejects it.
 */
export async function ingestResults(tx, { labId, integrationId, ingest, receivedAt }) {
  const identity = deliveryIdentity(ingest);
  const eventId = `${identity.externalSampleId}:${identity.label}`;
  const payloadFingerprint = fingerprint(ingest.rawPayload ?? null);
  const accepted = await tx.acceptEvent({ integrationId, labId, operation: "results", externalEventId: eventId, requestFingerprint: payloadFingerprint });
  if (accepted.duplicate) return { decision: "duplicate", eventId };

  const orders = await tx.find("orders", { lab_id: labId, accession_id: identity.externalSampleId });
  const raw = { id: rawRecordId(labId, eventId), labId, externalSampleId: identity.externalSampleId, eventId, direction: "inbound",
    kind: "results", receivedAt, payload: ingest.rawPayload ?? null };
  if (orders.length !== 1 || typeof orders[0].data.clientId !== "string" || !orders[0].data.clientId) {
    const reason = orders.length > 1 ? "ambiguous_accession" : "unknown_accession";
    await tx.insert("rawPayloads", { ...raw, decision: "quarantined", reason });
    await tx.insert("labQuarantine", { id: quarantineRecordId(labId, eventId), labId, externalSampleId: identity.externalSampleId,
      eventId, reason, status: "open", receivedAt });
    return { decision: "quarantined", reason, eventId };
  }
  const order = orders[0].data;
  const sampleId = sampleRecordId(labId, identity.externalSampleId);
  const existing = await tx.read("samples", sampleId);
  const current = existing?.data ?? null;

  if (current?.currentOrder !== undefined && current.currentOrder !== null) {
    if (current.currentOrderKind !== identity.kind) {
      await tx.insert("rawPayloads", { ...raw, decision: "quarantined", reason: "ambiguous_ordering" });
      await tx.insert("labQuarantine", { id: quarantineRecordId(labId, eventId), labId, externalSampleId: identity.externalSampleId,
        eventId, reason: "ambiguous_ordering", status: "open", receivedAt, clientId: order.clientId });
      return { decision: "quarantined", reason: "ambiguous_ordering", eventId };
    }
    if (identity.order < current.currentOrder) {
      await tx.insert("rawPayloads", { ...raw, decision: "ignored", reason: "stale_revision" });
      return { decision: "ignored", reason: "stale_revision", eventId };
    }
  }

  const state = reportState(ingest, current);
  const deliveryKey = identity.label.replace(/[^A-Za-z0-9]/g, "");
  let incoming;
  try {
    incoming = (ingest.markers ?? []).map((marker, index) => observationRecord(sampleId, deliveryKey, marker, index, labId, receivedAt));
    if (!incoming.length) fail("INVALID_INPUT", "markers");
  } catch (error) {
    if (!(error instanceof RepositoryError) || error.code !== "INVALID_INPUT") throw error;
    await tx.insert("rawPayloads", { ...raw, decision: "quarantined", reason: "invalid_markers" });
    await tx.insert("labQuarantine", { id: quarantineRecordId(labId, eventId), labId, externalSampleId: identity.externalSampleId,
      eventId, reason: "invalid_markers", status: "open", receivedAt, clientId: order.clientId });
    return { decision: "quarantined", reason: "invalid_markers", eventId };
  }
  await tx.insert("rawPayloads", { ...raw, decision: "applied" });

  // A partial delivery merges identified observations; absence is not deletion. A final or corrected delivery
  // carries the complete set, so it replaces the current set and the previous delivery is marked superseded.
  const previousIds = current?.currentObservationIds ?? [];
  const previousByAnalyte = new Map((current?.currentObservations ?? []).map(entry => [entry.analyteKey, entry.id]));
  let currentIds;
  if (state === "partial" && previousIds.length) {
    for (const row of incoming) previousByAnalyte.set(row.analyteKey, row.id);
    currentIds = [...previousByAnalyte.values()];
  } else {
    currentIds = incoming.map(row => row.id);
  }
  const deliveries = (current?.deliveries ?? []).map(entry => entry.supersededBy || state === "partial" ? entry : { ...entry, supersededBy: deliveryKey });
  deliveries.push({ deliveryKey, eventId, reportState: state, sourceOrder: identity.label, receivedAt, observationIds: incoming.map(row => row.id), supersededBy: null });

  const sample = {
    id: sampleId, labId, externalSampleId: identity.externalSampleId, orderId: order.id, clientId: order.clientId,
    patientId: order.patientId ?? current?.patientId ?? null, testPanelCode: ingest.testPanelCode ?? order.testPanelCode ?? current?.testPanelCode ?? null,
    panelName: ingest.panelName ?? order.panelName ?? current?.panelName ?? "Blood Test", price: current?.price ?? order.price ?? 0,
    collectedAt: ingest.collectedAt ?? current?.collectedAt ?? order.sampleTakenAt ?? null, processedAt: ingest.processedAt ?? null,
    receivedAt, status: state === "partial" ? SAMPLE_STATUSES.RECEIVED : SAMPLE_STATUSES.COMPLETE, reportState: state,
    sourceRevision: identity.label, currentOrder: identity.order, currentOrderKind: identity.kind, currentDeliveryKey: deliveryKey,
    currentObservationIds: currentIds, currentObservations: currentIds.map(id => ({ id, analyteKey: incoming.find(row => row.id === id)?.analyteKey ??
      current?.currentObservations?.find(entry => entry.id === id)?.analyteKey ?? null })),
    deliveries, createdAt: current?.createdAt ?? receivedAt, updatedAt: receivedAt,
  };
  if (existing) await tx.update("samples", sample, existing.revision);
  else await tx.insert("samples", sample);
  // Observations reference their sample, so the sample row is written first; each observation is immutable.
  for (const row of incoming) await tx.insert("markerResults", row);
  return { decision: "applied", eventId, reportState: state, observationCount: incoming.length };
}

/** A status notification only moves a sample that is not yet complete; it never carries results. */
export async function ingestStatus(tx, { labId, integrationId, ingest, receivedAt }) {
  const externalSampleId = String(ingest?.externalSampleId ?? "").trim();
  if (!accession.test(externalSampleId)) fail("INVALID_INPUT", "accession");
  const status = String(ingest.status ?? "");
  if (!Object.values(SAMPLE_STATUSES).includes(status)) fail("INVALID_INPUT", "status");
  const eventId = `${externalSampleId}:status:${status}:${String(ingest.receivedAt ?? "").replace(/[^A-Za-z0-9]/g, "") || "untimed"}`;
  const payloadFingerprint = fingerprint(ingest.rawPayload ?? null);
  const accepted = await tx.acceptEvent({ integrationId, labId, operation: "status", externalEventId: eventId, requestFingerprint: payloadFingerprint });
  if (accepted.duplicate) return { decision: "duplicate", eventId };
  const raw = { id: rawRecordId(labId, eventId), labId, externalSampleId, eventId, direction: "inbound", kind: "status", receivedAt, payload: ingest.rawPayload ?? null };
  const orders = await tx.find("orders", { lab_id: labId, accession_id: externalSampleId });
  if (orders.length !== 1 || typeof orders[0].data.clientId !== "string") {
    const reason = orders.length > 1 ? "ambiguous_accession" : "unknown_accession";
    await tx.insert("rawPayloads", { ...raw, decision: "quarantined", reason });
    await tx.insert("labQuarantine", { id: quarantineRecordId(labId, eventId), labId, externalSampleId, eventId, reason, status: "open", receivedAt });
    return { decision: "quarantined", reason, eventId };
  }
  await tx.insert("rawPayloads", { ...raw, decision: "applied" });
  const order = orders[0].data;
  const sampleId = sampleRecordId(labId, externalSampleId);
  const existing = await tx.read("samples", sampleId);
  if (existing?.data.status === SAMPLE_STATUSES.COMPLETE) return { decision: "applied", eventId, status: SAMPLE_STATUSES.COMPLETE, unchanged: true };
  const sample = existing ? { ...existing.data, status, updatedAt: receivedAt, statusReceivedAt: ingest.receivedAt ?? null }
    : { id: sampleId, labId, externalSampleId, orderId: order.id, clientId: order.clientId, patientId: order.patientId ?? null,
      testPanelCode: ingest.testPanelCode ?? order.testPanelCode ?? null, panelName: order.panelName ?? "Blood Test", price: order.price ?? 0,
      collectedAt: order.sampleTakenAt ?? null, processedAt: null, receivedAt, status, reportState: null, sourceRevision: null,
      currentOrder: null, currentOrderKind: null, currentDeliveryKey: null, currentObservationIds: [], currentObservations: [], deliveries: [],
      createdAt: receivedAt, updatedAt: receivedAt, statusReceivedAt: ingest.receivedAt ?? null };
  if (existing) await tx.update("samples", sample, existing.revision);
  else await tx.insert("samples", sample);
  return { decision: "applied", eventId, status };
}

export const isIngestConflict = error => error instanceof RepositoryError && error.code === "EVENT_CONFLICT";
