import crypto from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
}

/**
 * Unique per lab (enforced with labId), not globally.
 * Format is lab-agnostic alphanumeric so adapters can send it as their external id.
 */
export function mintExternalSampleId(labId = "lab") {
  const prefix = String(labId || "lab")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3)
    .padEnd(3, "X");
  const bytes = crypto.randomBytes(10);
  let suffix = "";
  for (const byte of bytes) {
    suffix += ALPHABET[byte % ALPHABET.length];
  }
  return `${prefix}${suffix}`;
}

export function isPlaceholderSecret(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return true;
  return /^(replace_me|changeme|todo|placeholder)$/i.test(trimmed);
}
