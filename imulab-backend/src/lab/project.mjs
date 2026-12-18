import { applyImulabDisplayRanges, displayNameForMarker } from "./markerCatalog.mjs";

function dateFor(sample) {
  const source = sample.collectedAt || sample.processedAt || sample.createdAt;
  return source ? String(source).slice(0, 10) : null;
}

function markerToApi(row) {
  const numeric = typeof row.valueNumeric === "number" && Number.isFinite(row.valueNumeric);
  const overlay = applyImulabDisplayRanges({ markerKey: row.markerKey, valueNumeric: numeric ? row.valueNumeric : null,
    status: row.status, referenceRange: row.referenceRange, optimalRange: row.optimalRange });
  return {
    id: row.id, key: row.markerKey, name: displayNameForMarker(row.markerKey, row.name),
    // A nonnumeric or bounded result (for example "<0.3" or a lab error code) is null, never zero; the comparator and text stay in rawResult.
    value: numeric ? row.valueNumeric : null, unit: row.unit || "", status: overlay.status,
    referenceRange: overlay.referenceRange || undefined, optimalRange: overlay.optimalRange || undefined,
    rawResult: row.valueRaw, numeric,
  };
}

/**
 * The athlete-facing panel for one sample, from durable records. Only the sample's current observation set is
 * shown; superseded deliveries stay in storage. Review is a separate state and is never invented here.
 */
export function panelFromRecords(sampleRecord, markerRecords) {
  const sample = sampleRecord.data ?? sampleRecord;
  const currentIds = new Set(sample.currentObservationIds ?? []);
  const current = (markerRecords ?? []).map(entry => entry.data ?? entry).filter(row => currentIds.has(row.id))
    .sort((left, right) => left.id.localeCompare(right.id, "en"));
  return {
    id: sample.id, clientId: sample.clientId, name: sample.panelName || "Blood Test", price: sample.price ?? 0,
    date: dateFor(sample) ?? "", markers: current.map(markerToApi),
    revision: sampleRecord.revision ?? undefined, reportState: sample.reportState ?? null, labId: sample.labId,
    review: { status: "unreviewed" },
  };
}
