// Shared-seam regressions: synthetic store and fake transports; no sockets/vendor calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { Readable } from 'node:stream';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { after, test } from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const require = createRequire(path.join(root, 'imulab-client/package.json'));
const ts = require('typescript');
const policy = require(path.join(root, 'imulab-client/config/backendPolicy.js'));
const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-tl-core-'));
process.env.IMULAB_LAB_DB_PATH = path.join(temp, 'store.json');
process.env.IMULAB_RUNTIME_MODE = 'demo';
process.env.NODE_ENV = 'test';
globalThis.fetch = async () => { throw new Error('Outbound network is prohibited.'); };
const db = await import(path.join(root, 'imulab-backend/src/lab/db.mjs'));
const { routeRequest } = await import(path.join(root, 'imulab-backend/src/router.mjs'));
after(() => {
  process.env = originalEnv;
  globalThis.fetch = originalFetch;
  fs.rmSync(temp, { recursive: true });
});

function loadTs(relative, dependencies, globals = {}) {
  const module = { exports: {} };
  const source = fs.readFileSync(path.join(root, relative), 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(js, {
    module, exports: module.exports, URL, URLSearchParams, encodeURIComponent,
    process: { env: {} }, console: { warn() {} },
    setTimeout(fn) { fn(); return 0; }, clearTimeout() {},
    require(name) {
      if (!Object.hasOwn(dependencies, name)) throw new Error(`Unexpected dependency: ${name}`);
      return dependencies[name];
    },
    ...globals,
  }, { filename: relative });
  return module.exports;
}

const definitions = loadTs('imulab-client/lib/wearableProviders.ts', { './support': { IN_APP_PRIVACY_POLICY_PATH: '/privacy' } });
const hold = loadTs('imulab-client/services/providers/garminHold.ts', { '../../lib/wearableProviders': definitions });

function client(env, transport = async () => new Response('null', { status: 401 }), dev = true) {
  const calls = { http: 0, mock: 0, hybrid: 0, rewrite: 0, fetch: 0 };
  const http = loadTs('imulab-client/services/providers/httpBackend.ts', {
    './garminHold': hold,
    '../../lib/apiBaseUrl': { fetchWithTimeout: (...args) => { calls.fetch++; return transport(...args); } },
  });
  const dependencies = {
    '../config/backendPolicy': policy,
    '../lib/apiBaseUrl': { resolveApiBaseUrl(url) { calls.rewrite++; return url; } },
    './providers/httpBackend': { createHttpBackend(url) { calls.http++; return http.createHttpBackend(url); } },
    './providers/mockBackend': { createMockBackend() { calls.mock++; return { authenticate: async () => ({ token: 'synthetic-demo' }) }; } },
    './providers/hybridBackend': { createHybridBackend() { calls.hybrid++; return { authenticate: async () => ({ token: 'synthetic-demo' }) }; } },
  };
  return { calls, load: () => loadTs('imulab-client/services/backend.ts', dependencies, { process: { env }, __DEV__: dev }) };
}

const production = {
  EXPO_PUBLIC_IMULAB_RUNTIME_MODE: 'production', EXPO_PUBLIC_IMULAB_BACKEND: 'http',
  EXPO_PUBLIC_API_BASE_URL: 'https://api.example.invalid',
};

const invalidOrigins = ['', 'relative', '/api', 'api.example.invalid', 'https:///api.example.invalid',
  'https://user:synthetic@api.example.invalid', 'https://api.example.invalid?token=synthetic',
  'https://api.example.invalid/#synthetic', 'https://api.example.invalid/path',
  'file:///synthetic', 'http://api.example.invalid', 'https://localhost', 'https://a.localhost',
  'https://127.0.0.1', 'https://127.1', 'https://0x7f000001', 'https://0.0.0.0',
  'https://[::1]', 'https://[::]', 'https://[::ffff:127.0.0.1]', 'https://host\\synthetic'];

test('invalid production origins fail before provider construction or Metro rewriting', () => {
  for (const origin of invalidOrigins) {
    const instance = client({ ...production, EXPO_PUBLIC_API_BASE_URL: origin });
    assert.throws(instance.load, /IMULAB|Production/);
    assert.deepEqual(instance.calls, { http: 0, mock: 0, hybrid: 0, rewrite: 0, fetch: 0 });
  }
});

test('missing/unknown mode or provider never defaults to mock', () => {
  for (const env of [{}, { ...production, EXPO_PUBLIC_IMULAB_RUNTIME_MODE: '' },
    { ...production, EXPO_PUBLIC_IMULAB_RUNTIME_MODE: 'unknown' },
    { ...production, EXPO_PUBLIC_IMULAB_BACKEND: '' },
    { ...production, EXPO_PUBLIC_IMULAB_BACKEND: 'unknown' },
    { ...production, EXPO_PUBLIC_IMULAB_BACKEND: 'mock' },
    { ...production, EXPO_PUBLIC_IMULAB_BACKEND: 'hybrid' }]) {
    const instance = client(env);
    assert.throws(instance.load);
    assert.equal(instance.calls.mock + instance.calls.hybrid + instance.calls.http, 0);
  }
});

test('explicit demo mock/hybrid are selectable; missing HTTP/hybrid URL fails', () => {
  for (const mode of ['mock', 'http', 'hybrid']) {
    const instance = client({ EXPO_PUBLIC_IMULAB_RUNTIME_MODE: 'demo', EXPO_PUBLIC_IMULAB_BACKEND: mode,
      EXPO_PUBLIC_API_BASE_URL: 'http://localhost:4000', EXPO_PUBLIC_GARMIN_API_BASE_URL: 'http://localhost:4000' });
    instance.load();
    assert.equal(instance.calls[mode], 1);
  }
  for (const mode of ['http', 'hybrid']) {
    const instance = client({ EXPO_PUBLIC_IMULAB_RUNTIME_MODE: 'demo', EXPO_PUBLIC_IMULAB_BACKEND: mode });
    assert.throws(instance.load);
    assert.equal(instance.calls.mock + instance.calls.hybrid + instance.calls.http, 0);
  }
});

test('HTTP login rejection/outage never uses mock credentials, even with __DEV__', async () => {
  for (const runtimeMode of ['demo', 'production']) for (const dev of [true, false]) {
    for (const status of [401, 403, 503, 'offline']) {
      const instance = client({ ...production, EXPO_PUBLIC_IMULAB_RUNTIME_MODE: runtimeMode }, async () => {
        if (status === 'offline') throw new Error('Synthetic offline');
        return new Response('null', { status });
      }, dev);
      const loaded = instance.load();
      const result = loaded.authenticateWithDevFallback('synthetic@example.invalid', 'synthetic');
      if (status === 401) assert.equal(await result, null);
      else await assert.rejects(result);
      assert.equal(instance.calls.mock + instance.calls.hybrid, 0);
      assert.equal(instance.calls.rewrite, runtimeMode === 'demo' ? 1 : 0);
    }
  }
});

test('403 lookup, list and partner roster remain errors rather than synthetic or empty success', async () => {
  const instance = client(production, async () => new Response('{"error":"User lookup is unavailable."}', { status: 403 }));
  const { backend } = instance.load();
  await assert.rejects(backend.getUserByEmail('synthetic@example.invalid'), /HTTP 403/);
  await assert.rejects(backend.getUsersByRole('client'), /HTTP 403/);
  await assert.rejects(backend.getClientsByPartnerId('partner-synthetic'), /HTTP 403/);
  assert.equal(instance.calls.mock + instance.calls.hybrid, 0);
});

const sensitiveUser = { id: 'client-synthetic', name: 'Synthetic Athlete', email: 'synthetic@example.invalid',
  role: 'client', linkedPartnerId: 'partner-synthetic', avatarUrl: null,
  password: 'sensitive-plain', passwordHash: 'sensitive-hash', password_hash: 'sensitive-snake',
  recovery: { token: 'sensitive-recovery' }, refreshToken: 'sensitive-refresh', unknownSecret: 'sensitive-unknown' };

test('all client HTTP user projections omit credentials and normalize null avatars', async () => {
  const instance = client(production, async (url) => {
    const route = new URL(url).pathname;
    const body = route === '/auth/login' ? { token: 'synthetic-token', user: sensitiveUser }
      : route === '/users' || route.endsWith('/clients') ? [sensitiveUser] : sensitiveUser;
    return new Response(JSON.stringify(body), { status: 200 });
  });
  const { backend } = instance.load();
  const values = [(await backend.authenticate('synthetic@example.invalid', 'synthetic')).user,
    await backend.getUserByEmail('synthetic@example.invalid'), ...(await backend.getUsersByRole('client')),
    ...(await backend.getClientsByPartnerId('partner-synthetic')), await backend.updateUserProfilePhoto('client-synthetic', null)];
  for (const value of values) {
    assert.equal(JSON.stringify(value).includes('sensitive-'), false);
    assert.equal(value.avatarUrl, undefined);
    assert.equal(value.id, sensitiveUser.id);
  }
});

test('explicit demo mock login/lookup/list also project safe users', async () => {
  const mock = loadTs('imulab-client/services/providers/mockBackend.ts', {
    './garminHold': hold,
    '../../lib/mockDb': { users: [sensitiveUser], coachProfiles: [] },
    '../../lib/currency': {}, '../../lib/imulabPulse': {}, '../../lib/markerSystems': {}, '../../lib/wearableProviders': {},
  }).createMockBackend();
  const values = [(await mock.authenticate(sensitiveUser.email, sensitiveUser.password)).user,
    await mock.getUserByEmail(sensitiveUser.email), ...(await mock.getUsersByRole('client'))];
  for (const value of values) assert.equal(JSON.stringify(value).includes('sensitive-'), false);
});

async function route(url, headers = {}) {
  const req = Readable.from([]);
  Object.assign(req, { method: 'GET', url, headers });
  let status, body;
  await routeRequest(req, { writeHead(value) { status = value; }, end(value) { body = JSON.parse(value); } });
  return { status, body };
}

test('real user/roster routes deny absent, forged and demo tokens without a store read', async () => {
  const store = db.resetStoreForTests({ users: [sensitiveUser] });
  Object.defineProperty(store, 'users', { configurable: true, get() { throw new Error('Enumeration read prohibited'); } });
  try {
    for (const token of [null, 'forged', 'imulab_dev_token']) {
      for (const url of ['/users', '/users/by-email?email=synthetic@example.invalid',
        '/partners/partner-synthetic/clients', '/partners/unknown/clients']) {
        assert.deepEqual(await route(url, token ? { authorization: `Bearer ${token}`, 'x-user-role': 'admin' } : {}),
          { status: 403, body: { error: 'User lookup is unavailable.' } });
      }
    }
  } finally { db.resetStoreForTests({}); }
});

function appConfig(env) {
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'imulab-client/app.config.js'), 'utf8'), {
    module, process: { env }, require: () => policy,
  });
  return module.exports({ config: { name: 'Synthetic App', plugins: [] } });
}

test('production EAS profile selects strict HTTP and build config rejects demo override', () => {
  const eas = JSON.parse(fs.readFileSync(path.join(root, 'imulab-client/eas.json'), 'utf8'));
  const env = { ...eas.build.production.env, EAS_BUILD_PROFILE: 'production' };
  assert.equal(env.EXPO_PUBLIC_IMULAB_RUNTIME_MODE, 'production');
  assert.equal(env.EXPO_PUBLIC_IMULAB_BACKEND, 'http');
  assert.throws(() => appConfig(env), /API origin/);
  assert.throws(() => appConfig({ ...env, ...production, EXPO_PUBLIC_IMULAB_RUNTIME_MODE: 'demo' }), /production build/);
  assert.equal(appConfig({ ...production, EAS_BUILD_PROFILE: 'production' }).name, 'Synthetic App');
  assert.equal(appConfig({ EXPO_PUBLIC_IMULAB_RUNTIME_MODE: 'demo', EXPO_PUBLIC_IMULAB_BACKEND: 'mock' }).name, 'Synthetic App (Demo)');
});

function wearableFixture(metricsPresent = true) {
  const library = loadTs('imulab-client/lib/wearableProviders.ts', { './support': { IN_APP_PRIVACY_POLICY_PATH: '/privacy' } });
  // Even mutated old definitions/flags cannot bypass the implementation hold.
  const definition = library.getWearableProviderDefinition('garmin');
  Object.assign(definition, { availabilityStatus: 'live', featureState: 'enabled' });
  Object.assign(library.getWearableProviderFlag('garmin'), { state: 'enabled', testerAllowlistUserIds: [sensitiveUser.id] });
  const record = { id: 'old-link', clientId: sensitiveUser.id, provider: 'garmin', status: 'connected', connectedAt: '2026-01-01', lastSyncedAt: '2026-01-02' };
  const data = { users: [sensitiveUser], coachProfiles: [], wearableConnections: [record],
    wearableMetrics: metricsPresent ? [{ id: 'old-metric', clientId: sensitiveUser.id, provider: 'garmin', date: '2026-01-02', hrv: 70 }] : [] };
  const mock = loadTs('imulab-client/services/providers/mockBackend.ts', {
    '../../lib/mockDb': data, '../../lib/currency': {}, '../../lib/imulabPulse': {}, '../../lib/markerSystems': {},
    '../../lib/wearableProviders': library, './garminHold': hold,
  }).createMockBackend();
  return { mock, data, definition };
}

test('WEAR hold suppresses stale Garmin observations, links, flags and healthy sync without reseeding', async () => {
  for (const present of [true, false]) {
    const { mock, data } = wearableFixture(present);
    const insight = await mock.getWearableInsightForClient(sensitiveUser.id);
    assert.equal(insight.connection, null);
    assert.equal(insight.metrics.length, 0);
    assert.equal(insight.providerDefinition.availabilityStatus, 'partner_pending');
    assert.equal(data.wearableMetrics.length, present ? 1 : 0);
    assert.equal((await mock.getWearableProviders()).find(x => x.provider === 'garmin').featureState, 'hidden');
    assert.equal((await mock.getWearableProviderFlags()).find(x => x.provider === 'garmin').state, 'hidden');
    const sync = (await mock.getWearableSyncStatusesForClient(sensitiveUser.id)).find(x => x.provider === 'garmin');
    assert.equal(sync.state, 'degraded');
    assert.equal(sync.lastSuccessAt, undefined);
    assert.equal(sync.lastEventAt, undefined);
    assert.match(sync.lastErrorMessage, /unavailable/);
    assert.equal((await mock.getWearableAdminSnapshots()).length, 0);
  }
});

test('WEAR mock rejects arbitrary-code lifecycle calls before changing records', async () => {
  const { mock, data } = wearableFixture();
  const before = JSON.stringify(data);
  for (const call of [() => mock.connectWearableProviderForClient(sensitiveUser.id, 'garmin', 'arbitrary'),
    () => mock.disconnectWearableProviderForClient(sensitiveUser.id, 'garmin'),
    () => mock.beginWearableCloudConnection(sensitiveUser.id, 'garmin', 'imulab://callback'),
    () => mock.completeWearableCloudConnection(sensitiveUser.id, 'garmin', { code: 'anything', state: 'anything' })]) {
    await assert.rejects(call, /Garmin is unavailable/);
  }
  assert.equal(JSON.stringify(data), before);
});

test('WEAR HTTP rejects lifecycle calls before fetch and filters stale server success', async () => {
  const { data, definition } = wearableFixture();
  const instance = client(production, async url => {
    const pathname = new URL(url).pathname;
    const value = pathname.endsWith('/providers') ? [definition]
      : pathname.endsWith('/flags') ? [{ provider: 'garmin', state: 'enabled', visibleToRoles: ['client'] }]
      : pathname.endsWith('/sync-status') ? [{ clientId: sensitiveUser.id, provider: 'garmin', state: 'healthy', lastSuccessAt: '2026-01-02' }]
      : pathname === '/admin/wearables/clients' ? [{ clientId: sensitiveUser.id, provider: 'garmin', avgHrv7d: 70 }]
      : { clientId: sensitiveUser.id, provider: 'garmin', providerDefinition: definition, connection: data.wearableConnections[0], metrics: data.wearableMetrics };
    return new Response(JSON.stringify(value), { status: 200 });
  });
  const { backend } = instance.load();
  await assert.rejects(backend.connectWearableProviderForClient(sensitiveUser.id, 'garmin', 'arbitrary'), /unavailable/);
  await assert.rejects(backend.disconnectWearableProviderForClient(sensitiveUser.id, 'garmin'), /unavailable/);
  await assert.rejects(backend.beginWearableCloudConnection(sensitiveUser.id, 'garmin', 'imulab://callback'), /unavailable/);
  await assert.rejects(backend.completeWearableCloudConnection(sensitiveUser.id, 'garmin', { code: 'anything' }), /unavailable/);
  assert.equal(instance.calls.fetch, 0);
  const insight = await backend.getWearableInsightForClient(sensitiveUser.id);
  assert.equal(insight.metrics.length, 0); assert.equal(insight.connection, null);
  assert.equal((await backend.getWearableProviders())[0].featureState, 'hidden');
  assert.equal((await backend.getWearableProviderFlags())[0].state, 'hidden');
  assert.equal((await backend.getWearableSyncStatusesForClient(sensitiveUser.id))[0].lastSuccessAt, undefined);
  assert.equal((await backend.getWearableAdminSnapshots()).length, 0);
});

test('WEAR hybrid preserves 401/403/503/outage and never invokes mock fallback', async () => {
  for (const status of [401, 403, 503, 'offline']) {
    let fallbackCalls = 0;
    const mock = new Proxy({}, { get: () => () => { fallbackCalls++; throw new Error('Unexpected fallback'); } });
    const http = loadTs('imulab-client/services/providers/httpBackend.ts', { './garminHold': hold,
      '../../lib/apiBaseUrl': { fetchWithTimeout: async () => {
        if (status === 'offline') throw new Error('Synthetic offline');
        return new Response('null', { status });
      } } });
    const hybrid = loadTs('imulab-client/services/providers/hybridBackend.ts', {
      './httpBackend': http, './mockBackend': { createMockBackend: () => mock },
    }).createHybridBackend('https://api.example.invalid');
    for (const call of [() => hybrid.getWearableProviders(), () => hybrid.getWearableProviderFlags(),
      () => hybrid.getWearableInsightForClient(sensitiveUser.id), () => hybrid.getWearableAdminSnapshots(),
      () => hybrid.getWearableSyncStatusesForClient(sensitiveUser.id),
      () => hybrid.beginWearableCloudConnection(sensitiveUser.id, 'garmin', 'imulab://callback'),
      () => hybrid.completeWearableCloudConnection(sensitiveUser.id, 'garmin', { code: 'anything' }),
      () => hybrid.connectWearableProviderForClient(sensitiveUser.id, 'garmin', 'anything'),
      () => hybrid.disconnectWearableProviderForClient(sensitiveUser.id, 'garmin')]) {
      await assert.rejects(call, /HTTP|offline|unavailable/);
    }
    assert.equal(fallbackCalls, 0);
  }
});

test('WEAR direct cycle facade throws unavailable before URL access or network', async () => {
  let fetches = 0;
  const api = loadTs('imulab-client/services/api.ts', { './backend': {}, './providers/garminHold': hold }, {
    fetch() { fetches++; throw new Error('Unexpected fetch'); },
    process: { env: new Proxy({}, { get() { throw new Error('URL configuration must not be read'); } }) },
  });
  await assert.rejects(api.getGarminCycleSummaryForClient(sensitiveUser.id), /Garmin is unavailable/);
  assert.equal(fetches, 0);
});
