import { makeId } from "./ids.mjs";
import { nowIso, SAMPLE_STATUSES, toDateOnly } from "./canonical.mjs";
import {
  appendRawPayload,
  findOrder,
  findPatientByClientId,
  findSample,
  mutateStore,
} from "./db.mjs";

function normalizeSex(value) {
  const raw = String(value || "").trim().toUpperCase();
  if (!raw) return null;
  if (raw.startsWith("F")) return "F";
  if (raw.startsWith("M")) return "M";
  return raw.slice(0, 1);
}

function matchPatient(store, input = {}) {
  if (input.clientId) {
    const byClient = store.patients.find((entry) => entry.clientId === input.clientId);
    if (byClient) return byClient;
  }
  const first = String(input.firstName || "").trim().toLowerCase();
  const last = String(input.lastName || "").trim().toLowerCase();
  const dob = toDateOnly(input.dateOfBirth) || String(input.dateOfBirth || "").trim();
  if (!first && !last && !dob) return null;
  return (
    store.patients.find((entry) => {
      const sameName =
        entry.firstName.trim().toLowerCase() === first &&
        entry.lastName.trim().toLowerCase() === last;
      const sameDob = !dob || entry.dateOfBirth === dob;
      return sameName && sameDob;
    }) || null
  );
}

function upsertPatient(store, input = {}, clientId) {
  const existing = matchPatient(store, { ...input, clientId });
  const next = {
    id: existing?.id || makeId("pat"),
    clientId: clientId || existing?.clientId || input.clientId || null,
    firstName: input.firstName || existing?.firstName || "",
    lastName: input.lastName || existing?.lastName || "",
    sex: normalizeSex(input.sex) || existing?.sex || null,
    dateOfBirth: toDateOnly(input.dateOfBirth) || input.dateOfBirth || existing?.dateOfBirth || null,
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
  if (existing) {
    Object.assign(existing, next, { id: existing.id, createdAt: existing.createdAt });
    return existing;
  }
  store.patients.push(next);
  return next;
}

function resolveClientId(store, { labId, externalSampleId, clientId, patient }) {
  if (clientId) return clientId;
  const order = store.orders.find(
    (entry) => entry.labId === labId && entry.externalSampleId === externalSampleId
  );
  if (order?.clientId) return order.clientId;
  const matchedPatient = matchPatient(store, patient);
  return matchedPatient?.clientId || null;
}

export function upsertCanonicalResults(ingest) {
  const labId = ingest.labId;
  const externalSampleId = String(ingest.externalSampleId || "").trim();
  if (!labId || !externalSampleId) {
    throw new Error("labId and externalSampleId are required.");
  }

  appendRawPayload({
    labId,
    externalSampleId,
    direction: "inbound",
    kind: "results",
    payloadJson: ingest.rawPayload ?? ingest,
  });

  return mutateStore((store) => {
    const clientId = resolveClientId(store, ingest);
    const patient = upsertPatient(store, ingest.patient || {}, clientId);
    const existing = store.samples.find(
      (entry) => entry.labId === labId && entry.externalSampleId === externalSampleId
    );
    const order = store.orders.find(
      (entry) => entry.labId === labId && entry.externalSampleId === externalSampleId
    );

    const sample = {
      id: existing?.id || makeId("smp"),
      labId,
      externalSampleId,
      orderId: order?.id || existing?.orderId || null,
      patientId: patient.id,
      clientId: clientId || existing?.clientId || patient.clientId || null,
      testPanelCode: ingest.testPanelCode || order?.testPanelCode || existing?.testPanelCode || null,
      panelName: ingest.panelName || order?.panelName || existing?.panelName || "Blood Test",
      price: ingest.price ?? existing?.price ?? 0,
      collectedAt: ingest.collectedAt || existing?.collectedAt || null,
      processedAt: ingest.processedAt || existing?.processedAt || null,
      receivedAt: ingest.receivedAt || existing?.receivedAt || null,
      status: SAMPLE_STATUSES.COMPLETE,
      createdAt: existing?.createdAt || nowIso(),
      updatedAt: nowIso(),
    };

    if (existing) {
      Object.assign(existing, sample, { id: existing.id, createdAt: existing.createdAt });
    } else {
      store.samples.push(sample);
    }

    if (order) {
      order.status = SAMPLE_STATUSES.COMPLETE;
      order.updatedAt = nowIso();
    }

    const sampleId = existing?.id || sample.id;
    store.markerResults = store.markerResults.filter((row) => row.sampleId !== sampleId);

    const rows = (ingest.markers || []).map((marker) => ({
      id: makeId("mrk"),
      sampleId,
      labId,
      markerKey: marker.markerKey,
      name: marker.name,
      valueRaw: marker.valueRaw,
      valueNumeric: marker.valueNumeric,
      unit: marker.unit || "",
      status: marker.status,
      referenceRange: marker.referenceRange || null,
      optimalRange: marker.optimalRange || null,
      createdAt: nowIso(),
    }));
    store.markerResults.push(...rows);

    return { sample: existing || sample, markerResults: rows, patient };
  });
}

export function upsertCanonicalStatus(ingest) {
  const labId = ingest.labId;
  const externalSampleId = String(ingest.externalSampleId || "").trim();
  if (!labId || !externalSampleId) {
    throw new Error("labId and externalSampleId are required.");
  }

  appendRawPayload({
    labId,
    externalSampleId,
    direction: "inbound",
    kind: "status",
    payloadJson: ingest.rawPayload ?? ingest,
  });

  return mutateStore((store) => {
    const clientId = resolveClientId(store, ingest);
    if (ingest.patient) upsertPatient(store, ingest.patient, clientId);
    const existing = store.samples.find(
      (entry) => entry.labId === labId && entry.externalSampleId === externalSampleId
    );
    const order = store.orders.find(
      (entry) => entry.labId === labId && entry.externalSampleId === externalSampleId
    );

    const sample = {
      id: existing?.id || makeId("smp"),
      labId,
      externalSampleId,
      orderId: order?.id || existing?.orderId || null,
      patientId: existing?.patientId || null,
      clientId: clientId || existing?.clientId || order?.clientId || null,
      testPanelCode: ingest.testPanelCode || order?.testPanelCode || existing?.testPanelCode || null,
      panelName: order?.panelName || existing?.panelName || "Blood Test",
      collectedAt: existing?.collectedAt || null,
      processedAt: existing?.processedAt || null,
      receivedAt: ingest.receivedAt || existing?.receivedAt || null,
      status: ingest.status || SAMPLE_STATUSES.RECEIVED,
      createdAt: existing?.createdAt || nowIso(),
      updatedAt: nowIso(),
    };

    if (existing) {
      Object.assign(existing, sample, {
        id: existing.id,
        createdAt: existing.createdAt,
        status:
          existing.status === SAMPLE_STATUSES.COMPLETE
            ? SAMPLE_STATUSES.COMPLETE
            : sample.status,
      });
    } else {
      store.samples.push(sample);
    }

    if (order) {
      order.status = existing?.status === SAMPLE_STATUSES.COMPLETE ? SAMPLE_STATUSES.COMPLETE : sample.status;
      order.updatedAt = nowIso();
    }

    return existing || sample;
  });
}

export class LabOrderConflictError extends Error {}

export function createCanonicalOrder({
  labId,
  externalSampleId,
  clientId,
  testPanelCode,
  panelName,
  sampleTakenAt,
  patient,
  outboundPayload,
  labResponse,
  httpStatus,
}) {
  if (findOrder(labId, externalSampleId) || findSample(labId, externalSampleId)) {
    throw new LabOrderConflictError("externalSampleId already exists for this lab.");
  }

  return mutateStore((store) => {
    const patientRow = upsertPatient(store, patient || {}, clientId);
    const now = nowIso();
    const order = {
      id: makeId("ord"),
      labId,
      externalSampleId,
      clientId,
      patientId: patientRow.id,
      testPanelCode,
      panelName: panelName || "Blood Test",
      sampleTakenAt: sampleTakenAt || now,
      status: SAMPLE_STATUSES.ORDERED,
      outboundPayload: outboundPayload || null,
      labResponse: labResponse || null,
      httpStatus: httpStatus ?? null,
      createdAt: now,
      updatedAt: now,
    };
    store.orders.push(order);

    store.samples.push({
      id: makeId("smp"),
      labId,
      externalSampleId,
      orderId: order.id,
      patientId: patientRow.id,
      clientId,
      testPanelCode,
      panelName: order.panelName,
      collectedAt: sampleTakenAt || now,
      processedAt: null,
      receivedAt: null,
      status: SAMPLE_STATUSES.ORDERED,
      createdAt: now,
      updatedAt: now,
    });

    return order;
  });
}

export function patientForClient(clientId) {
  return findPatientByClientId(clientId);
}
