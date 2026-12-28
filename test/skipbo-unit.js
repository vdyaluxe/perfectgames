'use strict';
const assert=require('node:assert/strict');
const sb=require('../src/skipbo.js');
const seats=(n=2)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i}));
const card=(uid,value)=>({uid,value});
const game=(opts={})=>sb.createGame({seats:seats(opts.n||2),...opts});
const play=(g,id,source,pile=0,more={})=>sb.apply(g,id,{t:'play',source,pile,...more});
{
 const d=sb.makeDeck();assert.equal(d.length,162);assert.equal(d.filter(c=>c.value==='W').length,18);for(let n=1;n<=12;n++)assert.equal(d.filter(c=>c.value===n).length,12);assert.equal(new Set(d.map(c=>c.uid)).size,162);console.log('✓ deck has 144 numbered cards and 18 Skip-Bo wilds');
}
{
 const g=game();assert.equal(g.stocks.p0.length,30);assert.equal(g.stocks.p1.length,30);assert.equal(g.draw.length,102);assert(g.stocks.p0.at(-1));assert.equal(g.hands.p0.length,0);const h=sb.apply(g,'p0',{t:'draw'});assert(h.ok);assert.equal(g.hands.p0.length,5);assert.equal(g.mustDraw,false);assert.equal(sb.apply(g,'p0',{t:'draw'}).ok,false);console.log('✓ standard 2–4 player stock setup and draw-to-five');
}
{
 const g=game({n:5});assert(g.seats.every(s=>g.stocks[s.id].length===20));assert.equal(g.draw.length,62);const quick=sb.createGame({seats:seats(),quick:true});assert(quick.seats.every(s=>quick.stocks[s.id].length===10));console.log('✓ 5+ player and quick-game Stock sizes');
}
{
 const g=game();g.hands.p0=[card('h1',1),card('h2',2),card('h3',3),card('h4',4),card('h5',5)];g.stocks.p0=[card('sNext',2),card('sTop',1)];g.mustDraw=false;assert(play(g,'p0','stock').ok);assert.equal(g.stocks.p0.at(-1).uid,'sNext');assert.equal(g.buildings[0][0].value,1);assert(play(g,'p0','stock',0).ok);assert.equal(g.buildings[0][1].as,2);console.log('✓ stock top flips immediately and builds in sequence');
}
{
 const g=game();g.mustDraw=false;g.hands.p0=[card('n2',2)];assert.equal(play(g,'p0','hand',0,{uid:'n2'}).error,'This pile needs a 1.');g.hands.p0=[card('w', 'W')];assert(play(g,'p0','hand',0,{uid:'w'}).ok);assert.equal(g.buildings[0][0].as,1);console.log('✓ piles start at 1, enforce ascending order, and wild starts a pile');
}
{
 const g=game();g.mustDraw=false;g.buildings[0]=Array.from({length:11},(_,i)=>({uid:'b'+i,value:i+1,as:i+1}));g.hands.p0=[card('wild12','W')];assert(play(g,'p0','hand',0,{uid:'wild12'}).ok);assert.equal(g.buildings[0],null);assert.equal(g.completed.length,12);assert.equal(g.completed.at(-1).as,12);console.log('✓ wild completes 12, clears the building space, and banks cards');
}
{
 const g=game();g.mustDraw=false;g.hands.p0=[card('last','W')];g.stocks.p0=[card('stock1',1)];assert(play(g,'p0','stock').ok);assert.equal(g.phase,'over');assert.equal(g.winner,'p0');assert.equal(g.hands.p0.length,1);console.log('✓ instant stock-out win does not require an empty hand');
}
{
 const g=game();g.mustDraw=false;g.hands.p0=[card('a',2),card('b',3)];assert(sb.apply(g,'p0',{t:'discard',uid:'a',discardIndex:2}).ok);assert.equal(g.discards.p0[2].at(-1).uid,'a');assert.equal(g.turnIdx,1);assert.equal(g.hands.p0.length,1);assert.equal(g.hands.p1.length,0);console.log('✓ discard goes to one of four personal piles and ends turn without hand refill');
}
{
 const g=game();g.mustDraw=false;g.hands.p0=[card('discardTop',3)];g.discards.p0[1]=[card('old',9),card('top',1)];assert(play(g,'p0','discard',0,{discardIndex:1}).ok);assert.equal(g.discards.p0[1].length,1);assert.equal(g.buildings[0][0].value,1);console.log('✓ top of a personal Discard pile can build; lower cards stay put');
}
{
 const g=game();g.mustDraw=false;g.turnHadFive=true;g.hands.p0=[1,2,3,4,5].map(n=>card('h'+n,n));g.draw=[card('r1',7),card('r2',8),card('r3',9),card('r4',10),card('r5',11)];for(let n=1;n<=5;n++)assert(play(g,'p0','hand',0,{uid:'h'+n}).ok);assert.equal(g.hands.p0.length,5);assert(g.hands.p0.some(c=>c.uid==='r1'));console.log('✓ emptying all five hand cards immediately refills to five and continues');
}
{
 const g=game({pointsMode:true});g.mustDraw=false;g.stocks.p0=[card('last',1)];g.stocks.p1=[card('o1',2),card('o2',3)];assert(play(g,'p0','stock').ok);assert.equal(g.scores.p0,35);assert.equal(g.phase,'roundOver');const old=g.round;assert(sb.nextRound(g).ok);assert.equal(g.round,old+1);assert.equal(g.scores.p0,35);assert.equal(g.phase,'playing');console.log('✓ points race scores 25 + 5 per opposing Stock card and continues rounds');
}
{
 const g=game();g.mustDraw=true;g.draw=[];g.completed=[card('c1',1),card('c2',2),card('c3',3),card('c4',4),card('c5',5)];const r=sb.apply(g,'p0',{t:'draw'});assert(r.ok);assert.equal(g.hands.p0.length,5);assert.equal(g.completed.length,0);assert.equal(g.draw.length,0);assert(g.log.some(x=>x.includes('shuffled into a new draw pile')));console.log('✓ exhausted draw pile reshuffles completed building cards');
}
{
 const g=game();assert.equal(sb.apply(g,'p1',{t:'draw'}).ok,false);assert(sb.markOutOfTurnPenalty(g,'p1'));g.mustDraw=false;g.hands.p0=[card('d',4)];assert(sb.apply(g,'p0',{t:'discard',uid:'d',discardIndex:0}).ok);assert.equal(g.seats[g.turnIdx].id,'p1');assert.equal(g.skipDrawThisTurn,true);assert.equal(g.mustDraw,false);assert(sb.apply(g,'p1',{t:'end'}).ok);assert.equal(g.seats[g.turnIdx].id,'p0');assert.equal(g.skipDrawThisTurn,false);console.log('✓ caught out-of-turn play forfeits that player’s next draw');
}
{
 const g=game();const m=sb.botMove(g,'p0');assert.deepEqual(m,{t:'draw'});assert(sb.apply(g,'p0',m).ok);const action=sb.botMove(g,'p0');assert(action);assert(sb.apply(g,'p0',action).ok);console.log('✓ bot draws and produces legal follow-up actions');
}
console.log('Skip-Bo engine tests passed.');
