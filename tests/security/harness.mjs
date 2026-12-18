import './network-guard.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { registerHooks } from 'node:module';
import { vendorCalls } from './vendor-stub.mjs';
import { networkAttempts } from './network-guard.mjs';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-qa-'));
for (const key of Object.keys(process.env)) {
  if (/^(ANTHROPIC|GARMIN|ALDERLEY|DEFAULT_LAB|IMULAB|EXPO_PUBLIC)/.test(key)) delete process.env[key];
}
process.env.NODE_ENV = 'test';
process.env.IMULAB_LAB_DB_PATH = path.join(temp, 'store.json');
process.env.GARMIN_PRODUCTION_READY = 'false';
process.env.GARMIN_PULL_CALLBACKS = 'false';
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === '@anthropic-ai/sdk') return { url: new URL('./vendor-stub.mjs', import.meta.url).href, shortCircuit: true };
  return nextResolve(specifier, context);
} });
process.once('exit', () => fs.rmSync(temp, { recursive: true, force: true }));

export const db = await import('../../imulab-backend/src/lab/db.mjs');
const { routeRequest } = await import('../../imulab-backend/src/router.mjs');
const { inMemoryDb } = await import('../../imulab-backend/src/store.mjs');
export { vendorCalls, networkAttempts };
export const syntheticPassword = 'synthetic-qa-password-only';
export const user = (id, role, extra = {}) => ({ id, role, name: 'Synthetic ' + id, email: id + '@example.invalid', password: syntheticPassword, ...extra });

export function snapshotState() {
  return JSON.stringify({ database: db.getStore(), wearables: Object.fromEntries(Object.entries(inMemoryDb).map(([key, value]) => [key, value instanceof Map ? [...value.entries()] : value])) });
}

export function seedSynthetic({ runtimeMode = 'production', configuredAi = false } = {}) {
  assert.ok(['demo', 'production'].includes(runtimeMode), 'QA runtime mode must be explicit');
  process.env.IMULAB_RUNTIME_MODE = runtimeMode;
  if (configuredAi) process.env.ANTHROPIC_API_KEY = 'qa-synthetic-never-sent';
  else delete process.env.ANTHROPIC_API_KEY;
  db.resetStoreForTests({
    users: [user('athlete-a', 'client', { linkedPartnerId: 'coach-a' }), user('athlete-b', 'client', { linkedPartnerId: 'coach-b' }), user('coach-a', 'partner'), user('coach-b', 'partner'), user('admin-a', 'admin')],
    samples: ['a', 'b'].map((suffix) => ({ id: 'panel-' + suffix, clientId: 'athlete-' + suffix, labId: 'qa', externalSampleId: 'sample-' + suffix, status: 'complete', panelName: 'Synthetic panel', collectedAt: '2026-01-01T00:00:00.000Z' })),
    markerResults: ['a', 'b'].flatMap((suffix) => [
      { id: 'marker-' + suffix, sampleId: 'panel-' + suffix, markerKey: 'qa_allowed', name: 'Synthetic allowed', valueNumeric: 10, valueRaw: '10', unit: 'qa', status: 'normal' },
      { id: 'private-' + suffix, sampleId: 'panel-' + suffix, markerKey: 'qa_private', name: 'Synthetic private', valueNumeric: 20, valueRaw: '20', unit: 'qa', status: 'normal' },
    ]),
    consents: [{ id: 'grant-a', clientId: 'athlete-a', partnerId: 'coach-a', scope: { mode: 'full_panel' }, expiresAt: '2099-01-01T00:00:00.000Z' }],
  });
  for (const value of Object.values(inMemoryDb)) {
    if (value instanceof Map) value.clear();
    if (Array.isArray(value)) value.length = 0;
  }
  inMemoryDb.cycleSummaryByClientId.set('athlete-a', { cycleLengthDays: 28, currentCycleDay: 3, lastPeriodStartDate: '2026-01-01', updatedAt: '2026-01-03T00:00:00.000Z', rawEventCount: 1, source: 'synthetic' });
  vendorCalls.length = 0;
  networkAttempts.length = 0;
}

export async function probe(method, url, body, headers = {}) {
  const request = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
  Object.assign(request, { method, url, headers });
  let status = 0;
  let result;
  let responseHeaders;
  const response = {
    writeHead(value, fields) { status = value; responseHeaders = fields; },
    end(payload) { result = payload ? JSON.parse(payload) : null; },
  };
  await routeRequest(request, response);
  assert.ok(status, 'Route did not finish an HTTP response');
  return { status, body: result, headers: responseHeaders };
}

export function forbiddenFields(value, prefix = '') {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const field = prefix ? prefix + '.' + key : key;
    const prohibited = /password|passwordhash|password_hash|salt|secret|access_?token|refresh_?token|rawpayload|bankaccount|iban/i.test(key);
    return [...(prohibited ? [field] : []), ...forbiddenFields(child, field)];
  });
}

export function assertDenied(response, expected = [401]) {
  assert.ok(expected.includes(response.status), 'Expected denial ' + expected.join('/') + '; observed ' + response.status);
  assert.deepEqual(forbiddenFields(response.body), [], 'Denied response contains credential fields');
  const serialized = JSON.stringify(response.body);
  for (const marker of ['qa_allowed', 'qa_private', 'cycleLengthDays', syntheticPassword]) {
    assert.ok(!serialized.includes(marker), 'Denied response contains a synthetic sensitive sentinel');
  }
  assert.equal(vendorCalls.length, 0, 'Unauthorized request reached the AI transport');
  assert.equal(networkAttempts.length, 0, 'Unauthorized request reached outbound transport');
}
