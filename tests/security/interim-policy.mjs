import assert from 'node:assert/strict';
import { assertDenied, forbiddenFields, networkAttempts, probe, snapshotState, vendorCalls } from './harness.mjs';

export function assertInterimDenied(response, policy, before) {
  assertDenied(response, [policy.status]);
  assert.ok(JSON.stringify(response.body) === JSON.stringify(policy.body), 'Held capability must return only its exact public unavailable response');
  assert.deepEqual(forbiddenFields(response.headers), [], 'Held response headers contain credential fields');
  const headers = Object.fromEntries(Object.entries(response.headers).map(([name, value]) => [name.toLowerCase(), value]));
  assert.equal(headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(headers['content-length'], Buffer.byteLength(JSON.stringify(policy.body)));
  assert.equal(headers.location, undefined, 'Held capability must not redirect');
  assert.equal(headers['set-cookie'], undefined, 'Held capability must not issue a session');
  assert.ok(snapshotState() === before, 'Held request changed stored data or wearable state/queues');
}

export async function assertInterimCapabilityHeld(row, headers, before) {
  const policy = row.interimPolicy;
  assert.ok(['user-directory-locked', 'garmin-held'].includes(policy.capability), 'Unknown interim capability needs TL review');
  for (const url of policy.uniformPaths) {
    const body = row.endpoint.method === 'GET' ? undefined : { code: 'qa-unissued-code', state: 'qa-unissued-state', callbackURL: 'https://qa.invalid' };
    assertInterimDenied(await probe(row.endpoint.method, url, body, headers), policy, before);
  }
  if (policy.capability === 'garmin-held') {
    const response = await probe('GET', '/wearables/providers', undefined, headers);
    assert.equal(response.status, 200, 'Public capability registry must be available');
    const definitions = response.body.filter((provider) => provider.provider === 'garmin');
    assert.equal(definitions.length, 1);
    const [definition] = definitions;
    assert.equal(definition.availabilityStatus, 'partner_pending');
    assert.equal(definition.featureState, 'hidden');
    assert.equal(definition.description, policy.body.error);
    assert.deepEqual(definition.capabilities, { readDailyHealth: false, readActivities: false, readActivityFiles: false, pushWorkouts: false, pushCourses: false, readWomensHealth: false });
    const flags = await probe('GET', '/wearables/flags', undefined, headers);
    assert.equal(flags.status, 200);
    assert.deepEqual(flags.body.filter((flag) => flag.provider === 'garmin'), [{ provider: 'garmin', state: 'hidden', visibleToRoles: ['admin', 'partner', 'client'], rolloutNote: policy.body.error }]);
    assert.deepEqual(forbiddenFields(response.body), []);
    assert.deepEqual(forbiddenFields(flags.body), []);
    assert.equal(vendorCalls.length, 0, 'Held capability checks reached the SDK');
    assert.equal(networkAttempts.length, 0, 'Held capability checks reached outbound transport');
    assert.ok(snapshotState() === before, 'Capability checks changed stored data or wearable state/queues');
  }
}
