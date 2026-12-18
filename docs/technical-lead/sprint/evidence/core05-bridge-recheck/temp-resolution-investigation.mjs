import assert from 'node:assert/strict';
import { sessionFixture, authorized } from '/private/tmp/imulab-core05-review-5a07ba0/imulab-backend/test/core/sessions/fixtures.mjs';
import { authenticationResponse, createSessionAuthority } from '/private/tmp/imulab-core05-review-5a07ba0/imulab-backend/src/auth/sessions.mjs';
const f = await sessionFixture();
const state = async () => (await f.admin.query(`SELECT
(SELECT jsonb_agg(to_jsonb(t) ORDER BY session_id) FROM imulab_private.identity_sessions t) AS sessions,
(SELECT jsonb_agg(to_jsonb(t) ORDER BY environment,id) FROM imulab_private.fences t) AS fences,
(SELECT count(*) FROM imulab_private.identity_audit) AS audit,
(SELECT count(*) FROM imulab_private.operations) AS operations,
(SELECT count(*) FROM imulab_private.outbox) AS outbox`)).rows;
const observations={};
try {
 assert.deepEqual(await authorized(f),{id:'preserved-user'});
 await f.admin.query('GRANT TEMPORARY ON DATABASE postgres TO core04_runtime');
 assert.deepEqual(await authorized(f),{id:'preserved-user'});
 const before=await state();const client=await f.runtime.connect();
 try {
  await client.query('CREATE TEMP TABLE sessions(id uuid,user_id uuid,created_at timestamptz)');
  observations.tempNamespace=(await f.admin.query(`SELECT nspname,has_schema_privilege('imulab_session_bridge',oid,'USAGE') AS bridge_usage FROM pg_namespace WHERE nspname LIKE 'pg_temp_%'`)).rows;
  await client.query("SET search_path=pg_temp,public,auth,pg_catalog; BEGIN; SELECT set_config('imulab.environment','synthetic',true),set_config('imulab.principal_id','preserved-user',true)");
  try { await client.query('SELECT * FROM imulab_private.provider_session($1,$2)',[f.state.session,f.state.subject]); observations.direct='UNEXPECTED_SUCCESS'; }
  catch(e){observations.direct={code:e.code,message:e.message};assert.equal(e.code,'42501');}
  finally { await client.query('ROLLBACK; RESET search_path'); }
  const sameSessionAuthority=createSessionAuthority({pool:{async connect(){return {query:(...args)=>client.query(...args),release(){}};}},verifier:f.verifier,clock:()=>f.state.now});
  await assert.rejects(authorized(f,{authority:sameSessionAuthority}),e=>{observations.applicationStatus=authenticationResponse(e).status;return observations.applicationStatus===503;});
  assert.deepEqual(await state(),before);observations.durableStateUnchanged=true;
  await client.query('DROP TABLE pg_temp.sessions');
 } finally {client.release();}
 await f.restart();
 assert.deepEqual(await authorized(f),{id:'preserved-user'});observations.recoveryAfterSessionCleanup=true;
} finally { await f.dispose(); }
console.log(JSON.stringify(observations,null,2));
