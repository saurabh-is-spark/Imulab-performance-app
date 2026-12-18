import { getLabAdapter } from "../lab/adapters/registry.mjs";
import { mintExternalSampleId } from "../lab/ids.mjs";
import { createCanonicalOrder, LabOrderConflictError, patientForClient } from "../lab/upsert.mjs";
import { findUserById, findOrder, findSample, appendRawPayload } from "../lab/db.mjs";
import { SAMPLE_STATUSES, nowIso } from "../lab/canonical.mjs";
import { sampleToPanel } from "../lab/mapToPanel.mjs";
import { requestId, sendRequestError } from "../http.mjs";

function defaultLabId() {
  return (process.env.DEFAULT_LAB_ID || "alderley").trim();
}

function splitName(name) {
  const parts = String(name || "").trim().split(/\s+/);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" ") || "",
  };
}

function patientFromUser(user) {
  const names = splitName(user?.name);
  return {
    clientId: user.id,
    firstName: names.firstName,
    lastName: names.lastName,
    sex: user.sex || null,
    dateOfBirth: user.dateOfBirth || user.dateOfBirthIso || null,
  };
}

export async function handleCreatePanelForClient({
  req,
  res,
  clientId,
  readJsonBody,
  sendJson,
  sendError,
}) {
  const user = findUserById(clientId);
  if (!user || user.role !== "client") {
    sendError(res, 404, "Client not found.");
    return;
  }

  let body = {};
  try {
    body = await readJsonBody(req);
  } catch {
    sendError(res, 400, "Invalid JSON body.");
    return;
  }

  const labId = String(body.labId || defaultLabId()).trim();
  const adapter = getLabAdapter(labId);
  if (!adapter) {
    sendError(res, 404, "Unknown lab.");
    return;
  }

  const panelName = body.name || body.panelName || "Blood Test";
  const testPanelCode =
    body.testPanelCode ||
    (typeof adapter.defaultTestPanel === "function" ? adapter.defaultTestPanel(panelName) : "CUSTOM");
  if (!testPanelCode) {
    sendError(res, 400, "Unknown panel.");
    return;
  }
  const sampleTakenAt = body.sampleTaken || new Date().toISOString();
  const patient = { ...patientFromUser(user), ...patientForClient(clientId), ...body.patient };

  let externalSampleId = String(body.externalSampleId || "").trim();
  if (!externalSampleId) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = mintExternalSampleId(labId);
      if (!findOrder(labId, candidate) && !findSample(labId, candidate)) {
        externalSampleId = candidate;
        break;
      }
    }
  }
  if (!externalSampleId) {
    sendError(res, 500, "Unable to mint a unique sample identifier.");
    return;
  }

  const outboundPayload = adapter.buildOrderPayload({
    externalSampleId,
    patient,
    testPanelCode,
    sampleTakenAt,
  });

  let labResult = { skipped: true, status: null, body: null, reason: "No outbound adapter." };
  try {
    labResult = await adapter.postOrder(outboundPayload);
  } catch {
    labResult = {
      skipped: false,
      status: 0,
      body: { error: "Lab order submission failed." },
    };
  }

  appendRawPayload({
    labId,
    externalSampleId,
    direction: "outbound",
    kind: "order",
    payloadJson: outboundPayload,
  });

  try {
    createCanonicalOrder({
      labId,
      externalSampleId,
      clientId,
      testPanelCode,
      panelName,
      sampleTakenAt,
      patient,
      outboundPayload,
      labResponse: labResult.body,
      httpStatus: labResult.status,
    });
  } catch (error) {
    if (error instanceof LabOrderConflictError) {
      sendJson(res, 409, { error: {
        code: "IDEMPOTENCY_CONFLICT",
        message: "Lab order already exists.",
        requestId: requestId(req),
        retryable: false,
      } });
    } else {
      sendRequestError(req, res, error);
    }
    return;
  }

  const sample = findSample(labId, externalSampleId);
  sendJson(res, 201, sampleToPanel(sample, []));
}

export function defaultLabOrderNowIso() {
  return nowIso();
}
