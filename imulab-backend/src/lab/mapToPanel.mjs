import { SAMPLE_STATUSES } from "./canonical.mjs";
import { getStore, listMarkerResultsForSample, listSamplesForClient } from "./db.mjs";
import { applyImulabDisplayRanges, displayNameForMarker } from "./markerCatalog.mjs";

function panelIdForSample(sample) {
  return sample.id;
}

function dateForSample(sample) {
  const source = sample.collectedAt || sample.processedAt || sample.createdAt;
  if (!source) return new Date().toISOString().slice(0, 10);
  return String(source).slice(0, 10);
}

function markerToApi(row) {
  const numeric = typeof row.valueNumeric === "number" && Number.isFinite(row.valueNumeric);
  const overlay = applyImulabDisplayRanges({
    markerKey: row.markerKey,
    valueNumeric: numeric ? row.valueNumeric : null,
    status: row.status,
    referenceRange: row.referenceRange,
    optimalRange: row.optimalRange,
  });
  return {
    id: row.id,
    key: row.markerKey,
    name: displayNameForMarker(row.markerKey, row.name),
    value: numeric ? row.valueNumeric : 0,
    unit: row.unit || "",
    status: overlay.status,
    referenceRange: overlay.referenceRange || undefined,
    optimalRange: overlay.optimalRange || undefined,
    rawResult: row.valueRaw,
    numeric,
  };
}

export function sampleToPanel(sample, markerRows) {
  return {
    id: panelIdForSample(sample),
    clientId: sample.clientId,
    name: sample.panelName || "Blood Test",
    price: sample.price ?? 0,
    date: dateForSample(sample),
    markers: (markerRows || []).map(markerToApi),
  };
}

export function listPanelsForClient(clientId, { includePending = false } = {}) {
  const samples = listSamplesForClient(clientId).slice().sort((a, b) => {
    return dateForSample(b).localeCompare(dateForSample(a));
  });

  return samples
    .map((sample) => {
      const rows = listMarkerResultsForSample(sample.id);
      if (!rows.length && !includePending) return null;
      if (!rows.length && sample.status === SAMPLE_STATUSES.COMPLETE) return null;
      return sampleToPanel(sample, rows);
    })
    .filter(Boolean);
}

export function getPanelBySampleId(panelId) {
  const sample = getStore().samples.find((entry) => entry.id === panelId);
  if (!sample) return null;
  return sampleToPanel(sample, listMarkerResultsForSample(sample.id));
}

export function getPanelForClient(panelId, clientId) {
  const panel = getPanelBySampleId(panelId);
  if (!panel || panel.clientId !== clientId) return null;
  return panel;
}
