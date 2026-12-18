export { execFileSync } from "node:child_process";
import { spawn as real } from "node:child_process";
export function spawn(_program, _args, options) {
  const QA = globalThis.__QA;
  return real(process.execPath, [new URL("real-worker.mjs", import.meta.url).pathname], { ...options, ...(QA.child.debug ? { stdio: options.stdio.map((v, i) => i === 2 ? "inherit" : v) } : {}), env: { PATH: "/usr/bin:/bin", QA_CONFIG: JSON.stringify(QA.child) } });
}
