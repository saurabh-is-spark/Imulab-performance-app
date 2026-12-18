import { getLabAdapter } from "../lab/adapters/registry.mjs";
import { upsertCanonicalResults, upsertCanonicalStatus } from "../lab/upsert.mjs";
import { nowTimestamp } from "../store.mjs";

function unauthorized(res, sendError) {
  sendError(res, 401, "Unauthorized lab webhook.");
}

export async function handleLabResultsWebhook({
  req,
  res,
  labId,
  readJsonBody,
  sendJson,
  sendError,
}) {
  const adapter = getLabAdapter(labId);
  if (!adapter) {
    sendError(res, 404, "Unknown lab.");
    return;
  }
  if (!adapter.verifyWebhook(req)) {
    unauthorized(res, sendError);
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendError(res, 400, "Invalid JSON body.");
    return;
  }

  const batches = adapter.parseResults(body);
  if (!batches.length) {
    sendError(res, 400, "No results payload recognised.");
    return;
  }

  const upserted = [];
  for (const ingest of batches) {
    const result = upsertCanonicalResults(ingest);
    upserted.push({
      labId,
      externalSampleId: ingest.externalSampleId,
      sampleId: result.sample.id,
      markerCount: result.markerResults.length,
    });
  }

  sendJson(res, 200, {
    accepted: true,
    labId,
    receivedAt: nowTimestamp(),
    upsertedCount: upserted.length,
    upserted,
  });
}

export async function handleLabStatusWebhook({
  req,
  res,
  labId,
  readJsonBody,
  sendJson,
  sendError,
}) {
  const adapter = getLabAdapter(labId);
  if (!adapter) {
    sendError(res, 404, "Unknown lab.");
    return;
  }
  if (!adapter.verifyWebhook(req)) {
    unauthorized(res, sendError);
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendError(res, 400, "Invalid JSON body.");
    return;
  }

  const batches = adapter.parseStatus(body);
  if (!batches.length) {
    sendError(res, 400, "No status payload recognised.");
    return;
  }

  const upserted = [];
  for (const ingest of batches) {
    const sample = upsertCanonicalStatus(ingest);
    upserted.push({
      labId,
      externalSampleId: ingest.externalSampleId,
      sampleId: sample.id,
      status: sample.status,
    });
  }

  sendJson(res, 200, {
    accepted: true,
    labId,
    receivedAt: nowTimestamp(),
    upsertedCount: upserted.length,
    upserted,
  });
}

export async function handleLabReconcile({
  req,
  res,
  labId,
  readJsonBody,
  sendJson,
  sendError,
}) {
  const adapter = getLabAdapter(labId);
  if (!adapter) {
    sendError(res, 404, "Unknown lab.");
    return;
  }
  if (!adapter.verifyWebhook(req)) {
    unauthorized(res, sendError);
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendError(res, 400, "Invalid JSON body.");
    return;
  }

  const externalSampleId = String(body.externalSampleId || body.barcode || body.sampleID || "").trim();
  if (!externalSampleId) {
    sendError(res, 400, "externalSampleId is required.");
    return;
  }

  if (typeof adapter.getByBarcode !== "function") {
    sendError(res, 501, "This lab does not support barcode reconcile.");
    return;
  }

  const pulled = await adapter.getByBarcode(externalSampleId);
  if (pulled.skipped) {
    sendJson(res, 200, {
      accepted: true,
      labId,
      externalSampleId,
      skipped: true,
      reason: pulled.reason,
    });
    return;
  }

  const statusBatches = adapter.parseStatus(pulled.body || {});
  for (const ingest of statusBatches) {
    upsertCanonicalStatus(ingest);
  }
  const resultBatches = adapter.parseResults(pulled.body || {});
  for (const ingest of resultBatches) {
    upsertCanonicalResults(ingest);
  }

  sendJson(res, 200, {
    accepted: true,
    labId,
    externalSampleId,
    skipped: false,
    httpStatus: pulled.status,
    statusCount: statusBatches.length,
    resultCount: resultBatches.length,
  });
}
