// Read-only application audit. All backend writes use a fresh temporary fixture store.
// No server is started, no .env file is loaded, and outbound fetch is prohibited.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-audit-'));
process.env.IMULAB_LAB_DB_PATH = path.join(temp, 'lab-store.json');
globalThis.fetch = async () => { throw new Error('Outbound network prohibited during audit'); };
const db = await import(path.join(root, 'imulab-backend/src/lab/db.mjs'));
db.resetStoreForTests({});
const { initLabStore } = await import(path.join(root, 'imulab-backend/src/lab/seed.mjs'));
initLabStore();
const { routeRequest } = await import(path.join(root, 'imulab-backend/src/router.mjs'));
async function probe(method, url, body, headers = {}) {
  const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
  Object.assign(req, { method, url, headers });
  let status = 0;
  let result;
  const res = {
    writeHead(value) { status = value; },
    end(payload) { result = payload ? JSON.parse(payload) : null; },
  };
  await routeRequest(req, res);
  return { status, result };
}
const observations = [];
for (const url of ['/panels', '/clients/3/panels', '/users', '/admin/wearables/clients']) {
  const value = await probe('GET', url);
  observations.push({ method: 'GET', path: url, authorization: 'absent', status: value.status,
    itemCount: Array.isArray(value.result) ? value.result.length : undefined });
}
const lookup = await probe('GET', '/users/by-email?email=client%40imulab.com');
observations.push({ path: '/users/by-email', authorization: 'absent', status: lookup.status,
  containsPasswordField: Object.hasOwn(lookup.result ?? {}, 'password') });
const invalid = await probe('GET', '/clients/3/panels', undefined, { authorization: 'Bearer invalid-audit-token' });
observations.push({ path: '/clients/3/panels', authorization: 'invalid bearer', status: invalid.status });
db.upsertConsent({ clientId: '3', partnerId: '2', scope: { mode: 'systems', systems: ['Blood Sugar & Diabetes Risk'] } });
const scoped = await probe('GET', '/partners/2/clients/3/panels');
observations.push({ path: '/partners/2/clients/3/panels', scope: 'systems', status: scoped.status,
  itemCount: scoped.result.length });
db.upsertConsent({ clientId: '3', partnerId: '2', scope: { mode: 'full_panel' }, revokedAt: new Date().toISOString() });
const revoked = await probe('GET', '/partners/2/clients/3/panels');
const bypass = await probe('GET', '/clients/3/panels');
observations.push({ revokedPartnerResultCount: revoked.result.length,
  alternativeUnauthenticatedClientRouteCount: bypass.result.length });

// Inventory actual HTTP provider calls using its installed TypeScript compiler and a fake transport.
const require = createRequire(path.join(root, 'imulab-client/package.json'));
const ts = require('typescript');
const source = fs.readFileSync(path.join(root, 'imulab-client/services/providers/httpBackend.ts'), 'utf8');
const syntax = ts.createSourceFile('httpBackend.ts', source, ts.ScriptTarget.Latest, true);
const parameters = new Map();
function visit(node) {
  if (ts.isMethodDeclaration(node)) parameters.set(node.name.getText(syntax), node.parameters.map(p => p.name.getText(syntax)));
  ts.forEachChild(node, visit);
}
visit(syntax);
let captured;
const exports = {};
const context = vm.createContext({ exports, URLSearchParams, encodeURIComponent,
  require: () => ({ fetchWithTimeout: async (url, options) => {
    captured = { method: options?.method ?? 'GET', path: new URL(url).pathname };
    return { ok: true, status: 200, json: async () => ({}), text: async () => '' };
  } }),
});
vm.runInContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
const provider = exports.createHttpBackend('https://audit.invalid');
function argument(name) {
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
const presentPost = new Set(['/auth/login', '/clients/3/panels', '/clients/3/wearables/garmin/oauth/start',
  '/clients/3/wearables/garmin/oauth/complete', '/clients/3/ai/summary', '/clients/3/ai/recommendations', '/clients/3/ai/qa']);
const routes = [];
for (const [name, fn] of Object.entries(provider)) {
  captured = null;
  await fn(...(parameters.get(name) ?? []).map(argument));
  if (!captured) { routes.push({ name, classification: 'no HTTP request (no-op)' }); continue; }
  const row = { name, ...captured };
  if (row.method !== 'GET' && presentPost.has(row.path)) row.classification = 'route present; not invoked by inventory';
  else {
    const result = await probe(row.method, row.path);
    row.status = result.status;
    row.classification = result.status === 404 || result.status === 405 ? 'missing method/route' : 'route present; semantics require review';
  }
  routes.push(row);
}
console.log(JSON.stringify({ date: '2026-09-18', scope: 'synthetic fixtures; no network; route function invoked in process',
  observations, providerMethodCount: routes.length, routes }, null, 2));
fs.rmSync(temp, { recursive: true });
