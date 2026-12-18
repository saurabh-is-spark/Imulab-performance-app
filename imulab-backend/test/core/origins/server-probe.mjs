import http from "node:http";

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
globalThis.fetch = async () => { throw new Error("Outbound calls are prohibited in origin tests."); };
await import("../../../src/server.mjs");
