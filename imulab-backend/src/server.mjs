import http from "node:http";
import os from "node:os";
import { ConfigurationError, loadDotEnv, readAllowedOrigins, validateEnvironment } from "./env.mjs";

function getLanIpv4Addresses() {
  const networks = os.networkInterfaces();
  const addresses = [];
  for (const entries of Object.values(networks)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal) {
        addresses.push(entry.address);
      }
    }
  }
  return [...new Set(addresses)];
}

async function main() {
  loadDotEnv();
  const { mode, port, host } = validateEnvironment();
  const allowedOrigins = readAllowedOrigins();
  const { createRequestAdmission, createRequestHandler, handleClientError } = await import("./http.mjs");
  const { classifyRequestAdmission, routeRequest } = await import("./router.mjs");
  const { initLabStore } = await import("./lab/seed.mjs");
  const { startGarminQueueWorker } = await import("./workers/garminQueueWorker.mjs");
  initLabStore();

  const admission = createRequestAdmission();
  const server = http.createServer(createRequestHandler(routeRequest, allowedOrigins, {
    admission, classifyRequest: classifyRequestAdmission,
  }));
  server.headersTimeout = 5000;
  server.requestTimeout = 15000;
  server.keepAliveTimeout = 5000;
  server.on("clientError", handleClientError);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  const stopWorker = startGarminQueueWorker();
  server.on("error", () => {
    stopWorker();
    console.error("[IMULAB] Backend server failed.");
    server.close();
    process.exitCode = 1;
  });

  console.log(`[IMULAB] ${mode} backend listening on http://${host}:${port}`);
  if (host === "0.0.0.0" || host === "::") {
    const lanIps = getLanIpv4Addresses();
    if (lanIps.length) {
      console.log("[IMULAB] Reachable LAN URLs for phone testing:");
      for (const ip of lanIps) {
        console.log(`  - http://${ip}:${port}/health`);
      }
    }
  }

  function shutdown(signal) {
    console.log(`[IMULAB] Received ${signal}. Shutting down...`);
    stopWorker();
    server.close(() => process.exit(0));
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error) => {
  const message = error instanceof ConfigurationError ? error.message : "Backend startup failed.";
  console.error(`[IMULAB] ${message}`);
  process.exitCode = 1;
});
