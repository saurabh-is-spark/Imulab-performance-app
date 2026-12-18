import assert from 'node:assert/strict';
import test from 'node:test';
import { readJson, providerHarness } from './source-inventory.mjs';
import { forbiddenFields, probe, seedSynthetic, syntheticPassword } from '../security/harness.mjs';
import { getPanelForClient } from '../../imulab-backend/src/lab/mapToPanel.mjs';
import { handleGetGarminCycleSummary } from '../../imulab-backend/src/handlers/wearableHandlers.mjs';

const fixture = readJson('tests/contracts/fixtures/dtos.json');

test('canonical panel projection agrees with the checked-in DTO and HTTP decoding', async () => {
  seedSynthetic();
  const panel = JSON.parse(JSON.stringify(getPanelForClient('panel-a', 'athlete-a')));
  assert.deepEqual(panel, fixture.panel);
  assert.equal(getPanelForClient('panel-a', 'athlete-b'), null);
  const { provider } = providerHarness({ status: 200, body: [panel] });
  assert.deepEqual(await provider.getPanelsByClientId('athlete-a'), [fixture.panel]);
});

test('isolated demo login agrees with the safe DTO; not trusted production auth', async () => {
  seedSynthetic({ runtimeMode: 'demo' });
  const response = await probe('POST', '/auth/login', { email: 'athlete-a@example.invalid', password: syntheticPassword });
  assert.equal(response.status, 200);
  assert.ok(typeof response.body.token === 'string' && response.body.token.length > 0);
  assert.deepEqual(response.body.user, fixture.safeUser);
  assert.deepEqual(forbiddenFields(response.body.user), []);
});

test('held cycle projection returns no cached details, without asserting authorization', async () => {
  seedSynthetic();
  let result;
  await handleGetGarminCycleSummary({ res: {}, clientId: 'athlete-a', sendJson: (_, status, body) => { assert.equal(status, 200); result = body; } });
  assert.deepEqual(result, fixture.cycle);
});

test('production login is unavailable even when synthetic demo credentials match', async () => {
  seedSynthetic({ runtimeMode: 'production' });
  const response = await probe('POST', '/auth/login', { email: 'athlete-a@example.invalid', password: syntheticPassword });
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { error: 'Authentication is unavailable.' });
  assert.deepEqual(forbiddenFields(response.body), []);
});

test('unknown route error agrees with the error DTO', async () => {
  const response = await probe('GET', '/qa-route-does-not-exist');
  assert.equal(response.status, 404);
  assert.deepEqual(response.body, fixture.error);
});
