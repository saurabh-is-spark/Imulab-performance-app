import http from "node:http";
import { mkdirSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { decodeJwt } from "jose";
import { storeFixture } from "./store-fixture.mjs";
import { createApplicationServer } from "../../../src/application.mjs";

export async function httpFixture() {
  const store = await storeFixture();
  const directory = `${store.database.directory}/http`;
  mkdirSync(directory, { mode: 0o700 });
  const servers = new Set();
  const fixture = { store,
    async reset() {
      const input = await store.reset();
      await store.bind(input);
      await store.admin.query(`UPDATE imulab_private.users SET data=$1, revision=revision+1 WHERE environment='synthetic' AND id='principal-a'`,
        [{ id: "principal-a", displayName: "Synthetic A", role: "admin", capabilities: ["admin.all"],
          email: "private@example.invalid", clinicalNote: "SYNTHETIC_PRIVATE_NOTE" }]);
      store.state.provider = (options, json) => json({ id: decodeJwt(options.headers.Authorization.slice(7)).sub, is_anonymous: false });
      return input;
    },
    async open(patch = {}) {
      const server = createApplicationServer({ session: { pool: store.pool, source: store.source, budgets: store.budgets,
        provider: store.provider, runtimeRole: "core04_runtime", ...patch }, allowedOrigins: ["https://synthetic.invalid"] }, { transport: store.transport });
      const socketPath = `${directory}/app-${randomUUID()}.sock`;
      server.listen(socketPath);
      await once(server, "listening");
      servers.add(server);
      return { server, socketPath,
        request({ token, method = "GET", path = "/auth/session", body, headers = {}, ...options } = {}) {
          return new Promise((resolve, reject) => {
            const outgoing = http.request({ socketPath, method, path, agent: false, ...options,
              headers: Array.isArray(headers) ? ["Host", "local", ...headers] : { ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...(body === undefined ? {} : { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) }), ...headers } }, response => {
              const chunks = [];
              response.on("data", chunk => chunks.push(chunk));
              response.on("end", () => {
                const text = Buffer.concat(chunks).toString();
                resolve({ status: response.statusCode, headers: response.headers, text, body: text ? JSON.parse(text) : null });
              });
              response.on("error", reject);
            });
            outgoing.on("error", reject);
            outgoing.end(body);
          });
        },
        async close() {
          if (server.listening) {
            const closing = new Promise(resolve => server.close(resolve));
            server.closeAllConnections();
            await closing;
          }
          servers.delete(server);
          if (existsSync(socketPath)) throw new Error("HTTP socket retained");
        },
      };
    },
    async dispose() {
      for (const server of servers) {
        const closing = new Promise(resolve => server.close(resolve));
        server.closeAllConnections(); await closing;
      }
      await store.database.dispose();
    },
  };
  return fixture;
}
