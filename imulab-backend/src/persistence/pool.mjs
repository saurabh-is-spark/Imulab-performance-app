import { fail } from "./errors.mjs";

export function poolConfiguration({ connectionString, ca, mode, onError }) {
  let url;
  try { url = new URL(connectionString); } catch { fail("INVALID_DATABASE_CONFIGURATION"); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.username ||
      !url.password || url.pathname.length < 2 || url.search || url.hash ||
      !["session", "direct"].includes(mode) || typeof ca !== "string" || !ca.trim() ||
      typeof onError !== "function") fail("INVALID_DATABASE_CONFIGURATION");
  return {
    connectionString,
    ssl: { ca, rejectUnauthorized: true },
    max: mode === "session" ? 5 : 1,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    application_name: `imulab-${mode}`,
  };
}

export async function openPool(configuration) {
  const options = poolConfiguration(configuration);
  const { Pool } = await import("pg");
  const pool = new Pool(options);
  pool.on("error", () => configuration.onError("STORAGE_UNAVAILABLE"));
  return pool;
}
