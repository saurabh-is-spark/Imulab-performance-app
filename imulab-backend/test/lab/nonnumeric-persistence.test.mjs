import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { numericResultFixtures } from "./fixtures/lab-events.mjs";

test("current adapter/store/panel path preserves nonnumeric values after reload", async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "imulab-lab-03-"));
  const previousPath = process.env.IMULAB_LAB_DB_PATH;
  const originalFetch = globalThis.fetch;
  process.env.IMULAB_LAB_DB_PATH = path.join(directory, "lab-store.json");
  globalThis.fetch = () => { throw new Error("Lab regression tests prohibit outbound requests."); };

  try {
    const { resetStoreForTests, reloadStore, getStore } = await import("../../src/lab/db.mjs");
    const { alderleyAdapter } = await import("../../src/lab/adapters/alderley.mjs");
    const { createCanonicalOrder, upsertCanonicalResults } = await import("../../src/lab/upsert.mjs");
    const { listPanelsForClient } = await import("../../src/lab/mapToPanel.mjs");
    resetStoreForTests({});

    for (const [index, fixture] of numericResultFixtures.entries()) {
      const externalSampleId = `SYNTHETIC-NONNUMERIC-${index}`;
      const patient = { firstName: "Synthetic", lastName: "Fixture", dateOfBirth: "2000-01-01" };
      createCanonicalOrder({
        labId: "alderley", externalSampleId, clientId: "synthetic-athlete-001", patient,
        testPanelCode: "SYNTHETIC-PANEL", sampleTakenAt: "2026-01-01T09:00:00Z",
      });
      const [ingest] = alderleyAdapter.parseResults({
        sampleID: externalSampleId,
        patientDetails: patient,
        biomarkerResults: [{
          biomarkerId: "HDL", biomarkerName: "HDL Cholesterol", result: fixture.raw,
          unit: "mmol/L", interpretation: "N", interpretationRule: "> 1.20",
        }],
      });
      const result = upsertCanonicalResults(ingest);
      reloadStore();
      const row = getStore().markerResults.find((entry) => entry.sampleId === result.sample.id);
      assert.equal(row.valueNumeric, fixture.numeric);
      const panel = listPanelsForClient("synthetic-athlete-001").find((entry) => entry.id === result.sample.id);
      assert.equal(panel.markers[0].numeric, fixture.numeric !== null);
      assert.equal(panel.markers[0].rawResult, row.valueRaw);
      if (fixture.numeric === null && fixture.raw !== null) assert.equal(row.valueRaw, fixture.raw);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousPath === undefined) delete process.env.IMULAB_LAB_DB_PATH;
    else process.env.IMULAB_LAB_DB_PATH = previousPath;
    rmSync(directory, { recursive: true, force: true });
  }
});
