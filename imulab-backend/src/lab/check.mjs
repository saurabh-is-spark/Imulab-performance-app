import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { resetStoreForTests } from "./db.mjs";
import { upsertLabMarkerMap } from "./db.mjs";
import { alderleyAdapter } from "./adapters/alderley.mjs";
import { upsertCanonicalResults } from "./upsert.mjs";
import { listPanelsForClient } from "./mapToPanel.mjs";

process.env.IMULAB_LAB_DB_PATH = path.join(os.tmpdir(), `imulab-lab-check-${process.pid}.json`);
resetStoreForTests({});
upsertLabMarkerMap(alderleyAdapter.markerMap());

const first = alderleyAdapter.parseResults({
  sampleID: "CHECKSMP001",
  processedAt: "2026-06-12T15:18",
  sampleTakenAt: "2026-06-10T13:59",
  patientDetails: {
    dateOfBirth: "1990-01-01",
    sex: "M",
    firstName: "John",
    lastName: "Doe",
  },
  biomarkerResults: [
    {
      biomarkerId: "BIC",
      biomarkerName: "Bicarbonate",
      result: "23.4",
      unit: "mmol/L",
      interpretation: "N",
      interpretationRule: "22.0 - 30.0",
    },
    {
      biomarkerId: "FERR",
      biomarkerName: "Ferritin",
      result: "35",
      unit: "µg/L",
      interpretation: "L",
      interpretationRule: "30 - 400",
    },
  ],
});

const second = alderleyAdapter.parseResults({
  sampleID: "CHECKSMP002",
  processedAt: "2026-08-12T10:00",
  sampleTakenAt: "2026-08-11T09:00",
  patientDetails: {
    dateOfBirth: "1990-01-01",
    sex: "M",
    firstName: "John",
    lastName: "Doe",
  },
  biomarkerResults: [
    {
      biomarkerId: "BIC",
      biomarkerName: "Bicarbonate",
      result: "24.1",
      unit: "mmol/L",
      interpretation: "N",
      interpretationRule: "22.0 - 30.0",
    },
    {
      biomarkerId: "FERR",
      biomarkerName: "Ferritin",
      result: "48",
      unit: "µg/L",
      interpretation: "B",
      interpretationRule: "30 - 400",
    },
    {
      biomarkerId: "HDL",
      biomarkerName: "HDL Cholesterol",
      result: "HAEM",
      unit: "mmol/L",
      interpretation: "N",
      interpretationRule: "> 1.20",
    },
  ],
});

assert.equal(first.length, 1);
assert.equal(first[0].labId, "alderley");
assert.equal(first[0].externalSampleId, "CHECKSMP001");
assert.equal(first[0].markers[0].markerKey, "bicarbonate");
assert.equal(first[0].markers[0].status, "optimal");
assert.equal(first[0].markers[1].markerKey, "ferritin");
assert.equal(first[0].markers[1].status, "low");
assert.equal(first[0].markers[1].referenceRange, "30 - 400");
assert.equal(first[0].markers[1].optimalRange, undefined);

first[0].clientId = "3";
second[0].clientId = "3";
upsertCanonicalResults(first[0]);
upsertCanonicalResults(second[0]);

const panels = listPanelsForClient("3");
assert.equal(panels.length, 2);
const keys = new Set(panels.flatMap((panel) => panel.markers.map((marker) => marker.key)));
assert.equal(keys.has("bicarbonate"), true);
assert.equal(keys.has("ferritin"), true);

const hdl = panels.flatMap((panel) => panel.markers).find((marker) => marker.key === "hdl");
assert.ok(hdl);
assert.equal(hdl.numeric, false);
assert.equal(hdl.rawResult, "HAEM");

const trendable = panels.flatMap((panel) =>
  panel.markers.filter((marker) => marker.key === "bicarbonate" && marker.numeric)
);
assert.equal(trendable.length, 2);

const payload = JSON.stringify(alderleyAdapter.buildOrderPayload({
  externalSampleId: "IMUSAMPLETEST1",
  patient: { firstName: "John", lastName: "Doe", sex: "M", dateOfBirth: "1990-01-01" },
  testPanelCode: "ALT+ALP+ALB",
  sampleTakenAt: "2024-12-28T15:44:00Z",
}));
assert.ok(payload.includes('"sampleID":"IMUSAMPLETEST1"'));
assert.ok(payload.includes('"Gender":"M"'));
assert.ok(payload.includes('"DOB":"01/01/1990"'));

try {
  fs.unlinkSync(process.env.IMULAB_LAB_DB_PATH);
} catch {
  // ignore
}

console.log("lab adapter/canonical checks passed");
