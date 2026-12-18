import { fail } from "./errors.mjs";

export const collections = Object.freeze({
  users: "users",
  patients: "patients",
  orders: "orders",
  samples: "samples",
  markerResults: "marker_results",
  rawPayloads: "raw_payloads",
  labMarkerMap: "lab_marker_map",
  consents: "consents",
});

// Operation records may name the authenticated subject before it is known; the session authority substitutes it.
export const SUBJECT_RECORD_ID = "$subject";

// Collections added after the legacy import contract. They are deliberately not part of `collections`,
// because a legacy snapshot must contain exactly the original eight.
export const profileCollections = Object.freeze({ athleteProfiles: "athlete_profiles" });
// LAB-04: deliveries that cannot be trusted to an order. Held apart from every athlete-owned collection.
export const labCollections = Object.freeze({ labQuarantine: "lab_quarantine" });
export const repositoryCollections = Object.freeze({ ...collections, ...profileCollections, ...labCollections });

// Columns a transaction may search by, per table. Each is the primary key or a generated column with an index
// or unique constraint behind it, so a lookup is bounded and its meaning is fixed by the migration.
export const findColumns = Object.freeze({
  users: ["id"],
  patients: ["id", "client_id"],
  orders: ["id", "client_id", "lab_id", "accession_id"],
  samples: ["id", "client_id", "order_id", "lab_id", "accession_id"],
  marker_results: ["id", "sample_id"],
  raw_payloads: ["id"],
  lab_marker_map: ["lab_id", "lab_code"],
  consents: ["client_id", "partner_id"],
  athlete_profiles: ["id"],
  lab_quarantine: ["id", "lab_id", "accession_id"],
});

export function tableFor(collection) {
  if (!Object.hasOwn(repositoryCollections, collection)) fail("INVALID_COLLECTION");
  return `imulab_private.${repositoryCollections[collection]}`;
}

export function requireText(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 512) fail("INVALID_INPUT");
  return value;
}

export function assertJson(value) {
  if (value === null || typeof value === "boolean" || typeof value === "string") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (Array.isArray(value)) {
    for (const entry of value) assertJson(entry);
    return;
  }
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    for (const [key, entry] of Object.entries(value)) {
      if (/password|token|secret|authorization|cookie|credential|^(hash|salt|pwd|passphrase)$/i.test(key)) fail("CREDENTIAL_IMPORT_FORBIDDEN");
      assertJson(entry);
    }
    return;
  }
  fail("INVALID_JSON");
}

export function validateRecord(record) {
  assertJson(record);
  requireText(record?.id);
  if (record.revision !== undefined && (!Number.isSafeInteger(record.revision) || record.revision < 1)) {
    fail("INVALID_REVISION");
  }
}
