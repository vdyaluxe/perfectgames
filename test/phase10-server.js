'use strict';
const assert=require('node:assert/strict');const {spawn}=require('node:child_process');const http=require('node:http');const path=require('node:path');const WebSocket=require('ws');
function freePort(){return new Promise((resolve,reject)=>{const server=http.createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});});}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function waitMessage(ws,predicate,timeout=5000){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{ws.off('message',onMessage);reject(new Error('Timed out waiting for a Phase 10 WebSocket message'));},timeout);function onMessage(raw){let msg;try{msg=JSON.parse(raw)}catch{return}if(predicate(msg)){clearTimeout(timer);ws.off('message',onMessage);resolve(msg);}}ws.on('message',onMessage);});}
(async()=>{
 const port=await freePort();const proc=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(port)},stdio:'ignore'});const sockets=[];
 try{
  let ready=false;for(let i=0;i<80;i++){try{await new Promise((resolve,reject)=>http.get({host:'127.0.0.1',port,path:'/phase10'},res=>{res.resume();res.statusCode===200?resolve():reject(Error('route not ready'))}).on('error',reject));ready=true;break}catch{await delay(75)}}assert(ready,'Phase 10 page starts');
  const connect=()=>new Promise((resolve,reject)=>{const ws=new WebSocket(`ws://127.0.0.1:${port}/ws`);sockets.push(ws);ws.once('open',()=>resolve(ws));ws.once('error',reject)});
  const host=await connect();host.send(JSON.stringify({t:'create',game:'phase10',name:'Host',token:'host-token'}));const lobby=await waitMessage(host,m=>m.t==='state'&&m.gameType==='phase10'&&m.phase==='lobby');
  const guest=await connect();const hostUpdate=waitMessage(host,m=>m.t==='state'&&m.phase==='lobby'&&m.seats.length===2);const guestLobby=waitMessage(guest,m=>m.t==='state'&&m.phase==='lobby'&&m.seats.length===2);guest.send(JSON.stringify({t:'join',room:lobby.code,name:'Guest',token:'guest-token'}));await Promise.all([hostUpdate,guestLobby]);
  const hostGame=waitMessage(host,m=>m.t==='state'&&m.phase==='playing'&&m.gameType==='phase10');const guestGame=waitMessage(guest,m=>m.t==='state'&&m.phase==='playing'&&m.gameType==='phase10');host.send(JSON.stringify({t:'start'}));const [hs,gs]=await Promise.all([hostGame,guestGame]);assert.equal(hs.hand.length,10);assert.equal(gs.hand.length,10);assert.notDeepEqual(hs.hand.map(c=>c.uid),gs.hand.map(c=>c.uid),'private card hands stay separate');
  const chat=waitMessage(guest,m=>m.t==='chat'&&m.chat?.some(x=>x.text==='Good luck!'));host.send(JSON.stringify({t:'chat',text:'Good luck!'}));await chat;
  const voice=waitMessage(guest,m=>m.t==='voiceMessage'&&m.message?.name==='Host');host.send(JSON.stringify({t:'voiceMessage',mime:'audio/webm',audio:Buffer.from('phase10 voice test '.repeat(12)).toString('base64')}));const message=await voice;assert.equal(message.message.mime,'audio/webm');
  console.log('Phase 10 server route, private hands, chat, and voice-message tests passed.');
 }finally{for(const ws of sockets)try{ws.close()}catch{}proc.kill('SIGTERM');await Promise.race([new Promise(resolve=>proc.once('exit',resolve)),delay(1000)]);}
})().catch(error=>{console.error(error);process.exitCode=1;});
