import { fixed, exact, applicationName, verifySocket, stop } from "./binding-policy.mjs";
import { unobservedStep } from "./binding-diagnostics.mjs";

export const applicationDiagnostics = Object.freeze(["NOT_OBSERVED", "RUN_LABEL", "POOLER_LABEL", "OTHER_LABEL"]);

export function validBackend(value) {
  return exact(value, ["role", "database", "application", "pid", "backendStart"]) &&
    [fixed.runtimeRole, fixed.operatorRole].includes(value.role) && value.database === fixed.database &&
    applicationDiagnostics.includes(value.application) && Number.isSafeInteger(value.pid) && value.pid > 0 &&
    typeof value.backendStart === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,6})?[+-]\d{2}(?::\d{2})?$/.test(value.backendStart) &&
    Number.isFinite(Date.parse(value.backendStart));
}

export async function observeBackend(client, approval, role, { checkSocket = verifySocket, recordConnection = () => {}, step = unobservedStep } = {}) {
  const alias = role === fixed.runtimeRole ? "RUNTIME" : "OPERATOR";
  await step("SOCKET_VERIFY", alias, () => checkSocket(client, approval, role));
  const row = await step("IDENTITY_QUERY", alias, async () => (await client.query(`SELECT current_user AS role, current_database() AS database, pg_backend_pid() AS pid,
    (SELECT backend_start::text FROM pg_stat_activity WHERE pid=pg_backend_pid()) AS "backendStart"`)).rows[0]);
  const identity = { ...row, application: "NOT_OBSERVED" };
  await step("IDENTITY_VALIDATE", alias, () => { if (!validBackend(identity) || identity.role !== role) stop("TARGET_MISMATCH"); });
  await step("IDENTITY_EMIT", alias, () => recordConnection(identity));
  await step("LABEL_DIAGNOSTIC", alias, async () => {
    const diagnostic = (await client.query(`SELECT CASE WHEN current_setting('application_name')=$1 THEN 'RUN_LABEL'
      WHEN current_setting('application_name')='Supavisor' THEN 'POOLER_LABEL' ELSE 'OTHER_LABEL' END AS application`,
    [applicationName(approval)])).rows[0]?.application;
    if (!applicationDiagnostics.slice(1).includes(diagnostic)) stop("TARGET_MISMATCH");
    recordConnection({ ...identity, application: diagnostic });
  });
}
