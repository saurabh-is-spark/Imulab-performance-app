import assert from 'node:assert/strict';
import test from 'node:test';
import { fixtureArgument, matchingRoute, providerHarness, read, readJson, routerInventory, ts } from './source-inventory.mjs';

const inventory = readJson('tests/contracts/fixtures/provider-inventory.json');
const routeFixture = readJson('tests/contracts/fixtures/routes.json');

test('all router signatures match the reviewed route fixture', () => {
  assert.deepEqual(routerInventory(), routeFixture.routes.map(({ method, pattern }) => ({ method, pattern })));
});

test('every BackendContract method is inventoried, including no-ops', async () => {
  const { provider, calls, parameters } = providerHarness();
  const syntax = ts.createSourceFile('contracts.ts', read('imulab-client/services/contracts.ts'), ts.ScriptTarget.Latest, true);
  const contract = syntax.statements.find((statement) => statement.name?.text === 'BackendContract');
  assert.ok(contract && ts.isInterfaceDeclaration(contract), 'Review changed contract declaration');
  const methods = contract.members.map((member) => member.name.getText(syntax)).sort();
  assert.deepEqual(Object.keys(provider).sort(), methods);
  assert.deepEqual(inventory.methods.map((row) => row.name).sort(), methods);
  for (const row of inventory.methods) {
    calls.length = 0;
    if (row.coverage === 'disabled-before-http') {
      const expected = readJson('tests/contracts/fixtures/provider-responses.json').garminUnavailableReason;
      await assert.rejects(provider[row.name](...(parameters.get(row.name) ?? []).map(fixtureArgument)), { message: expected });
      assert.equal(calls.length, 0, row.name + ': held Garmin operation must never reach HTTP');
      assert.equal(Boolean(matchingRoute(routerInventory(), row.method, row.path)), row.routePresence === 'present');
      await provider[row.name](...(parameters.get(row.name) ?? []).map((name) => name === 'provider' ? row.alternateProvider.provider : fixtureArgument(name)));
      assert.equal(calls.length, 1, row.name + ': inspect non-Garmin branch independently');
      assert.equal(calls[0].path, row.alternateProvider.path);
      assert.equal(matchingRoute(routerInventory(), calls[0].method, calls[0].path), undefined, 'Alternative provider remains unimplemented');
      continue;
    }
    await provider[row.name](...(parameters.get(row.name) ?? []).map(fixtureArgument));
    if (row.coverage === 'noop') {
      assert.equal(calls.length, 0, row.name + ': replace no-op classification after review');
      continue;
    }
    assert.equal(calls.length, 1, row.name + ': inventory each new request branch');
    assert.deepEqual({ method: calls[0].method, path: calls[0].path }, { method: row.method, path: row.path }, row.name);
    assert.equal(Boolean(matchingRoute(routerInventory(), row.method, row.path)), row.routePresence === 'present', row.name + ': route coverage changed; review owner evidence');
    assert.notEqual(row.coverage, 'functional', 'Presence and empty arrays cannot establish functional coverage');
  }
});

test('provider alternate global route and request DTOs remain explicit', async () => {
  const { provider, calls } = providerHarness();
  await provider.getPanels();
  assert.equal(calls.at(-1).path, '/panels');
  await provider.upsertDataSharingConsent({ clientId: 'athlete-a', partnerId: 'coach-a', scope: { mode: 'markers', markerKeys: ['qa_allowed'] }, expiresAt: '2026-12-01T00:00:00.000Z' });
  assert.deepEqual(calls.at(-1).body, { scope: { mode: 'markers', markerKeys: ['qa_allowed'] }, expiresAt: '2026-12-01T00:00:00.000Z' });
  await provider.getClientAiQaAnswer('athlete-a', { metrics: { clientId: 'athlete-b' }, question: 'Synthetic request' });
  assert.deepEqual(calls.at(-1).body, { metrics: { clientId: 'athlete-b' }, question: 'Synthetic request' });
  await provider.getAuditEventsForClient('athlete-a', { panelId: 'panel-a', carePlanId: 'plan-a' });
  assert.equal(calls.at(-1).query, '?panelId=panel-a&carePlanId=plan-a');
});

test('protected provider failures remain errors; never synthetic success', async () => {
  for (const status of [401, 403, 500]) {
    const { provider } = providerHarness({ status, body: { error: 'synthetic error' } });
    await assert.rejects(provider.getPanelsByClientId('athlete-a'), new RegExp('HTTP ' + status));
    await assert.rejects(provider.getClientAiQaAnswer('athlete-a', { question: 'Synthetic request' }), new RegExp('HTTP ' + status));
  }
});

test('reviewed stubs are unconditional, and remain excluded from functional coverage', () => {
  const handlers = [
    ['imulab-backend/src/handlers/panelHandlers.mjs', 'handleGetCatalog'],
    ['imulab-backend/src/handlers/panelHandlers.mjs', 'handleGetCarePlans'],
    ['imulab-backend/src/handlers/panelHandlers.mjs', 'handleGetProductOrders'],
    ['imulab-backend/src/handlers/wearableHandlers.mjs', 'handleGetAdminWearableClients'],
  ];
  for (const [file, name] of handlers) {
    const syntax = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
    const handler = syntax.statements.find((statement) => statement.name?.text === name);
    assert.equal(handler?.body?.statements.length, 1, name + ': implementation changed; review fixture classification');
    assert.match(handler.body.getText(syntax), /sendJson\(res, 200, \[\]\)/);
  }
  assert.equal(inventory.methods.filter((row) => row.coverage === 'stub').length, 6);
  assert.equal(inventory.methods.filter((row) => row.coverage === 'placeholder').length, 1);
  assert.equal(inventory.methods.filter((row) => row.coverage === 'routed-unverified').length, 15);
  assert.equal(inventory.methods.filter((row) => row.coverage === 'disabled-before-http').length, 4);
  assert.equal(inventory.methods.filter((row) => row.routePresence === 'missing').length, 33);
});
