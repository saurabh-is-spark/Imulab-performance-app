// TL independent black-box checks: actual server entry point, synthetic local data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const root = fs.realpathSync(process.argv[2] || process.cwd());
const output = path.resolve(process.argv[3] || '/private/tmp/imulab-core03-independent.json');
const maxBytes = Number(process.argv[4] || 1048576);
assert.ok(Number.isSafeInteger(maxBytes) && maxBytes > 0 && maxBytes <= 4 * 1048576);
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-core03-tl-'));
const marker = 'CORE03_SYNTHETIC_TOKEN_AND_HEALTH_NOT_REAL';
const guard = path.join(temporary, 'deny-provider.mjs');
fs.writeFileSync(guard, `import net from 'node:net'; import http from 'node:http'; import https from 'node:https'; import tls from 'node:tls'; import dgram from 'node:dgram'; import { syncBuiltinESMExports } from 'node:module';
function deny() { throw new Error('TL test blocks provider transport'); }
globalThis.fetch=deny; net.Socket.prototype.connect=deny; http.request=deny; http.get=deny; https.request=deny; https.get=deny; tls.connect=deny; dgram.Socket.prototype.send=deny; syncBuiltinESMExports();\n`);
const reservation = net.createServer();
reservation.listen(0, '127.0.0.1'); await once(reservation, 'listening');
const port = reservation.address().port; await new Promise(resolve => reservation.close(resolve));
const child = spawn(process.execPath, ['--import', guard, path.join(root, 'imulab-backend/src/server.mjs')], {
  cwd: temporary, env: { PATH: process.env.PATH, NODE_ENV: 'test', IMULAB_RUNTIME_MODE: 'demo',
    IMULAB_LAB_DB_PATH: path.join(temporary, 'synthetic.json'), HOST: '127.0.0.1', PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let logs = ''; child.stdout.on('data', chunk => { logs += chunk; }); child.stderr.on('data', chunk => { logs += chunk; });
const childExit = once(child, 'exit');
const results = []; const sockets = new Set();
function request(url, chunks = [], headers = {}, method = 'POST') {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: url, method, agent: false,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + marker, 'x-request-id': marker, ...headers } }, res => {
      let body = ''; res.on('data', data => { body += data; });
      res.on('end', () => { clearTimeout(deadline); resolve({ status: res.statusCode, body, headers: res.headers }); });
      res.on('error', reject);
    });
    const deadline = setTimeout(() => req.destroy(new Error('TL_RESPONSE_DEADLINE')), 1800);
    req.on('socket', socket => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)); });
    req.on('error', error => { clearTimeout(deadline); reject(error); });
    for (const chunk of chunks) req.write(chunk);
    req.end();
  });
}
function safe(response, status, code) {
  let parsed;
  try { parsed = JSON.parse(response.body); } catch { /* Safe observation only. */ }
  const observation = { actualStatus: response.status, expectedStatus: status,
    structuredError: typeof parsed?.error === 'object' && parsed.error !== null,
    matchesExpectedCode: parsed?.error?.code === code, submittedMarkerEchoed: response.body.includes(marker) };
  try {
    assert.equal(response.status, status);
    assert.equal(observation.submittedMarkerEchoed, false);
    assert.equal(parsed?.error?.code, code);
    assert.equal(typeof parsed.error.message, 'string'); assert.equal(typeof parsed.error.retryable, 'boolean');
    assert.match(parsed.error.requestId, /^[0-9a-f]{8}-[0-9a-f-]{27}$/i);
    assert.equal(Object.hasOwn(parsed.error, 'stack'), false);
    return { ...observation, safeRequestId: true };
  } catch (error) { error.safeObservation = observation; throw error; }
}
async function check(name, work) {
  try {
    const observation = await work();
    const healthy = await request('/health', [], {}, 'GET'); assert.equal(healthy.status, 200);
    results.push({ name, status: 'PASS', observation, healthyAfter: true });
  } catch (error) { results.push({ name, status: 'FAIL', code: error.code || 'ASSERTION_OR_TRANSPORT', reason: error.message.split('\n')[0], observation: error.safeObservation }); }
}
let cleanup = false;
try {
  const started = Date.now();
  while (!logs.includes('backend listening')) {
    if (child.exitCode !== null) throw new Error('SERVER_EXITED_BEFORE_READY');
    if (Date.now() - started > 5000) throw new Error('SERVER_STARTUP_DEADLINE');
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  await check('malformed login body retains safe validation response', async () => safe(
    await request('/auth/login', ['{"password":"' + marker + '" BROKEN']), 400, 'VALIDATION_FAILED'));
  await check('known oversized length fails before waiting for body', async () => safe(
    await request('/auth/login', [], { 'content-length': String(maxBytes + 1) }), 413, 'PAYLOAD_TOO_LARGE'));
  await check('chunked oversized login retains413 through handler catch', async () => safe(
    await request('/auth/login', [Buffer.alloc(maxBytes, 32), Buffer.from('x')]), 413, 'PAYLOAD_TOO_LARGE'));
  await check('AI route does not remap malformed body to500 or echo parser text', async () => safe(
    await request('/clients/synthetic-client/ai/summary', ['{"metrics":"' + marker + '" BROKEN']), 400, 'VALIDATION_FAILED'));
  await check('safe server-generated correlation identifiers differ per request', async () => {
    const a = await request('/auth/login', ['{']); const b = await request('/auth/login', ['{']);
    safe(a, 400, 'VALIDATION_FAILED'); safe(b, 400, 'VALIDATION_FAILED');
    assert.notEqual(JSON.parse(a.body).error.requestId, JSON.parse(b.body).error.requestId);
    return { distinct: true };
  });
  await check('submitted credentials and health marker absent from logs', async () => {
    assert.equal(logs.includes(marker), false); return { markerAbsent: true };
  });
} finally {
  for (const socket of sockets) socket.destroy();
  child.kill('SIGTERM');
  const hardStop = setTimeout(() => child.kill('SIGKILL'), 1500);
  await childExit; clearTimeout(hardStop);
  fs.rmSync(temporary, { recursive: true, force: true }); cleanup = !fs.existsSync(temporary);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const record = { timestamp: new Date().toISOString(), root, testedMaxBodyBytes: maxBytes,
    mode: 'explicit disposable demo runtime for transport only; no staging/provider acceptance',
    providerTransportBlocked: true, inheritedCredentials: false, results,
    passed: results.filter(x => x.status === 'PASS').length, failed: results.filter(x => x.status === 'FAIL').length,
    childExited: child.exitCode !== null || child.signalCode !== null, temporaryRemoved: cleanup };
  fs.writeFileSync(output, JSON.stringify(record, null, 2) + '\n'); console.log(JSON.stringify(record, null, 2));
  if (record.failed || !cleanup || !record.childExited) process.exitCode = 1;
}
