import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import dgram from 'node:dgram';
import { syncBuiltinESMExports } from 'node:module';

export const networkAttempts = [];
function deny() {
  networkAttempts.push('blocked-network-attempt');
  throw new Error('QA E1 review permits injected in-memory transports only');
}
globalThis.fetch = async () => deny();
net.Socket.prototype.connect = deny;
http.request = deny;
http.get = deny;
https.request = deny;
https.get = deny;
tls.connect = deny;
dgram.Socket.prototype.send = deny;
syncBuiltinESMExports();
