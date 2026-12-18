import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, mkdtempSync, mkdirSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { loadMigrations, migrate, grantRuntime } from "../../../src/persistence/migrate.mjs";

export async function startPostgres({ migrationPrefix } = {}) {
  if (!process.env.CORE04_TOOL_ROOT || !process.env.CORE04_POSTGRES_BIN) {
    throw new Error("Set CORE04_TOOL_ROOT and CORE04_POSTGRES_BIN to the documented disposable SQL tools; no SQL test is skipped.");
  }
  const migrations = await loadMigrations();
  if (migrationPrefix !== undefined && (!Array.isArray(migrationPrefix) || !migrationPrefix.length ||
      migrationPrefix.some((name, index) => name !== migrations[index]?.name))) throw new Error("Invalid explicit migration prefix");
  const require = createRequire(path.join(realpathSync(process.env.CORE04_TOOL_ROOT), "package.json"));
  const { Pool } = require("pg");
  const binaryDirectory = realpathSync(process.env.CORE04_POSTGRES_BIN);
  const directory = realpathSync(mkdtempSync(path.join(tmpdir(), "ic04-")));
  const data = path.join(directory, "data");
  const socket = path.join(directory, "sock");
  mkdirSync(socket, { mode: 0o700 });
  const command = (name, args) => execFileSync(path.join(binaryDirectory, name), args, {
    encoding: "utf8", timeout: 30000,
    env: { PATH: process.env.PATH, HOME: directory, TMPDIR: directory, LC_ALL: "C" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const start = () => {
    command("pg_ctl", ["-D", data, "-l", path.join(directory, "postgres.log"), "-w", "-o",
      `-c listen_addresses='' -c unix_socket_permissions=0700 -k ${socket} -p 5432`, "start"]);
    started = true;
  };
  const stop = () => {
    if (started) command("pg_ctl", ["-D", data, "-m", "immediate", "-w", "stop"]);
    started = false;
  };
  const pools = new Set();
  const pool = (user = "core04_runtime", max = 5, database = "postgres") => {
    const result = new Pool({ host: socket, port: 5432, user, database, max, connectionTimeoutMillis: 5000 });
    result.on("error", () => {});
    pools.add(result);
    return result;
  };
  const closePools = async () => {
    for (const entry of pools) if (!entry.ended) await entry.end();
    pools.clear();
  };
  let started = false;
  try {
    command("initdb", ["-D", data, "-U", "core04_migrator", "--auth=trust", "--no-locale", "--encoding=UTF8"]);
    start();
    started = true;
    const admin = pool("core04_migrator");
    await admin.query("CREATE ROLE core04_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS");
    await admin.query("CREATE ROLE core04_anon LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS");
    await migrate(admin, migrationPrefix === undefined ? migrations : migrations.slice(0, migrationPrefix.length));
    await grantRuntime(admin, "core04_runtime");
    await admin.query("INSERT INTO imulab_private.fences(environment, id) VALUES ('synthetic', 'principal-a'), ('synthetic', 'principal-b'), ('other', 'principal-a')");
    return {
      directory, pool,
      version: command("postgres", ["--version"]).trim(),
      async restart() { await closePools(); stop(); start(); },
      async backup() {
        await closePools();
        stop();
        cpSync(data, path.join(directory, "backup"), { recursive: true, errorOnExist: true, force: false });
        chmodSync(path.join(directory, "backup"), 0o700);
        start();
      },
      async restore() {
        await closePools();
        stop();
        rmSync(data, { recursive: true, force: true });
        cpSync(path.join(directory, "backup"), data, { recursive: true, errorOnExist: true, force: false });
        chmodSync(data, 0o700);
        start();
      },
      async dispose() {
        await closePools();
        stop();
        rmSync(directory, { recursive: true, force: true });
      },
    };
  } catch (error) {
    await closePools();
    if (started) stop();
    rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}
