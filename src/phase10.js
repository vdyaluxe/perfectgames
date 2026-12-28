'use strict';
/* Phase 10-style, server-authoritative rummy engine. */
const COLORS=['R','Y','G','B'];
const COLOR_NAMES={R:'Ruby',Y:'Sun',G:'Pine',B:'Ocean'};
const PHASES=[
  {name:'Two sets of 3',groups:[{type:'set',count:3},{type:'set',count:3}]},
  {name:'Set of 3 + run of 4',groups:[{type:'set',count:3},{type:'run',count:4}]},
  {name:'Set of 4 + run of 4',groups:[{type:'set',count:4},{type:'run',count:4}]},
  {name:'Run of 7',groups:[{type:'run',count:7}]},
  {name:'Run of 8',groups:[{type:'run',count:8}]},
  {name:'Run of 9',groups:[{type:'run',count:9}]},
  {name:'Two sets of 4',groups:[{type:'set',count:4},{type:'set',count:4}]},
  {name:'7 cards of one color',groups:[{type:'color',count:7}]},
  {name:'Set of 5 + set of 2',groups:[{type:'set',count:5},{type:'set',count:2}]},
  {name:'Set of 5 + set of 3',groups:[{type:'set',count:5},{type:'set',count:3}]},
].map((p,i)=>({...p,no:i+1,cards:p.groups.reduce((n,g)=>n+g.count,0)}));
let uidCounter=1;
const nextUid=()=>`p10-${uidCounter++}`;
const cloneCard=c=>({...c});
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function buildDeck(){const d=[];for(const color of COLORS)for(let n=1;n<=12;n++)for(let copy=0;copy<2;copy++)d.push({uid:nextUid(),type:'number',value:n,color});for(let i=0;i<8;i++)d.push({uid:nextUid(),type:'wild',value:null,color:null});for(let i=0;i<4;i++)d.push({uid:nextUid(),type:'skip',value:null,color:null});return d;}
function seatById(g,id){return g.seats.find(s=>s.id===id);}
function log(g,text){g.log.push({text,n:g.moveNo});if(g.log.length>70)g.log.shift();}
function beginRound(g,starter=0){
  g.deck=shuffle(buildDeck());g.hands={};g.seats.forEach(s=>{g.hands[s.id]=[];s.laidThisRound=false;s.roundScore=0;});
  for(let n=0;n<10;n++)for(const s of g.seats)g.hands[s.id].push(g.deck.pop());
  let top=g.deck.pop();while(top.type!=='number'){g.deck.unshift(top);top=g.deck.pop();}g.discard=[top];
  g.laid={};g.skipMarks={};g.discardLock=null;g.turnIdx=((starter%g.seats.length)+g.seats.length)%g.seats.length;g.hasDrawn=false;g.roundWinnerId=null;g.roundScores={};g.lastAction=null;g.phase='playing';
  log(g,`Round ${g.round} begins. ${g.seats[g.turnIdx].name} goes first.`);
}
function createGame(cfg){
  const seats=(cfg.seats||[]).map(s=>({id:s.id,name:s.name||'Player',isBot:!!s.isBot,skill:s.skill||'pro',phaseIndex:0,score:0,roundScore:0,laidThisRound:false}));
  if(seats.length<2||seats.length>6)throw new Error('Phase 10 needs 2 to 6 players.');
  const g={phase:'playing',round:1,seats,deck:[],hands:{},discard:[],laid:{},skipMarks:{},turnIdx:0,hasDrawn:false,roundWinnerId:null,roundScores:{},winner:null,log:[],moveNo:0,lastAction:null};beginRound(g,0);return g;
}
function drawOne(g){if(!g.deck.length){if(g.discard.length<=1)return null;const top=g.discard.pop();g.deck=shuffle(g.discard);g.discard=[top];log(g,'The draw pile was refreshed from discards.');}return g.deck.pop()||null;}
function getCard(g,seatId,uid){return (g.hands[seatId]||[]).find(c=>c.uid===uid);}
function combinations(items,k,start=0,prefix=[],out=[]){if(prefix.length===k){out.push(prefix.slice());return out;}for(let i=start;i<=items.length-(k-prefix.length);i++){prefix.push(items[i]);combinations(items,k,i+1,prefix,out);prefix.pop();}return out;}
function groupLayout(cards,req){
  if(cards.length!==req.count||cards.some(c=>c.type==='skip'))return null;
  const wild=cards.filter(c=>c.type==='wild'),normal=cards.filter(c=>c.type!=='wild');
  if(req.type==='set'){
    const vals=[...new Set(normal.map(c=>c.value))];if(vals.length>1)return null;const rank=vals.length?vals[0]:1;
    return {type:'set',rank,count:req.count,cards:cards.map(c=>({...cloneCard(c),asValue:c.type==='wild'?rank:c.value}))};
  }
  if(req.type==='color'){
    const colors=[...new Set(normal.map(c=>c.color))];if(colors.length>1)return null;const color=colors[0]||'R';
    return {type:'color',color,count:req.count,cards:cards.map(c=>({...cloneCard(c),asColor:c.type==='wild'?color:c.color}))};
  }
  if(req.type==='run'){
    const values=normal.map(c=>c.value);if(new Set(values).size!==values.length)return null;
    for(let start=1;start<=13-req.count;start++){
      const end=start+req.count-1;if(values.some(v=>v<start||v>end))continue;
      const byValue=new Map(normal.map(c=>[c.value,c]));const missing=[];for(let v=start;v<=end;v++)if(!byValue.has(v))missing.push(v);
      if(missing.length!==wild.length)continue;
      const wildByValue=new Map(wild.map((c,i)=>[missing[i],c]));const ordered=[];
      for(let v=start;v<=end;v++){const c=byValue.get(v)||wildByValue.get(v);ordered.push({...cloneCard(c),asValue:v});}
      return {type:'run',start,count:req.count,cards:ordered};
    }
  }
  return null;
}
function findLayout(cards,phaseNo){const phase=PHASES[phaseNo-1];if(!phase||cards.length!==phase.cards)return null;function place(i,left,groups){if(i===phase.groups.length)return left.length?null:groups;const req=phase.groups[i];for(const subset of combinations(left,req.count)){const group=groupLayout(subset,req);if(!group)continue;const used=new Set(subset.map(c=>c.uid));const rest=left.filter(c=>!used.has(c.uid));const result=place(i+1,rest,[...groups,group]);if(result)return result;}return null;}return place(0,cards,[]);}
function findPhaseInHand(hand,phaseNo){const count=PHASES[phaseNo-1]?.cards;if(!count||hand.length<count)return null;for(const chosen of combinations(hand,count)){const groups=findLayout(chosen,phaseNo);if(groups)return {cards:chosen,groups};}return null;}
function addToGroup(group,card,end){
  if(card.type==='skip')return null;
  if(group.type==='set'){
    if(card.type==='number'&&card.value!==group.rank)return null;
    group.cards.push({...cloneCard(card),asValue:group.rank});return {group,assignment:{asValue:group.rank}};
  }
  if(group.type==='color'){
    if(card.type==='number'&&card.color!==group.color)return null;
    group.cards.push({...cloneCard(card),asColor:group.color});return {group,assignment:{asColor:group.color}};
  }
  if(group.type==='run'){
    const low=group.start-1,high=group.start+group.cards.length;
    const canLow=low>=1&&(card.type==='wild'||card.value===low);
    const canHigh=high<=12&&(card.type==='wild'||card.value===high);
    if(!canLow&&!canHigh)return null;
    let side=end;
    if(side!=='start'&&side!=='end')side=canLow?'start':'end';
    if(side==='start'&&!canLow||side==='end'&&!canHigh)return null;
    const v=side==='start'?low:high,item={...cloneCard(card),asValue:v};
    if(side==='start'){group.cards.unshift(item);group.start=v;}else group.cards.push(item);
    return {group,assignment:{asValue:v,end:side}};
  }
  return null;
}
function totalHandScore(hand){return hand.reduce((sum,c)=>sum+(c.type==='wild'?25:c.type==='skip'?15:c.value>=10?10:5),0);}
function endRound(g,seatId){
  g.roundWinnerId=seatId;const advanced=[];
  for(const s of g.seats){const score=totalHandScore(g.hands[s.id]);s.roundScore=score;s.score+=score;g.roundScores[s.id]=score;if(s.laidThisRound){s.phaseIndex=Math.min(10,s.phaseIndex+1);advanced.push(s.id);}}
  g.phase='roundOver';g.moveNo++;const out=seatById(g,seatId);log(g,`${out.name} went out. Round ${g.round} is complete.`);
  if(advanced.length)log(g,`${advanced.map(id=>seatById(g,id).name).join(', ')} completed a phase.`);
  const finalists=g.seats.filter(s=>s.phaseIndex>=10);
  if(finalists.length){finalists.sort((a,b)=>a.score-b.score);g.winner=g.seats.indexOf(finalists[0]);g.phase='over';log(g,`${finalists[0].name} wins Phase 10${finalists.length>1?' on the lowest score':''}!`);}
}
function advance(g){const n=g.seats.length;for(let k=0;k<n*3;k++){g.turnIdx=(g.turnIdx+1)%n;const id=g.seats[g.turnIdx].id;if(g.skipMarks[id]>0){g.skipMarks[id]--;log(g,`${g.seats[g.turnIdx].name} was skipped.`);continue;}g.hasDrawn=false;return;}g.hasDrawn=false;}
function apply(g,seatId,a={}){
  if(g.phase!=='playing')return {ok:false,error:'This round is complete.'};const seat=g.seats[g.turnIdx];if(!seat||seat.id!==seatId)return {ok:false,error:'It is not your turn.'};const hand=g.hands[seatId];
  if(a.t==='draw'){
    if(g.hasDrawn)return {ok:false,error:'You already drew this turn.'};let card;if(a.source==='discard'){if(!g.discard.length)return {ok:false,error:'The discard pile is empty.'};const top=g.discard[g.discard.length-1];if(top.type==='skip'&&g.discardLock?.uid===top.uid&&g.discardLock.blockedFor===seatId)return {ok:false,error:'You cannot pick up this Skip card; it is locked for the next player.'};card=g.discard.pop();if(g.discardLock?.uid===card.uid)g.discardLock=null;}else card=drawOne(g);
    if(!card)return {ok:false,error:'No cards are available to draw.'};hand.push(card);g.hasDrawn=true;g.moveNo++;g.lastAction={type:'draw',by:seatId,source:a.source==='discard'?'discard':'deck',uid:card.uid};log(g,`${seat.name} drew from the ${a.source==='discard'?'discard pile':'deck'}.`);return {ok:true};
  }
  if(!g.hasDrawn)return {ok:false,error:'Draw a card before playing.'};
  if(a.t==='lay'){
    if(seat.laidThisRound)return {ok:false,error:'You already laid a phase this round.'};const ids=Array.isArray(a.ids)?a.ids.map(String):[];if(new Set(ids).size!==ids.length)return {ok:false,error:'Choose each card only once.'};const chosen=ids.map(id=>hand.find(c=>c.uid===id));if(chosen.some(c=>!c))return {ok:false,error:'One or more selected cards are not in your hand.'};const phaseNo=seat.phaseIndex+1,groups=findLayout(chosen,phaseNo);if(!groups)return {ok:false,error:`Those cards do not complete Phase ${phaseNo}: ${PHASES[phaseNo-1].name}.`};const set=new Set(ids);g.hands[seatId]=hand.filter(c=>!set.has(c.uid));seat.laidThisRound=true;g.laid[seatId]=groups;g.moveNo++;g.lastAction={type:'lay',by:seatId,phaseNo,ids};log(g,`${seat.name} laid Phase ${phaseNo} — ${PHASES[phaseNo-1].name}.`);if(!g.hands[seatId].length)endRound(g,seatId);return {ok:true};
  }
  if(a.t==='hit'){
    if(!seat.laidThisRound)return {ok:false,error:'Lay your own phase before hitting.'};const card=getCard(g,seatId,String(a.uid));if(!card)return {ok:false,error:'That card is not in your hand.'};const groups=g.laid[a.targetId];const group=groups&&groups[+a.groupIndex];if(!group)return {ok:false,error:'That phase group is no longer available.'};const result=addToGroup(group,card,a.end);if(!result)return {ok:false,error:'That card cannot be added to that phase.'};g.hands[seatId]=hand.filter(c=>c.uid!==card.uid);g.moveNo++;g.lastAction={type:'hit',by:seatId,targetId:a.targetId,groupIndex:+a.groupIndex,uid:card.uid,assignment:result.assignment};log(g,`${seat.name} hit ${seat.name===seatById(g,a.targetId)?.name?'their own':'a'} phase.`);if(!g.hands[seatId].length)endRound(g,seatId);return {ok:true};
  }
  if(a.t==='discard'){
    const card=getCard(g,seatId,String(a.uid));if(!card)return {ok:false,error:'That card is not in your hand.'};let skipped=null;
    if(card.type==='skip'){
      skipped=String(a.skipTarget||'');if(!g.seats.some(s=>s.id===skipped&&s.id!==seatId))skipped=g.seats[(g.turnIdx+1)%g.seats.length].id;
      g.skipMarks[skipped]=(g.skipMarks[skipped]||0)+1;
    }
    g.hands[seatId]=hand.filter(c=>c.uid!==card.uid);g.discard.push(card);const nextPlayer=g.seats[(g.turnIdx+1)%g.seats.length];g.discardLock=card.type==='skip'?{uid:card.uid,blockedFor:nextPlayer.id}:null;g.moveNo++;g.lastAction={type:'discard',by:seatId,uid:card.uid,skipTarget:skipped};log(g,`${seat.name} discarded ${card.type==='skip'?'a Skip card':card.type==='wild'?'a Wild card':`a ${card.value}`}${skipped?` to skip ${seatById(g,skipped).name}`:''}.`);
    if(!g.hands[seatId].length){endRound(g,seatId);return {ok:true};}advance(g);return {ok:true};
  }
  return {ok:false,error:'Unknown Phase 10 action.'};
}
function nextRound(g){if(g.phase!=='roundOver')return {ok:false,error:'The round is still active.'};const winnerIndex=g.seats.findIndex(s=>s.id===g.roundWinnerId);g.round++;beginRound(g,(winnerIndex+1)%g.seats.length);return {ok:true};}
function bestDiscard(hand){return hand.slice().sort((a,b)=>(b.type==='wild'?25:b.type==='skip'?15:b.value>=10?10:5)-(a.type==='wild'?25:a.type==='skip'?15:a.value>=10?10:5))[0];}
function botMove(g,seatId){if(g.phase!=='playing'||g.seats[g.turnIdx]?.id!==seatId)return null;const seat=seatById(g,seatId),hand=g.hands[seatId];if(!g.hasDrawn){const top=g.discard[g.discard.length-1];const phase=PHASES[seat.phaseIndex];const topUseful=top&&(top.type==='wild'||top.type==='number'&&hand.some(c=>c.type==='number'&&c.value===top.value)||phase.groups.some(r=>r.type==='run'&&hand.some(c=>c.type==='number'&&Math.abs(c.value-top.value)===1)));return {t:'draw',source:topUseful?'discard':'deck'};}
  if(!seat.laidThisRound){const layout=findPhaseInHand(hand,seat.phaseIndex+1);if(layout)return {t:'lay',ids:layout.cards.map(c=>c.uid)};}
  if(seat.laidThisRound){for(const card of hand)for(const [targetId,groups] of Object.entries(g.laid))for(let i=0;i<groups.length;i++){const test=structuredClone(groups[i]);const added=addToGroup(test,card);if(added)return {t:'hit',uid:card.uid,targetId,groupIndex:i,end:added.assignment.end};}}
  const card=bestDiscard(hand);const opponents=g.seats.filter(s=>s.id!==seatId);const target=card.type==='skip'?opponents.slice().sort((a,b)=>(g.hands[b.id]?.length||0)-(g.hands[a.id]?.length||0))[0]?.id:null;return {t:'discard',uid:card.uid,skipTarget:target};
}
function publicState(g,viewerId,local=false){const top=g.discard[g.discard.length-1]||null;return {phase:g.phase,round:g.round,turn:g.phase==='playing'?g.seats[g.turnIdx]?.id:null,turnIdx:g.turnIdx,hasDrawn:g.hasDrawn,deckCount:g.deck.length,discardTop:top?cloneCard(top):null,discardLockedFor:top?.type==='skip'&&g.discardLock?.uid===top.uid?g.discardLock.blockedFor:null,discardCount:g.discard.length,phaseDefs:PHASES.map(p=>({no:p.no,name:p.name,cards:p.cards})),seats:g.seats.map(s=>({id:s.id,name:s.name,isBot:s.isBot,skill:s.skill,phaseIndex:s.phaseIndex,phaseNo:Math.min(10,s.phaseIndex+1),score:s.score,roundScore:s.roundScore,handCount:g.hands[s.id].length,laidThisRound:s.laidThisRound})),laid:Object.entries(g.laid).map(([id,groups])=>({seatId:id,name:seatById(g,id).name,phaseNo:Math.max(1,seatById(g,id).phaseIndex+(seatById(g,id).laidThisRound?0:1)),groups:groups.map(x=>({...x,cards:x.cards.map(cloneCard)}))})),roundWinnerId:g.roundWinnerId,roundScores:{...g.roundScores},winner:g.winner,lastAction:g.lastAction,log:g.log.slice(-30),yourTurn:g.phase==='playing'&&(local||g.seats[g.turnIdx]?.id===viewerId),hand:local?[]:(g.hands[viewerId]||[]).map(cloneCard),localHands:local?Object.fromEntries(g.seats.map(s=>[s.id,g.hands[s.id].map(cloneCard)])):null,phaseIndex:seatById(g,viewerId)?.phaseIndex??0,laidThisRound:seatById(g,viewerId)?.laidThisRound??false};}
module.exports={COLORS,COLOR_NAMES,PHASES,buildDeck,createGame,apply,botMove,publicState,nextRound,findLayout,findPhaseInHand,totalHandScore};
