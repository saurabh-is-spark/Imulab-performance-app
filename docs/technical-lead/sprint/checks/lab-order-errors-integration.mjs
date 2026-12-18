// Independent TL black-box regression: real server/order handler/store, fake provider and injected storage failures.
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
const output = path.resolve(process.argv[3] || '/private/tmp/imulab-lab-order-errors.json');
const marker = 'SYNTHETIC_PRIVATE_LAB_EXCEPTION_SENTINEL';
const results = [], cleanup = [];
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

async function fixtureServer() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-lab-errors-'));
  const storePath = path.join(directory, 'synthetic.json');
  const handlerUrl = pathToFileURL(path.join(root, 'imulab-backend/src/handlers/labOrderHandlers.mjs')).href;
  const upsertUrl = pathToFileURL(path.join(root, 'imulab-backend/src/lab/upsert.mjs')).href;
  const fixtureFailure = `function fail(kind) {
    if(kind.endsWith('string'))throw '${marker}';
    if(kind.endsWith('object'))throw {message:'${marker}',code:'IDEMPOTENCY_CONFLICT',status:409};
    if(kind.endsWith('cause'))throw new Error('Unapproved nested failure',{cause:new Error('${marker}')});
    if(kind.endsWith('getter')){const error=new Error();Object.defineProperty(error,'message',{get(){throw new Error('${marker}');}});throw error;}
    if(kind.endsWith('fauxduplicate'))throw new Error('externalSampleId already exists for this lab.');
    throw new Error('${marker}');
  }`;
  const provider = `${fixtureFailure}
export function getLabAdapter(id){return id==='synthetic-probe'?{
 buildOrderPayload(input){return input;},
 async postOrder(payload){process.send?.({providerCalls:1});if(payload.testPanelCode.startsWith('vendor-'))fail(payload.testPanelCode);
 return {skipped:false,status:201,body:{syntheticAccepted:true}};}
}:null;}`;
  const upsert = `import * as real from ${JSON.stringify(upsertUrl)};
${fixtureFailure}
export const patientForClient=real.patientForClient,LabOrderConflictError=real.LabOrderConflictError;
export function createCanonicalOrder(input){if(input.testPanelCode.startsWith('persist-'))fail(input.testPanelCode);return real.createCanonicalOrder(input);}`;
  const guard = path.join(directory, 'guard.mjs');
  fs.writeFileSync(guard, `import {registerHooks,syncBuiltinESMExports} from 'node:module';
import net from 'node:net';import http from 'node:http';import https from 'node:https';import tls from 'node:tls';import dgram from 'node:dgram';
const deny=()=>{throw new Error('PROVIDER_TRANSPORT_FORBIDDEN');};globalThis.fetch=deny;
net.Socket.prototype.connect=deny;http.request=deny;http.get=deny;https.request=deny;https.get=deny;tls.connect=deny;dgram.Socket.prototype.send=deny;syncBuiltinESMExports();
registerHooks({resolve(specifier,context,next){
 if(context.parentURL===${JSON.stringify(handlerUrl)}){
  if(specifier==='../lab/adapters/registry.mjs')return {url:${JSON.stringify('data:text/javascript,'+encodeURIComponent(provider))},shortCircuit:true};
  if(specifier==='../lab/upsert.mjs')return {url:${JSON.stringify('data:text/javascript,'+encodeURIComponent(upsert))},shortCircuit:true};
 }
 return next(specifier,context);
}});`);
  const reservation = net.createServer();
  await new Promise((resolve, reject) => { reservation.once('error', reject); reservation.listen(0, '127.0.0.1', resolve); });
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const child = spawn(process.execPath, ['--import', guard, path.join(root, 'imulab-backend/src/server.mjs')], {
    cwd: directory, env: { PATH: process.env.PATH, NODE_ENV: 'test', IMULAB_RUNTIME_MODE: 'demo',
      IMULAB_LAB_DB_PATH: storePath, HOST: '127.0.0.1', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const closed = once(child, 'close'); let logs = '', providerCalls = 0;
  child.stdout.on('data', c => { logs += c; }); child.stderr.on('data', c => { logs += c; });
  child.on('message', m => { providerCalls += m.providerCalls || 0; });
  const clients = new Set(); let baseline;
  function request(url, body, method = 'POST') {
    return new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port, path: url, method, agent: false,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer '+marker, 'X-Request-ID': marker } }, res => {
        let text = ''; res.on('data', c => { text += c; }); res.once('error', reject);
        res.once('end', () => resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(text), text }));
      });
      clients.add(req); const timer = setTimeout(() => req.destroy(new Error('LOCAL_REQUEST_DEADLINE')), 2500);
      req.once('close', () => { clients.delete(req); clearTimeout(timer); }); req.once('error', reject);
      req.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }
  const fixture = {
    post: (testPanelCode, sample = 'SYNTHETIC-SAMPLE-001') => request('/clients/3/panels', {
      labId: 'synthetic-probe', externalSampleId: sample, name: 'Synthetic test panel', testPanelCode,
      sampleTaken: '2026-09-30T12:00:00.000Z',
    }),
    request, read: () => JSON.parse(fs.readFileSync(storePath, 'utf8')), calls: () => providerCalls,
    async close() {
      for (const req of clients) req.destroy();
      child.kill('SIGTERM'); const timer = setTimeout(() => child.kill('SIGKILL'), 1500);
      await closed; clearTimeout(timer);
      const current = fs.existsSync(storePath) ? JSON.parse(fs.readFileSync(storePath, 'utf8')) : null;
      let unrelatedPreserved = Boolean(baseline && current);
      if (unrelatedPreserved) for (const field of ['orders','samples','markerResults','rawPayloads','users','consents','labMarkerMap']) {
        unrelatedPreserved &&= JSON.stringify(current[field].slice(0, baseline[field].length)) === JSON.stringify(baseline[field]);
      }
      fs.rmSync(directory, { recursive: true, force: true });
      const record = { childClosed: child.exitCode !== null || child.signalCode !== null,
        temporaryRemoved: !fs.existsSync(directory), noSentinelLogs: !logs.includes(marker), unrelatedPreserved };
      cleanup.push(record); assert.ok(Object.values(record).every(Boolean));
    },
  };
  try {
    const deadline = Date.now()+5000;
    while (!logs.includes('backend listening')) {
      if (child.exitCode !== null || Date.now()>deadline) throw new Error('LOCAL_SERVER_NOT_READY');
      await delay(10);
    }
    baseline = fixture.read();
  } catch (error) { await fixture.close(); throw error; }
  return fixture;
}

function safe(response, status, code, message) {
  assert.equal(response.status, status);
  const { error } = response.body;
  assert.deepEqual(Object.keys(error).sort(), ['code','message','requestId','retryable']);
  assert.equal(error.code, code); assert.equal(error.message, message); assert.equal(error.retryable, false);
  assert.match(error.requestId, uuid); assert.equal(error.requestId, response.headers['x-request-id']);
  assert.equal(response.text.includes(marker), false);
}

async function run(name, test) {
  let fixture; const result = { name, status: 'PASS' };
  try { fixture = await fixtureServer(); result.observation = await test(fixture);
    assert.equal((await fixture.request('/health', undefined, 'GET')).status, 200); }
  catch (error) { result.status = 'FAIL'; result.reason = error.code || error.message; }
  finally {
    if (fixture) try { await fixture.close(); } catch { result.status = 'FAIL'; result.cleanupFailed = true; }
    results.push(result);
  }
}

await run('positive local synthetic order preserves accepted response and storage fields', async f => {
  const r = await f.post('success'); assert.equal(r.status, 201);
  const order = f.read().orders.find(o => o.labId === 'synthetic-probe');
  assert.equal(order.clientId, '3'); assert.equal(order.externalSampleId, 'SYNTHETIC-SAMPLE-001');
  assert.equal(order.testPanelCode, 'success'); assert.equal(order.httpStatus, 201);
  assert.deepEqual(order.labResponse, { syntheticAccepted: true }); assert.ok(r.body.id);
  return { local201: true, providerSubstituted: true };
});

for (const kind of ['error','string','object','cause','getter']) await run('vendor '+kind+' is not persisted or reflected', async f => {
  const r = await f.post('vendor-'+kind);
  assert.equal(r.status, 201); // Existing prototype behavior, NOT remote submission acceptance.
  const store = f.read(), order = store.orders.find(o => o.labId === 'synthetic-probe');
  assert.equal(order.httpStatus, 0); assert.deepEqual(order.labResponse, { error: 'Lab order submission failed.' });
  assert.equal(JSON.stringify(store).includes(marker), false); assert.equal(r.text.includes(marker), false);
  return { prototype201Retained: true, remoteSuccessClaimed: false, fixedFailurePersisted: true };
});

for (const kind of ['error','string','object','fauxduplicate']) await run('unknown persistence '+kind+' returns safe500', async f => {
  const r = await f.post('persist-'+kind); safe(r, 500, 'INTERNAL_ERROR', 'Request failed.');
  const store = f.read(); assert.equal(store.orders.some(o => o.labId === 'synthetic-probe'), false);
  assert.equal(JSON.stringify(store).includes(marker), false);
  return { unknownNotConflict: true, noPrivateExceptionStored: true };
});

await run('actual duplicate branch yields a typed safe409 and preserves original order', async f => {
  const first = await f.post('success'); assert.equal(first.status, 201);
  const initial = f.read().orders.find(o => o.labId === 'synthetic-probe');
  const duplicate = await f.post('success'); safe(duplicate, 409, 'IDEMPOTENCY_CONFLICT', 'Lab order already exists.');
  const orders = f.read().orders.filter(o => o.labId === 'synthetic-probe');
  assert.deepEqual(orders, [initial]);
  return { existingOrderUnchanged: true, remoteDeduplicationClaimed: false };
});

const report = { timestamp: new Date().toISOString(), root,
  boundary: 'Actual local server/handler/store, test-only lab provider and injected create-order failures; no vendor compatibility or lifecycle acceptance.',
  providerTransportBlocked: true, realCredentialsInherited: false,
  results, passed: results.filter(r => r.status==='PASS').length, failed: results.filter(r => r.status==='FAIL').length,
  cleanup, allCleanupPassed: cleanup.length===11 && cleanup.every(c => Object.values(c).every(Boolean)) };
fs.mkdirSync(path.dirname(output), { recursive:true }); fs.writeFileSync(output, JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:report.passed,failed:report.failed,allCleanupPassed:report.allCleanupPassed}));
if(report.failed || results.length!==11 || !report.allCleanupPassed) process.exitCode=1;
