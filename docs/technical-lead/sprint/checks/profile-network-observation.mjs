// Credential-free observation only. Does not send a PostgreSQL startup/auth packet.
import net from 'node:net';
import tls from 'node:tls';
import dns from 'node:dns';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { fileURLToPath } from 'node:url';
// Credential-free network observation for the profile milestone: a copy of EH-001-tls-probe-20261029.mjs that reads its pinned CA from this repository, not the original Codex checkout.
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const host = 'db.rmypuzdijophgopiyixy.supabase.co';
const hash = value => createHash('sha256').update(value).digest('hex');
const nodeHash = hash(readFileSync(process.execPath));
if (nodeHash !== 'aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287') throw new Error('NODE_PIN_MISMATCH');
const ca = JSON.parse(readFileSync(`${root}/docs/technical-lead/sprint/evidence/core05-application-staging/direct-approval-20261012.json`, 'utf8')).configuration.caPem;
const caHash = hash(ca);
if (caHash !== '700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7') throw new Error('CA_PIN_MISMATCH');
const started = performance.now();
const report = { observedAtUtc: new Date().toISOString(), host, port: 5432,
  executionContext: 'Run by the user from their own Terminal',
  environmentKeyNames: Object.keys(process.env).sort(), nodeVersion: process.version, nodeSha256: nodeHash,
  caSha256: caHash, timeoutMs: 5000, connectionAttempts: 0, lookupInvocations: 0,
  authenticationAttempts: 0, startupPacketsSent: 0, sqlQueries: 0, sslRequestBytes: 0, stage: 'LOOKUP' };
let socket, secure, completed = false;
function finish(status, errorCode = null) {
  if (completed) return;
  completed = true;
  clearTimeout(timer);
  secure?.destroy(); socket?.destroy();
  Object.assign(report, { status, errorCode, elapsedMs: Math.round(performance.now() - started),
    socketDestroyed: Boolean(socket?.destroyed), tlsSocketDestroyed: secure ? secure.destroyed : null });
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}
const error = value => finish('FAILED', /^[A-Z0-9_]{1,80}$/.test(value?.code ?? '') ? value.code : 'CONNECTION_FAILED');
const timer = setTimeout(() => finish('FAILED', 'TIMEOUT'), 5000);
socket = net.connect({ host, port: 5432, lookup(name, options, callback) {
  report.lookupOptions = options;
  // Pinned Node dns.lookup defaults an omitted family to 0; net.connect omits it.
  if (name !== host || (options.family ?? 0) !== 0 || options.hints !== dns.ADDRCONFIG || options.all !== true || report.lookupInvocations) {
    callback(Object.assign(new Error('Lookup configuration mismatch.'), { code: 'LOOKUP_OPTIONS_MISMATCH' })); return;
  }
  report.lookupInvocations++;
  dns.lookup(name, options, callback);
} });
socket.on('connectionAttempt', () => { report.connectionAttempts++; report.stage = 'TCP_CONNECT'; });
socket.on('error', error);
socket.once('connect', () => {
  report.family = socket.remoteFamily;
  report.stage = 'SSL_NEGOTIATION';
  const request = Buffer.alloc(8); request.writeInt32BE(8, 0); request.writeInt32BE(80877103, 4);
  report.sslRequestBytes = 8; socket.write(request);
  socket.once('data', data => {
    if (data.length !== 1 || data[0] !== 83) { finish('FAILED', 'SSL_NEGOTIATION_FAILED'); return; }
    report.stage = 'TLS_VERIFY';
    secure = tls.connect({ socket, servername: host, ca, rejectUnauthorized: true, minVersion: 'TLSv1.2' });
    secure.on('error', error);
    secure.once('secureConnect', () => {
      report.authorized = secure.authorized;
      report.protocol = secure.getProtocol();
      report.peerCertificateSha256 = secure.getPeerCertificate().fingerprint256;
      finish(secure.authorized ? 'PASSED' : 'FAILED', secure.authorized ? null : 'TLS_AUTHORIZATION_FAILED');
    });
  });
});
