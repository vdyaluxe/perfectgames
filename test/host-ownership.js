'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const http=require('node:http');
const WebSocket=require('ws');
const path=require('node:path');
function freePort(){return new Promise((resolve,reject)=>{const s=http.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function client(port){const ws=new WebSocket(`ws://127.0.0.1:${port}/ws`);ws.inbox=[];ws.on('message',raw=>{try{ws.inbox.push(JSON.parse(raw.toString()));}catch{}});return new Promise((resolve,reject)=>{ws.once('open',()=>resolve(ws));ws.once('error',reject);});}
function waitFor(ws,pred,ms=4000){return new Promise((resolve,reject)=>{const until=Date.now()+ms;const poll=()=>{const i=ws.inbox.findIndex(pred);if(i>=0){clearInterval(timer);resolve(ws.inbox.splice(i,1)[0]);}else if(Date.now()>until){clearInterval(timer);reject(Error('timed out waiting for room state'));}};const timer=setInterval(poll,10);poll();});}
function send(ws,data){ws.send(JSON.stringify(data));}
(async()=>{
  const port=await freePort(),proc=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(port)},stdio:'ignore'}),opened=[];
  try{
    for(let i=0;i<80;i++){try{await new Promise((resolve,reject)=>http.get(`http://127.0.0.1:${port}/`,r=>{r.resume();r.statusCode===200?resolve():reject(Error());}).on('error',reject));break;}catch{await delay(100);}}
    const host=await client(port);opened.push(host);send(host,{t:'create',game:'sequence',name:'Creator',token:'creator-token'});
    const first=await waitFor(host,m=>m.t==='state'&&m.phase==='lobby'),owner=first.you;
    const friend=await client(port);opened.push(friend);send(friend,{t:'join',room:first.code,name:'Friend',token:'friend-token'});
    let joined=await waitFor(friend,m=>m.t==='state'&&m.phase==='lobby'&&m.seats.length===2);
    assert.equal(joined.hostId,owner,'the room creator owns the host seat');
    assert.deepEqual(joined.sequenceTeamColors,[null,null,null,null,null,null],'sequence room starts with default chip colors');
    send(friend,{t:'setTeamColor',team:1,color:'#12C2A0'});
    const recoloredFriend=await waitFor(friend,m=>m.t==='state'&&m.sequenceTeamColors?.[1]==='#12c2a0');
    assert.equal(recoloredFriend.sequenceTeamColors[1],'#12c2a0','a team player can customize their own chip color');
    const recoloredHost=await waitFor(host,m=>m.t==='state'&&m.sequenceTeamColors?.[1]==='#12c2a0');
    assert.equal(recoloredHost.sequenceTeamColors[1],'#12c2a0','custom chip color is broadcast to the whole room');
    send(friend,{t:'setTeamColor',team:0,color:'#7C6CF0'});
    assert.match((await waitFor(friend,m=>m.t==='error')).msg,/Only the host or a player on that team/,'a player cannot recolor the other team');
    send(host,{t:'setTeamColor',team:0,color:'#12c2a0'});
    assert.match((await waitFor(host,m=>m.t==='error')).msg,/already used/,'two teams cannot share a chip color');
    send(host,{t:'setTeamColor',team:0,color:'red'});
    assert.match((await waitFor(host,m=>m.t==='error')).msg,/valid color/,'chip color must be a hex color');
    assert.equal(joined.sequenceChipSize,null,'sequence room starts with the default chip size');
    send(friend,{t:'setChipSize',size:60});
    assert.match((await waitFor(friend,m=>m.t==='error')).msg,/Only the host/,'only the host can set the board-wide chip size');
    send(host,{t:'setChipSize',size:500});
    const clamped=await waitFor(host,m=>m.t==='state'&&m.sequenceChipSize===96);
    assert.equal(clamped.sequenceChipSize,96,'chip size is clamped to the maximum');
    send(host,{t:'setChipSize',size:'big'});
    assert.match((await waitFor(host,m=>m.t==='error')).msg,/valid chip size/,'chip size must be a number');
    host.close();
    joined=await waitFor(friend,m=>m.t==='state'&&m.phase==='lobby'&&m.seats.find(s=>s.id===owner)?.connected===false);
    assert.equal(joined.hostId,owner,'temporary host disconnect does not transfer ownership');
    send(friend,{t:'start'});await delay(150);
    assert.equal(friend.inbox.some(m=>m.t==='state'&&m.phase!=='lobby'),false,'a friend cannot start the creator-owned room');
    const reconnected=await client(port);opened.push(reconnected);send(reconnected,{t:'join',room:first.code,name:'Creator',token:'creator-token'});
    const reclaimed=await waitFor(reconnected,m=>m.t==='state'&&m.phase==='lobby'&&m.you===owner);
    assert.equal(reclaimed.hostId,owner,'creator token reclaims the host seat');
    send(reconnected,{t:'start'});
    const started=await waitFor(reconnected,m=>m.t==='state'&&m.phase==='playing');
    assert.equal(started.you,owner,'creator can start after reconnecting');
    send(reconnected,{t:'setTeamColor',team:0,color:'#f04ad9'});
    const liveColor=await waitFor(friend,m=>m.t==='state'&&m.sequenceTeamColors?.[0]==='#f04ad9');
    assert.equal(liveColor.sequenceTeamColors[0],'#f04ad9','chip color can change during a live game');
    send(reconnected,{t:'setChipSize',size:88});
    const liveSize=await waitFor(friend,m=>m.t==='state'&&m.sequenceChipSize===88);
    assert.equal(liveSize.sequenceChipSize,88,'chip size can change during a live game');
    send(friend,{t:'setChipSize',size:50});
    assert.match((await waitFor(friend,m=>m.t==='error')).msg,/Only the host/,'a non-host cannot resize the chips mid-game');
    console.log('Sequence host-ownership tests passed.');
  }finally{for(const ws of opened)try{ws.close();}catch{};proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),delay(1000)]);}
})().catch(e=>{console.error(e);process.exitCode=1;});
