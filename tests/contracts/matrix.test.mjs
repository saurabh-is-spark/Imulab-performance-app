import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { consentCases, endpoints, identities, integrationBlockers, matrix, scenarios } from '../security/fixtures/access-matrix.mjs';
import { read, readJson, routerInventory } from './source-inventory.mjs';
import { forbiddenFields } from '../security/harness.mjs';
import { futureEnabledPolicy, interimDenials } from '../security/fixtures/interim-denials.mjs';

test('QA-02-C changes only ten endpoint-specific interim expectations without removing future policy controls', () => {
  const expected = {
    'GET /users': 403,
    'GET /users/by-email': 403,
    'GET /partners/:param1/clients': 403,
    'POST /clients/:param1/wearables/garmin/oauth/start': 503,
    'POST /clients/:param1/wearables/garmin/oauth/complete': 503,
  };
  assert.deepEqual(Object.keys(interimDenials).sort(), Object.keys(expected).sort());
  const interimRows = matrix.filter((row) => row.interimPolicy);
  assert.equal(interimRows.length, 10);
  assert.equal(matrix.filter((row) => row.futureEnabledPolicy).length, 30);
  for (const row of interimRows) {
    assert.equal(row.execution, 'local-regression');
    assert.ok(['anonymous', 'forged'].includes(row.scenario.id));
    assert.equal(row.interimPolicy.status, expected[row.endpoint.method + ' ' + row.endpoint.pattern]);
    assert.deepEqual(row.scenario.expectedStatuses, [401]);
    assert.deepEqual(row.futureEnabledPolicy, futureEnabledPolicy);
    assert.equal(row.futureEnabledPolicy.execution, 'blocked');
    assert.deepEqual(row.futureEnabledPolicy.expectedStatuses, [401]);
    assert.deepEqual(row.futureEnabledPolicy.scenarios, ['anonymous', 'forged', 'expired', 'revoked']);
    assert.match(row.futureEnabledPolicy.positiveControl, /real verified scoped session/);
    assert.ok(row.endpoint.positiveControl);
  }
  assert.equal(matrix.filter((row) => row.execution === 'local-regression' && !row.interimPolicy).length, 44);
  assert.equal(matrix.filter((row) => row.execution !== 'local-regression').length, 300);
  assert.ok(matrix.filter((row) => row.execution !== 'local-regression').every((row) => !row.interimPolicy));
});

test('every protected route has six independent adversarial fixtures', () => {
  const routes = readJson('tests/contracts/fixtures/routes.json').routes;
  assert.equal(routes.length, routerInventory().length);
  for (const route of routes.filter((entry) => entry.policy === 'protected')) {
    const rows = matrix.filter((row) => row.endpoint.method === route.method && row.endpoint.pattern === route.pattern);
    assert.deepEqual(rows.map((row) => row.scenario.id).sort(), ['anonymous', 'cross-role', 'cross-user', 'expired', 'forged', 'revoked']);
  }
  assert.equal(new Set(matrix.map((row) => row.id)).size, matrix.length);
  assert.equal(matrix.length, endpoints.length * scenarios.length);
});

test('critical surfaces and true session prerequisites are explicit', () => {
  for (const fragment of ['/ai/', '/cycle', '/admin/', '/share', '/export', '/panels', '/consent']) {
    assert.ok(endpoints.some((endpoint) => endpoint.path.includes(fragment)), fragment);
  }
  for (const scenario of scenarios.filter((entry) => ['expired', 'cross-user', 'cross-role', 'revoked'].includes(entry.id))) {
    assert.equal(scenario.execution, 'blocked');
    assert.ok(scenario.dependencies.includes('CORE-06'));
  }
  assert.equal(identities.filter((identity) => identity.role === 'client').length, 2);
  assert.equal(identities.filter((identity) => identity.id.startsWith('coach-') && identity.role === 'partner').length, 2);
  assert.ok(integrationBlockers.some((blocker) => blocker.includes('COACH-04')));
  assert.equal(consentCases.length, 9);
  assert.ok(matrix.filter((row) => row.endpoint.availability === 'missing').every((row) => row.execution === 'blocked-missing-route'));
});

test('redaction detector catches nested secrets without printing values', () => {
  assert.deepEqual(forbiddenFields({ nested: [{ passwordHash: 'synthetic', refresh_token: 'synthetic' }], safe: true }), ['nested.0.passwordHash', 'nested.0.refresh_token']);
});

test('TL-02 negative proposals remain blocked and carry explicit expected outcomes', () => {
  const proposal = readJson('tests/security/fixtures/tl02-negative-cases.json');
  assert.match(proposal.status, /NOT FROZEN/);
  assert.equal(proposal.syntheticOnly, true);
  assert.equal(new Set(proposal.cases.map((entry) => entry.id)).size, proposal.cases.length);
  for (const entry of proposal.cases) {
    assert.equal(entry.execution, 'blocked');
    assert.ok(entry.setup && Object.keys(entry.expected).length > 0);
  }
});

test('original audit reproducer stays byte-identical for historical evidence', () => {
  assert.equal(createHash('sha256').update(read('tests/security/fixtures/audit-probe.mjs')).digest('hex'), '545b0b12bbb312903eec1c9b5b529b875926842718141d0df2e878a54fa567d4');
});
