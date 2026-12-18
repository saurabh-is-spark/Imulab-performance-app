import { writeSync } from "node:fs";
import { Socket } from "node:net";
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
import { socketDirectory } from "../application-managed/local-resources.mjs";
import { validate, inspectSource, configuration, fixed, caps, exact, fail, athletes, syntheticProfile } from "./policy.mjs";
import { guardHttps, dispatchBudget, providerLogin } from "./dispatch.mjs";
import { runSchedule } from "./schedule.mjs";
import { snapshot, peekProfile } from "./database.mjs";

export function budgetedClient(Client, budget, signal) {
  return class extends Client {
    connect(callback) {
      try {
        if (signal.aborted) fail("DEADLINE");
        if (budget.snapshot().connections >= caps.childConnections) fail("BUDGET_EXHAUSTED");
        budget.take("connections");
      } catch (error) {
        if (callback) { queueMicrotask(() => callback(error)); return; }
        return Promise.reject(error);
      }
      return super.connect(callback);
    }
  };
}

/** A socket, not a file stream: a file stream's blocking read would keep the process from exiting while the parent holds the pipe open. */
export function watchControlPipe(fd, stop) {
  const control = new Socket({ fd, readable: true, writable: false });
  control.on("data", () => {}); control.on("end", stop); control.on("error", stop);
  return control;
}

export function socketRequest(socketPath, budget, method, path, token, signal, body) {
  budget.take("http");
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(15500)]);
  const payload = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
  return bounded(() => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    const request = http.request({ socketPath, method, path, agent: false, signal: requestSignal,
      headers: { Authorization: `Bearer ${token}`, ...(payload ? { "Content-Type": "application/json", "Content-Length": payload.length } : {}) } }, response => {
      response.on("error", reject);
      response.on("data", chunk => { size += chunk.length; if (size > 16384) response.destroy(); else chunks.push(chunk); });
      response.on("end", () => {
        try {
          if (response.headers["cache-control"] !== "no-store") fail("PROOF_FAILED");
          resolve({ status: response.statusCode, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) });
        } catch (error) { reject(error); }
      });
    }); request.on("error", reject); request.end(payload);
  }), 15500, signal);
}

/** Every runtime connection goes through this, in the run and in the rehearsal. No idle timeout: a pool that reconnects after a quiet gap would use up the connection limit on a slow network. */
export function createRuntimePool({ Pool, Client, options, budget, total, approval, emit, checkSocket, created = new Set(), identities = new Set() }) {
  const BudgetedClient = budgetedClient(Client, budget, total);
  return () => {
    const actual = new Pool({ ...options, idleTimeoutMillis: 0, Client: BudgetedClient });
    actual.on("error", () => {}); created.add(actual);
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
          if (budget.snapshot().sql >= caps.childSql) fail("BUDGET_EXHAUSTED");
          budget.take("sql"); return bounded(() => { if (released) fail("CLEANUP_REQUIRED"); return raw.query(sql, values); }, 3000, total, () => release(true));
        } };
      try {
        await observeBackend(client, approval, fixed.runtimeRole, { ...(checkSocket ? { checkSocket } : {}), recordConnection(identity) {
          const key = `${identity.pid}/${identity.backendStart}`;
          if (!identities.has(key)) {
            if (identities.size >= caps.childConnections) fail("BUDGET_EXHAUSTED");
            identities.add(key); emit(identity);
          }
        } });
        return client;
      } catch (error) { release(true); throw error; }
    }, async end() { if (!actual.ended) await bounded(() => actual.end(), 3000, total); created.delete(actual); } };
  };
}

const validPassword = value => typeof value === "string" && value.length >= 12 && value.length <= 1024;
export function privatePacket(text) {
  let packet; try { packet = JSON.parse(text); } catch { fail("APPROVAL_INVALID"); }
  if (!exact(packet, ["approvalText", "approvalHash", "runtimePassword", "passwordA", "passwordB", "remainingMs", "directory"]) ||
      !/^[A-Za-z0-9_-]{43}$/.test(packet.runtimePassword) || !validPassword(packet.passwordA) || !validPassword(packet.passwordB) ||
      !Number.isInteger(packet.remainingMs) || packet.remainingMs < 16000 || packet.remainingMs > caps.workMs) fail("APPROVAL_INVALID");
  socketDirectory(packet.directory);
  return packet;
}

export async function worker() {
  checkHost();
  const packet = privatePacket(await readPrivateInput(3));
  const approval = validate(packet.approvalText, packet.approvalHash, inspectSource(), Date.now(), 0);
  approval.configuration = configuration();
  const source = sourceFor(approval);
  const budget = dispatchBudget(undefined, packet.remainingMs);
  const restore = guardHttps(budget);
  const total = AbortSignal.timeout(packet.remainingMs);
  // The parent ends this pipe to cancel, or by dying. Either way the child stops work and still logs out.
  const stopWork = new AbortController();
  const control = watchControlPipe(5, () => stopWork.abort());
  const work = AbortSignal.any([stopWork.signal, AbortSignal.timeout(packet.remainingMs - caps.providerCleanupMs)]);
  const { Pool, Client } = requireTools("pg");
  const pools = new Set(); const servers = new Set();
  const directory = packet.directory;
  let receipt;
  const pool = createRuntimePool({ Pool, Client, options: poolOptions(approval, fixed.runtimeRole, packet.runtimePassword), budget, total, approval,
    created: pools, emit: identity => writeSync(4, `${JSON.stringify(identity)}\n`) });
  try {
    const observer = pool();
    const providerConfig = { projectRef: fixed.projectRef, issuer: fixed.issuer, jwksUrl: `${fixed.issuer}/.well-known/jwks.json`,
      publishableKey: approval.configuration.publishableKey, budgets: approval.configuration.providerBudgets };
    const provider = createSupabaseProvider(providerConfig);
    let sequence = 0;
    const passwords = { a: packet.passwordA, b: packet.passwordB };
    const evidence = await runSchedule({
      a: { subjectId: athletes.a.subjectId, externalSubject: athletes.a.externalSubject, baseVersion: approval.baseline.a.profileRevision, profile: syntheticProfile("A", approval.runId) },
      b: { subjectId: athletes.b.subjectId, externalSubject: athletes.b.externalSubject, baseVersion: approval.baseline.b.profileRevision, profile: syntheticProfile("B", approval.runId) },
      async login(key, signal) { const password = passwords[key]; passwords[key] = undefined; return providerLogin(approval.configuration, athletes[key], password, signal); },
      async verify(subjectId, token, signal) {
        const time = await snapshot(observer, source, subjectId, "00000000-0000-0000-0000-000000000000", signal);
        return provider.verify(token, { nowMs: time.now, issuer: fixed.issuer, signal });
      },
      sample: (subjectId, sessionId, signal) => snapshot(observer, source, subjectId, sessionId, signal),
      peek: (principalId, recordId) => peekProfile(observer, source, principalId, recordId),
      signOut: (token, signal) => provider.provider.signOut(token, { signal }),
      providerCheck: (token, signal) => provider.provider.check(token, { signal }),
      async open() {
        const applicationPool = pool();
        const server = createApplicationServer({ session: { pool: applicationPool, source, runtimeRole: fixed.runtimeRole,
          connectionUser: fixed.runtimeRole, budgets: approval.configuration.budgets, provider: providerConfig, profile: { collection: "athleteProfiles" } } });
        servers.add(server);
        const socketPath = join(directory, `${++sequence}.sock`);
        server.listen(socketPath); await once(server, "listening");
        return {
          request: (method, path, token, signal, body) => socketRequest(socketPath, budget, method, path, token, signal, body),
          async close() {
            const stopped = new Promise(resolve => server.close(resolve)); server.closeAllConnections();
            await bounded(() => stopped, 3000, total); servers.delete(server); await applicationPool.end();
          },
        };
      },
    }, work, total);
    await observer.end();
    receipt = { schemaVersion: "profile-operation2-child-v1", evidence, dispatch: budget.snapshot(), poolsClosed: pools.size === 0 && servers.size === 0 };
  } finally {
    for (const server of servers) { server.close(); server.closeAllConnections(); }
    for (const actual of pools) if (!actual.ended) await bounded(() => actual.end(), 1000, total).catch(() => {});
    packet.runtimePassword = packet.passwordA = packet.passwordB = undefined;
    control.destroy();
    restore();
  }
  const text = JSON.stringify(receipt);
  if (Buffer.byteLength(text) > 12000) fail("CHILD_FAILED");
  writeSync(1, `${text}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await worker(); process.exit(0); } catch { writeSync(1, '{"status":"FAILED_RECONCILE"}\n'); process.exit(2); }
}
