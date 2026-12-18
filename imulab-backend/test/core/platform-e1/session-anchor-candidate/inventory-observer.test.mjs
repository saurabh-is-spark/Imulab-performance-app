import "../../../../../tests/security/platform-e1/offline-review-guard.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, chmodSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claimApproval, prepareInventoryObserver, recordOutcome } from "../approval-ledger.mjs";
import { syntheticFixture } from "../fixture.mjs";
import { runE1Probe } from "../probe.mjs";
import { networkAttempts } from "../../../../../tests/security/platform-e1/offline-review-guard.mjs";

const proof = { approvalRecordSha256: "a".repeat(64), sourceCommit: "b".repeat(40), runId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" };
const filename = `inventory-${proof.approvalRecordSha256}.json`;
const window = { openedAtMs: 1900000000000, scheduledCloseAtMs: 1900000045000 };
function setup(t, claim = true) {
  const parent = mkdtempSync(join(tmpdir(), "imulab-window-offline-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const directory = join(parent, "ledger");
  const claimed = claim ? claimApproval(directory, proof) : (mkdirSync(directory, { mode: 0o700 }), null);
  return { parent, directory, claimed };
}

test("window cue: written at actual entry before wait; fixed schedule and cleanup preserved", async (t) => {
  const { directory } = setup(t);
  const fixture = syntheticFixture("session-anchor");
  const emit = prepareInventoryObserver(directory, proof);
  let seen;
  fixture.inventoryObserver = (cue) => {
    assert.equal(fixture.calls(), 10);
    assert.equal(fixture.residual(), 3);
    assert.equal(Object.isFrozen(cue), true);
    emit(cue);
  };
  const wait = fixture.inventoryWait;
  fixture.inventoryWait = async (duration) => {
    seen = JSON.parse(readFileSync(join(directory, filename), "utf8"));
    assert.equal(seen.openedAtMs, fixture.now());
    assert.equal(seen.scheduledCloseAtMs - seen.openedAtMs, 45000);
    await wait(duration);
  };
  const report = await runE1Probe(fixture);
  assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
  assert.equal(report.inventoryWindow.openedAtMs, seen.openedAtMs);
  assert.equal(report.inventoryWindow.closedAtMs - seen.openedAtMs, 45000);
  assert.equal(report.transportCalls, 16);
  assert.equal(fixture.residual(), 0);
  assert.equal(report.core05Accepted, false);
  assert.equal(report.sessionAnchor.sourceAuthoritative, false);
  assert.equal(report.applicationChanges, null);
  assert.equal(statSync(join(directory, filename)).mode & 0o777, 0o600);
  assert.deepEqual(Object.keys(seen).sort(), ["schemaVersion", "approvalRecordSha256", "sourceCommit", "runId", "openedAtMs", "scheduledCloseAtMs", "use"].sort());
  for (const secret of fixture.secrets) assert.equal(JSON.stringify(seen).includes(secret), false);
  assert.deepEqual(networkAttempts, []);
});

test("window cue: write failure interrupts window but cleans all known sessions", async () => {
  const fixture = syntheticFixture("session-anchor");
  fixture.inventoryObserver = () => { throw new Error("SYNTHETIC_PRIVATE_ERROR"); };
  const report = await runE1Probe(fixture);
  assert.equal(report.status, "BLOCKED");
  assert.equal(report.reason, "INVENTORY_WINDOW_INTERRUPTED");
  assert.equal(report.inventoryWindow.status, "INTERRUPTED");
  assert.equal(fixture.residual(), 0);
  assert.equal(report.transportCalls, 16);
  assert.equal(JSON.stringify(report).includes("SYNTHETIC_PRIVATE_ERROR"), false);
});

test("window cue: ordinary observe mode never writes a cue", async () => {
  const fixture = syntheticFixture();
  fixture.inventoryObserver = () => assert.fail("Unexpected callback");
  const report = await runE1Probe(fixture);
  assert.equal(report.status, "OBSERVED_NOT_ACCEPTED");
  assert.equal(report.inventoryWindow, undefined);
});

test("window cue: missing or mismatched consumed claim blocks readiness", (t) => {
  const { directory } = setup(t, false);
  assert.throws(() => prepareInventoryObserver(directory, proof), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
  claimApproval(directory, proof);
  assert.throws(() => prepareInventoryObserver(directory, { ...proof, sourceCommit: "d".repeat(40) }), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
});

test("window cue: existing outcome or duplicate cue cannot be reused", (t) => {
  const { directory, claimed } = setup(t);
  const emit = prepareInventoryObserver(directory, proof);
  emit(window);
  const original = readFileSync(join(directory, filename), "utf8");
  assert.throws(() => emit(window), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
  assert.equal(readFileSync(join(directory, filename), "utf8"), original);
  assert.throws(() => prepareInventoryObserver(directory, proof), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
  recordOutcome(claimed, { reportSha256: "e".repeat(64), exitCode: 0 });
  assert.throws(() => prepareInventoryObserver(directory, proof), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
});

test("window cue: outcome written after preparation prevents emission", (t) => {
  const { directory, claimed } = setup(t);
  const emit = prepareInventoryObserver(directory, proof);
  recordOutcome(claimed, { reportSha256: "e".repeat(64), exitCode: 0 });
  assert.throws(() => emit(window), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
});

test("window cue: private directory, claim and output links are enforced", (t) => {
  const { directory, parent } = setup(t);
  chmodSync(directory, 0o755);
  assert.throws(() => prepareInventoryObserver(directory, proof), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
  chmodSync(directory, 0o700);
  const emit = prepareInventoryObserver(directory, proof);
  const target = join(parent, "untouched");
  writeFileSync(target, "unchanged");
  symlinkSync(target, join(directory, filename));
  assert.throws(() => emit(window), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
  assert.equal(readFileSync(target, "utf8"), "unchanged");
  const claimPath = join(directory, `approval-${proof.approvalRecordSha256}.json`);
  rmSync(claimPath);
  symlinkSync(target, claimPath);
  assert.throws(() => prepareInventoryObserver(directory, proof), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
});

test("window cue: extra fields, unsafe clocks and altered duration are rejected", (t) => {
  const { directory } = setup(t);
  const emit = prepareInventoryObserver(directory, proof);
  for (const invalid of [{ ...window, token: "PRIVATE" }, { ...window, openedAtMs: -1 },
    { ...window, scheduledCloseAtMs: window.scheduledCloseAtMs + 1 }, { ...window, openedAtMs: "1900000000000" }]) {
    assert.throws(() => emit(invalid), { operatorCode: "INVENTORY_OBSERVER_UNAVAILABLE" });
  }
});
