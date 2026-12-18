// TL black-box checks of configured origin policy at the actual local server boundary.
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import http from 'node:http';import net from 'node:net';import {spawn} from 'node:child_process';import {once} from 'node:events';
const root=fs.realpathSync(process.argv[2]||process.cwd());
const output=path.resolve(process.argv[3]||'/private/tmp/imulab-origin-integration.json');
const approved=['https://one.synthetic.invalid','http://localhost:8081'];
const work=fs.mkdtempSync(path.join(os.tmpdir(),'imulab-origin-probe-'));
const guard=path.join(work,'guard.mjs');
fs.writeFileSync(guard,`import net from 'node:net';import http from 'node:http';import https from 'node:https';import tls from 'node:tls';import dgram from 'node:dgram';import {syncBuiltinESMExports} from 'node:module';const deny=()=>{throw new Error('PROVIDER_TRANSPORT_FORBIDDEN');};globalThis.fetch=deny;net.Socket.prototype.connect=deny;http.request=deny;http.get=deny;https.request=deny;https.get=deny;tls.connect=deny;dgram.Socket.prototype.send=deny;syncBuiltinESMExports();`);
const reservation=net.createServer();await new Promise((resolve,reject)=>{reservation.once('error',reject);reservation.listen(0,'127.0.0.1',resolve);});
const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
const child=spawn(process.execPath,['--import',guard,path.join(root,'imulab-backend/src/server.mjs')],{
 cwd:work,env:{PATH:process.env.PATH,NODE_ENV:'test',IMULAB_RUNTIME_MODE:'demo',IMULAB_ALLOWED_ORIGINS:JSON.stringify(approved),
 IMULAB_LAB_DB_PATH:path.join(work,'synthetic.json'),HOST:'127.0.0.1',PORT:String(port)},stdio:['ignore','pipe','pipe']});
let logs='';child.stdout.on('data',c=>{logs+=c;});child.stderr.on('data',c=>{logs+=c;});const exit=once(child,'exit');
const sockets=new Set(),results=[];
function request({origin,headers={},method='GET',url='/health',body=''}={}){
 return new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port,path:url,method,agent:false,headers:{...(origin===undefined?{}:{Origin:origin}),...headers}},res=>{
   let text='';res.on('data',c=>{text+=c;});res.once('error',reject);res.once('end',()=>resolve({status:res.statusCode,headers:res.headers,text}));
  });const deadline=setTimeout(()=>req.destroy(new Error('LOCAL_REQUEST_DEADLINE')),2000);
  req.once('close',()=>clearTimeout(deadline));req.once('error',reject);req.once('socket',s=>{sockets.add(s);s.once('close',()=>sockets.delete(s));});req.end(body);
 });
}
function permissions(r,origin){
 assert.equal(r.headers['access-control-allow-origin'],origin);
 assert.equal(r.headers['access-control-allow-credentials'],undefined);
 assert.ok((r.headers.vary||'').toLowerCase().split(',').map(x=>x.trim()).includes('origin'));
 if(origin===undefined){assert.equal(r.headers['access-control-allow-methods'],undefined);assert.equal(r.headers['access-control-allow-headers'],undefined);}
}
function denied(r){
 assert.equal(r.status,403);permissions(r,undefined);const {error}=JSON.parse(r.text);
 assert.equal(error.code,'FORBIDDEN');assert.equal(error.retryable,false);assert.equal(error.requestId,r.headers['x-request-id']);
 assert.match(error.requestId,/^[0-9a-f-]{36}$/);assert.equal(r.text.includes('synthetic.invalid'),false);assert.equal(r.text.includes('null'),false);
}
async function check(name,fn){try{await fn();assert.equal((await request()).status,200);results.push({name,status:'PASS',healthyAfter:true});}
 catch(e){results.push({name,status:'FAIL',reason:e.code||'ASSERTION_OR_TRANSPORT'});}}
try{
 const deadline=Date.now()+5000;while(!logs.includes('backend listening')){if(child.exitCode!==null||Date.now()>deadline)throw new Error('SERVER_NOT_READY');await new Promise(r=>setTimeout(r,20));}
 await check('native request has no grant and varies by Origin',async()=>{const r=await request();assert.equal(r.status,200);permissions(r,undefined);});
 for(const origin of approved)await check('exact allowed origin '+origin,async()=>{const r=await request({origin});assert.equal(r.status,200);permissions(r,origin);});
 for(const origin of ['https://one.synthetic.invalid.evil.invalid','http://localhost:8082','null','https://one.synthetic.invalid/','https://ONE.synthetic.invalid'])
  await check('reject nonallowlisted serialization '+origin,async()=>denied(await request({origin})));
 await check('duplicate Origin headers deny',async()=>denied(await request({origin:[approved[0],approved[1]]})));
 await check('allowed preflight fixed methods and headers',async()=>{
  const r=await request({origin:approved[0],method:'OPTIONS',headers:{'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization, Content-Type'}});
  assert.equal(r.status,204);permissions(r,approved[0]);assert.equal(r.text,'');
  const methods=(r.headers['access-control-allow-methods']||'').split(',').map(x=>x.trim());assert.ok(methods.includes('POST'));assert.ok(!methods.includes('TRACE'));
  const headers=(r.headers['access-control-allow-headers']||'').toLowerCase();assert.ok(headers.includes('authorization'));assert.ok(!headers.includes('*'));
 });
 for(const headers of [
  {'Access-Control-Request-Method':'TRACE'},
  {'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'X-Private-Test'},
  {'Access-Control-Request-Method':'POST, GET'},
  {'Access-Control-Request-Headers':'Authorization'},
 ])await check('invalid preflight '+JSON.stringify(headers),async()=>denied(await request({origin:approved[0],method:'OPTIONS',headers})));
 await check('preflight missing Origin denies',async()=>denied(await request({method:'OPTIONS',headers:{'Access-Control-Request-Method':'POST'}})));
 await check('plain OPTIONS retains no-effect204 without grants',async()=>{const r=await request({method:'OPTIONS'});assert.equal(r.status,204);assert.equal(r.text,'');permissions(r,undefined);});
 await check('origin denial precedes oversized body handling',async()=>denied(await request({origin:'https://not-allowed.synthetic.invalid',method:'POST',url:'/auth/login',headers:{'Content-Length':'999999'}})));
 await check('allowed origin accompanies safe JSON body error',async()=>{const r=await request({origin:approved[1],method:'POST',url:'/auth/login',body:'{'});assert.equal(r.status,400);permissions(r,approved[1]);assert.equal(JSON.parse(r.text).error.code,'VALIDATION_FAILED');});
 await check('simultaneous origins remain request-local',async()=>{await Promise.all(Array.from({length:20},async(_,i)=>{const origin=approved[i%2];const r=await request({origin});assert.equal(r.status,200);permissions(r,origin);}));});
 await check('origin values absent from ordinary logs',async()=>{for(const origin of approved)assert.equal(logs.includes(origin),false);});
}finally{
 for(const socket of sockets)socket.destroy();child.kill('SIGTERM');const timer=setTimeout(()=>child.kill('SIGKILL'),1500);await exit;clearTimeout(timer);
 fs.rmSync(work,{recursive:true,force:true});const report={timestamp:new Date().toISOString(),root,boundary:'actual loopback server in disposable demo mode; no staging or authorization acceptance',
 providerTransportBlocked:true,realCredentialsInherited:false,results,passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL').length,
 childExited:child.exitCode!==null||child.signalCode!==null,temporaryRemoved:!fs.existsSync(work)};
 fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({pass:report.passed,fail:report.failed,checks:results.length,cleanup:report.childExited&&report.temporaryRemoved}));
 if(report.failed||results.length!==20||!report.childExited||!report.temporaryRemoved)process.exitCode=1;
}
