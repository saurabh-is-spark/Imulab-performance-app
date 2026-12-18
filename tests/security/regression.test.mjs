import assert from 'node:assert/strict';
import test from 'node:test';
import { matrix } from './fixtures/access-matrix.mjs';
import { assertInterimCapabilityHeld, assertInterimDenied } from './interim-policy.mjs';
import { assertDenied, db, forbiddenFields, probe, seedSynthetic, snapshotState, syntheticPassword } from './harness.mjs';

for (const row of matrix.filter((entry) => entry.execution === 'local-regression')) {
  test(row.id + ' denies before data or vendor work [CORE-06]', async () => {
    seedSynthetic({ configuredAi: true });
    const headers = row.scenario.id === 'forged' ? { authorization: 'Bearer qa-forged-token' } : {};
    const before = snapshotState();
    const response = await probe(row.endpoint.method, row.endpoint.path, row.endpoint.method === 'GET' ? undefined : { question: 'Synthetic question', metrics: { clientId: 'athlete-b' } }, headers);
    if (row.interimPolicy) {
      assertInterimDenied(response, row.interimPolicy, before);
      await assertInterimCapabilityHeld(row, headers, before);
    } else {
      assertDenied(response, row.scenario.expectedStatuses);
    }
    assert.ok(snapshotState() === before, 'Denied request changed stored data or wearable state/queues');
  });
}

test('user lookup never returns password/hash fields [CORE-01]', async () => {
  seedSynthetic();
  const response = await probe('GET', '/users/by-email?email=athlete-a%40example.invalid');
  assert.deepEqual(forbiddenFields(response.body), [], 'User lookup exposes credential fields');
});

test('user list redacts future credential-hash fields [CORE-01]', async () => {
  seedSynthetic();
  db.upsertUser({ ...db.findUserById('athlete-a'), passwordHash: 'synthetic-hash', salt: 'synthetic-salt' });
  const response = await probe('GET', '/users');
  assert.deepEqual(forbiddenFields(response.body), [], 'User list exposes credential fields');
});

test('isolated demo login redacts credential-hash fields; not production auth [CORE-01]', async () => {
  seedSynthetic({ runtimeMode: 'demo' });
  db.upsertUser({ ...db.findUserById('athlete-a'), passwordHash: 'synthetic-hash', salt: 'synthetic-salt' });
  const login = await probe('POST', '/auth/login', { email: 'athlete-a@example.invalid', password: syntheticPassword });
  assert.equal(login.status, 200, 'Redaction needs a valid login positive control');
  assert.deepEqual(forbiddenFields(login.body.user), [], 'Login user exposes credential fields');
});

test('revoked grant cannot be bypassed by an anonymous client/global result URL [CORE-06/COACH-04]', async () => {
  seedSynthetic();
  assert.equal(db.getStore().samples.filter((sample) => sample.clientId === 'athlete-a').length, 1, 'Fixture must contain data before revoke');
  db.upsertConsent({ clientId: 'athlete-a', partnerId: 'coach-a', revokedAt: '2026-01-02T00:00:00.000Z' });
  for (const url of ['/clients/athlete-a/panels', '/clients/athlete-a/panels/panel-a', '/panels/panel-a', '/panels?clientId=athlete-a']) {
    assertDenied(await probe('GET', url));
  }
});
