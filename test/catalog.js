'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const http=require('node:http');
const path=require('node:path');
function freePort(){return new Promise((resolve,reject)=>{const s=http.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function get(port,url){return new Promise((resolve,reject)=>http.get({host:'127.0.0.1',port,path:url},res=>{let body='';res.setEncoding('utf8');res.on('data',d=>body+=d);res.on('end',()=>resolve({status:res.statusCode,body}));}).on('error',reject));}
(async()=>{
  const port=await freePort(),proc=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(port)},stdio:'ignore'});
  try{
    let home;for(let i=0;i<80;i++){try{home=await get(port,'/');if(home.status===200)break;}catch{}await delay(100)}
    assert.equal(home?.status,200,'home page serves');
    assert(['sequence','phase10','codenames','uno','skipbo','ludo','monopolydeal','ttt'].every(game=>home.body.includes(`/images/${game}-poster-sm.webp`)),'homepage cards use all eight lightweight compressed poster variants');
    const order=['href="/sequence"','href="/phase10"','href="/codenames"','href="/uno"','href="/skipbo"'].map(x=>home.body.indexOf(x));assert(order.every((x,i)=>x>=0&&(!i||x>order[i-1])),'homepage preserves the requested lead order');
    const cards=[...home.body.matchAll(/<a class="game"[^>]*>([\s\S]*?)<\/a>/g)];assert.equal(cards.length,9,'all game catalog tiles remain available');for(const match of cards){const card=match[1];assert(!/class="(?:body|name|desc|go)"/.test(card),'catalog tile contains poster art only, without a title, description, or play button');assert(/aria-label="Play /.test(match[0]),'poster tile has an accessible game label');}
    for(const image of ['/images/sequence-poster.webp','/images/phase10-poster.webp','/images/codenames-poster.webp','/images/uno-poster.webp','/images/skipbo-poster.webp','/images/ludo-poster.webp','/images/monopolydeal-poster.webp','/images/ttt-poster.webp','/images/uno-cards-reference.jpg','/codenames/art/blue-operative.webp','/codenames/art/red-operative.webp','/codenames/art/bystander.webp'])assert.equal((await get(port,image)).status,200,`${image} is served`);
    const seqPage=(await get(port,'/sequence')).body,unoPage=(await get(port,'/uno')).body,skipPage=(await get(port,'/skipbo')).body,codePage=(await get(port,'/codenames')).body,phasePage=(await get(port,'/phase10')).body;
    assert(seqPage.includes('/images/sequence-poster.webp'),'Sequence home shows the new compressed poster');assert(unoPage.includes('/images/uno-poster.webp'),'UNO home shows the new compressed poster');assert(skipPage.includes('/images/skipbo-poster.webp')&&skipPage.includes('How to play Skip-Bo'),'Skip-Bo home poster and rules load');assert(codePage.includes('/images/codenames-poster.webp')&&codePage.includes('Classic')&&codePage.includes('Duet'),'Codenames home poster and both modes load');assert(phasePage.includes('/images/phase10-poster.webp')&&!phasePage.includes('<h1>PHASE <span>10</span></h1>'),'Phase 10 shows its poster without the duplicate giant heading');
    const unoCss=(await get(port,'/uno/style.css?v=10')).body,unoApp=(await get(port,'/uno/app.js?v=9')).body;assert(unoCss.includes('.hcard:not(.c-wild) .u-val,.ucard:not(.c-wild) .u-val')&&unoCss.includes('var(--font-display)'),'UNO hand and discard cards use matching poster-like faces and a modern font stack');assert(unoApp.includes('function actionCardArt(value)')&&unoApp.includes('uno-wild-emblem'),'UNO action and wild cards render with custom vector artwork');
    const phaseCss=(await get(port,'/phase10/style.css?v=7')).body;assert(phaseCss.includes('.phase10-cover{width:min(100%,680px)')&&phaseCss.includes('@media(max-width:620px)'), 'Phase 10 poster stays within the mobile hero width');
    const seqCss=(await get(port,'/sequence/style.css?v=24')).body;assert(seqPage.includes('id="btnFullscreen"')&&seqCss.includes('body.sequence-fullscreen #sidePanel')&&seqCss.includes('body.sequence-fullscreen #handArea'),'Sequence includes a one-control immersive board-and-hand layout');
    for(const [route,poster] of [['phase10','phase10'],['ludo','ludo'],['ttt','ttt'],['monopolydeal','monopolydeal']]){const page=(await get(port,'/'+route)).body;assert(page.includes(`/images/${poster}-poster.webp`),`${route} home screen uses its new poster`);}
    for(const asset of ['/skipbo/app.js','/skipbo/style.css','/codenames/app.js','/codenames/style.css'])assert.equal((await get(port,asset)).status,200,`${asset} is served`);
    const routes=['sequence','ludo','uno','phase10','monopolydeal','openmic','ttt','skipbo','codenames'];
    const removed=['tambola','charades','drawguess','snowsurf','loveletter','sixnimmt','6nimmt','skull','mafia','spyfall'];
    for(const route of routes)assert.equal((await get(port,'/'+route)).status,200,`/${route} remains available`);
    for(const route of removed){assert(!home.body.includes(`href="/${route}"`),`home page omits ${route}`);assert.equal((await get(port,'/'+route)).status,404,`/${route} is removed`)}
    const manifest=JSON.parse((await get(port,'/manifest.webmanifest')).body);assert(manifest.description.includes('Skip-Bo')&&manifest.description.includes('Codenames'));assert(manifest.shortcuts.some(x=>x.url.startsWith('/skipbo'))&&manifest.shortcuts.some(x=>x.url.startsWith('/codenames')));assert(!manifest.description.includes('Snow Surfers'));assert(!manifest.shortcuts.some(x=>/Tambola|Spyfall|Mafia|Skull|Love Letter|6 nimmt/i.test(x.name)));
    console.log('Game catalog and route tests passed (9 available, 10 removed).');
  }finally{proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),delay(1000)])}
})().catch(e=>{console.error(e);process.exitCode=1});
