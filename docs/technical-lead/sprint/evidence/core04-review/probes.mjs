import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { startPostgres } from '/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app/imulab-backend/test/core/persistence/postgres.mjs';
import { createRepository, fingerprint } from '/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app/imulab-backend/src/persistence/repository.mjs';
const database = await startPostgres();
const results = [];
try {
 const admin = database.pool('core04_migrator');
 const repository = createRepository({pool: database.pool(),refreshContext: async x=>x,authorize: async()=>true});
 const context = patch=>({environment:'synthetic',actorKind:'service',principalId:'principal-a',operation:'tl-core04-probe',key:randomUUID(),operationId:randomUUID(),fingerprint:fingerprint({synthetic:true}),fenceIds:['principal-a'],...patch});
 for(const [id,data] of [['tl-null-revision',{id:'tl-null-revision',revision:null}],['tl-string-revision',{id:'tl-string-revision',revision:'1'}],['123',{id:123}]]) {
  const inserted = await admin.query('INSERT INTO imulab_private.users(environment,id,data) VALUES ($1,$2,$3) RETURNING revision,data',['synthetic',id,JSON.stringify(data)]);
  results.push({probe:'sql-malformed-record',id,accepted:inserted.rowCount===1,row:inserted.rows[0]});
 }
 const event={provider:'fixture-lab-provider',eventId:'event-1',requestFingerprint:fingerprint({synthetic:true}),labId:'fixture-lab',operation:'lab-result'};
 const first=await repository.withTransaction(context(),tx=>tx.acceptEvent({...event,integrationId:'integration-a'}));
 const second=await repository.withTransaction(context(),tx=>tx.acceptEvent({...event,integrationId:'integration-b'}));
 assert.equal(first.duplicate,false); assert.equal(second.duplicate,true);
 results.push({probe:'distinct-frozen-event-identities-collide',first,second});
 for(const id of ['a','b']) await repository.withTransaction(context(),async tx=>{await tx.allocate({id:'tl-allocation-'+id,issuanceKey:'tl-issuance-'+id,beneficiaryId:'tl-client',benefit:'tl-benefit',quantity:1});return null;});
 try {
  await repository.withTransaction(context({allocationIds:['tl-allocation-a','tl-allocation-b']}),async tx=>{
   for(const id of ['a','b']) await tx.reserve({id:'tl-reservation-leg-'+id,allocationId:'tl-allocation-'+id,beneficiaryId:'tl-client',benefit:'tl-benefit',targetId:'tl-one-target',quantity:1});
   return null;
  });
  results.push({probe:'two-allocation-one-target',accepted:true});
 } catch(error) {results.push({probe:'two-allocation-one-target',accepted:false,error:error.code});}
 console.log(JSON.stringify({candidate:'02c18568ec5b125913de437fb8dfa3582f55c3a7',postgres:database.version,results,scope:'real disposable PostgreSQL; synthetic storage probes only'},null,2));
} finally {await database.dispose();}
