import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import test from 'node:test';
import { networkAttempts, seedSynthetic } from '../security/harness.mjs';

test('fixture store is temporary and outbound transports fail before a connection', async () => {
  seedSynthetic();
  assert.ok(path.resolve(process.env.IMULAB_LAB_DB_PATH).startsWith(path.resolve(os.tmpdir()) + path.sep));
  assert.ok(fs.existsSync(process.env.IMULAB_LAB_DB_PATH));
  assert.throws(() => http.get('http://qa.invalid'), /QA outbound network prohibited/);
  assert.throws(() => https.get('https://qa.invalid'), /QA outbound network prohibited/);
  assert.throws(() => net.connect(443, 'qa.invalid'), /QA outbound network prohibited/);
  await assert.rejects(fetch('https://qa.invalid'), /QA outbound network prohibited/);
  assert.equal(networkAttempts.length, 4);
});
