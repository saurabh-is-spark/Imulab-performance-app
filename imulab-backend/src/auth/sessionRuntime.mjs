import { createSessionAuthority } from "./sessionAuthority.mjs";
import { createSessionLifecycle } from "./sessionLifecycle.mjs";
import { createSupabaseProvider } from "./supabaseProvider.mjs";
import { RepositoryError } from "../persistence/errors.mjs";

const unavailable = () => Object.assign(new RepositoryError("AUTHENTICATION_UNAVAILABLE"), { status: 503 });
const hookBodySha256 = "52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046";

export function bindSessionPool({ pool, source, role, connectionUser, budgets } = {}) {
  if (typeof pool?.connect !== "function" || !/^[a-z][a-z0-9_]{0,62}$/.test(role ?? "") || !source ||
      !/^[a-z][a-z0-9_-]{0,63}$/.test(source.environment ?? "") || !/^[a-z0-9]{20}$/.test(source.projectRef ?? "") ||
      source.issuer !== `https://${source.projectRef}.supabase.co/auth/v1` || source.hookBodySha256 !== hookBodySha256 ||
      typeof source.host !== "string" || !source.host || typeof source.database !== "string" || !source.database ||
      !Number.isInteger(source.port) || source.port < 1 || source.port > 65535 ||
      !budgets || !["requestMs", "poolMs", "sqlMs"].every(name => Number.isInteger(budgets[name]) && budgets[name] > 0 &&
        budgets[name] <= 2147483647 && budgets[name] <= budgets.requestMs)) throw unavailable();
  if (source.mode === "local-test") {
    if (!source.host.startsWith("/") || !source.host.endsWith("/sock")) throw unavailable();
  } else if (source.mode !== "managed" || !/^[a-z0-9.-]+$/i.test(source.host) ||
      typeof source.ca !== "string" || !source.ca.includes("-----BEGIN CERTIFICATE-----")) throw unavailable();
  const login = connectionUser ?? (source.mode === "local-test" ? role : undefined);
  if (typeof login !== "string" || !login || login.length > 256) throw unavailable();
  const binding = Object.freeze({ ...source });
  return Object.freeze({ async connect() {
    const client = await pool.connect();
    const actual = client.connectionParameters;
    if (!actual || actual.host !== binding.host || actual.port !== binding.port || actual.database !== binding.database ||
        actual.user !== login || binding.mode === "managed" && (actual.ssl?.rejectUnauthorized !== true || actual.ssl.ca !== binding.ca)) {
      client.release(true); throw unavailable();
    }
    let timer; let discarded = false;
    const discard = () => { if (!discarded) { discarded = true; client.release(true); } };
    client.on("error", discard);
    try {
      const result = await Promise.race([client.query("SELECT current_user AS bound_role"), new Promise((resolve, reject) => {
        timer = setTimeout(() => { discard(); reject(unavailable()); }, Math.min(budgets.poolMs, budgets.sqlMs));
      })]);
      if (discarded || result.rowCount !== 1 || result.rows[0].bound_role !== role) throw unavailable();
    } catch { discard(); throw unavailable(); }
    finally { clearTimeout(timer); client.removeListener("error", discard); }
    return client;
  } });
}

export function createSessionRuntime({ pool, source, runtimeRole, connectionUser, provider, budgets, policies } = {}, dependencies = {}) {
  if (!provider || provider.projectRef !== source?.projectRef || provider.issuer !== source?.issuer ||
      !Number.isInteger(budgets?.authMs) || budgets.authMs <= 0 || budgets.authMs > budgets.requestMs ||
      provider.budgets?.requestMs > budgets.authMs || !policies || typeof policies !== "object" || Array.isArray(policies) ||
      !Object.entries(policies).every(([operation, policy]) => /^[a-z][a-z0-9_.:-]{0,63}$/.test(operation) && typeof policy === "function")) throw unavailable();
  const scopedPolicies = Object.freeze({ ...policies });
  const binding = Object.freeze({ ...source });
  const boundedBudgets = Object.freeze({ ...budgets });
  const connection = bindSessionPool({ pool, source: binding, role: runtimeRole, connectionUser, budgets: boundedBudgets });
  const adapter = createSupabaseProvider(provider, dependencies);
  const configuration = { pool: connection, source: binding, budgets: boundedBudgets, ...adapter,
    policy: input => Object.hasOwn(scopedPolicies, input.context.operation) ? scopedPolicies[input.context.operation](input) : false };
  const authority = createSessionAuthority(configuration);
  const lifecycle = createSessionLifecycle(configuration);
  return Object.freeze({ activate: lifecycle.activate, logout: lifecycle.logout,
    withTransaction(request, operation, work) {
      if (!Object.hasOwn(scopedPolicies, operation?.operation)) return Promise.reject(Object.assign(new RepositoryError("ACCESS_DENIED"), { status: 403 }));
      return authority.withTransaction(request, operation, work);
    } });
}
