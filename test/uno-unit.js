'use strict';
/* UNO engine unit tests — run: node test/uno-unit.js */
const assert = require('assert');
const uno = require('../src/uno.js');

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name, '\n   ', e.message); process.exitCode = 1; }
}

function mk(n) {
  const seats = [];
  for (let i = 0; i < n; i++) seats.push({ id: 'p' + i, name: 'P' + i });
  const s = uno.createGame({ seats });
  // normalise first-card effects so older tests can assume p0 starts
  if (s.awaitingColor) uno.apply(s, s.awaitingColor, { t: 'chooseColor', color: 'R' });
  s.turnIdx = 0; s.dir = 1;
  return s;
}

function forceHand(s, seatId, cards) {
  s.hands[seatId] = cards.map(c => ({ uid: 'x' + Math.random().toString(36).slice(2, 8), color: c.color, value: c.value }));
}

function play(s, seatId, uid, color) {
  return uno.apply(s, seatId, { t: 'playCard', uid, color: color || null });
}

console.log('UNO engine tests');

t('deck has 108 cards with correct distribution', () => {
  const deck = uno.buildDeck();
  assert.strictEqual(deck.length, 108);
  const byVal = {};
  for (const c of deck) byVal[c.value] = (byVal[c.value] || 0) + 1;
  assert.strictEqual(byVal['0'], 4);
  assert.strictEqual(byVal['5'], 8);
  assert.strictEqual(byVal['S'], 8);
  assert.strictEqual(byVal['R'], 8);
  assert.strictEqual(byVal['D2'], 8);
  assert.strictEqual(byVal['W'], 4);
  assert.strictEqual(byVal['W4'], 4);
});

t('each player dealt 7 cards, discard starts non-wild', () => {
  let s = null;
  for (let i = 0; i < 100 && !s; i++) {
    const seats = [0, 1, 2, 3].map(j => ({ id: 'p' + j, name: 'P' + j }));
    const g = uno.createGame({ seats });
    if (/^\d$/.test(g.discard[0].value)) s = g; // plain number first card: no first-card effect
  }
  assert.ok(s, 'found a number first card');
  for (const p of ['p0', 'p1', 'p2', 'p3']) assert.strictEqual(s.hands[p].length, 7);
  assert.strictEqual(s.discard.length, 1);
  assert.ok(s.discard[0].color !== null, 'first card is not a wild');
  assert.strictEqual(s.currentColor, s.discard[0].color);
  assert.strictEqual(s.currentValue, s.discard[0].value);
});

t('playing a matching color works and advances turn', () => {
  const s = mk(3);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '9' }]);
  const r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.discard[s.discard.length - 1].value, '9');
  assert.strictEqual(s.currentColor, 'R');
  assert.strictEqual(s.turnIdx, 1);
});

t('matching value works, non-matching rejected', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'G', value: '5' }, { color: 'B', value: '7' }]);
  const r1 = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r1.ok, r1.error);
  // new turn for p1
  forceHand(s, 'p1', [{ color: 'G', value: '5' }]); // still matches value 5? currentValue is '5' — yes
  const r2 = play(s, 'p1', s.hands.p1[0].uid);
  assert.ok(r2.ok, r2.error);
  // reject mismatch
  forceHand(s, 'p0', [{ color: 'B', value: '9' }]);
  const r3 = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(!r3.ok, 'mismatch should be rejected');
});

t('wild changes color (with choice) and wild without choice rejected', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: null, value: 'W' }]);
  const r1 = play(s, 'p0', s.hands.p0[0].uid, 'G');
  assert.ok(r1.ok, r1.error);
  assert.strictEqual(s.currentColor, 'G');
  // no color -> reject
  const s2 = mk(2);
  s2.currentColor = 'R'; s2.currentValue = '5';
  forceHand(s2, 'p0', [{ color: null, value: 'W' }]);
  const r2 = play(s2, 'p0', s2.hands.p0[0].uid, null);
  assert.ok(!r2.ok, 'wild needs a color');
});

t('skip skips the next player', () => {
  const s = mk(3);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: 'S' }]);
  const r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 2, 'p1 skipped, p2 is next');
});

t('reverse flips direction; 2 players acts as skip', () => {
  const s = mk(3);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: 'R' }]);
  const r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.dir, -1);
  assert.strictEqual(s.turnIdx, 2, 'reversed to p2');
  // 2 players
  const s2 = mk(2);
  s2.currentColor = 'R'; s2.currentValue = '5';
  forceHand(s2, 'p0', [{ color: 'R', value: 'R' }]);
  const r2 = play(s2, 'p0', s2.hands.p0[0].uid);
  assert.ok(r2.ok, r2.error);
  assert.strictEqual(s2.turnIdx, 0, 'reverse with 2 players = skip back to same player');
});

t('draw two: next player draws 2 and is skipped', () => {
  const s = mk(3);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: 'D2' }]);
  const before = s.hands.p1.length;
  const r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p1.length, before + 2);
  assert.strictEqual(s.turnIdx, 2, 'p1 drew and was skipped');
});

t('wild draw four (official): target may accept — draws 4 and loses turn', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: null, value: 'W4' }, { color: 'G', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  const r = play(s, 'p0', s.hands.p0[0].uid, 'B');
  assert.ok(r.ok, r.error);
  assert.ok(s.pendingChallenge, 'challenge window opens');
  assert.strictEqual(s.pendingChallenge.target, 'p1');
  assert.strictEqual(s.pendingChallenge.colorBefore, 'R');
  assert.strictEqual(s.hands.p1.length, 1, 'no draw yet');
  assert.ok(!uno.apply(s, 'p1', { t: 'draw' }).ok, 'actions blocked while challenge open');
  assert.ok(!uno.apply(s, 'p0', { t: 'challenge' }).ok, 'only the target may decide');
  const r2 = uno.apply(s, 'p1', { t: 'accept' });
  assert.ok(r2.ok, r2.error);
  assert.strictEqual(s.hands.p1.length, 5, 'drew 4');
  assert.strictEqual(s.turnIdx, 0, 'p1 lost turn, back to p0');
  assert.strictEqual(s.currentColor, 'B');
});

t('wild draw four challenge: guilty player draws 4, challenger plays on', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: null, value: 'W4' }, { color: 'R', value: '9' }]); // holds matching colour!
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid, 'B').ok);
  const r = uno.apply(s, 'p1', { t: 'challenge' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p0.length, 5, 'guilty p0 drew 4');
  assert.strictEqual(s.hands.p1.length, 1, 'challenger drew nothing');
  assert.strictEqual(s.turnIdx, 1, 'play continues with challenger');
});

t('wild draw four challenge: innocent — challenger draws 6 and loses turn', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: null, value: 'W4' }, { color: 'G', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid, 'B').ok);
  const r = uno.apply(s, 'p1', { t: 'challenge' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p1.length, 7, 'challenger drew 6');
  assert.strictEqual(s.hands.p0.length, 1);
  assert.strictEqual(s.turnIdx, 0, 'challenger lost turn');
});

t('wild draw four as last card: win declared after accept', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: null, value: 'W4' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid, 'G').ok);
  assert.strictEqual(s.phase, 'playing', 'win deferred while challenge open');
  assert.ok(uno.apply(s, 'p1', { t: 'accept' }).ok);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.winner, 0);
});

t('draw when nothing playable adds a card and passes', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'G', value: '9' }, { color: 'B', value: '3' }]);
  s.deck = [{ uid: 'd', color: 'G', value: '3' }]; // guaranteed non-matching draw
  const before = s.hands.p0.length;
  const r = uno.apply(s, 'p0', { t: 'draw' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p0.length, before + 1);
  assert.strictEqual(s.turnIdx, 1, 'turn passed after drawing unplayable card');
});

t('after drawing a playable card, may play only the drawn card', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'G', value: '9' }]);
  // draw: deck may give any card; force the drawn card to be playable by
  // peeking — simpler: craft deck so top card matches
  s.deck.push({ uid: 'drawn', color: 'R', value: '7' });
  const r = uno.apply(s, 'p0', { t: 'draw' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.drawnUid, 'drawn');
  assert.strictEqual(s.turnIdx, 0, 'still p0\'s turn');
  // play a non-drawn card -> reject
  const r2 = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(!r2.ok, 'can only play the drawn card');
  // play the drawn card -> ok
  const r3 = play(s, 'p0', 'drawn');
  assert.ok(r3.ok, r3.error);
  assert.strictEqual(s.turnIdx, 1);
});

t('pass after drawing advances the turn', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  s.deck.push({ uid: 'drawn', color: 'R', value: '7' });
  forceHand(s, 'p0', [{ color: 'G', value: '9' }]);
  uno.apply(s, 'p0', { t: 'draw' });
  const r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 1);
  assert.strictEqual(s.drawnUid, null);
});

t('UNO must be called: at one card you are at risk until you call', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '2' }, { color: 'R', value: '8' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.hands.p0.length, 1);
  assert.deepStrictEqual(s.unoPending, { seat: 'p0', closedBy: 'p1' });
  assert.ok(s.log.some(l => l.text.includes('has not called UNO')));
  assert.ok(!uno.apply(s, 'p1', { t: 'callUno' }).ok, 'only p0 can call p0 UNO');
  assert.ok(uno.apply(s, 'p0', { t: 'callUno' }).ok);
  assert.strictEqual(s.unoPending, null);
  assert.ok(s.log.some(l => l.text.includes('calls UNO')));
  assert.strictEqual(s.phase, 'playing');
});

t('UNO catch: an opponent catches before the next turn begins — draw 2', () => {
  const s = mk(3);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '2' }, { color: 'R', value: '8' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  forceHand(s, 'p2', [{ color: 'Y', value: '4' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.ok(!uno.apply(s, 'p0', { t: 'catchUno' }).ok, 'cannot catch your own UNO');
  assert.ok(uno.apply(s, 'p2', { t: 'catchUno' }).ok);
  assert.strictEqual(s.hands.p0.length, 3, 'caught player draws 2');
  assert.strictEqual(s.unoPending, null);
});

t('UNO window closes once the next player takes their turn', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '2' }, { color: 'R', value: '8' }]);
  forceHand(s, 'p1', [{ color: 'R', value: '3' }, { color: 'R', value: '4' }, { color: 'B', value: '9' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.ok(s.unoPending);
  assert.ok(play(s, 'p1', s.hands.p1[0].uid).ok, 'p1 begins their turn');
  assert.strictEqual(s.unoPending, null, 'too late to catch now');
  assert.ok(!uno.apply(s, 'p1', { t: 'catchUno' }).ok);
  assert.strictEqual(s.hands.p0.length, 1);
});

t('bot calls its own UNO immediately when at one card', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '2' }, { color: 'R', value: '8' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.deepStrictEqual(uno.botMove(s, 'p0', 'pro'), { t: 'callUno' });
});

t('win when hand empties', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '2' }]);
  const r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.winner, 0);
});

t('discard reshuffles when the deck runs out', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  s.deck = [];
  // put several cards in the discard
  s.discard = [{ uid: 'top', color: 'R', value: '5' }, { uid: 'a', color: 'G', value: '2' }, { uid: 'b', color: 'B', value: '9' }];
  forceHand(s, 'p0', [{ color: 'G', value: '9' }]);
  const before = s.hands.p0.length;
  const r = uno.apply(s, 'p0', { t: 'draw' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p0.length, before + 1, 'drew from reshuffled discard');
  assert.strictEqual(s.discard.length, 1, 'only top card stays');
});

t('bots play a full 4-player game to completion', () => {
  const s = mk(4);
  let guard = 0;
  while (s.phase === 'playing' && guard++ < 1500) {
    const seat = s.pendingChallenge ? s.seats.find(x => x.id === s.pendingChallenge.target) : s.seats[s.turnIdx];
    const action = uno.botMove(s, seat.id, 'pro');
    assert.ok(action, 'bot action at guard ' + guard);
    const r = uno.apply(s, seat.id, action);
    assert.ok(r.ok, 'guard ' + guard + ': ' + (r.error || ''));
  }
  assert.strictEqual(s.phase, 'over', 'game finished');
  assert.ok(s.winner != null);
  console.log('    (finished in', guard, 'moves, winner P' + s.winner + ')');
});

/* ---- official-rules additions: voluntary draw, first card, scoring, Flip challenges ---- */

function findFirst(want, variant) {
  for (let i = 0; i < 300; i++) {
    const seats = [{ id: 'p0', name: 'P0' }, { id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }];
    const s = uno.createGame({ seats, variant });
    const f = variant === 'flip' ? s.discard[0].light : s.discard[0];
    if (want === 'W' ? f.color === null : f.value === want) return s;
  }
  return null;
}

t('voluntary draw: may draw with a playable card; only drawn card playable after', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '9' }]); // playable
  s.deck.push({ uid: 'dv2', color: 'R', value: '2' });
  const r = uno.apply(s, 'p0', { t: 'draw' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.drawnUid, 'dv2');
  assert.ok(!play(s, 'p0', s.hands.p0[0].uid).ok, 'other cards locked after voluntary draw');
  assert.ok(play(s, 'p0', 'dv2').ok);
});

t('first card Skip: first player is skipped', () => {
  const s = findFirst('S', 'classic');
  assert.ok(s, 'found Skip first card');
  assert.strictEqual(s.turnIdx, 1);
  assert.strictEqual(s.dir, 1);
});

t('first card Reverse: dealer starts, direction flips', () => {
  const s = findFirst('R', 'classic');
  assert.ok(s, 'found Reverse first card');
  assert.strictEqual(s.dir, -1);
  assert.strictEqual(s.turnIdx, 2, 'dealer (last seat) starts');
});

t('first card Draw Two: first player draws 2 and loses turn', () => {
  const s = findFirst('D2', 'classic');
  assert.ok(s, 'found Draw Two first card');
  assert.strictEqual(s.hands.p0.length, 9);
  assert.strictEqual(s.turnIdx, 1);
});

t('first card Wild: first player must choose the starting colour', () => {
  const s = findFirst('W', 'classic');
  assert.ok(s, 'found Wild first card');
  assert.strictEqual(s.awaitingColor, 'p0');
  assert.ok(!uno.apply(s, 'p0', { t: 'draw' }).ok, 'no actions until colour chosen');
  assert.ok(!uno.apply(s, 'p1', { t: 'chooseColor', color: 'G' }).ok, 'only p0 chooses');
  assert.ok(uno.apply(s, 'p0', { t: 'chooseColor', color: 'G' }).ok);
  assert.strictEqual(s.currentColor, 'G');
  assert.strictEqual(s.awaitingColor, null);
});

t('scoring: round winner scores opponents remaining cards', () => {
  const s = mk(2);
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '2' }]);
  forceHand(s, 'p1', [{ color: 'R', value: '7' }, { color: 'B', value: 'S' }, { color: null, value: 'W4' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.roundPoints, 77); // 7 + 20 + 50
  assert.strictEqual(s.scores.p0, 77);
  assert.strictEqual(s.matchWinner, null);
});

t('scoring: reaching 500 wins the match', () => {
  const seats = [{ id: 'p0', name: 'P0' }, { id: 'p1', name: 'P1' }];
  const s = uno.createGame({ seats, scores: { p0: 480 } });
  if (s.awaitingColor) uno.apply(s, s.awaitingColor, { t: 'chooseColor', color: 'R' });
  s.turnIdx = 0; s.dir = 1;
  s.currentColor = 'R'; s.currentValue = '5';
  forceHand(s, 'p0', [{ color: 'R', value: '2' }]);
  forceHand(s, 'p1', [{ color: 'R', value: '7' }, { color: 'R', value: '9' }, { color: 'B', value: 'S' }]); // 36 pts
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.scores.p0, 516);
  assert.strictEqual(s.matchWinner, 'p0');
});

function mkFlip(n) {
  const seats = [];
  for (let i = 0; i < n; i++) seats.push({ id: 'p' + i, name: 'P' + i });
  const s = uno.createGame({ seats, variant: 'flip' });
  if (s.awaitingColor) uno.apply(s, s.awaitingColor, { t: 'chooseColor', color: 'R' });
  s.turnIdx = 0; s.dir = 1; s.side = 'light';
  return s;
}
function grabFlip(s, pred) {
  const zones = [s.deck, s.discard, ...Object.values(s.hands)];
  for (const z of zones) { const i = z.findIndex(pred); if (i >= 0) return z.splice(i, 1)[0]; }
  throw new Error('flip card not found');
}

t('flip wild draw two: challenge innocent — challenger draws 4', () => {
  const s = mkFlip(2);
  const w2 = grabFlip(s, c => c.light.value === 'W2');
  const anchor = grabFlip(s, c => c.light.color === 'R' && c.light.value === '5');
  const filler = grabFlip(s, c => c.light.color === 'G' && c.light.value === '9');
  s.discard = [anchor]; s.currentColor = 'R'; s.currentValue = '5';
  s.hands.p0 = [w2, filler];
  s.hands.p1 = [grabFlip(s, c => c.light.color === 'B' && c.light.value === '3')];
  assert.ok(play(s, 'p0', w2.uid, 'B').ok);
  assert.ok(s.pendingChallenge && s.pendingChallenge.kind === 'W2', 'W2 challenge window opens');
  const before = s.hands.p1.length;
  assert.ok(uno.apply(s, 'p1', { t: 'challenge' }).ok);
  assert.strictEqual(s.hands.p1.length, before + 4, 'innocent: challenger draws 2+2');
  assert.strictEqual(s.currentColor, 'B');
});

t('flip wild draw color: accept draws until chosen colour', () => {
  const s = mkFlip(2);
  s.side = 'dark';
  const wdc = grabFlip(s, c => c.dark.value === 'WDC');
  const anchor = grabFlip(s, c => c.dark.color === 'P' && c.dark.value === '8');
  s.discard = [anchor]; s.currentColor = 'P'; s.currentValue = '8';
  s.hands.p0 = [wdc, grabFlip(s, c => c.dark.color === 'T' && c.dark.value === '4')];
  s.hands.p1 = [grabFlip(s, c => c.dark.color === 'U' && c.dark.value === '1')];
  assert.ok(play(s, 'p0', wdc.uid, 'T').ok);
  assert.ok(s.pendingChallenge && s.pendingChallenge.kind === 'WDC', 'WDC challenge window opens');
  const before = s.hands.p1.length;
  assert.ok(uno.apply(s, 'p1', { t: 'accept' }).ok);
  assert.ok(s.hands.p1.length > before, 'p1 drew cards');
  assert.strictEqual(s.hands.p1[s.hands.p1.length - 1].dark.color, 'T', 'last drawn card is the chosen colour');
  assert.strictEqual(s.turnIdx, 0, 'p1 lost turn (2 players)');
});

t('flip scoring on dark side: Skip Everyone 30 + Wild Draw Color 60', () => {
  const s = mkFlip(2);
  s.side = 'dark';
  const win = grabFlip(s, c => c.dark.color === 'P' && c.dark.value === '2');
  const anchor = grabFlip(s, c => c.dark.color === 'P' && c.dark.value === '8');
  const se = grabFlip(s, c => c.dark.value === 'SE');
  const wdc = grabFlip(s, c => c.dark.value === 'WDC');
  s.discard = [anchor]; s.currentColor = 'P'; s.currentValue = '8';
  s.hands.p0 = [win];
  s.hands.p1 = [se, wdc];
  assert.ok(play(s, 'p0', win.uid).ok);
  assert.strictEqual(s.roundPoints, 90);
});

/* ---- UNO Show 'Em No Mercy (official Mattel HVW18 rules) ---- */

function mkNM(n, scores) {
  const seats = [];
  for (let i = 0; i < n; i++) seats.push({ id: 'p' + i, name: 'P' + i });
  const s = uno.createGame({ seats, variant: 'nomercy', scores });
  s.turnIdx = 0; s.dir = 1;
  return s;
}
const C = (color, value) => ({ uid: 'c' + Math.random().toString(36).slice(2, 9), color, value });
function topNM(s, color, value) {
  s.discard = [C(color, value)];
  s.currentColor = color; s.currentValue = value;
}

t('nomercy deck has 168 cards with correct distribution (no plain Wild)', () => {
  const deck = uno.buildDeckNoMercy();
  assert.strictEqual(deck.length, 168);
  const byVal = {};
  for (const c of deck) byVal[c.value] = (byVal[c.value] || 0) + 1;
  for (let n = 0; n <= 9; n++) assert.strictEqual(byVal[String(n)], 8, 'number ' + n);
  assert.strictEqual(byVal['S'], 12);
  assert.strictEqual(byVal['R'], 12);
  assert.strictEqual(byVal['D2'], 12);
  assert.strictEqual(byVal['D4'], 8);
  assert.strictEqual(byVal['DA'], 12);
  assert.strictEqual(byVal['SE'], 8);
  assert.strictEqual(byVal['WR4'], 8);
  assert.strictEqual(byVal['WD6'], 4);
  assert.strictEqual(byVal['WD10'], 4);
  assert.strictEqual(byVal['WCR'], 8);
  assert.strictEqual(byVal['W'], undefined, 'no plain wild cards');
});

t('nomercy first card is always a number card 0-9', () => {
  for (let i = 0; i < 60; i++) {
    const s = mkNM(4);
    const f = s.discard[s.discard.length - 1];
    assert.ok(/^[0-9]$/.test(f.value) && f.color !== null, 'first card ' + f.color + '/' + f.value);
  }
});

t('nomercy stacking: chain adds up, lower card rejected, taker draws all', () => {
  const s = mkNM(3);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: 'R', value: 'D2' }, { color: 'B', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'B', value: 'D4' }, { color: 'G', value: '3' }]);
  forceHand(s, 'p2', [{ color: 'G', value: 'D2' }, { color: 'R', value: '8' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.deepStrictEqual([s.stackPending.amount, s.stackPending.lastValue, s.stackPending.target], [2, 2, 'p1']);
  // p1 stacks a blue +4 (colour does not matter when stacking)
  assert.ok(play(s, 'p1', s.hands.p1[0].uid).ok);
  assert.deepStrictEqual([s.stackPending.amount, s.stackPending.lastValue, s.stackPending.target], [6, 4, 'p2']);
  // p2: +2 is too low, and a plain number cannot answer a stack
  assert.ok(!play(s, 'p2', s.hands.p2[0].uid).ok, '+2 cannot stack on +4');
  assert.ok(!play(s, 'p2', s.hands.p2[1].uid).ok, 'non-draw card cannot stack');
  assert.ok(uno.apply(s, 'p2', { t: 'takeStack' }).ok);
  assert.strictEqual(s.hands.p2.length, 8, 'p2 drew the whole +6 pile');
  assert.strictEqual(s.stackPending, null);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p0', 'turn passes back to p0');
});

t('nomercy Wild Reverse Draw 4 reverses direction and bounces the stack (3p)', () => {
  const s = mkNM(3);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: null, value: 'WR4' }, { color: 'B', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  forceHand(s, 'p2', [{ color: null, value: 'WD6' }, { color: 'G', value: '4' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid, 'G').ok);
  assert.strictEqual(s.dir, -1);
  assert.strictEqual(s.stackPending.target, 'p2', 'next player in the new direction');
  assert.ok(play(s, 'p2', s.hands.p2[0].uid, 'Y').ok);
  assert.deepStrictEqual([s.stackPending.amount, s.stackPending.lastValue, s.stackPending.target], [10, 6, 'p1']);
  assert.ok(uno.apply(s, 'p1', { t: 'takeStack' }).ok);
  assert.strictEqual(s.hands.p1.length, 11);
});

t('nomercy Wild Reverse Draw 4 with 2 players targets yourself; stack it back', () => {
  const s = mkNM(2);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: null, value: 'WR4' }, { color: 'B', value: 'D4' }, { color: 'G', value: '2' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid, 'G').ok);
  assert.strictEqual(s.stackPending.target, 'p0', '2-player reverse sends the +4 back to you');
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok, 'stack your own +4 onward');
  assert.deepStrictEqual([s.stackPending.amount, s.stackPending.target], [8, 'p1']);
  assert.ok(uno.apply(s, 'p1', { t: 'takeStack' }).ok);
  assert.strictEqual(s.hands.p1.length, 9);
});

t('nomercy last-card Wild Reverse Draw 4 (2p): you must draw the 4 yourself', () => {
  const s = mkNM(2);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: null, value: 'WR4' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid, 'G').ok);
  assert.strictEqual(s.phase, 'playing', 'win is deferred while the stack resolves');
  assert.strictEqual(s.pendingWin, 'p0');
  assert.ok(uno.apply(s, 'p0', { t: 'takeStack' }).ok);
  assert.strictEqual(s.hands.p0.length, 4, 'p0 drew the 4, so p0 did not go out');
  assert.strictEqual(s.pendingWin, null);
  assert.strictEqual(s.phase, 'playing');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1');
});

function bigHand(n) { const a = []; for (let i = 0; i < n; i++) a.push({ color: 'BGYR'[i % 4], value: String(1 + (i % 9)) }); return a; }

t('nomercy mercy rule: drawing past 25 cards eliminates the player (3p continues)', () => {
  const s = mkNM(3);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: null, value: 'WD10' }, { color: 'B', value: '9' }]);
  forceHand(s, 'p1', bigHand(20));
  forceHand(s, 'p2', [{ color: 'B', value: '3' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid, 'B').ok);
  assert.ok(uno.apply(s, 'p1', { t: 'takeStack' }).ok);
  assert.ok(s.eliminated.p1, 'p1 knocked out at 25 cards');
  assert.strictEqual(s.hands.p1.length, 0);
  assert.strictEqual(s.setAside.length, 25);
  assert.strictEqual(s.knockouts, 1);
  assert.strictEqual(s.phase, 'playing');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2');
});

t('nomercy last player standing wins the round with 250-pt knockout bonus (2p)', () => {
  const s = mkNM(2);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: null, value: 'WD10' }, { color: 'B', value: '9' }]);
  forceHand(s, 'p1', bigHand(20));
  assert.ok(play(s, 'p0', s.hands.p0[0].uid, 'B').ok);
  assert.ok(uno.apply(s, 'p1', { t: 'takeStack' }).ok);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.winner, 0);
  assert.strictEqual(s.roundPoints, 250, 'set-aside hand ignored, +250 knockout bonus only');
  assert.strictEqual(s.scores.p0, 250);
});

t('nomercy 7 swap exchanges whole hands, then play continues', () => {
  const s = mkNM(3);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: 'R', value: '7' }, { color: 'G', value: '1' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '2' }, { color: 'B', value: '3' }]);
  forceHand(s, 'p2', [{ color: 'Y', value: '9' }]);
  const p0Hand = s.hands.p0.slice(), p2Hand = s.hands.p2.slice();
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.pendingSwap.by, 'p0');
  assert.ok(!uno.apply(s, 'p1', { t: 'swap7', target: 'p2' }).ok, 'only the 7-player chooses');
  const swapUid = p0Hand[1].uid;
  assert.ok(uno.apply(s, 'p0', { t: 'swap7', target: 'p2' }).ok);
  assert.strictEqual(s.hands.p0[0].uid, p2Hand[0].uid, 'p0 got p2 hand');
  assert.ok(s.hands.p2.some(c => c.uid === swapUid), 'p2 kept p0 remaining card');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1', 'play continues to the next player');
});

t('nomercy 0 pass rotates every hand one seat (both directions)', () => {
  const s = mkNM(3);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: 'R', value: '0' }, { color: 'G', value: '1' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '2' }]);
  forceHand(s, 'p2', [{ color: 'Y', value: '9' }, { color: 'Y', value: '8' }]);
  const h0 = s.hands.p0[1].uid, h1 = s.hands.p1[0].uid, h2 = s.hands.p2.map(c => c.uid);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.hands.p0[0].uid, h2[0], 'dir +1: p0 receives from p2');
  assert.strictEqual(s.hands.p1[0].uid, h0, 'p1 receives p0 hand');
  assert.strictEqual(s.hands.p2[0].uid, h1, 'p2 receives p1 hand');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1');

  const s2 = mkNM(3);
  s2.dir = -1;
  topNM(s2, 'R', '5');
  forceHand(s2, 'p0', [{ color: 'R', value: '0' }, { color: 'G', value: '1' }]);
  forceHand(s2, 'p1', [{ color: 'B', value: '2' }]);
  forceHand(s2, 'p2', [{ color: 'Y', value: '9' }]);
  const g1 = s2.hands.p1[0].uid;
  assert.ok(play(s2, 'p0', s2.hands.p0[0].uid).ok);
  assert.strictEqual(s2.hands.p0[0].uid, g1, 'dir -1: p0 receives from p1');
});

t('nomercy 0 or 7 as the last card wins immediately, effect does not happen', () => {
  for (const v of ['7', '0']) {
    const s = mkNM(3);
    topNM(s, 'R', '5');
    forceHand(s, 'p0', [{ color: 'R', value: v }]);
    forceHand(s, 'p1', [{ color: 'B', value: '2' }]);
    forceHand(s, 'p2', [{ color: 'Y', value: '9' }]);
    const p1Uid = s.hands.p1[0].uid;
    assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
    assert.strictEqual(s.phase, 'over');
    assert.strictEqual(s.winner, 0);
    assert.strictEqual(s.pendingSwap, null);
    assert.strictEqual(s.hands.p1[0].uid, p1Uid, 'hands untouched');
  }
});

t('nomercy Discard All dumps every card of its colour and can empty the hand', () => {
  const s = mkNM(3);
  topNM(s, 'R', '2');
  forceHand(s, 'p0', [{ color: 'R', value: 'DA' }, { color: 'R', value: '5' }, { color: 'R', value: '9' }, { color: 'B', value: '3' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '2' }]);
  forceHand(s, 'p2', [{ color: 'Y', value: '9' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.hands.p0.length, 1);
  assert.strictEqual(s.hands.p0[0].value, '3', 'only the blue card remains');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1');

  const s2 = mkNM(2);
  topNM(s2, 'R', '2');
  forceHand(s2, 'p0', [{ color: 'R', value: 'DA' }, { color: 'R', value: '5' }]);
  forceHand(s2, 'p1', [{ color: 'B', value: '2' }]);
  assert.ok(play(s2, 'p0', s2.hands.p0[0].uid).ok);
  assert.strictEqual(s2.phase, 'over', 'discard-all emptied the hand — win');
  assert.strictEqual(s2.winner, 0);
});

t('nomercy Skip Everyone gives the same player another turn', () => {
  const s = mkNM(3);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: 'R', value: 'SE' }, { color: 'B', value: '4' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '2' }]);
  forceHand(s, 'p2', [{ color: 'Y', value: '9' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p0');
});

t('nomercy: no playable card — draw until you can play, then must play that card', () => {
  const s = mkNM(3);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: 'B', value: '2' }, { color: 'G', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '2' }]);
  forceHand(s, 'p2', [{ color: 'Y', value: '9' }]);
  const r5 = C('R', '5');
  s.deck = [r5, C('B', '8'), C('G', '2')]; // pops G2, B8, then R5
  assert.ok(uno.apply(s, 'p0', { t: 'draw' }).ok);
  assert.strictEqual(s.hands.p0.length, 5);
  assert.strictEqual(s.drawnUid, r5.uid);
  const playable = uno.playableCards(s, 'p0');
  assert.strictEqual(playable.length, 1);
  assert.strictEqual(playable[0].uid, r5.uid);
  assert.ok(!play(s, 'p0', s.hands.p0[0].uid).ok, 'only the drawn card may be played');
  assert.ok(!uno.apply(s, 'p0', { t: 'pass' }).ok, 'passing is not allowed');
  assert.ok(play(s, 'p0', r5.uid).ok);
});

t('nomercy: draw is refused while holding a playable card (no voluntary draw)', () => {
  const s = mkNM(2);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: 'R', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '2' }]);
  assert.ok(!uno.apply(s, 'p0', { t: 'draw' }).ok);
});

t('nomercy Wild Color Roulette: victim picks colour, draws until they find it', () => {
  const s = mkNM(3);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: null, value: 'WCR' }, { color: 'B', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '2' }]);
  forceHand(s, 'p2', [{ color: 'Y', value: '9' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.pendingRoulette.target, 'p1');
  assert.ok(!uno.apply(s, 'p0', { t: 'rouletteColor', color: 'G' }).ok, 'victim chooses, not the player');
  const g5 = C('G', '5');
  s.deck = [g5, C(null, 'WD6'), C('B', '2')]; // pops B2, wild WD6 (does not count), then G5
  const before = s.hands.p1.length;
  assert.ok(uno.apply(s, 'p1', { t: 'rouletteColor', color: 'G' }).ok);
  assert.strictEqual(s.hands.p1.length, before + 3);
  assert.strictEqual(s.hands.p1[s.hands.p1.length - 1].uid, g5.uid);
  assert.strictEqual(s.currentColor, 'G');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2', 'victim loses their turn');
});

t('nomercy scoring: actions 20, wild actions 50, numbers face + knockout bonus, 1000 match', () => {
  const s = mkNM(3);
  s.knockouts = 2;
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: 'R', value: '2' }]);
  forceHand(s, 'p1', [{ color: 'R', value: 'S' }, { color: 'B', value: 'DA' }, { color: 'G', value: 'SE' }]); // 60
  forceHand(s, 'p2', [{ color: null, value: 'WR4' }, { color: null, value: 'WCR' }, { color: 'Y', value: '7' }, { color: 'G', value: '0' }]); // 50+50+7+0
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.roundPoints, 60 + 107 + 500);
  assert.strictEqual(s.matchWinner, null);

  const s2 = mkNM(2, { p0: 990 });
  topNM(s2, 'R', '5');
  forceHand(s2, 'p0', [{ color: 'R', value: '2' }]);
  forceHand(s2, 'p1', [{ color: 'B', value: '9' }, { color: 'B', value: '9' }]);
  assert.ok(play(s2, 'p0', s2.hands.p0[0].uid).ok);
  assert.strictEqual(s2.scores.p0, 1008);
  assert.strictEqual(s2.matchWinner, 'p0');
});

t('nomercy UNO catch draws 2 as usual', () => {
  const s = mkNM(2);
  topNM(s, 'R', '5');
  forceHand(s, 'p0', [{ color: 'R', value: '2' }, { color: 'R', value: '8' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.unoPending.seat, 'p0');
  assert.ok(uno.apply(s, 'p1', { t: 'catchUno' }).ok);
  assert.strictEqual(s.hands.p0.length, 3);
});

t('nomercy full bot games finish (2p and 4p, both skills)', () => {
  const actor = s => s.pendingSwap ? s.pendingSwap.by
    : s.pendingRoulette ? s.pendingRoulette.target
    : s.stackPending ? s.stackPending.target
    : s.seats[s.turnIdx].id;
  for (const [n, skill] of [[2, 'pro'], [4, 'pro'], [4, 'chill'], [6, 'pro']]) {
    const s = mkNM(n);
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 80000) {
      const id = actor(s);
      const mv = uno.botMove(s, id, skill);
      assert.ok(mv, 'bot move exists at ' + guard);
      const r = uno.apply(s, id, mv);
      assert.ok(r.ok, 'move ' + guard + ' by ' + id + ': ' + r.error + ' mv=' + JSON.stringify(mv));
    }
    assert.strictEqual(s.phase, 'over', n + 'p game finished (moves=' + guard + ')');
    assert.ok(s.winner != null && s.roundPoints != null);
  }
});

/* ---- UNO All Wild! ---- */
function mkAW(n, scores) {
  const seats = [];
  for (let i = 0; i < n; i++) seats.push({ id: 'p' + i, name: 'P' + i });
  const s = uno.createGame({ seats, variant: 'allwild', scores });
  s.turnIdx = 0; s.dir = 1;
  return s;
}
const AW = v => ({ color: null, value: v });
function awCard(s, seatId, value) {
  return s.hands[seatId].find(c => c.value === value);
}

t('allwild deck has 112 cards with the official distribution, every card colourless', () => {
  const deck = uno.buildDeckAllWild();
  assert.strictEqual(deck.length, 112);
  const byVal = {};
  for (const c of deck) { byVal[c.value] = (byVal[c.value] || 0) + 1; assert.strictEqual(c.color, null); }
  assert.deepStrictEqual(byVal, { W: 54, R: 14, S: 14, WS2: 6, D2: 10, W4: 6, WTD2: 4, WFS: 4 });
});

t('allwild: deal 7, starter action ignored, p0 always starts, every card playable', () => {
  for (let i = 0; i < 20; i++) {
    const s = mkAW(3);
    assert.strictEqual(s.hands.p0.length, 7);
    assert.strictEqual(s.awaitingColor, null);
    assert.strictEqual(s.seats[s.turnIdx].id, 'p0');
    assert.strictEqual(uno.playableCards(s, 'p0').length, 7, 'all 7 cards playable');
  }
});

t('allwild: plain Wild has no effect and no HS colour choice', () => {
  const s = mkAW(3);
  forceHand(s, 'p0', [AW('W'), AW('W')]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1');
  assert.strictEqual(s.hands.p1.length, 7);
});

t('allwild: Wild Skip and Wild Skip Two skip the right players', () => {
  const s = mkAW(4);
  forceHand(s, 'p0', [AW('S'), AW('W'), AW('W')]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2', 'skip one');
  const s2 = mkAW(4);
  forceHand(s2, 'p0', [AW('WS2'), AW('W'), AW('W')]);
  assert.ok(play(s2, 'p0', s2.hands.p0[0].uid).ok);
  assert.strictEqual(s2.seats[s2.turnIdx].id, 'p3', 'skip two');
});

t('allwild: Reverse flips direction and acts as Skip with 2 players', () => {
  const s = mkAW(4);
  forceHand(s, 'p0', [AW('R'), AW('W'), AW('W')]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.dir, -1);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p3');
  const s2 = mkAW(2);
  forceHand(s2, 'p0', [AW('R'), AW('W'), AW('W')]);
  assert.ok(play(s2, 'p0', s2.hands.p0[0].uid).ok);
  assert.strictEqual(s2.seats[s2.turnIdx].id, 'p0', '2P reverse = skip, you go again');
});

t('allwild: Draw Two / Draw Four hit the next player with NO challenge', () => {
  const s = mkAW(3);
  forceHand(s, 'p0', [AW('D2'), AW('W'), AW('W')]);
  const before = s.hands.p1.length;
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.hands.p1.length, before + 2);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2', 'drawn player loses turn');
  assert.strictEqual(s.pendingChallenge, null);
  const s2 = mkAW(3);
  forceHand(s2, 'p0', [AW('W4'), AW('W'), AW('W')]);
  const b2 = s2.hands.p1.length;
  assert.ok(play(s2, 'p0', s2.hands.p0[0].uid).ok);
  assert.strictEqual(s2.hands.p1.length, b2 + 4);
  assert.strictEqual(s2.seats[s2.turnIdx].id, 'p2');
  assert.strictEqual(s2.pendingChallenge, null, 'no WD4 challenge in All Wild');
});

t('allwild: Targeted Draw Two — chosen player draws 2 but keeps their turn', () => {
  const s = mkAW(4);
  forceHand(s, 'p0', [AW('WTD2'), AW('W'), AW('W')]);
  const b = s.hands.p2.length;
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.ok(s.pendingTarget && s.pendingTarget.by === 'p0');
  // nobody else may act
  assert.ok(!uno.apply(s, 'p1', { t: 'targetPlayer', target: 'p2' }).ok);
  assert.ok(!play(s, 'p1', s.hands.p1[0].uid).ok);
  assert.ok(uno.apply(s, 'p0', { t: 'targetPlayer', target: 'p2' }).ok);
  assert.strictEqual(s.pendingTarget, null);
  assert.strictEqual(s.hands.p2.length, b + 2);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1', 'play continues after p0 — p2 was not skipped');
});

t('allwild: Forced Swap exchanges hands; ending at 1 card forces a UNO call', () => {
  const s = mkAW(3);
  forceHand(s, 'p0', [AW('WFS'), AW('W'), AW('W')]);
  forceHand(s, 'p1', [AW('S')]);
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.ok(s.pendingSwap && s.pendingSwap.by === 'p0');
  assert.ok(uno.apply(s, 'p0', { t: 'swap7', target: 'p1' }).ok);
  assert.strictEqual(s.hands.p0.length, 1);
  assert.strictEqual(s.hands.p0[0].value, 'S');
  assert.strictEqual(s.hands.p1.length, 2);
  assert.ok(s.unoPending && s.unoPending.seat === 'p0', 'p0 must call UNO after the swap');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1');
});

t('allwild: voluntary draw instead of playing, then only the drawn card (or pass)', () => {
  const s = mkAW(3);
  forceHand(s, 'p0', [AW('W'), AW('W')]);
  assert.ok(uno.apply(s, 'p0', { t: 'draw' }).ok, 'may draw while holding playable cards');
  assert.strictEqual(s.hands.p0.length, 3);
  assert.ok(s.drawnUid);
  const pc = uno.playableCards(s, 'p0');
  assert.strictEqual(pc.length, 1);
  assert.strictEqual(pc[0].uid, s.drawnUid, 'only the just-drawn card may be played');
  assert.ok(uno.apply(s, 'p0', { t: 'pass' }).ok);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1');
});

t('allwild scoring: Wild 20, any action 50, first to 500 wins the match', () => {
  const s = mkAW(2, { p0: 430 });
  forceHand(s, 'p0', [AW('W')]);
  forceHand(s, 'p1', [AW('W'), AW('WFS')]); // 20 + 50 left in p1 hand
  assert.ok(play(s, 'p0', s.hands.p0[0].uid).ok);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.winner, 0);
  assert.strictEqual(s.roundPoints, 70);
  assert.strictEqual(s.matchWinner, 'p0', '430 + 70 = 500 wins the match');
});

t('allwild: full bot games finish (2p and 4p, all effects resolve)', () => {
  const actorAW = s2 => (s2.pendingSwap ? s2.pendingSwap.by
    : s2.pendingTarget ? s2.pendingTarget.by
    : s2.seats[s2.turnIdx].id);
  for (const [n, skill] of [[2, 'pro'], [4, 'pro'], [4, 'chill']]) {
    const s = mkAW(n);
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 80000) {
      const id = actorAW(s);
      const mv = uno.botMove(s, id, skill);
      assert.ok(mv, 'bot move exists at ' + guard);
      const r = uno.apply(s, id, mv);
      assert.ok(r.ok, 'move ' + guard + ' by ' + id + ': ' + r.error + ' mv=' + JSON.stringify(mv));
    }
    assert.strictEqual(s.phase, 'over', n + 'p game finished (moves=' + guard + ')');
    assert.ok(s.winner != null && s.roundPoints != null);
  }
});

/* ---- UNO Flex ---- */
function mkFL(n, scores) {
  const seats = [];
  for (let i = 0; i < n; i++) seats.push({ id: 'p' + i, name: 'P' + i });
  const s = uno.createGame({ seats, variant: 'flex', scores });
  if (s.awaitingColor) uno.apply(s, s.awaitingColor, { t: 'chooseColor', color: 'R' });
  s.turnIdx = 0; s.dir = 1;
  return s;
}
const FL = (color, value, extra) => Object.assign({ uid: 'f' + Math.random().toString(36).slice(2, 9), color, value }, extra || {});
function forceHandFL(s, seatId, cards) { s.hands[seatId] = cards; }
function topFL(s, color, value) {
  s.discard = [FL(color, value)];
  s.currentColor = color; s.currentValue = value;
}
function playFL(s, seatId, card, opts) {
  return uno.apply(s, seatId, Object.assign({ t: 'playCard', uid: card.uid }, opts || {}));
}

t('flex deck has 104 playable cards with the official composition', () => {
  const deck = uno.buildDeckFlex();
  assert.strictEqual(deck.length, 104);
  const byVal = {};
  for (const c of deck) byVal[c.value] = (byVal[c.value] || 0) + 1;
  for (let v = 1; v <= 8; v++) assert.strictEqual(byVal[String(v)], 8, 'number ' + v + ' x8 (4 colours x normal+flex)');
  assert.strictEqual(byVal['S'], 4); assert.strictEqual(byVal['R'], 4); assert.strictEqual(byVal['D2'], 4);
  assert.strictEqual(byVal['FS'], 4); assert.strictEqual(byVal['FR'], 4); assert.strictEqual(byVal['FD2'], 4);
  assert.strictEqual(byVal['FWT'], 4); assert.strictEqual(byVal['FWA'], 4);
  assert.strictEqual(byVal['FW4'], 2); assert.strictEqual(byVal['WAF'], 6);
  // flex numbers: one per colour per number, flex colour cycles R->Y->G->B->R
  const flexNums = deck.filter(c => c.flexColor);
  assert.strictEqual(flexNums.length, 32);
  const NXT = { R: 'Y', Y: 'G', G: 'B', B: 'R' };
  for (const c of flexNums) assert.strictEqual(c.flexColor, NXT[c.color]);
  // flip-icon pattern on regular numbers: odd Y/B, even R/G
  const icons = deck.filter(c => c.flipIcon);
  assert.strictEqual(icons.length, 16);
  for (const c of icons) {
    const odd = parseInt(c.value, 10) % 2 === 1;
    assert.strictEqual(odd, c.color === 'Y' || c.color === 'B', c.color + c.value);
  }
});

t('flex setup: Power Cards start green, starter is never an Action card', () => {
  for (let i = 0; i < 30; i++) {
    const s = mkFL(4);
    assert.deepStrictEqual(s.power, { p0: 'green', p1: 'green', p2: 'green', p3: 'green' });
    const top = s.discard[s.discard.length - 1];
    assert.ok(!['S', 'R', 'D2', 'FS', 'FR', 'FD2', 'WAF'].includes(top.value), 'starter not action: ' + top.value);
  }
});

t('flex number: flex colour matches, play continues on REGULAR colour, power flips red', () => {
  const s = mkFL(3);
  topFL(s, 'G', '3');
  const flexCard = FL('Y', '5', { flexColor: 'G', flex: true });
  forceHandFL(s, 'p0', [flexCard, FL('R', '1')]);
  assert.ok(!uno.matches(flexCard, s), 'regular side does not match green top');
  assert.ok(uno.playableCards(s, 'p0').some(c => c.uid === flexCard.uid), 'playable via flex colour while green');
  assert.ok(playFL(s, 'p0', flexCard, { flex: true }).ok);
  assert.strictEqual(s.currentColor, 'Y', 'next player matches the regular (centre oval) colour');
  assert.strictEqual(s.currentValue, '5');
  assert.strictEqual(s.power.p0, 'red', 'flexing flips Power Card to red');
});

t('flex side rejected when Power Card is red, and on cards with no flex side', () => {
  const s = mkFL(3);
  topFL(s, 'G', '3');
  s.power.p0 = 'red';
  const flexCard = FL('Y', '5', { flexColor: 'G', flex: true });
  const plain = FL('G', '7');
  forceHandFL(s, 'p0', [flexCard, plain, FL('R', '1')]);
  assert.ok(!playFL(s, 'p0', flexCard, { flex: true }).ok, 'red power cannot flex');
  assert.ok(!uno.playableCards(s, 'p0').some(c => c.uid === flexCard.uid), 'not playable while red');
  s.power.p0 = 'green';
  assert.ok(!playFL(s, 'p0', plain, { flex: true }).ok, 'plain card has no flex side');
  assert.ok(playFL(s, 'p0', plain).ok, 'regular play still fine');
  assert.strictEqual(s.power.p0, 'green', 'regular play does not flip power');
});

t('flex number matches by number on either side', () => {
  const s = mkFL(3);
  topFL(s, 'R', '5');
  const flexCard = FL('Y', '5', { flexColor: 'G', flex: true });
  forceHandFL(s, 'p0', [flexCard, FL('B', '2')]);
  assert.ok(uno.playableCards(s, 'p0').some(c => c.uid === flexCard.uid));
  assert.ok(playFL(s, 'p0', flexCard).ok, 'regular play via number match');
  assert.strictEqual(s.currentColor, 'Y');
  assert.strictEqual(s.power.p0, 'green');
});

t('Flex Skip: regular skips one, flex side skips ALL (you play again)', () => {
  const s = mkFL(4);
  topFL(s, 'R', '3');
  const fs = FL('R', 'FS', { flex: true });
  forceHandFL(s, 'p0', [fs, FL('R', '1'), FL('R', '2')]);
  assert.ok(playFL(s, 'p0', fs).ok);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2', 'regular side = classic skip');
  const s2 = mkFL(4);
  topFL(s2, 'R', '3');
  const fs2 = FL('R', 'FS', { flex: true });
  forceHandFL(s2, 'p0', [fs2, FL('R', '1'), FL('R', '2')]);
  assert.ok(playFL(s2, 'p0', fs2, { flex: true }).ok);
  assert.strictEqual(s2.seats[s2.turnIdx].id, 'p0', 'flex side = skip everyone');
  assert.strictEqual(s2.power.p0, 'red');
});

t('Flex Reverse flex side: reverse then skip; Flex Draw Two flex: all others +1', () => {
  const s = mkFL(4);
  topFL(s, 'R', '3');
  const fr = FL('R', 'FR', { flex: true });
  forceHandFL(s, 'p0', [fr, FL('R', '1')]);
  assert.ok(playFL(s, 'p0', fr, { flex: true }).ok);
  assert.strictEqual(s.dir, -1);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2', 'reversed then skipped p3');
  const s2 = mkFL(4);
  topFL(s2, 'R', '3');
  const fd = FL('R', 'FD2', { flex: true });
  forceHandFL(s2, 'p0', [fd, FL('R', '1')]);
  const lens = ['p1', 'p2', 'p3'].map(id => s2.hands[id].length);
  assert.ok(playFL(s2, 'p0', fd, { flex: true }).ok);
  ['p1', 'p2', 'p3'].forEach((id, i) => assert.strictEqual(s2.hands[id].length, lens[i] + 1));
  assert.strictEqual(s2.seats[s2.turnIdx].id, 'p1', 'next player keeps their turn');
  const s3 = mkFL(4);
  topFL(s3, 'R', '3');
  const fd3 = FL('R', 'FD2', { flex: true });
  forceHandFL(s3, 'p0', [fd3, FL('R', '1')]);
  const b = s3.hands.p1.length;
  assert.ok(playFL(s3, 'p0', fd3).ok, 'regular side = classic Draw Two');
  assert.strictEqual(s3.hands.p1.length, b + 2);
  assert.strictEqual(s3.seats[s3.turnIdx].id, 'p2');
});

t('Flex Wild Target: regular = classic Wild, flex = targeted draw 2', () => {
  const s = mkFL(4);
  topFL(s, 'R', '3');
  const fw = FL(null, 'FWT', { flex: true });
  forceHandFL(s, 'p0', [fw, FL('R', '1')]);
  assert.ok(playFL(s, 'p0', fw, { color: 'B' }).ok);
  assert.strictEqual(s.pendingTarget, null);
  assert.strictEqual(s.currentColor, 'B');
  const s2 = mkFL(4);
  topFL(s2, 'R', '3');
  const fw2 = FL(null, 'FWT', { flex: true });
  forceHandFL(s2, 'p0', [fw2, FL('R', '1')]);
  const b = s2.hands.p2.length;
  assert.ok(playFL(s2, 'p0', fw2, { flex: true, color: 'G' }).ok);
  assert.ok(s2.pendingTarget && s2.pendingTarget.amount === 2);
  assert.ok(uno.apply(s2, 'p0', { t: 'targetPlayer', target: 'p2' }).ok);
  assert.strictEqual(s2.hands.p2.length, b + 2);
  assert.strictEqual(s2.seats[s2.turnIdx].id, 'p1', 'target keeps turn position');
  assert.strictEqual(s2.currentColor, 'G');
});

t('Flex Wild All Draw flex: every other player draws 2, nobody loses a turn', () => {
  const s = mkFL(3);
  topFL(s, 'R', '3');
  const fw = FL(null, 'FWA', { flex: true });
  forceHandFL(s, 'p0', [fw, FL('R', '1')]);
  const b = [s.hands.p1.length, s.hands.p2.length];
  assert.ok(playFL(s, 'p0', fw, { flex: true, color: 'Y' }).ok);
  assert.strictEqual(s.hands.p1.length, b[0] + 2);
  assert.strictEqual(s.hands.p2.length, b[1] + 2);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1');
  assert.strictEqual(s.currentColor, 'Y');
});

t('Flex Wild Draw Four regular: challenge — guilty draws 4, innocent: challenger draws 6', () => {
  // accept
  const s = mkFL(3);
  topFL(s, 'G', '3');
  const fw4 = FL(null, 'FW4', { flex: true });
  forceHandFL(s, 'p0', [fw4, FL('B', '7')]);
  const b1 = s.hands.p1.length;
  assert.ok(playFL(s, 'p0', fw4, { color: 'R' }).ok);
  assert.ok(s.pendingChallenge && s.pendingChallenge.kind === 'FW4');
  assert.ok(uno.apply(s, 'p1', { t: 'accept' }).ok);
  assert.strictEqual(s.hands.p1.length, b1 + 4);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2');
  // guilty: held a green card
  const s2 = mkFL(3);
  topFL(s2, 'G', '3');
  const fw4b = FL(null, 'FW4', { flex: true });
  forceHandFL(s2, 'p0', [fw4b, FL('G', '7')]);
  assert.ok(playFL(s2, 'p0', fw4b, { color: 'R' }).ok);
  const bp0 = s2.hands.p0.length, bp1 = s2.hands.p1.length;
  assert.ok(uno.apply(s2, 'p1', { t: 'challenge' }).ok);
  assert.strictEqual(s2.hands.p0.length, bp0 + 4, 'bluffer draws 4');
  assert.strictEqual(s2.hands.p1.length, bp1, 'challenger draws none');
  assert.strictEqual(s2.seats[s2.turnIdx].id, 'p1', 'challenger plays on');
  // guilty even with only a Wild in hand (sheet: wilds count as a match)
  const s3 = mkFL(3);
  topFL(s3, 'G', '3');
  const fw4c = FL(null, 'FW4', { flex: true });
  forceHandFL(s3, 'p0', [fw4c, FL(null, 'FWT', { flex: true })]);
  assert.ok(playFL(s3, 'p0', fw4c, { color: 'R' }).ok);
  const c0 = s3.hands.p0.length;
  assert.ok(uno.apply(s3, 'p1', { t: 'challenge' }).ok);
  assert.strictEqual(s3.hands.p0.length, c0 + 4, 'holding a Wild = guilty');
  // innocent: challenger draws 6 and loses turn
  const s4 = mkFL(3);
  topFL(s4, 'G', '3');
  const fw4d = FL(null, 'FW4', { flex: true });
  forceHandFL(s4, 'p0', [fw4d, FL('B', '7'), FL('R', '2')]);
  const d1 = s4.hands.p1.length;
  assert.ok(playFL(s4, 'p0', fw4d, { color: 'R' }).ok);
  assert.ok(uno.apply(s4, 'p1', { t: 'challenge' }).ok);
  assert.strictEqual(s4.hands.p1.length, d1 + 6, 'failed challenger draws 6');
  assert.strictEqual(s4.seats[s4.turnIdx].id, 'p2');
});

t('Flex Wild Draw Four flex side: targeted +4, unchallengeable, any time', () => {
  const s = mkFL(3);
  topFL(s, 'G', '3');
  const fw4 = FL(null, 'FW4', { flex: true });
  forceHandFL(s, 'p0', [fw4, FL('G', '1')]); // holds a colour match — flex side has no restriction
  const b = s.hands.p2.length;
  assert.ok(playFL(s, 'p0', fw4, { flex: true, color: 'B' }).ok);
  assert.strictEqual(s.pendingChallenge, null, 'no challenge on the flex side');
  assert.ok(s.pendingTarget && s.pendingTarget.amount === 4);
  assert.ok(uno.apply(s, 'p2', { t: 'targetPlayer', target: 'p1' }).ok === false, 'only the player chooses');
  assert.ok(uno.apply(s, 'p0', { t: 'targetPlayer', target: 'p2' }).ok);
  assert.strictEqual(s.hands.p2.length, b + 4);
  assert.strictEqual(s.power.p0, 'red');
});

t('Wild All Flip: every Power Card flips; all-red resets everyone to green', () => {
  const s = mkFL(4);
  topFL(s, 'R', '3');
  s.power = { p0: 'green', p1: 'red', p2: 'green', p3: 'red' };
  const waf = FL(null, 'WAF');
  forceHandFL(s, 'p0', [waf, FL('R', '1')]);
  assert.ok(playFL(s, 'p0', waf, { color: 'Y' }).ok);
  assert.deepStrictEqual(s.power, { p0: 'red', p1: 'green', p2: 'red', p3: 'green' });
  // all-red reset: p0 flips red via a flip-icon card, then p1 flexes to red
  const s2 = mkFL(2);
  topFL(s2, 'R', '3');
  const f1 = FL('Y', '3', { flipIcon: true });
  forceHandFL(s2, 'p0', [f1, FL('R', '1')]);
  assert.ok(playFL(s2, 'p0', f1).ok);
  assert.strictEqual(s2.power.p0, 'red');
  assert.strictEqual(s2.seats[s2.turnIdx].id, 'p1');
  const f3 = FL('Y', 'FS', { flex: true });
  forceHandFL(s2, 'p1', [f3, FL('R', '1')]);
  assert.ok(playFL(s2, 'p1', f3, { flex: true }).ok);
  assert.deepStrictEqual(s2.power, { p0: 'green', p1: 'green' }, 'all-red moment resets everyone');
});

t('flip-icon number cards flip only the player who played them', () => {
  const s = mkFL(3);
  topFL(s, 'R', '3');
  const y3 = FL('Y', '3', { flipIcon: true });
  forceHandFL(s, 'p0', [y3, FL('R', '1')]);
  assert.ok(playFL(s, 'p0', y3).ok);
  assert.strictEqual(s.power.p0, 'red', 'Y3 odd yellow flips green->red');
  assert.strictEqual(s.power.p1, 'green');
  topFL(s, 'R', '3');
  s.turnIdx = 1; s.currentColor = 'R'; s.currentValue = '3';
  const r3 = FL('R', '3'); // odd red: no icon
  forceHandFL(s, 'p1', [r3, FL('R', '1')]);
  assert.ok(playFL(s, 'p1', r3).ok);
  assert.strictEqual(s.power.p1, 'green', 'R3 has no flip icon');
  // flip red back to green
  topFL(s, 'Y', '5');
  s.turnIdx = 0; s.currentColor = 'Y'; s.currentValue = '5';
  const b5 = FL('B', '5', { flipIcon: true });
  forceHandFL(s, 'p0', [b5, FL('R', '1')]);
  assert.ok(playFL(s, 'p0', b5).ok);
  assert.strictEqual(s.power.p0, 'green', 'B5 odd blue flips red->green');
});

t('flex scoring: numbers face, actions 20, wilds 50, match at 500', () => {
  const s = mkFL(2, { p0: 460 });
  topFL(s, 'R', '3');
  forceHandFL(s, 'p0', [FL('R', '8')]);
  forceHandFL(s, 'p1', [FL('Y', '5'), FL('R', 'FS', { flex: true }), FL(null, 'WAF')]); // 5 + 20 + 50
  assert.ok(playFL(s, 'p0', s.hands.p0[0]).ok);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.roundPoints, 75);
  assert.strictEqual(s.matchWinner, 'p0', '460 + 75 >= 500');
});

t('flex: full bot games finish (2p and 4p, both skills)', () => {
  const actorFL = s2 => (s2.pendingTarget ? s2.pendingTarget.by
    : s2.pendingChallenge ? s2.pendingChallenge.target
    : s2.awaitingColor ? s2.awaitingColor
    : s2.seats[s2.turnIdx].id);
  for (const [n, skill] of [[2, 'pro'], [4, 'pro'], [4, 'chill']]) {
    const s = mkFL(n);
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 80000) {
      const id = actorFL(s);
      const mv = uno.botMove(s, id, skill);
      assert.ok(mv, 'bot move exists at ' + guard);
      const r = uno.apply(s, id, mv);
      assert.ok(r.ok, 'move ' + guard + ' by ' + id + ': ' + r.error + ' mv=' + JSON.stringify(mv));
    }
    assert.strictEqual(s.phase, 'over', n + 'p game finished (moves=' + guard + ')');
    assert.ok(s.winner != null && s.roundPoints != null);
  }
});

/* ---- UNO Teams ---- */
function mkTM(n, scores) {
  const seats = [];
  for (let i = 0; i < n; i++) seats.push({ id: 'p' + i, name: 'P' + i });
  const s = uno.createGame({ seats, variant: 'teams', scores });
  return s;
}
const TM = (color, value, extra) => Object.assign({ uid: 't' + Math.random().toString(36).slice(2, 9), color, value }, extra || {});
function forceHandTM(s, seatId, cards) { s.hands[seatId] = cards; }
function topTM(s, color, value) {
  s.discard = [TM(color, value)];
  s.currentColor = color; s.currentValue = value;
}
function doSetupPass(s, pickIdx) {
  pickIdx = pickIdx || {};
  for (const x of s.seats) {
    const hand = s.hands[x.id];
    const card = hand[pickIdx[x.id] || 0];
    const r = uno.apply(s, x.id, { t: 'passCard', uid: card.uid });
    assert.ok(r.ok, 'setup pass by ' + x.id + ': ' + r.error);
  }
  assert.strictEqual(s.setupPass, null, 'setup pass completed');
}
function mkTMReady(n) {
  const s = mkTM(n);
  doSetupPass(s);
  if (s.awaitingColor) uno.apply(s, s.awaitingColor, { t: 'chooseColor', color: 'R' });
  s.turnIdx = 0; s.dir = 1;
  return s;
}
function playTM(s, seatId, card, opts) {
  return uno.apply(s, seatId, Object.assign({ t: 'playCard', uid: card.uid }, opts || {}));
}

t('teams deck has 112 cards: 1-9 x2 per colour, passing symbols on one 1-5 copy each', () => {
  const deck = uno.buildDeckTeams();
  assert.strictEqual(deck.length, 112);
  const byVal = {};
  for (const c of deck) byVal[c.value] = (byVal[c.value] || 0) + 1;
  for (let v = 1; v <= 9; v++) assert.strictEqual(byVal[String(v)], 8, 'number ' + v);
  assert.strictEqual(byVal['0'], undefined, 'no zero cards');
  assert.strictEqual(byVal['S'], 8); assert.strictEqual(byVal['R'], 8); assert.strictEqual(byVal['D2'], 8);
  assert.strictEqual(byVal['W'], 4); assert.strictEqual(byVal['WTP'], 8); assert.strictEqual(byVal['WTDF'], 4);
  const pass = deck.filter(c => c.passSymbol);
  assert.strictEqual(pass.length, 20, 'one passing copy of 1-5 in each colour');
  for (const c of pass) assert.ok(parseInt(c.value, 10) >= 1 && parseInt(c.value, 10) <= 5);
  for (const col of ['R', 'Y', 'G', 'B']) assert.strictEqual(pass.filter(c => c.color === col).length, 5);
});

t('teams setup: partners sit opposite; setup pass swaps one card each way', () => {
  const s4 = mkTM(4);
  assert.strictEqual(uno.teamsPartnerId(s4, 'p0'), 'p2');
  assert.strictEqual(uno.teamsPartnerId(s4, 'p1'), 'p3');
  assert.strictEqual(uno.teamsPartnerId(s4, 'p3'), 'p1');
  const s6 = mkTM(6);
  assert.strictEqual(uno.teamsPartnerId(s6, 'p0'), 'p3');
  assert.ok(s4.setupPass && s4.setupPass.needed.length === 4);
  // normal play is blocked until everyone passes
  assert.ok(!playTM(s4, 'p0', s4.hands.p0[0]).ok);
  const given = {};
  for (const x of s4.seats) given[x.id] = s4.hands[x.id][0].uid;
  doSetupPass(s4);
  for (const x of s4.seats) {
    const partner = uno.teamsPartnerId(s4, x.id);
    assert.ok(s4.hands[partner].some(c => c.uid === given[x.id]), x.id + "'s passed card reached partner " + partner);
    assert.strictEqual(s4.hands[x.id].length, 7, 'hand sizes unchanged by the pass');
  }
});

t('teams going-out: partner passes half their hand (keeping the larger half)', () => {
  const s = mkTMReady(4);
  topTM(s, 'R', '3');
  const last = TM('R', '5');
  forceHandTM(s, 'p0', [last]);
  forceHandTM(s, 'p2', [TM('B', '1'), TM('B', '2'), TM('B', '3'), TM('B', '4'), TM('B', '6')]);
  assert.ok(playTM(s, 'p0', last).ok);
  assert.ok(s.pendingTag && s.pendingTag.from === 'p2' && s.pendingTag.to === 'p0' && s.pendingTag.count === 2, 'floor(5/2)=2 passed');
  assert.ok(!playTM(s, 'p1', s.hands.p1[0]).ok, 'game waits for the tag pass');
  // p2 passes two specific cards
  const give = s.hands.p2.slice(0, 2);
  for (const c of give) assert.ok(uno.apply(s, 'p2', { t: 'passCard', uid: c.uid }).ok);
  assert.strictEqual(s.pendingTag, null);
  assert.strictEqual(s.hands.p0.length, 2);
  assert.strictEqual(s.hands.p2.length, 3, 'partner keeps the larger half');
});

t('teams: partner with exactly 1 card passes nothing — out player is skipped', () => {
  const s = mkTMReady(4);
  topTM(s, 'R', '3');
  const last = TM('R', '5');
  forceHandTM(s, 'p0', [last]);
  forceHandTM(s, 'p2', [TM('B', '1')]);
  assert.ok(playTM(s, 'p0', last).ok);
  assert.strictEqual(s.pendingTag, null);
  assert.strictEqual(s.hands.p0.length, 0, 'p0 stays out');
  s.turnIdx = 3; s.dir = 1;
  uno.advanceTurn ? null : null;
  // p3 acts next in rotation via a real play by p3, then check p0 skipped afterwards
  topTM(s, 'R', '4');
  forceHandTM(s, 'p3', [TM('R', '6'), TM('B', '2')]);
  s.turnIdx = 3;
  assert.ok(playTM(s, 'p3', s.hands.p3[0]).ok);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1', 'p0 (out) skipped in rotation');
});

t('teams tagging back in: partner draws -> passes half immediately', () => {
  const s = mkTMReady(4);
  topTM(s, 'R', '3');
  forceHandTM(s, 'p0', []); // p0 is out
  forceHandTM(s, 'p2', [TM('B', '1')]);
  s.turnIdx = 2; s.currentColor = 'R'; s.currentValue = '3';
  // p2 has no match, draws 1 (deck top may or may not match; force deck)
  s.deck = [TM('Y', '9')];
  s.discard = [TM('R', '3')]; s.currentColor = 'R'; s.currentValue = '3';
  const r = uno.apply(s, 'p2', { t: 'draw' });
  assert.ok(r.ok, r.error);
  assert.ok(s.pendingTag && s.pendingTag.from === 'p2' && s.pendingTag.to === 'p0' && s.pendingTag.count === 1, 'drew to 2 -> pass 1');
  const c = s.hands.p2[0];
  assert.ok(uno.apply(s, 'p2', { t: 'passCard', uid: c.uid }).ok);
  assert.strictEqual(s.hands.p0.length, 1, 'p0 tagged back in with 1 card');
  assert.strictEqual(s.hands.p2.length, 1);
  assert.ok(s.unoPending && s.unoPending.seat === 'p0', 'tagged-in at 1 card must call UNO');
});

t('teams Wild Team Draw Four: next player AND their partner each draw 2', () => {
  const s = mkTMReady(4);
  topTM(s, 'R', '3');
  const wtdf = TM(null, 'WTDF');
  forceHandTM(s, 'p0', [wtdf, TM('R', '1')]);
  const b1 = s.hands.p1.length, b3 = s.hands.p3.length;
  assert.ok(playTM(s, 'p0', wtdf, { color: 'B' }).ok);
  assert.strictEqual(s.hands.p1.length, b1 + 2);
  assert.strictEqual(s.hands.p3.length, b3 + 2, "target's partner (opposite seat) also draws 2");
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2', 'target loses their turn');
  assert.strictEqual(s.currentColor, 'B');
  assert.strictEqual(s.pendingChallenge, null, 'no challenge on WTDF');
});

t('teams Wild Team Play: jumps to partner; partner plays -> no penalty', () => {
  const s = mkTMReady(4);
  topTM(s, 'R', '3');
  const wtp = TM(null, 'WTP');
  forceHandTM(s, 'p0', [wtp, TM('R', '1')]);
  forceHandTM(s, 'p2', [TM('G', '7'), TM('B', '2')]);
  const p0n = s.hands.p0.length;
  assert.ok(playTM(s, 'p0', wtp, { color: 'G' }).ok);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2', 'play jumps to the partner');
  assert.ok(s.pendingTeamPlay && s.pendingTeamPlay.hadPlayable === true);
  assert.ok(playTM(s, 'p2', s.hands.p2[0]).ok, 'partner plays a matching card');
  assert.strictEqual(s.pendingTeamPlay, null);
  assert.strictEqual(s.hands.p0.length, p0n - 1, 'no penalty cards');
});

t('teams Wild Team Play: partner cannot play -> WTP player draws 2', () => {
  const s = mkTMReady(4);
  topTM(s, 'R', '3');
  const wtp = TM(null, 'WTP');
  forceHandTM(s, 'p0', [wtp, TM('R', '1'), TM('B', '4')]);
  forceHandTM(s, 'p2', [TM('B', '5'), TM('R', '6')]); // neither is Green
  s.deck = [TM('Y', '9')];
  assert.ok(playTM(s, 'p0', wtp, { color: 'G' }).ok);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2');
  assert.ok(s.pendingTeamPlay && s.pendingTeamPlay.hadPlayable === false);
  const p0n = s.hands.p0.length;
  const r = uno.apply(s, 'p2', { t: 'draw' }); // partner cannot match: draws (non-matching forced on top of deck)
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.pendingTeamPlay, null);
  assert.strictEqual(s.hands.p0.length, p0n, 'had no playable card -> no penalty');
  // now the penalty case: partner HAD a playable card but only draws/passes
  const s2 = mkTMReady(4);
  topTM(s2, 'R', '3');
  const wtp2 = TM(null, 'WTP');
  forceHandTM(s2, 'p0', [wtp2, TM('R', '1'), TM('B', '4')]);
  forceHandTM(s2, 'p2', [TM('G', '7'), TM('B', '2')]);
  s2.deck = [TM('B', '8'), TM('Y', '9')]; // voluntary draw pulls a non-matching card (deck keeps 2 for the penalty)
  assert.ok(playTM(s2, 'p0', wtp2, { color: 'G' }).ok);
  const q0 = s2.hands.p0.length;
  assert.ok(uno.apply(s2, 'p2', { t: 'draw' }).ok, 'partner voluntarily draws instead of playing');
  assert.strictEqual(s2.hands.p0.length, q0 + 2, 'had a playable card -> penalty');
  assert.strictEqual(s2.pendingTeamPlay, null);
});

t('teams Passing Symbol: partners secretly exchange one card each', () => {
  const s = mkTMReady(4);
  topTM(s, 'R', '3');
  const passCard = TM('R', '4', { passSymbol: true });
  const mine = TM('B', '8');
  const theirs = TM('G', '2');
  forceHandTM(s, 'p0', [passCard, mine, TM('R', '9')]);
  forceHandTM(s, 'p2', [theirs, TM('Y', '3')]);
  assert.ok(playTM(s, 'p0', passCard).ok);
  assert.ok(s.pendingExchange && s.pendingExchange.turn === 'p0');
  assert.ok(!uno.apply(s, 'p2', { t: 'passCard', uid: theirs.uid }).ok, 'partner picks second');
  assert.ok(uno.apply(s, 'p0', { t: 'passCard', uid: mine.uid }).ok);
  assert.strictEqual(s.pendingExchange.turn, 'p2');
  assert.ok(uno.apply(s, 'p2', { t: 'passCard', uid: theirs.uid }).ok);
  assert.strictEqual(s.pendingExchange, null);
  assert.ok(s.hands.p0.some(c => c.uid === theirs.uid), 'p0 received partner card');
  assert.ok(s.hands.p2.some(c => c.uid === mine.uid), 'p2 received p0 card');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1', 'turn advances after exchange');
});

t('teams: both partners out wins the round; team scores shared; 500 match', () => {
  const s = mkTMReady(4);
  s.scores = { p0: 480, p1: 0, p2: 480, p3: 0 };
  topTM(s, 'R', '3');
  forceHandTM(s, 'p0', []); // already out
  forceHandTM(s, 'p2', [TM('R', '5')]);
  forceHandTM(s, 'p1', [TM('Y', '7'), TM(null, 'W')]);       // 7 + 50
  forceHandTM(s, 'p3', [TM('B', 'S'), TM('G', '4')]);        // 20 + 4
  s.turnIdx = 2;
  assert.ok(playTM(s, 'p2', s.hands.p2[0]).ok);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.winner, 2);
  assert.strictEqual(s.roundPoints, 81);
  assert.strictEqual(s.scores.p0, 480 + 81);
  assert.strictEqual(s.scores.p2, 480 + 81);
  assert.strictEqual(s.matchWinner, 'p2', 'team reached 500');
});

t('teams: partner may call UNO for you (and bots do)', () => {
  const s = mkTMReady(4);
  topTM(s, 'R', '3');
  forceHandTM(s, 'p0', [TM('R', '5'), TM('R', '6')]);
  forceHandTM(s, 'p2', [TM('B', '1'), TM('B', '2')]);
  assert.ok(playTM(s, 'p0', s.hands.p0[0]).ok); // p0 down to 1 -> UNO window
  assert.ok(s.unoPending && s.unoPending.seat === 'p0');
  // the partner (p2) calls UNO on p0's behalf
  assert.ok(uno.apply(s, 'p2', { t: 'callUno' }).ok);
  assert.strictEqual(s.unoPending, null);
  // but the partner cannot CATCH their own teammate
  const s2 = mkTMReady(4);
  topTM(s2, 'R', '3');
  forceHandTM(s2, 'p0', [TM('R', '5'), TM('R', '6')]);
  assert.ok(playTM(s2, 'p0', s2.hands.p0[0]).ok);
  assert.ok(s2.unoPending);
  assert.ok(!uno.apply(s2, 'p2', { t: 'catchUno' }).ok, 'partner cannot catch teammate');
  assert.ok(uno.apply(s2, 'p1', { t: 'catchUno' }).ok, 'opponent can catch');
});

t('teams: full bot games finish (4p and 6p)', () => {
  const actorTM = s2 => (s2.setupPass ? s2.setupPass.needed[0]
    : s2.pendingTag ? s2.pendingTag.from
    : s2.pendingExchange ? s2.pendingExchange.turn
    : s2.awaitingColor ? s2.awaitingColor
    : s2.seats[s2.turnIdx].id);
  for (const [n, skill] of [[4, 'pro'], [4, 'chill'], [6, 'pro']]) {
    const s = mkTM(n);
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 120000) {
      const id = actorTM(s);
      const mv = uno.botMove(s, id, skill);
      assert.ok(mv, 'bot move exists at ' + guard + ' (actor ' + id + ')');
      const r = uno.apply(s, id, mv);
      assert.ok(r.ok, 'move ' + guard + ' by ' + id + ': ' + r.error + ' mv=' + JSON.stringify(mv));
    }
    assert.strictEqual(s.phase, 'over', n + 'p teams game finished (moves=' + guard + ')');
    assert.ok(s.winner != null && s.roundPoints != null);
  }
});

/* ---------- DOS (original) + DOS Second Edition ---------- */

function mkD(variant, n) {
  const seats = [];
  for (let i = 0; i < n; i++) seats.push({ id: 'p' + i, name: 'P' + i });
  const s = uno.createGame({ variant, seats });
  s.turnIdx = 0; s.dir = 1;
  return s;
}
const fc = (color, value) => ({ uid: 'x' + Math.random().toString(36).slice(2, 9), color, value });
function setRow(s, cards) { s.centerRow = cards.map(c => ({ card: fc(c.color, c.value), played: [], matched: false })); }
function setPiles(s, tops) { s.piles = tops.map(c => [fc(c.color, c.value)]); s.discard = s.piles[0]; s.pileTopColor = [null, null]; }
function uidOf(s, seatId, color, value) {
  const c = s.hands[seatId].find(x => x.color === color && x.value === value);
  assert.ok(c, 'card in hand ' + color + '/' + value);
  return c.uid;
}
function dosMatch(s, seatId, uids, extra) { return uno.apply(s, seatId, Object.assign({ t: 'dosMatch', uids }, extra || {})); }
function botGameD(variant, skill) {
  const s = mkD(variant, 4);
  s.seats.forEach(x => { x.isBot = true; x.skill = skill; });
  let guard = 0;
  while (s.phase === 'playing' && guard++ < 6000) {
    let actor = s.dosDump ? s.dosDump.seat : s.seats[s.turnIdx].id;
    let a = null;
    if (s.unoPending && s.unoPending.seat === actor) a = { t: 'callUno' };
    else a = uno.botMove(s, actor, skill);
    if (!a) { actor = s.seats[s.turnIdx].id; a = uno.botMove(s, actor, skill); }
    assert.ok(a, 'bot produced an action');
    const r = uno.apply(s, actor, a);
    assert.ok(r.ok, 'bot action accepted: ' + JSON.stringify(a) + ' -> ' + r.error);
  }
  assert.strictEqual(s.phase, 'over', 'bot game finished (guard=' + guard + ')');
  assert.ok(s.winner != null && s.roundPoints != null);
  return s;
}

t('dos: deck has 108 cards with correct distribution', () => {
  const deck = uno.buildDeckDos();
  assert.strictEqual(deck.length, 108);
  const byVal = {}, byColVal = {};
  for (const c of deck) {
    byVal[c.value] = (byVal[c.value] || 0) + 1;
    if (c.color) byColVal[c.color + c.value] = (byColVal[c.color + c.value] || 0) + 1;
  }
  assert.strictEqual(byVal['1'], 12); assert.strictEqual(byVal['3'], 12); assert.strictEqual(byVal['6'], 8); assert.strictEqual(byVal['10'], 8);
  assert.strictEqual(byVal['WN'], 8); assert.strictEqual(byVal['WD'], 12);
  assert.ok(!byVal['2'], 'no printed 2s');
  assert.strictEqual(byColVal['R1'], 3); assert.strictEqual(byColVal['B10'], 2); assert.strictEqual(byColVal['GWN'], 2);
});

t('dos: setup deals 7 and starts a 2-card Center Row', () => {
  const s = mkD('dos', 4);
  for (const p of ['p0', 'p1', 'p2', 'p3']) assert.strictEqual(s.hands[p].length, 7);
  assert.strictEqual(s.centerRow.length, 2);
  assert.strictEqual(s.discard.length, 0);
});

t('dos: single match by number (any colour), turn continues', () => {
  const s = mkD('dos', 4);
  setRow(s, [{ color: 'R', value: '7' }, { color: 'B', value: '3' }]);
  forceHand(s, 'p0', [{ color: 'B', value: '7' }, { color: 'Y', value: '9' }]);
  const r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'B', '7')], { slot: 0 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 0, 'still p0 — multiple matches per turn');
  assert.ok(s.centerRow[0].matched);
  const bad = dosMatch(s, 'p0', [uidOf(s, 'p0', 'Y', '9')], { slot: 0 });
  assert.ok(!bad.ok, 'same slot twice in a turn rejected');
});

t('dos: double match adds up; wrong sums rejected', () => {
  const s = mkD('dos', 4);
  setRow(s, [{ color: 'G', value: '7' }, { color: 'B', value: '3' }]);
  forceHand(s, 'p0', [{ color: 'R', value: '3' }, { color: 'B', value: '4' }, { color: 'Y', value: '9' }]);
  const bad = dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', '3'), uidOf(s, 'p0', 'Y', '9')], { slot: 0 });
  assert.ok(!bad.ok, '3+9 does not match 7');
  const r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', '3'), uidOf(s, 'p0', 'B', '4')], { slot: 0 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p0.length, 1);
});

t('dos: Wild DOS counts as 2; Wild # is any number in its colour', () => {
  const s = mkD('dos', 4);
  setRow(s, [{ color: 'R', value: '7' }, { color: 'G', value: '9' }]);
  forceHand(s, 'p0', [{ color: null, value: 'WD' }, { color: 'B', value: '5' }, { color: 'Y', value: 'WN' }, { color: 'G', value: '4' }]);
  // WD(2) + 5 = 7 onto slot 0 (no colour bonus: 5 is blue, row red)
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', null, 'WD'), uidOf(s, 'p0', 'B', '5')], { slot: 0 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.dosTurn.bonusDumps, 0);
  // Wild # yellow designated 9 onto slot 1 (row green 9): number ok, colour bonus no
  r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'Y', 'WN')], { slot: 1 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.dosTurn.bonusDumps, 0);
});

t('dos: Single Colour Match earns a Center Row bonus card', () => {
  const s = mkD('dos', 4);
  setRow(s, [{ color: 'R', value: '7' }]);
  s.deck = [fc('Y', '9'), fc('Y', '9'), fc('Y', '9')];
  forceHand(s, 'p0', [{ color: 'R', value: '7' }, { color: 'B', value: '5' }, { color: 'G', value: '9' }]);
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', '7')], { slot: 0 });
  assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.ok(s.dosDump && s.dosDump.left === 1 && !s.dosDump.forced, 'bonus dump pending');
  assert.strictEqual(s.turnIdx, 0, 'turn not over until dump placed');
  r = uno.apply(s, 'p0', { t: 'passCard', uid: uidOf(s, 'p0', 'B', '5') });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 1, 'turn passed after dump');
  assert.ok(s.centerRow.some(x => x.card.value === '5' && x.card.color === 'B'), 'dumped card in row');
  assert.strictEqual(s.centerRow.length, 3, 'row refilled to 2, then bonus added');
});

t('dos: Double Colour Match makes everyone else draw 1, then bonus dump', () => {
  const s = mkD('dos', 4);
  setRow(s, [{ color: 'R', value: '7' }, { color: 'G', value: '9' }]);
  s.deck = [fc('Y', '9'), fc('Y', '9'), fc('Y', '9'), fc('Y', '10')];
  forceHand(s, 'p0', [{ color: 'R', value: '3' }, { color: 'R', value: '4' }, { color: 'G', value: '5' }, { color: 'B', value: '6' }]); // spare card: dump must not empty the hand
  forceHand(s, 'p1', [{ color: 'B', value: '1' }]);
  forceHand(s, 'p2', [{ color: 'B', value: '1' }, { color: 'B', value: '1' }]);
  forceHand(s, 'p3', [{ color: 'B', value: '1' }]);
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', '3'), uidOf(s, 'p0', 'R', '4')], { slot: 0 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.dosTurn.doubleDraws, 1);
  r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p1.length, 2, 'double colour: others drew 1 at turn end');
  assert.strictEqual(s.hands.p2.length, 3);
  assert.strictEqual(s.hands.p3.length, 2);
  assert.ok(s.dosDump && s.dosDump.left === 1);
  r = uno.apply(s, 'p0', { t: 'passCard', uid: uidOf(s, 'p0', 'G', '5') });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 1);
});

t('dos: draw then match in the same turn', () => {
  const s = mkD('dos', 4);
  setRow(s, [{ color: 'R', value: '7' }]);
  s.deck = [fc('Y', '9'), fc('Y', '9'), fc('R', '7')]; // drawn card (popped last) is R7
  forceHand(s, 'p0', [{ color: 'B', value: '9' }, { color: 'G', value: '8' }]);
  let r = uno.apply(s, 'p0', { t: 'draw' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p0.length, 3);
  const drawn = s.hands.p0.find(c => c.value === '7');
  assert.ok(drawn, 'drew the 7');
  r = dosMatch(s, 'p0', [drawn.uid], { slot: 0 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.dosTurn.bonusDumps, 1, 'R7 on R7 is a colour match');
});

t('dos: drawn and still cannot match -> forced Center Row dump', () => {
  const s = mkD('dos', 4);
  setRow(s, [{ color: 'R', value: '7' }, { color: 'G', value: '8' }]);
  s.deck = [fc('Y', '9')];
  forceHand(s, 'p0', [{ color: 'B', value: '3' }, { color: 'B', value: '3' }]);
  let r = uno.apply(s, 'p0', { t: 'draw' }); // draws Y9: singles 3/9, pairs 6/12 — nothing matches 7 or 8
  assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.ok(s.dosDump && s.dosDump.forced && s.dosDump.left === 1, 'forced dump pending');
  r = uno.apply(s, 'p0', { t: 'passCard', uid: uidOf(s, 'p0', 'B', '3') });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 1);
  assert.ok(s.centerRow.some(x => x.card.color === 'B' && x.card.value === '3' && x.played.length === 0), 'dumped card joined the row');
});

t('dos: ending turn with exactly 2 cards opens the DOS call; catch penalises', () => {
  const mkPair = () => {
    const s = mkD('dos', 4);
    setRow(s, [{ color: 'R', value: '7' }, { color: 'G', value: '8' }]);
    s.deck = [fc('Y', '9'), fc('Y', '9'), fc('Y', '9')];
    forceHand(s, 'p0', [{ color: 'B', value: '7' }, { color: 'R', value: '8' }, { color: 'Y', value: '9' }, { color: 'G', value: '10' }]);
    assert.ok(dosMatch(s, 'p0', [uidOf(s, 'p0', 'B', '7')], { slot: 0 }).ok);
    assert.ok(dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', '8')], { slot: 1 }).ok);
    assert.ok(uno.apply(s, 'p0', { t: 'pass' }).ok);
    return s;
  };
  let s = mkPair();
  assert.strictEqual(s.hands.p0.length, 2);
  assert.ok(s.unoPending && s.unoPending.seat === 'p0', 'DOS call window open');
  const rc = uno.apply(s, 'p1', { t: 'catchUno' });
  assert.ok(rc.ok, rc.error);
  assert.strictEqual(s.hands.p0.length, 4, 'caught: draws 2 penalty cards');
  s = mkPair();
  const ro = uno.apply(s, 'p0', { t: 'callUno' });
  assert.ok(ro.ok, ro.error);
  assert.strictEqual(s.unoPending, null);
  assert.strictEqual(s.hands.p0.length, 2);
});

t('dos: going out scores opponents cards to 200', () => {
  const s = mkD('dos', 4);
  setRow(s, [{ color: 'R', value: '7' }, { color: 'B', value: '3' }]);
  s.deck = [fc('Y', '9'), fc('Y', '9')];
  s.scores.p0 = 190;
  forceHand(s, 'p0', [{ color: 'B', value: '7' }]);
  forceHand(s, 'p1', [{ color: 'R', value: '10' }, { color: 'R', value: 'WN' }]); // 10 + 40
  forceHand(s, 'p2', [{ color: null, value: 'WD' }]); // 20
  forceHand(s, 'p3', [{ color: 'B', value: '3' }]); // 3
  const r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'B', '7')], { slot: 0 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.roundPoints, 73);
  assert.strictEqual(s.matchWinner, 'p0', '190 + 73 reaches 200');
});

t('dos2: deck has 112 cards with correct distribution', () => {
  const deck = uno.buildDeckDos2();
  assert.strictEqual(deck.length, 112);
  const byVal = {};
  for (const c of deck) byVal[c.value] = (byVal[c.value] || 0) + 1;
  assert.strictEqual(byVal['1'], 12); assert.strictEqual(byVal['3'], 12); assert.strictEqual(byVal['4'], 12);
  assert.strictEqual(byVal['5'], 8); assert.strictEqual(byVal['8'], 4); assert.strictEqual(byVal['10'], 4);
  assert.strictEqual(byVal['S'], 8); assert.strictEqual(byVal['R'], 8); assert.strictEqual(byVal['D2'], 8);
  assert.strictEqual(byVal['WD'], 12); assert.strictEqual(byVal['WPT'], 4);
  assert.ok(!byVal['2'] && !byVal['W4'], 'no printed 2s or wild draw fours');
});

t('dos2: setup deals 7 onto two non-action piles', () => {
  const s = mkD('dos2', 4);
  for (const p of ['p0', 'p1', 'p2', 'p3']) assert.strictEqual(s.hands[p].length, 7);
  assert.strictEqual(s.piles.length, 2);
  for (const pl of s.piles) assert.ok(!['S', 'R', 'D2', 'WPT'].includes(pl[0].value), 'no action starter');
});

t('dos2: single matches by colour/number/symbol; multi-play turn', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: 'R', value: '7' }, { color: 'B', value: 'S' }]);
  forceHand(s, 'p0', [{ color: 'G', value: '7' }, { color: 'G', value: 'S' }, { color: 'Y', value: '5' }]);
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'G', '7')], { pile: 0 }); // number match
  assert.ok(r.ok, r.error);
  r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'G', 'S')], { pile: 1 }); // symbol match
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 0, 'still p0 after two plays');
  r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'Y', '5')], { pile: 0 });
  assert.ok(!r.ok, 'no match rejected');
  r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 2, 'the played Skip stacks — p1 is skipped');
});

t('dos2: same-colour pair adds up; mixed colours rejected; Wild DOS fills in', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: 'R', value: '7' }, { color: 'G', value: '9' }]);
  forceHand(s, 'p0', [{ color: 'R', value: '3' }, { color: 'B', value: '4' }, { color: 'R', value: '4' }]);
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', '3'), uidOf(s, 'p0', 'B', '4')], { pile: 0 });
  assert.ok(!r.ok, 'mixed colours cannot pair');
  r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', '3'), uidOf(s, 'p0', 'R', '4')], { pile: 0 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.piles[0][s.piles[0].length - 1].value, '4', 'pair top is second card');
  // Wild DOS as the 2 in a pair onto G9: 7 + WD
  forceHand(s, 'p0', [{ color: 'B', value: '7' }, { color: null, value: 'WD' }, { color: 'Y', value: '9' }]);
  s.turnIdx = 0;
  r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'B', '7'), uidOf(s, 'p0', null, 'WD')], { pile: 1 });
  assert.ok(r.ok, r.error);
  const top = s.piles[1][s.piles[1].length - 1];
  assert.strictEqual(top.value, 'WD', 'Wild DOS ends on top of the pair');
  assert.strictEqual(s.pileTopColor[1], 'B', 'Wild DOS takes the partner colour');
});

t('dos2: Wild DOS single plays only on a Wild DOS, chooses colour', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: null, value: 'WD' }, { color: 'R', value: '7' }]);
  s.pileTopColor[0] = 'R';
  forceHand(s, 'p0', [{ color: null, value: 'WD' }, { color: 'G', value: '5' }]);
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', null, 'WD')], { pile: 1, color: 'G' });
  assert.ok(!r.ok, 'Wild DOS cannot go on a number pile');
  r = dosMatch(s, 'p0', [uidOf(s, 'p0', null, 'WD')], { pile: 0, color: 'G' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.pileTopColor[0], 'G');
});

t('dos2: Draw Two + Skip stack onto the next player', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: 'R', value: '7' }, { color: 'B', value: '3' }]);
  forceHand(s, 'p0', [{ color: 'R', value: 'D2' }, { color: 'B', value: 'S' }, { color: 'Y', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'G', value: '1' }]);
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', 'D2')], { pile: 0 });
  assert.ok(r.ok, r.error);
  r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'B', 'S')], { pile: 1 });
  assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p1.length, 3, 'next player drew 2');
  assert.strictEqual(s.turnIdx, 2, 'next player skipped — p2 to act');
});

t('dos2: Wild Play Two — next player who can play 2 must', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: 'R', value: '7' }, { color: 'B', value: '3' }]);
  forceHand(s, 'p0', [{ color: null, value: 'WPT' }, { color: 'Y', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'R', value: '5' }, { color: 'B', value: '3' }, { color: 'G', value: '9' }]);
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', null, 'WPT')], { pile: 0, color: 'R' });
  assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 1);
  assert.ok(s.dos2Must && s.dos2Must.seat === 'p1', 'must-play-2 active for p1');
  r = uno.apply(s, 'p1', { t: 'draw' });
  assert.ok(!r.ok, 'no drawing during must-play-2');
  r = dosMatch(s, 'p1', [uidOf(s, 'p1', 'R', '5')], { pile: 0 });
  assert.ok(r.ok, r.error);
  r = dosMatch(s, 'p1', [uidOf(s, 'p1', 'B', '3')], { pile: 1 });
  assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p1', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.turnIdx, 2);
  assert.ok(!s.dos2Must, 'must-play-2 satisfied and cleared');
});

t('dos2: Wild Play Two — cannot play 2 means draw 2 and lose turn', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: 'R', value: '7' }, { color: 'B', value: '3' }]);
  s.deck = [fc('Y', '9'), fc('Y', '9'), fc('Y', '9'), fc('Y', '9')];
  forceHand(s, 'p0', [{ color: null, value: 'WPT' }, { color: 'Y', value: '9' }]);
  forceHand(s, 'p1', [{ color: 'G', value: '9' }]); // no matches at all
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', null, 'WPT')], { pile: 0, color: 'R' });
  assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p1.length, 3, 'p1 drew 2 penalty cards (1 + 2)');
  assert.strictEqual(s.turnIdx, 2, 'p1 lost the turn');
  assert.ok(!s.dos2Must);
});

t('dos2: Wild Play Two dead-end — played cards come back, penalty applies', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: 'R', value: '7' }, { color: 'B', value: '3' }]);
  s.deck = [fc('Y', '10'), fc('Y', '10'), fc('Y', '10'), fc('Y', '10')];
  forceHand(s, 'p0', [{ color: null, value: 'WPT' }, { color: 'Y', value: '9' }]);
  // p1 CAN reach 2 (R3 onto pile1 when it is red WPT, then G7 onto pile0) —
  // but playing R3 onto pile0 first dead-ends with 1 play.
  forceHand(s, 'p1', [{ color: 'G', value: '7' }, { color: 'R', value: '3' }, { color: 'Y', value: '9' }]);
  let r = dosMatch(s, 'p0', [uidOf(s, 'p0', null, 'WPT')], { pile: 1, color: 'R' });
  assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p0', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.ok(s.dos2Must && s.dos2Must.seat === 'p1', 'a 2-play line exists, so must-play is on');
  r = dosMatch(s, 'p1', [uidOf(s, 'p1', 'R', '3')], { pile: 0 }); // legal, but dead-ends
  assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p1', { t: 'pass' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p1.length, 5, 'R3 returned + 2 penalty = 5 cards');
  assert.ok(s.hands.p1.some(c => c.value === '3' && c.color === 'R'), 'played card came back');
  assert.strictEqual(s.piles[0][s.piles[0].length - 1].value, '7', 'pile 0 restored');
  assert.strictEqual(s.piles[1][s.piles[1].length - 1].value, 'WPT', 'pile 1 restored');
  assert.strictEqual(s.turnIdx, 2, 'p1 lost the turn');
});

t('dos2: DOS call at 2 or fewer; catch penalises', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: 'R', value: '7' }, { color: 'B', value: '3' }]);
  forceHand(s, 'p0', [{ color: 'R', value: '7' }, { color: 'B', value: '3' }, { color: 'G', value: '9' }]);
  assert.ok(dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', '7')], { pile: 0 }).ok);
  assert.ok(dosMatch(s, 'p0', [uidOf(s, 'p0', 'B', '3')], { pile: 1 }).ok);
  assert.ok(s.unoPending && s.unoPending.seat === 'p0', 'pending at 1 card (2 or fewer)');
  assert.ok(uno.apply(s, 'p0', { t: 'pass' }).ok);
  assert.ok(s.unoPending && s.unoPending.seat === 'p0', 'still open after Done');
  const rc = uno.apply(s, 'p1', { t: 'catchUno' });
  assert.ok(rc.ok, rc.error);
  assert.strictEqual(s.hands.p0.length, 3, 'caught: 1 + 2 penalty');
});

t('dos2: going out still makes stacked Draw Two draw before scoring', () => {
  const s = mkD('dos2', 4);
  setPiles(s, [{ color: 'R', value: '7' }, { color: 'B', value: '3' }]);
  s.deck = [fc('R', '10'), fc('R', '10')]; // p1 will draw these two (20 pts)
  s.scores.p0 = 490;
  forceHand(s, 'p0', [{ color: 'R', value: 'D2' }]);
  forceHand(s, 'p1', [{ color: 'B', value: '3' }]); // 3
  forceHand(s, 'p2', []);
  forceHand(s, 'p3', []);
  const r = dosMatch(s, 'p0', [uidOf(s, 'p0', 'R', 'D2')], { pile: 0 });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.hands.p1.length, 3, 'stacked draw applied before scoring');
  assert.strictEqual(s.roundPoints, 23, '3 + 10 + 10');
  assert.strictEqual(s.matchWinner, 'p0', '490 + 23 reaches 500');
});

t('dos/dos2: full bot games finish (4p pro and chill)', () => {
  botGameD('dos', 'pro'); botGameD('dos', 'chill');
  botGameD('dos2', 'pro'); botGameD('dos2', 'chill');
});


/* ---------- UNO Attack + UNO Spin (original + 2025) ---------- */

function mkA(variant, n) {
  for (let tries = 0; tries < 300; tries++) {
    const seats = [];
    for (let i = 0; i < (n || 4); i++) seats.push({ id: 'p' + i, name: 'P' + i });
    const s = uno.createGame({ variant, seats });
    if (s.phase === 'playing' && !s.awaitingColor && !s.pendingHit && !s.pendingAttack && !s.pendingAttackStarter) {
      s.turnIdx = 0; s.dir = 1;
      return s;
    }
  }
  throw new Error('mkA: could not deal a plain start');
}
const cardA = (color, value, extra) => Object.assign({ uid: 'y' + Math.random().toString(36).slice(2, 9), color, value }, extra || {});
function setTop(s, color, value) {
  s.discard = [cardA(color, value)];
  s.currentColor = color;
  s.currentValue = value;
}
function spinShoutActor(s) {
  const c = s.seats.find(x => x.id !== s.pendingShout.byId && s.hands[x.id].length > 0);
  return (c || s.seats[0]).id;
}
function botGameAS(variant, skill) {
  const s = mkA(variant, 4);
  s.seats.forEach(x => { x.isBot = true; x.skill = skill; });
  let guard = 0;
  while (s.phase === 'playing' && guard++ < 8000) {
    let actor = s.pendingHit ? s.pendingHit.target
      : s.pendingAttack ? s.pendingAttack.byId
      : s.pendingTour ? s.pendingTour.current
      : s.pendingSpinChoice ? s.pendingSpinChoice.seatId
      : s.pendingShout ? spinShoutActor(s)
      : s.pendingChallenge ? s.pendingChallenge.target
      : s.awaitingColor ? s.awaitingColor
      : s.seats[s.turnIdx].id;
    if (s.unoPending && !s.pendingHit && !s.pendingAttack && !s.pendingChallenge) {
      const us = s.seats.find(x => x.id === s.unoPending.seat);
      if (us && us.isBot) actor = us.id; // mirror server currentSeat routing
    }
    let a = uno.botMove(s, actor, skill);
    if (!a) { actor = s.seats[s.turnIdx].id; a = uno.botMove(s, actor, skill); }
    assert.ok(a, 'bot produced an action');
    const r = uno.apply(s, actor, a);
    assert.ok(r.ok, 'bot action accepted: ' + JSON.stringify(a) + ' by ' + actor + ' -> ' + r.error);
  }
  assert.strictEqual(s.phase, 'over', 'bot game finished (guard=' + guard + ')');
  assert.ok(s.winner != null && s.roundPoints != null);
  return s;
}

t('attack: deck has 112 cards with Hit/Discard All/WAA distribution', () => {
  const deck = uno.buildDeckAttack();
  assert.strictEqual(deck.length, 112);
  const byVal = {}, byColVal = {};
  for (const c of deck) { byVal[c.value] = (byVal[c.value] || 0) + 1; if (c.color) byColVal[c.color + c.value] = (byColVal[c.color + c.value] || 0) + 1; }
  assert.strictEqual(byVal['H1'], 4); assert.strictEqual(byVal['H2'], 8); assert.strictEqual(byVal['DA'], 8);
  assert.strictEqual(byVal['W'], 4); assert.strictEqual(byVal['WAA'], 4);
  assert.strictEqual(byColVal['RH2'], 2); assert.strictEqual(byColVal['GH1'], 1); assert.strictEqual(byColVal['BDA'], 2);
  assert.strictEqual(byColVal['R5'], 2); assert.strictEqual(byVal['R'], 4); assert.strictEqual(byVal['S'], 8);
  assert.ok(!byVal['0'] && !byVal['D2'] && !byVal['W4'], 'no 0s, Draw Twos or WD4s in Attack');
});

t('attack: Hit 2 makes the next player press twice, then play passes on', () => {
  const s = mkA('attack');
  setTop(s, 'R', '5');
  s.deck = Array.from({ length: 30 }, () => cardA('G', '3'));
  s.hands.p0 = [cardA('R', 'H2'), cardA('Y', '9')];
  s.hands.p1 = [cardA('B', '4'), cardA('B', '6')];
  s.hands.p2 = [cardA('G', '2')];
  s.hands.p3 = [cardA('G', '8')];
  let r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.ok(s.pendingHit && s.pendingHit.target === 'p1' && s.pendingHit.pressesLeft === 2, 'p1 owes 2 presses');
  r = uno.apply(s, 'p1', { t: 'attackPress' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.pendingHit.pressesLeft, 1, 'one press left');
  r = uno.apply(s, 'p1', { t: 'attackPress' });
  assert.ok(r.ok, r.error);
  assert.ok(!s.pendingHit, 'hit resolved');
  assert.strictEqual(s.seats[s.turnIdx].id, 'p2', 'plain hit: play moves past the victim');
});

t('attack: Mega Hit deflection stacks presses onto the next player', () => {
  const s = mkA('attack');
  setTop(s, 'R', '5');
  s.deck = Array.from({ length: 40 }, () => cardA('G', '3'));
  s.hands.p0 = [cardA('R', 'H1'), cardA('Y', '9')];
  s.hands.p1 = [cardA('B', 'H2'), cardA('B', '6')];
  s.hands.p2 = [cardA('G', '2'), cardA('G', '7')];
  s.hands.p3 = [cardA('G', '8')];
  let r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.ok(s.pendingHit && s.pendingHit.presses === 1 && s.pendingHit.target === 'p1');
  // p1 deflects with Hit 2 (any colour) — stack grows to 3 on p2
  r = play(s, 'p1', s.hands.p1[0].uid);
  assert.ok(r.ok, r.error);
  assert.ok(s.pendingHit && s.pendingHit.presses === 3 && s.pendingHit.pressesLeft === 3 && s.pendingHit.target === 'p2', 'stack of 3 aimed at p2');
  assert.strictEqual(s.currentColor, 'B', 'deflect card colour sets the pile');
  for (let i = 0; i < 3; i++) { r = uno.apply(s, 'p2', { t: 'attackPress' }); assert.ok(r.ok, r.error); }
  assert.ok(!s.pendingHit);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1', 'sheet: play continues after the first Hit player (p0)');
});

t('attack: Wild Attack-Attack lets the player pick any victim', () => {
  const s = mkA('attack');
  setTop(s, 'R', '5');
  s.deck = Array.from({ length: 30 }, () => cardA('G', '3'));
  s.hands.p0 = [cardA(null, 'WAA'), cardA('Y', '9')];
  s.hands.p1 = [cardA('B', '4')];
  s.hands.p2 = [cardA('G', '2')];
  s.hands.p3 = [cardA('G', '8')];
  let r = play(s, 'p0', s.hands.p0[0].uid, 'G');
  assert.ok(r.ok, r.error);
  assert.ok(s.pendingAttack && s.pendingAttack.byId === 'p0', 'victim pick pending');
  r = uno.apply(s, 'p0', { t: 'attackPick', target: 'p2' });
  assert.ok(r.ok, r.error);
  assert.ok(s.pendingHit && s.pendingHit.target === 'p2' && s.pendingHit.presses === 2);
  r = uno.apply(s, 'p2', { t: 'attackPress' }); assert.ok(r.ok, r.error);
  r = uno.apply(s, 'p2', { t: 'attackPress' }); assert.ok(r.ok, r.error);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p3', 'play continues after the victim');
});

t('attack: Discard All sheds every other card of its colour', () => {
  const s = mkA('attack');
  setTop(s, 'R', '5');
  s.deck = Array.from({ length: 20 }, () => cardA('G', '3'));
  s.hands.p0 = [cardA('R', 'DA'), cardA('R', '3'), cardA('R', '9'), cardA('B', '4')];
  const before = s.discard.length;
  const r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.hands.p0.length, 1, 'only the blue card remains');
  assert.strictEqual(s.hands.p0[0].color, 'B');
  assert.strictEqual(s.discard.length, before + 3, 'DA + 2 shed reds on the pile');
});

t('attack: launcher draw when nothing matches; going out waits for presses', () => {
  const s = mkA('attack');
  setTop(s, 'R', '5');
  s.deck = Array.from({ length: 30 }, () => cardA('G', '3'));
  s.hands.p0 = [cardA('B', '4')];
  s.hands.p1 = [cardA('B', '6')];
  s.hands.p2 = [cardA('G', '2')];
  s.hands.p3 = [cardA('G', '8')];
  let r = uno.apply(s, 'p0', { t: 'attackDraw' });
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1', 'launcher press ends the turn');

  const s2 = mkA('attack');
  setTop(s2, 'R', '5');
  s2.deck = Array.from({ length: 30 }, () => cardA('G', '3'));
  s2.hands.p0 = [cardA('R', 'H2')];
  s2.hands.p1 = [cardA('B', '6')];
  s2.hands.p2 = [cardA('G', '2')];
  s2.hands.p3 = [cardA('G', '8')];
  r = play(s2, 'p0', s2.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s2.phase, 'playing', 'round waits while the victim presses');
  r = uno.apply(s2, 'p1', { t: 'attackPress' }); assert.ok(r.ok, r.error);
  r = uno.apply(s2, 'p1', { t: 'attackPress' }); assert.ok(r.ok, r.error);
  assert.strictEqual(s2.phase, 'over', 'round ends after the presses');
  assert.strictEqual(s2.seats[s2.winner].id, 'p0', 'winner is a seat index');
});

t('attack: scoring values (Hit 2 = 40, Discard All = 30, WAA = 50)', () => {
  const s = mkA('attack');
  setTop(s, 'R', '5');
  s.deck = Array.from({ length: 10 }, () => cardA('G', '3'));
  s.hands.p0 = [cardA('R', 'DA')]; // goes out by discarding all reds (none left)
  s.hands.p1 = [cardA('B', 'H2'), cardA('B', '5')]; // 40 + 5
  s.hands.p2 = [cardA(null, 'WAA')]; // 50
  s.hands.p3 = [cardA('G', 'DA')]; // 30
  const r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.roundPoints, 125, '45 + 50 + 30');
});

t('spin: original deck has 20 Spin cards and 32 Star cards', () => {
  const deck = uno.buildDeckSpinOrig();
  assert.strictEqual(deck.length, 108);
  assert.strictEqual(deck.filter(c => c.spin).length, 20, 'one spin copy of 1-5 per colour');
  assert.strictEqual(deck.filter(c => c.star).length, 32, 'every 6-9 is a Star');
  const deck2 = uno.buildDeckSpin2();
  assert.strictEqual(deck2.length, 108);
  assert.strictEqual(deck2.filter(c => c.spin).length, 24, '2025: 20 numbered + 4 Wilds spin');
});

t('spin: playing a Spin card makes the NEXT player spin', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const s = mkA('spin');
    setTop(s, 'R', '5');
    s.deck = Array.from({ length: 60 }, () => cardA('B', '7'));
    s.hands.p0 = [cardA('R', '3', { spin: true }), cardA('Y', '9')];
    s.hands.p1 = [cardA('B', '4'), cardA('B', '4'), cardA('G', '6')];
    s.hands.p2 = [cardA('G', '2')];
    s.hands.p3 = [cardA('G', '8')];
    const r = play(s, 'p0', s.hands.p0[0].uid);
    assert.ok(r.ok, r.error);
    assert.ok(s.spinSegment, 'wheel rolled');
    assert.strictEqual(s.spinSegment.byId, 'p1', 'next player spins (segment=' + s.spinSegment.type + ')');
    seen.add(s.spinSegment.type);
    // resolve whatever choice is pending so the game state stays sane
    if (s.pendingSpinChoice && s.pendingSpinChoice.type === 'discardNumber') {
      const rr = uno.apply(s, 'p1', { t: 'spinChoice', number: '4' }); assert.ok(rr.ok, rr.error);
    } else if (s.pendingSpinChoice && s.pendingSpinChoice.type === 'discardColor') {
      const rr = uno.apply(s, 'p1', { t: 'spinChoice', color: 'B' }); assert.ok(rr.ok, rr.error);
    } else if (s.pendingTour) {
      const rr = uno.apply(s, 'p1', { t: 'spinChoice', target: 'p2' }); assert.ok(rr.ok, rr.error);
    } else if (s.pendingShout) {
      let rr = uno.apply(s, 'p2', { t: 'shout' }); assert.ok(rr.ok, rr.error);
      rr = uno.apply(s, 'p2', { t: 'spinChoice', uid: s.hands.p2[0].uid }); assert.ok(rr.ok, rr.error);
    }
  }
  assert.ok(seen.size >= 3, 'several wheel segments seen: ' + [...seen].join(','));
});

t('spin2: the player who plays a Spin card spins right away', () => {
  const s = mkA('spin2');
  setTop(s, 'R', '5');
  s.deck = Array.from({ length: 60 }, () => cardA('B', '7'));
  s.hands.p0 = [cardA('R', '3', { spin: true }), cardA('Y', '9')];
  s.hands.p1 = [cardA('B', '4')];
  s.hands.p2 = [cardA('G', '2')];
  s.hands.p3 = [cardA('G', '8')];
  const r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.ok(s.spinSegment, 'wheel rolled');
  assert.strictEqual(s.spinSegment.byId, 'p0', 'the player who played the card spins');
});

t('spin/spin2: Wild Draw Four needs no colour-matching card in hand', () => {
  for (const v of ['spin', 'spin2']) {
    const s = mkA(v);
    setTop(s, 'R', '5');
    s.deck = Array.from({ length: 60 }, () => cardA('B', '7'));
    s.hands.p0 = [cardA('R', '2'), cardA(null, 'W4'), cardA('Y', '9')];
    s.hands.p1 = [cardA('B', '4')];
    let playable = uno.playableCards(s, 'p0');
    assert.ok(!playable.some(c => c.value === 'W4'), v + ': WD4 blocked while holding red');
    let r = play(s, 'p0', s.hands.p0.find(c => c.value === 'W4').uid, 'B');
    assert.ok(!r.ok, v + ': WD4 play rejected');
    s.hands.p0 = [cardA(null, 'W4'), cardA('Y', '9')];
    playable = uno.playableCards(s, 'p0');
    assert.ok(playable.some(c => c.value === 'W4'), v + ': WD4 legal with no red card');
    r = play(s, 'p0', s.hands.p0[0].uid, 'B');
    assert.ok(r.ok, v + ': ' + r.error);
    if (v === 'spin') {
      assert.ok(!s.pendingChallenge, 'original Spin WD4 has no challenge');
      assert.strictEqual(s.hands.p1.length, 5, 'next player drew 4');
    } else {
      assert.ok(s.pendingChallenge && s.pendingChallenge.target === 'p1', '2025 WD4 opens the challenge');
    }
  }
});

t('spin/spin2: drawing a WD4 the hand blocks does not lock the turn onto it', () => {
  for (const v of ['spin', 'spin2']) {
    const s = mkA(v);
    setTop(s, 'R', '5');
    s.deck = [cardA(null, 'W4')];
    // two WD4s block each other (colourless cards count as blockers), so
    // nothing is playable and the bot draws — landing a third WD4
    s.hands.p0 = [cardA(null, 'W4'), cardA(null, 'W4'), cardA('B', '7')];
    s.hands.p1 = [cardA('B', '4'), cardA('B', '6')];
    s.turnIdx = 0; s.dir = 1;
    assert.strictEqual(uno.playableCards(s, 'p0').length, 0, v + ': mutual WD4 block leaves nothing playable');
    const r = uno.apply(s, 'p0', { t: 'draw' });
    assert.ok(r.ok, v + ': ' + r.error);
    assert.strictEqual(s.drawnUid, null, v + ': blocked drawn WD4 is not locked in');
    assert.strictEqual(s.seats[s.turnIdx].id, 'p1', v + ': turn passes when the drawn WD4 cannot be played');
    assert.strictEqual(s.hands.p0.filter(c => c.value === 'W4').length, 3, v + ': drawn WD4 stays in hand');
  }
});

t('spin2: wheel 2x means two cards per turn', () => {
  const s = mkA('spin2');
  setTop(s, 'R', '5');
  s.deck = Array.from({ length: 60 }, () => cardA('B', '7'));
  s.spin2x = true;
  s.spinPlays = 0;
  s.hands.p0 = [cardA('R', '7'), cardA('R', '8'), cardA('Y', '9')];
  s.hands.p1 = [cardA('B', '4')];
  s.hands.p2 = [cardA('G', '2')];
  s.hands.p3 = [cardA('G', '8')];
  let r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p0', 'still p0 — second card due');
  assert.strictEqual(s.spinPlays, 1);
  r = play(s, 'p0', s.hands.p0[0].uid);
  assert.ok(r.ok, r.error);
  assert.strictEqual(s.seats[s.turnIdx].id, 'p1', 'turn finally passes');
  assert.strictEqual(s.spinPlays, 0);
});

t('attack/spin/spin2: full bot games finish (pro and chill)', () => {
  botGameAS('attack', 'pro'); botGameAS('attack', 'chill');
  botGameAS('spin', 'pro'); botGameAS('spin', 'chill');
  botGameAS('spin2', 'pro'); botGameAS('spin2', 'chill');
});



console.log(passed + ' uno tests passed' + (process.exitCode ? ' — WITH FAILURES' : ''));
