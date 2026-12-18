// Module hooks so the real execute() runs against disposable PostgreSQL: it swaps the host and TLS in binding-policy, the staging digests in policy, and the spawned program. Probes only.
const shim = name => new URL(name, import.meta.url).href;
export async function resolve(specifier, context, next) {
  if (specifier === "node:child_process" && context.parentURL?.endsWith("/profile-operation2/execute.mjs")) return { url: shim("shim-child.mjs"), shortCircuit: true };
  const result = await next(specifier, context);
  if (result.url.endsWith("/application-install/binding-policy.mjs")) return { url: shim("shim-binding.mjs"), shortCircuit: true };
  if (result.url.endsWith("/profile-operation2/policy.mjs")) return { url: shim("shim-policy.mjs"), shortCircuit: true };
  return result;
}
