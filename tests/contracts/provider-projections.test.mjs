import assert from 'node:assert/strict';
import test from 'node:test';
import { providerHarness, readJson } from './source-inventory.mjs';
import { forbiddenFields, networkAttempts, probe, seedSynthetic, snapshotState, vendorCalls } from '../security/harness.mjs';

const fixture = readJson('tests/contracts/fixtures/provider-responses.json');
const plain = (value) => JSON.parse(JSON.stringify(value));

test('real provider normalizes safe users and removes arbitrary stored fields', async () => {
  const unsafe = { ...fixture.user, password: 'synthetic', passwordHash: 'synthetic', privateField: 'synthetic' };
  const expected = { ...fixture.user };
  delete expected.avatarUrl;
  for (const name of ['getUserByEmail', 'updateUserProfilePhoto']) {
    const { provider } = providerHarness({ status: 200, body: unsafe });
    const response = await provider[name]('3', null);
    assert.deepEqual(plain(response), expected);
    assert.equal(response.avatarUrl, undefined);
    assert.deepEqual(forbiddenFields(response), []);
  }
  for (const name of ['getUsersByRole', 'getClientsByPartnerId']) {
    const { provider } = providerHarness({ status: 200, body: [unsafe] });
    assert.deepEqual(plain(await provider[name]('client')), [expected]);
  }
  const { provider } = providerHarness({ status: 200, body: { token: 'synthetic-demo-token', user: unsafe } });
  assert.deepEqual(plain(await provider.authenticate('athlete@example.invalid', 'synthetic')), { token: 'synthetic-demo-token', user: expected });
});

test('user transport preserves null and rejects unavailable lookup rather than fabricating a user', async () => {
  assert.equal(await providerHarness({ status: 200, body: null }).provider.getUserByEmail('missing@example.invalid'), null);
  assert.equal(await providerHarness({ status: 401, body: null }).provider.authenticate('athlete@example.invalid', 'invalid'), null);
  await assert.rejects(providerHarness({ status: 403, body: {} }).provider.getUserByEmail('athlete@example.invalid'), /HTTP 403/);
});

test('real Garmin guard removes stale ready/connected/sync/admin data from HTTP responses', async () => {
  const { provider } = providerHarness();
  const [definition] = await provider.getWearableProviders();
  assert.equal(definition.availabilityStatus, 'partner_pending');
  assert.equal(definition.featureState, 'hidden');
  assert.equal(definition.description, fixture.garminUnavailableReason);
  assert.ok(Object.values(definition.capabilities).every((value) => value === false));
  assert.equal((await provider.getWearableProviderFlags())[0].state, 'hidden');
  assert.deepEqual(plain(await provider.getWearableInsightForClient('3')), { clientId: '3', provider: 'garmin', connection: null, metrics: [] });
  const [sync] = await provider.getWearableSyncStatusesForClient('3');
  assert.deepEqual(plain(sync), { clientId: '3', provider: 'garmin', state: 'degraded', notificationMode: 'ping', lastErrorMessage: fixture.garminUnavailableReason });
  assert.deepEqual(plain(await provider.getWearableAdminSnapshots()), []);
});

test('non-Garmin responses retain their own data instead of inheriting the Garmin hold', async () => {
  const native = { ...fixture.garminDefinition, provider: 'apple_health' };
  const { provider } = providerHarness({ status: 200, body: [native] });
  assert.deepEqual(plain(await provider.getWearableProviders()), [native]);
});

test('server user enumeration stays unavailable; this is not verified actor authorization', async () => {
  seedSynthetic();
  for (const url of ['/users', '/users/by-email?email=athlete-a%40example.invalid', '/partners/coach-a/clients']) {
    const response = await probe('GET', url);
    assert.equal(response.status, 403);
    assert.deepEqual(response.body, { error: 'User lookup is unavailable.' });
    assert.deepEqual(forbiddenFields(response.body), []);
  }
});

test('Garmin OAuth and callbacks stay unavailable before any mutation or outbound call', async () => {
  seedSynthetic();
  const before = snapshotState();
  for (const [method, url] of [
    ['POST', '/clients/athlete-a/wearables/garmin/oauth/start'],
    ['POST', '/clients/athlete-a/wearables/garmin/oauth/complete'],
    ['GET', '/integrations/garmin/oauth/callback?code=synthetic&state=synthetic'],
    ['POST', '/integrations/garmin/webhooks/ping'],
    ['POST', '/integrations/garmin/webhooks/push'],
  ]) {
    const response = await probe(method, url, { code: 'synthetic', callbackURL: 'https://qa.invalid' });
    assert.equal(response.status, 503);
    assert.deepEqual(response.body, { error: fixture.garminUnavailableReason });
  }
  assert.ok(snapshotState() === before, 'Unavailable Garmin operation changed stored data or wearable state/queues');
  assert.equal(networkAttempts.length, 0);
  assert.equal(vendorCalls.length, 0);
});
