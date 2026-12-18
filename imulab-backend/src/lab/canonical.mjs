/**
 * IMULAB canonical lab model. Lab adapters map into these shapes.
 * Do not put vendor field names here.
 */

export const SAMPLE_STATUSES = Object.freeze({
  ORDERED: "ordered",
  PENDING_SAMPLE: "pending_sample",
  RECEIVED: "received",
  COMPLETE: "complete",
  ERROR: "error",
});

export const MARKER_STATUSES = Object.freeze({
  OPTIMAL: "optimal",
  BORDERLINE: "borderline",
  HIGH: "high",
  LOW: "low",
});

export function nowIso() {
  return new Date().toISOString();
}

export function toDateOnly(value) {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export function parseNumericResult(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(",", ".");
  if (!/^[+-]?\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function slugifyMarkerKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

/**
 * @typedef {object} CanonicalPatientInput
 * @property {string} [clientId]
 * @property {string} [firstName]
 * @property {string} [lastName]
 * @property {string} [sex]
 * @property {string} [dateOfBirth]
 */

/**
 * @typedef {object} CanonicalMarkerInput
 * @property {string} markerKey
 * @property {string} name
 * @property {string} valueRaw
 * @property {number | null} valueNumeric
 * @property {string} unit
 * @property {"optimal" | "borderline" | "high" | "low"} status
 * @property {string} [referenceRange]
 * @property {string} [optimalRange]
 */

/**
 * @typedef {object} CanonicalResultsIngest
 * @property {string} labId
 * @property {string} externalSampleId
 * @property {string} [collectedAt]
 * @property {string} [processedAt]
 * @property {string} [receivedAt]
 * @property {string} [testPanelCode]
 * @property {string} [panelName]
 * @property {number} [price]
 * @property {string} [clientId]
 * @property {CanonicalPatientInput} [patient]
 * @property {CanonicalMarkerInput[]} markers
 * @property {unknown} rawPayload
 */

/**
 * @typedef {object} CanonicalStatusIngest
 * @property {string} labId
 * @property {string} externalSampleId
 * @property {string} status
 * @property {string} [receivedAt]
 * @property {string} [testPanelCode]
 * @property {CanonicalPatientInput} [patient]
 * @property {unknown} rawPayload
 */
