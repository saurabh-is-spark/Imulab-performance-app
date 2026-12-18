import "../../../../tests/security/platform-e1/offline-review-guard.mjs";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { syncBuiltinESMExports } from "node:module";
import { networkAttempts } from "../../../../tests/security/platform-e1/offline-review-guard.mjs";
import { claimApproval, recordOutcome } from "./approval-ledger.mjs";
import { approvedFixtureIdentities, checkHost, deliverOperator, readApprovalBundle } from "./launcher.mjs";
import { manifest } from "./probe.mjs";
import { identityDigest, projectRef, runtimeFiles, sha256, validCredentials, validPassword, validPublishableKey, validateOperatorBundle } from "./operator-policy.mjs";
import { readTerminalCredentials } from "./terminal-input.mjs";

const marker = "SYNTHETIC_LAUNCHER_SECRET_MARKER";
const nodeDigest = sha256(readFileSync(process.execPath));
const launchPath = fileURLToPath(new URL("./launch.sh", import.meta.url));
const proof = { runId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", approvalRecordSha256: "b".repeat(64), sourceCommit: "c".repeat(40) };
const identityA = { email: "e1-athlete-a-20261010-v2@imulab.invalid", expectedSub: "d9cba130-64e3-4a90-87c1-70a362e0b3d6" };
const identityB = { email: "e1-athlete-b-20261010-v2@imulab.invalid", expectedSub: "df80f9df-efc7-4500-99af-b558ce200f65" };
const temporary = (context) => {
  const directory = mkdtempSync(join(tmpdir(), "e1-launcher-offline-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
};
const blocked = (action, reason) => assert.throws(action, (error) => error.operatorCode === reason);

test("prompt predicates preserve existing private-binding formats and boundaries", () => {
  const credentials = { publishableKey: "sb_publishable_SYNTHETIC_KEY", identityA: { ...identityA, password: marker }, identityB: { ...identityB, password: marker } };
  for (const [key, accepted] of [
    ["sb_publishable_" + "a".repeat(8), true], ["sb_publishable_" + "_-a".repeat(170) + "aa", true],
    ["sb_publishable_" + "a".repeat(7), false], ["sb_publishable_" + "a".repeat(513), false],
    [" sb_publishable_SYNTHETIC_KEY", false], ["sb_publishable_SYNTHETIC_KEY ", false],
    ["sb_secret_SYNTHETIC_KEY", false], ["sb_publishable_SYNTHÉTIC_KEY", false], [null, false],
  ]) {
    assert.equal(validPublishableKey(key), accepted);
    assert.equal(validCredentials({ ...credentials, publishableKey: key }), accepted);
  }
  for (const [password, accepted] of [["p".repeat(11), false], ["p".repeat(12), true], ["p".repeat(1024), true], ["p".repeat(1025), false], [null, false], ["synthetic é pass", true]]) {
    assert.equal(validPassword(password), accepted);
    for (const alias of ["identityA", "identityB"]) assert.equal(validCredentials({ ...credentials, [alias]: { ...credentials[alias], password } }), accepted);
  }
});

test("bootstrap pins Node before execution, clears preload/debug environment, and lowers both core limits", (context) => {
  const directory = temporary(context);
  const sentinel = join(directory, "preload-ran");
  const preload = join(directory, "preload.cjs");
  writeFileSync(preload, `require('node:fs').writeFileSync(${JSON.stringify(sentinel)}, 'UNSAFE');`);
  const child = spawnSync("/bin/sh", [launchPath, process.execPath, nodeDigest, "--check-host"], { encoding: "utf8",
    env: { PATH: "/untrusted/path", NODE_OPTIONS: `--require ${preload}`, NODE_DEBUG: "*", NODE_DEBUG_NATIVE: "*", HOME: directory,
      E1_SECRET: marker, HTTP_PROXY: "http://not-used.invalid", NODE_TLS_REJECT_UNAUTHORIZED: "0", PERL5OPT: "invalid" } });
  assert.equal(child.status, 0, child.stdout + child.stderr);
  assert.deepEqual(JSON.parse(child.stdout), { schemaVersion: "core-e1-launcher-host-v1", startup: "CLEAN", coreDumps: "HARD_AND_SOFT_DISABLED", managedCalls: 0 });
  assert.equal(child.stderr, "");
  assert.equal(existsSync(sentinel), false);
  assert.equal((child.stdout + child.stderr).includes(marker), false);
  const badPin = spawnSync("/bin/sh", [launchPath, process.execPath, "0".repeat(64), "--check-host"], { encoding: "utf8" });
  assert.equal(badPin.status, 2);
  assert.match(badPin.stderr, /NODE_DIGEST_MISMATCH/);
  const fakeNode = join(directory, "not-node");
  writeFileSync(fakeNode, `#!/bin/sh\nprintf unsafe > '${sentinel}'\n`, { mode: 0o700 });
  const fake = spawnSync("/bin/sh", [launchPath, fakeNode, nodeDigest, "--check-host"], { encoding: "utf8" });
  assert.equal(fake.status, 2);
  assert.equal(existsSync(sentinel), false);
  blocked(() => checkHost(), "CLEAN_STARTUP_REQUIRED");
});

test("non-secret bundle files are bounded, owned, regular, non-symlink and non-writable by others", (context) => {
  const directory = temporary(context);
  const location = join(directory, "bundle.json");
  writeFileSync(location, "{}", { mode: 0o600 });
  assert.equal(readApprovalBundle(location), "{}");
  const link = join(directory, "bundle-link"); symlinkSync(location, link);
  blocked(() => readApprovalBundle(link), "BUNDLE_FILE_INVALID");
  blocked(() => readApprovalBundle(directory), "BUNDLE_FILE_INVALID");
  blocked(() => readApprovalBundle("relative.json"), "BUNDLE_FILE_REQUIRED");
  chmodSync(location, 0o666);
  blocked(() => readApprovalBundle(location), "BUNDLE_FILE_INVALID");
  chmodSync(location, 0o600); writeFileSync(location, "x".repeat(65537));
  blocked(() => readApprovalBundle(location), "BUNDLE_FILE_INVALID");
});

function bundleFixture(actualSource) {
  const now = Date.now();
  const source = actualSource ?? { sourceCommit: proof.sourceCommit, ...manifest(), files: Object.fromEntries(runtimeFiles.map((name) => [name, "d".repeat(64)])),
    nodeVersion: process.version, nodeExecutableSha256: nodeDigest };
  const identities = { A: identityDigest(identityA), B: identityDigest(identityB) };
  const common = { projectRef, observedAtMs: now, evidenceSha256: "e".repeat(64) };
  const preflight = JSON.stringify({ ...common, schemaVersion: "core-e1-preflight-receipt-v1", signup: "disabled", dataApi: "disabled", emailHook: "enabled-constant-denial" });
  const receipts = { preflight,
    noEmail: JSON.stringify({ ...common, schemaVersion: "core-e1-no-email-receipt-v1", operation: "synthetic-email-canary", outcome: "denied-no-delivery", deliveryCount: 0, preflightSha256: sha256(preflight) }),
    inventoryBefore: JSON.stringify({ ...common, schemaVersion: "core-e1-inventory-before-v1", identities: Object.fromEntries(["A", "B"].map((alias) =>
      [alias, { identitySha256: identities[alias], classification: "dedicated-synthetic", activeSessionCount: 0 }])) }),
  };
  const approval = JSON.stringify({ schemaVersion: "core-e1-operator-approval-v1", runId: proof.runId, projectRef, mode: "observe",
    issuedAtMs: now, expiresAtMs: now + 900000, source, identities, receipts: Object.fromEntries(Object.entries(receipts).map(([name, value]) => [name, sha256(value)])),
    cleanup: "separate-operator-inventory-required" });
  return { source, bundle: { approval, receipts }, pin: sha256(approval), now };
}

test("receipt validation happens without credentials; files cannot sneak credentials into the launcher", () => {
  const fixture = bundleFixture();
  const checked = validateOperatorBundle(JSON.stringify(fixture.bundle), fixture.pin, fixture.source, fixture.now);
  assert.equal(checked.approval.runId, proof.runId);
  const injected = { ...fixture.bundle, credentials: { password: marker } };
  blocked(() => validateOperatorBundle(JSON.stringify(injected), fixture.pin, fixture.source, fixture.now), "APPROVAL_BINDING_MISMATCH");
  for (const name of ["preflight", "noEmail", "inventoryBefore"]) {
    const missing = structuredClone(fixture.bundle); delete missing.receipts[name];
    blocked(() => validateOperatorBundle(JSON.stringify(missing), fixture.pin, fixture.source, fixture.now), "RECEIPTS_REQUIRED");
  }
  const altered = structuredClone(fixture.bundle); altered.receipts.noEmail += " ";
  blocked(() => validateOperatorBundle(JSON.stringify(altered), fixture.pin, fixture.source, fixture.now), "RECEIPT_BINDING_MISMATCH");
});

test("fixed fixture digests reject swapped or altered identities before private entry", () => {
  const identities = { A: identityDigest(identityA), B: identityDigest(identityB) };
  assert.deepEqual(approvedFixtureIdentities({ identities }), { A: identityA, B: identityB });
  assert.equal(Object.isFrozen(approvedFixtureIdentities({ identities }).A), true);
  for (const wrong of [undefined, {}, { A: identities.B, B: identities.A },
    { ...identities, A: identityDigest({ ...identityA, email: "different@example.invalid" }) },
    { ...identities, B: identityDigest({ ...identityB, expectedSub: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }) }]) {
    blocked(() => approvedFixtureIdentities({ identities: wrong }), "FIXTURE_ALLOWLIST_MISMATCH");
  }
});

test("committed launcher rejects missing receipts and non-TTY execution before any credential/ledger access", (context) => {
  const args = [launchPath, process.execPath, nodeDigest];
  const manifestResult = spawnSync("/bin/sh", [...args, "--manifest"], { encoding: "utf8" });
  if (manifestResult.status !== 0) {
    assert.equal(JSON.parse(manifestResult.stdout).reason, "SOURCE_NOT_COMMITTED");
    context.diagnostic("Pre-commit source gate verified; receipt/TTY checks execute after source commit.");
    return;
  }
  const fixture = bundleFixture(JSON.parse(manifestResult.stdout).source);
  const location = join(temporary(context), "bundle.json");
  const complete = JSON.stringify(fixture.bundle);
  delete fixture.bundle.receipts.noEmail;
  writeFileSync(location, JSON.stringify(fixture.bundle), { mode: 0o600 });
  const command = [...args, "--approval-bundle", location, "--approval-sha256", fixture.pin];
  const missing = spawnSync("/bin/sh", command, { encoding: "utf8" });
  assert.equal(missing.status, 2);
  assert.equal(JSON.parse(missing.stdout).reason, "RECEIPTS_REQUIRED");
  assert.equal(JSON.parse(missing.stdout).managedCalls, 0);
  writeFileSync(location, complete);
  const noTerminal = spawnSync("/bin/sh", command, { encoding: "utf8" });
  assert.equal(noTerminal.status, 2);
  assert.equal(JSON.parse(noTerminal.stdout).reason, "LOCAL_TERMINAL_REQUIRED");
  assert.equal(JSON.parse(noTerminal.stdout).managedCalls, 0);
  const mismatch = JSON.parse(complete);
  const approval = JSON.parse(mismatch.approval);
  approval.identities.A = identityDigest({ ...identityA, email: "different@example.invalid" });
  const inventory = JSON.parse(mismatch.receipts.inventoryBefore);
  inventory.identities.A.identitySha256 = approval.identities.A;
  mismatch.receipts.inventoryBefore = JSON.stringify(inventory);
  approval.receipts.inventoryBefore = sha256(mismatch.receipts.inventoryBefore);
  mismatch.approval = JSON.stringify(approval);
  writeFileSync(location, JSON.stringify(mismatch));
  const wrongFixture = spawnSync("/bin/sh", [...args, "--approval-bundle", location, "--approval-sha256", sha256(mismatch.approval)], { encoding: "utf8" });
  assert.equal(wrongFixture.status, 2);
  assert.equal(JSON.parse(wrongFixture.stdout).reason, "FIXTURE_ALLOWLIST_MISMATCH");
  assert.equal(JSON.parse(wrongFixture.stdout).managedCalls, 0);
  assert.equal((wrongFixture.stdout + wrongFixture.stderr).includes("(hidden):"), false);
  assert.match(wrongFixture.stderr, /PRIVATE ENTRY CLOSED\. Do not type or paste anything else/);
});

test("durable one-use ledger keeps only digests/aliases and never releases a claim after failure", (context) => {
  const directory = join(temporary(context), "ledger");
  const claim = claimApproval(directory, { ...proof, ignoredCredential: marker });
  assert.equal(lstatSync(directory).mode & 0o777, 0o700);
  blocked(() => claimApproval(directory, proof), "APPROVAL_ALREADY_CONSUMED");
  blocked(() => claimApproval(directory, { ...proof, approvalRecordSha256: "d".repeat(64) }), "APPROVAL_ALREADY_CONSUMED");
  blocked(() => claimApproval(directory, { ...proof, runId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd" }), "APPROVAL_ALREADY_CONSUMED");
  recordOutcome(claim, { reportSha256: null, exitCode: null });
  blocked(() => recordOutcome(claim, { reportSha256: "a".repeat(64), exitCode: 0 }), "LEDGER_OUTCOME_UNAVAILABLE");
  for (const name of readdirSync(directory)) {
    const bytes = readFileSync(join(directory, name), "utf8");
    assert.equal(bytes.includes(marker), false);
    assert.equal(lstatSync(join(directory, name)).mode & 0o777, 0o600);
    assert.equal(bytes.includes(identityA.email), false);
  }
  const final = JSON.parse(readFileSync(join(directory, `outcome-${proof.approvalRecordSha256}.json`), "utf8"));
  assert.equal(final.reportSha256, null);
  assert.equal(final.cleanup, "SEPARATE_OPERATOR_INVENTORY_REQUIRED");
});

test("symlinked/shared ledger directories and traversal-shaped claims fail closed", (context) => {
  const parent = temporary(context);
  const shared = join(parent, "shared"); mkdirSync(shared, { mode: 0o700 }); chmodSync(shared, 0o755);
  blocked(() => claimApproval(shared, proof), "LEDGER_PRIVATE_DIRECTORY_REQUIRED");
  const privateRoot = join(parent, "private"); mkdirSync(privateRoot, { mode: 0o700 });
  const link = join(parent, "linked"); symlinkSync(privateRoot, link);
  blocked(() => claimApproval(link, proof), "LEDGER_PRIVATE_DIRECTORY_REQUIRED");
  blocked(() => claimApproval(privateRoot, { ...proof, runId: "../../escape" }), "LEDGER_INPUT_INVALID");
  assert.deepEqual(readdirSync(privateRoot), []);
  const unsafeParent = join(parent, "unsafe-parent"); mkdirSync(unsafeParent, { mode: 0o700 }); chmodSync(unsafeParent, 0o777);
  blocked(() => claimApproval(join(unsafeParent, "ledger"), proof), "LEDGER_PRIVATE_DIRECTORY_REQUIRED");
});

test("simultaneous independent processes cannot consume one approval twice", async (context) => {
  const directory = join(temporary(context), "ledger");
  const script = `import {claimApproval} from ${JSON.stringify(new URL("./approval-ledger.mjs", import.meta.url).href)}; try {claimApproval(${JSON.stringify(directory)},${JSON.stringify(proof)}); process.stdout.write('CLAIMED');} catch(error) {process.stdout.write(error.operatorCode); process.exitCode=2;}`;
  const run = () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", script], { stdio: ["ignore", "pipe", "ignore"] });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.on("error", reject); child.on("close", () => resolve(output));
  });
  const results = await Promise.all([run(), run(), run(), run()]);
  assert.equal(results.filter((value) => value === "CLAIMED").length, 1);
  assert.equal(results.filter((value) => value === "APPROVAL_ALREADY_CONSUMED").length, 3);
});

const pseudoTerminal = String.raw`
import errno, hashlib, json, os, pty, select, signal, sys, termios, time
settings = json.load(sys.stdin)
script = "import {readTerminalCredentials} from " + json.dumps(settings['module']) + "; import {createHash} from 'node:crypto'; try {const value=await readTerminalCredentials(); process.stdout.write('RESULT:'+createHash('sha256').update(JSON.stringify(value)).digest('hex'));} catch(error) {process.stdout.write('BLOCKED:'+error.operatorCode); process.exitCode=2;}"
if settings.get('timeout'):
    script = "import {mock} from 'node:test'; mock.timers.enable({apis:['setTimeout']}); process.stdin.once('data',()=>setImmediate(()=>mock.timers.tick(120000)));" + script
child, master = pty.fork()
if child == 0:
    os.execl(settings['node'], settings['node'], '--input-type=module', '-e', script)
before = termios.tcgetattr(master)[3]
output = b''
sent = 0
hidden = True
deadline = time.monotonic() + 10
try:
    while time.monotonic() < deadline:
        ready, _, _ = select.select([master], [], [], 0.1)
        if ready:
            try:
                chunk = os.read(master, 65536)
            except OSError as error:
                if error.errno == errno.EIO: break
                raise
            if not chunk: break
            output += chunk
            if output.count(b'(hidden): ') > sent:
                hidden = hidden and not bool(termios.tcgetattr(master)[3] & termios.ECHO)
                if settings.get('cancel'):
                    os.write(master, b'\x03')
                elif settings.get('timeout'):
                    os.write(master, b'\n')
                elif settings.get('multiline'):
                    os.write(master, ('\r\n'.join(settings['values']) + '\r\n').encode())
                    sent = len(settings['values']) - 1
                else:
                    os.write(master, settings['values'][sent].encode() + b'\n')
                sent += 1
    else:
        os.kill(child, signal.SIGKILL)
        raise RuntimeError('PTY deadline')
    _, status = os.waitpid(child, 0)
    restored = (termios.tcgetattr(master)[3] & (termios.ECHO | termios.ICANON)) == (before & (termios.ECHO | termios.ICANON))
    print(json.dumps({'output': output.decode(errors='replace'), 'hidden': hidden, 'restored': restored, 'status': status}))
finally:
    os.close(master)
`;

test("real PTY step progress stays private across editing, multiline paste, cancellation and timeout", () => {
  const values = ["sb_publishable_SYNTHETIC_LAUNCHER_KEY", `${marker}_A`, `${marker}_B`];
  for (const variant of ["normal", "cancel", "oversize", "utf8-edit", "multiline", "timeout"]) {
    const supplied = [...values];
    if (variant === "oversize") supplied[0] = marker.repeat(300);
    if (variant === "utf8-edit") supplied[1] += "é\u007f";
    const child = spawnSync("/usr/bin/python3", ["-c", pseudoTerminal], { encoding: "utf8", timeout: 15000,
      input: JSON.stringify({ node: process.execPath, module: new URL("./terminal-input.mjs", import.meta.url).href, values: supplied,
        cancel: variant === "cancel", multiline: variant === "multiline", timeout: variant === "timeout" }) });
    assert.equal(child.status, 0, child.stderr);
    const result = JSON.parse(child.stdout);
    assert.equal(result.hidden, true);
    assert.equal(result.restored, true);
    assert.match(result.output, /typing\/pasting is invisible\. Press Return to submit each field\./);
    assert.match(result.output, /Step 1\/3 - Existing publishable key \(hidden\):/);
    assert.equal(result.output.includes(marker), false);
    for (const value of [...values, identityA.email, identityA.expectedSub, identityB.email, identityB.expectedSub]) assert.equal(result.output.includes(value), false);
    const acknowledgements = [...result.output.matchAll(/Step (\d)\/3 received\./g)].map((match) => Number(match[1]));
    if (["cancel", "oversize", "timeout"].includes(variant)) {
      assert.match(result.output, variant === "timeout" ? /BLOCKED:TERMINAL_INPUT_TIMEOUT/ : /BLOCKED:TERMINAL_INPUT_CANCELLED/);
      assert.match(result.output, /STOPPED\. Step 1\/3 - Existing publishable key (?:cancelled|timed out)\. No test has started\. Do not rerun the old command/);
      assert.deepEqual(acknowledgements, []);
    } else {
      assert.deepEqual(acknowledgements, [1, 2, 3]);
      assert.match(result.output, /Private entry complete\. Do not type or paste anything else/);
      const expected = { publishableKey: values[0], passwordA: values[1], passwordB: values[2] };
      assert.ok(result.output.includes(`RESULT:${sha256(JSON.stringify(expected))}`), result.output);
    }
  }
});

test("real PTY rejects the named field immediately and accepts a private correction without consuming trailing pasted fields", () => {
  const values = ["sb_publishable_SYNTHETIC_LAUNCHER_KEY", `${marker}_A`, `${marker}_B`];
  for (const [supplied, rejectedSteps] of [
    [["sb_publishable_bad", ...values], [1]],
    [[values[0], "short", values[1], "short", values[2]], [2, 3]],
    [[`invalid-key\r\n${values[1]}\r\n${values[2]}`, ...values], [1]],
  ]) {
    const child = spawnSync("/usr/bin/python3", ["-c", pseudoTerminal], { encoding: "utf8", timeout: 15000,
      input: JSON.stringify({ node: process.execPath, module: new URL("./terminal-input.mjs", import.meta.url).href, values: supplied }) });
    assert.equal(child.status, 0, child.stderr);
    const result = JSON.parse(child.stdout);
    assert.equal(result.status, 0);
    assert.equal(result.hidden, true);
    assert.equal(result.restored, true);
    assert.deepEqual([...result.output.matchAll(/Step (\d)\/3 - [^\r\n]+ format not accepted\./g)].map((match) => Number(match[1])), rejectedSteps);
    assert.deepEqual([...result.output.matchAll(/Step (\d)\/3 received\./g)].map((match) => Number(match[1])), [1, 2, 3]);
    for (const value of [...values, "sb_publishable_bad", "short", "invalid-key", marker]) assert.equal(result.output.includes(value), false);
    assert.ok(result.output.includes(`RESULT:${sha256(JSON.stringify({ publishableKey: values[0], passwordA: values[1], passwordB: values[2] }))}`));
  }
});

const dedicatedTerminal = String.raw`
import errno, json, os, pty, select, shlex, signal, sys, termios, time
settings = json.load(sys.stdin)
child, master = pty.fork()
if child == 0:
    os.execve('/bin/sh', ['/bin/sh', '-i'], {'PATH': '/usr/bin:/bin', 'HOME': settings['home'], 'HISTFILE': '/dev/null', 'HISTSIZE': '0', 'ENV': '/dev/null', 'PS1': 'E1_TEST_SHELL> '})
output = b''
deadline = time.monotonic() + 10
started = False
sent = 0
hidden = True
shell_returned = False
late_attempted = False
late = ('printf executed > ' + shlex.quote(settings['sentinel']) + '\n').encode()
try:
    while time.monotonic() < deadline:
        ready, _, _ = select.select([master], [], [], 0.1)
        if not ready: continue
        try:
            chunk = os.read(master, 65536)
        except OSError as error:
            if error.errno == errno.EIO: break
            raise
        if not chunk: break
        output += chunk
        if not started and b'E1_TEST_SHELL> ' in output:
            prefix = 'exec ' if settings['useExec'] else ''
            os.write(master, (prefix + ' '.join(shlex.quote(arg) for arg in settings['command']) + '\n').encode())
            started = True
        if output.count(b'(hidden): ') > sent:
            hidden = hidden and not bool(termios.tcgetattr(master)[3] & termios.ECHO)
            if settings['variant'] == 'cancel': os.write(master, b'\x03')
            elif settings['variant'] == 'timeout': os.write(master, b'\n')
            else: os.write(master, settings['values'][sent].encode() + b'\n')
            sent += 1
        if started and output.count(b'E1_TEST_SHELL> ') > 1:
            shell_returned = True
            if settings['useExec']: raise RuntimeError('Interactive shell returned after exec')
            if not late_attempted:
                os.write(master, late + b'exit\n')
                late_attempted = True
    else:
        os.kill(child, signal.SIGKILL)
        raise RuntimeError('Dedicated terminal deadline')
    _, status = os.waitpid(child, 0)
    if settings['useExec']:
        late_attempted = True
        try: os.write(master, late)
        except OSError as error:
            if error.errno not in [errno.EIO, errno.EBADF]: raise
        ready, _, _ = select.select([master], [], [], 0.1)
        if ready:
            try: output += os.read(master, 65536)
            except OSError as error:
                if error.errno != errno.EIO: raise
    print(json.dumps({'output': output.decode(errors='replace'), 'hidden': hidden, 'shellReturned': shell_returned,
        'lateAttempted': late_attempted, 'sentinelExecuted': os.path.exists(settings['sentinel']), 'status': status}))
finally:
    os.close(master)
`;

test("dedicated-terminal exec prevents late sentinel execution after success, cancellation and timeout", (context) => {
  const directory = temporary(context);
  const values = ["sb_publishable_SYNTHETIC_LAUNCHER_KEY", `${marker}_A`, `${marker}_B`];
  for (const variant of ["normal", "cancel", "timeout", "bootstrap", "redirect-failure", "shell-control"]) {
    const reader = join(directory, `${variant}.mjs`);
    const sentinel = join(directory, `${variant}-sentinel`);
    const timeout = variant === "timeout" || variant === "shell-control";
    writeFileSync(reader, `${timeout ? "import {mock} from 'node:test'; mock.timers.enable({apis:['setTimeout']}); process.stdin.once('data',()=>setImmediate(()=>mock.timers.tick(120000)));" : ""}
      import {readTerminalCredentials} from ${JSON.stringify(new URL("./terminal-input.mjs", import.meta.url).href)};
      try { await readTerminalCredentials(); process.stdout.write('INPUT_COMPLETE'); }
      catch(error) { process.stdout.write('BLOCKED:'+error.operatorCode); process.exitCode=2; }`);
    const useExec = variant !== "shell-control";
    const report = join(directory, `${variant}-report.json`);
    const quote = (value) => `'${value.replaceAll("'", "'\\''")}'`;
    const bootstrap = `exec ${["/bin/sh", launchPath, process.execPath, nodeDigest, "--check-host"].map(quote).join(" ")} > ${quote(variant === "redirect-failure" ? join(directory, "absent", "report.json") : report)}`;
    const command = ["bootstrap", "redirect-failure"].includes(variant) ? ["/bin/sh", "-c", bootstrap] : [process.execPath, reader];
    const child = spawnSync("/usr/bin/python3", ["-c", dedicatedTerminal], { encoding: "utf8", timeout: 15000,
      input: JSON.stringify({ home: directory, sentinel, command, values, useExec, variant: timeout ? "timeout" : variant }) });
    assert.equal(child.status, 0, child.stderr);
    const result = JSON.parse(child.stdout);
    assert.equal(result.hidden, true);
    assert.equal(result.lateAttempted, true);
    assert.equal(result.shellReturned, !useExec);
    assert.equal(result.sentinelExecuted, !useExec);
    assert.equal(existsSync(sentinel), !useExec);
    for (const value of values) assert.equal(result.output.includes(value), false);
    if (useExec) assert.equal(result.output.includes("printf executed"), false);
    if (variant === "normal") assert.match(result.output, /INPUT_COMPLETE/);
    if (variant === "cancel") assert.match(result.output, /STOPPED\..*cancelled\. No test has started/);
    if (timeout) assert.match(result.output, /STOPPED\..*timed out\. No test has started/);
    if (variant === "bootstrap") assert.equal(JSON.parse(readFileSync(report, "utf8")).managedCalls, 0);
    if (variant === "redirect-failure") assert.equal(existsSync(report), false);
  }
});

test("input deadlines retain the static stopped step and enforce 120-second fields within 420 seconds total", async (context) => {
  for (const variant of ["field", "total", "queued-late-input", "cancel", "invalid-format", "queued-late-correction"]) await context.test(variant, async (checks) => {
    const terminal = new EventEmitter();
    const rawModes = [];
    terminal.isTTY = true;
    terminal.setRawMode = (raw) => rawModes.push(raw);
    terminal.pause = () => {};
    terminal.destroy = () => { terminal.destroyed = true; };
    const stdinDescriptor = Object.getOwnPropertyDescriptor(process, "stdin");
    const stderr = process.stderr;
    const ttyDescriptor = Object.getOwnPropertyDescriptor(stderr, "isTTY");
    Object.defineProperty(process, "stdin", { configurable: true, get: () => terminal });
    Object.defineProperty(stderr, "isTTY", { configurable: true, value: true });
    const originalWrite = fs.writeSync;
    let output = "", nowMs = 0, settled = false;
    checks.mock.method(fs, "writeSync", (descriptor, value, ...args) => {
      if (descriptor !== 2) return originalWrite(descriptor, value, ...args);
      output += value; return Buffer.byteLength(value);
    });
    checks.mock.method(performance, "now", () => nowMs);
    checks.mock.timers.enable({ apis: ["setTimeout"] });
    const scheduled = [];
    const setTimer = globalThis.setTimeout;
    checks.mock.method(globalThis, "setTimeout", (callback, duration, ...args) => {
      scheduled.push({ callback, duration }); return setTimer(callback, duration, ...args);
    });
    syncBuiltinESMExports();
    const advance = (duration) => { nowMs += duration; checks.mock.timers.tick(duration); };
    let submitted = 0;
    const submit = () => terminal.emit("data", Buffer.from(`${submitted++ === 0 ? "sb_publishable_SYNTHETIC_LAUNCHER_KEY" : marker}\r\n`));
    try {
      const pending = readTerminalCredentials();
      pending.then(() => { settled = true; }, () => { settled = true; });
      const rejection = assert.rejects(pending, (error) => error.operatorCode === (variant === "cancel" ? "TERMINAL_INPUT_CANCELLED" : "TERMINAL_INPUT_TIMEOUT"));
      let stoppedStep;
      if (variant === "field") {
        submit(); submit(); terminal.emit("data", Buffer.from(marker));
        advance(119999); await Promise.resolve(); assert.equal(settled, false);
        advance(1); stoppedStep = "Step 3/3 - Account B password timed out";
      } else if (variant === "total") {
        submit();
        const totalTimer = scheduled.find((entry) => entry.duration === 420000);
        assert.ok(totalTimer);
        nowMs = 420000; totalTimer.callback();
        stoppedStep = "Step 2/3 - Account A password timed out";
      } else if (["invalid-format", "queued-late-correction"].includes(variant)) {
        advance(60000);
        const invalid = Buffer.from(`${marker}\r\n`);
        terminal.emit("data", invalid);
        assert.ok(invalid.every((byte) => byte === 0));
        assert.match(output, /Step 1\/3 - Existing publishable key format not accepted/);
        assert.equal(scheduled.filter((entry) => entry.duration === 120000).length, 1);
        if (variant === "invalid-format") {
          advance(59999); await Promise.resolve(); assert.equal(settled, false);
          advance(1);
        } else { nowMs = 120000; submit(); }
        stoppedStep = "Step 1/3 - Existing publishable key timed out";
      } else {
        submit();
        if (variant === "cancel") terminal.emit("data", Buffer.from(`${marker}\u0003`));
        else { nowMs = 420000; submit(); }
        stoppedStep = `Step 2/3 - Account A password ${variant === "cancel" ? "cancelled" : "timed out"}`;
      }
      await rejection;
      assert.ok(output.includes(`${stoppedStep}. No test has started. Do not rerun the old command`));
      assert.equal(output.includes(marker), false);
      assert.deepEqual(rawModes, [true, false]);
      assert.equal(terminal.destroyed, true);
      const stoppedOutput = output;
      advance(1000000); submit();
      assert.equal(output, stoppedOutput);
    } finally {
      Object.defineProperty(process, "stdin", stdinDescriptor);
      if (ttyDescriptor) Object.defineProperty(stderr, "isTTY", ttyDescriptor);
      else delete stderr.isTTY;
      checks.mock.restoreAll(); checks.mock.timers.reset(); syncBuiltinESMExports();
    }
  });
});

test("actual operator child receives a private descriptor, rejects malformed synthetic input, and emits no secret", async () => {
  const result = await deliverOperator(JSON.stringify({ deliberatelyInvalid: marker }), proof.approvalRecordSha256);
  const text = result.bytes.toString("utf8");
  const report = JSON.parse(text);
  assert.equal(result.exitCode, 2);
  assert.equal(report.managedCalls, 0);
  assert.equal(report.transportCalls, 0);
  assert.equal(text.includes(marker), false);
  assert.ok(["SOURCE_NOT_COMMITTED", "APPROVAL_BINDING_MISMATCH"].includes(report.reason));
  assert.deepEqual(networkAttempts, []);
});

test("operator source-check Git subprocesses cannot inherit the live private credential descriptor", async (context) => {
  const directory = temporary(context);
  const observations = join(directory, "fd-observations");
  writeFileSync(join(directory, "git"), `#!/usr/bin/python3\nimport os, stat, sys\ntry:\n value = os.fstat(3).st_mode\n leaked = stat.S_ISFIFO(value) or stat.S_ISSOCK(value)\nexcept OSError:\n leaked = False\nwith open(${JSON.stringify(observations)}, 'a') as output:\n output.write('inherited\\n' if leaked else 'isolated\\n')\nos.execv('/usr/bin/git', ['/usr/bin/git'] + sys.argv[1:])\n`, { mode: 0o700 });
  const child = spawn(process.execPath, [fileURLToPath(new URL("./operator.mjs", import.meta.url)), "--input-fd", "3", "--approval-sha256", proof.approvalRecordSha256],
    { env: { PATH: `${directory}:/usr/bin:/bin` }, stdio: ["ignore", "pipe", "pipe", "pipe"] });
  let stdout = "", stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.stdio[3].on("error", () => {});
  child.stdio[3].end(JSON.stringify({ deliberatelyInvalid: marker }));
  const code = await new Promise((resolve, reject) => { child.on("error", reject); child.on("close", resolve); });
  assert.equal(code, 2);
  assert.equal(JSON.parse(stdout).managedCalls, 0);
  assert.equal((stdout + stderr).includes(marker), false);
  const checks = readFileSync(observations, "utf8").trim().split("\n");
  assert.ok(checks.length >= 3);
  assert.ok(checks.every((value) => value === "isolated"));
});
