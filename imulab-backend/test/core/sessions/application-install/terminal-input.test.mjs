import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const baseline = "68faeb231fd5a50aaa352e4fe3234ea3f44cf531";
const root = fileURLToPath(new URL("../../../../../", import.meta.url));
const relative = "imulab-backend/test/core/platform-e1/terminal-input.mjs";
const originalGuard = "if (!(values.length === 0 ? validPublishableKey(value) : validPassword(value))) {";
const correctedGuard = "if (!ownerOnly && !(values.length === 0 ? validPublishableKey(value) : validPassword(value))) {";
const blob = path => execFileSync("/usr/bin/git", ["-C", root, "show", `${baseline}:${path}`], { encoding: "utf8", timeout: 5000 });
const integrated = blob(relative);
const actual = readFileSync(join(root, relative), "utf8");
const digest = value => createHash("sha256").update(value).digest("hex");
const owner = "Synthetic.Owner!2026-LocalOnly";
const values = ["sb_publishable_Synthetic7aQ2mX8vN4cP6rT9bL5dE1uS3fH0", "Synthetic-A!2026-LocalOnly", "Synthetic-B!2026-LocalOnly"];
const expectedE1 = { publishableKey: values[0], passwordA: values[1], passwordB: values[2] };

function fixture(context, source = actual) {
  const directory = mkdtempSync(join(tmpdir(), "binding-terminal-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(join(directory, "terminal-input.mjs"), source);
  for (const name of ["operator-policy.mjs", "probe.mjs"]) writeFileSync(join(directory, name), blob(`imulab-backend/test/core/platform-e1/${name}`));
  return pathToFileURL(join(directory, "terminal-input.mjs")).href;
}

const terminalScript = String.raw`
import errno, json, os, pty, select, signal, sys, termios, time
settings = json.load(sys.stdin)
script = "import {" + settings['method'] + "} from " + json.dumps(settings['module']) + ";import {createHash} from 'node:crypto';import {mock} from 'node:test';"
script += "let elapsed=0;const advances=" + json.dumps(settings.get('advances', [])) + ";let inputIndex=0;mock.timers.enable({apis:['setTimeout']});mock.method(performance,'now',()=>elapsed);process.stdin.on('data',()=>{const delta=advances[inputIndex++]??0;elapsed+=delta;mock.timers.tick(delta);});"
script += "try{const value=await " + settings['method'] + "();process.stdout.write('RESULT:'+createHash('sha256').update(JSON.stringify(value)).digest('hex'));}catch(error){process.stdout.write('STOP:'+error.operatorCode);}finally{process.stdout.write(' ELAPSED:'+elapsed);mock.restoreAll();mock.timers.reset();}"
child, master = pty.fork()
if child == 0: os.execl(settings['node'], settings['node'], '--input-type=module', '-e', script)
before = termios.tcgetattr(master)[3]
output = b''
sent = 0
hidden = True
deadline = time.monotonic() + 8
try:
    while time.monotonic() < deadline:
        ready, _, _ = select.select([master], [], [], 0.1)
        if not ready: continue
        try: chunk = os.read(master, 65536)
        except OSError as error:
            if error.errno == errno.EIO: break
            raise
        if not chunk: break
        output += chunk
        if output.count(b'(hidden): ') > sent:
            hidden = hidden and not bool(termios.tcgetattr(master)[3] & termios.ECHO)
            if sent >= len(settings['attempts']): raise RuntimeError('Unexpected extra input prompt')
            os.write(master, settings['attempts'][sent].encode() + b'\n')
            sent += 1
    else: raise RuntimeError('PTY deadline')
    os.waitpid(child, 0)
    child = None
    restored = (termios.tcgetattr(master)[3] & (termios.ECHO | termios.ICANON)) == (before & (termios.ECHO | termios.ICANON))
    print(json.dumps({'output':output.decode(errors='replace'),'hidden':hidden,'restored':restored,'prompts':sent}))
finally:
    if child is not None:
        try: os.kill(child, signal.SIGKILL)
        except ProcessLookupError: pass
        os.waitpid(child, 0)
    os.close(master)
`;

function terminal(module, method, attempts, advances = []) {
  const result = spawnSync("/usr/bin/python3", ["-c", terminalScript], { encoding: "utf8", timeout: 10000,
    input: JSON.stringify({ node: process.execPath, module, method, attempts, advances }) });
  assert.equal(result.status, 0, result.stderr);
  const observed = JSON.parse(result.stdout);
  assert.equal(observed.hidden, true); assert.equal(observed.restored, true);
  for (const attempt of attempts.flatMap(value => value.split("\n"))) {
    if (attempt !== "\u0003" && attempt) assert.equal(observed.output.includes(attempt), false);
  }
  assert.deepEqual(networkAttempts, []);
  return observed;
}

test("terminal source is the exact integrated baseline plus the owner-only validation guard", () => {
  assert.equal(integrated.split(originalGuard).length, 2);
  assert.equal(actual, integrated.replace(originalGuard, correctedGuard));
});

test("merged baseline reproduces non-publishable owner-password rejection without private input", context => {
  const observed = terminal(fixture(context, integrated), "readOwnerPassword", [owner, "\u0003"]);
  assert.match(observed.output, /Copy the full sb_publishable_ key without spaces/);
  assert.match(observed.output, /STOP:TERMINAL_INPUT_CANCELLED/);
  assert.doesNotMatch(observed.output, /RESULT:/);
});

test("owner-only input accepts a normal password and preserves its larger input bound", context => {
  const module = fixture(context);
  for (const password of [owner, "OwnerLimit".repeat(150)]) {
    const observed = terminal(module, "readOwnerPassword", [password]);
    assert.equal(observed.prompts, 1);
    assert.ok(observed.output.includes(`RESULT:${digest(JSON.stringify(password))}`));
    assert.doesNotMatch(observed.output, /format not accepted|full sb_publishable_ key/);
  }
  const cancelled = terminal(module, "readOwnerPassword", ["\u0003"]);
  assert.match(cancelled.output, /STOP:TERMINAL_INPUT_CANCELLED/);
  const oversized = terminal(module, "readOwnerPassword", ["X".repeat(8193)]);
  assert.match(oversized.output, /STOP:TERMINAL_INPUT_CANCELLED/);
});

test("E1 realistic three-field input retains return shape, hidden entry and cancellation", context => {
  const module = fixture(context);
  const observed = terminal(module, "readTerminalCredentials", values);
  assert.equal(observed.prompts, 3);
  assert.ok(observed.output.includes(`RESULT:${digest(JSON.stringify(expectedE1))}`));
  const cancelled = terminal(module, "readTerminalCredentials", ["\u0003"]);
  assert.match(cancelled.output, /STOP:TERMINAL_INPUT_CANCELLED/);
});

test("E1 invalid key/password correction preserves guidance and discards following pasted fields", context => {
  const observed = terminal(fixture(context), "readTerminalCredentials",
    ["wrong-key\nDiscarded-Pasted-Field", values[0], "tiny", values[1], values[2]], [60000, 1000, 119000, 500, 500]);
  assert.equal(observed.prompts, 5);
  assert.match(observed.output, /Copy the full sb_publishable_ key without spaces/);
  assert.match(observed.output, /The password must contain 12 to 1024 characters/);
  assert.deepEqual([...observed.output.matchAll(/Step (\d)\/3 received\./g)].map(match => Number(match[1])), [1, 2, 3]);
  assert.ok(observed.output.includes(`RESULT:${digest(JSON.stringify(expectedE1))}`));
  assert.match(observed.output, /ELAPSED:181000/);
});

test("E1 invalid-format re-entry does not extend the original key or password deadline", context => {
  const module = fixture(context);
  for (const [attempts, advances, acknowledged] of [
    [["wrong-key", values[0]], [119000, 1000], []],
    [[values[0], "tiny", values[1]], [0, 119000, 1000], [1]],
  ]) {
    const observed = terminal(module, "readTerminalCredentials", attempts, advances);
    assert.match(observed.output, /STOP:TERMINAL_INPUT_TIMEOUT/);
    assert.match(observed.output, /ELAPSED:120000/);
    assert.doesNotMatch(observed.output, /RESULT:/);
    assert.deepEqual([...observed.output.matchAll(/Step (\d)\/3 received\./g)].map(match => Number(match[1])), acknowledged);
  }
});
