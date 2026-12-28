'use strict';
const assert=require('node:assert/strict');
const p=require('../src/phase10');
const seats=[{id:'a',name:'A'},{id:'b',name:'B'}];
let g=p.createGame({seats});
assert.equal(g.phase,'playing');assert.equal(g.deck.length,87);assert.equal(g.hands.a.length,10);assert.equal(g.hands.b.length,10);
assert.equal(p.PHASES.length,10);assert.equal(g.discard.length,1);
let r=p.apply(g,'a',{t:'discard',uid:g.hands.a[0].uid});assert.equal(r.ok,false,'must draw before playing');
assert.equal(p.apply(g,'a',{t:'draw',source:'deck'}).ok,true);assert.equal(g.hands.a.length,11);assert.equal(g.hasDrawn,true);
assert.equal(p.apply(g,'a',{t:'draw'}).ok,false,'only one draw per turn');
const normal=g.hands.a.find(c=>c.type!=='skip');assert.ok(normal);assert.equal(p.apply(g,'a',{t:'discard',uid:normal.uid}).ok,true);assert.equal(g.seats[g.turnIdx].id,'b');
assert.equal(p.apply(g,'a',{t:'draw'}).ok,false,'rejects out-of-turn action');
// A discarded Skip stays face-up; the immediate next seat cannot pick it up.
const three=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}];
const fake=(uid,value,color='R',type='number')=>({uid,type,value,color});
const four=[...three,{id:'d',name:'D'}];
g=p.createGame({seats:four});g.hands.a=[fake('skip-lock',null,null,'skip'),fake('a-card',2)];g.hands.b=[fake('b-card',4)];g.hands.c=[fake('c-card',6)];g.hands.d=[fake('d-card',8)];g.hasDrawn=true;
assert.equal(p.apply(g,'a',{t:'discard',uid:'skip-lock',skipTarget:'d'}).ok,true);
assert.equal(g.discard.at(-1).uid,'skip-lock');assert.equal(g.seats[g.turnIdx].id,'b');assert.equal(p.publicState(g,'b').discardLockedFor,'b');
assert.equal(p.apply(g,'b',{t:'draw',source:'discard'}).ok,false,'the next player cannot pick up the top Skip');
assert.equal(p.apply(g,'b',{t:'draw',source:'deck'}).ok,true,'the next player can draw from the deck instead');
g.turnIdx=2;g.hasDrawn=false;g.skipMarks.c=0;
assert.equal(p.apply(g,'c',{t:'draw',source:'discard'}).ok,true,'a later player may draw it if it is still on top');
// Verify a valid Phase 1 can be laid, grouped, and hit cards are validated.
g=p.createGame({seats});
const a=g.seats[0];
g.hands.a=[fake('a1',3),fake('a2',3,'B'),fake('a3',3,'G'),fake('a4',8),fake('a5',8,'B'),fake('a6',8,'G'),fake('a7',3),fake('a8',2),fake('a9',5),fake('a10',6)];
g.hands.b=Array.from({length:10},(_,i)=>fake('b'+i,i+1,'B'));
assert.equal(p.apply(g,'a',{t:'draw',source:'deck'}).ok,true);
assert.equal(p.apply(g,'a',{t:'lay',ids:['a1','a2','a3','a4','a5','a6']}).ok,true);
assert.equal(a.laidThisRound,true);assert.equal(g.laid.a.length,2);assert.equal(g.hands.a.length,5);
assert.equal(p.apply(g,'a',{t:'hit',uid:'a7',targetId:'a',groupIndex:0}).ok,true);
assert.equal(g.hands.a.length,4);
assert.equal(p.apply(g,'a',{t:'hit',uid:'a8',targetId:'a',groupIndex:0}).ok,false,'wrong rank cannot hit set');
g.hands.a.push(fake('a11',3,'Y'));assert.equal(p.apply(g,'a',{t:'hit',uid:'a11',targetId:'a',groupIndex:0}).ok,true);
assert.equal(p.apply(g,'a',{t:'discard',uid:'a8'}).ok,true);assert.equal(g.seats[g.turnIdx].id,'b');
// Phase 2 set + run and wildcard run layout validation.
const phase2=[fake('c1',4),fake('c2',4,'B'),fake('c3',4,'G'),fake('c4',6),fake('c5',7),fake('c6',null,null,'wild'),fake('c7',9)];
assert.ok(p.findLayout(phase2,2));
assert.equal(p.findLayout([fake('z1',2),fake('z2',2,'B'),fake('z3',2,'G')],2),null);
assert.equal(p.totalHandScore([{type:'number',value:10},{type:'wild'},{type:'skip'}]),50);
// As soon as one player goes out, tally everyone and stop this round, even if the winner didn't lay a phase.
g=p.createGame({seats:three});g.hands.a=[fake('round-winner-card',4)];g.hands.b=[fake('b10',11),fake('bskip',null,null,'skip'),fake('bwild',null,null,'wild')];g.hands.c=[fake('c8',8)];g.hasDrawn=true;
assert.equal(p.apply(g,'a',{t:'discard',uid:'round-winner-card'}).ok,true);
assert.equal(g.phase,'roundOver');assert.equal(g.roundWinnerId,'a');assert.equal(g.roundScores.a,0);assert.equal(g.roundScores.b,50);assert.equal(g.roundScores.c,5);assert.equal(g.seats[0].phaseIndex,0,'round winner does not need a phase laid to win the round');
console.log('Phase 10 engine tests passed.');
