// Independent TL check of real HTTP/router behavior; only the external AI boundary is substituted.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const root = fs.realpathSync(process.argv[2] || process.cwd());
const output = path.resolve(process.argv[3] || '/private/tmp/imulab-router-errors.json');
const marker = 'SYNTHETIC_PRIVATE_VENDOR_TOKEN_HEALTH_DETAIL';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-router-errors-'));
const fakeVendor = `function call({metrics}) {
  if (metrics?.fixture === 'error') throw new Error('${marker} https://vendor.invalid/private?token=${marker}');
  if (metrics?.fixture === 'string') throw '${marker}';
  if (metrics?.fixture === 'object') throw {message:'${marker}',status:403,code:'FORBIDDEN'};
  return 'SYNTHETIC_LOCAL_SUCCESS';
}
export const getDailyOrWeeklySummary=call, getRecommendations=call, getQaAnswer=call;`;
const guard = path.join(work, 'guard.mjs');
fs.writeFileSync(guard, `import {registerHooks,syncBuiltinESMExports} from 'node:module';
import net from 'node:net'; import http from 'node:http'; import https from 'node:https';
import tls from 'node:tls'; import dgram from 'node:dgram';
const deny=()=>{throw new Error('PROVIDER_NETWORK_FORBIDDEN');};
globalThis.fetch=deny;net.Socket.prototype.connect=deny;http.request=deny;http.get=deny;
https.request=deny;https.get=deny;tls.connect=deny;dgram.Socket.prototype.send=deny;syncBuiltinESMExports();
registerHooks({resolve(specifier,context,next){
 if(specifier==='./claudeClient.mjs' && context.parentURL===${JSON.stringify(new URL('file://' + path.join(root, 'imulab-backend/src/router.mjs')).href)})
  return {url:${JSON.stringify('data:text/javascript,' + encodeURIComponent(fakeVendor))},shortCircuit:true};
 return next(specifier,context);
}});\n`);
const reservation = net.createServer();
await new Promise((resolve, reject) => { reservation.once('error', reject); reservation.listen(0, '127.0.0.1', resolve); });
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
const child = spawn(process.execPath, ['--import', guard, path.join(root, 'imulab-backend/src/server.mjs')], {
  cwd: work, env: { PATH: process.env.PATH, NODE_ENV: 'test', IMULAB_RUNTIME_MODE: 'demo',
    IMULAB_LAB_DB_PATH: path.join(work, 'synthetic.json'), HOST: '127.0.0.1', PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let logs = '';
child.stdout.on('data', chunk => { logs += chunk; }); child.stderr.on('data', chunk => { logs += chunk; });
const exited = once(child, 'exit');
const sockets = new Set(), results = [], ids = new Set();
function request(url, body = '', method = 'POST') {
  return new Promise((resolve, reject) => {
    const req = http.request({hostname:'127.0.0.1',port,path:url,method,agent:false,
      headers:{'content-type':'application/json','x-request-id':marker,authorization:'Bearer '+marker}}, res => {
      let text='';res.on('data',x=>{text+=x;});res.once('error',reject);
      res.once('end',()=>resolve({status:res.statusCode,text,headers:res.headers}));
    });
    const deadline=setTimeout(()=>req.destroy(new Error('LOCAL_REQUEST_DEADLINE')),2000);
    req.once('close',()=>clearTimeout(deadline));req.once('error',reject);
    req.once('socket',socket=>{sockets.add(socket);socket.once('close',()=>sockets.delete(socket));});
    req.end(body);
  });
}
function envelope(r,status,code) {
  const observation={status:r.status,expectedStatus:status,markerExposed:r.text.includes(marker),structured:false};
  try {
    const payload=JSON.parse(r.text);observation.structured=typeof payload.error==='object' && payload.error!==null;
    observation.code=observation.structured?payload.error.code:undefined;
    assert.equal(r.status,status);assert.equal(observation.markerExposed,false);
    assert.deepEqual(Object.keys(payload),['error']);
    assert.deepEqual(Object.keys(payload.error).sort(),['code','message','requestId','retryable']);
    assert.equal(payload.error.code,code);assert.equal(payload.error.retryable,false);
    assert.match(payload.error.requestId,uuid);assert.equal(r.headers['x-request-id'],payload.error.requestId);
    assert.equal(ids.has(payload.error.requestId),false);ids.add(payload.error.requestId);
    if(status===500) assert.equal(payload.error.message,'Request failed.');
    return observation;
  } catch(error) {error.safeObservation=observation;throw error;}
}
async function check(name,fn){
  try{const observation=await fn();assert.equal((await request('/health','','GET')).status,200);
    results.push({name,status:'PASS',observation,healthyAfter:true});}
  catch(error){results.push({name,status:'FAIL',reason:error.code||'ASSERTION_OR_TRANSPORT',observation:error.safeObservation});}
}
try{
  const deadline=Date.now()+5000;
  while(!logs.includes('backend listening')){
    if(child.exitCode!==null || Date.now()>deadline) throw new Error('LOCAL_SERVER_NOT_READY');
    await new Promise(resolve=>setTimeout(resolve,20));
  }
  for(const [route,field] of [['summary','summary'],['recommendations','recommendations'],['qa','answer']]){
    const url='/clients/synthetic-athlete/ai/'+route;
    await check(route+' positive stub control',async()=>{
      const response=await request(url,JSON.stringify({metrics:{fixture:'success'},question:'synthetic'}));
      assert.equal(response.status,200);assert.deepEqual(JSON.parse(response.text),{[field]:'SYNTHETIC_LOCAL_SUCCESS'});
      return {vendorSubstituted:true};
    });
    for(const fixture of ['error','string','object']) await check(route+' '+fixture+' exception',async()=>envelope(
      await request(url,JSON.stringify({metrics:{fixture},question:marker})),500,'INTERNAL_ERROR'));
    await check(route+' malformed body',async()=>envelope(await request(url,'{"'+marker),400,'VALIDATION_FAILED'));
    await check(route+' oversized body',async()=>envelope(await request(url,' '.repeat(262145)),413,'PAYLOAD_TOO_LARGE'));
  }
  await check('no private sentinel in logs',async()=>{assert.equal(logs.includes(marker),false);return {markerAbsent:true};});
}finally{
  for(const socket of sockets)socket.destroy();
  child.kill('SIGTERM');const timeout=setTimeout(()=>child.kill('SIGKILL'),1500);
  await exited;clearTimeout(timeout);fs.rmSync(work,{recursive:true,force:true});
  const report={timestamp:new Date().toISOString(),root,
    boundary:'actual local server/router with only AI provider functions substituted; not AI feature or managed acceptance',
    providerTransportBlocked:true,realCredentialsInherited:false,results,
    passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL').length,
    childExited:child.exitCode!==null||child.signalCode!==null,temporaryRemoved:!fs.existsSync(work)};
  fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({passed:report.passed,failed:report.failed,childExited:report.childExited,temporaryRemoved:report.temporaryRemoved}));
  if(report.failed||results.length!==19||!report.childExited||!report.temporaryRemoved)process.exitCode=1;
}
