import assert from "node:assert/strict";
import { test } from "node:test";
import { alderleyAdapter, ALDERLEY_MARKER_MAP } from "../../src/lab/adapters/alderley.mjs";
import { getMarkerDefinition } from "../../src/lab/markerCatalog.mjs";

// Codes confirmed by Alderley on 10 November 2026: APOB, ZN, CU. They must land on their own marker keys,
// not on a name-derived fallback, and the keys must exist in the catalogue.
const confirmed = [
  { labCode: "APOB", markerKey: "apob", name: "Apolipoprotein B", result: "0.92", unit: "g/L", rule: "<1.30" },
  { labCode: "ZN", markerKey: "zinc", name: "Zinc", result: "14.2", unit: "µmol/L", rule: "11.0 - 18.0" },
  { labCode: "CU", markerKey: "copper", name: "Copper", result: "16.8", unit: "µmol/L", rule: "11.0 - 22.0" },
];

test("Alderley's confirmed codes for ApoB, zinc and copper map to catalogue markers", () => {
  for (const row of confirmed) {
    assert.equal(ALDERLEY_MARKER_MAP.find(entry => entry.labCode === row.labCode)?.markerKey, row.markerKey);
    assert.equal(getMarkerDefinition(row.markerKey)?.key, row.markerKey);
  }
  const [ingest] = alderleyAdapter.parseResults({
    sampleID: "IMUSYN-TESTCODES0001", processedAt: "2026-11-10T10:00:00", sampleTakenAt: "2026-11-09T09:00:00",
    patientDetails: { dateOfBirth: "1990-01-01", sex: "F", firstName: "IMULAB", lastName: "SYNTHETIC" },
    biomarkerResults: confirmed.map(row => ({ biomarkerId: row.labCode, biomarkerName: row.name, result: row.result, unit: row.unit, interpretation: "N", interpretationRule: row.rule })),
  });
  assert.deepEqual(ingest.markers.map(marker => [marker.markerKey, marker.sourceAnalyteCode, marker.unit, marker.referenceRange]),
    confirmed.map(row => [row.markerKey, row.labCode, row.unit, row.rule]));
});
