import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import { syncBuiltinESMExports } from 'node:module';

export const networkAttempts = [];
function denied() {
  networkAttempts.push('outbound transport');
  throw new Error('QA outbound network prohibited');
}

globalThis.fetch = async () => denied();
http.request = denied;
http.get = denied;
https.request = denied;
https.get = denied;
net.Socket.prototype.connect = denied;
tls.connect = denied;
dgram.Socket.prototype.send = denied;
syncBuiltinESMExports();
