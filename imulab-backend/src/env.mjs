import fs from "node:fs";
import path from "node:path";
import { isIP } from "node:net";

export class ConfigurationError extends Error {}

export function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const raw = fs.readFileSync(envPath, "utf8");
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;

    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

export function getRuntimeMode(environment = process.env) {
  const mode = environment.IMULAB_RUNTIME_MODE?.trim();
  if (mode !== "demo" && mode !== "production") {
    throw new ConfigurationError("IMULAB_RUNTIME_MODE must be explicitly set to demo or production.");
  }
  if (environment.NODE_ENV?.trim().toLowerCase() === "production" && mode !== "production") {
    throw new ConfigurationError("Demo mode is not permitted with NODE_ENV=production.");
  }
  return mode;
}

export function isDemoRuntime(environment = process.env) {
  try {
    return getRuntimeMode(environment) === "demo";
  } catch {
    return false;
  }
}

export function readAllowedOrigins(environment = process.env) {
  const raw = environment.IMULAB_ALLOWED_ORIGINS;
  if (raw === undefined) return Object.freeze([]);
  try {
    if (typeof raw !== "string" || raw.length > 8192) throw new Error();
    const origins = JSON.parse(raw);
    if (!Array.isArray(origins) || origins.length > 32) throw new Error();
    const seen = new Set();
    for (const origin of origins) {
      if (typeof origin !== "string" || origin.includes("*") || seen.has(origin)) throw new Error();
      const url = new URL(origin);
      if (url.origin !== origin || !["http:", "https:"].includes(url.protocol)) throw new Error();
      const loopback = url.hostname === "localhost" || url.hostname === "[::1]" ||
        (isIP(url.hostname) === 4 && url.hostname.startsWith("127."));
      if (url.protocol === "http:" && (!loopback || !isDemoRuntime(environment))) throw new Error();
      seen.add(origin);
    }
    return Object.freeze(origins);
  } catch {
    throw new ConfigurationError("IMULAB_ALLOWED_ORIGINS must be a bounded list of exact permitted origins.");
  }
}

export function validateEnvironment(environment = process.env) {
  const mode = getRuntimeMode(environment);
  const portValue = environment.PORT ?? "4000";
  const port = Number(portValue);
  if (!/^\d+$/.test(portValue) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigurationError("PORT must be an integer between 1 and 65535.");
  }
  const host = (environment.HOST ?? "127.0.0.1").trim();
  if (host !== "localhost" && !isIP(host)) {
    throw new ConfigurationError("HOST must be localhost or an IP address.");
  }
  readAllowedOrigins(environment);
  if (mode === "production") {
    throw new ConfigurationError(
      "Production startup is unavailable until trusted identity, authorization and durable storage are integrated."
    );
  }
  return Object.freeze({ mode, port, host });
}
