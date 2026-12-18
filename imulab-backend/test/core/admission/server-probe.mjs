import http from "node:http";
import { registerHooks } from "node:module";

const createServer = http.createServer;
http.createServer = (...args) => {
  const server = createServer(...args);
  const listen = server.listen;
  server.listen = (port, host, ready) => listen.call(server, 0, "127.0.0.1", () => {
    process.send({ port: server.address().port });
    ready();
  });
  return server;
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@anthropic-ai/sdk") throw new Error("SDK_FORBIDDEN");
    return nextResolve(specifier, context);
  },
});
globalThis.fetch = async () => { throw new Error("External calls are prohibited in admission tests."); };
await import("../../../src/server.mjs");
