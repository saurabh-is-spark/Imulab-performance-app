import { writeSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { once } from "node:events";
import http from "node:http";
import { createApplicationServer } from "../../../../src/application.mjs";
import { createSupabaseProvider } from "../../../../src/auth/supabaseProvider.mjs";
import { readPrivateInput } from "../../platform-e1/private-input.mjs";
import { checkHost } from "../../platform-e1/launcher.mjs";
import { requireTools, poolOptions, sourceFor } from "../application-install/binding-policy.mjs";
import { bounded } from "../application-install/application-binding.mjs";
import { observeBackend } from "../application-install/binding-identity.mjs";
import { validate, inspectSource, configuration, fixed, caps, exact, fail } from "./policy.mjs";
import { guardHttps, dispatchBudget, providerLogin } from "./dispatch.mjs";
import { runSchedule } from "./schedule.mjs";
import { snapshot } from "./database.mjs";
import { socketDirectory, budgetedClient } from "./local-resources.mjs";

export function privatePacket(text) {
  let packet; try { packet = JSON.parse(text); } catch { fail("APPROVAL_INVALID"); }
  if (!exact(packet, ["approvalText", "approvalHash", "runtimePassword", "passwordA", "remainingMs", "directory"]) ||
      !/^[A-Za-z0-9_-]{43}$/.test(packet.runtimePassword) || typeof packet.passwordA !== "string" ||
      packet.passwordA.length < 12 || packet.passwordA.length > 1024 ||
      !Number.isInteger(packet.remainingMs) || packet.remainingMs < 16000 || packet.remainingMs > caps.workMs) fail("APPROVAL_INVALID");
  socketDirectory(packet.directory);
  return packet;
}

export async function worker() {
  checkHost();
  const packet = privatePacket(await readPrivateInput(3));
  const approval = validate(packet.approvalText, packet.approvalHash, inspectSource());
  approval.configuration = configuration();
  const source = sourceFor(approval);
  const budget = dispatchBudget(undefined, packet.remainingMs);
  const restore = guardHttps(budget);
  const total = AbortSignal.timeout(packet.remainingMs);
  const work = AbortSignal.timeout(packet.remainingMs - caps.providerCleanupMs);
  const { Pool, Client } = requireTools("pg");
  const pools = new Set(); const identities = new Set(); const servers = new Set();
  const BudgetedClient = budgetedClient(Client, budget, total);
  const directory = packet.directory;
  let receipt;
  const pool = () => {
    const actual = new Pool({ ...poolOptions(approval, fixed.runtimeRole, packet.runtimePassword), Client: BudgetedClient });
    actual.on("error", () => {}); pools.add(actual);
    return { async connect() {
      const pending = actual.connect();
      let raw;
      try { raw = await bounded(() => pending, 5000, total); }
      catch (error) { pending.then(client => client.release(true), () => {}); throw error; }
      let released = false;
      const release = broken => { if (!released) { released = true; raw.release(broken); } };
      const client = { get connectionParameters() { return raw.connectionParameters; }, connection: raw.connection,
        on: (...args) => raw.on(...args), removeListener: (...args) => raw.removeListener(...args), release,
        query(sql, values) {
          if (budget.snapshot().sql >= 520) fail("BUDGET_EXHAUSTED");
          budget.take("sql"); return bounded(() => { if (released) fail("CLEANUP_REQUIRED"); return raw.query(sql, values); }, 3000, total, () => release(true));
        } };
      try {
        await observeBackend(client, approval, fixed.runtimeRole, { recordConnection(identity) {
          const key = `${identity.pid}/${identity.backendStart}`;
          if (!identities.has(key)) {
            if (identities.size >= 8) fail("BUDGET_EXHAUSTED");
            identities.add(key); writeSync(4, `${JSON.stringify(identity)}\n`);
          }
        } });
        return client;
      } catch (error) { release(true); throw error; }
    }, async end() { if (!actual.ended) await bounded(() => actual.end(), 3000, total); pools.delete(actual); } };
  };
  try {
    const observer = pool();
    const providerConfig = { projectRef: fixed.projectRef, issuer: fixed.issuer, jwksUrl: `${fixed.issuer}/.well-known/jwks.json`,
      publishableKey: approval.configuration.publishableKey, budgets: approval.configuration.providerBudgets };
    const provider = createSupabaseProvider(providerConfig);
    let sequence = 0;
    const evidence = await runSchedule({
      subjectId: fixed.subjectId, externalSubject: fixed.externalSubject,
      login: signal => providerLogin(approval.configuration, packet.passwordA, signal),
      async verify(token, signal) {
        const time = await snapshot(observer, source, "00000000-0000-0000-0000-000000000000", fixed.subjectId, signal);
        return provider.verify(token, { nowMs: time.now, issuer: fixed.issuer, signal });
      },
      sample: (sessionId, signal) => snapshot(observer, source, sessionId, fixed.subjectId, signal),
      signOut: (token, signal) => provider.provider.signOut(token, { signal }),
      providerCheck: (token, signal) => provider.provider.check(token, { signal }),
      async open() {
        const applicationPool = pool();
        const server = createApplicationServer({ session: { pool: applicationPool, source, runtimeRole: fixed.runtimeRole,
          connectionUser: fixed.runtimeRole, budgets: approval.configuration.budgets, provider: providerConfig } });
        servers.add(server);
        const socketPath = join(directory, `${++sequence}.sock`);
        server.listen(socketPath); await once(server, "listening");
        return {
          request(method, path, token, signal) {
            budget.take("http");
            const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(15500)]);
            return bounded(() => new Promise((resolve, reject) => {
              let size = 0; const chunks = [];
              const request = http.request({ socketPath, method, path, agent: false, signal: requestSignal,
                headers: { Authorization: `Bearer ${token}` } }, response => {
                response.on("error", reject);
                response.on("data", chunk => { size += chunk.length; if (size > 4096) response.destroy(); else chunks.push(chunk); });
                response.on("end", () => {
                  try {
                    if (response.headers["cache-control"] !== "no-store") fail("PROOF_FAILED");
                    resolve({ status: response.statusCode, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) });
                  } catch (error) { reject(error); }
                });
              }); request.on("error", reject); request.end();
            }), 15500, signal);
          },
          async close() {
            const stopped = new Promise(resolve => server.close(resolve)); server.closeAllConnections();
            await bounded(() => stopped, 3000, total); servers.delete(server); await applicationPool.end();
          },
        };
      },
    }, work, total);
    await observer.end();
    receipt = { schemaVersion: "core-application-managed-child-v1", evidence, dispatch: budget.snapshot(), poolsClosed: pools.size === 0 && servers.size === 0 };
  } finally {
    for (const server of servers) { server.close(); server.closeAllConnections(); }
    for (const actual of pools) if (!actual.ended) await bounded(() => actual.end(), 1000, total).catch(() => {});
    packet.runtimePassword = packet.passwordA = undefined;
    restore();
  }
  const text = JSON.stringify(receipt);
  if (Buffer.byteLength(text) > 12000) fail("CHILD_FAILED");
  writeSync(1, `${text}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await worker(); } catch { writeSync(1, '{"status":"FAILED_RECONCILE"}\n'); process.exitCode = 2; }
}
