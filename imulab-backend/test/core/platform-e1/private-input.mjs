import { closeSync, fstatSync } from "node:fs";
import { Socket } from "node:net";
import { stop } from "./operator-policy.mjs";

export async function readPrivateInput(descriptor) {
  if (!Number.isInteger(descriptor) || descriptor < 3 || descriptor > 1024) stop("PRIVATE_DESCRIPTOR_REQUIRED");
  let stat;
  try { stat = fstatSync(descriptor); } catch { stop("PRIVATE_DESCRIPTOR_REQUIRED"); }
  if ((!stat.isFIFO() && !stat.isSocket()) || typeof process.getuid !== "function" || stat.uid !== process.getuid() ||
      (stat.isFIFO() && (stat.mode & 0o077) !== 0)) stop("PRIVATE_PIPE_REQUIRED");
  let stream;
  try { stream = new Socket({ fd: descriptor, readable: true, writable: false }); }
  catch { try { closeSync(descriptor); } catch {} stop("PRIVATE_PIPE_REQUIRED"); }
  if (stream.remoteAddress || stream.remoteFamily) { stream.destroy(); stop("PRIVATE_PIPE_REQUIRED"); }
  const buffer = Buffer.alloc(65536);
  let size = 0;
  let timer;
  try {
    await new Promise((resolve, reject) => {
      const fail = (code) => { stream.destroy(); reject(Object.assign(new Error("E1 private input unavailable."), { operatorCode: code })); };
      timer = setTimeout(() => fail("PRIVATE_INPUT_TIMEOUT"), 3000);
      stream.on("error", () => fail("PRIVATE_INPUT_INVALID"));
      stream.on("data", (chunk) => {
        if (chunk.length > buffer.length - size) { chunk.fill(0); fail("PRIVATE_INPUT_TOO_LARGE"); return; }
        buffer.set(chunk, size);
        size += chunk.length;
        chunk.fill(0);
      });
      stream.once("end", resolve);
    });
    try { return new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, size)); }
    catch { stop("PRIVATE_INPUT_INVALID"); }
  } finally { clearTimeout(timer); stream.destroy(); buffer.fill(0); }
}
