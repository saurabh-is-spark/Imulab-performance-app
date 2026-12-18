import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";

globalThis.coreStartupTrace = (event) => {
  fs.appendFileSync(path.resolve("trace.jsonl"), `${JSON.stringify(event)}\n`);
};
globalThis.fetch = async () => { throw new Error("Network is prohibited in CORE tests."); };

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "node:http") {
      return {
        shortCircuit: true,
        url: `data:text/javascript,${encodeURIComponent(`
          export default {
            createServer(handler) {
              return {
                once() {},
                on() {},
                close() {},
                listen(port, host, ready) {
                  globalThis.coreStartupTrace({ event: "listen", port, host });
                  handler({ method: "GET", url: "/health" }, {
                    writeHead(status) { globalThis.coreStartupTrace({ event: "health", status }); },
                    end() {},
                  });
                  ready();
                },
              };
            },
          };
        `)}`,
      };
    }
    if (specifier === "@anthropic-ai/sdk") {
      return {
        shortCircuit: true,
        url: `data:text/javascript,${encodeURIComponent(`
          export default class Anthropic {
            constructor(options) {
              globalThis.coreStartupTrace({ event: "sdk-created", key: options.apiKey });
              this.messages = { create: async () => ({ content: [{ type: "text", text: "Synthetic reply" }] }) };
            }
          }
        `)}`,
      };
    }
    if (context.parentURL?.endsWith("/src/server.mjs") && specifier.startsWith("./") && specifier !== "./env.mjs") {
      globalThis.coreStartupTrace({
        event: "runtime-import", specifier,
        mode: process.env.IMULAB_RUNTIME_MODE,
        key: process.env.ANTHROPIC_API_KEY,
      });
    }
    if (specifier === "./workers/garminQueueWorker.mjs") {
      return {
        shortCircuit: true,
        url: `data:text/javascript,${encodeURIComponent(`
          export function startGarminQueueWorker() {
            globalThis.coreStartupTrace({ event: "worker-start" });
            return () => {};
          }
        `)}`,
      };
    }
    return nextResolve(specifier, context);
  },
});

await import("../../../src/server.mjs");
await new Promise((resolve) => setImmediate(resolve));
if (!process.exitCode) {
  const { getQaAnswer } = await import("../../../src/claudeClient.mjs");
  await getQaAnswer({ clientId: "synthetic-client", question: "Synthetic question" });
}
