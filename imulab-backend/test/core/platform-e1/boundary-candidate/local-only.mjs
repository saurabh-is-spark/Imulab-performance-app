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
const temporaryRoot = realpathSync(tmpdir());
function deny() {
  networkAttempts.push("denied");
  throw new Error("Only disposable CORE-04 Unix sockets are permitted");
}
net.Socket.prototype.connect = function (...args) {
  const socket = typeof args[0] === "string" ? args[0] : args[0]?.path;
  if (typeof socket !== "string") return deny();
  const relative = path.relative(temporaryRoot, socket);
  if (!/^ic04-[a-zA-Z0-9]+\/sock\/\.s\.PGSQL\.5432$/.test(relative) ||
      (statSync(path.dirname(socket)).mode & 0o777) !== 0o700) return deny();
  return connect.apply(this, args);
};
globalThis.fetch = async () => deny();
http.request = http.get = https.request = https.get = tls.connect = deny;
dgram.Socket.prototype.send = deny;
syncBuiltinESMExports();
