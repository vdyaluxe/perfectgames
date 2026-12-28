'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');
const WebSocket = require('ws');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function freePort() { return new Promise((resolve, reject) => { const s = http.createServer(); s.once('error', reject); s.listen(0, '127.0.0.1', () => { const port = s.address().port; s.close(() => resolve(port)); }); }); }
async function ready(port) { for (let n=0;n<80;n++) { try { await new Promise((resolve,reject) => http.get(`http://127.0.0.1:${port}/openmic`,r => {r.resume();r.statusCode===200?resolve():reject(Error('not ready'));}).on('error',reject)); return; } catch (_) { await wait(100); } } throw Error('server did not start'); }
function client(port) { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); ws.inbox=[]; ws.on('message',raw=>{try{ws.inbox.push(JSON.parse(raw.toString()));}catch{}}); return new Promise((resolve,reject)=>{ws.once('open',()=>resolve(ws));ws.once('error',reject);}); }
function next(ws,pred,ms=3500) { const i=ws.inbox.findIndex(pred); if(i>=0)return Promise.resolve(ws.inbox.splice(i,1)[0]); return new Promise((resolve,reject)=>{const end=Date.now()+ms,t=setInterval(()=>{const n=ws.inbox.findIndex(pred);if(n>=0){clearInterval(t);resolve(ws.inbox.splice(n,1)[0]);}else if(Date.now()>end){clearInterval(t);reject(Error('timed out waiting for room state'));}},10);}); }
const send=(ws,msg)=>ws.send(JSON.stringify(msg));
(async()=>{
 const port=await freePort(),proc=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});let log='';proc.stdout.on('data',x=>log+=x);proc.stderr.on('data',x=>log+=x);const clients=[];
 try {
  await ready(port);
  for (const game of ['phase10','codenames','uno','skipbo']) {
   const a=await client(port),b=await client(port);clients.push(a,b);
   const options=game==='codenames'?{variant:'duet'}:{};
   send(a,{t:'create',game,name:'Table Host',token:`${game}-host-token`,options});
   const room=await next(a,m=>m.t==='state'&&m.phase==='lobby');
   send(b,{t:'join',room:room.code,name:'Friend',token:`${game}-friend-token`});
   await next(a,m=>m.t==='state'&&m.phase==='lobby'&&m.seats?.length===2);
   const joined=await next(b,m=>m.t==='state'&&m.phase==='lobby'&&m.seats?.length===2);
   send(a,{t:'start'});
   const playing=await next(a,m=>m.t==='state'&&m.phase!=='lobby');
   assert.equal(playing.rejoinCredentials?.length,2,`${game}: host gets both player recovery credentials in-game`);
   send(a,{t:'setName',name:'Renamed Host'});
   const renamed=await next(a,m=>m.t==='state'&&m.seats?.find(s=>s.id===m.you)?.name==='Renamed Host');
   assert.equal(renamed.seats.find(s=>s.id===renamed.you).name,'Renamed Host',`${game}: player can rename during a live game`);
   if(game==='codenames') assert.equal(renamed.codenamesSeats.find(s=>s.id===renamed.you).name,'Renamed Host','Codenames board seat name stays in sync');
   void joined;
  }
  console.log('In-game rename and host recovery credentials passed for Phase 10, Codenames, UNO, and Skip-Bo.');
 } catch(err) { console.error(err); console.error(log); process.exitCode=1; }
 finally { for(const ws of clients)try{ws.close();}catch{} proc.kill('SIGTERM'); await Promise.race([new Promise(r=>proc.once('exit',r)),wait(1000)]); }
})();
