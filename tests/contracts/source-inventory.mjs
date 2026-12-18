import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(root, 'imulab-client/package.json'));
export const ts = require('typescript');
export const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
export const readJson = (relative) => JSON.parse(read(relative));

export function routerInventory() {
  const source = read('imulab-backend/src/router.mjs');
  const syntax = ts.createSourceFile('router.mjs', source, ts.ScriptTarget.Latest, true);
  const router = syntax.statements.find((statement) => statement.name?.text === 'routeRequest');
  assert.ok(router?.body, 'Router structure changed; QA must review route discovery.');
  const routes = [];
  for (const statement of router.body.statements) {
    if (!ts.isIfStatement(statement)) continue;
    const condition = statement.expression.getText(syntax);
    const length = condition.match(/parts\.length === (\d+)/);
    if (!length) {
      assert.match(condition, /^method === "OPTIONS"$/, 'Unclassified router condition');
      continue;
    }
    const segments = Array.from({ length: Number(length[1]) }, (_, index) => ':param' + index);
    for (const match of condition.matchAll(/parts\[(\d+)\] === "([^"]+)"/g)) {
      segments[Number(match[1])] = match[2];
    }
    const methods = [...new Set([...statement.getText(syntax).matchAll(/method (?:===|!==) "([A-Z]+)"/g)].map((match) => match[1]))];
    assert.ok(methods.length, 'Every route needs an explicit method classification');
    for (const method of methods) routes.push({ method, pattern: '/' + segments.join('/') });
  }
  return routes.sort((left, right) => (left.method + left.pattern).localeCompare(right.method + right.pattern));
}

export function matchingRoute(routes, method, requestPath) {
  const actual = new URL(requestPath, 'https://qa.invalid').pathname.split('/').filter(Boolean);
  return routes.find((route) => {
    const expected = route.pattern.split('/').filter(Boolean);
    return route.method === method && actual.length === expected.length && expected.every((segment, index) => segment.startsWith(':') || segment === actual[index]);
  });
}

function representativeResponse(requestPath) {
  const fixture = readJson('tests/contracts/fixtures/provider-responses.json');
  const body = requestPath === '/auth/login' ? fixture.session
    : requestPath === '/users' || /^\/partners\/[^/]+\/clients$/.test(requestPath) ? [fixture.user]
      : requestPath === '/users/by-email' || requestPath.endsWith('/profile-photo') ? fixture.user
        : requestPath === '/wearables/providers' ? [fixture.garminDefinition]
          : requestPath === '/wearables/flags' ? [fixture.garminFlag]
            : requestPath.endsWith('/sync-status') ? [fixture.garminSync]
              : requestPath === '/admin/wearables/clients' ? [{ clientId: '3', provider: 'garmin' }]
                : /^\/clients\/[^/]+\/wearables$/.test(requestPath) ? fixture.garminInsight : {};
  return { status: 200, body };
}

export function providerHarness(response) {
  const source = read('imulab-client/services/providers/httpBackend.ts');
  const syntax = ts.createSourceFile('httpBackend.ts', source, ts.ScriptTarget.Latest, true);
  const parameters = new Map();
  function visit(node) {
    if (ts.isMethodDeclaration(node)) parameters.set(node.name.getText(syntax), node.parameters.map((parameter) => parameter.name.getText(syntax)));
    ts.forEachChild(node, visit);
  }
  visit(syntax);
  const calls = [];
  const transport = { fetchWithTimeout: async (url, options = {}) => {
    const parsed = new URL(url);
    calls.push({ method: options.method ?? 'GET', path: parsed.pathname, query: parsed.search, headers: options.headers, body: options.body ? JSON.parse(options.body) : undefined });
    const selected = response ?? representativeResponse(parsed.pathname);
    return { ok: selected.status >= 200 && selected.status < 300, status: selected.status, json: async () => structuredClone(selected.body), text: async () => 'synthetic error' };
  } };
  const allowed = new Set([
    'imulab-client/services/providers/httpBackend.ts',
    'imulab-client/services/providers/garminHold.ts',
    'imulab-client/lib/wearableProviders.ts',
    'imulab-client/lib/support.ts',
  ]);
  const cache = new Map();
  function loadModule(relative) {
    assert.ok(allowed.has(relative), 'Review new provider runtime dependency: ' + relative);
    if (cache.has(relative)) return cache.get(relative);
    const exports = {};
    cache.set(relative, exports);
    const context = vm.createContext({
      exports, URLSearchParams, encodeURIComponent, process: { env: {} },
      require: (name) => {
        assert.ok(name.startsWith('.'), 'External provider import is not allowed: ' + name);
        const dependency = path.posix.normalize(path.posix.join(path.posix.dirname(relative), name + '.ts'));
        return dependency === 'imulab-client/lib/apiBaseUrl.ts' ? transport : loadModule(dependency);
      },
    });
    vm.runInContext(ts.transpileModule(read(relative), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context, { timeout: 1000, filename: relative });
    return exports;
  }
  return { provider: loadModule('imulab-client/services/providers/httpBackend.ts').createHttpBackend('https://qa.invalid'), calls, parameters };
}

export function fixtureArgument(name) {
  if (name === 'clientId') return '3';
  if (name === 'partnerId') return '2';
  if (name === 'provider') return 'garmin';
  if (name === 'email') return 'client@imulab.com';
  if (name === 'role') return 'client';
  if (name === 'input') return { clientId: '3', partnerId: '2', scope: { mode: 'full_panel' } };
  if (['updates', 'response', 'payload', 'query', 'scope'].includes(name)) return {};
  if (name.endsWith('Ids')) return [];
  return 'audit';
}
