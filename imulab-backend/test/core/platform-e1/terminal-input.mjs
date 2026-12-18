import { writeSync } from "node:fs";
import { stop, validPassword, validPublishableKey } from "./operator-policy.mjs";

export async function readTerminalCredentials() {
  const values = await readFields(false);
  return { publishableKey: values[0], passwordA: values[1], passwordB: values[2] };
}

export async function readOwnerPassword() {
  return (await readFields(true))[0];
}

export async function readApplicationCredentials() {
  const values = await readFields("application");
  return { ownerPassword: values[0], passwordA: values[1] };
}

export async function readRecoveryPassword() {
  return (await readFields("recovery"))[0];
}

async function readFields(ownerOnly) {
  const terminal = process.stdin;
  const descriptor = 2;
  if (!terminal.isTTY || !process.stderr.isTTY) stop("LOCAL_TERMINAL_REQUIRED");
  try {
    terminal.setRawMode(true);
  } catch { stop("LOCAL_TERMINAL_REQUIRED"); }
  const fields = ownerOnly === "recovery" ? ["Account A password"]
    : ownerOnly === "application" ? ["Existing staging database owner password", "Account A password"]
    : ownerOnly ? ["Existing staging database owner password"] : ["Existing publishable key", "Account A password", "Account B password"];
  const values = [];
  const buffer = Buffer.alloc(8192);
  let size = 0;
  let timer;
  let totalTimer;
  let fieldDeadline;
  const totalDeadline = performance.now() + 420000;
  let finished = false;
  let cancel;
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  try {
    await new Promise((resolve, reject) => {
      const step = () => `Step ${Math.min(values.length + 1, fields.length)}/${fields.length} - ${fields[Math.min(values.length, fields.length - 1)]}`;
      const fail = (code) => {
        if (finished) return;
        finished = true;
        const action = code === "TERMINAL_INPUT_TIMEOUT" ? "timed out" : "cancelled";
        try { writeSync(descriptor, `\r\nSTOPPED. ${step()} ${action}. No test has started. Do not rerun the old command. Do not type or paste anything else; close this terminal and request a fresh approved run.\r\n`); } catch {}
        reject(Object.assign(new Error("E1 input stopped."), { operatorCode: code }));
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
      terminal.on("data", (chunk) => {
        try {
          if (finished) return;
          for (const byte of chunk) {
            if (performance.now() >= Math.min(fieldDeadline, totalDeadline)) { timeout(); return; }
            if ([3, 4, 27].includes(byte)) { cancel(); return; }
            if (byte === 10 || byte === 13) {
              if (!size) continue;
              const value = new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, size));
              buffer.fill(0); size = 0;
              const ownerField = ownerOnly === true || ownerOnly === "application" && values.length === 0;
              const keyField = !ownerOnly && values.length === 0;
              if (!ownerField && !(keyField ? validPublishableKey(value) : validPassword(value))) {
                const guidance = keyField
                  ? "Copy the full sb_publishable_ key without spaces."
                  : "The password must contain 12 to 1024 characters.";
                writeSync(descriptor, `\r\n${step()} format not accepted. ${guidance} Re-enter only this field.\r\n${step()} (hidden): `);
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
      writeSync(descriptor, ownerOnly === "recovery" ? "Enter only reserved synthetic Account A's existing password for separately approved cleanup.\r\n"
        : ownerOnly === "application" ? "Enter the existing database owner password, then only synthetic Account A's password.\r\n"
        : ownerOnly ? "Enter only the existing staging database owner password, not an Auth password.\r\n" : "Enter only the existing key and two passwords, not emails or account IDs.\r\n");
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
