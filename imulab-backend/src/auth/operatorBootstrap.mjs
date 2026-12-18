import { randomInt, randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { bindSessionPool } from "./sessionRuntime.mjs";
import { createSessionClock } from "./sessionClock.mjs";
import { RepositoryError } from "../persistence/errors.mjs";

const errorFor = code => Object.assign(new RepositoryError(code), { status: code === "ACCESS_DENIED" ? 403 : 503 });
const uuid = value => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

export function createOperatorBootstrap({ pool, source, operatorRole, connectionUser, budgets } = {}) {
  const binding = Object.freeze({ ...source });
  const limits = Object.freeze({ ...budgets });
  const connection = bindSessionPool({ pool, source: binding, role: operatorRole, connectionUser, budgets: limits });
  return Object.freeze({ async bind(request) {
    if (!request || Object.keys(request).some(key => !["approvalId", "requestId", "signal"].includes(key)) ||
        !uuid(request.approvalId) || !uuid(request.requestId)) throw errorFor("ACCESS_DENIED");
    if (request.signal !== undefined && !(request.signal instanceof AbortSignal)) throw errorFor("AUTHENTICATION_UNAVAILABLE");
    const controller = new AbortController();
    const signal = request.signal ? AbortSignal.any([request.signal, controller.signal]) : controller.signal;
    const endsAt = performance.now() + limits.requestMs;
    const remaining = () => Math.max(1, Math.ceil(endsAt - performance.now()));
    const live = () => { if (signal.aborted || performance.now() >= endsAt) throw errorFor("AUTHENTICATION_UNAVAILABLE"); };
    const timer = setTimeout(() => controller.abort(), limits.requestMs);
    const wait = async (action, duration, dispose = () => {}) => {
      live(); let timeout; let abort;
      const stopped = new Promise((resolve, reject) => {
        abort = () => { dispose(); reject(errorFor("AUTHENTICATION_UNAVAILABLE")); };
        signal.addEventListener("abort", abort, { once: true });
        timeout = setTimeout(abort, Math.min(duration, remaining()));
      });
      try { const result = await Promise.race([Promise.resolve().then(() => { live(); return action(); }), stopped]); live(); return result; }
      finally { clearTimeout(timeout); signal.removeEventListener("abort", abort); }
    };
    const transact = async work => {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        let raw; const pending = connection.connect();
        try { raw = await wait(() => pending, limits.poolMs); }
        catch (error) { pending.then(client => client.release(true), () => {}); throw error; }
        let released = false; let commitSent = false;
        const release = broken => { if (!released) { released = true; raw.removeListener("error", discard); raw.release(broken); } };
        const discard = () => release(true);
        raw.on("error", discard);
        const client = { connectionParameters: raw.connectionParameters, release,
          async query(sql, values) {
            live(); if (released) throw errorFor("AUTHENTICATION_UNAVAILABLE");
            try {
              const result = await wait(() => { if (sql === "COMMIT") commitSent = true; return raw.query(sql, values); }, limits.sqlMs, discard);
              if (sql === "COMMIT" || sql === "ROLLBACK") commitSent = false;
              return result;
            } catch (error) {
              if (sql === "COMMIT" && (["40001", "40P01"].includes(error?.code) || /^23[0-9A-Z]{3}$/.test(error?.code ?? "") && error.severity === "ERROR")) commitSent = false;
              throw error;
            }
          } };
        try {
          await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
          const sqlMs = Math.min(limits.sqlMs, remaining());
          await client.query(`SET LOCAL transaction_timeout='${remaining()}ms'; SET LOCAL statement_timeout='${sqlMs}ms';
            SET LOCAL lock_timeout='${sqlMs}ms'; SET LOCAL idle_in_transaction_session_timeout='${remaining()}ms'`);
          const role = await client.query(`SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolreplication, rolinherit,
            pg_has_role(oid,(SELECT nspowner FROM pg_namespace WHERE nspname='imulab_private'),'MEMBER') AS owns_schema,
            EXISTS (SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid) AS has_membership
            FROM pg_roles WHERE rolname=current_user`);
          if (role.rowCount !== 1 || Object.values(role.rows[0]).some(Boolean)) throw errorFor("ACCESS_DENIED");
          await client.query(`SELECT set_config('imulab.environment',$1,true),set_config('imulab.principal_id',$2,true),
            set_config('imulab.request_id',$3,true)`, [binding.environment, operatorRole, request.requestId]);
          const clock = createSessionClock({ client, source: binding, signal });
          const result = await work(client, clock);
          await clock.read();
          await client.query("COMMIT");
          return result;
        } catch (error) {
          if (commitSent) { discard(); throw errorFor("COMMIT_OUTCOME_UNKNOWN"); }
          try { await client.query("ROLLBACK"); } catch { discard(); throw errorFor("AUTHENTICATION_UNAVAILABLE"); }
          if (!["40001", "40P01"].includes(error?.code)) throw error;
          if (attempt === 3) throw errorFor("TRANSACTION_CONFLICT");
        } finally { release(false); }
        await wait(() => new Promise(resolve => setTimeout(resolve, randomInt(5, 26) * attempt)), remaining());
      }
    };
    try {
      return await transact(async client => {
        const approval = (await client.query(`SELECT * FROM imulab_private.identity_bootstraps
          WHERE environment=$1 AND issuer=$2 AND id=$3`, [binding.environment, binding.issuer, request.approvalId])).rows[0];
        if (!approval) throw errorFor("ACCESS_DENIED");
        await client.query(`INSERT INTO imulab_private.subject_mappings(environment,issuer,external_subject,subject_id)
          VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [binding.environment, binding.issuer, approval.external_subject, approval.subject_id]);
        const mapping = (await client.query(`SELECT subject_id FROM imulab_private.subject_mappings
          WHERE environment=$1 AND issuer=$2 AND external_subject=$3`, [binding.environment, binding.issuer, approval.external_subject])).rows[0];
        if (mapping?.subject_id !== approval.subject_id) throw errorFor("ACCESS_DENIED");
        const existing = (await client.query(`SELECT bootstrap_id FROM imulab_private.identity_principals
          WHERE environment=$1 AND subject_id=$2`, [binding.environment, approval.subject_id])).rows[0];
        if (existing && existing.bootstrap_id !== approval.id) throw errorFor("ACCESS_DENIED");
        if (existing) return Object.freeze({ subjectId: approval.subject_id, role: approval.role });
        await client.query(`INSERT INTO imulab_private.identity_principals
          (environment,subject_id,issuer,external_subject,client_id,partner_id,role,bootstrap_id)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [binding.environment, approval.subject_id, binding.issuer, approval.external_subject, approval.client_id, approval.partner_id, approval.role, approval.id]);
        const principal = (await client.query(`SELECT bootstrap_id FROM imulab_private.identity_principals
          WHERE environment=$1 AND issuer=$2 AND subject_id=$3`, [binding.environment, binding.issuer, approval.subject_id])).rows[0];
        if (principal?.bootstrap_id !== approval.id) throw errorFor("ACCESS_DENIED");
        return Object.freeze({ subjectId: approval.subject_id, role: approval.role });
      });
    } catch (error) {
      if (["ACCESS_DENIED", "23505", "23514", "23503", "42501"].includes(error?.code)) {
        try {
          await transact(async (client, clock) => {
            await client.query(`INSERT INTO imulab_private.identity_audit(environment,id,request_id,action,occurred_at,operator_role)
              VALUES ($1,$2,$3,'bootstrap_rejected',$4,$5)`,
            [binding.environment, randomUUID(), request.requestId, new Date(await clock.read()).toISOString(), operatorRole]);
          });
        } catch (auditError) { throw errorFor(auditError?.code === "COMMIT_OUTCOME_UNKNOWN" ? auditError.code : "AUTHENTICATION_UNAVAILABLE"); }
        throw errorFor("ACCESS_DENIED");
      }
      throw errorFor(["COMMIT_OUTCOME_UNKNOWN", "TRANSACTION_CONFLICT"].includes(error?.code) ? error.code : "AUTHENTICATION_UNAVAILABLE");
    } finally { clearTimeout(timer); controller.abort(); }
  } });
}
