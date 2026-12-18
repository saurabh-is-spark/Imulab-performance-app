import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = process.env.CORE04_REVIEW_ROOT;
assert.ok(root, 'Explicit reviewed checkout required');
const {startPostgres} = await import(pathToFileURL(`${root}/imulab-backend/test/core/persistence/postgres.mjs`));
const {createRepository,fingerprint} = await import(pathToFileURL(`${root}/imulab-backend/src/persistence/repository.mjs`));
const database = await startPostgres();
const results = [];
try {
 const admin = database.pool('core04_migrator');
 const repository = createRepository({pool:database.pool(),refreshContext:async x=>x,authorize:async()=>true});
 const context = patch=>({environment:'synthetic',actorKind:'service',principalId:'principal-a',operation:'tl-core04-probe',key:randomUUID(),operationId:randomUUID(),fingerprint:fingerprint({synthetic:true}),fenceIds:['principal-a'],...patch});
 for(const [id,data] of [['tl-null-revision',{id:'tl-null-revision',revision:null}],['tl-string-revision',{id:'tl-string-revision',revision:'1'}],['123',{id:123}]]) {
  await assert.rejects(admin.query('INSERT INTO imulab_private.users(environment,id,data) VALUES ($1,$2,$3)',['synthetic',id,JSON.stringify(data)]),{code:'23514'});
  results.push({probe:'sql-malformed-record',id,rejected:true,sqlstate:'23514'});
 }
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM imulab_private.record_history')).rows[0].n,0);
 await admin.query('INSERT INTO imulab_private.users(environment,id,data) VALUES ($1,$2,$3)',['synthetic','tl-valid-legacy',JSON.stringify({id:'tl-valid-legacy'})]);
 const event={externalEventId:'event-1',requestFingerprint:fingerprint({synthetic:true}),labId:'fixture-lab',operation:'lab-result'};
 const first=await repository.withTransaction(context(),tx=>tx.acceptEvent({...event,integrationId:'integration-a'}));
 const second=await repository.withTransaction(context(),tx=>tx.acceptEvent({...event,integrationId:'integration-b'}));
 const replay=await repository.withTransaction(context(),tx=>tx.acceptEvent({...event,integrationId:'integration-a'}));
 assert.deepEqual([first,second,replay],[{duplicate:false},{duplicate:false},{duplicate:true}]);
 await assert.rejects(repository.withTransaction(context(),async tx=>{
  await tx.insert('users',{id:'tl-collision-must-rollback'});
  return tx.acceptEvent({...event,integrationId:'integration-a',requestFingerprint:fingerprint({synthetic:'changed'})});
 }),{code:'EVENT_CONFLICT'});
 assert.equal((await admin.query("SELECT count(*)::int AS n FROM imulab_private.users WHERE id='tl-collision-must-rollback'")).rows[0].n,0);
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM imulab_private.inbox_collisions')).rows[0].n,1);
 results.push({probe:'complete-event-identity',first,second,replay,collisionRetained:true,businessRolledBack:true});
 const allocations = ['a','b'].map(id=>({id:`tl-allocation-${id}`,issuanceKey:`tl-issuance-${id}`,beneficiaryId:'tl-client',benefit:'tl-benefit',quantity:1,sourceReference:`tl-source-${id}`,validFrom:new Date(Date.now()-60000).toISOString(),validUntil:new Date(Date.now()+3600000).toISOString()}));
 await repository.withTransaction(context(),async tx=>{for(const entry of allocations)await tx.allocate(entry);return null;});
 const reservation={reservationId:'tl-group',targetOperationId:'tl-target',clientId:'tl-client',benefitCode:'tl-benefit',requiredQuantity:2,expiresAt:new Date(Date.now()+60000).toISOString(),legs:allocations.map((a,i)=>({legId:`tl-leg-${i}`,entitlementId:a.id,sourceReference:a.sourceReference,quantity:1}))};
 const locks={allocationIds:allocations.map(a=>a.id),reservationTargetIds:[reservation.targetOperationId]};
 const saved=await repository.withTransaction(context(locks),tx=>tx.reserve(reservation));
 assert.equal(saved.legs.length,2);assert.equal(saved.requiredQuantity,2);
 assert.deepEqual(await repository.withTransaction(context(locks),tx=>tx.reserve({...reservation,reservationId:'tl-alternative-id'})),saved);
 await assert.rejects(repository.withTransaction(context({...locks,reservationTargetIds:['tl-other-target']}),tx=>tx.reserve({...reservation,reservationId:'tl-other-group',targetOperationId:'tl-other-target'})),{code:'CAPACITY_CONFLICT'});
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM imulab_private.reservation_groups')).rows[0].n,1);
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM imulab_private.reservation_legs')).rows[0].n,2);
 results.push({probe:'two-allocation-one-target',accepted:true,legs:saved.legs.length,requiredQuantity:saved.requiredQuantity,newKeyReplaySameGroup:true,secondTargetCapacityDenied:true});
 console.log(JSON.stringify({testedCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),postgres:database.version,results,scope:'real disposable PostgreSQL; synthetic storage only; no identity/provider policy proof'},null,2));
}finally{await database.dispose();}
