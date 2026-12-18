import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogEntry, ORDERABLE_PANELS, PERFORMANCE_BASELINE_CODES } from "../../src/lab/orderCatalog.mjs";
import { buildPerformanceBaselinePayloads } from "../../src/lab/performanceBaselineSeed.mjs";
import { ALDERLEY_MARKER_MAP } from "../../src/lab/adapters/alderley.mjs";

// The orderable Performance Baseline panel must carry exactly the seed's codes, in seed order, with no duplicates,
// every code known to the Alderley adapter, and the whole test-panel string inside the vendor's stated limit.
test("PerformanceBaseline panel matches the seed and the adapter", () => {
  const payloads = buildPerformanceBaselinePayloads();
  const full = payloads.reduce((a, b) => (b.biomarkerResults.length > a.biomarkerResults.length ? b : a));
  const seedCodes = full.biomarkerResults.map(row => row.biomarkerId);
  assert.deepEqual([...PERFORMANCE_BASELINE_CODES], seedCodes);
  assert.equal(new Set(seedCodes).size, seedCodes.length);
  assert.ok(!seedCodes.includes("HCY"), "homocysteine stays deferred");
  const known = new Set(ALDERLEY_MARKER_MAP.map(row => row.labCode));
  assert.deepEqual(seedCodes.filter(code => !known.has(code)), []);
  const entry = catalogEntry("PerformanceBaseline");
  assert.equal(entry.labId, "alderley");
  assert.equal(entry.testPanelCode, seedCodes.join("+"));
  assert.ok(entry.testPanelCode.length <= 500, "vendor testPanel limit of about 500 characters");
  assert.ok(ORDERABLE_PANELS.includes("PerformanceBaseline"));
});
