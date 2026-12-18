// TL independent probe of the actual adapter/store/reload/panel path. Synthetic only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const root = fs.realpathSync(process.argv[2] || process.cwd());
const output = path.resolve(process.argv[3] || '/private/tmp/imulab-source-ranges.json');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-source-range-proof-'));
const storePath = path.join(directory, 'synthetic.json');
process.env.IMULAB_LAB_DB_PATH = storePath;
globalThis.fetch = () => { throw new Error('External transport prohibited.'); };
const load = name => import(pathToFileURL(path.join(root, 'imulab-backend/src/lab', name)));
const results = [];
let removed = false;
try {
  const db = await load('db.mjs');
  const { alderleyAdapter } = await load('adapters/alderley.mjs');
  const { createCanonicalOrder, upsertCanonicalResults } = await load('upsert.mjs');
  const { getPanelBySampleId } = await load('mapToPanel.mjs');
  const { applyImulabDisplayRanges } = await load('markerCatalog.mjs');
  const cases = [
    ['vitamin D alternate unit/source high', 'VITD', '40.00', 'ng/mL', '15.0 – 45.0', 'H', 'high'],
    ['folate source normal', 'FOL', '7.50', 'µg/L', '4.50 - 22.50', 'N', 'optimal'],
    ['ferritin source normal', 'FERR', '200', 'ng/mL', '12 - 250', 'N', 'optimal'],
    ['missing range does not acquire IMULAB range', 'VITD', '55', 'nmol/L', undefined, 'H', 'high'],
    ['nonnumeric result retains range without performance invention', 'FERR', 'HAEM', 'µg/L', '9 - 199', 'N', 'borderline'],
    ['unaffected marker control', 'HDL', '1.50', 'mmol/L', '> 1.20', 'N', 'optimal'],
  ];
  for (const [index, [name, biomarkerId, value, unit, range, interpretation, status]] of cases.entries()) {
    try {
      db.resetStoreForTests({});
      const sampleID = `SYNTHETIC-RANGE-${index}`;
      const patient = { firstName: 'Synthetic', lastName: 'Fixture', dateOfBirth: '2000-01-01', sex: 'F' };
      createCanonicalOrder({ labId: 'alderley', externalSampleId: sampleID,
        clientId: 'synthetic-range-athlete', patient, testPanelCode: 'SYNTHETIC-RANGES',
        sampleTakenAt: '2026-09-30T12:00:00Z' });
      const wire = { sampleID, patientDetails: patient, biomarkerResults: [{
        biomarkerId, biomarkerName: 'Synthetic marker', result: value, unit,
        interpretation, interpretationRule: range,
      }] };
      const input = JSON.stringify(wire);
      const [ingest] = alderleyAdapter.parseResults(wire);
      assert.equal(JSON.stringify(wire), input, 'source input mutated');
      assert.equal(ingest.markers[0].referenceRange, range, 'adapter overwrote source range');
      assert.equal(ingest.markers[0].status, status, 'adapter overwrote source status');
      assert.equal(ingest.markers[0].optimalRange, undefined, 'adapter invented performance range');
      const { sample } = upsertCanonicalResults(ingest);
      db.reloadStore();
      const row = db.getStore().markerResults.find(item => item.sampleId === sample.id);
      assert.equal(row.valueRaw, value);
      assert.equal(row.unit, unit);
      assert.equal(row.referenceRange, range ?? null);
      assert.equal(row.status, status);
      assert.equal(row.optimalRange, null);
      const disk = fs.readFileSync(storePath, 'utf8');
      const marker = getPanelBySampleId(sample.id).markers[0];
      assert.equal(marker.rawResult, value);
      assert.equal(marker.unit, unit);
      assert.equal(marker.referenceRange, range);
      assert.equal(marker.status, status);
      assert.equal(marker.optimalRange, undefined);
      if (value === 'HAEM') assert.equal(marker.numeric, false);
      else assert.equal(marker.value, Number(value));
      assert.equal(fs.readFileSync(storePath, 'utf8'), disk, 'panel read rewrote persisted history');
      results.push({ name, status: 'PASS' });
    } catch (error) { results.push({ name, status: 'FAIL', reason: error.message }); }
  }
  try {
    const marker = Object.freeze({ markerKey: 'vitamin_d', valueNumeric: 22,
      referenceRange: 'Historical prototype range', optimalRange: 'Historical prototype target',
      status: 'high', unit: 'synthetic-unit', provenance: Object.freeze({ synthetic: true }) });
    assert.deepEqual(applyImulabDisplayRanges(marker), marker);
    results.push({ name: 'compatibility export preserves frozen historical fields without mutation', status: 'PASS' });
  } catch (error) { results.push({ name: 'compatibility export preserves frozen historical fields without mutation', status: 'FAIL', reason: error.message }); }
  try {
    db.resetStoreForTests({ samples: [{ id: 'synthetic-historical', clientId: 'synthetic-range-athlete',
      collectedAt: '2026-09-29T12:00:00Z' }], markerResults: [{ id: 'synthetic-historical-marker',
      sampleId: 'synthetic-historical', markerKey: 'vitamin_d', valueRaw: '22', valueNumeric: 22,
      referenceRange: 'Historical prototype range', optimalRange: 'Historical prototype target',
      status: 'high', unit: 'synthetic-unit' }] });
    db.reloadStore();
    const disk = fs.readFileSync(storePath, 'utf8');
    const cache = JSON.stringify(db.getStore());
    const historical = getPanelBySampleId('synthetic-historical').markers[0];
    assert.equal(historical.referenceRange, 'Historical prototype range');
    assert.equal(historical.optimalRange, 'Historical prototype target');
    assert.equal(historical.status, 'high');
    assert.equal(JSON.stringify(db.getStore()), cache);
    assert.equal(fs.readFileSync(storePath, 'utf8'), disk);
    results.push({ name: 'historical projection preserves stored fields without rewriting cache or disk', status: 'PASS' });
  } catch (error) { results.push({ name: 'historical projection preserves stored fields without rewriting cache or disk', status: 'FAIL', reason: error.message }); }
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
  removed = !fs.existsSync(directory);
}
const source = path.join(root, 'imulab-backend/src/lab/markerCatalog.mjs');
const record = { sourceSha256: createHash('sha256').update(fs.readFileSync(source)).digest('hex'),
  results, pass: results.filter(r => r.status === 'PASS').length,
  fail: results.filter(r => r.status === 'FAIL').length, temporaryStoreRemoved: removed,
  actualLocalModules: true, authenticatedIngressVerified: false, clinicalApproval: false };
fs.writeFileSync(output, JSON.stringify(record, null, 2) + '\n');
console.log(JSON.stringify({ pass: record.pass, fail: record.fail, temporaryStoreRemoved: removed }));
process.exitCode = record.fail || !removed ? 1 : 0;
