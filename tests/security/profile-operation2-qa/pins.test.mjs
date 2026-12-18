// QA probe: which files the package really loads, and which guard covers each.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { root } from "../../../imulab-backend/test/core/sessions/application-install/binding-policy.mjs";

const pack = "imulab-backend/test/core/sessions/profile-operation2";
const roots = ["operator.mjs", "worker.mjs", "recovery.mjs", "execute.mjs", "issue-approval.mjs"].map(name => join(root, pack, name));
function closure() {
  const seen = new Set(); const bare = new Map(); const queue = [...roots];
  while (queue.length) {
    const file = queue.pop(); if (seen.has(file)) continue; seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/^\s*(?:import|export)\b[^;'"]*?from\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']/gm)) {
      const name = match[1] ?? match[2];
      if (name.startsWith(".")) queue.push(resolve(dirname(file), name));
      else if (!name.startsWith("node:")) bare.set(relative(root, file), name);
    }
    for (const match of text.matchAll(/new URL\("([^"]+\.(?:sql|json))", import\.meta\.url\)/g)) { const target = resolve(dirname(file), match[1]); if (existsSync(target)) seen.add(target); }
  }
  return { files: [...seen].map(file => relative(root, file)).sort(), bare };
}
const covered = file => file.startsWith(`${pack}/`) ? "packageSha256" :
  file.startsWith("imulab-backend/src/") ? "filesSha256+pins.src" :
  file.startsWith("imulab-backend/test/core/platform-e1/") || file.startsWith("tests/security/platform-e1/") || file.startsWith("imulab-backend/test/core/sessions/application-install/") ? "filesSha256" :
  file.startsWith("imulab-backend/test/core/sessions/profile-operation1/") ? "pins.operation1" : file.startsWith("imulab-backend/test/core/sessions/application-managed/") ? "pins.managed" : "COMMIT_AND_CLEAN_TREE_ONLY";

test("QA-P1: runtime import closure and its coverage", () => {
  const { files, bare } = closure();
  const groups = {};
  for (const file of files) (groups[covered(file)] ??= []).push(file);
  console.log("QA-P1 console-bearing files in closure", files.filter(file => /src\/(server\.mjs|lab\/check\.mjs)$/.test(file)).length);
  console.log("QA-P1 counts", JSON.stringify(Object.fromEntries(Object.entries(groups).map(([key, value]) => [key, value.length]))));
  console.log("QA-P1 outside every digest", JSON.stringify(groups.COMMIT_AND_CLEAN_TREE_ONLY ?? []));
  console.log("QA-P1 bare imports", JSON.stringify([...bare]));
  assert.equal(groups.COMMIT_AND_CLEAN_TREE_ONLY, undefined);
  const ignored = execFileSync("/usr/bin/git", ["-C", root, "check-ignore", "--no-index", "-v", "imulab-backend/test/core/sessions/node_modules/jose/index.js", "imulab-backend/test/node_modules/jose/index.js"], { encoding: "utf8" });
  console.log("QA-P1 shadow locations git ignores", ignored.trim().split("\n").length);
});
