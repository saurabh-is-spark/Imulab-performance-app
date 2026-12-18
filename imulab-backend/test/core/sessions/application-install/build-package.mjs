import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";

export const sourceHashes = Object.freeze({
  "src/persistence/migrate.mjs": "2e008fd40266b955ea09737aec9092c050fbbe8f16ff0db547b466956dc05642",
  "src/persistence/errors.mjs": "54151a7995357a251fbdcc441e723594f3cc7980dd55c118322d3dc5315d1950",
  "src/persistence/migrations/0001_repository.sql": "34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926",
  "src/persistence/migrations/0002_legacy_records.sql": "ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55",
  "src/persistence/migrations/0003_trusted_sessions.sql": "7d18406f61131212749aabb422457c10b00fc1452409c6790fc5cd0e6ff7f121",
});
export const target = Object.freeze({ projectRef: "rmypuzdijophgopiyixy", environment: "staging", database: "postgres",
  owner: "postgres", serverVersion: "170006", runtimeRole: "imulab_session_runtime", operatorRole: "imulab_identity_operator" });
export const providerSnapshotSql = `SELECT jsonb_build_object(
  'hook_schema',(SELECT jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text)
    FROM pg_namespace WHERE nspname='imulab_staging_session_claims'),
  'defaults',(SELECT coalesce(jsonb_agg(jsonb_build_object('schema',coalesce(namespace.nspname,'GLOBAL'),
    'type',defaults.defaclobjtype,'acl',defaults.defaclacl::text) ORDER BY coalesce(namespace.nspname,'GLOBAL') COLLATE "C",defaults.defaclobjtype),'[]')
    FROM pg_default_acl defaults LEFT JOIN pg_namespace namespace ON namespace.oid=defaults.defaclnamespace WHERE defaclrole='postgres'::regrole),
  'events',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',event.evtname,'event',event.evtevent,'enabled',event.evtenabled,
    'schema',namespace.nspname,'function',routine.proname,'arguments',pg_get_function_identity_arguments(routine.oid),
    'owner',pg_get_userbyid(event.evtowner)) ORDER BY event.evtname COLLATE "C"),'[]')
    FROM pg_event_trigger event JOIN pg_proc routine ON routine.oid=event.evtfoid JOIN pg_namespace namespace ON namespace.oid=routine.pronamespace)
) AS provider_metadata`;

export const metadataSql = `SELECT jsonb_build_object(
  'schema',(SELECT jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text) FROM pg_namespace WHERE nspname='imulab_private'),
  'roles',(SELECT jsonb_agg(jsonb_build_object('name',rolname,'login',rolcanlogin,'super',rolsuper,'createdb',rolcreatedb,
    'createrole',rolcreaterole,'inherit',rolinherit,'replication',rolreplication,'bypassrls',rolbypassrls,'config',rolconfig)
    ORDER BY rolname COLLATE "C") FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')),
  'unexpected_memberships',(SELECT coalesce(jsonb_agg(jsonb_build_object('role',pg_get_userbyid(roleid),'member',pg_get_userbyid(member))
    ORDER BY pg_get_userbyid(roleid) COLLATE "C",pg_get_userbyid(member) COLLATE "C"),'[]') FROM pg_auth_members
    WHERE member IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator'))
    OR roleid IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')) AND member<>'postgres'::regrole),
  'ledger',(SELECT jsonb_agg(jsonb_build_object('version',version,'name',name,'checksum',checksum) ORDER BY version) FROM imulab_private.schema_migrations),
  'relations',(SELECT jsonb_agg(jsonb_build_object('name',relname,'kind',relkind,'owner',pg_get_userbyid(relowner),
    'rls',relrowsecurity,'forced',relforcerowsecurity,'acl',relacl::text) ORDER BY relname COLLATE "C")
    FROM pg_class WHERE relnamespace='imulab_private'::regnamespace AND relkind IN ('r','p','v','m','S','f')),
  'columns',(SELECT jsonb_agg(jsonb_build_object('table',relation.relname,'name',attribute.attname,
    'type',format_type(attribute.atttypid,attribute.atttypmod),'not_null',attribute.attnotnull,'acl',attribute.attacl::text,
    'default',pg_get_expr(definition.adbin,definition.adrelid)) ORDER BY relation.relname COLLATE "C",attribute.attnum)
    FROM pg_attribute attribute JOIN pg_class relation ON relation.oid=attribute.attrelid
    LEFT JOIN pg_attrdef definition ON definition.adrelid=attribute.attrelid AND definition.adnum=attribute.attnum
    WHERE relation.relnamespace='imulab_private'::regnamespace AND relation.relkind IN ('r','p') AND attribute.attnum>0 AND NOT attribute.attisdropped),
  'constraints',(SELECT jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid))
    ORDER BY conrelid::regclass::text COLLATE "C",conname COLLATE "C") FROM pg_constraint WHERE connamespace='imulab_private'::regnamespace),
  'indexes',(SELECT jsonb_agg(jsonb_build_object('name',indexrelid::regclass::text,'definition',pg_get_indexdef(indexrelid),
    'valid',indisvalid,'ready',indisready) ORDER BY indexrelid::regclass::text COLLATE "C") FROM pg_index
    JOIN pg_class relation ON relation.oid=indrelid WHERE relation.relnamespace='imulab_private'::regnamespace),
  'functions',(SELECT jsonb_agg(jsonb_build_object('name',proname,'arguments',pg_get_function_identity_arguments(oid),
    'owner',pg_get_userbyid(proowner),'acl',proacl::text,'definition',pg_get_functiondef(oid))
    ORDER BY proname COLLATE "C",pg_get_function_identity_arguments(oid) COLLATE "C") FROM pg_proc WHERE pronamespace='imulab_private'::regnamespace),
  'triggers',(SELECT jsonb_agg(jsonb_build_object('name',tgname,'table',tgrelid::regclass::text,'enabled',tgenabled,'definition',pg_get_triggerdef(trigger.oid))
    ORDER BY tgrelid::regclass::text COLLATE "C",tgname COLLATE "C") FROM pg_trigger trigger JOIN pg_class relation ON relation.oid=tgrelid
    WHERE relation.relnamespace='imulab_private'::regnamespace AND NOT tgisinternal),
  'policies',(SELECT jsonb_agg(jsonb_build_object('table',polrelid::regclass::text,'name',polname,'permissive',polpermissive,'command',polcmd,
    'roles',(SELECT array_agg(CASE WHEN role_id=0 THEN 'PUBLIC' ELSE pg_get_userbyid(role_id) END ORDER BY role_id) FROM unnest(polroles) role_id),
    'using',pg_get_expr(polqual,polrelid),'check',pg_get_expr(polwithcheck,polrelid)) ORDER BY polrelid::regclass::text COLLATE "C",polname COLLATE "C")
    FROM pg_policy JOIN pg_class relation ON relation.oid=polrelid WHERE relation.relnamespace='imulab_private'::regnamespace)
) AS metadata`;

const contextCheck = `DO $context$
BEGIN
  IF current_database()<>'postgres' OR current_user<>'postgres' OR current_setting('server_version_num')<>'170006'
    OR NOT (SELECT rolcreaterole OR rolsuper FROM pg_roles WHERE rolname=current_user) THEN
    RAISE EXCEPTION 'INSTALL_TARGET_PRECONDITION_FAILED';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='imulab_staging_session_claims' AND nspowner='postgres'::regrole
    AND nspacl::text='{postgres=UC/postgres,supabase_auth_admin=U/postgres}') THEN RAISE EXCEPTION 'INSTALL_HOOK_METADATA_DRIFT'; END IF;
  IF EXISTS (SELECT 1 FROM pg_default_acl WHERE defaclrole='postgres'::regrole AND defaclnamespace=0) THEN
    RAISE EXCEPTION 'INSTALL_GLOBAL_DEFAULT_ACL_UNREVIEWED';
  END IF;
END $context$`;
const emptyCheck = `DO $empty$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='imulab_private')
    OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')) THEN
    RAISE EXCEPTION 'INSTALL_REQUIRES_EMPTY_APPLICATION_STORE';
  END IF;
END $empty$`;
const settings = `SET LOCAL search_path=pg_catalog; SET LOCAL standard_conforming_strings=on;
SET LOCAL transaction_timeout='120s'; SET LOCAL statement_timeout='30s'; SET LOCAL lock_timeout='5s';
SET LOCAL idle_in_transaction_session_timeout='120s'`;
const literal = value => {
  if (value === null) return "NULL";
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  if (Number.isSafeInteger(value)) return String(value);
  throw new Error("INSTALL_UNSUPPORTED_SQL_PARAMETER");
};
const statement = (sql, values) => (values ? sql.replace(/\$(\d+)\b/g, (match, index) => literal(values[Number(index) - 1])) : sql).trim().replace(/;$/, "") + ";\n";
const digestQuery = `SELECT encode(sha256(convert_to(metadata::text,'UTF8')),'hex') AS digest, metadata FROM (${metadataSql}) proof`;
const proofCheck = digest => `DO $proof$
DECLARE observed text;
BEGIN
  SELECT digest INTO observed FROM (${digestQuery}) result;
  IF observed IS DISTINCT FROM '${digest}' THEN RAISE EXCEPTION 'INSTALL_APPLICATION_METADATA_MISMATCH'; END IF;
END $proof$`;
const receipt = (digest, state = "metadata_verified_before_commit") => `SELECT jsonb_build_object('state','${state}','project_ref','${target.projectRef}',
  'database',current_database(),'owner',current_user,'server_version_num',current_setting('server_version_num'),
  'application_metadata_sha256','${digest}','roles_have_login',false,'migration_versions',jsonb_build_array(1,2,3)) AS installation_receipt`;

export async function buildLocalInstallPackage(client) {
  const host = client?.connectionParameters?.host;
  if (typeof host !== "string" || !/\/ic04-[a-zA-Z0-9]+\/sock$/.test(await realpath(host)) || (await stat(host)).mode % 512 !== 448) {
    throw new Error("INSTALL_BUILDER_REQUIRES_DISPOSABLE_LOCAL_SOCKET");
  }
  for (const [path, expected] of Object.entries(sourceHashes)) {
    // The accepted inputs are frozen copies inside this package (see accepted/README.md), not the live files.
    if (createHash("sha256").update(await readFile(new URL(`./accepted/${path.replace(/^src\//, "")}`, import.meta.url))).digest("hex") !== expected) {
      throw new Error("INSTALL_ACCEPTED_SOURCE_HASH_MISMATCH");
    }
  }
  const accepted = await import("./accepted/persistence/migrate.mjs");
  const recorded = [];
  const execute = async (sql, values) => {
    const result = await client.query(sql, values);
    recorded.push(statement(sql, values));
    if (sql.includes("SELECT tablename FROM pg_tables")) result.rows.sort((left, right) => left.tablename < right.tablename ? -1 : left.tablename > right.tablename ? 1 : 0);
    return result;
  };
  let phase = 0;
  let active;
  const acceptedPool = { async connect() {
    if (active) throw new Error("INSTALL_PHASE_OVERLAP");
    const name = `accepted_phase_${++phase}`;
    return { release(broken) { if (broken || active) throw new Error("INSTALL_PHASE_INCOMPLETE"); }, async query(sql, values) {
      if (sql === "BEGIN") { active = name; return execute(`SAVEPOINT ${name}`); }
      if (sql === "COMMIT") { const result = await execute(`RELEASE SAVEPOINT ${name}`); active = null; return result; }
      if (sql === "ROLLBACK") {
        await execute(`ROLLBACK TO SAVEPOINT ${name}`); const result = await execute(`RELEASE SAVEPOINT ${name}`); active = null; return result;
      }
      if (sql === "SELECT pg_advisory_lock(19482026, 4)") return execute("SELECT pg_advisory_xact_lock(19482026, 4)");
      if (sql === "SELECT pg_advisory_unlock(19482026, 4)") return execute("SELECT true AS transaction_lock_released_at_commit");
      return execute(sql, values);
    } };
  } };
  await execute("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await execute(settings);
    await execute("SELECT pg_advisory_xact_lock(19482026, 4)");
    await execute(contextCheck); await execute(emptyCheck);
    await execute(`SELECT set_config('imulab.install_provider_snapshot',(${providerSnapshotSql})::text,true)`);
    for (const role of [target.runtimeRole, target.operatorRole]) await execute(`CREATE ROLE ${role}
      NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD NULL`);
    await accepted.migrate(acceptedPool);
    await accepted.grantRuntime(acceptedPool, target.runtimeRole);
    await accepted.grantIdentityOperator(acceptedPool, { role: target.operatorRole, environment: target.environment,
      issuer: `https://${target.projectRef}.supabase.co/auth/v1` });
    const metadata = (await client.query(digestQuery)).rows[0];
    if (!/^[a-f0-9]{64}$/.test(metadata.digest) || active || phase !== 3) throw new Error("INSTALL_PROOF_INCOMPLETE");
    await execute(`DO $provider$ BEGIN
      IF current_setting('imulab.install_provider_snapshot')::jsonb IS DISTINCT FROM (${providerSnapshotSql}) THEN
        RAISE EXCEPTION 'INSTALL_PROVIDER_METADATA_CHANGED';
      END IF;
    END $provider$`);
    await execute(proofCheck(metadata.digest));
    await execute(receipt(metadata.digest));
    const header = `-- Generated from accepted 24075d0 migrations/grants; no hand-maintained grant implementation.\n-- Target ${target.projectRef}, postgres, PostgreSQL17.6; requires separate TL managed approval.\n`;
    const installSql = header + recorded.join("\n") + "\nCOMMIT;\n";
    const verifySql = header + ["BEGIN READ ONLY", settings, contextCheck, proofCheck(metadata.digest), receipt(metadata.digest, "metadata_verified_read_only"), "COMMIT"].map(sql => statement(sql)).join("\n");
    return { installSql, verifySql, manifest: { acceptedCommit: "24075d00c8d10b298924a8ea3c3273edfbb817df", target,
      sourceHashes, applicationMetadataSha256: metadata.digest,
      installSqlSha256: createHash("sha256").update(installSql).digest("hex"),
      verifySqlSha256: createHash("sha256").update(verifySql).digest("hex") } };
  } finally { await client.query("ROLLBACK"); }
}
