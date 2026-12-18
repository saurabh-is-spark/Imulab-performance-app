import assert from 'node:assert/strict';
import { fixtureArgument, matchingRoute, providerHarness, readJson, routerInventory } from '../contracts/source-inventory.mjs';
import { db, forbiddenFields, networkAttempts, probe, seedSynthetic, vendorCalls } from './harness.mjs';

const inventory = readJson('tests/contracts/fixtures/provider-inventory.json');
const fixture = readJson('tests/contracts/fixtures/provider-responses.json');
seedSynthetic();
const observations = [];
for (const url of ['/panels', '/clients/athlete-a/panels', '/users', '/users/by-email?email=athlete-a%40example.invalid', '/partners/coach-a/clients', '/admin/wearables/clients', '/clients/athlete-a/wearables/garmin/cycle']) {
  const response = await probe('GET', url);
  observations.push({ method: 'GET', path: url.split('?')[0], authorization: 'absent', status: response.status,
    itemCount: Array.isArray(response.body) ? response.body.length : undefined,
    credentialFieldCount: forbiddenFields(response.body).length,
    ...(url.endsWith('/cycle') ? { cachedCycleExposed: response.body?.cycleSummary !== null } : {}),
  });
}
const forged = await probe('GET', '/clients/athlete-a/panels', undefined, { authorization: 'Bearer qa-forged-token' });
observations.push({ path: '/clients/athlete-a/panels', authorization: 'forged', status: forged.status });
db.upsertConsent({ clientId: 'athlete-a', partnerId: 'coach-a', scope: { mode: 'systems', systems: ['Synthetic system'] } });
const scoped = await probe('GET', '/partners/coach-a/clients/athlete-a/panels');
observations.push({ path: '/partners/coach-a/clients/athlete-a/panels', scope: 'systems', status: scoped.status, itemCount: Array.isArray(scoped.body) ? scoped.body.length : undefined });
db.upsertConsent({ clientId: 'athlete-a', partnerId: 'coach-a', scope: { mode: 'full_panel' }, revokedAt: '2026-01-02T00:00:00.000Z' });
const revoked = await probe('GET', '/partners/coach-a/clients/athlete-a/panels');
const bypass = await probe('GET', '/clients/athlete-a/panels');
observations.push({ revokedPartnerStatus: revoked.status, revokedPartnerResultCount: Array.isArray(revoked.body) ? revoked.body.length : undefined,
  alternativeAnonymousStatus: bypass.status, alternativeAnonymousClientResultCount: Array.isArray(bypass.body) ? bypass.body.length : undefined });

const { provider, calls, parameters } = providerHarness();
assert.deepEqual(Object.keys(provider).sort(), inventory.methods.map((row) => row.name).sort());
const routes = [];
for (const row of inventory.methods) {
  calls.length = 0;
  if (row.coverage === 'disabled-before-http') {
    await assert.rejects(provider[row.name](...(parameters.get(row.name) ?? []).map(fixtureArgument)), { message: fixture.garminUnavailableReason });
    assert.equal(calls.length, 0);
    routes.push({ name: row.name, outcome: 'Garmin rejected before HTTP', coverage: row.coverage, intendedBackendPath: row.path, routePresence: row.routePresence, alternateProvider: row.alternateProvider });
    continue;
  }
  await provider[row.name](...(parameters.get(row.name) ?? []).map(fixtureArgument));
  if (row.coverage === 'noop') {
    assert.equal(calls.length, 0);
    routes.push({ name: row.name, coverage: 'noop', outcome: 'No HTTP request' });
    continue;
  }
  assert.equal(calls.length, 1);
  const { method, path } = calls[0];
  assert.deepEqual({ method, path }, { method: row.method, path: row.path });
  assert.equal(Boolean(matchingRoute(routerInventory(), method, path)), row.routePresence === 'present');
  routes.push({ name: row.name, method, path, routePresence: row.routePresence, coverage: row.coverage, outcome: 'Captured with representative response; route presence compared from source; operation not executed' });
}
assert.equal(networkAttempts.length, 0);
assert.equal(vendorCalls.length, 0);
console.log(JSON.stringify({ snapshot: inventory.baseline, runtimeMode: process.env.IMULAB_RUNTIME_MODE,
  scope: 'Independent two-athlete synthetic fixture; in-process read probes, real provider projection code and fake HTTP transport; no listener or live vendor',
  resultKind: 'OBSERVATION ONLY: not trusted-session or functional integration evidence',
  originalReproducer: 'tests/security/fixtures/audit-probe.mjs retained unchanged for a6f4acf',
  observations, providerMethodCount: routes.length, routes }, null, 2));
