import { applyImulabDisplayRanges, MARKER_DEFINITIONS } from "../markerCatalog.mjs";
import { MARKER_STATUSES, parseNumericResult, SAMPLE_STATUSES } from "../canonical.mjs";
import { isPlaceholderSecret } from "../ids.mjs";
import { lookupMarkerKey } from "../db.mjs";
import { ORDER_CATALOG } from "../orderCatalog.mjs";

export const ALDERLEY_LAB_ID = "alderley";

/**
 * Lab-code → IMULAB marker key. Vendor mnemonics stay in this adapter.
 */
export const ALDERLEY_MARKER_MAP = [
  { labCode: "BIC", markerKey: "bicarbonate" },
  { labCode: "CL", markerKey: "chloride" },
  { labCode: "NA", markerKey: "sodium" },
  { labCode: "K", markerKey: "potassium" },
  { labCode: "ALB", markerKey: "albumin" },
  { labCode: "ALT", markerKey: "alt" },
  { labCode: "ALP", markerKey: "alp" },
  { labCode: "AST", markerKey: "ast" },
  { labCode: "GGT", markerKey: "ggt" },
  { labCode: "HBA1", markerKey: "hba1c" },
  { labCode: "AB12", markerKey: "b12" },
  { labCode: "B12", markerKey: "b12" },
  { labCode: "FERR", markerKey: "ferritin" },
  { labCode: "FOL", markerKey: "folate" },
  { labCode: "FOLATE", markerKey: "folate" },
  { labCode: "VITD", markerKey: "vitamin_d" },
  { labCode: "GLU", markerKey: "glucose" },
  { labCode: "IN", markerKey: "insulin" },
  { labCode: "HDL", markerKey: "hdl" },
  { labCode: "LDL", markerKey: "ldl" },
  { labCode: "CHOL", markerKey: "cholesterol" },
  { labCode: "TRIG", markerKey: "triglycerides" },
  { labCode: "NHDL", markerKey: "non_hdl" },
  { labCode: "CHHD", markerKey: "chol_hdl_ratio" },
  { labCode: "APOB", markerKey: "apob" },
  { labCode: "CREA", markerKey: "creatinine" },
  { labCode: "EGFR", markerKey: "egfr" },
  { labCode: "HSCRP", markerKey: "hscrp" },
  { labCode: "TSH", markerKey: "tsh" },
  { labCode: "FT3", markerKey: "free_t3" },
  { labCode: "FT4", markerKey: "free_t4" },
  { labCode: "TEST", markerKey: "testosterone" },
  { labCode: "FTEST", markerKey: "free_testosterone" },
  { labCode: "FAI", markerKey: "fai" },
  { labCode: "SHBG", markerKey: "shbg" },
  { labCode: "OEST", markerKey: "oestradiol" },
  { labCode: "PROG", markerKey: "progesterone" },
  { labCode: "FSH", markerKey: "fsh" },
  { labCode: "LH", markerKey: "lh" },
  { labCode: "PRL", markerKey: "prolactin" },
  { labCode: "DHEAS", markerKey: "dheas" },
  { labCode: "CORT", markerKey: "cortisol" },
  { labCode: "MG", markerKey: "magnesium" },
  { labCode: "ZN", markerKey: "zinc" },
  { labCode: "CU", markerKey: "copper" },
  { labCode: "RBC", markerKey: "rbc" },
  { labCode: "HB", markerKey: "haemoglobin" },
  { labCode: "HCT", markerKey: "hct" },
  { labCode: "MCV", markerKey: "mcv" },
  { labCode: "MCH", markerKey: "mch" },
  { labCode: "MCHC", markerKey: "mchc" },
  { labCode: "RDW", markerKey: "rdw" },
  { labCode: "PLT", markerKey: "platelets" },
  { labCode: "MPV", markerKey: "mpv" },
  { labCode: "WCC", markerKey: "wcc" },
  { labCode: "NEUT", markerKey: "neutrophils" },
  { labCode: "LYMPH", markerKey: "lymphocytes" },
  { labCode: "MONO", markerKey: "monocytes" },
  { labCode: "EOS", markerKey: "eosinophils" },
  { labCode: "BASO", markerKey: "basophils" },
  { labCode: "IRON", markerKey: "iron" },
  { labCode: "TSAT", markerKey: "transferrin_sat" },
  { labCode: "UIBC", markerKey: "uibc" },
  { labCode: "TIBC", markerKey: "tibc" },
  { labCode: "TRF", markerKey: "transferrin" },
  { labCode: "BILI", markerKey: "bilirubin" },
  { labCode: "TP", markerKey: "total_protein" },
  { labCode: "GLOB", markerKey: "globulin" },
  { labCode: "UREA", markerKey: "urea" },
  { labCode: "URIC", markerKey: "uric_acid" },
  { labCode: "CK", markerKey: "ck" },
  { labCode: "LDH", markerKey: "ldh" },
];

const INTERPRETATION_TO_STATUS = {
  N: MARKER_STATUSES.OPTIMAL,
  NOR: MARKER_STATUSES.OPTIMAL,
  NORMAL: MARKER_STATUSES.OPTIMAL,
  WN: MARKER_STATUSES.OPTIMAL,
  L: MARKER_STATUSES.LOW,
  LOW: MARKER_STATUSES.LOW,
  LL: MARKER_STATUSES.LOW,
  CL: MARKER_STATUSES.LOW,
  H: MARKER_STATUSES.HIGH,
  HIGH: MARKER_STATUSES.HIGH,
  HH: MARKER_STATUSES.HIGH,
  CH: MARKER_STATUSES.HIGH,
  B: MARKER_STATUSES.BORDERLINE,
  BL: MARKER_STATUSES.BORDERLINE,
  BORDERLINE: MARKER_STATUSES.BORDERLINE,
};

function env(name, fallback = "") {
  return String(process.env[name] || fallback).trim();
}

function alderleyConfig() {
  return {
    apiBaseUrl: env("ALDERLEY_API_BASE_URL") || env("ALL_API_BASE_URL"),
    ordersUrl: env("ALDERLEY_ORDERS_URL") || env("ALL_ORDERS_URL"),
    getUrl: env("ALDERLEY_GET_URL") || env("ALL_GET_URL"),
    apiKey: env("ALDERLEY_API_KEY") || env("ALL_API_KEY"),
    webhookSecret: env("ALDERLEY_WEBHOOK_SECRET") || env("ALL_WEBHOOK_SECRET"),
  };
}

function headerValue(req, name) {
  const raw = req.headers?.[name.toLowerCase()] ?? req.headers?.[name];
  return Array.isArray(raw) ? raw[0] : raw;
}

function isLabErrorCode(raw) {
  return typeof raw === "string" && /^[A-Za-z]{3,6}$/.test(raw.trim());
}

function mapInterpretation(code, numeric, rule) {
  const key = String(code || "").trim().toUpperCase();
  if (INTERPRETATION_TO_STATUS[key]) return INTERPRETATION_TO_STATUS[key];
  if (numeric == null || !rule) return MARKER_STATUSES.BORDERLINE;
  const range = String(rule).replace(/,/g, ".");
  const upper = range.match(/<\s*(-?\d+(?:\.\d+)?)/);
  if (upper) {
    return numeric < Number(upper[1]) ? MARKER_STATUSES.OPTIMAL : MARKER_STATUSES.HIGH;
  }
  const lower = range.match(/>\s*(-?\d+(?:\.\d+)?)/);
  if (lower) {
    return numeric > Number(lower[1]) ? MARKER_STATUSES.OPTIMAL : MARKER_STATUSES.LOW;
  }
  const pair = range.match(/(-?\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(-?\d+(?:\.\d+)?)/i);
  if (pair) {
    const min = Number(pair[1]);
    const max = Number(pair[2]);
    if (numeric < min) return MARKER_STATUSES.LOW;
    if (numeric > max) return MARKER_STATUSES.HIGH;
    return MARKER_STATUSES.OPTIMAL;
  }
  return MARKER_STATUSES.BORDERLINE;
}

function resolveMarkerKeyFromLabCode(labCode, biomarkerName) {
  const mapped = lookupMarkerKey(ALDERLEY_LAB_ID, labCode);
  if (mapped) return mapped;
  const code = String(labCode || "").trim().toUpperCase();
  const row = ALDERLEY_MARKER_MAP.find((entry) => entry.labCode === code);
  if (row) return row.markerKey;
  const name = String(biomarkerName || "").trim().toLowerCase();
  const byName = MARKER_DEFINITIONS.find(
    (def) => def.name.toLowerCase() === name || def.aliases.includes(name) || def.key === name
  );
  return byName?.key || (name.replace(/[^a-z0-9]+/g, "_") || "unknown");
}

function mapAlderleyStatus(statusCode, statusText) {
  const code = Number(statusCode);
  if (code === 3 || String(statusText || "").toLowerCase() === "complete") {
    return SAMPLE_STATUSES.COMPLETE;
  }
  if (code === 2 || /pending/i.test(String(statusText || ""))) {
    return SAMPLE_STATUSES.PENDING_SAMPLE;
  }
  if (code === 1) return SAMPLE_STATUSES.ORDERED;
  return SAMPLE_STATUSES.RECEIVED;
}

function toResultsIngest(payload) {
  const sampleID = payload.sampleID || payload.sampleId || payload.sampleid;
  if (!sampleID) return null;
  const patient = payload.patientDetails || {};
  const markers = (payload.biomarkerResults || []).map((row) => {
    const raw = row.result;
    const numeric = isLabErrorCode(raw) ? null : parseNumericResult(raw);
    const markerKey = resolveMarkerKeyFromLabCode(row.biomarkerId, row.biomarkerName);
    return applyImulabDisplayRanges({
      markerKey,
      sourceAnalyteCode: row.biomarkerId == null ? null : String(row.biomarkerId).slice(0, 64),
      name: row.biomarkerName || markerKey,
      valueRaw: raw == null ? "" : String(raw),
      valueNumeric: numeric,
      unit: row.unit || "",
      status:
        numeric == null && isLabErrorCode(raw)
          ? MARKER_STATUSES.BORDERLINE
          : mapInterpretation(row.interpretation, numeric, row.interpretationRule),
      referenceRange: row.interpretationRule || undefined,
    });
  });

  return {
    labId: ALDERLEY_LAB_ID,
    externalSampleId: String(sampleID).trim(),
    collectedAt: payload.sampleTakenAt || payload.sampleTaken || null,
    processedAt: payload.processedAt || null,
    patient: {
      firstName: patient.firstName,
      lastName: patient.lastName,
      sex: patient.sex,
      dateOfBirth: patient.dateOfBirth,
    },
    markers,
    rawPayload: payload,
  };
}

function toStatusIngest(payload) {
  const sampleID = payload.sampleid || payload.sampleID || payload.sampleId;
  if (!sampleID) return null;
  return {
    labId: ALDERLEY_LAB_ID,
    externalSampleId: String(sampleID).trim(),
    status: mapAlderleyStatus(payload.statuscode, payload.status),
    receivedAt: payload.labreceivetime || payload.labReceiveTime || null,
    testPanelCode: payload.testpanel || payload.testPanel || null,
    patient: {
      firstName: payload.firstname || payload.firstName,
      lastName: payload.lastname || payload.lastName,
      sex: payload.gender || payload.Gender,
      dateOfBirth: payload.dob || payload.DOB,
    },
    rawPayload: payload,
  };
}

export const alderleyAdapter = {
  labId: ALDERLEY_LAB_ID,

  markerMap() {
    return ALDERLEY_MARKER_MAP.map((row) => ({
      labId: ALDERLEY_LAB_ID,
      labCode: row.labCode,
      markerKey: row.markerKey,
    }));
  },

  verifyWebhook(req) {
    const { webhookSecret } = alderleyConfig();
    // A missing or placeholder secret is never an open door (LAB-04). The reviewed application server verifies
    // callbacks in labIngress.mjs; this check remains for the prototype router and must also refuse.
    if (isPlaceholderSecret(webhookSecret)) return false;
    const bearer = String(headerValue(req, "authorization") || "");
    const token = bearer.replace(/^Bearer\s+/i, "").trim();
    const headerSecret = String(headerValue(req, "x-lab-webhook-secret") || "").trim();
    return token === webhookSecret || headerSecret === webhookSecret;
  },

  parseResults(body) {
    if (!body || typeof body !== "object") return [];
    if (Array.isArray(body)) {
      return body.map(toResultsIngest).filter(Boolean);
    }
    if (Array.isArray(body.biomarkerResults) || body.sampleID || body.sampleId) {
      const ingest = toResultsIngest(body);
      return ingest ? [ingest] : [];
    }
    const batches = body.results || body.records || [];
    if (Array.isArray(batches)) {
      return batches
        .map((row) => (row.biomarkerResults ? toResultsIngest(row) : null))
        .filter(Boolean);
    }
    return [];
  },

  parseStatus(body) {
    if (!body || typeof body !== "object") return [];
    if (Array.isArray(body)) return body.map(toStatusIngest).filter(Boolean);
    if (Array.isArray(body.records)) return body.records.map(toStatusIngest).filter(Boolean);
    const ingest = toStatusIngest(body);
    return ingest ? [ingest] : [];
  },

  // The code string comes from the order catalogue, the one source of panel codes (LAB-08 QA F1). An unknown
  // name yields null so a caller refuses rather than sending another panel's codes under this name.
  defaultTestPanel(panelName) {
    const name = String(panelName || "").trim().toLowerCase();
    const entry = Object.values(ORDER_CATALOG).find(panel => panel.labId === ALDERLEY_LAB_ID && panel.panelName.toLowerCase() === name);
    return entry ? entry.testPanelCode : null;
  },

  buildOrderPayload({ externalSampleId, patient, testPanelCode, sampleTakenAt }) {
    const dob = formatDob(patient?.dateOfBirth);
    const firstName = patient?.firstName || "IMULAB";
    const lastName = patient?.lastName || externalSampleId;
    return {
      sampleID: externalSampleId,
      testPanel: testPanelCode,
      firstName,
      lastName,
      Gender: normalizeGender(patient?.sex),
      DOB: dob,
      sampleTaken: sampleTakenAt,
    };
  },

  async postOrder(payload) {
    const { ordersUrl, apiBaseUrl, apiKey } = alderleyConfig();
    const url = ordersUrl || (apiBaseUrl ? `${apiBaseUrl.replace(/\/+$/, "")}/orders` : "");
    if (!url || isPlaceholderSecret(apiKey)) {
      return { skipped: true, reason: "Lab credentials are stubbed.", status: null, body: null };
    }

    const response = await fetch(url, {
      method: "POST",
      // Alderley confirmed the key travels in x-api-key (vendor answer 1, 2 November 2026).
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify(payload),
    });
    const text = await response.text();
    let parsed = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    return { skipped: false, status: response.status, body: parsed };
  },

  async getByBarcode(externalSampleId) {
    const { getUrl, apiBaseUrl, apiKey } = alderleyConfig();
    const base = getUrl || apiBaseUrl;
    if (!base || isPlaceholderSecret(apiKey)) {
      return { skipped: true, reason: "Lab credentials are stubbed.", status: null, body: null };
    }
    const url = new URL(base);
    url.searchParams.set("barcode", externalSampleId);
    const response = await fetch(url, {
      headers: { "x-api-key": apiKey },
    });
    const body = await response.json().catch(() => null);
    return { skipped: false, status: response.status, body };
  },
};

function formatDob(value) {
  if (!value) return "01/01/1990";
  const iso = String(value).trim();
  const isoMatch = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  const ukMatch = iso.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ukMatch) return iso;
  return "01/01/1990";
}

function normalizeGender(value) {
  const raw = String(value || "").trim().toUpperCase();
  if (raw.startsWith("F")) return "F";
  if (raw.startsWith("M")) return "M";
  return "M";
}
