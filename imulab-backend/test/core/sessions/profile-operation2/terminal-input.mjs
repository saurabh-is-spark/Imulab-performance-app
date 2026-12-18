import { writeSync } from "node:fs";
import { stop, validPassword } from "../../platform-e1/operator-policy.mjs";

// Same hidden entry as platform-e1/terminal-input.mjs, which stays unchanged, for the fields this operation needs.
export async function readProfileRunCredentials() {
  const values = await readFields(["Existing staging database owner password", "Athlete A password", "Athlete B password"], new Set([0]),
    "Enter the existing database owner password, then synthetic athlete A's password, then synthetic athlete B's password.");
  return { ownerPassword: values[0], passwordA: values[1], passwordB: values[2] };
}

export async function readRecoveryPassword(label) {
  if (label !== "A" && label !== "B") stop("LOCAL_TERMINAL_REQUIRED");
  return (await readFields([`Athlete ${label} password`], new Set(), `Enter only synthetic athlete ${label}'s existing password for separately approved cleanup.`))[0];
}

async function readFields(fields, unchecked, instruction) {
  const terminal = process.stdin;
  const descriptor = 2;
  if (!terminal.isTTY || !process.stderr.isTTY) stop("LOCAL_TERMINAL_REQUIRED");
  try { terminal.setRawMode(true); } catch { stop("LOCAL_TERMINAL_REQUIRED"); }
  const values = [];
  const buffer = Buffer.alloc(8192);
  let size = 0; let timer; let totalTimer; let fieldDeadline; let finished = false; let cancel;
  const totalDeadline = performance.now() + 420000;
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  try {
    await new Promise((resolve, reject) => {
      const step = () => `Step ${Math.min(values.length + 1, fields.length)}/${fields.length} - ${fields[Math.min(values.length, fields.length - 1)]}`;
      const fail = reason => {
        if (finished) return;
        finished = true;
        const action = reason === "TERMINAL_INPUT_TIMEOUT" ? "timed out" : "cancelled";
        try { writeSync(descriptor, `\r\nSTOPPED. ${step()} ${action}. No test has started. Do not rerun the old command. Do not type or paste anything else; close this terminal and request a fresh approved run.\r\n`); } catch {}
        reject(Object.assign(new Error("Input stopped."), { operatorCode: reason }));
      };
      cancel = () => fail("TERMINAL_INPUT_CANCELLED");
      const timeout = () => fail("TERMINAL_INPUT_TIMEOUT");
      const prompt = () => {
        clearTimeout(timer);
        fieldDeadline = performance.now() + 120000;
        writeSync(descriptor, `${step()} (hidden): `);
        timer = setTimeout(timeout, 120000);
      };
      for (const signal of signals) process.on(signal, cancel);
      terminal.on("error", cancel);
      terminal.once("end", cancel);
      terminal.on("data", chunk => {
        try {
          if (finished) return;
          for (const byte of chunk) {
            if (performance.now() >= Math.min(fieldDeadline, totalDeadline)) { timeout(); return; }
            if ([3, 4, 27].includes(byte)) { cancel(); return; }
            if (byte === 10 || byte === 13) {
              if (!size) continue;
              const value = new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, size));
              buffer.fill(0); size = 0;
              if (!unchecked.has(values.length) && !validPassword(value)) {
                writeSync(descriptor, `\r\n${step()} format not accepted. The password must contain 12 to 1024 characters. Re-enter only this field.\r\n${step()} (hidden): `);
                // Keep the original deadline and discard any following pasted fields.
                return;
              }
              values.push(value);
              writeSync(descriptor, `\r\nStep ${values.length}/${fields.length} received.\r\n`);
              if (values.length === fields.length) { finished = true; terminal.pause(); resolve(); return; }
              prompt();
            } else if (byte === 127 || byte === 8) {
              if (size) {
                size -= 1;
                while (size > 0 && (buffer[size] & 0xc0) === 0x80) size -= 1;
                buffer.fill(0, size);
              }
            } else if (byte >= 32) {
              if (size === buffer.length) { cancel(); return; }
              buffer[size] = byte; size += 1;
            } else { cancel(); return; }
          }
        } catch { cancel(); }
        finally { chunk.fill(0); }
      });
      writeSync(descriptor, "Private entry: typing/pasting is invisible. Press Return to submit each field.\r\n");
      writeSync(descriptor, `${instruction}\r\n`);
      totalTimer = setTimeout(timeout, Math.max(0, totalDeadline - performance.now()));
      prompt();
    });
    writeSync(descriptor, "Private entry complete. Do not type or paste anything else; wait for this dedicated terminal to close.\r\n");
    return [...values];
  } finally {
    clearTimeout(timer);
    clearTimeout(totalTimer);
    for (const signal of signals) if (cancel) process.removeListener(signal, cancel);
    try { terminal.setRawMode(false); writeSync(descriptor, "\r\n"); }
    finally { terminal.destroy(); buffer.fill(0); values.fill(undefined); }
  }
}
