'use strict';
const $=s=>document.querySelector(s);const $$=s=>[...document.querySelectorAll(s)];
const S={ws:null,st:null,code:null,name:'',token:null,pending:null,variant:'classic',soloRole:'operative',retries:0,selected:null,winnerKey:null,socialTab:'chat',revealAll:false,soundOn:true,voiceOn:true};
const ALPHABET='abcdefghjkmnpqrstuvwxyz23456789';
function makeToken(){return Array.from({length:12},()=>ALPHABET[Math.floor(Math.random()*ALPHABET.length)]).join('')}
function wsSend(msg){if(S.ws&&S.ws.readyState===1)S.ws.send(JSON.stringify(msg));else S.pending=msg}
function connect(){S.ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');S.ws.onopen=()=>{S.retries=0;const q=new URLSearchParams(location.search),r=(q.get('r')||'').toUpperCase();S.token=q.get('p')||S.token;if(r){S.code=r;const saved=localStorage.getItem('codenamesName');if(saved)wsSend({t:'join',room:r,name:saved,token:S.token});else{$('#roomCode').value=r;toast('Enter your codename and tap Join.')}}else if(S.pending){wsSend(S.pending);S.pending=null}};S.ws.onmessage=e=>{try{handle(JSON.parse(e.data))}catch(err){console.error(err)}};S.ws.onclose=()=>{if(S.code)toast('Reconnecting to your room…');setTimeout(connect,Math.min(900*Math.pow(1.5,S.retries++),6000))}}
function playerName(){S.name=($('#playerName').value||'Agent '+Math.floor(10+Math.random()*90)).trim().slice(0,16);localStorage.setItem('codenamesName',S.name);return S.name}
const EXAMPLE_CUSTOM_WORDS=['hot air balloon','velvet compass','neon lighthouse','paper moon','gilded acorn','silver thimble','midnight train','amber lantern','crystal kite','velvet hammer','ginger compass','hollow bell','painted ladder','marble key','saffron scarf','iron butterfly','glass compass','copper kettle','scarlet ribbon','hollow drum','velvet glove','amber bead','silver spoon','painted kite','tiny castle','golden mitten','brass telescope','crimson feather','wooden whistle','crystal snowflake'];
function wordPackMode(){return document.querySelector('.word-pack-tab.on')?.dataset.wordPack||'preset'}
function parseCustomWordsClient(text){const seen=new Set(),out=[];for(const part of String(text||'').split(/[\r\n,;]+/)){const w=part.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/^\s*(?:[-*]\s*)?(?:\d{1,3}[.)]\s*)?/,'').replace(/\s+/g,' ').trim().replace(/^['"]|['"]$/g,'');if(!w||w.length>32||!/^[a-z][a-z' -]*$/.test(w)||w.split(' ').length>4||seen.has(w))continue;seen.add(w);out.push(w)}return out}
function selectedWordCategories(){return $$('.word-cat').filter(x=>x.checked).map(x=>x.value)}
function options(){const mode=wordPackMode();return{variant:S.variant,soloRole:$('#soloRole').value,botDifficulty:$('#botDifficulty').value,wordPackMode:mode,wordListPreset:$('#wordListPreset')?.value||'full',builtinWordLevel:$('#builtinWordLevel')?.value||'mixed',wordCategories:selectedWordCategories(),autoCategories:!!$('#autoCategories')?.checked,customWords:mode==='manual'?($('#customWords')?.value||''):''}}
function syncWordPackUI(){const mode=wordPackMode();$$('.word-pack-tab').forEach(b=>{const on=b.dataset.wordPack===mode;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on))});const preset=$('#wordPresetWrap'),cats=$('#wordCategoriesWrap'),manual=$('#wordManualWrap');if(preset)preset.classList.toggle('hidden',mode!=='preset');if(cats)cats.classList.toggle('hidden',mode!=='categories');if(manual)manual.classList.toggle('hidden',mode!=='manual');const presetHint=$('#wordPresetHint');if(presetHint&&mode==='preset'){const levelNames={easy:'easy, beginner-friendly',easyplus:'easy-plus',normal:'normal',average:'average',pro:'pro',advanced:'advanced'},presetNames={full:'the full built-in pool',balanced:'Balanced mix',nature:'Nature & outdoors',foodie:'Food & drink',things:'Things & everyday objects',playful:'Fun & fantasy'};const lvl=$('#builtinWordLevel')?.value||'mixed',preset=$('#wordListPreset')?.value||'full';presetHint.textContent=lvl==='mixed'?(preset==='full'?'Every category and level mixed together — boards rarely repeat.':`${presetNames[preset]} with every word level mixed together.`):`Deals only ${levelNames[lvl]} words from ${presetNames[preset]}.`}const auto=!!$('#autoCategories')?.checked;const chips=$('#wordCategoryChips');if(chips){chips.classList.toggle('dimmed',auto);chips.querySelectorAll('input').forEach(i=>{i.disabled=auto})}const hint=$('#wordCategoriesHint');if(hint&&mode==='categories'){const n=selectedWordCategories().length;hint.textContent=auto?'4 fresh categories will be auto-picked for every new board.':n?`${n} categor${n===1?'y':'ies'} selected — the board is dealt only from these.`:'Pick one or more categories — or switch on auto-pick above.'}}
function updateCustomWordsHint(){const hint=$('#customWordsHint'),ta=$('#customWords');if(!hint||!ta)return;const n=parseCustomWordsClient(ta.value).length;hint.classList.toggle('ready',n>=25);hint.textContent=n===0?'Add at least 25 unique words. Short phrases are welcome.':`${n} unique word${n===1?'':'s'} — ${n>=25?'ready to play.':'add '+(25-n)+' more to reach 25.'}`}
function validateWordPack(){const mode=wordPackMode();if(mode==='manual'){const n=parseCustomWordsClient($('#customWords')?.value||'').length;if(n<25){toast(`Add at least 25 unique words to your custom pack — you have ${n}.`,true);$('#customWords')?.focus();return false}}else if(mode==='categories'&&!$('#autoCategories')?.checked&&!selectedWordCategories().length){toast('Pick at least one word category, or turn on auto-pick.',true);return false}return true}
const AI_THEME_POOL=['wildlife','food','drink','plants','weather','space','ocean','transport','home','tools','technology','body','clothing','music','sports','geography','money','school','time','art','communication','fantasy','work','travel','emotion','shapes','materials','action','object','science','city','adventure','kitchen'];
function pickHiddenThemes(count=4){const pool=[...AI_THEME_POOL];for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}return pool.slice(0,count)}
const AI_DIFFICULTY={
  beginner:'Beginner: very common, short, simple everyday words (mostly 3-6 letters) that a child would know. Concrete nouns only.',
  average:'Average: common, familiar everyday words (mostly 4-8 letters) for objects, places, nature, food and activities.',
  mix:'Mix: a balanced blend - mostly common familiar words with a sprinkling of more interesting, less common ones (mostly 4-9 letters).',
  pro:'Pro: less common but still recognisable words (mostly 6-10 letters) that invite clever, lateral clues. Avoid everyday basics.',
  advanced:'Advanced: sophisticated, uncommon but real English words (mostly 7-12 letters), vivid and picturable, with some abstract ideas.',
  fluent:'Fluent: the hardest, rarest literary English words (mostly 8+ letters) - elegant and evocative, still valid dictionary words. No names, slang or jargon.'
};
function parseGroupedAIWords(text){
  const groups=new Map();
  for(const line of String(text||'').split(/\r?\n/)){
    const m=line.match(/^\s*(?:theme\s*)?#?(\d{1,2})\s*[:.)\]-]\s*(.+)$/i);
    if(!m)continue;
    const idx=Number(m[1]),arr=groups.get(idx)||[];
    let entries=parseCustomWordsClient(m[2]);
    if(!m[2].includes(',')&&/\s/.test(m[2].trim()))entries=parseCustomWordsClient(m[2].trim().replace(/\s+/g,','));
    for(const w of entries){
      if(arr.length<3&&!arr.includes(w))arr.push(w);
    }
    groups.set(idx,arr);
  }
  const balanced=[],seen=new Set();
  for(const idx of [...groups.keys()].sort((a,b)=>a-b)){
    for(const w of groups.get(idx).slice(0,3)){
      if(!seen.has(w)){seen.add(w);balanced.push(w)}
    }
  }
  return balanced;
}
async function fetchAIWords(){
  const themes=pickHiddenThemes(25),seed=Math.floor(Math.random()*1000000000)+1;
  const difficulty=AI_DIFFICULTY[$('#aiDifficulty')?.value]?$('#aiDifficulty').value:'mix';
  const themeList=themes.map((t,i)=>`${i+1}. ${t}`).join('\n');
  const prompt=`Create a word-game pack for Codenames. Here are ${themes.length} secret themes:\n${themeList}\nFor EACH theme write exactly 3 unique, vivid, family-friendly words or short phrases (1 to 3 words each) inspired by that theme. No word may repeat anywhere in the pack, no theme may have more than 3 words, and never use a theme's own name as one of its words.\nDifficulty: ${AI_DIFFICULTY[difficulty]}\nFavour concrete, picturable entries and do not use proper names.\nReturn ONLY ${themes.length} lines in exactly this format, one theme per line, its 3 entries separated by commas, and nothing else:\n1: word, word, word\n2: word, word, word\n(seed ${seed})`;
  const url=`https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai-fast&seed=${seed}`;
  const controller=typeof AbortController!=='undefined'?new AbortController():null;
  const timer=controller?setTimeout(()=>controller.abort(),45000):null;
  try{
    const res=await fetch(url,{signal:controller?.signal,headers:{Accept:'text/plain'}});
    const text=await res.text();
    if(!res.ok){const m=String(text).match(/(\d+)\s*seconds/i);const err=new Error('ai-unavailable');err.waitSeconds=m?Number(m[1]):null;throw err}
    const grouped=parseGroupedAIWords(text);
    const themeSet=new Set(themes);
    const withoutThemeNames=list=>list.filter(w=>!themeSet.has(w));
    const groupedClean=withoutThemeNames(grouped);
    if(groupedClean.length>=25)return groupedClean;
    const flatClean=withoutThemeNames(parseCustomWordsClient(text));
    return flatClean.length>=25?flatClean:parseCustomWordsClient(text);
  }finally{if(timer)clearTimeout(timer)}
}
function fillCustomWords(words){const ta=$('#customWords');if(!ta)return false;const clean=parseCustomWordsClient((words||[]).join('\n'));if(clean.length<25)return false;ta.value=clean.slice(0,120).join('\n');updateCustomWordsHint();return true}
async function generateAIWords(){
  const btn=$('#generateAIWords');if(!btn||btn.disabled)return;
  const original=btn.innerHTML;btn.disabled=true;btn.textContent='Generating…';
  try{
    let words=[];
    try{words=await fetchAIWords()}catch(aiErr){
      try{const res=await fetch(`/codenames/generated-words?difficulty=${encodeURIComponent($('#aiDifficulty')?.value||'mix')}`);const data=res.ok?await res.json():null;const fallback=parseCustomWordsClient((data?.words||[]).join('\n'));if(fallback.length>=25&&fillCustomWords(fallback)){toast('Free AI is busy right now, so I filled your pack from built-in words instead.');return}}catch(_){}
      throw aiErr;
    }
    if(fillCustomWords(words))toast('Fresh AI word pack generated — tweak any words you like.');
    else toast('The AI replied with too few usable words — tap generate again in a moment.',true);
  }catch(err){
    toast(err?.waitSeconds?`Free AI needs a short rest — try again in about ${err.waitSeconds} seconds.`:'Could not generate words just now — check your connection and try again.',true);
  }finally{btn.disabled=false;btn.innerHTML=original}
}
function handle(m){if(m.t==='state'){const prev=S.st;if(prev&&prev.moveNo!==m.moveNo&&S.soundOn)window.Snd?.cardPlay();if(prev&&prev.activeSeat!==m.activeSeat&&m.activeName&&S.voiceOn)speak(`${m.activeName}'s turn`,`${m.activeName} નો વારો`);S.st=m;if(!voiceMessageContext())cancelVoiceRecording();S.code=m.code;S.token=m.rejoinToken||S.token;window.SeatTools?.capture('codenames',m);if(S.token)localStorage.setItem('codenamesToken',S.token);syncUrl();render();return}if(m.t==='chat'){if(S.st){S.st.chat=m.chat||[];renderSocialPanel(S.st)}return}if(m.t==='voiceMessage'){handleVoiceMessage(m.message);return}if(m.t==='voiceHistory'){(m.messages||[]).forEach(it=>handleVoiceMessage(it,true));return}if(m.t==='error'){toast(m.msg,true);return}if(m.t==='kicked'){toast(m.msg,true);setTimeout(()=>location.href='/codenames',900)}}
function speak(text,guText){if(!S.voiceOn||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(window.PGVoice?window.PGVoice.pick(text,guText):text);u.rate=.96;window.speechSynthesis.speak(u)}
function syncUrl(){if(!S.code)return;const q=new URLSearchParams({r:S.code});if(S.token)q.set('p',S.token);history.replaceState(null,'',location.pathname+'?'+q)}
function publicInvite(){return location.origin+'/codenames?r='+S.code}
function quickPlay(){if(!validateWordPack())return;const name=playerName(),variant=S.variant;wsSend({t:'quickPlay',game:'codenames',name,token:S.token||makeToken(),bots:variant==='duet'?1:3,options:options()})}
function createRoom(){if(!validateWordPack())return;const name=playerName();wsSend({t:'create',game:'codenames',name,token:S.token||makeToken(),options:options()})}
function joinRoom(){const r=$('#roomCode').value.trim().toUpperCase();if(r.length<4){toast('Enter a room code first.',true);return}const name=playerName();if(S.code!==r)S.token=null;S.code=r;wsSend({t:'join',room:r,name,token:S.token||null})}
function handleVariant(v){S.variant=v==='duet'?'duet':'classic';$$('.variant').forEach(x=>x.classList.toggle('on',x.dataset.variant===S.variant));const role=$('#soloRole');if(S.variant==='duet'){role.innerHTML='<option value="operative">Operative — guess the words</option><option value="cluegiver">Clue-giver — guide the bot</option>';$('#soloRoleLabel').textContent='Your solo role';$('#soloRoleHint').textContent='Play with a bot partner. The bot can clue or guess.';$('#roomSizeNote').textContent='Duet room needs 2 players (or play solo with a bot).'}else{role.innerHTML='<option value="operative">Field Operative — guess the words</option><option value="spymaster">Spymaster — give clues</option>';$('#soloRoleLabel').textContent='Your solo role';$('#soloRoleHint').textContent='Play with bot Spymaster, bot partner, and a rival bot team.';$('#roomSizeNote').textContent='Classic room needs 4 players: one Spymaster and one Operative per team.'}}
function render(){const st=S.st;if(st&&st.phase!=='over')S.revealAll=false;applyTeamColors(st);$('#homeView').classList.toggle('hidden',!!st);$('#lobbyView').classList.toggle('hidden',!st||st.phase!=='lobby');$('#gameView').classList.toggle('hidden',!st||st.phase==='lobby');$('#leaveBtn').classList.toggle('hidden',!st);if(!st)return;if(st.phase==='lobby')renderLobby(st);else renderGame(st)}
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const TEAM_PALETTE=['#f04a4b','#ff8a3d','#f7c65c','#7bd88f','#36a9e8','#7c6cf0','#e05fd8','#ff5f8f'];
const TEAM_COLOR_NAMES={'#f04a4b':'Red','#ff8a3d':'Orange','#f7c65c':'Gold','#7bd88f':'Green','#36a9e8':'Blue','#7c6cf0':'Purple','#e05fd8':'Pink','#ff5f8f':'Rose'};
function teamDisplayName(st,team){const c=st&&st.teamColors?st.teamColors[team]:null;return(c&&TEAM_COLOR_NAMES[String(c).toLowerCase()])||(team==='blue'?'Blue':'Red')}

/* Push the room's custom team colors onto <body> as CSS variables. */
function applyTeamColors(st){
  const tc=st&&st.teamColors;
  const a=tc&&tc.red?String(tc.red):null;
  const b=tc&&tc.blue?String(tc.blue):null;
  document.body.classList.toggle('teams-custom',!!(a||b));
  if(a)document.body.style.setProperty('--team-a',a);else document.body.style.removeProperty('--team-a');
  if(b)document.body.style.setProperty('--team-b',b);else document.body.style.removeProperty('--team-b');
}

function renderLobby(st){
const variant=st.gameOptions?.variant==='duet'?'duet':'classic';
const duet=variant==='duet';
$('#lobbyMode').textContent=(duet?'CODENAMES · DUET':'CODENAMES · CLASSIC')+` · ${(st.gameOptions?.botDifficulty||'normal').toUpperCase()} BOTS`;
$('#lobbyCode').textContent=st.code;$('#inviteUrl').value=publicInvite();
$('#lobbyHint').textContent=duet?'Invite one partner. Pick your side and team color below — clues then alternate between you.':'Invite friends to fill both teams. Choose your team, role and colors below — the host can move anyone.';
const list=st.seats||[];
const me=st.you,isHost=me===st.hostId,editable=!!st.canSwitchTeams;
const mySeat=list.find(s=>s.id===me)||null;
const myKey=duet?(mySeat&&Number(mySeat.codenamesSide)===1?'blue':'red'):((mySeat&&mySeat.codenamesTeam)||'red');

function seatRow(s){
const canEdit=editable&&(s.id===me||isHost)&&!s.isBot;
let ctrls='';
if(canEdit){
if(duet){
ctrls=`<div class="seat-controls">`
+`<button type="button" class="seat-btn team-a ${s.codenamesSide===0?'on':''}" data-act="side" data-val="0" data-seat="${s.id}" aria-pressed="${s.codenamesSide===0}" ${s.codenamesSide===0?'disabled':''}>Side 1</button>`
+`<button type="button" class="seat-btn team-b ${s.codenamesSide===1?'on':''}" data-act="side" data-val="1" data-seat="${s.id}" aria-pressed="${s.codenamesSide===1}" ${s.codenamesSide===1?'disabled':''}>Side 2</button>`
+`</div>`;
}else{
ctrls=`<div class="seat-controls">`
+`<button type="button" class="seat-btn team-a ${s.codenamesTeam==='red'?'on':''}" data-act="team" data-val="red" data-seat="${s.id}" aria-pressed="${s.codenamesTeam==='red'}" ${s.codenamesTeam==='red'?'disabled':''}>${iconSVG('users',11)} ${esc(teamDisplayName(st,'red'))}</button>`
+`<button type="button" class="seat-btn team-b ${s.codenamesTeam==='blue'?'on':''}" data-act="team" data-val="blue" data-seat="${s.id}" aria-pressed="${s.codenamesTeam==='blue'}" ${s.codenamesTeam==='blue'?'disabled':''}>${iconSVG('users',11)} ${esc(teamDisplayName(st,'blue'))}</button>`
+`<button type="button" class="seat-btn ${s.codenamesRole==='spymaster'?'on':''}" data-act="role" data-val="spymaster" data-seat="${s.id}" ${s.codenamesRole==='spymaster'?'disabled':''}>${iconSVG('crown',11)} Spymaster</button>`
+`<button type="button" class="seat-btn ${s.codenamesRole==='operative'?'on':''}" data-act="role" data-val="operative" data-seat="${s.id}" ${s.codenamesRole==='operative'?'disabled':''}>${iconSVG('eye',11)} Operative</button>`
+`</div>`;
}
}
const roleTxt=s.codenamesRole?` · ${esc(s.codenamesRole)}`:(duet&&Number.isInteger(s.codenamesSide)?` · Side ${s.codenamesSide+1}`:'');
return `<div class="lobby-seat ${s.id===me?'mine':''}"><div class="seat-id"><span>${esc(s.name)}${s.isBot?' · BOT':''}</span><small>${s.connected?'Ready':'Connecting'}${roleTxt}</small></div>${ctrls}</div>`;
}

function swatches(key){
const cur=(st.teamColors&&st.teamColors[key])||null;
const canEdit=editable&&(isHost||myKey===key);
return `<div class="seat-swatches"><span class="swatch-label">COLOR</span>`
+TEAM_PALETTE.map(c=>`<button type="button" class="swatch ${cur===c?'on':''}" style="background:${c}" data-act="color" data-team="${key}" data-color="${c}" aria-label="${teamDisplayName(st,key)} team color ${TEAM_COLOR_NAMES[c]||c}" aria-pressed="${cur===c}" ${canEdit?'':'disabled'}></button>`).join('')
+`</div>`;
}

let html='';
if(duet){
html=[0,1].map(side=>{
const key=side?'blue':'red';
const members=list.filter(s=>s.codenamesSide===side);
return `<div class="lobby-team ${key}"><h3>SIDE ${side+1}</h3>${members.map(seatRow).join('')||'<small>Waiting for a player…</small>'}${swatches(key)}</div>`;
}).join('');
}else{
html=['red','blue'].map(team=>{
const members=list.filter(s=>s.codenamesTeam===team);
return `<div class="lobby-team ${team}"><h3>${esc(teamDisplayName(st,team).toUpperCase())} TEAM</h3>${members.map(seatRow).join('')||'<small>Waiting for a player…</small>'}${swatches(team)}</div>`;
}).join('');
}
$('#lobbyTeams').innerHTML=html;
$('#lobbyTeams').onclick=(e)=>{
const btn=e.target.closest('button[data-act]');
if(!btn||btn.disabled)return;
const act=btn.dataset.act;
if(act==='team')wsSend({t:'setTeam',team:btn.dataset.val,seatId:btn.dataset.seat});
else if(act==='side')wsSend({t:'setTeam',team:Number(btn.dataset.val),seatId:btn.dataset.seat});
else if(act==='role')wsSend({t:'setRole',role:btn.dataset.val,seatId:btn.dataset.seat});
else if(act==='color')wsSend({t:'setTeamColor',team:btn.dataset.team,color:btn.dataset.color});
};

const warn=$('#setupWarning');
if(warn){
const msg=st.setupWarning||null;
warn.classList.toggle('hidden',!msg);
if(msg)warn.innerHTML=`${iconSVG('warning',14)}<span>${esc(msg)}</span>`;
}

const tools=$('#lobbyTools');tools.innerHTML='';
if(isHost){
const add=document.createElement('button');
add.type='button';
add.textContent=duet?'Add bot partner':'Add bot';
add.disabled=list.length>=(duet?2:8);
add.onclick=()=>wsSend({t:'addBot',skill:'pro'});
tools.append(add);
const min=duet?2:4;
const btn=$('#startBtn');
btn.classList.remove('hidden');
const short=list.length<min;
btn.disabled=short||!!st.setupWarning;
btn.textContent=short?`Need ${min-list.length} more player${min-list.length===1?'':'s'}`:(st.setupWarning?'Fix team setup to start':'Start mission');
btn.onclick=()=>wsSend({t:'start'});
}else $('#startBtn').classList.add('hidden');
}

function canSeeKey(st){return!!st.key&&(st.variant==='classic'?st.role==='spymaster':true)}
function teamRail(st,side){const duet=st.variant==='duet';const team=duet?null:(side===0?'red':'blue');const activeClueSide=duet?(st.clue?.side??st.clueSide):null;const isActive=duet?(st.phase==='sudden'||(st.phase==='guess'?1-activeClueSide:activeClueSide)===side):st.turnTeam===team;const seatList=st.codenamesSeats||[];let title,sub,count,rows=[];if(duet){title=`SIDE ${side+1}`;sub=activeClueSide===side?(st.phase==='guess'?'CLUE GIVER':'GIVING CLUES'):(st.phase==='guess'?'OPERATIVE':'NEXT CLUE GIVER');count=st.sideRemaining?.[side]??0;for(const s of seatList.filter(x=>x.side===side))rows.push(`<div class="team-person"><i>${esc(s.name.slice(0,1).toUpperCase())}</i><span>${esc(s.name)}${s.isBot?' · BOT':''}<small>${activeClueSide===side?'Clue giver':'Operative'}</small></span></div>`)}else{title=teamDisplayName(st,team).toUpperCase()+' TEAM';sub=st.turnTeam===team?(st.phase==='guess'?'OPERATIVES GUESSING':'SPYMASTER TO GIVE CLUE'):'STANDBY';count=st.keysRemaining?.[team]??0;const info=st.teams?.[team]||{};rows.push(`<div class="team-person"><i class="team-role-icon">${iconSVG('crown',16)}</i><span>${esc(info.spymaster||'Waiting')}<small>SPYMASTER</small></span></div>`);for(const name of info.operatives||[])rows.push(`<div class="team-person"><i>${esc(String(name).slice(0,1).toUpperCase())}</i><span>${esc(name)}<small>OPERATIVE</small></span></div>`)}const color=side===0?'red':'blue';return`<div class="rail-head ${color} ${isActive?'active':''}"><div><b>${title}</b><small>${sub}</small></div><strong>${count}</strong></div><div class="rail-caption">${duet?'AGENTS TO FIND':'TEAM PLAYERS'}</div><div class="team-people">${rows.join('')}</div>${duet?`<div class="rail-foot">${st.foundCount||0} / 15 found</div>`:''}` }
function isGuessingActor(st){if(!st||!['guess','sudden'].includes(st.phase))return false;if(st.phase==='sudden')return st.yourTurn;return st.yourTurn&&(st.variant==='duet'||st.role==='operative')}
function renderGame(st){const duet=st.variant==='duet',spy=canSeeKey(st),showAll=spy||(st.phase==='over'&&S.revealAll),canClue=st.phase==='clue'&&st.yourTurn,canGuess=isGuessingActor(st);const ownTeam=st.team;const botTag=(st.codenamesSeats||[]).some(s=>s.isBot)?` · ${(st.botDifficulty||'normal').toUpperCase()} BOTS`:'';$('#modeBadge').textContent=(duet?'CO-OP · DUET':'CLASSIC · '+(ownTeam?teamDisplayName(st,ownTeam).toUpperCase():'TEAM'))+botTag;const packTag=$('#wordPackTag');if(packTag){packTag.textContent=st.wordPackLabel?`Word pack: ${st.wordPackLabel}${st.wordPoolSize?` · ${Number(st.wordPoolSize).toLocaleString()} words`:''}`:'';packTag.classList.toggle('hidden',!st.wordPackLabel)}$('#gameHeading').textContent=st.phase==='over'?(duet?'Mission complete.':'Final reveal.'):(st.phase==='sudden'?'One last chance.':st.phase==='guess'?'Find the codenames.':'Think of a clever clue.');$('#newGameBtn').onclick=()=>location.href='/codenames';$('#redTeamRail').innerHTML=teamRail(st,0);$('#blueTeamRail').innerHTML=teamRail(st,1);$('#boardTurnLabel').textContent=st.phase==='sudden'?'FINAL SUDDEN-DEATH GUESSES':st.phase==='guess'?`${duet?'OPERATIVE':'TEAM '+teamDisplayName(st,st.turnTeam).toUpperCase()} IS GUESSING`:`${duet?'CLUEGIVER':'SPYMASTER'} TURN`;const revealRow=$('#revealRow');if(revealRow){revealRow.classList.toggle('hidden',st.phase!=='over');const rb=$('#revealBtn');if(rb)rb.textContent=S.revealAll?'Hide answers':'Reveal all agents'}
$('#classicScore').classList.toggle('hidden',duet);$('#duetScore').classList.toggle('hidden',!duet);if(!duet){const teams=st.teams||{};$('#classicScore').innerHTML=['red','blue'].map(team=>`<div class="team-chip ${team} ${st.turnTeam===team?'active':''}"><b>${team.toUpperCase()}</b><span>${st.keysRemaining?.[team]??0} agents left</span></div>`).join('');$('#scoreInfo').textContent=`${st.keysRemaining?.[ownTeam]??0} targets remain`}else{$('#duetScore').innerHTML=`<span class="timer-token"><i>${iconSVG('clock',14)}</i>${st.turnsLeft} ${st.turnsLeft===1?'TURN':'TURNS'} LEFT</span><span class="agent-progress">${st.foundCount||0} / 15 agents contacted</span>`;$('#scoreInfo').textContent=`${st.foundCount||0} / 15 found`}
const legend=$('#keyLegend');legend.classList.toggle('hidden',!showAll);legend.innerHTML=spy?(duet?`<span class="legend-pill green">${iconSVG('target',14)} Agent for your partner</span><span class="legend-pill danger">${iconSVG('skull',14)} Assassin</span><span class="legend-pill">${iconSVG('person',14)} Bystander</span>`:`<span class="legend-pill red">${iconSVG('target',14)} ${teamDisplayName(st,'red')} agent</span><span class="legend-pill blue">${iconSVG('target',14)} ${teamDisplayName(st,'blue')} agent</span><span class="legend-pill">${iconSVG('person',14)} Bystander</span><span class="legend-pill danger">${iconSVG('skull',14)} Assassin</span>`):'';
$('#wordGrid').innerHTML=(st.board||[]).map((card,i)=>{const key=showAll?st.key?.[i]:null;let cls='';if(duet){if(card.revealed==='assassin')cls='reveal-assassin';else if((st.found||[]).includes(i))cls='reveal-agent';else if(spy&&key==='agent')cls='spy-green';else if(spy&&key==='assassin')cls='spy-assassin';else if(card.revealed==='bystander')cls='marked-bystander';if(S.revealAll&&st.allKeys&&!cls){const a0=st.allKeys[0]?.[i],a1=st.allKeys[1]?.[i];if(a0==='assassin'||a1==='assassin')cls='spy-assassin';else if(a0==='agent'||a1==='agent')cls='spy-green'}}else{if(card.revealed==='red'||card.revealed==='blue'||card.revealed==='neutral'||card.revealed==='assassin')cls='reveal-'+card.revealed;else if(key)cls='spy-'+(key==='neutral'?'neutral':key)}const clickable=canGuess&&(duet?!((st.found||[]).includes(i)):!card.revealed);const pop=st.lastAction?.type==='guess'&&st.lastAction.index===i;const mark=duet?(card.revealed==='assassin'?'skull':(st.found||[]).includes(i)?'checkCircle':key==='assassin'&&spy?'skull':card.revealed==='bystander'?'person':''):card.revealed==='assassin'?'skull':card.revealed==='neutral'?'person':key==='assassin'?'skull':'';return`<button class="word-card ${cls} ${clickable?'clickable':''} ${pop?'reveal-pop':''}" data-index="${i}" ${clickable?'':'disabled'}><span>${esc(card.word)}</span>${mark?`<i class="word-mark mark-${mark}" aria-hidden="true">${iconSVG(mark,14)}</i>`:''}</button>`}).join('');
for(const btn of $$('.word-card.clickable'))btn.onclick=()=>{S.selected=Number(btn.dataset.index);wsSend({t:'codenamesAction',action:{t:'guess',index:S.selected}})};
const active=st.activeName||'the other team';const status=$('#turnStatus');if(st.phase==='over')status.textContent=duet?(st.won==='team'?'Both agents made it home. Mission success.':'Mission compromised. The assassin found you.'):`${(st.won==='red'||st.won==='blue')?teamDisplayName(st,st.won).toUpperCase():(st.won||'').toUpperCase()} TEAM WINS`;else if(st.phase==='sudden')status.textContent='Sudden death — guess any remaining agent; one wrong choice loses.';else if(canClue)status.textContent=duet?'Your clue. Help your partner find the green agents.':`Your clue — ${teamDisplayName(st,st.turnTeam)} Spymaster.`;else if(canGuess)status.textContent=duet?`Your guess — clue from ${active}.`:`Your team guesses from ${active}'s clue.`;else if(st.phase==='clue')status.textContent=duet?`${active} is choosing a clue…`:`${teamDisplayName(st,st.turnTeam)} Spymaster ${active} is thinking…`;else status.textContent=duet?`${active} is guessing…`:`${teamDisplayName(st,st.turnTeam)} team is guessing…`;const activeSeatObj=(st.codenamesSeats||[]).find(s=>s.id===st.activeSeat);const botThinking=!!activeSeatObj?.isBot&&!canClue&&!canGuess&&['clue','guess','sudden'].includes(st.phase);if(botThinking)status.textContent=status.textContent.replace(/…+$/,'');status.classList.toggle('bot-thinking',botThinking);
const clue=$('#clueDisplay');clue.classList.toggle('hidden',!st.clue);clue.innerHTML=st.clue?`<small>${esc(st.clue.by===st.you?'YOUR CLUE':`CLUE · ${st.variant==='classic'?teamDisplayName(st,st.clue.team).toUpperCase():`SIDE ${(st.clue.side||0)+1}`}`)}</small>${esc(st.clue.word)} <span>${st.clue.number}</span>`:'';
$('#clueForm').classList.toggle('hidden',!canClue);$('#passBtn').classList.toggle('hidden',!(duet&&canClue));$('#passBtn').onclick=()=>wsSend({t:'codenamesAction',action:{t:'pass'}});$('#guessControls').classList.toggle('hidden',!canGuess);$('#waitControls').classList.toggle('hidden',st.phase==='over'||canClue||canGuess||st.phase==='sudden');$('#suddenInfo').classList.toggle('hidden',st.phase!=='sudden');$('#endTurnBtn').classList.toggle('hidden',!canGuess||!st.guessesMade||st.phase==='sudden');$('#endTurnBtn').onclick=()=>wsSend({t:'codenamesAction',action:{t:'endTurn'}});
const form=$('#clueForm');form.onsubmit=e=>{e.preventDefault();if(!canClue)return;const word=$('#clueWord').value.trim(),number=Number($('#clueNumber').value);wsSend({t:'codenamesAction',action:{t:'clue',word,number}});$('#clueWord').value=''};
$('#rolePill').textContent=duet?`${st.role==='cluegiver'?'CLUE-GIVER':'OPERATIVE'} · SIDE ${(st.side||0)+1}`:`${(st.role||'PLAYER').toUpperCase()} · ${teamDisplayName(st,st.team).toUpperCase()}`;$('#keyHint').textContent=spy?(duet?'Private side key: use these agents for your partner’s clues.':'You see the full key. Your Operatives do not.'):(duet?'Your key is hidden while you guess.':'The key stays with the Spymasters.');$('#keyCounts').innerHTML=spy?(duet?`<span class="key-count green">${st.key.filter(x=>x==='agent').length} agent targets</span><span class="key-count">${st.key.filter(x=>x==='bystander').length} bystanders</span><span class="key-count red">${st.key.filter(x=>x==='assassin').length} assassins</span>`:`<span class="key-count red">${st.keysRemaining?.red??0} ${teamDisplayName(st,'red').toLowerCase()} left</span><span class="key-count blue">${st.keysRemaining?.blue??0} ${teamDisplayName(st,'blue').toLowerCase()} left</span>`):'';
$('#activityCount').textContent=`${st.log?.length||0} moves`;$('#activityLog').innerHTML=(st.log||[]).slice().reverse().map(x=>`<div class="log-entry">${esc(x)}</div>`).join('');
renderSocialPanel(st);renderWinnerPopup(st,duet);}
function renderSocialPanel(st){document.querySelectorAll('.panel-tabs [data-tab]').forEach(b=>{const active=b.dataset.tab===S.socialTab;b.classList.toggle('on',active);b.setAttribute('aria-selected',String(active))});$('#codeChatPanel').classList.toggle('hidden',S.socialTab!=='chat');$('#codePlayersPanel').classList.toggle('hidden',S.socialTab!=='players');$('#codeMovesPanel').classList.toggle('hidden',S.socialTab!=='moves');$('#codePlayerCount').textContent=`${(st.codenamesSeats||[]).length} seated`;$('#socialPlayers').innerHTML=(st.codenamesSeats||[]).map(s=>`<div class="social-player"><i>${esc(s.name.slice(0,1).toUpperCase())}</i><span><b>${esc(s.name)}${s.id===st.you?' · You':''}${s.isBot?' · BOT':''}</b><small>${esc(s.role||'Player')} · ${s.team?esc(teamDisplayName(st,s.team)):`Side ${(s.side??0)+1}`}</small></span></div>`).join('');window.SeatTools?.mount($('#socialPlayers'),'codenames',st,wsSend);const log=$('#chatLog');log.innerHTML=(st.chat||[]).map(m=>{if(m.type==='voice'){const clip=S.voiceAudio.get(m.id);return `<div class="chat-message ${m.name===S.name?'mine':''}"><b>${esc(m.name)}</b><span class="voice-label">Voice note</span>${clip?`<audio controls preload="none" src="data:${clip.mime};base64,${clip.audio}" aria-label="Voice message from ${esc(m.name)}"></audio>`:'<span class="voice-label">Audio loading…</span>'}</div>`}return `<div class="chat-message ${m.name===S.name?'mine':''}"><b>${esc(m.name)}</b><span>${esc(m.text||'')}</span></div>`}).join('')||'<p class="empty-note">Say hello to your table.</p>';log.scrollTop=log.scrollHeight;updateVoiceUi()}
function renderWinnerPopup(st,duet){const panel=$('#resultPanel'),reopen=$('#resultReopen');if(st.phase!=='over'||!st.won){panel.classList.add('hidden');panel.classList.remove('dismissed');reopen.classList.add('hidden');S.winnerKey=null;return}const key=`${st.code}:${st.moveNo}:${st.won}`;if(S.winnerKey!==key){S.winnerKey=key;const wonTeam=st.won==='red'||st.won==='blue'?st.won:null;const team=wonTeam?st.teams?.[wonTeam]:null;const title=duet?(st.won==='team'?'Mission accomplished!':'The assassin wins'):`${teamDisplayName(st,wonTeam)} Team wins!`;const detail=duet?(st.won==='team'?`${st.foundCount||15} agents found${Number.isFinite(st.turnsLeft)?` · ${st.turnsLeft} turns to spare`:''}`:'An assassin ended the mission. Regroup and try another mission.'):`${st.keysRemaining?.[wonTeam]??0} ${teamDisplayName(st,wonTeam).toLowerCase()} agents left on the board`;const roster=team?`<div class="winner-roster"><span><b>SPYMASTER</b>${esc(team.spymaster||'—')}</span><span><b>OPERATIVES</b>${esc((team.operatives||[]).join(', ')||'—')}</span></div>`:duet?`<div class="winner-roster"><span><b>TEAM</b>Co-op agents</span><span><b>PLAYERS</b>${esc((st.codenamesSeats||[]).map(s=>s.name).join(' · ')||'Your team')}</span></div>`:'';const last=st.log?.[st.log.length-1]||'';panel.className=`result-panel ${st.won==='assassin'?'lose':'win'}`;panel.innerHTML=`<div class="win-popup-card"><button id="winnerClose" class="win-popup-close" type="button" aria-label="Close result">${iconSVG('close',18)}</button><div class="win-sparkles" aria-hidden="true">${[0,1,2,3,4].map((_,i)=>`<i>${iconSVG('sparkles',14-i%2*3)}</i>`).join('')}</div><div class="winner-trophy">${iconSVG('trophy',38)}</div><div class="eyebrow">${duet?'MISSION COMPLETE':'FINAL SCORE'}</div><h2 id="winnerTitle">${esc(title)}</h2><p class="winner-detail">${esc(detail)}</p><div class="winner-meanings" id="winnerMeanings"><h4>WORD MEANINGS</h4><p class="meanings-loading">Loading meanings…</p></div>${roster}${last?`<p class="winner-last-action">${esc(last)}</p>`:''}<div class="winner-popup-actions">${st.you===st.hostId?`<button id="rematch" class="primary">${iconSVG('refresh',16)} New deal</button>`:''}<button id="reviewBoard" class="secondary">Review board</button></div></div>`;panel.classList.remove('hidden','dismissed');reopen.classList.add('hidden');$('#rematch')?.addEventListener('click',()=>wsSend({t:'rematch'}));$('#winnerClose').onclick=()=>{panel.classList.add('dismissed');reopen.classList.remove('hidden')};$('#reviewBoard').onclick=()=>{$('#winnerClose').click()};reopen.onclick=()=>{panel.classList.remove('dismissed');reopen.classList.add('hidden')};loadWordMeanings().then(dict=>fillWinnerMeanings(st,key,dict));const isWin=st.won!=='assassin';if(S.soundOn&&typeof Snd!=='undefined'){try{isWin?Snd.win():Snd.lose&&Snd.lose();}catch{}}if(isWin)celebrateWinner();}else{panel.classList.remove('hidden');if(!panel.classList.contains('dismissed'))reopen.classList.add('hidden')}}
function celebrateWinner(){if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;const colors=['#ffd36c','#ff747b','#72ccff','#74e5b2','#e6a1ff'];for(let i=0;i<42;i++){const piece=document.createElement('i');piece.className='win-confetti';piece.style.left=`${Math.random()*100}vw`;piece.style.setProperty('--confetti-color',colors[i%colors.length]);piece.style.setProperty('--fall-time',`${2.1+Math.random()*1.8}s`);piece.style.setProperty('--fall-delay',`${Math.random()*.5}s`);piece.style.setProperty('--spin',`${Math.random()*600-300}deg`);document.body.appendChild(piece);setTimeout(()=>piece.remove(),4800)}}
function toast(text,error=false){const t=$('#toast');t.textContent=text;t.classList.toggle('error',error);t.classList.remove('hidden');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.add('hidden'),2800)}
$$('.clue-choice').forEach(b=>b.onclick=()=>{$('#clueNumber').value=b.dataset.number;$('#clueNumberReadout').textContent=b.dataset.number;$$('.clue-choice').forEach(x=>{const active=x===b;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active))})});$$('.variant').forEach(b=>b.onclick=()=>handleVariant(b.dataset.variant));$$('.word-pack-tab').forEach(b=>b.onclick=()=>{$$('.word-pack-tab').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-selected',String(on))});syncWordPackUI()});$$('.word-cat').forEach(x=>x.addEventListener('change',syncWordPackUI));$('#autoCategories')?.addEventListener('change',syncWordPackUI);$('#wordListPreset')?.addEventListener('change',syncWordPackUI);$('#builtinWordLevel')?.addEventListener('change',syncWordPackUI);$('#customWords')?.addEventListener('input',updateCustomWordsHint);$('#generateAIWords')?.addEventListener('click',generateAIWords);$('#fillExampleWords')?.addEventListener('click',()=>{const ta=$('#customWords');if(ta){ta.value=EXAMPLE_CUSTOM_WORDS.join('\n');updateCustomWordsHint();ta.focus()}});syncWordPackUI();updateCustomWordsHint();$('#botsBtn').onclick=quickPlay;$('#friendsBtn').onclick=()=>$('#friendOptions').classList.toggle('hidden');$('#createRoom').onclick=createRoom;$('#joinBtn').onclick=joinRoom;$('#roomCode').onkeydown=e=>{if(e.key==='Enter')joinRoom()};$('#copyInvite').onclick=async()=>{try{await navigator.clipboard.writeText(publicInvite());toast('Invite link copied.')}catch{$('#inviteUrl').select();document.execCommand('copy');toast('Invite link copied.')}};$('#leaveBtn').onclick=()=>{cancelVoiceRecording();S.code=null;S.st=null;S.token=null;history.replaceState(null,'',location.pathname);try{S.ws.close()}catch{}render()};$('#rulesBtn').onclick=()=>$('#rulesModal').classList.remove('hidden');$('#closeRules').onclick=()=>$('#rulesModal').classList.add('hidden');$('#rulesModal').onclick=e=>{if(e.target.id==='rulesModal')$('#rulesModal').classList.add('hidden')};$$('.rules-tab').forEach(b=>b.onclick=()=>{$$('.rules-tab').forEach(x=>x.classList.toggle('on',x===b));$('#classicRules').classList.toggle('hidden',b.dataset.rules!=='classic');$('#duetRules').classList.toggle('hidden',b.dataset.rules!=='duet')});$('#playerName').value=localStorage.getItem('codenamesName')||'';S.token=new URLSearchParams(location.search).get('p')||null;handleVariant('classic');document.querySelectorAll('.panel-tabs [data-tab]').forEach(b=>b.onclick=()=>{S.socialTab=b.dataset.tab;if(S.st)renderSocialPanel(S.st)});$('#chatForm').onsubmit=e=>{e.preventDefault();const input=$('#chatInput'),text=input.value.trim();if(text){wsSend({t:'chat',text});input.value=''}};$('#soundBtn').onclick=()=>{S.soundOn=!S.soundOn;window.Snd?.setEnabled(S.soundOn);$('#soundBtn').innerHTML=window.iconSVG?window.iconSVG(S.soundOn?'sound':'mute',20):'';$('#soundBtn').setAttribute('aria-pressed',String(S.soundOn));$('#soundBtn').title=S.soundOn?'Sound effects on':'Sound effects off'};$('#voiceBtn').onclick=()=>{S.voiceOn=!S.voiceOn;if(!S.voiceOn)window.speechSynthesis?.cancel();$('#voiceBtn').innerHTML=window.iconSVG?window.iconSVG(S.voiceOn?'voice':'voiceOff',20):'';$('#voiceBtn').setAttribute('aria-pressed',String(S.voiceOn));$('#voiceBtn').title=S.voiceOn?'Voice announcements on':'Voice announcements off'};if(window.mountIcons)window.mountIcons();connect();

/* ---------- voice notes: hold to record, release to send ---------- */
Object.assign(S,{voiceAudio:new Map(),voiceHoldActive:false,voiceStarting:false,voiceRecording:false,voiceSending:false,voiceError:'',voiceStream:null,voiceRecorder:null,voiceChunks:[],voiceStartedAt:0,voiceTimer:null,voiceShouldSend:false,voicePlayback:null});
function voiceMessageContext(){return !!(S.st&&(S.st.phase==='clue'||S.st.phase==='guess'||S.st.phase==='sudden')&&!S.st.isLocal)}
function recordingSupported(){return !!(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder)}
function voiceStatusText(){return S.voiceError||(S.voiceStarting?'Requesting microphone…':S.voiceRecording?'Recording — release to send':S.voiceSending?'Sending voice note…':'Hold to record, release to send')}
function updateVoiceUi(){
  const button=$('#voiceRecordButton'),status=$('#voiceStatus');if(!button||!status)return;
  const inGame=voiceMessageContext(),available=inGame&&recordingSupported();
  button.disabled=!available||S.voiceSending;
  button.textContent=!available?(inGame?'Microphone unavailable':'Available during the game'):S.voiceSending?'Sending…':S.voiceRecording?'Recording…':'Hold to record';
  button.setAttribute('aria-pressed',String(S.voiceRecording));
  status.textContent=!recordingSupported()&&inGame?'Allow microphone access in your browser to send a voice note.':voiceStatusText();
}
async function startVoiceRecording(){
  if(S.voiceStarting||S.voiceRecording||S.voiceSending||!voiceMessageContext()||!recordingSupported())return;
  S.voiceStarting=true;S.voiceError='';updateVoiceUi();
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    if(!S.voiceHoldActive||!voiceMessageContext()||_S_wsNotOpen()){stream.getTracks().forEach(track=>track.stop());S.voiceStream=null;S.voiceStarting=false;updateVoiceUi();return}
    S.voiceStream=stream;
    const types=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'];
    const mimeType=types.find(type=>MediaRecorder.isTypeSupported?.(type));
    S.voiceRecorder=new MediaRecorder(stream,mimeType?{mimeType,audioBitsPerSecond:48000}:{audioBitsPerSecond:48000});
    S.voiceChunks=[];S.voiceShouldSend=false;S.voiceStartedAt=Date.now();
    S.voiceRecorder.ondataavailable=event=>{if(event.data?.size)S.voiceChunks.push(event.data)};
    S.voiceRecorder.onerror=()=>{S.voiceError='Recording failed. Check your microphone.';stopVoiceRecording(true)};
    S.voiceRecorder.onstop=()=>{
      const recorder=S.voiceRecorder;
      const blob=new Blob(S.voiceChunks,{type:recorder?.mimeType||S.voiceChunks[0]?.type||'audio/webm'});
      const shouldSend=S.voiceShouldSend,elapsed=Date.now()-S.voiceStartedAt;
      S.voiceChunks=[];S.voiceRecorder=null;S.voiceRecording=false;S.voiceShouldSend=false;
      clearTimeout(S.voiceTimer);S.voiceTimer=null;
      S.voiceStream?.getTracks().forEach(track=>{try{track.stop()}catch(_){}});S.voiceStream=null;
      if(shouldSend&&elapsed>=450&&blob.size)uploadVoice(blob);
      else if(shouldSend)S.voiceError='Hold for a little longer to record.';
      updateVoiceUi();
    };
    S.voiceRecorder.start();S.voiceStarting=false;S.voiceRecording=true;
    S.voiceTimer=setTimeout(()=>stopVoiceRecording(false),15000);
    updateVoiceUi();
  }catch(error){
    stream?.getTracks().forEach(track=>{try{track.stop()}catch(_){}});
    S.voiceStream=null;S.voiceStarting=false;S.voiceRecording=false;
    S.voiceError=error?.name==='NotAllowedError'?'Microphone permission was denied.':'Could not start recording. Check microphone access.';
    updateVoiceUi();toast(S.voiceError);
  }
}
function _S_wsNotOpen(){return !(S.ws&&S.ws.readyState===1)}
function stopVoiceRecording(cancel=false){
  S.voiceHoldActive=false;clearTimeout(S.voiceTimer);S.voiceTimer=null;
  if(S.voiceRecorder&&S.voiceRecorder.state!=='inactive'){
    S.voiceShouldSend=!cancel;
    try{S.voiceRecorder.stop()}catch(_){}
  }else{
    if(cancel)S.voiceStream?.getTracks().forEach(track=>{try{track.stop()}catch(_){}});
    if(cancel){S.voiceStream=null;S.voiceStarting=false;S.voiceRecording=false}
  }
  updateVoiceUi();
}
function cancelVoiceRecording(){
  S.voiceHoldActive=false;S.voiceShouldSend=false;clearTimeout(S.voiceTimer);S.voiceTimer=null;
  if(S.voiceRecorder&&S.voiceRecorder.state!=='inactive'){try{S.voiceRecorder.stop()}catch(_){}}
  else{S.voiceStream?.getTracks().forEach(track=>{try{track.stop()}catch(_){}});S.voiceStream=null;S.voiceStarting=false;S.voiceRecording=false}
  updateVoiceUi();
}
function uploadVoice(blob){
  if(!voiceMessageContext()||_S_wsNotOpen()){S.voiceError='Cannot send now. Rejoin the room and try again.';updateVoiceUi();return}
  S.voiceSending=true;updateVoiceUi();
  const reader=new FileReader();
  reader.onerror=()=>{S.voiceSending=false;S.voiceError='Could not prepare the voice note.';updateVoiceUi()};
  reader.onload=()=>{
    const data=String(reader.result||''),encoded=data.slice(data.indexOf(',')+1);
    if(!encoded||encoded.length>160000){S.voiceSending=false;S.voiceError='Voice note is too large. Try a shorter recording.';updateVoiceUi();return}
    wsSend({t:'voiceMessage',mime:(blob.type||'audio/webm').split(';')[0],audio:encoded});
    S.voiceSending=false;updateVoiceUi();
  };
  reader.readAsDataURL(blob);
}
function handleVoiceMessage(message,isHistory=false){
  if(!message?.id||!S.st)return;
  S.voiceAudio.set(message.id,{mime:message.mime,audio:message.audio});
  while(S.voiceAudio.size>6)S.voiceAudio.delete(S.voiceAudio.keys().next().value);
  S.st.chat=S.st.chat||[];
  if(!S.st.chat.some(entry=>entry.id===message.id))S.st.chat.push({id:message.id,type:'voice',name:message.name,at:message.at});
  renderSocialPanel(S.st);
  if(!isHistory&&message.fromSeatId!==S.st.you){
    const audio=new Audio(`data:${message.mime};base64,${message.audio}`);
    if(S.voicePlayback&&S.voicePlayback!==audio){try{S.voicePlayback.pause()}catch(_){}}
    S.voicePlayback=audio;
    audio.play().catch(()=>toast('Voice note received — tap play to listen.'));
  }
}
const voiceButton=$('#voiceRecordButton');
if(voiceButton){
  voiceButton.onpointerdown=event=>{if(event.button!=null&&event.button!==0)return;event.preventDefault();try{voiceButton.setPointerCapture?.(event.pointerId)}catch(_){ }S.voiceHoldActive=true;startVoiceRecording()};
  voiceButton.onpointerup=event=>{event.preventDefault();S.voiceHoldActive=false;stopVoiceRecording(false)};
  voiceButton.onpointercancel=()=>stopVoiceRecording(true);
  voiceButton.onkeydown=event=>{if((event.key===' '||event.key==='Enter')&&!event.repeat){event.preventDefault();S.voiceHoldActive=true;startVoiceRecording()}};
  voiceButton.onkeyup=event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();S.voiceHoldActive=false;stopVoiceRecording(false)}};
}

/* ---------- after-game reveal + word meanings on the result window ---------- */
let _meaningsPromise=null;
function loadWordMeanings(){
  if(window.CODENAMES_WORD_MEANINGS)return Promise.resolve(window.CODENAMES_WORD_MEANINGS);
  if(!_meaningsPromise){_meaningsPromise=new Promise(res=>{const s=document.createElement('script');s.src='/codenames/word-meanings.js?v=1';s.onload=()=>res(window.CODENAMES_WORD_MEANINGS||{});s.onerror=()=>res({});document.head.appendChild(s)})}
  return _meaningsPromise;
}
let _extraCache=null;
function _extraMeaningsLoad(){if(!_extraCache){try{_extraCache=JSON.parse(localStorage.getItem('pg-codenames-meanings-v1')||'{}')||{}}catch(_){_extraCache={}}}return _extraCache}
function _extraMeaningsSave(cache){
  try{
    const keys=Object.keys(cache);
    if(keys.length>800)for(const k of keys.slice(0,keys.length-800))delete cache[k];
    localStorage.setItem('pg-codenames-meanings-v1',JSON.stringify(cache));
  }catch(_){}
}
function _truncMeaning(s){s=String(s||'').split(/\s+/).join(' ').trim();if(s.length<=150)return s;const cut=s.slice(0,150),sp=cut.lastIndexOf(' ');return (sp>60?cut.slice(0,sp):cut).replace(/[\s,;:]+$/,'')+'…'}
async function lookupWordMeaning(word){
  const cache=_extraMeaningsLoad(),key=word.toLowerCase();
  if(cache[key])return cache[key];
  if(typeof fetch!=='function')return null;
  const entry=['',''];
  for(let attempt=0;attempt<2&&!entry[0];attempt++){
    try{
      const r=await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(word));
      if(r.ok){const d=await r.json();const def=d?.[0]?.meanings?.[0]?.definitions?.[0]?.definition;if(def)entry[0]=_truncMeaning(def);else break}
      else if(r.status===404)break;
      else await new Promise(res=>setTimeout(res,1500*(attempt+1)));
    }catch(_){await new Promise(res=>setTimeout(res,1200*(attempt+1)))}
  }
  for(let attempt=0;attempt<2&&!entry[0];attempt++){
    try{
      const r=await fetch('https://api.datamuse.com/words?sp='+encodeURIComponent(word)+'&md=d');
      if(r.ok){
        const d=await r.json();
        const hit=(Array.isArray(d)?d:[]).find(x=>String(x.word||'').toLowerCase()===word.toLowerCase())||d?.[0];
        const def=hit?.defs?.[0];
        if(def)entry[0]=_truncMeaning(String(def).replace(/^[a-z]+\t/,''));
        else break;
      }else if(r.status===404)break;
      else await new Promise(res=>setTimeout(res,1000*(attempt+1)));
    }catch(_){await new Promise(res=>setTimeout(res,900*(attempt+1)))}
  }
  try{
    const r=await fetch('https://api.mymemory.translated.net/get?q='+encodeURIComponent(word)+'&langpair=en|gu');
    if(r.ok){const d=await r.json();const t=String(d?.responseData?.translatedText||'').trim();if(t&&!/MYMEMORY WARNING|QUOTA/i.test(t))entry[1]=t.replace(/<[^>]*>/g,'').trim()}
  }catch(_){}
  if(!entry[1]){
    try{
      const r=await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=gu&dt=t&q='+encodeURIComponent(word));
      if(r.ok){const d=await r.json();entry[1]=(d?.[0]||[]).map(seg=>seg?.[0]||'').join('').replace(/<[^>]*>/g,'').trim()}
    }catch(_){}
  }
  if(entry[0]||entry[1]){cache[key]=entry;_extraMeaningsSave(cache);return entry}
  return null;
}
async function fillMissingMeanings(words){
  let idx=0;
  async function worker(){
    while(idx<words.length){
      const myIdx=idx++,word=words[myIdx];
      let e=null;try{e=await lookupWordMeaning(word)}catch(_){}
      const html=e?`${e[0]?`<span>${esc(e[0])}</span>`:''}${e[1]?`<span class="meaning-gu">${esc(e[1])}</span>`:''}`:'<span class="meaning-none">—</span>';
      document.querySelectorAll(`[data-lookup="${myIdx}"]`).forEach(el=>{el.innerHTML=html;el.classList.remove('meaning-loading')});
    }
  }
  await Promise.all(Array.from({length:Math.min(2,words.length)},worker));
}
function fillWinnerMeanings(st,key,dict){
  if(S.winnerKey!==key)return;
  const el=$('#winnerMeanings');if(!el)return;
  const extra=_extraMeaningsLoad(),missing=[];
  const rows=(st.board||[]).map(card=>{
    const w=String(card.word||''),e=dict[w.toLowerCase()]||extra[w.toLowerCase()];
    if(e)return `<div class="meaning-row"><b>${esc(w)}</b><span>${esc(e[0])}</span><span class="meaning-gu">${esc(e[1])}</span></div>`;
    missing.push(w);
    return `<div class="meaning-row"><b>${esc(w)}</b><span data-lookup="${missing.length-1}" class="meaning-loading">Looking up…</span></div>`;
  }).join('');
  el.innerHTML=`<h4>WORD MEANINGS · SIMPLE ENGLISH + GUJARATI</h4>${rows}`;
  if(missing.length)fillMissingMeanings(missing);
}
$('#revealBtn')?.addEventListener('click',()=>{S.revealAll=!S.revealAll;if(S.st)render()});
