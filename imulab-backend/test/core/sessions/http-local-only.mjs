import net from "node:net";
import http from "node:http";
import https from "node:https";
import tls from "node:tls";
import dgram from "node:dgram";
import { realpathSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { syncBuiltinESMExports } from "node:module";

export const networkAttempts = [];
const connect = net.Socket.prototype.connect;
const listen = net.Server.prototype.listen;
const request = http.request;
const temporaryRoot = realpathSync(tmpdir());
function deny() { networkAttempts.push("denied"); throw new Error("Only disposable SQL and HTTP Unix sockets are permitted"); }
function permitted(socket) {
  if (typeof socket !== "string") return false;
  const relative = path.relative(temporaryRoot, socket);
  return /^ic04-[a-zA-Z0-9]+\/(sock\/\.s\.PGSQL\.5432|http\/app-[a-f0-9-]+\.sock)$/.test(relative) &&
    (statSync(path.dirname(socket)).mode & 0o777) === 0o700;
}
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  if (!permitted(typeof options === "string" ? options : options?.path)) return deny();
  return connect.apply(this, args);
};
net.Server.prototype.listen = function (...args) {
  if (!permitted(typeof args[0] === "string" ? args[0] : args[0]?.path)) return deny();
  return listen.apply(this, args);
};
http.request = function (options, callback) {
  if (!permitted(options?.socketPath)) return deny();
  return request.call(this, options, callback);
};
http.get = function (options, callback) { const outgoing = http.request(options, callback); outgoing.end(); return outgoing; };
globalThis.fetch = async () => deny();
https.request = https.get = tls.connect = deny;
dgram.Socket.prototype.send = deny;
syncBuiltinESMExports();
