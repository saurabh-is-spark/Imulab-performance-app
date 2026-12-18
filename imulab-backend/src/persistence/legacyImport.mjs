import { collections, validateRecord } from "./records.mjs";
import { fail } from "./errors.mjs";
import { fingerprint } from "./repository.mjs";

export function parseSyntheticSnapshot(json, { syntheticOnly, caseId } = {}) {
  if (syntheticOnly !== true || typeof caseId !== "string" || !caseId.startsWith("core04-")) fail("SYNTHETIC_IMPORT_ONLY");
  let snapshot;
  try { snapshot = JSON.parse(json); } catch { fail("CORRUPT_IMPORT"); }
  if (!snapshot || typeof snapshot !== "object" || Object.keys(snapshot).length !== Object.keys(collections).length) fail("INVALID_IMPORT");
  for (const collection of Object.keys(collections)) {
    const records = snapshot[collection];
    if (!Array.isArray(records)) fail("INVALID_IMPORT");
    records.forEach(validateRecord);
    if (new Set(records.map((record) => record.id)).size !== records.length) fail("DUPLICATE_IMPORT_ID");
  }
  return snapshot;
}

export async function importSyntheticSnapshot(repository, context, json, confirmation) {
  const snapshot = parseSyntheticSnapshot(json, confirmation);
  if (context.environment !== "synthetic") fail("SYNTHETIC_IMPORT_ONLY");
  const importContext = { ...context, operation: "synthetic_snapshot_import", fingerprint: fingerprint(snapshot) };
  return repository.withTransaction(importContext, async (tx) => {
    const counts = {};
    for (const collection of Object.keys(collections)) {
      counts[collection] = snapshot[collection].length;
      for (const record of snapshot[collection]) await tx.insert(collection, record);
    }
    return { caseId: confirmation.caseId, counts };
  });
}
