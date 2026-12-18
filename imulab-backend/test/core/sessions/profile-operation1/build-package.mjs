// Operation 1 (database only) for the profile milestone: a deterministic generator for three reviewed SQL
// scripts. Nothing here connects to anything. The scripts are submitted once in the staging dashboard SQL
// session only after independent QA and the user's specific approval, as the earlier install was.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";

const here = new URL("./", import.meta.url);
const sha256 = value => createHash("sha256").update(value).digest("hex");
const hex64 = /^[a-f0-9]{64}$/;
export const loadPins = () => JSON.parse(readFileSync(new URL("pins.json", here), "utf8"));

// Pinned inputs: the migration under review and the three accepted migrations already on staging.
export const pinned = Object.freeze({
  migration4: "0004_athlete_profiles.sql",
  ledger: Object.freeze([
    ["0001_repository.sql", "34b09e82bb2549e8c72e00e8c7dd3eb4e42f2678006abb6f36741456fa324926"],
    ["0002_legacy_records.sql", "ba7e3de84d1f5f507ee4dc83c8f3046137a2f39b3022f7cd67ffd5fc86211b55"],
    ["0003_trusted_sessions.sql", "7d18406f61131212749aabb422457c10b00fc1452409c6790fc5cd0e6ff7f121"],
  ]),
});

export const staging = Object.freeze({
  projectRef: "rmypuzdijophgopiyixy", environment: "staging", database: "postgres", owner: "postgres", serverVersion: "170006",
  issuer: "https://rmypuzdijophgopiyixy.supabase.co/auth/v1", runtimeRole: "imulab_session_runtime", operatorRole: "imulab_identity_operator",
  a: Object.freeze({ subjectId: "e1-app-client-a-v1", externalSubject: "d9cba130-64e3-4a90-87c1-70a362e0b3d6" }),
  b: Object.freeze({ subjectId: "e1-app-client-b-v1", externalSubject: "df80f9df-efc7-4500-99af-b558ce200f65",
    approvalId: "6f0d2b1e-3c1a-4f57-9a38-5d8c7e2b9a41", requestId: "b3a7c9d2-81e4-4c06-a5f9-2e6d10c4f873",
    approvedBy: "user-approved:core08-profile-operation-1" }),
  capabilities: Object.freeze(["profile.read", "profile.write"]),
});

const identifier = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,127}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const literal = value => {
  if (typeof value !== "string" || !identifier.test(value)) throw new Error("OP1_UNSAFE_LITERAL");
  return `'${value}'`;
};
const uuidLiteral = value => {
  if (typeof value !== "string" || !uuid.test(value)) throw new Error("OP1_UNSAFE_UUID");
  return `'${value}'::uuid`;
};
const quoted = role => {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(role)) throw new Error("OP1_UNSAFE_ROLE");
  return `"${role}"`;
};

function checkParams(p) {
  for (const key of ["projectRef", "environment", "database", "owner", "serverVersion", "issuer", "runtimeRole", "operatorRole"]) {
    if (key === "runtimeRole" || key === "operatorRole") quoted(p[key]); else literal(p[key]);
  }
  literal(p.a.subjectId); uuidLiteral(p.a.externalSubject);
  literal(p.b.subjectId); uuidLiteral(p.b.externalSubject); uuidLiteral(p.b.approvalId); uuidLiteral(p.b.requestId); literal(p.b.approvedBy);
  if (p.a.subjectId === p.b.subjectId || p.a.externalSubject === p.b.externalSubject) throw new Error("OP1_SAME_ATHLETE");
  for (const capability of p.capabilities) if (!/^[a-z][a-z0-9_.:-]{0,63}$/.test(capability)) throw new Error("OP1_UNSAFE_CAPABILITY");
}

// The metadata digest the reviewed install pinned (application-install/manifest.json, binding-policy fixed.installedDigest).
export const STAGING_LEGACY_METADATA_DIGEST = "7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b";

/**
 * SQL expression for the same application metadata digest the reviewed install used (roles, memberships, ledger,
 * relations, columns, constraints, indexes, functions, triggers, policies), restricted to everything that existed
 * before migration 4: the athlete_profiles table and ledger row 4 are excluded, so the value is the same before and
 * after this operation. A test proves it equals the original expression on a pristine database.
 */
export function legacyMetadataDigestSql(owner) {
  return `(SELECT encode(sha256(convert_to(metadata::text,'UTF8')),'hex') FROM (SELECT jsonb_build_object(
  'schema',(SELECT jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text) FROM pg_namespace WHERE nspname='imulab_private'),
  'roles',(SELECT jsonb_agg(jsonb_build_object('name',rolname,'login',rolcanlogin,'super',rolsuper,'createdb',rolcreatedb,
    'createrole',rolcreaterole,'inherit',rolinherit,'replication',rolreplication,'bypassrls',rolbypassrls,'config',rolconfig)
    ORDER BY rolname COLLATE "C") FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')),
  'unexpected_memberships',(SELECT coalesce(jsonb_agg(jsonb_build_object('role',pg_get_userbyid(roleid),'member',pg_get_userbyid(member))
    ORDER BY pg_get_userbyid(roleid) COLLATE "C",pg_get_userbyid(member) COLLATE "C"),'[]') FROM pg_auth_members
    WHERE member IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator'))
    OR roleid IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')) AND member<>${literal(owner)}::regrole),
  'ledger',(SELECT jsonb_agg(jsonb_build_object('version',version,'name',name,'checksum',checksum) ORDER BY version) FROM imulab_private.schema_migrations WHERE version<=3),
  'relations',(SELECT jsonb_agg(jsonb_build_object('name',relname,'kind',relkind,'owner',pg_get_userbyid(relowner),
    'rls',relrowsecurity,'forced',relforcerowsecurity,'acl',relacl::text) ORDER BY relname COLLATE "C")
    FROM pg_class WHERE relnamespace='imulab_private'::regnamespace AND relkind IN ('r','p','v','m','S','f') AND relname<>'athlete_profiles'),
  'columns',(SELECT jsonb_agg(jsonb_build_object('table',relation.relname,'name',attribute.attname,
    'type',format_type(attribute.atttypid,attribute.atttypmod),'not_null',attribute.attnotnull,'acl',attribute.attacl::text,
    'default',pg_get_expr(definition.adbin,definition.adrelid)) ORDER BY relation.relname COLLATE "C",attribute.attnum)
    FROM pg_attribute attribute JOIN pg_class relation ON relation.oid=attribute.attrelid
    LEFT JOIN pg_attrdef definition ON definition.adrelid=attribute.attrelid AND definition.adnum=attribute.attnum
    WHERE relation.relnamespace='imulab_private'::regnamespace AND relation.relkind IN ('r','p') AND attribute.attnum>0 AND NOT attribute.attisdropped AND relation.relname<>'athlete_profiles'),
  'constraints',(SELECT jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid))
    ORDER BY conrelid::regclass::text COLLATE "C",conname COLLATE "C") FROM pg_constraint WHERE connamespace='imulab_private'::regnamespace AND conrelid::regclass::text<>'imulab_private.athlete_profiles'),
  'indexes',(SELECT jsonb_agg(jsonb_build_object('name',indexrelid::regclass::text,'definition',pg_get_indexdef(indexrelid),
    'valid',indisvalid,'ready',indisready) ORDER BY indexrelid::regclass::text COLLATE "C") FROM pg_index
    JOIN pg_class relation ON relation.oid=indrelid WHERE relation.relnamespace='imulab_private'::regnamespace AND relation.relname<>'athlete_profiles'),
  'functions',(SELECT jsonb_agg(jsonb_build_object('name',proname,'arguments',pg_get_function_identity_arguments(oid),
    'owner',pg_get_userbyid(proowner),'acl',proacl::text,'definition',pg_get_functiondef(oid))
    ORDER BY proname COLLATE "C",pg_get_function_identity_arguments(oid) COLLATE "C") FROM pg_proc WHERE pronamespace='imulab_private'::regnamespace),
  'triggers',(SELECT jsonb_agg(jsonb_build_object('name',tgname,'table',tgrelid::regclass::text,'enabled',tgenabled,'definition',pg_get_triggerdef(trigger.oid))
    ORDER BY tgrelid::regclass::text COLLATE "C",tgname COLLATE "C") FROM pg_trigger trigger JOIN pg_class relation ON relation.oid=tgrelid
    WHERE relation.relnamespace='imulab_private'::regnamespace AND NOT tgisinternal AND relation.relname<>'athlete_profiles'),
  'policies',(SELECT jsonb_agg(jsonb_build_object('table',polrelid::regclass::text,'name',polname,'permissive',polpermissive,'command',polcmd,
    'roles',(SELECT array_agg(CASE WHEN role_id=0 THEN 'PUBLIC' ELSE pg_get_userbyid(role_id) END ORDER BY role_id) FROM unnest(polroles) role_id),
    'using',pg_get_expr(polqual,polrelid),'check',pg_get_expr(polwithcheck,polrelid)) ORDER BY polrelid::regclass::text COLLATE "C",polname COLLATE "C")
    FROM pg_policy JOIN pg_class relation ON relation.oid=polrelid WHERE relation.relnamespace='imulab_private'::regnamespace AND relation.relname<>'athlete_profiles')
) AS metadata) legacy)`;
}

/** SQL expression digesting the exact definition of imulab_private.athlete_profiles; the owner name is tokenised so staging and rehearsal agree. */
export function tableDefinitionDigestSql() {
  const T = "'imulab_private.athlete_profiles'::regclass";
  return `(SELECT encode(sha256(convert_to(definition::text,'UTF8')),'hex') FROM (SELECT jsonb_build_object(
  'relation',(SELECT jsonb_build_object('kind',relkind,'persistence',relpersistence,'replica_identity',relreplident,'rls',relrowsecurity,'forced',relforcerowsecurity,
    'acl',replace(relacl::text,pg_get_userbyid(relowner),'<owner>'),'options',reloptions) FROM pg_class WHERE oid=${T}),
  'publications',(SELECT coalesce(jsonb_agg(pubname ORDER BY pubname COLLATE "C"),'[]'::jsonb) FROM pg_publication_tables WHERE schemaname='imulab_private' AND tablename='athlete_profiles'),
  'rules',(SELECT coalesce(jsonb_agg(rulename ORDER BY rulename COLLATE "C"),'[]'::jsonb) FROM pg_rewrite WHERE ev_class=${T}),
  'columns',(SELECT jsonb_agg(jsonb_build_object('name',attribute.attname,'type',format_type(attribute.atttypid,attribute.atttypmod),'not_null',attribute.attnotnull,
    'acl',attribute.attacl::text,'default',pg_get_expr(definition.adbin,definition.adrelid),'generated',attribute.attgenerated) ORDER BY attribute.attnum)
    FROM pg_attribute attribute LEFT JOIN pg_attrdef definition ON definition.adrelid=attribute.attrelid AND definition.adnum=attribute.attnum
    WHERE attribute.attrelid=${T} AND attribute.attnum>0 AND NOT attribute.attisdropped),
  'constraints',(SELECT jsonb_agg(jsonb_build_object('name',conname,'type',contype,'validated',convalidated,'definition',pg_get_constraintdef(oid)) ORDER BY conname COLLATE "C")
    FROM pg_constraint WHERE conrelid=${T}),
  'indexes',(SELECT jsonb_agg(jsonb_build_object('name',indexrelid::regclass::text,'definition',pg_get_indexdef(indexrelid),'valid',indisvalid,'ready',indisready) ORDER BY indexrelid::regclass::text COLLATE "C")
    FROM pg_index WHERE indrelid=${T}),
  'triggers',(SELECT jsonb_agg(jsonb_build_object('name',tgname,'enabled',tgenabled,'definition',pg_get_triggerdef(oid)) ORDER BY tgname COLLATE "C")
    FROM pg_trigger WHERE tgrelid=${T} AND NOT tgisinternal),
  'policies',(SELECT jsonb_agg(jsonb_build_object('name',polname,'permissive',polpermissive,'command',polcmd,
    'roles',(SELECT array_agg(CASE WHEN role_id=0 THEN 'PUBLIC' ELSE pg_get_userbyid(role_id) END ORDER BY role_id) FROM unnest(polroles) role_id),
    'using',pg_get_expr(polqual,polrelid),'check',pg_get_expr(polwithcheck,polrelid)) ORDER BY polname COLLATE "C") FROM pg_policy WHERE polrelid=${T})
) AS definition) table_definition)`;
}

const timeouts = `SET LOCAL search_path=pg_catalog; SET LOCAL standard_conforming_strings=on;
SET LOCAL transaction_timeout='120s'; SET LOCAL statement_timeout='30s'; SET LOCAL lock_timeout='5s';
SET LOCAL idle_in_transaction_session_timeout='120s';`;

const ledgerArray = (rows, extra) => `ARRAY[${[...rows.map(([name, sum], i) => `'${i + 1}:${name}:${sum}'`), ...(extra ? [`'4:${extra[0]}:${extra[1]}'`] : [])].join(", ")}]::text[]`;

export function buildOperation1(params, migration4Sql) {
  const p = params; checkParams(p);
  const TD = p.tableDefinitionDigest ?? loadPins().tableDefinitionDigest;
  const LD = p.legacyMetadataDigest;
  if (!hex64.test(TD ?? "") || !hex64.test(LD ?? "")) throw new Error("OP1_DIGEST_REQUIRED");
  const legacyDigest = legacyMetadataDigestSql(p.owner); const tableDigest = tableDefinitionDigestSql();
  const expectedAcl = `{${p.owner}=arwdDxtm/${p.owner},${p.runtimeRole}=arw/${p.owner}}`;
  const fenceRevision = 1 + p.capabilities.length;
  const E = literal(p.environment); const I = literal(p.issuer); const R = quoted(p.runtimeRole); const O = quoted(p.operatorRole);
  const A = literal(p.a.subjectId); const AX = uuidLiteral(p.a.externalSubject); const AXT = literal(p.a.externalSubject);
  const B = literal(p.b.subjectId); const BX = uuidLiteral(p.b.externalSubject); const BXT = literal(p.b.externalSubject);
  const m4 = [pinned.migration4, sha256(migration4Sql)];
  const ledger3 = ledgerArray(pinned.ledger); const ledger4 = ledgerArray(pinned.ledger, m4);
  const caps = p.capabilities.map(c => `'${c}'`).join(", ");
  const roles = `${literal(p.runtimeRole)}, ${literal(p.operatorRole)}`;
  const target = `-- Target ${p.projectRef}, ${p.database}, PostgreSQL 17.6, owner ${p.owner}, environment ${p.environment}.`;

  const preflight = `DO $preflight$
BEGIN
  IF current_database()<>${literal(p.database)} OR current_user<>${literal(p.owner)} OR current_setting('server_version_num')<>${literal(p.serverVersion)} THEN
    RAISE EXCEPTION 'OP1_TARGET_MISMATCH'; END IF;
  IF (SELECT array_agg(version||':'||name||':'||checksum ORDER BY version) FROM imulab_private.schema_migrations) IS DISTINCT FROM ${ledger3} THEN
    RAISE EXCEPTION 'OP1_LEDGER_MISMATCH'; END IF;
  IF to_regclass('imulab_private.athlete_profiles') IS NOT NULL THEN RAISE EXCEPTION 'OP1_TABLE_EXISTS'; END IF;
  IF (SELECT count(*) FROM pg_roles WHERE rolname IN (${roles}) AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole
      AND NOT rolinherit AND NOT rolreplication AND NOT rolbypassrls AND rolconfig IS NULL) <> 2 THEN RAISE EXCEPTION 'OP1_ROLE_DRIFT'; END IF;
  IF EXISTS (SELECT 1 FROM pg_stat_activity WHERE usename IN (${roles})) THEN RAISE EXCEPTION 'OP1_ROLE_CONNECTED'; END IF;
  -- Everything that existed before migration 4 (roles, memberships, schema ACL, functions, triggers, policies, columns...) must be as installed.
  IF ${legacyDigest} IS DISTINCT FROM '${LD}' THEN RAISE EXCEPTION 'OP1_METADATA_DRIFT'; END IF;
  -- No default privileges that would silently grant access to the new table (the earlier install refused these too).
  IF EXISTS (SELECT 1 FROM pg_default_acl WHERE defaclrole=${literal(p.owner)}::regrole AND defaclnamespace=0)
    OR EXISTS (SELECT 1 FROM pg_default_acl WHERE defaclnamespace='imulab_private'::regnamespace) THEN RAISE EXCEPTION 'OP1_DEFAULT_ACL'; END IF;
  IF EXISTS (SELECT 1 FROM imulab_private.identity_sessions WHERE environment=${E} AND subject_id=${A}) THEN RAISE EXCEPTION 'OP1_A_SESSIONS'; END IF;
  -- Nothing may publish the new table or react to inserts into the application tables.
  IF EXISTS (SELECT 1 FROM pg_publication WHERE puballtables)
    OR EXISTS (SELECT 1 FROM pg_publication_namespace WHERE pnnspid='imulab_private'::regnamespace)
    OR EXISTS (SELECT 1 FROM pg_publication_rel r JOIN pg_class c ON c.oid=r.prrelid WHERE c.relnamespace='imulab_private'::regnamespace) THEN RAISE EXCEPTION 'OP1_PUBLICATION'; END IF;
  IF EXISTS (SELECT 1 FROM pg_rewrite r JOIN pg_class c ON c.oid=r.ev_class WHERE c.relnamespace='imulab_private'::regnamespace) THEN RAISE EXCEPTION 'OP1_RULES'; END IF;
  IF (SELECT count(*) FROM imulab_private.identity_principals WHERE environment=${E} AND subject_id=${A} AND issuer=${I} AND external_subject=${AX}
      AND client_id=${A} AND partner_id IS NULL AND role='client' AND enabled) <> 1 THEN RAISE EXCEPTION 'OP1_A_NOT_BOUND'; END IF;
  IF (SELECT count(*) FROM imulab_private.fences WHERE environment=${E} AND id='identity:'||${A} AND enabled AND revision=1) <> 1 THEN RAISE EXCEPTION 'OP1_A_FENCE'; END IF;
  IF EXISTS (SELECT 1 FROM imulab_private.users WHERE environment=${E} AND id=${B})
    OR EXISTS (SELECT 1 FROM imulab_private.identity_bootstraps WHERE environment=${E} AND (subject_id=${B} OR external_subject=${BX} OR id=${uuidLiteral(p.b.approvalId)}))
    OR EXISTS (SELECT 1 FROM imulab_private.subject_mappings WHERE environment=${E} AND (subject_id=${B} OR external_subject=${BXT}))
    OR EXISTS (SELECT 1 FROM imulab_private.identity_principals WHERE environment=${E} AND (subject_id=${B} OR external_subject=${BX}))
    OR EXISTS (SELECT 1 FROM imulab_private.fences WHERE environment=${E} AND id='identity:'||${B})
    OR EXISTS (SELECT 1 FROM imulab_private.identity_sessions WHERE environment=${E} AND subject_id=${B})
  THEN RAISE EXCEPTION 'OP1_B_PRESENT'; END IF;
  IF EXISTS (SELECT 1 FROM imulab_private.identity_capabilities WHERE environment=${E} AND subject_id IN (${A}, ${B})) THEN RAISE EXCEPTION 'OP1_CAPABILITIES_PRESENT'; END IF;
  IF EXISTS (SELECT 1 FROM imulab_private.identity_audit WHERE environment=${E} AND request_id=${uuidLiteral(p.b.requestId)}) THEN RAISE EXCEPTION 'OP1_REQUEST_REUSED'; END IF;
END $preflight$;`;

  const bind = `SELECT set_config('imulab.environment', ${E}, true), set_config('imulab.principal_id', ${literal(p.owner)}, true),
  set_config('imulab.request_id', '${p.b.requestId}', true);

INSERT INTO imulab_private.users(environment, id, data) VALUES (${E}, ${B}, jsonb_build_object('id', ${B}::text));
INSERT INTO imulab_private.identity_bootstraps(environment, id, subject_id, issuer, external_subject, client_id, partner_id, role, approved_by, approved_at)
  VALUES (${E}, ${uuidLiteral(p.b.approvalId)}, ${B}, ${I}, ${BX}, ${B}, NULL, 'client', ${literal(p.b.approvedBy)}, clock_timestamp());
INSERT INTO imulab_private.subject_mappings(environment, issuer, external_subject, subject_id) VALUES (${E}, ${I}, ${BXT}, ${B});
INSERT INTO imulab_private.identity_principals(environment, subject_id, issuer, external_subject, client_id, partner_id, role, bootstrap_id)
  VALUES (${E}, ${B}, ${I}, ${BX}, ${B}, NULL, 'client', ${uuidLiteral(p.b.approvalId)});

INSERT INTO imulab_private.identity_capabilities(environment, subject_id, capability)
  SELECT ${E}, subject, capability FROM (VALUES (${A}), (${B})) AS athletes(subject) CROSS JOIN (VALUES ${p.capabilities.map(c => `('${c}')`).join(", ")}) AS granted(capability)
  ORDER BY subject, capability;`;

  const proof = `DO $proof$
DECLARE acl text;
BEGIN
  IF (SELECT array_agg(version||':'||name||':'||checksum ORDER BY version) FROM imulab_private.schema_migrations) IS DISTINCT FROM ${ledger4} THEN RAISE EXCEPTION 'OP1_PROOF_LEDGER'; END IF;
  IF ${legacyDigest} IS DISTINCT FROM '${LD}' THEN RAISE EXCEPTION 'OP1_PROOF_LEGACY_METADATA'; END IF;
  IF ${tableDigest} IS DISTINCT FROM '${TD}' THEN RAISE EXCEPTION 'OP1_PROOF_TABLE_DEFINITION'; END IF;
  IF (SELECT relacl::text FROM pg_class WHERE oid='imulab_private.athlete_profiles'::regclass) IS DISTINCT FROM '${expectedAcl}' THEN RAISE EXCEPTION 'OP1_PROOF_ACL'; END IF;
  IF (SELECT count(*) FROM imulab_private.fences WHERE environment=${E} AND id IN ('identity:'||${A}, 'identity:'||${B}) AND enabled AND revision=${fenceRevision}) <> 2 THEN RAISE EXCEPTION 'OP1_PROOF_FENCES'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.oid='imulab_private.athlete_profiles'::regclass AND c.relrowsecurity AND c.relforcerowsecurity AND c.relowner=${literal(p.owner)}::regrole) THEN
    RAISE EXCEPTION 'OP1_PROOF_RLS'; END IF;
  IF (SELECT count(*) FROM pg_policy WHERE polrelid='imulab_private.athlete_profiles'::regclass AND polname='transaction_principal') <> 1
    OR (SELECT count(*) FROM pg_policy WHERE polrelid='imulab_private.athlete_profiles'::regclass) <> 1 THEN RAISE EXCEPTION 'OP1_PROOF_POLICY'; END IF;
  IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='imulab_private.athlete_profiles'::regclass AND NOT tgisinternal AND tgname IN ('retain_revision','retain_record')) <> 2 THEN
    RAISE EXCEPTION 'OP1_PROOF_TRIGGERS'; END IF;
  FOR acl IN SELECT unnest(ARRAY['SELECT','INSERT','UPDATE']) LOOP
    IF NOT has_table_privilege(${literal(p.runtimeRole)}, 'imulab_private.athlete_profiles', acl) THEN RAISE EXCEPTION 'OP1_PROOF_RUNTIME_MISSING'; END IF;
  END LOOP;
  FOR acl IN SELECT unnest(ARRAY['DELETE','TRUNCATE','REFERENCES','TRIGGER']) LOOP
    IF has_table_privilege(${literal(p.runtimeRole)}, 'imulab_private.athlete_profiles', acl) THEN RAISE EXCEPTION 'OP1_PROOF_RUNTIME_EXCESS'; END IF;
  END LOOP;
  IF has_table_privilege(${literal(p.operatorRole)}, 'imulab_private.athlete_profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    OR has_table_privilege('public', 'imulab_private.athlete_profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN RAISE EXCEPTION 'OP1_PROOF_OTHER_ACCESS'; END IF;
  IF (SELECT count(*) FROM imulab_private.users WHERE environment=${E} AND id=${B} AND revision=1 AND data=jsonb_build_object('id', ${B}::text)) <> 1
    OR (SELECT count(*) FROM imulab_private.record_history WHERE environment=${E} AND collection='users' AND id=${B} AND revision=1) <> 1 THEN RAISE EXCEPTION 'OP1_PROOF_B_USER'; END IF;
  IF (SELECT count(*) FROM imulab_private.identity_principals WHERE environment=${E} AND subject_id=${B} AND issuer=${I} AND external_subject=${BX} AND client_id=${B}
      AND partner_id IS NULL AND role='client' AND enabled AND bootstrap_id=${uuidLiteral(p.b.approvalId)}) <> 1
    OR (SELECT count(*) FROM imulab_private.subject_mappings WHERE environment=${E} AND issuer=${I} AND external_subject=${BXT} AND subject_id=${B}) <> 1
    OR (SELECT count(*) FROM imulab_private.fences WHERE environment=${E} AND id='identity:'||${B} AND enabled) <> 1
    OR (SELECT count(*) FROM imulab_private.identity_audit WHERE environment=${E} AND subject_id=${B} AND action='bootstrap_approved' AND request_id=${uuidLiteral(p.b.requestId)}) <> 1 THEN
    RAISE EXCEPTION 'OP1_PROOF_B_BINDING'; END IF;
  IF (SELECT array_agg(subject_id||':'||capability ORDER BY subject_id, capability) FROM imulab_private.identity_capabilities WHERE environment=${E})
      IS DISTINCT FROM (SELECT array_agg(s||':'||c ORDER BY s, c) FROM (VALUES (${A}), (${B})) x(s) CROSS JOIN (VALUES ${p.capabilities.map(c => `('${c}')`).join(", ")}) y(c)) THEN
    RAISE EXCEPTION 'OP1_PROOF_CAPABILITIES'; END IF;
  IF EXISTS (SELECT 1 FROM imulab_private.identity_sessions WHERE environment=${E} AND subject_id=${B}) THEN RAISE EXCEPTION 'OP1_PROOF_SESSIONS'; END IF;
  IF (SELECT count(*) FROM imulab_private.users WHERE environment=${E} AND id=${A} AND revision=1) <> 1 THEN RAISE EXCEPTION 'OP1_PROOF_A_CHANGED'; END IF;
END $proof$;`;

  const installSql = `-- Profile milestone Operation 1 (database only). Generated by build-package.mjs from pinned inputs.
${target}
-- Requires the user's specific approval and independent QA. Submit once, as one unchanged batch, in the postgres dashboard SQL session.
-- It changes nothing unless every preflight check passes; any failure rolls the whole batch back.
-- OPERATOR RULES: submit the whole file as ONE batch with its BEGIN and COMMIT intact (never selected fragments, never an editor mode that
-- drops BEGIN or continues past an error). If any error appears, run ROLLBACK; at once, then run verify.sql before doing anything else.
BEGIN ISOLATION LEVEL SERIALIZABLE;
${timeouts}
SELECT pg_advisory_xact_lock(19482026, 4);

${preflight}

-- Migration 4, exact bytes of ${pinned.migration4} (SHA-256 ${m4[1]}).
${migration4Sql.trimEnd()}

INSERT INTO imulab_private.schema_migrations(version, name, checksum) VALUES (4, '${m4[0]}', '${m4[1]}');

REVOKE ALL ON imulab_private.athlete_profiles FROM ${R};
REVOKE ALL (environment, id, revision, data) ON imulab_private.athlete_profiles FROM ${R};
GRANT SELECT, INSERT, UPDATE ON imulab_private.athlete_profiles TO ${R};
REVOKE ALL ON imulab_private.athlete_profiles FROM ${O};
REVOKE ALL (environment, id, revision, data) ON imulab_private.athlete_profiles FROM ${O};

${bind}

${proof}
COMMIT;
`;

  const verifySql = `-- Profile milestone Operation 1 read-only verifier. Generated by build-package.mjs.
${target}
BEGIN READ ONLY;
${timeouts}
${proof.replace("$proof$", "$verify$").replace("$proof$", "$verify$").replace(/OP1_PROOF_/g, "OP1_VERIFY_")}
SELECT jsonb_build_object(
  'ledger', (SELECT jsonb_agg(jsonb_build_object('version', version, 'name', name, 'checksum', checksum) ORDER BY version) FROM imulab_private.schema_migrations),
  'table_acl', (SELECT relacl::text FROM pg_class WHERE oid='imulab_private.athlete_profiles'::regclass),
  'profile_rows', (SELECT count(*) FROM imulab_private.athlete_profiles),
  'principals', (SELECT jsonb_agg(subject_id ORDER BY subject_id) FROM imulab_private.identity_principals WHERE environment=${E}),
  'capabilities', (SELECT jsonb_agg(subject_id||':'||capability ORDER BY subject_id, capability) FROM imulab_private.identity_capabilities WHERE environment=${E}),
  'sessions', (SELECT count(*) FROM imulab_private.identity_sessions WHERE environment=${E})
) AS operation1_state;
COMMIT;
`;

  const rollbackSql = `-- Profile milestone Operation 1 rollback of migration 4 only. Generated by build-package.mjs.
${target}
-- Valid only while athlete_profiles is empty and unused. It does NOT undo athlete B's binding or the capability rows:
-- principals, mappings, users rows and audit rows are immutable by design; capability rows can be deleted separately by the owner.
BEGIN ISOLATION LEVEL SERIALIZABLE;
${timeouts}
SELECT pg_advisory_xact_lock(19482026, 4);
DO $rollback$
BEGIN
  IF current_database()<>${literal(p.database)} OR current_user<>${literal(p.owner)} OR current_setting('server_version_num')<>${literal(p.serverVersion)} THEN RAISE EXCEPTION 'OP1_ROLLBACK_TARGET'; END IF;
  IF (SELECT array_agg(version||':'||name||':'||checksum ORDER BY version) FROM imulab_private.schema_migrations) IS DISTINCT FROM ${ledger4} THEN RAISE EXCEPTION 'OP1_ROLLBACK_LEDGER'; END IF;
  IF to_regclass('imulab_private.athlete_profiles') IS NULL THEN RAISE EXCEPTION 'OP1_ROLLBACK_NO_TABLE'; END IF;
  IF (SELECT count(*) FROM imulab_private.athlete_profiles) <> 0
    OR EXISTS (SELECT 1 FROM imulab_private.record_history WHERE collection='athlete_profiles')
    OR EXISTS (SELECT 1 FROM imulab_private.operations WHERE operation LIKE 'profile.%') THEN RAISE EXCEPTION 'OP1_ROLLBACK_TABLE_USED'; END IF;
END $rollback$;
DROP TABLE imulab_private.athlete_profiles;
DELETE FROM imulab_private.schema_migrations WHERE version=4 AND name='${m4[0]}' AND checksum='${m4[1]}';
DO $after$
BEGIN
  IF to_regclass('imulab_private.athlete_profiles') IS NOT NULL OR (SELECT count(*) FROM imulab_private.schema_migrations) <> 3 THEN RAISE EXCEPTION 'OP1_ROLLBACK_PROOF'; END IF;
END $after$;
COMMIT;
`;
  return { installSql, verifySql, rollbackSql, migration4Sha256: m4[1] };
}

export async function readMigration4() {
  return readFile(new URL("../../../../src/persistence/migrations/0004_athlete_profiles.sql", import.meta.url), "utf8");
}

export const stagingParams = () => ({ ...staging, legacyMetadataDigest: STAGING_LEGACY_METADATA_DIGEST, tableDefinitionDigest: loadPins().tableDefinitionDigest });

export async function buildStaging() {
  const sql = await readMigration4();
  const pin = JSON.parse(await readFile(new URL("pins.json", here), "utf8"));
  const built = buildOperation1(stagingParams(), sql);
  if (built.migration4Sha256 !== pin.migration4Sha256) throw new Error("OP1_MIGRATION4_PIN_MISMATCH");
  return built;
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const sql = await readMigration4();
  const built = buildOperation1(stagingParams(), sql);
  await writeFile(new URL("pins.json", here), `${JSON.stringify({ ...loadPins(), migration4Sha256: built.migration4Sha256 }, null, 2)}\n`);
  await writeFile(new URL("install.sql", here), built.installSql);
  await writeFile(new URL("verify.sql", here), built.verifySql);
  await writeFile(new URL("rollback-0004.sql", here), built.rollbackSql);
  const manifest = { schemaVersion: "profile-operation1-v1", target: { projectRef: staging.projectRef, environment: staging.environment },
    migration4Sha256: built.migration4Sha256, installSqlSha256: sha256(built.installSql), verifySqlSha256: sha256(built.verifySql),
    rollbackSqlSha256: sha256(built.rollbackSql), generatorSha256: sha256(await readFile(new URL(import.meta.url))) };
  await writeFile(new URL("manifest.json", here), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(JSON.stringify(manifest, null, 2));
}
