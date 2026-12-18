import { bindSessionPool, createSessionRuntime } from "../../../../src/auth/sessionRuntime.mjs";
import { createOperatorBootstrap } from "../../../../src/auth/operatorBootstrap.mjs";
import { createSessionClock } from "../../../../src/auth/sessionClock.mjs";
import { fixed, budgets, providerBudgets, sourceFor, verifySocket, stop } from "./binding-policy.mjs";
import { observeBackend } from "./binding-identity.mjs";
import { unobservedStep } from "./binding-diagnostics.mjs";

export async function proveRestricted(approval, pools, { source = sourceFor(approval), checkSocket = verifySocket, signal, recordConnection = () => {}, step = unobservedStep } = {}) {
  let queries = 0; let providerCalls = 0; let businessCallbacks = 0;
  const wrap = (pool, role) => ({ async connect() {
    const client = await step("ACQUIRE", role === fixed.runtimeRole ? "RUNTIME" : "OPERATOR", () => pool.connect());
    let released = false;
    const release = broken => { if (!released) { released = true; client.removeListener("error", discard); client.release(broken); } };
    const discard = () => release(true);
    client.on("error", discard);
    try {
      await observeBackend(client, approval, role, { checkSocket, recordConnection, step });
    } catch (error) { release(true); throw error; }
    return { connectionParameters: client.connectionParameters, on: (...args) => client.on(...args),
      removeListener: (...args) => client.removeListener(...args), release,
      query(...args) { queries += 1; return client.query(...args); } };
  } });
  const runtimePool = wrap(pools.runtime, fixed.runtimeRole); const operatorPool = wrap(pools.operator, fixed.operatorRole);
  for (const [pool, role] of [[runtimePool, fixed.runtimeRole], [operatorPool, fixed.operatorRole]]) {
    const alias = role === fixed.runtimeRole ? "RUNTIME" : "OPERATOR";
    const client = await step("ROLE_BIND", alias, () => bindSessionPool({ pool, source, role, connectionUser: role, budgets }).connect());
    let broken = false;
    await step("CLOCK", alias, async () => {
      try {
        await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
        await client.query("SET LOCAL statement_timeout='3000ms'; SET LOCAL lock_timeout='3000ms'; SET LOCAL transaction_timeout='15000ms'; SET LOCAL idle_in_transaction_session_timeout='15000ms'");
        const clock = createSessionClock({ client, source, signal });
        const first = await clock.read(); const second = await clock.read();
        if (second < first) stop("PROOF_FAILED");
      } finally {
        try { await client.query("ROLLBACK"); } catch { broken = true; }
        client.release(broken);
        if (broken) stop("PROOF_FAILED");
      }
    });
  }
  let bound;
  try { bound = await step("OPERATOR_BOOTSTRAP", "OPERATOR", () => {
    const bootstrap = createOperatorBootstrap({ pool: operatorPool, source, operatorRole: fixed.operatorRole,
      connectionUser: fixed.operatorRole, budgets });
    return bootstrap.bind({ approvalId: approval.mapping.approvalId, requestId: approval.mapping.requestId, ...(signal ? { signal } : {}) });
  }); }
  catch (error) { stop(error?.code === "COMMIT_OUTCOME_UNKNOWN" ? "COMMIT_OUTCOME_UNKNOWN" : "PROOF_FAILED"); }
  if (bound.subjectId !== fixed.subjectId || bound.role !== "client") stop("PROOF_FAILED");
  const before = queries;
  await step("EMPTY_POLICY", "RUNTIME", async () => {
    const runtime = createSessionRuntime({ pool: runtimePool, source, runtimeRole: fixed.runtimeRole,
      connectionUser: fixed.runtimeRole, budgets, policies: {}, provider: { projectRef: fixed.projectRef, issuer: fixed.issuer,
        jwksUrl: `${fixed.issuer}/.well-known/jwks.json`, publishableKey: approval.configuration.publishableKey, budgets: providerBudgets } },
    { transport: async () => { providerCalls += 1; stop("PROOF_FAILED"); } });
    let denied = false;
    try { await runtime.withTransaction({}, { operation: "unsupported-binding-proof" }, () => { businessCallbacks += 1; }); }
    catch (error) { denied = error?.code === "ACCESS_DENIED" && error.status === 403; }
    if (!denied || queries !== before || providerCalls !== 0 || businessCallbacks !== 0) stop("PROOF_FAILED");
  });
  return { clockRoles: 2, bootstrapBound: true, emptyPolicyDenied: true, providerCalls: 0, businessCallbacks: 0 };
}

export async function proveCredentialDenial(pools, { approval, checkSocket = verifySocket, recordConnection = () => {}, recordDenial = () => {}, step = unobservedStep } = {}) {
  for (const [role, pool] of [[fixed.runtimeRole, pools.runtime], [fixed.operatorRole, pools.operator]]) {
    const alias = role === fixed.runtimeRole ? "RUNTIME" : "OPERATOR";
    await step("DENIAL_ATTEMPT", alias, async () => {
      let acquisition;
      try {
        acquisition = await step("ACQUIRE", alias, async () => {
          try { return { client: await pool.connect() }; }
          catch (error) { if (["28P01", "28000"].includes(error?.code)) return { denied: true }; throw error; }
        });
      } catch { stop("CLEANUP_REQUIRED"); }
      if (acquisition.denied) { recordDenial(role); return; }
      const client = acquisition.client;
      const discard = () => {};
      client.on("error", discard);
      try {
        await observeBackend(client, approval, role, { checkSocket, recordConnection, step });
      } finally { client.removeListener("error", discard); client.release(true); }
      stop("CLEANUP_REQUIRED");
    });
  }
  return { credentialConnectionsDenied: 2 };
}
