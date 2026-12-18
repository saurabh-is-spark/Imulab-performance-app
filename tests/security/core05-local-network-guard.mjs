import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import dgram from 'node:dgram';
import { syncBuiltinESMExports } from 'node:module';

export const blockedTransports = [];
for (const key of Object.keys(process.env)) {
  if (/^(PG|DATABASE|SUPABASE|ANTHROPIC|GARMIN|ALDERLEY|IMULAB|EXPO_PUBLIC)/.test(key)) delete process.env[key];
}
function deny() {
  blockedTransports.push('non-fixture transport');
  throw new Error('QA CORE-05 allows only private disposable PostgreSQL Unix sockets');
}
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const socket = typeof options === 'string' ? options : options?.path;
  if (typeof socket !== 'string' || !/\/ic04-[^/]+\/sock\/\.s\.PGSQL\.5432$/.test(socket)) return deny();
  const directory = fs.statSync(path.dirname(socket));
  if (directory.uid !== process.getuid() || (directory.mode & 0o777) !== 0o700 || !fs.statSync(socket).isSocket()) return deny();
  return connect.apply(this, args);
};
globalThis.fetch = async () => deny();
http.request = deny;
http.get = deny;
https.request = deny;
https.get = deny;
tls.connect = deny;
dgram.Socket.prototype.send = deny;
syncBuiltinESMExports();
