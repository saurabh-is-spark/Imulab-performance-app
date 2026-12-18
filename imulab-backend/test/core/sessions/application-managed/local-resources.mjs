import { mkdtempSync, chmodSync, realpathSync, lstatSync, rmSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { fail } from "./policy.mjs";

export function socketDirectory(directory) {
  if (typeof directory !== "string") fail("APPROVAL_INVALID");
  const stat = lstatSync(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink() || stat.uid !== process.getuid() || (stat.mode & 0o777) !== 0o700 ||
      !/^imulab-app-[A-Za-z0-9]+$/.test(relative(realpathSync("/tmp"), realpathSync(directory)))) fail("APPROVAL_INVALID");
  return directory;
}

export function createSocketDirectory() {
  const directory = mkdtempSync(join(realpathSync("/tmp"), "imulab-app-"));
  chmodSync(directory, 0o700);
  return socketDirectory(directory);
}

export function removeSocketDirectory(directory) {
  if (!existsSync(directory)) return;
  socketDirectory(directory);
  rmSync(directory, { recursive: true, force: true });
}

export function budgetedClient(Client, budget, signal) {
  return class extends Client {
    connect(callback) {
      try {
        if (signal.aborted) fail("DEADLINE");
        if (budget.snapshot().connections >= 8) fail("BUDGET_EXHAUSTED");
        budget.take("connections");
      } catch (error) {
        if (callback) { queueMicrotask(() => callback(error)); return; }
        return Promise.reject(error);
      }
      return super.connect(callback);
    }
  };
}
