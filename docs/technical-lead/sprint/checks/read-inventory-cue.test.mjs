import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readInventoryCue } from "./read-inventory-cue.mjs";

const proof = { approvalRecordSha256: "a".repeat(64), sourceCommit: "b".repeat(40), runId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" };
const cue = { schemaVersion: "core-e1-inventory-window-cue-v1", ...proof, openedAtMs: 1000, scheduledCloseAtMs: 46000, use: "COORDINATION_ONLY_NOT_PROVIDER_EVIDENCE" };
function setup(t) {
  const directory = mkdtempSync(join(tmpdir(), "imulab-cue-reader-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return { directory, path: join(directory, `inventory-${proof.approvalRecordSha256}.json`) };
}
test("reader: file existence or incomplete write never signals an open window", (t) => {
  const { directory, path } = setup(t);
  assert.equal(readInventoryCue(directory, proof, 2000).state, "WAITING");
  for (const bytes of ["", '{"schemaVersion":', JSON.stringify(cue)]) {
    writeFileSync(path, bytes, { mode: 0o600 });
    assert.equal(readInventoryCue(directory, proof, 2000).state, "WAITING_FOR_COMPLETE_WRITE");
  }
  writeFileSync(path, JSON.stringify(cue) + "\n");
  assert.equal(readInventoryCue(directory, proof, 2000).remainingMs, 44000);
});
test("reader: malformed, extra-field, mismatched and expired cues stop", (t) => {
  const { directory, path } = setup(t);
  for (const bad of [null, { ...cue, rawToken: "PRIVATE" }, { ...cue, sourceCommit: "d".repeat(40) }, { ...cue, scheduledCloseAtMs: 47000 }]) {
    writeFileSync(path, JSON.stringify(bad) + "\n", { mode: 0o600 });
    assert.equal(readInventoryCue(directory, proof, 2000).state, "STOP");
  }
  writeFileSync(path, JSON.stringify(cue) + "\n");
  for (const time of [999, 46000, 47000]) assert.equal(readInventoryCue(directory, proof, time).reason, "WINDOW_NOT_CURRENT");
});
test("reader: completed attempt stops even when its cue time is current", (t) => {
  const { directory, path } = setup(t);
  writeFileSync(path, JSON.stringify(cue) + "\n", { mode: 0o600 });
  writeFileSync(join(directory, `outcome-${proof.approvalRecordSha256}.json`), "{}", { mode: 0o600 });
  assert.equal(readInventoryCue(directory, proof, 2000).reason, "ATTEMPT_FINISHED");
});
test("reader: symlinks and readable-by-others files cannot signal readiness", (t) => {
  const { directory, path } = setup(t);
  const target = join(directory, "target");
  writeFileSync(target, JSON.stringify(cue) + "\n", { mode: 0o600 });
  symlinkSync(target, path);
  assert.equal(readInventoryCue(directory, proof, 2000).state, "STOP");
  rmSync(path);
  writeFileSync(path, JSON.stringify(cue) + "\n", { mode: 0o644 });
  assert.equal(readInventoryCue(directory, proof, 2000).reason, "UNSAFE_CUE");
});
