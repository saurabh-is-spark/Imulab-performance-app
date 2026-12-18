import assert from 'node:assert/strict';
import test from 'node:test';
import { interimDenials } from '../security/fixtures/interim-denials.mjs';
import { assertInterimDenied } from '../security/interim-policy.mjs';
import { db, networkAttempts, probe, seedSynthetic, snapshotState, vendorCalls } from '../security/harness.mjs';

test('interim denial assertions reject alternate status, extra data, credentials and redirects', async () => {
  seedSynthetic();
  const policy = interimDenials['GET /users'];
  const before = snapshotState();
  const response = await probe('GET', '/users');
  assertInterimDenied(response, policy, before);
  for (const status of [200, 401, 404, 500, 503]) {
    assert.throws(() => assertInterimDenied({ ...response, status }, policy, before), /Expected denial 403/);
  }
  for (const extra of [{ privateData: 'synthetic-private' }, { passwordHash: 'synthetic-hash' }, { items: [] }, { capability: 'enabled' }]) {
    assert.throws(() => assertInterimDenied({ ...response, body: { ...response.body, ...extra } }, policy, before), /credential fields|exact public unavailable response/);
  }
  for (const extra of [{ location: 'https://qa.invalid' }, { 'set-cookie': 'qa-only' }]) {
    assert.throws(() => assertInterimDenied({ ...response, headers: { ...response.headers, ...extra } }, policy, before), /must not redirect|must not issue a session/);
  }
  const garmin = interimDenials['POST /clients/:param1/wearables/garmin/oauth/start'];
  const held = await probe('POST', '/clients/athlete-a/wearables/garmin/oauth/start', {});
  assertInterimDenied(held, garmin, before);
  for (const status of [200, 401, 403, 404, 500]) {
    assert.throws(() => assertInterimDenied({ ...held, status }, garmin, before), /Expected denial 503/);
  }
});

test('interim denial assertions still detect mutations and attempted SDK/network effects', async () => {
  const policy = interimDenials['GET /users'];
  for (const effect of ['state', 'sdk', 'network']) {
    seedSynthetic();
    const before = snapshotState();
    const response = await probe('GET', '/users');
    if (effect === 'state') db.upsertUser({ ...db.findUserById('athlete-a'), name: 'Synthetic changed' });
    if (effect === 'sdk') vendorCalls.push('synthetic assertion control');
    if (effect === 'network') networkAttempts.push('synthetic assertion control');
    assert.throws(() => assertInterimDenied(response, policy, before), /changed stored data|reached the AI transport|reached outbound transport/);
  }
  seedSynthetic();
});
