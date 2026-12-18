-- Read-only: computes the application metadata digest that Operation 1's safety check compares with the value the reviewed install pinned.
-- Run in the staging project's dashboard SQL editor as the postgres owner. No writes, no passwords. Paste the single JSON result back.
BEGIN READ ONLY;
SET LOCAL search_path=pg_catalog; SET LOCAL standard_conforming_strings=on;
SET LOCAL statement_timeout='30s'; SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='120s';
SELECT jsonb_build_object(
  'observed', (SELECT encode(sha256(convert_to(metadata::text,'UTF8')),'hex') FROM (SELECT jsonb_build_object(
  'schema',(SELECT jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text) FROM pg_namespace WHERE nspname='imulab_private'),
  'roles',(SELECT jsonb_agg(jsonb_build_object('name',rolname,'login',rolcanlogin,'super',rolsuper,'createdb',rolcreatedb,
    'createrole',rolcreaterole,'inherit',rolinherit,'replication',rolreplication,'bypassrls',rolbypassrls,'config',rolconfig)
    ORDER BY rolname COLLATE "C") FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')),
  'unexpected_memberships',(SELECT coalesce(jsonb_agg(jsonb_build_object('role',pg_get_userbyid(roleid),'member',pg_get_userbyid(member))
    ORDER BY pg_get_userbyid(roleid) COLLATE "C",pg_get_userbyid(member) COLLATE "C"),'[]') FROM pg_auth_members
    WHERE member IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator'))
    OR roleid IN (SELECT oid FROM pg_roles WHERE rolname IN ('imulab_session_runtime','imulab_identity_operator')) AND member<>'postgres'::regrole),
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
) AS metadata) legacy),
  'expected', '7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b'
) AS profile_metadata_digest;
COMMIT;
