import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import tls from "node:tls";
import dgram from "node:dgram";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { alderleyAdapter } from "../../../src/lab/adapters/alderley.mjs";
import { getStore, reloadStore, resetStoreForTests } from "../../../src/lab/db.mjs";
import { createCanonicalOrder, upsertCanonicalResults } from "../../../src/lab/upsert.mjs";
import { getPanelBySampleId, getPanelForClient, listPanelsForClient, sampleToPanel } from "../../../src/lab/mapToPanel.mjs";
import {
  applyImulabDisplayRanges, displayNameForMarker, getMarkerDefinition,
  MARKER_DEFINITIONS, resolveMarkerKey,
} from "../../../src/lab/markerCatalog.mjs";

const cases = [
  { name: "vitamin D alternate units", code: "VITD", key: "vitamin_d", raw: "35", numeric: 35, unit: "ng/mL", range: " 20 – 60 ng/mL ", flag: "N", status: "optimal" },
  { name: "vitamin D supplied high", code: "VITD", key: "vitamin_d", raw: "65", numeric: 65, unit: "nmol/L", range: "60 to 100", flag: "H", status: "high" },
  { name: "folate supplied low", code: "FOL", key: "folate", raw: "7.5", numeric: 7.5, unit: "ng/mL", range: "4.0 - 8.0", flag: "L", status: "low" },
  { name: "folate alternate units", code: "FOLATE", key: "folate", raw: "18", numeric: 18, unit: "nmol/L", range: "6 - 16", flag: "H", status: "high" },
  { name: "ferritin supplied normal", code: "FERR", key: "ferritin", raw: "35", numeric: 35, unit: "µg/L", range: "10 - 45", flag: "N", status: "optimal" },
  { name: "ferritin alternate units", code: "FERR", key: "ferritin", raw: "90", numeric: 90, unit: "ng/mL", range: "15 - 80", flag: "H", status: "high" },
  { name: "vitamin D missing range and unit", code: "VITD", key: "vitamin_d", raw: "25", numeric: 25, unit: "", flag: "N", status: "optimal" },
  { name: "folate missing range and flag", code: "FOL", key: "folate", raw: "0", numeric: 0, unit: "ug/L", status: "borderline" },
  { name: "ferritin missing range", code: "FERR", key: "ferritin", raw: "50", numeric: 50, unit: "µg/L", flag: "N", status: "optimal" },
  { name: "vitamin D nonnumeric error", code: "VITD", key: "vitamin_d", raw: "HAEM", numeric: null, unit: "nmol/L", range: "25 - 75", flag: "N", status: "borderline" },
  { name: "folate bounded nonnumeric result", code: "FOL", key: "folate", raw: "<0.3", numeric: null, unit: "ng/mL", range: "> 1.0", flag: "L", status: "low" },
  { name: "ferritin qualitative result", code: "FERR", key: "ferritin", raw: "Not performed", numeric: null, unit: "ng/mL", range: "15 - 80", status: "borderline" },
  { name: "unaffected bicarbonate control", code: "BIC", key: "bicarbonate", raw: "23.4", numeric: 23.4, unit: "mmol/L", range: "22.0 - 30.0", flag: "N", status: "optimal" },
];

function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function isolatedStore(context) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "imulab-source-ranges-"));
  const previousPath = process.env.IMULAB_LAB_DB_PATH;
  const storePath = path.join(directory, "store.json");
  process.env.IMULAB_LAB_DB_PATH = storePath;
  let attempts = 0;
  const prohibit = () => { attempts += 1; throw new Error("External transports are prohibited in source-range tests."); };
  for (const [target, method] of [
    [globalThis, "fetch"], [globalThis, "WebSocket"],
    [http, "request"], [http, "get"], [https, "request"], [https, "get"],
    [net, "connect"], [net, "createConnection"], [net.Socket.prototype, "connect"],
    [tls, "connect"], [dgram, "createSocket"],
  ]) context.mock.method(target, method, prohibit);
  context.after(() => {
    if (previousPath === undefined) delete process.env.IMULAB_LAB_DB_PATH;
    else process.env.IMULAB_LAB_DB_PATH = previousPath;
    fs.rmSync(directory, { recursive: true, force: true });
    assert.equal(fs.existsSync(directory), false);
    assert.equal(attempts, 0);
  });
  resetStoreForTests({});
  return storePath;
}

test("compatibility helper preserves supplied fields, missing fields and historical targets without mutation", () => {
  for (const markerKey of ["vitamin_d", "folate", "ferritin", "bicarbonate", "synthetic_unknown"]) {
    for (const input of [
      { markerKey },
      { markerKey, valueRaw: "<0.3", valueNumeric: null, unit: "synthetic-unit", status: "low", referenceRange: "Source text unchanged" },
      { markerKey, valueRaw: "1", valueNumeric: 1, unit: "ng/mL", status: "high", referenceRange: { text: "Source object" }, optimalRange: "Historical prototype only" },
    ]) {
      const before = structuredClone(input);
      freeze(input);
      assert.strictEqual(applyImulabDisplayRanges(input), input);
      assert.deepEqual(input, before);
    }
  }
});

test("existing catalogue identity and display-name resolution remain unchanged", () => {
  for (const definition of MARKER_DEFINITIONS) {
    assert.strictEqual(getMarkerDefinition(definition.key), definition);
    assert.equal(displayNameForMarker(definition.key, "ignored fallback"), definition.name);
    for (const alias of [definition.key, definition.name, ...definition.aliases]) {
      assert.equal(resolveMarkerKey(` ${alias.toUpperCase()} `), definition.key);
    }
  }
  assert.equal(resolveMarkerKey("Synthetic Unknown"), "synthetic_unknown");
  assert.equal(displayNameForMarker("synthetic_unknown", "Supplied name"), "Supplied name");
  assert.equal(getMarkerDefinition("synthetic_unknown"), null);
});

for (const [index, fixture] of cases.entries()) {
  test(`actual adapter/store/reload/projection preserves ${fixture.name}`, (context) => {
    const storePath = isolatedStore(context);
    const externalSampleId = `SYNTHETIC-SOURCE-RANGE-${index}`;
    const clientId = "synthetic-range-client";
    createCanonicalOrder({
      labId: "alderley", externalSampleId, clientId, panelName: "Synthetic range fixture",
      testPanelCode: "SYNTHETIC-PANEL", sampleTakenAt: "2026-01-01T09:00:00Z",
      patient: { firstName: "Synthetic", lastName: "Range", dateOfBirth: "2000-01-01" },
    });
    const payload = freeze({
      sampleID: externalSampleId, sampleTakenAt: "2026-01-01T09:00:00Z",
      processedAt: "2026-01-02T10:00:00Z",
      biomarkerResults: [{
        biomarkerId: fixture.code, biomarkerName: fixture.name, result: fixture.raw,
        unit: fixture.unit, interpretation: fixture.flag, interpretationRule: fixture.range,
      }],
    });
    const sourceBefore = structuredClone(payload);
    const [ingest] = alderleyAdapter.parseResults(payload);
    const marker = ingest.markers[0];
    assert.equal(marker.markerKey, fixture.key);
    assert.equal(marker.valueRaw, fixture.raw);
    assert.equal(marker.valueNumeric, fixture.numeric);
    assert.equal(marker.unit, fixture.unit);
    assert.equal(marker.status, fixture.status);
    assert.equal(marker.referenceRange, fixture.range);
    assert.equal(Object.hasOwn(marker, "optimalRange"), false);
    const ingestBefore = structuredClone(ingest);
    freeze(ingest);
    const result = upsertCanonicalResults(ingest);
    assert.deepEqual(ingest, ingestBefore);
    assert.deepEqual(payload, sourceBefore);
    reloadStore();
    const stored = getStore().markerResults.find((row) => row.sampleId === result.sample.id);
    assert.equal(stored.valueRaw, fixture.raw);
    assert.equal(stored.valueNumeric, fixture.numeric);
    assert.equal(stored.unit, fixture.unit);
    assert.equal(stored.status, fixture.status);
    assert.equal(stored.referenceRange, fixture.range ?? null);
    assert.equal(stored.optimalRange, null);
    assert.equal(getStore().samples.find((sample) => sample.id === result.sample.id).clientId, clientId);
    const bytes = fs.readFileSync(storePath);
    const beforeRead = structuredClone(getStore());
    const panel = getPanelForClient(result.sample.id, clientId);
    assert.deepEqual(getPanelBySampleId(result.sample.id), panel);
    assert.deepEqual(listPanelsForClient(clientId), [panel]);
    const projected = panel.markers[0];
    assert.equal(projected.key, fixture.key);
    assert.equal(projected.name, displayNameForMarker(fixture.key));
    assert.equal(projected.rawResult, fixture.raw);
    assert.equal(projected.numeric, fixture.numeric !== null);
    assert.equal(projected.value, fixture.numeric ?? 0);
    assert.equal(projected.unit, fixture.unit);
    assert.equal(projected.status, fixture.status);
    assert.equal(projected.referenceRange, fixture.range);
    assert.equal(projected.optimalRange, undefined);
    assert.deepEqual(getStore(), beforeRead);
    assert.deepEqual(fs.readFileSync(storePath), bytes);
    assert.deepEqual(reloadStore(), beforeRead);
  });
}

test("reading historical stored ranges and interpretations never rewrites or recovers them", (context) => {
  const storePath = isolatedStore(context);
  const sample = {
    id: "synthetic-historical-sample", clientId: "synthetic-historical-client", status: "complete",
    panelName: "Historical prototype", collectedAt: "2026-01-01T09:00:00Z",
  };
  const rows = [
    { id: "synthetic-old-vitamin-d", markerKey: "vitamin_d", valueRaw: "35", valueNumeric: 35, unit: "ng/mL", status: "borderline", referenceRange: "Historical reference text", optimalRange: "Historical prototype target" },
    { id: "synthetic-old-folate", markerKey: "folate", valueRaw: "HAEM", valueNumeric: null, unit: "ng/mL", status: "high", referenceRange: null, optimalRange: null },
    { id: "synthetic-old-ferritin", markerKey: "ferritin", valueRaw: "90", valueNumeric: 90, unit: "ng/mL", status: "low", referenceRange: "Historical supplied text", optimalRange: "Historical target text" },
  ].map((row) => ({ ...row, sampleId: sample.id, interpretation: "Historical unversioned data" }));
  resetStoreForTests({ samples: [sample], markerResults: rows });
  reloadStore();
  const before = structuredClone(getStore());
  const bytes = fs.readFileSync(storePath);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const panel = getPanelBySampleId(sample.id);
    assert.deepEqual(getPanelForClient(sample.id, sample.clientId), panel);
    assert.deepEqual(listPanelsForClient(sample.clientId), [panel]);
    assert.deepEqual(sampleToPanel(freeze(structuredClone(sample)), freeze(structuredClone(rows))), panel);
    for (const [index, marker] of panel.markers.entries()) {
      assert.equal(marker.status, rows[index].status);
      assert.equal(marker.referenceRange, rows[index].referenceRange ?? undefined);
      assert.equal(marker.optimalRange, rows[index].optimalRange ?? undefined);
      assert.equal(marker.rawResult, rows[index].valueRaw);
      assert.equal(marker.unit, rows[index].unit);
    }
    assert.deepEqual(getStore(), before);
    assert.deepEqual(fs.readFileSync(storePath), bytes);
    assert.deepEqual(reloadStore(), before);
  }
});
