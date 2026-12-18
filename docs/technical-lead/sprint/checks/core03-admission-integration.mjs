// Independent TL probes: actual server/router, synthetic input and substituted AI work only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = fs.realpathSync(process.argv[2] || process.cwd());
const output = path.resolve(process.argv[3] || '/private/tmp/imulab-admission-integration.json');
const marker = 'SYNTHETIC_PRIVATE_ADMISSION_SENTINEL';
const origin = 'https://admission.synthetic.invalid';
const results = [], cleanups = [];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/;

async function until(predicate) {
  const deadline = Date.now() + 2500;
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error('LOCAL_OBSERVATION_DEADLINE');
    await delay(10);
  }
}

async function server() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-admission-'));
  const store = path.join(directory, 'synthetic.json');
  const fake = `const pending=new Set();
process.on('message',m=>{if(m?.release)for(const done of [...pending])done();});
async function call({metrics}) {
  process.send?.({workStarted:true});
  try {
    if(metrics?.fixture==='hold') await new Promise(resolve=>{
      const done=()=>{pending.delete(done);resolve();};pending.add(done);
    });
    if(metrics?.fixture==='throw') throw new Error('${marker}');
    return 'SYNTHETIC_LOCAL_SUCCESS';
  } finally {process.send?.({workSettled:true});}
}
export const getDailyOrWeeklySummary=call,getRecommendations=call,getQaAnswer=call;`;
  const guard = path.join(directory, 'guard.mjs');
  fs.writeFileSync(guard, `import {registerHooks,syncBuiltinESMExports} from 'node:module';
import net from 'node:net';import http from 'node:http';import https from 'node:https';import tls from 'node:tls';import dgram from 'node:dgram';
const deny=()=>{throw new Error('PROVIDER_TRANSPORT_FORBIDDEN');};globalThis.fetch=deny;
net.Socket.prototype.connect=deny;http.request=deny;http.get=deny;https.request=deny;https.get=deny;tls.connect=deny;dgram.Socket.prototype.send=deny;
const original=http.createServer;http.createServer=(listener)=>original.call(http,(req,res)=>{
 const result=listener(req,res);process.send?.({observed:true});return result;
});syncBuiltinESMExports();
registerHooks({resolve(specifier,context,next){
 if(specifier==='./claudeClient.mjs'&&context.parentURL===${JSON.stringify(pathToFileURL(path.join(root, 'imulab-backend/src/router.mjs')).href)})
  return {url:${JSON.stringify('data:text/javascript,' + encodeURIComponent(fake))},shortCircuit:true};
 return next(specifier,context);
}});`);
  const reservation = net.createServer();
  await new Promise((resolve, reject) => { reservation.once('error', reject); reservation.listen(0, '127.0.0.1', resolve); });
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const child = spawn(process.execPath, ['--import', guard, path.join(root, 'imulab-backend/src/server.mjs')], {
    cwd: directory, env: { PATH: process.env.PATH, NODE_ENV: 'test', IMULAB_RUNTIME_MODE: 'demo',
      IMULAB_ALLOWED_ORIGINS: JSON.stringify([origin]), IMULAB_LAB_DB_PATH: store,
      ALDERLEY_WEBHOOK_SECRET: marker, HOST: '127.0.0.1', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const closed = once(child, 'close');
  let logs = '', observed = 0, started = 0, settled = 0;
  child.stdout.on('data', c => { logs += c; }); child.stderr.on('data', c => { logs += c; });
  child.on('message', m => { if (m.observed) observed++; if (m.workStarted) started++; if (m.workSettled) settled++; });
  const clients = new Set();
  let initialStore;
  function request(url = '/health', { method = 'GET', body = '', headers = {}, pendingBody = false } = {}) {
    let req, flushed;
    const ready = new Promise(resolve => { flushed = resolve; });
    const response = new Promise((resolve, reject) => {
      req = http.request({ hostname: '127.0.0.1', port, path: url, method, agent: false,
        headers: { 'x-request-id': marker, ...headers } }, res => {
        let text = ''; res.on('data', c => { text += c; }); res.once('error', reject);
        res.once('end', () => resolve({ status: res.statusCode, text, headers: res.headers }));
      });
      clients.add(req); const deadline = setTimeout(() => req.destroy(new Error('LOCAL_REQUEST_DEADLINE')), 4000);
      req.once('close', () => { clients.delete(req); clearTimeout(deadline); }); req.once('error', reject);
      req.flushHeaders(); if (body) req.write(body, flushed); else flushed();
      if (!pendingBody) req.end();
    });
    // Disconnect cases deliberately reject; attach a handler before the caller waits.
    response.catch(() => {});
    return { response, ready, destroy: () => req.destroy() };
  }
  const client = {
    request, get: async url => request(url).response,
    post: async (url, body = '{', headers = {}) => request(url, { method: 'POST', body, headers }).response,
    release: () => { if (child.connected) child.send({ release: true }); },
    counts: () => ({ observed, started, settled }),
    async close() {
      client.release(); for (const req of clients) req.destroy();
      child.kill('SIGTERM'); const timer = setTimeout(() => child.kill('SIGKILL'), 1500);
      await closed; clearTimeout(timer);
      const noPayloadLogs = !logs.includes(marker);
      const storeUnchanged = initialStore && fs.existsSync(store) && initialStore.equals(fs.readFileSync(store));
      fs.rmSync(directory, { recursive: true, force: true });
      const cleanup = { childClosed: child.exitCode !== null || child.signalCode !== null,
        temporaryRemoved: !fs.existsSync(directory), noPayloadLogs, storeUnchanged: Boolean(storeUnchanged) };
      cleanups.push(cleanup); assert.ok(Object.values(cleanup).every(Boolean), 'Cleanup, logs and synthetic store must remain safe.');
    },
  };
  try { await until(() => logs.includes('backend listening')); initialStore = fs.readFileSync(store); }
  catch (error) { await client.close(); throw error; }
  return client;
}

function limited(response, approvedOrigin) {
  assert.equal(response.status, 429);
  const { error } = JSON.parse(response.text);
  assert.deepEqual(Object.keys(error).sort(), ['code', 'message', 'requestId', 'retryable']);
  assert.equal(error.code, 'RATE_LIMITED'); assert.equal(error.retryable, true);
  assert.match(error.requestId, uuid); assert.equal(error.requestId, response.headers['x-request-id']);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.match(response.headers['retry-after'], /^[1-9]\d*$/);
  assert.equal(response.headers['access-control-allow-origin'], approvedOrigin);
  assert.equal(response.headers['access-control-allow-credentials'], undefined);
  assert.ok((response.headers.vary || '').toLowerCase().includes('origin'));
  assert.equal(response.text.includes(marker), false);
  return Number(response.headers['retry-after']);
}

async function run(name, test) {
  let instance;
  const result = { name, status: 'PASS' };
  try { instance = await server(); result.observation = await test(instance); }
  catch (error) { result.status = 'FAIL'; result.reason = error.code || error.message; }
  finally {
    if (instance) try { await instance.close(); } catch { result.status = 'FAIL'; result.cleanupFailed = true; }
    results.push(result);
  }
}

await run('auth quota spans path/query/header variations and refills', async s => {
  for (let i = 0; i < 12; i++) {
    const url = i % 2 ? `/auth//login/?attempt=${i}` : '/discard/../auth/login';
    assert.equal((await s.post(url, '{', { authorization: 'Bearer ' + marker + i, 'x-forwarded-for': '192.0.2.' + i })).status, 400);
  }
  const wait = limited(await s.post('/auth/login'));
  assert.ok(wait <= 5); assert.equal((await s.get('/health')).status, 200);
  await delay(5100);
  assert.equal((await s.post('/auth/login')).status, 400);
  return { initialAdmitted: 12, retryAfterSeconds: wait, refillVerified: true };
});

await run('expensive quota is shared across AI/order/reconcile aliases and client IDs', async s => {
  const urls = ['/clients/a/ai/summary', '/clients/b//ai/recommendations/?x=1', '/clients/c/ai/qa',
    '/clients/d/panels', '/integrations/alderley/reconcile', '/integrations/unknown/reconcile'];
  for (let i = 0; i < 24; i++) {
    const r = await s.post(urls[i % urls.length], '{', { 'x-lab-webhook-secret': marker });
    assert.ok([400, 404].includes(r.status));
  }
  const wait = limited(await s.post('/clients/new-athlete/ai/summary'));
  assert.ok(wait <= 5); assert.equal(s.counts().started, 0);
  assert.equal((await s.get('/health')).status, 200);
  return { admittedInvalidRequests: 24, vendorWorkStarted: 0, retryAfterSeconds: wait };
});

await run('global request rate is finite and health retains separate capacity', async s => {
  let admitted = 0, denial;
  for (let i = 0; i < 150; i++) {
    const r = await s.get('/unknown/' + i + '?unique=' + i);
    if (r.status === 429) { denial = r; break; }
    assert.equal(r.status, 404); admitted++;
  }
  assert.ok(admitted >= 120 && admitted < 150); limited(denial);
  assert.equal((await s.get('/health')).status, 200);
  return { admitted, deniedBefore150: true, healthAvailable: true };
});

await run('disconnect cannot replace unsettled expensive work; completion restores capacity', async s => {
  const body = JSON.stringify({ metrics: { fixture: 'hold' } });
  const a = s.request('/clients/a/ai/summary', { method: 'POST', body });
  const b = s.request('/clients/b/ai/qa', { method: 'POST', body });
  await until(() => s.counts().started === 2);
  limited(await s.post('/clients/c/ai/recommendations', '{}'));
  assert.equal(s.counts().started, 2); assert.equal((await s.get('/health')).status, 200);
  a.destroy(); await delay(40);
  limited(await s.post('/clients/d/ai/summary', '{}'));
  assert.equal(s.counts().started, 2); assert.equal(s.counts().settled, 0);
  s.release(); assert.equal((await b.response).status, 200);
  await until(() => s.counts().settled === 2);
  assert.equal((await s.post('/clients/e/ai/qa', '{}')).status, 200);
  return { pendingAtDisconnect: 2, rejectedWithoutVendorDispatch: true, recoveredAfterSettlement: true };
});

await run('eight incomplete ordinary bodies exhaust work slots before dispatching further work', async s => {
  const holds = Array.from({ length: 8 }, () => s.request('/integrations/alderley/webhooks/results', {
    method: 'POST', body: '{', pendingBody: true,
    headers: { 'content-length': '128', 'x-lab-webhook-secret': marker },
  }));
  await Promise.all(holds.map(h => h.ready)); await until(() => s.counts().observed >= 8);
  limited(await s.post('/auth/login'));
  assert.equal((await s.get('/health')).status, 200);
  for (const h of holds) h.destroy(); await delay(60);
  assert.equal((await s.post('/auth/login')).status, 400);
  return { incompleteBodies: 8, sharedWorkLimitVerified: true, recoveredAfterAbort: true };
});

await run('origin denials and preflight retain order and do not spend auth capacity', async s => {
  for (let i = 0; i < 13; i++) {
    assert.equal((await s.post('/auth/login', '{', { Origin: 'https://denied.synthetic.invalid' })).status, 403);
    const r = await s.request('/auth/login', { method: 'OPTIONS', headers: { Origin: origin,
      'access-control-request-method': 'POST', 'access-control-request-headers': 'Content-Type' } }).response;
    assert.equal(r.status, 204);
  }
  for (let i = 0; i < 12; i++) assert.equal((await s.post('/auth/login', '{', { Origin: origin })).status, 400);
  limited(await s.post('/auth/login', '{', { Origin: origin }), origin);
  assert.equal((await s.post('/auth/login', '{', { Origin: 'null' })).status, 403);
  return { authBudgetPreserved: 12, corsOnRateDenial: true, originDenialRemains403: true };
});

await run('rejected subgroup requests do not partially spend the global budget', async s => {
  for (let i = 0; i < 12; i++) assert.equal((await s.post('/auth/login')).status, 400);
  for (let i = 0; i < 25; i++) limited(await s.post('/auth/login'));
  for (let i = 0; i < 108; i++) assert.equal((await s.get('/not-found/' + i)).status, 404);
  let denial;
  for (let i = 0; i < 30; i++) { const r = await s.get('/remaining/' + i); if (r.status === 429) { denial = r; break; } }
  limited(denial); assert.equal((await s.get('/health')).status, 200);
  return { subgroupDenials: 25, guaranteedRemainingGlobalTokens: 108 };
});

const report = { timestamp: new Date().toISOString(), root,
  boundary: 'Actual local server/router, synthetic data and test-only AI functions; no provider or managed acceptance.',
  providerTransportBlocked: true, realCredentialsInherited: false, results,
  passed: results.filter(r => r.status === 'PASS').length, failed: results.filter(r => r.status === 'FAIL').length,
  cleanups, allCleanupPassed: cleanups.length === 7 && cleanups.every(c => Object.values(c).every(Boolean)) };
fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ passed: report.passed, failed: report.failed, allCleanupPassed: report.allCleanupPassed }));
if (report.failed || results.length !== 7 || !report.allCleanupPassed) process.exitCode = 1;
