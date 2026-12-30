'use strict';
/* ============================================================
 * Perfect Games — UNO engine (Classic + Flip variants, pure logic, no I/O)
 * - 108-card deck: 4 colors x (0, 1-9 x2, Skip x2, Reverse x2,
 *   Draw Two x2) + 4 Wild + 4 Wild Draw Four
 * - Match color, value or play a Wild; draw when you can't play;
 *   after drawing you may play the drawn card (only it)
 * - Skip / Reverse / Draw Two / Wild Draw Four effects
 * - Reverse with 2 players acts as Skip; auto "UNO!" call
 * - Discard pile reshuffles into the deck when it runs out
 * - Variant 'nomercy' (UNO Show 'Em No Mercy, 168 cards): draw stacking,
 *   Mercy Rule elimination at 25 cards, 7-Swap, 0-Pass, Discard All,
 *   Skip Everyone, Wild Reverse Draw 4 / Wild Draw 6 / Wild Draw 10 /
 *   Wild Color Roulette; draw until you can play, then must play it;
 *   first to 1000 points wins the match
 * - Variant 'allwild' (UNO All Wild!, 112 cards): EVERY card is wild —
 *   no colours or numbers, play any card any time. 54 plain Wild plus
 *   Wild Reverse/Skip/Skip Two/Draw Two/Draw Four/Targeted Draw Two/
 *   Forced Swap; voluntary draw instead of playing; first to 500.
 * - Variant 'flex' (UNO Flex, 104 playable cards + Power Cards): flex
 *   cards have a regular side and a stronger flex side usable only while
 *   your Power Card is green; flexing flips it red. Flip-icon number
 *   cards and Wild All Flip flip Power Cards; all-red resets everyone.
 *   Flex number cards carry a second (flex) colour; play continues on
 *   the regular (centre-oval) colour. First to 500.
 * - Variant 'teams' (UNO Teams, 112 cards): teams of 2 (partners sit
 *   opposite). Setup pass, Passing Symbol exchanges, Wild Team Play
 *   (jump to partner), Wild Team Draw Four (both opponents draw 2),
 *   going-out/tagging-in half-hand transfers. First team to 500.
 * - Variant 'dos' (DOS, 108 cards, Mattel FRM36): a growing Center Row;
 *   match by NUMBER (single) or two cards that ADD UP (double); colour-
 *   match bonuses add a card to the row (double also makes everyone
 *   else draw 1); Wild DOS = 2 of any colour, Wild # = any number 1-10.
 *   Call DOS at exactly 2 cards. First to 200.
 * - Variant 'attack' (UNO Attack, 112 cards, Mattel GNL02): the draw pile
 *   lives in a motorized launcher — drawing means hitting its button and
 *   taking however many cards shoot out (may be none); launched cards may
 *   not be played. Hit 1 / Hit 2 cards make the next player press the
 *   button; defenders can deflect with any Hit card (Mega Hit stacks);
 *   Wild Attack-Attack picks any victim; Discard All sheds a whole colour.
 *   Caught without calling UNO -> hit the launcher twice. First to 500.
 * - Variant 'spin' (UNO Spin original, 108 cards, Mattel N8367): classic
 *   UNO deck with swirl Spin cards (numbers 1-5, one copy per colour) and
 *   Star cards (6-9). Playing a Spin card makes the NEXT player spin the
 *   wheel instead of taking a turn (Almost UNO, Discard Number/Colour,
 *   Draw Star, Show Hand, World Tour trades, Draw 2, shout segments).
 * - Variant 'spin2' (UNO Spin 2025, 108 cards, Mattel JGR00): Spin cards
 *   are numbers 1-5 plus the Wilds; the player who played one spins the
 *   wheel right away (Colour Draw, Wild Colour Draw, Colour Discard to
 *   the pile bottom, Swap Hands, 2x double plays). WD4 challenge applies.
 * - Variant 'dos2' (DOS Second Edition, 112 cards, Mattel HNN01): two
 *   fixed discard piles, UNO-style matching (colour/number/symbol),
 *   multiple plays per turn, action effects stack onto the next player,
 *   all 2s are Wild DOS, Wild Play Two forces playing 2 cards. Call DOS
 *   at 2 or fewer cards. First to 500.
 * ============================================================ */

const COLORS = ['R', 'Y', 'G', 'B'];
const COLOR_HEX = ['#e63946', '#f4a300', '#2a9d4c', '#2f6fdb'];
const COLOR_NAMES = ['Red', 'Yellow', 'Green', 'Blue'];
const VALUE_LABEL = {
  '0': '0', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  'S': 'SKIP', 'R': 'REV', 'D2': '+2', 'W': 'WILD', 'W4': '+4',
  'D1': '+1', 'D5': '+5', 'F': 'FLIP', 'SE': 'SKIP ALL', 'W2': 'WILD +2', 'WDC': 'WILD DRAW',
  'D4': '+4', 'DA': 'ALL', 'WR4': 'REV +4', 'WD6': '+6', 'WD10': '+10', 'WCR': 'ROULETTE',
  'WS2': 'SKIP 2', 'WTD2': 'TARGET +2', 'WFS': 'SWAP',
  'FS': 'FLEX SKIP', 'FR': 'FLEX REV', 'FD2': 'FLEX +2',
  'FWT': 'FLEX WILD TARGET', 'FWA': 'FLEX WILD ALL DRAW', 'FW4': 'FLEX WILD +4', 'WAF': 'WILD ALL FLIP',
  'WTP': 'TEAM PLAY', 'WTDF': 'TEAM DRAW 4',
  'WD': 'WILD DOS', 'WPT': 'PLAY TWO', 'WN': 'WILD #',
  'H1': 'HIT 1', 'H2': 'HIT 2', 'WAA': 'ATTACK-ATTACK',
};
const VALUE_SYM = {
  'S': '⊘', 'R': '⟲', 'D2': '+2', 'W': '★', 'W4': '+4',
  'D1': '+1', 'D5': '+5', 'F': '⇄', 'SE': '⊘', 'W2': '+2', 'WDC': '★',
  'D4': '+4', 'DA': '⇓', 'WR4': '⟲', 'WD6': '+6', 'WD10': '+10', 'WCR': '◎',
  'WS2': '⊘2', 'WTD2': '+2', 'WFS': '⇄',
  'FS': '⊘', 'FR': '⟲', 'FD2': '+2', 'FWT': '+2', 'FWA': '+2', 'FW4': '+4', 'WAF': '⇄',
  'WTP': '⇄', 'WTDF': '+4',
  'WD': '2', 'WPT': '★', 'WN': '#',
  'H1': '1', 'H2': '2', 'WAA': '★',
};
/* UNO Flip! dark-side colours + light->dark physical pairing rotation */
const FLIP_DARK_COLORS = ['P', 'T', 'O', 'U'];
const FLIP_DARK_NAMES = { P: 'Pink', T: 'Teal', O: 'Orange', U: 'Purple' };
const FLIP_PAIR = { R: 'P', Y: 'T', G: 'O', B: 'U' };
const colorName = code => COLOR_NAMES[COLORS.indexOf(code)] || FLIP_DARK_NAMES[code] || code;

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let uidCounter = 1;
const nextUid = () => 'u' + (uidCounter++);

function buildDeck() {
  const deck = [];
  for (const c of COLORS) {
    deck.push({ uid: nextUid(), color: c, value: '0' });
    for (let i = 1; i <= 9; i++) {
      deck.push({ uid: nextUid(), color: c, value: String(i) });
      deck.push({ uid: nextUid(), color: c, value: String(i) });
    }
    for (const v of ['S', 'R', 'D2']) {
      deck.push({ uid: nextUid(), color: c, value: v });
      deck.push({ uid: nextUid(), color: c, value: v });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ uid: nextUid(), color: null, value: 'W' });
    deck.push({ uid: nextUid(), color: null, value: 'W4' });
  }
  return deck;
}

/* UNO Flip! deck: 112 physical double-sided cards. Each card has a
   light face and a dark face (official face counts per side):
   light 72 numbers 1-9 (R/Y/G/B) + Skip/Reverse/Draw One/Flip x8 each
   + 4 Wild + 4 Wild Draw Two; dark 72 numbers 1-9 (P/T/O/U) +
   Skip Everyone/Reverse/Draw Five/Flip x8 each + 4 Wild + 4 Wild Draw Color. */
function buildDeckFlip() {
  const deck = [];
  const add = (lc, lv, dc, dv) => deck.push({ uid: nextUid(), light: { color: lc, value: lv }, dark: { color: dc, value: dv } });
  for (const c of COLORS) {
    const dc = FLIP_PAIR[c];
    for (let n = 1; n <= 9; n++) {
      add(c, String(n), dc, String(n));
      add(c, String(n), dc, String(n));
    }
    for (let i = 0; i < 2; i++) {
      add(c, 'S', dc, 'SE');
      add(c, 'R', dc, 'R');
      add(c, 'D1', dc, 'D5');
      add(c, 'F', dc, 'F');
    }
  }
  for (let i = 0; i < 4; i++) {
    add(null, 'W', null, 'W');
    add(null, 'W2', null, 'WDC');
  }
  return deck;
}

/* UNO Teams deck (112 cards): numbers 1-9 twice per colour (one copy
   of 1-5 per colour carries the Passing Symbol), Draw Two / Reverse /
   Skip twice per colour, Wild x4, Wild Team Play x8, Wild Team
   Draw Four x4. No 0s, no plain Wild Draw Four. */
function buildDeckTeams() {
  const deck = [];
  const add = c => deck.push(Object.assign({ uid: nextUid() }, c));
  for (const color of ['R', 'Y', 'G', 'B']) {
    for (let v = 1; v <= 9; v++) {
      add({ color, value: String(v) });
      add({ color, value: String(v), passSymbol: v <= 5 });
    }
    add({ color, value: 'D2' }); add({ color, value: 'D2' });
    add({ color, value: 'R' }); add({ color, value: 'R' });
    add({ color, value: 'S' }); add({ color, value: 'S' });
  }
  for (let i = 0; i < 4; i++) add({ color: null, value: 'W' });
  for (let i = 0; i < 8; i++) add({ color: null, value: 'WTP' });
  for (let i = 0; i < 4; i++) add({ color: null, value: 'WTDF' });
  return deck;
}

/* DOS (original, FRM36): 108 cards. Per colour: 3 each of 1,3,4,5;
   2 each of 6,7,8,9,10; 2 Wild # (coloured, any number 1-10).
   Plus 12 colourless Wild DOS cards (a 2 of any colour). No printed 2s. */
function buildDeckDos() {
  const deck = [];
  const add = c => deck.push(Object.assign({ uid: nextUid() }, c));
  for (const color of ['R', 'Y', 'G', 'B']) {
    for (const v of ['1', '3', '4', '5']) { add({ color, value: v }); add({ color, value: v }); add({ color, value: v }); }
    for (const v of ['6', '7', '8', '9', '10']) { add({ color, value: v }); add({ color, value: v }); }
    add({ color, value: 'WN' }); add({ color, value: 'WN' });
  }
  for (let i = 0; i < 12; i++) add({ color: null, value: 'WD' });
  return deck;
}

/* DOS Second Edition (HNN01): 112 cards. Per colour: 3 each of 1,3,4;
   2 each of 5,6,7; 1 each of 8,9,10; 2 each Skip/Reverse/Draw Two.
   Plus 12 Wild DOS (every 2) and 4 Wild Play Two. */
function buildDeckDos2() {
  const deck = [];
  const add = c => deck.push(Object.assign({ uid: nextUid() }, c));
  for (const color of ['R', 'Y', 'G', 'B']) {
    for (const v of ['1', '3', '4']) { add({ color, value: v }); add({ color, value: v }); add({ color, value: v }); }
    for (const v of ['5', '6', '7']) { add({ color, value: v }); add({ color, value: v }); }
    for (const v of ['8', '9', '10']) add({ color, value: v });
    add({ color, value: 'S' }); add({ color, value: 'S' });
    add({ color, value: 'R' }); add({ color, value: 'R' });
    add({ color, value: 'D2' }); add({ color, value: 'D2' });
  }
  for (let i = 0; i < 12; i++) add({ color: null, value: 'WD' });
  for (let i = 0; i < 4; i++) add({ color: null, value: 'WPT' });
  return deck;
}

/* UNO Attack deck (112 cards, Mattel GNL02): per colour 1-9 x2 (18),
   Reverse x1, Skip x2, Discard All x2, Hit 1 x1, Hit 2 x2 (26/colour);
   plus Wild x4 and Wild Attack-Attack x4. No 0s, no Draw Two/WD4. */
function buildDeckAttack() {
  const deck = [];
  const add = c => deck.push(Object.assign({ uid: nextUid() }, c));
  for (const color of ['R', 'Y', 'G', 'B']) {
    for (let v = 1; v <= 9; v++) { add({ color, value: String(v) }); add({ color, value: String(v) }); }
    add({ color, value: 'R' });
    add({ color, value: 'S' }); add({ color, value: 'S' });
    add({ color, value: 'DA' }); add({ color, value: 'DA' });
    add({ color, value: 'H1' });
    add({ color, value: 'H2' }); add({ color, value: 'H2' });
  }
  for (let i = 0; i < 4; i++) add({ color: null, value: 'W' });
  for (let i = 0; i < 4; i++) add({ color: null, value: 'WAA' });
  return deck;
}

/* UNO Spin decks: classic UNO 108-card base (0 x1, 1-9 x2, S/R/D2 x2 per
   colour, Wild x4, Wild Draw Four x4) with Spin-card flags.
   Original (N8367): one copy of each number 1-5 per colour is a Spin
   card; every 6/7/8/9 card is a Star card.
   2025 (JGR00): the same 1-5 copy is a Spin card, and ALL Wild cards are
   Spin cards too (24 Spin cards total). */
function buildDeckSpinOrig() {
  const deck = [];
  const add = c => deck.push(Object.assign({ uid: nextUid() }, c));
  for (const color of ['R', 'Y', 'G', 'B']) {
    add({ color, value: '0' });
    for (let v = 1; v <= 9; v++) {
      add({ color, value: String(v), spin: v <= 5, star: v >= 6 });
      add({ color, value: String(v), spin: false, star: v >= 6 });
    }
    add({ color, value: 'S' }); add({ color, value: 'S' });
    add({ color, value: 'R' }); add({ color, value: 'R' });
    add({ color, value: 'D2' }); add({ color, value: 'D2' });
  }
  for (let i = 0; i < 4; i++) add({ color: null, value: 'W' });
  for (let i = 0; i < 4; i++) add({ color: null, value: 'W4' });
  return deck;
}
function buildDeckSpin2() {
  const deck = [];
  const add = c => deck.push(Object.assign({ uid: nextUid() }, c));
  for (const color of ['R', 'Y', 'G', 'B']) {
    add({ color, value: '0' });
    for (let v = 1; v <= 9; v++) {
      add({ color, value: String(v), spin: v <= 5 });
      add({ color, value: String(v), spin: false });
    }
    add({ color, value: 'S' }); add({ color, value: 'S' });
    add({ color, value: 'R' }); add({ color, value: 'R' });
    add({ color, value: 'D2' }); add({ color, value: 'D2' });
  }
  for (let i = 0; i < 4; i++) add({ color: null, value: 'W', spin: true });
  for (let i = 0; i < 4; i++) add({ color: null, value: 'W4' });
  return deck;
}

/* Teams helpers: partners sit opposite each other (seat i <-> i + n/2). */
function teamsPartnerId(s, seatId) {
  const n = s.seats.length;
  const idx = s.seats.findIndex(x => x.id === seatId);
  if (idx < 0 || n % 2 !== 0) return null;
  return s.seats[(idx + n / 2) % n].id;
}
function teamsTagCheck(s, seatId) {
  if (s.variant !== 'teams' || s.pendingTag || s._tagDefer) return;
  const partner = teamsPartnerId(s, seatId);
  if (!partner) return;
  if (s.hands[partner].length === 0 && s.hands[seatId].length >= 2) {
    const cnt = Math.floor(s.hands[seatId].length / 2);
    s.pendingTag = { from: seatId, to: partner, count: cnt, left: cnt };
    log(s, seatById(s, seatId).name + ' drew cards — passes ' + cnt + ' card' + (cnt === 1 ? '' : 's') + ' to ' + seatById(s, partner).name + ', tagging back in!');
  }
}
function teamsStartExchange(s, a, b) {
  const needs = { [a]: s.hands[a].length > 0, [b]: s.hands[b].length > 0 };
  if (!needs[a] && !needs[b]) return;
  s.pendingExchange = { a, b, turn: needs[a] ? a : b, needs, picks: {} };
  log(s, seatById(s, a).name + ' played a Passing Symbol card — partners secretly pass each other 1 card!');
}
function postMoveUnoCheck(s, seatId) {
  if (s.hands[seatId].length === 1) updateUnoPending(s, seatId);
}
function teamsAfterPlay(s, seatId) {
  if (s.variant !== 'teams') return;
  const partner = teamsPartnerId(s, seatId);
  if (!partner) return;
  if (s.hands[seatId].length === 0 && s.hands[partner].length === 0) {
    finishRound(s, seatId); // both partners out: the team wins the round
    return;
  }
  if (s.hands[seatId].length === 0 && s.hands[partner].length > 1 && !s.pendingTag && !s.pendingExchange) {
    const cnt = Math.floor(s.hands[partner].length / 2);
    s.pendingTag = { from: partner, to: seatId, count: cnt, left: cnt };
    log(s, seatById(s, seatId).name + ' went out! Partner ' + seatById(s, partner).name + ' passes half their hand so play continues.');
  }
}

/* UNO Flex deck: 104 playable cards (+ 8 Power Cards held per-player,
   tracked in state, not dealt). Per colour: numbers 1-8 regular (the
   flip-icon ones are odd Y/B and even R/G) and flex copies whose flex
   colour cycles R->Y->G->B->R; Skip/Reverse/Draw Two regular and flex
   versions; 4x Flex Wild Target Draw 2, 4x Flex Wild All Draw,
   2x Flex Wild Draw Four, 6x Wild All Flip. */
const FLEX_NEXT = { R: 'Y', Y: 'G', G: 'B', B: 'R' };
const flexHasFlipIcon = (color, v) => (color === 'Y' || color === 'B') ? (v % 2 === 1) : (v % 2 === 0);
function buildDeckFlex() {
  const deck = [];
  const add = c => deck.push(Object.assign({ uid: nextUid() }, c));
  for (const color of ['R', 'Y', 'G', 'B']) {
    for (let v = 1; v <= 8; v++) {
      add({ color, value: String(v), flipIcon: flexHasFlipIcon(color, v) });
      add({ color, value: String(v), flexColor: FLEX_NEXT[color], flex: true });
    }
    add({ color, value: 'S' }); add({ color, value: 'R' }); add({ color, value: 'D2' });
    add({ color, value: 'FS', flex: true }); add({ color, value: 'FR', flex: true }); add({ color, value: 'FD2', flex: true });
  }
  for (let i = 0; i < 4; i++) add({ color: null, value: 'FWT', flex: true });
  for (let i = 0; i < 4; i++) add({ color: null, value: 'FWA', flex: true });
  for (let i = 0; i < 2; i++) add({ color: null, value: 'FW4', flex: true });
  for (let i = 0; i < 6; i++) add({ color: null, value: 'WAF' });
  return deck;
}
const flexBaseValue = v => ({ FS: 'S', FR: 'R', FD2: 'D2' }[v] || v);
const cardHasFlex = c => !!(c && (c.flex || c.flexColor));

/* UNO All Wild deck (112 cards — every card is wild, no colours/numbers):
   54 plain Wild + Wild Reverse x14, Wild Skip x14, Wild Draw Two x10,
   Wild Draw Four x6, Wild Skip Two x6, Wild Targeted Draw Two x4,
   Wild Forced Swap x4 (community-documented distribution; the sheet
   lists the card types/effects and the 112 total). */
function buildDeckAllWild() {
  const deck = [];
  const add = (v, k) => { for (let i = 0; i < k; i++) deck.push({ uid: nextUid(), color: null, value: v }); };
  add('W', 54); add('R', 14); add('S', 14); add('WS2', 6); add('D2', 10); add('W4', 6); add('WTD2', 4); add('WFS', 4);
  return deck;
}

/* UNO Show 'Em No Mercy deck (168 cards, official composition):
   per colour 0-9 x2, Skip x3, Reverse x3, Draw Two x3, Draw Four x2,
   Discard All x3, Skip Everyone x2 (36 per colour); wilds are
   Wild Reverse Draw 4 x8, Wild Draw 6 x4, Wild Draw 10 x4 and
   Wild Color Roulette x8. There is NO plain Wild card. */
function buildDeckNoMercy() {
  const deck = [];
  for (const c of COLORS) {
    for (let n = 0; n <= 9; n++) {
      deck.push({ uid: nextUid(), color: c, value: String(n) });
      deck.push({ uid: nextUid(), color: c, value: String(n) });
    }
    const add = (v, k) => { for (let i = 0; i < k; i++) deck.push({ uid: nextUid(), color: c, value: v }); };
    add('S', 3); add('R', 3); add('D2', 3); add('D4', 2); add('DA', 3); add('SE', 2);
  }
  const addW = (v, k) => { for (let i = 0; i < k; i++) deck.push({ uid: nextUid(), color: null, value: v }); };
  addW('WR4', 8); addW('WD6', 4); addW('WD10', 4); addW('WCR', 8);
  return deck;
}

/* No Mercy draw-pile values (stacking): a stack is answered by a Draw
   card of equal or higher value; Wild Color Roulette does not stack */
const NM_DRAW = { D2: 2, D4: 4, WR4: 4, WD6: 6, WD10: 10 };
const nmDrawVal = c => NM_DRAW[c.value] || 0;

/* current visible face of a card (classic cards are single-face) */
const faceOf = (s, c) => (s.variant === 'flip' ? (s.side === 'dark' ? c.dark : c.light) : c);
const paletteOf = s => (s.variant === 'flip' && s.side === 'dark') ? FLIP_DARK_COLORS : COLORS;
const isWild = c => (c.light ? c.light.color === null : c.color === null);
const matches = (card, s) => {
  const f = faceOf(s, card);
  if (f.color === null) return true;
  if (f.color === s.currentColor) return true;
  if (s.variant === 'flex') return flexBaseValue(f.value) === flexBaseValue(s.currentValue);
  return f.value === s.currentValue;
};
function playableCards(s, seatId) {
  const hand = s.hands[seatId];
  if (s.variant === 'nomercy') {
    if (s.eliminated[seatId] || s.pendingSwap || s.pendingRoulette) return [];  // (allwild: pendingSwap handled below)
    if (s.stackPending) return s.stackPending.target === seatId ? hand.filter(c => nmDrawVal(c) >= s.stackPending.lastValue) : [];
    if (s.drawnUid) {
      const dc = hand.find(c => c.uid === s.drawnUid);
      return dc && matches(dc, s) ? [dc] : [];
    }
    return hand.filter(c => matches(c, s));
  }
  if (s.variant === 'flex') {
    if (s.pendingTarget) return []; // choosing a target right now
    if (s.drawnUid) {
      const dc = hand.find(c => c.uid === s.drawnUid);
      if (!dc) return [];
      if (matches(dc, s)) return [dc];
      // the drawn card may still be played via its flex colour (power green)
      return (dc.flexColor && dc.flexColor === s.currentColor && s.power[seatId] === 'green') ? [dc] : [];
    }
    return hand.filter(c => matches(c, s)
      || (c.flexColor && c.flexColor === s.currentColor && s.power[seatId] === 'green'));
  }
  if (s.variant === 'allwild') {
    if (s.pendingSwap || s.pendingTarget) return []; // choosing a target right now
    if (s.drawnUid) {
      const dc = hand.find(c => c.uid === s.drawnUid);
      return dc ? [dc] : [];
    }
    return hand.slice();
  }
  if (s.variant === 'attack') {
    if (s.pendingHit && !s.pendingHit.starter && s.pendingHit.target === seatId)
      return hand.filter(c => c.value === 'H1' || c.value === 'H2' || c.value === 'WAA'); // deflect options
    if (s.pendingHit || s.pendingAttack) return [];
    return hand.filter(c => matches(c, s));
  }
  if (s.variant === 'spin' || s.variant === 'spin2') {
    if (s.pendingSpinChoice || s.pendingTour || s.pendingShout) return [];
    if (s.drawnUid) {
      const dc = hand.find(c => c.uid === s.drawnUid);
      return dc && matches(dc, s) && (dc.value !== 'W4' || !spinWd4Blocked(s, seatId, dc)) ? [dc] : [];
    }
    return hand.filter(c => matches(c, s) && (c.value !== 'W4' || !spinWd4Blocked(s, seatId, c)));
  }
  return hand.filter(c => matches(c, s));
}

function createGame(cfg) {
  const seats = cfg.seats.map(s => ({ id: s.id, name: s.name, isBot: !!s.isBot, skill: s.skill || 'pro' }));
  const variant = cfg.variant === 'flip' ? 'flip' : cfg.variant === 'nomercy' ? 'nomercy' : cfg.variant === 'allwild' ? 'allwild' : cfg.variant === 'flex' ? 'flex' : cfg.variant === 'teams' ? 'teams' : cfg.variant === 'dos' ? 'dos' : cfg.variant === 'dos2' ? 'dos2' : cfg.variant === 'attack' ? 'attack' : cfg.variant === 'spin' ? 'spin' : cfg.variant === 'spin2' ? 'spin2' : 'classic';
  const deck = shuffle(variant === 'flip' ? buildDeckFlip() : variant === 'nomercy' ? buildDeckNoMercy() : variant === 'allwild' ? buildDeckAllWild() : variant === 'flex' ? buildDeckFlex() : variant === 'teams' ? buildDeckTeams() : variant === 'dos' ? buildDeckDos() : variant === 'dos2' ? buildDeckDos2() : variant === 'attack' ? buildDeckAttack() : variant === 'spin' ? buildDeckSpinOrig() : variant === 'spin2' ? buildDeckSpin2() : buildDeck());
  const hands = {};
  seats.forEach(s => (hands[s.id] = []));
  for (let i = 0; i < 7; i++) {
    for (const s of seats) if (deck.length) hands[s.id].push(deck.pop());
  }
  // flip one card to start the discard pile. Official first-card rules:
  // draw-wilds (Wild Draw Four / Wild Draw Two) and Flip cards go back
  // into the deck and another card is picked; a plain Wild means the
  // first player chooses the starting colour; Skip / Reverse / Draw Two /
  // Draw One are applied to the first player as if they were played.
  const face0 = c => (variant === 'flip' ? c.light : c);
  const buryFirst = c => {
    const f = face0(c);
    return f.value === 'F' || f.value === 'W4' || f.value === 'W2';
  };
  let first = deck.pop();
  if (variant === 'spin2') {
    while (['S', 'R', 'D2', 'W4'].includes(first.value)) { deck.unshift(first); first = deck.pop(); }
  } else if (variant === 'dos') {
    deck.push(first); // the Center Row is flipped during state init below
  } else if (variant === 'dos2') {
    deck.push(first);
    const starterBad = c => ['S', 'R', 'D2', 'WPT'].includes(c.value);
    first = deck.pop();
    while (starterBad(first)) { deck.unshift(first); first = deck.pop(); }
  } else if (variant === 'teams') {
    // official setup: ignore Action starters and flip the next card;
    // a Wild starter means the first player chooses the colour
    while (['S', 'R', 'D2'].includes(first.value)) { deck.unshift(first); first = deck.pop(); }
  } else if (variant === 'flex') {
    // official setup: if the starter is an Action card, ignore it and
    // flip the next card. Number cards start; a Wild starter means the
    // first player chooses the starting colour (classic handling).
    const flexAction = v => ['S', 'R', 'D2', 'FS', 'FR', 'FD2', 'WAF'].includes(v);
    while (flexAction(first.value)) { deck.unshift(first); first = deck.pop(); }
  } else if (variant === 'allwild') {
    // every card is wild — the flipped card simply starts the pile and
    // its action (if any) is ignored, per the official sheet
  } else if (variant === 'nomercy') {
    // official setup: ignore Action cards and flip the next card — wilds
    // are ignored too (they need a colour); number cards (0-9) may start.
    while (!/^[0-9]$/.test(first.value)) { deck.unshift(first); first = deck.pop(); }
  } else {
    while (buryFirst(first)) { deck.unshift(first); first = deck.pop(); }
  }
  const ff = face0(first);
  const st = {
    phase: 'playing',
    variant, side: 'light',
    seats, hands, deck,
    discard: [first],
    turnIdx: 0, dir: 1,
    currentColor: ff.color,
    currentValue: ff.value,
    drawnUid: null,       // if set, only this card may be played this turn
    pendingChallenge: null, // draw-wild challenge window
    unoPending: null,       // {seat, closedBy} — at 1 card but UNO not yet called
    awaitingColor: null,  // seat id that must pick the starting colour (first card was Wild)
    stackPending: null, pendingSwap: null, pendingRoulette: null, pendingWin: null, // No Mercy
    eliminated: {}, setAside: [], knockouts: 0, // No Mercy mercy rule + set-aside hands
    pendingTarget: null,    // All Wild / Flex: targeted-draw choice awaiting a victim
    power: {},              // Flex: per-seat Power Card side ('green' = may flex, 'red' = may not)
    setupPass: null, pendingExchange: null, pendingTag: null, pendingTeamPlay: null, _tagDefer: false, // Teams
    centerRow: [], dosTurn: null, dosDump: null, // DOS (original): Center Row slots + turn flags + bonus/forced dumps
    piles: null, pileTopColor: [null, null], dos2Turn: null, dos2Stack: null, dos2Must: null, dos2Snapshot: null, // DOS 2E
    pendingHit: null, pendingAttack: null, pendingAttackStarter: false, attackPenalty: null, attackDeferWin: null, // UNO Attack
    pendingSpin: null, pendingSpinChoice: null, pendingTour: null, pendingShout: null, spinRollId: 0, spinSegment: null, spin2x: false, spinPlays: 0, spinDeferWin: null, spinWildTop: false, spinAfterWinner: null, // UNO Spin
    scores: {}, roundPoints: null, matchWinner: null,
    winner: null,
    moveNo: 0, log: [], lastAction: null,
  };
  seats.forEach(x => { st.scores[x.id] = (cfg.scores && cfg.scores[x.id]) || 0; });
  if (variant === 'flex') seats.forEach(x => { st.power[x.id] = 'green'; }); // Power Cards start green ("9")
  if (variant === 'teams') {
    // setup step 6: everyone secretly passes one card to their partner
    st.setupPass = { needed: seats.map(x => x.id), picks: {} };
    log(st, 'UNO Teams! Everyone secretly passes 1 card to their partner…');
  }
  if (variant === 'attack') {
    st.currentColor = ff.color;
    st.currentValue = ff.value;
    if (ff.value === 'S') {
      st.turnIdx = 1; // starter is skipped; play begins with the next player
      log(st, 'First card is Skip — ' + seats[0].name + ' is skipped. Hit the launcher!');
    } else if (ff.value === 'R') {
      st.dir = -1;
      st.turnIdx = seats.length - 1;
      log(st, 'First card is Reverse — ' + seats[st.turnIdx].name + ' starts, play goes the other way.');
    } else if (ff.value === 'W') {
      st.awaitingColor = seats[0].id;
      st.currentValue = null;
      log(st, 'First card is Wild — ' + seats[0].name + ' calls the starting colour.');
    } else if (ff.value === 'WAA') {
      st.awaitingColor = seats[0].id;
      st.currentValue = null;
      st.pendingAttackStarter = true;
      log(st, 'First card is Wild Attack-Attack — ' + seats[0].name + ' calls a colour, then chooses who to attack!');
    } else if (ff.value === 'H1' || ff.value === 'H2') {
      const presses = ff.value === 'H1' ? 1 : 2;
      st.pendingHit = { presses, pressesLeft: presses, target: seats[0].id, firstBy: seats[0].id, deflected: false, wata: false, lastLaunched: 0, starter: true };
      log(st, 'First card is ' + VALUE_LABEL[ff.value] + ' — ' + seats[0].name + ' must hit the launcher ' + presses + ' time' + (presses === 1 ? '' : 's') + '!');
    } else if (ff.value === 'DA') {
      log(st, 'First card is Discard All — ' + seats[0].name + ' must play a ' + colorName(ff.color) + ' card or another Discard All… or hit the launcher!');
    }
  } else if (variant === 'dos') {
    st.discard = [];
    st.centerRow = [deck.pop(), deck.pop()].map(c => ({ card: c, played: [], matched: false }));
    st.dosTurn = dosFreshTurn();
    log(st, 'DOS! Match numbers in the Center Row — or play two cards that add up to one! First to 200 points.');
  } else if (variant === 'dos2') {
    const starterBad2 = c => ['S', 'R', 'D2', 'WPT'].includes(c.value);
    let second = deck.pop();
    while (starterBad2(second)) { deck.unshift(second); second = deck.pop(); }
    st.piles = [[first], [second]];
    st.discard = st.piles[0];
    st.dos2Turn = dos2FreshTurn();
    st.dos2Stack = { draws: 0, skips: 0, wpt: 0 };
    st.currentColor = first.color;
    st.currentValue = first.value;
    log(st, 'DOS Second Edition! Two discard piles — match colour, number or symbol. First to 500 points.');
  } else if (variant === 'allwild') {
    if (ff.value !== 'W') log(st, 'First card is a ' + (VALUE_LABEL[ff.value] || ff.value) + ' — its action is ignored to start the game.');
  } else if (ff.color === null) {
    st.awaitingColor = seats[0].id;
    st.currentValue = null;
  } else if (ff.value === 'S') {
    advanceTurn(st, 0); // first player is skipped
    log(st, 'First card is Skip — ' + seats[0].name + ' is skipped.');
  } else if (ff.value === 'R') {
    st.dir = -1; // dealer goes first, then play moves counter-clockwise
    st.turnIdx = seats.length - 1;
    log(st, 'First card is Reverse — ' + seats[st.turnIdx].name + ' starts, play goes counter-clockwise.');
  } else if (ff.value === 'D2' || ff.value === 'D1') {
    const count = ff.value === 'D2' ? 2 : 1;
    for (let i = 0; i < count; i++) { const c = drawOne(st); if (c) hands[seats[0].id].push(c); }
    advanceTurn(st, 0); // first player drew and loses their turn
    log(st, 'First card is ' + VALUE_LABEL[ff.value] + ' — ' + seats[0].name + ' draws ' + count + ' and loses their turn.');
  }
  return st;
}

const turnSeat = s => s.seats[s.turnIdx];
const seatById = (s, id) => s.seats.find(x => x.id === id);

function log(s, text) {
  s.log.push({ text, n: s.moveNo });
  if (s.log.length > 60) s.log.shift();
}

function drawOne(s) {
  if (!s.deck.length) {
    if (s.variant === 'dos2') {
      const tops = s.piles.map(pl => pl[pl.length - 1]).filter(Boolean);
      const rest = s.piles.reduce((acc, pl) => acc.concat(pl.slice(0, -1)), []);
      if (!rest.length) return null;
      s.deck = shuffle(rest);
      s.piles = tops.map(tc => [tc]);
      s.discard = s.piles[0];
      s.pileTopColor = [null, null];
      log(s, 'Deck empty — discard piles reshuffled.');
      return s.deck.pop();
    }
    const aside = s.setAside && s.setAside.length ? s.setAside : [];
    if (s.discard.length + aside.length <= 1) return null;
    const top = s.discard.pop();
    s.deck = shuffle(s.discard.concat(aside));
    s.discard = [top];
    if (s.setAside) s.setAside = [];
    log(s, 'Deck empty — discard pile reshuffled.');
  }
  return s.deck.pop();
}

function drawCards(s, seatId, count) {
  const _r = drawCardsRaw(s, seatId, count);
  teamsTagCheck(s, seatId);
  return _r;
}
function drawCardsRaw(s, seatId, count) {
  const hand = s.hands[seatId];
  let got = 0;
  for (let i = 0; i < count; i++) {
    const c = drawOne(s);
    if (!c) break;
    hand.push(c);
    got++;
  }
  if (got) log(s, seatById(s, seatId).name + ' drew ' + got + ' card' + (got > 1 ? 's' : '') + '.');
}

function advanceTurn(s, skipCount) {
  if (s.variant === 'spin2') s.spinPlays = 0; // a fresh turn always starts at play #1
  const n = s.seats.length;
  s.turnIdx = (((s.turnIdx + s.dir * (1 + skipCount)) % n) + n) % n;
  if (s.variant === 'teams') {
    // a partner who is temporarily out (0 cards) is skipped in the rotation
    let guard = 0;
    while (s.hands[s.seats[s.turnIdx].id].length === 0 && guard++ < n) {
      s.turnIdx = (((s.turnIdx + s.dir) % n) + n) % n;
    }
  }
}

/* ---------------- scoring (official: first to 500 wins the match) ---------------- */

function cardPoints(s, c) {
  const f = faceOf(s, c);
  if (s.variant === 'flex') {
    if (f.color === null) return 50;                     // Flex wilds + Wild All Flip
    const n = parseInt(f.value, 10);
    return Number.isNaN(n) ? 20 : n;                    // actions 20, numbers 1-8 face
  }
  if (s.variant === 'dos') return f.value === 'WD' ? 20 : f.value === 'WN' ? 40 : (parseInt(f.value, 10) || 0);
  if (s.variant === 'attack') return f.value === 'H2' ? 40 : f.value === 'DA' ? 30 : f.color === null ? 50 : (parseInt(f.value, 10) || 20);
  if (s.variant === 'allwild') return f.value === 'W' ? 20 : 50;
  if (f.color === null) {
    if (s.variant === 'flip') return f.value === 'WDC' ? 60 : f.value === 'W2' ? 50 : 40;
    return 50;
  }
  const n = parseInt(f.value, 10);
  if (!Number.isNaN(n)) return n;
  if (s.variant === 'flip') {
    if (f.value === 'SE') return 30;
    if (f.value === 'D1') return 10;
  }
  return 20;
}

function finishRound(s, winnerSeatId) {
  const wSeat = seatById(s, winnerSeatId);
  if (s.variant === 'teams') {
    const partner = teamsPartnerId(s, winnerSeatId);
    let pts = 0;
    for (const x of s.seats) {
      if (x.id === winnerSeatId || x.id === partner) continue;
      for (const c of s.hands[x.id]) pts += cardPoints(s, c);
    }
    s.roundPoints = pts;
    s.scores[winnerSeatId] = (s.scores[winnerSeatId] || 0) + pts;
    if (partner) s.scores[partner] = (s.scores[partner] || 0) + pts;
    s.phase = 'over';
    s.winner = s.seats.indexOf(wSeat);
    if (s.scores[winnerSeatId] >= 500) s.matchWinner = winnerSeatId;
    log(s, wSeat.name + ' and ' + (partner ? seatById(s, partner).name : 'partner') + ' empty both hands — TEAM WINS the round and scores ' + pts + ' points!');
    return;
  }
  let pts = 0;
  for (const x of s.seats) {
    if (x.id === winnerSeatId) continue;
    for (const c of s.hands[x.id]) pts += cardPoints(s, c);
  }
  const isNM = s.variant === 'nomercy';
  if (isNM) pts += 250 * (s.knockouts || 0); // Mercy Rule: 250 pts per knocked-out player, to the round winner
  s.roundPoints = pts;
  s.scores[winnerSeatId] = (s.scores[winnerSeatId] || 0) + pts;
  s.phase = 'over';
  s.winner = s.seats.indexOf(wSeat);
  if (s.scores[winnerSeatId] >= (isNM ? 1000 : s.variant === 'dos' ? 200 : 500)) s.matchWinner = winnerSeatId;
  if (isNM) {
    const how = s.hands[winnerSeatId].length === 0
      ? wSeat.name + ' empties their hand — UNO!'
      : wSeat.name + ' is the last player standing!';
    log(s, how + ' ' + wSeat.name + ' wins the round and scores ' + pts + ' points' + (s.knockouts ? ' (incl. ' + (250 * s.knockouts) + ' pts knockout bonus)' : '') + '.');
  } else {
    log(s, wSeat.name + ' empties their hand — ' + ((s.variant === 'dos' || s.variant === 'dos2') ? 'DOS!' : 'UNO!') + ' ' + wSeat.name + ' wins the round and scores ' + pts + ' points.');
  }
}

/* draw cards until one matches the chosen colour (Wild Draw Color) */
function drawUntilColor(s, seatId2, color, extra) {
  const hand2 = s.hands[seatId2];
  let c2, guard = 0, got = 0;
  do {
    c2 = drawOne(s);
    if (!c2) break;
    hand2.push(c2); got++;
  } while (faceOf(s, c2).color !== color && guard++ < 400);
  for (let i = 0; i < (extra || 0); i++) {
    const c3 = drawOne(s);
    if (!c3) break;
    hand2.push(c3); got++;
  }
  return got;
}

/* Official UNO call (all variants): dropping to one card does NOT call
   UNO by itself. The player must call UNO before the next player begins
   their turn; anyone may catch them first and they draw 2 cards.
   unoPending.closedBy is the next player to act — their first successful
   action closes the window (handled in apply's wrapper). */
function updateUnoPending(s, seatId) {
  if (s.hands[seatId].length === 1) {
    let closedBy;
    if (s.pendingChallenge) closedBy = s.pendingChallenge.target;
    else if (s.variant === 'nomercy' && s.stackPending) closedBy = s.stackPending.target;
    else if (s.variant === 'nomercy' && s.pendingRoulette) closedBy = s.pendingRoulette.target;
    else closedBy = s.seats[s.turnIdx].id;
    if (closedBy === seatId) {
      // Skip Everyone / 2-player Reverse: you play again right away, so the
      // window ends at the player after you
      const idx = s.seats.indexOf(seatById(s, seatId));
      closedBy = s.variant === 'nomercy'
        ? s.seats[nmNthActiveIdx(s, idx, s.dir, 1)].id
        : s.seats[(((idx + s.dir) % s.seats.length) + s.seats.length) % s.seats.length].id;
    }
    s.unoPending = { seat: seatId, closedBy };
    s.moveNo++;
    s.lastAction = { type: 'unoRisk', by: seatId };
    log(s, seatById(s, seatId).name + ' is down to one card and has not called UNO!');
  } else if (s.unoPending && s.unoPending.seat === seatId) {
    s.unoPending = null;
  }
}

function applyUnoCall(s, seatId, action) {
  const up = s.unoPending;
  if (!up) return { ok: false, error: 'No UNO to call or catch right now.' };
  const seat = seatById(s, seatId);
  if (action.t === 'callUno') {
    const partnerCall = s.variant === 'teams' && up.seat !== seatId && teamsPartnerId(s, up.seat) === seatId;
    if (up.seat !== seatId && !partnerCall) return { ok: false, error: 'It is not your UNO to call.' };
    s.unoPending = null;
    s.moveNo++;
    s.lastAction = { type: 'unoCall', by: seatId };
    const _cw = (s.variant === 'dos' || s.variant === 'dos2') ? 'DOS' : 'UNO';
    log(s, _cw + '! ' + seat.name + ' calls ' + _cw + (partnerCall ? ' for ' + seatById(s, up.seat).name : '') + '!');
    return { ok: true };
  }
  if (up.seat === seatId) return { ok: false, error: 'You cannot catch your own UNO.' };
  if (s.variant === 'teams' && teamsPartnerId(s, up.seat) === seatId) return { ok: false, error: 'You cannot catch your own teammate.' };
  if (s.variant === 'nomercy' && s.eliminated[seatId]) return { ok: false, error: 'You are out of the game.' };
  const _ch = s.hands[up.seat].length;
  const _cbad = s.variant === 'dos' ? _ch !== 2 : s.variant === 'dos2' ? _ch > 2 : _ch !== 1;
  if (_cbad) { s.unoPending = null; return { ok: false, error: 'They no longer have just one card.' }; }
  const target = seatById(s, up.seat);
  s.unoPending = null;
  s.moveNo++;
  if (s.variant === 'nomercy') nmDrawCards(s, up.seat, 2);
  else if (s.variant === 'attack') {
    const _n = attackLaunchCount(s) + attackLaunchCount(s);
    if (_n > 0) drawCards(s, up.seat, _n);
  }
  else drawCards(s, up.seat, 2);
  s.lastAction = { type: 'unoCaught', by: seatId, target: up.seat };
  log(s, s.variant === 'attack'
    ? 'Caught! ' + target.name + ' forgot to call UNO — ' + target.name + ' must hit the launcher TWICE!'
    : 'Caught! ' + target.name + ' forgot to call ' + ((s.variant === 'dos' || s.variant === 'dos2') ? 'DOS' : 'UNO') + ' — ' + target.name + ' draws 2 cards!');
  return { ok: true };
}

/* ---------------- UNO Show 'Em No Mercy ----------------
   Special rules (official Mattel sheet HWV18):
   - Stacking: a Draw card (+2/+4/Wild Reverse +4/+6/+10) may be answered
     by a Draw card of equal or higher value (any colour); values add up
     until a player cannot stack and must draw the whole pile.
   - Mercy Rule: 25+ cards in hand = knocked out immediately; their cards
     are set aside until the next reshuffle. Round winner gets +250 pts
     for each player knocked out during the round.
   - 7 = swap your whole hand with a player of your choice; 0 = ALL
     players pass their hand to the next player in the current direction.
   - No matching card? Draw until you CAN play, then you MUST play that
     card (no voluntary draw). Wild Color Roulette: the NEXT player picks
     a colour and draws until they find it (wilds do not count).
   - Win by emptying your hand or being the last player standing;
     first to 1000 points wins the match. */

const nmActiveCount = s => s.seats.reduce((n, x) => n + (s.eliminated[x.id] ? 0 : 1), 0);
const isStackPlayableNM = (s, c) => !!s.stackPending && nmDrawVal(c) > 0 && nmDrawVal(c) >= s.stackPending.lastValue;

function nmNthActiveIdx(s, fromIdx, dir, steps) {
  const n = s.seats.length;
  let idx = fromIdx;
  if (steps === 0) {
    let g = 0;
    while (s.eliminated[s.seats[idx].id] && g++ < n) idx = (((idx + dir) % n) + n) % n;
    return idx;
  }
  let moved = 0, guard = 0;
  while (moved < steps && guard++ < 4 * n + 4) {
    idx = (((idx + dir) % n) + n) % n;
    if (!s.eliminated[s.seats[idx].id]) moved++;
  }
  return idx;
}
function advanceActiveNM(s, steps) { s.turnIdx = nmNthActiveIdx(s, s.turnIdx, s.dir, steps); }

function nmKnockOut(s, seatId) {
  if (s.eliminated[seatId] || s.hands[seatId].length < 25) return false;
  const seat = seatById(s, seatId);
  s.setAside.push(...s.hands[seatId]);
  s.hands[seatId] = [];
  s.eliminated[seatId] = true;
  s.knockouts = (s.knockouts || 0) + 1;
  if (s.pendingWin === seatId) s.pendingWin = null;
  log(s, seat.name + ' has 25+ cards — MERCY RULE! ' + seat.name + ' is knocked out of the game!');
  return true;
}
function nmMaybeLastStanding(s) {
  if (s.phase !== 'playing') return true;
  const alive = s.seats.filter(x => !s.eliminated[x.id]);
  if (alive.length === 1) {
    s.stackPending = null; s.pendingSwap = null; s.pendingRoulette = null;
    finishRound(s, alive[0].id);
    return true;
  }
  return false;
}
function nmNotePendingWin(s, seatId) {
  if (!s.pendingWin && s.hands[seatId].length === 0) s.pendingWin = seatId;
}
function nmCheckPendingWin(s) {
  if (s.phase !== 'playing') return true;
  if (!s.pendingWin) return false;
  if (s.hands[s.pendingWin].length === 0) { finishRound(s, s.pendingWin); return true; }
  s.pendingWin = null;
  return false;
}
/* draw up to count cards one by one, stopping (and eliminating) at the Mercy Rule */
function nmDrawCards(s, seatId, count) {
  const hand = s.hands[seatId];
  let got = 0;
  for (let i = 0; i < count; i++) {
    const c = drawOne(s);
    if (!c) break;
    hand.push(c); got++;
    if (nmKnockOut(s, seatId)) break;
  }
  return got;
}

function applyNoMercy(s, seatId, action) {
  const seat = seatById(s, seatId);
  if (!seat || s.eliminated[seatId]) return { ok: false, error: 'That player is out of the game.' };

  /* ---- 7's Swap: the player who played 7 chooses whose hand to take ---- */
  if (s.pendingSwap) {
    if (action.t !== 'swap7') return { ok: false, error: 'A 7 was played — choose a player to swap hands with.' };
    if (s.pendingSwap.by !== seatId) return { ok: false, error: 'Not your swap to make.' };
    const target = seatById(s, action.target);
    if (!target || target.id === seatId || s.eliminated[target.id]) return { ok: false, error: 'Choose another active player.' };
    const mine = s.hands[seatId];
    s.hands[seatId] = s.hands[target.id];
    s.hands[target.id] = mine;
    s.pendingSwap = null;
    s.moveNo++;
    s.lastAction = { type: 'swap7', by: seatId, target: target.id };
    log(s, seat.name + ' swapped hands with ' + target.name + '!');
    advanceActiveNM(s, 1); // play then continues in current order (turnIdx still on the 7-player)
    return { ok: true };
  }

  /* ---- Wild Color Roulette: the victim picks a colour, draws until they find it ---- */
  if (s.pendingRoulette) {
    if (action.t !== 'rouletteColor') return { ok: false, error: 'Color Roulette — choose a colour first.' };
    if (s.pendingRoulette.target !== seatId) return { ok: false, error: 'Not your roulette to resolve.' };
    if (!COLORS.includes(action.color)) return { ok: false, error: 'Choose a colour.' };
    const pr = s.pendingRoulette;
    s.pendingRoulette = null;
    s.moveNo++;
    s.currentColor = action.color;
    s.currentValue = 'WCR';
    let got = 0, guard = 0;
    const pool = s.discard.length + s.deck.length + s.setAside.length + 2;
    while (guard++ < pool) {
      const c = drawOne(s);
      if (!c) break;
      s.hands[seatId].push(c); got++;
      if (nmKnockOut(s, seatId)) break;
      if (c.color === action.color) break;
    }
    s.lastAction = { type: 'roulette', by: pr.by, target: seatId, color: action.color, count: got };
    if (!s.eliminated[seatId]) log(s, seat.name + ' chose ' + colorName(action.color) + ' and drew ' + got + ' card' + (got === 1 ? '' : 's') + ' in the Color Roulette!');
    if (nmMaybeLastStanding(s)) return { ok: true };
    if (nmCheckPendingWin(s)) return { ok: true };
    advanceActiveNM(s, 1); // the victim loses their turn (turnIdx is on the victim)
    return { ok: true };
  }

  /* ---- stack response: stack a bigger Draw card, or take the pile ---- */
  if (s.stackPending) {
    const sp = s.stackPending;
    if (sp.target !== seatId) return { ok: false, error: 'Not your stack to answer.' };
    const hand = s.hands[seatId];
    if (action.t === 'takeStack') {
      const amount = sp.amount;
      s.stackPending = null;
      s.moveNo++;
      s.lastAction = { type: 'takeStack', by: seatId, amount };
      const got = nmDrawCards(s, seatId, amount);
      if (!s.eliminated[seatId]) log(s, seat.name + ' takes the whole +' + amount + ' stack (' + got + ' cards) and loses their turn.');
      if (nmMaybeLastStanding(s)) return { ok: true };
      if (nmCheckPendingWin(s)) return { ok: true };
      advanceActiveNM(s, 1);
      return { ok: true };
    }
    if (action.t !== 'playCard') return { ok: false, error: 'You must stack a Draw card or take the pile.' };
    const card = hand.find(c => c.uid === action.uid);
    if (!card) return { ok: false, error: 'Card not in your hand.' };
    if (!isStackPlayableNM(s, card)) return { ok: false, error: 'Stacking needs a Draw card of +' + sp.lastValue + ' or higher.' };
    if (card.color === null && !COLORS.includes(action.color)) return { ok: false, error: 'Choose a colour for the wild card.' };
    hand.splice(hand.indexOf(card), 1);
    s.discard.push(card);
    s.drawnUid = null;
    s.moveNo++;
    if (card.color === null) { s.currentColor = action.color; s.currentValue = null; }
    else { s.currentColor = card.color; s.currentValue = card.value; }
    s.lastAction = { type: 'stack', by: seatId, uid: card.uid, value: card.value };
    nmNotePendingWin(s, seatId);
    sp.amount += nmDrawVal(card);
    sp.lastValue = nmDrawVal(card);
    if (card.value === 'WR4') {
      s.dir *= -1;
      log(s, seat.name + ' stacks Wild Reverse +4! Direction reversed — the pile is now +' + sp.amount + '.');
    } else {
      log(s, seat.name + ' stacks +' + nmDrawVal(card) + '! The pile is now +' + sp.amount + '.');
    }
    const steps = (card.value === 'WR4' && nmActiveCount(s) === 2) ? 2 : 1;
    s.turnIdx = nmNthActiveIdx(s, s.turnIdx, s.dir, steps);
    sp.target = s.seats[s.turnIdx].id;
    updateUnoPending(s, seatId);
    return { ok: true };
  }

  if (turnSeat(s).id !== seatId) return { ok: false, error: 'It is not your turn.' };
  const hand = s.hands[seatId];

  if (action.t === 'draw') {
    if (s.drawnUid) return { ok: false, error: 'Play the card you drew.' };
    if (hand.some(c => matches(c, s))) return { ok: false, error: 'You have a matching card — play it!' };
    let got = 0, foundUid = null, guard = 0;
    const pool = s.deck.length + s.discard.length + s.setAside.length + 2;
    while (guard++ < pool) {
      const c = drawOne(s);
      if (!c) break;
      hand.push(c); got++;
      if (nmKnockOut(s, seatId)) break;
      if (matches(c, s)) { foundUid = c.uid; break; }
    }
    s.moveNo++;
    s.lastAction = { type: 'draw', by: seatId, uid: foundUid, count: got };
    if (s.eliminated[seatId]) {
      if (nmMaybeLastStanding(s)) return { ok: true };
      advanceActiveNM(s, 1);
      return { ok: true };
    }
    if (foundUid) {
      s.drawnUid = foundUid;
      log(s, seat.name + ' drew ' + got + ' card' + (got === 1 ? '' : 's') + ' until they could play.');
    } else {
      log(s, seat.name + ' drew ' + got + ' cards — nothing playable.');
      advanceActiveNM(s, 1);
    }
    return { ok: true };
  }

  if (action.t === 'pass') return { ok: false, error: 'You must play the card you drew.' };
  if (action.t !== 'playCard') return { ok: false, error: 'Unknown action.' };

  const card = hand.find(c => c.uid === action.uid);
  if (!card) return { ok: false, error: 'Card not in your hand.' };
  if (s.drawnUid && card.uid !== s.drawnUid) return { ok: false, error: 'You must play the card you drew.' };
  if (!matches(card, s)) return { ok: false, error: 'That card does not match the discard pile.' };
  if (card.color === null && card.value !== 'WCR' && !COLORS.includes(action.color)) return { ok: false, error: 'Choose a colour for the wild card.' };

  hand.splice(hand.indexOf(card), 1);
  s.discard.push(card);
  s.drawnUid = null;
  s.moveNo++;
  if (card.color === null) { s.currentColor = action.color || s.currentColor; s.currentValue = null; }
  else { s.currentColor = card.color; s.currentValue = card.value; }
  s.lastAction = { type: 'play', by: seatId, uid: card.uid, color: card.color, value: card.value, wildColor: card.color === null ? s.currentColor : null };
  const label = VALUE_LABEL[card.value] || card.value;
  const emptied = hand.length === 0;

  // 7 or 0 as the final card: the round ends before their effects happen
  if (emptied && (card.value === '7' || card.value === '0')) {
    log(s, seat.name + ' played ' + label + ' — ' + seat.name + ' wins the round!');
    finishRound(s, seatId);
    return { ok: true };
  }

  const unoCheck = () => updateUnoPending(s, seatId);

  switch (card.value) {
    case 'S':
      log(s, seat.name + ' played ' + label);
      advanceActiveNM(s, 2);
      break;
    case 'R':
      s.dir *= -1;
      log(s, seat.name + ' played ' + label);
      if (nmActiveCount(s) > 2) advanceActiveNM(s, 1);
      break;
    case 'SE':
      log(s, seat.name + ' played ' + label + ' — everyone else is skipped, you play again!');
      break; // same player again
    case 'DA': {
      const dump = hand.filter(c => c.color === card.color);
      for (const c of dump) hand.splice(hand.indexOf(c), 1);
      if (dump.length) s.discard.splice(s.discard.length - 1, 0, ...dump); // tucked under the Discard All card
      log(s, seat.name + ' played Discard All — dumped ' + dump.length + ' ' + colorName(card.color) + ' cards!');
      if (hand.length) advanceActiveNM(s, 1);
      break;
    }
    case '0': {
      const act = s.seats.filter(x => !s.eliminated[x.id]);
      const old = {};
      act.forEach(x => { old[x.id] = s.hands[x.id]; });
      act.forEach((x, i) => {
        const from = act[(((i - s.dir) % act.length) + act.length) % act.length];
        s.hands[x.id] = old[from.id];
      });
      log(s, seat.name + ' played 0 — everyone passes their hand to the next player!');
      advanceActiveNM(s, 1);
      break;
    }
    case '7':
      s.pendingSwap = { by: seatId };
      log(s, seat.name + ' played 7 — must swap hands with another player!');
      return { ok: true }; // turn stays with this player until the swap is chosen
    case 'D2': case 'D4': case 'WD6': case 'WD10': case 'WR4': {
      const names = { D2: 'Draw Two', D4: 'Draw Four', WD6: 'Wild Draw Six', WD10: 'Wild Draw Ten', WR4: 'Wild Reverse Draw Four' };
      if (card.value === 'WR4') s.dir *= -1;
      const steps = (card.value === 'WR4' && nmActiveCount(s) === 2) ? 2 : 1;
      s.turnIdx = nmNthActiveIdx(s, s.turnIdx, s.dir, steps);
      const target = s.seats[s.turnIdx];
      s.stackPending = { amount: nmDrawVal(card), lastValue: nmDrawVal(card), target: target.id };
      nmNotePendingWin(s, seatId);
      log(s, seat.name + ' played ' + names[card.value] + ' +' + nmDrawVal(card) + '! ' + target.name + ' must stack +' + nmDrawVal(card) + ' or higher — or draw ' + nmDrawVal(card) + '.');
      unoCheck();
      return { ok: true };
    }
    case 'WCR': {
      s.turnIdx = nmNthActiveIdx(s, s.turnIdx, s.dir, 1);
      const target = s.seats[s.turnIdx];
      s.pendingRoulette = { by: seatId, target: target.id };
      nmNotePendingWin(s, seatId);
      log(s, seat.name + ' played Wild Color Roulette! ' + target.name + ' chooses a colour to draw until they find it.');
      unoCheck();
      return { ok: true };
    }
    default:
      log(s, seat.name + ' played ' + label);
      advanceActiveNM(s, 1);
  }

  if (hand.length === 0) { finishRound(s, seatId); return { ok: true }; }
  if (card.value !== '0') unoCheck(); // no UNO call on a 0-pass receipt
  return { ok: true };
}

/* ---------------- actions ---------------- */

function apply(s, seatId, action) {
  if (s.phase !== 'playing') return { ok: false, error: 'The game is over.' };
  if (action.t === 'callUno' || action.t === 'catchUno') return applyUnoCall(s, seatId, action);

  /* ---- Teams: setup pass / partner exchanges / tag-in passes.
     These card-choice moments block all other actions until resolved. ---- */
  if (s.setupPass) {
    if (action.t !== 'passCard') return { ok: false, error: 'Pass one card to your partner first.' };
    if (!s.setupPass.needed.includes(seatId)) return { ok: false, error: 'You have already passed your card.' };
    const hand = s.hands[seatId];
    const card = hand.find(c => c.uid === action.uid);
    if (!card) return { ok: false, error: 'Card not in your hand.' };
    s.setupPass.picks[seatId] = card.uid;
    s.setupPass.needed = s.setupPass.needed.filter(x => x !== seatId);
    s.moveNo++;
    if (s.setupPass.needed.length === 0) {
      const picks = s.setupPass.picks;
      s.setupPass = null;
      for (const x of s.seats) {
        const partner = teamsPartnerId(s, x.id);
        const i1 = s.hands[x.id].findIndex(c => c.uid === picks[x.id]);
        if (i1 >= 0 && partner) s.hands[partner].push(s.hands[x.id].splice(i1, 1)[0]);
      }
      s.lastAction = { type: 'setupPass' };
      log(s, 'Everyone passed a card to their partner — let the game begin!');
    }
    return { ok: true };
  }
  if (s.pendingTag) {
    if (action.t !== 'passCard' || seatId !== s.pendingTag.from) return { ok: false, error: 'Finish passing cards to your partner first.' };
    const hand = s.hands[seatId];
    const idx = hand.findIndex(c => c.uid === action.uid);
    if (idx < 0) return { ok: false, error: 'Card not in your hand.' };
    const [moved] = hand.splice(idx, 1);
    s.hands[s.pendingTag.to].push(moved);
    s.pendingTag.left--;
    s.moveNo++;
    if (s.pendingTag.left <= 0) {
      const { from, to } = s.pendingTag;
      s.pendingTag = null;
      s.lastAction = { type: 'tagPass', by: from, target: to };
      log(s, seatById(s, from).name + ' passes cards to ' + seatById(s, to).name + ' — back in the game!');
      if (s.hands[to].length === 1) updateUnoPending(s, to);
      else if (s.hands[from].length === 1) updateUnoPending(s, from);
    }
    return { ok: true };
  }
  if (s.pendingExchange) {
    const ex = s.pendingExchange;
    if (action.t !== 'passCard' || seatId !== ex.turn) return { ok: false, error: 'Partners are secretly passing cards…' };
    const hand = s.hands[seatId];
    const idx = hand.findIndex(c => c.uid === action.uid);
    if (idx < 0) return { ok: false, error: 'Card not in your hand.' };
    ex.picks[seatId] = action.uid;
    s.moveNo++;
    const ready = id => ex.needs[id] === false || !!ex.picks[id];
    const nextPicker = [ex.a, ex.b].find(id => !ready(id));
    if (nextPicker) { ex.turn = nextPicker; return { ok: true }; }
    s.pendingExchange = null;
    const take = (from, uid) => { const i = s.hands[from].findIndex(c => c.uid === uid); return i >= 0 ? s.hands[from].splice(i, 1)[0] : null; };
    const ca = ex.picks[ex.a] ? take(ex.a, ex.picks[ex.a]) : null;
    const cb = ex.picks[ex.b] ? take(ex.b, ex.picks[ex.b]) : null;
    if (ca) s.hands[ex.b].push(ca);
    if (cb) s.hands[ex.a].push(cb);
    s.lastAction = { type: 'passExchange', by: ex.a, target: ex.b };
    log(s, 'Partners exchanged cards!');
    postMoveUnoCheck(s, ex.a);
    if (s.hands[ex.b].length === 1) updateUnoPending(s, ex.b);
    advanceTurn(s, 0);
    teamsAfterPlay(s, ex.a);
    return { ok: true };
  }
  /* ---- DOS (original): colour-bonus / forced Center Row dumps block
     all other actions until the player taps the card(s) to add. ---- */
  if (s.dosDump) {
    if (action.t !== 'passCard' || seatId !== s.dosDump.seat) return { ok: false, error: 'Tap a card to add to the Center Row.' };
    const hand = s.hands[seatId];
    const idx = hand.findIndex(c => c.uid === action.uid);
    if (idx < 0) return { ok: false, error: 'Card not in your hand.' };
    const [moved] = hand.splice(idx, 1);
    s.centerRow.push({ card: moved, played: [], matched: false });
    s.dosDump.left--;
    s.moveNo++;
    s.lastAction = { type: 'dosDump', by: seatId };
    log(s, seatById(s, seatId).name + ' adds a card to the Center Row.');
    if (s.dosDump.left <= 0 || hand.length === 0) {
      s.dosDump = null;
      dosFinishTurn(s);
    }
    return { ok: true };
  }
  const r = applyInner(s, seatId, action);
  if (r.ok && s.unoPending) {
    const _wh = s.hands[s.unoPending.seat].length;
    const _wbad = s.variant === 'dos' ? _wh !== 2 : s.variant === 'dos2' ? _wh > 2 : _wh !== 1;
    if (_wbad) s.unoPending = null;
    else if (s.unoPending.closedBy === seatId) s.unoPending = null;
  }
  return r;
}

/* Flex Power Card bookkeeping after a card is played (official sheet):
   using a flex side flips your Power Card green -> red; playing a
   flip-icon number card flips your Power Card either way; if every
   Power Card is red at once, everyone flips back to green. */
function flexPowerAfterPlay(s, seatId, card, flexed) {
  if (s.variant !== 'flex') return;
  const who = seatById(s, seatId).name;
  if (flexed && s.power[seatId] === 'green') {
    s.power[seatId] = 'red';
    log(s, who + "'s Power Card flips to red (flex side used).");
  }
  if (card.flipIcon) {
    s.power[seatId] = s.power[seatId] === 'green' ? 'red' : 'green';
    log(s, who + ' played a flip-icon card — Power Card flips to ' + s.power[seatId] + '!');
  }
  if (s.seats.every(x => s.power[x.id] === 'red')) {
    s.seats.forEach(x => { s.power[x.id] = 'green'; });
    log(s, 'All Power Cards were red — everyone flips back to green!');
  }
}

function applyInner(s, seatId, action) {
  if (s.variant === 'nomercy') return applyNoMercy(s, seatId, action);
  if (s.variant === 'dos' || s.variant === 'dos2') return applyDos(s, seatId, action);

  /* ---- Draw-wild challenge resolution (official rule) ----
     Applies to Classic Wild Draw Four and Flip Wild Draw Two / Wild
     Draw Color. The player hit by the card may accept (take the draw,
     lose turn) or challenge. Challenged player shows their hand: if
     they held a card matching the colour in play before the draw-wild,
     they were bluffing and take the draw instead (challenger plays
     on); otherwise the challenger takes the draw PLUS 2 extra cards
     (Wild Draw Color: draws until the chosen colour, plus 2). */
  if (action.t === 'challenge' || action.t === 'accept') {
    const pc = s.pendingChallenge;
    if (!pc) return { ok: false, error: 'No draw-wild card to resolve.' };
    if (pc.target !== seatId) return { ok: false, error: 'Only the player hit by the draw-wild card can decide.' };
    const bySeat = seatById(s, pc.by);
    const tgSeat = seatById(s, pc.target);
    s.pendingChallenge = null;
    s.moveNo++;
    const byEmpty = s.hands[pc.by].length === 0;
    const baseDraw = (pc.kind === 'W4' || pc.kind === 'FW4') ? 4 : pc.kind === 'W2' ? 2 : 0; // WDC draws until colour
    if (action.t === 'accept') {
      s.lastAction = { type: 'acceptDraw', by: seatId, kind: pc.kind };
      if (pc.kind === 'WDC') {
        const got = drawUntilColor(s, pc.target, pc.chosenColor, 0);
        log(s, tgSeat.name + ' drew ' + got + ' card' + (got === 1 ? '' : 's') + ' until they got a ' + colorName(pc.chosenColor) + ' card.');
      } else {
        drawCards(s, pc.target, baseDraw);
        log(s, tgSeat.name + ' accepted and drew ' + baseDraw + ' cards.');
      }
      advanceTurn(s, 1); // target loses their turn
    } else {
      // Flex sheet: a Wild Draw Four is a bluff if the player held anything
      // matching the colour in play — and Wild cards count as a match too.
      const guilty = s.variant === 'flex'
        ? s.hands[pc.by].some(c => c.color === null || c.color === pc.colorBefore || c.flexColor === pc.colorBefore)
        : s.hands[pc.by].some(c => { const f = faceOf(s, c); return (s.variant === 'spin2' && f.color === null) || (f.color !== null && f.color === pc.colorBefore); });
      if (guilty) {
        s.lastAction = { type: 'challengeGuilty', by: seatId, kind: pc.kind };
        if (pc.kind === 'WDC') {
          const got = drawUntilColor(s, pc.by, pc.chosenColor, 0);
          log(s, 'Challenge! ' + bySeat.name + ' had a matching ' + colorName(pc.colorBefore) + ' card — they draw until they get a ' + colorName(pc.chosenColor) + ' card (' + got + ' cards) instead!');
        } else {
          drawCards(s, pc.by, baseDraw);
          log(s, 'Challenge! ' + bySeat.name + ' had a matching ' + colorName(pc.colorBefore) + ' card — they draw the ' + baseDraw + ' cards instead!');
        }
        s.turnIdx = s.seats.indexOf(tgSeat); // play continues with the challenger
      } else {
        s.lastAction = { type: 'challengeInnocent', by: seatId, kind: pc.kind };
        if (pc.kind === 'WDC') {
          const got = drawUntilColor(s, pc.target, pc.chosenColor, 2);
          log(s, 'Challenge failed — ' + bySeat.name + ' was innocent! ' + tgSeat.name + ' draws until they get a ' + colorName(pc.chosenColor) + ' card, plus 2 more (' + got + ' cards).');
        } else {
          drawCards(s, pc.target, baseDraw + 2);
          log(s, 'Challenge failed — ' + bySeat.name + ' was innocent! ' + tgSeat.name + ' draws ' + (baseDraw + 2) + ' cards.');
        }
        advanceTurn(s, 1);
      }
    }
    if (byEmpty) finishRound(s, pc.by);
    return { ok: true };
  }

  /* ---- first-card Wild: first player chooses the starting colour ---- */
  if (action.t === 'chooseColor') {
    if (!s.awaitingColor || s.awaitingColor !== seatId) return { ok: false, error: 'Not your colour to choose.' };
    if (!paletteOf(s).includes(action.color)) return { ok: false, error: 'Choose a colour.' };
    s.currentColor = action.color;
    s.currentValue = null;
    s.awaitingColor = null;
    s.moveNo++;
    s.lastAction = { type: 'startColor', by: seatId, color: action.color };
    log(s, seatById(s, seatId).name + ' chose ' + colorName(action.color) + ' to start the game.');
    if (s.variant === 'attack' && s.pendingAttackStarter) {
      s.pendingAttackStarter = false;
      s.pendingAttack = { byId: seatId, presses: 2, starter: true };
      log(s, seatById(s, seatId).name + ' starts with Wild Attack-Attack — choose who to attack!');
    }
    return { ok: true };
  }
  if (s.awaitingColor) return { ok: false, error: 'Waiting for the starting colour to be chosen.' };

  /* ---- All Wild: Wild Forced Swap / Wild Targeted Draw Two choices ---- */
  if (s.variant === 'allwild' && s.pendingSwap) {
    if (action.t !== 'swap7') return { ok: false, error: 'Wild Forced Swap — choose a player to swap hands with.' };
    if (s.pendingSwap.by !== seatId) return { ok: false, error: 'Not your swap to make.' };
    const target = seatById(s, action.target);
    if (!target || target.id === seatId) return { ok: false, error: 'Choose another player.' };
    const mine = s.hands[seatId];
    s.hands[seatId] = s.hands[target.id];
    s.hands[target.id] = mine;
    s.pendingSwap = null;
    s.moveNo++;
    s.lastAction = { type: 'swapHands', by: seatId, target: target.id };
    log(s, seatById(s, seatId).name + ' forced a hand swap with ' + target.name + '!');
    advanceTurn(s, 0);
    // sheet: if either player ends up with one card, they must call UNO
    if (s.hands[seatId].length === 1) updateUnoPending(s, seatId);
    else if (s.hands[target.id].length === 1) updateUnoPending(s, target.id);
    return { ok: true };
  }
  if ((s.variant === 'allwild' || s.variant === 'flex') && s.pendingTarget) {
    const amt = s.pendingTarget.amount || 2;
    if (action.t !== 'targetPlayer') return { ok: false, error: 'Choose a player to draw ' + amt + ' cards.' };
    if (s.pendingTarget.by !== seatId) return { ok: false, error: 'Not your target to choose.' };
    const target = seatById(s, action.target);
    if (!target || target.id === seatId) return { ok: false, error: 'Choose another player.' };
    s.pendingTarget = null;
    s.moveNo++;
    s.lastAction = { type: 'targetedDraw', by: seatId, target: target.id };
    drawCards(s, target.id, amt);
    log(s, seatById(s, seatId).name + ' targets ' + target.name + ' — ' + target.name + ' draws ' + amt + ' cards (and keeps their turn).');
    if (s.pendingWin && s.hands[s.pendingWin].length === 0) { finishRound(s, s.pendingWin); return { ok: true }; }
    advanceTurn(s, 0);
    return { ok: true };
  }

  /* ---- UNO Attack: launcher presses, Mega Hit deflections, WAA victim pick ---- */
  if (s.variant === 'attack') {
    if (action.t === 'attackPress') {
      if (!s.pendingHit || s.pendingHit.target !== seatId) return { ok: false, error: 'Not your hit to take.' };
      return attackPress(s, seatId);
    }
    if (action.t === 'attackPick') {
      const pa = s.pendingAttack;
      if (!pa || pa.byId !== seatId) return { ok: false, error: 'No Wild Attack-Attack is waiting for a victim.' };
      const tgt = seatById(s, action.target);
      if (!tgt || tgt.id === seatId) return { ok: false, error: 'Choose another player to attack.' };
      s.pendingHit = { presses: pa.presses || 2, pressesLeft: pa.presses || 2, target: tgt.id, firstBy: pa.byId, deflected: false, wata: true, lastLaunched: 0, starter: !!pa.starter };
      s.pendingAttack = null;
      s.moveNo++;
      s.lastAction = { type: 'attackPick', by: seatId, target: tgt.id };
      log(s, seatById(s, seatId).name + ' unleashes Wild Attack-Attack on ' + tgt.name + ' — hit that launcher ' + (pa.presses || 2) + '×!');
      return { ok: true };
    }
    if (action.t === 'attackDraw') {
      if (s.pendingHit || s.pendingAttack) return { ok: false, error: 'Resolve the Hit first!' };
      if (turnSeat(s).id !== seatId) return { ok: false, error: 'It is not your turn.' };
      const n = attackLaunchCount(s);
      if (n > 0) drawCards(s, seatId, n);
      s.moveNo++;
      s.lastAction = { type: 'attackDraw', by: seatId, launched: n };
      log(s, seatById(s, seatId).name + ' hits the launcher — ' + (n ? n + ' card' + (n === 1 ? '' : 's') + ' flew out!' : 'nothing came out.'));
      advanceTurn(s, 0);
      return { ok: true };
    }
    if (s.pendingAttack) return { ok: false, error: 'Choose who takes the Attack-Attack first!' };
    if (s.pendingHit && !s.pendingHit.starter) {
      if (s.pendingHit.target !== seatId) return { ok: false, error: 'A Hit is incoming — only the hit player can act.' };
      if (action.t !== 'playCard') return { ok: false, error: 'Press the launcher, or deflect with a Hit card!' };
      const c = s.hands[seatId].find(x => x.uid === action.uid);
      if (!c) return { ok: false, error: 'Card not in your hand.' };
      if (c.value !== 'H1' && c.value !== 'H2' && c.value !== 'WAA') return { ok: false, error: 'Only a Hit card (Hit 1, Hit 2, Wild Attack-Attack) can deflect!' };
      if (c.value === 'WAA' && !paletteOf(s).includes(action.color)) return { ok: false, error: 'Choose a colour for the Wild Attack-Attack.' };
      const ph = s.pendingHit;
      const dSeat = seatById(s, seatId);
      s.hands[seatId].splice(s.hands[seatId].indexOf(c), 1);
      s.discard.push(c);
      if (c.value === 'WAA') { s.currentColor = action.color; s.currentValue = null; }
      else { s.currentColor = c.color; s.currentValue = c.value; }
      s.drawnUid = null;
      s.moveNo++;
      s.lastAction = { type: 'play', by: seatId, uid: c.uid, color: c.color, value: c.value };
      if (c.value === 'WAA') {
        const total = ph.presses + 2;
        s.pendingHit = null;
        s.pendingAttack = { byId: seatId, presses: total, starter: false };
        if (s.hands[seatId].length === 0) s.attackDeferWin = seatId;
        log(s, dSeat.name + ' DEFLECTS the Mega Hit with Wild Attack-Attack! The stack grows to ' + total + ' — choose who takes ALL of them!');
      } else {
        const addN = c.value === 'H1' ? 1 : 2;
        const nt = s.seats[stepIdx(s, s.seats.findIndex(x => x.id === seatId), 1)].id;
        ph.presses += addN;
        ph.pressesLeft = ph.presses;
        ph.target = nt;
        ph.deflected = true;
        ph.wata = false;
        if (s.hands[seatId].length === 0) s.attackDeferWin = seatId;
        log(s, dSeat.name + ' DEFLECTS the Mega Hit with ' + VALUE_LABEL[c.value] + '! The stack is now ' + ph.presses + ' — ' + seatById(s, nt).name + ' must press ' + ph.presses + '× (or deflect again)!');
      }
      return { ok: true };
    }
    if (s.pendingHit) return { ok: false, error: 'The launcher must be hit first!' };
  }

  /* ---- UNO Spin: wheel choices and the shout race ---- */
  if (s.variant === 'spin' || s.variant === 'spin2') {
    if (action.t === 'spinChoice' || action.t === 'shout') return applySpinChoice(s, seatId, action);
    if (s.pendingSpinChoice || s.pendingTour || s.pendingShout) return { ok: false, error: 'The wheel must be resolved first!' };
  }

  if (turnSeat(s).id !== seatId) return { ok: false, error: 'It is not your turn.' };
  const seat = turnSeat(s);
  const hand = s.hands[seatId];
  if (s.pendingChallenge) return { ok: false, error: 'A Wild Draw Four challenge is happening — resolve it first.' };

  if (action.t === 'draw') {
    if (s.drawnUid) return { ok: false, error: 'Play the drawn card or pass first.' };
    const card = drawOne(s);
    if (!card) { advanceTurn(s, 0); s.moveNo++; return { ok: true }; }
    hand.push(card);
    teamsTagCheck(s, seatId); // Teams: drawing while your partner is out tags them back in
    s.moveNo++;
    s.lastAction = { type: 'draw', by: seatId, uid: card.uid };
    log(s, seat.name + ' drew a card.');
    const drawnPlayable = matches(card, s)
      && !((s.variant === 'spin' || s.variant === 'spin2') && card.value === 'W4' && spinWd4Blocked(s, seatId, card));
    if (drawnPlayable) {
      s.drawnUid = card.uid; // may play just this card
    } else {
      if (s.variant === 'teams' && s.pendingTeamPlay && s.pendingTeamPlay.partner === seatId) {
        if (s.pendingTeamPlay.hadPlayable) {
          drawCards(s, s.pendingTeamPlay.by, 2);
          log(s, seatById(s, s.pendingTeamPlay.partner).name + ' could not play — ' + seatById(s, s.pendingTeamPlay.by).name + ' draws 2 (Wild Team Play penalty)!');
        }
        s.pendingTeamPlay = null;
      }
      advanceTurn(s, 0);
    }
    return { ok: true };
  }

  if (action.t === 'pass') {
    if (!s.drawnUid) return { ok: false, error: 'Nothing to pass on.' };
    s.drawnUid = null;
    s.moveNo++;
    s.lastAction = { type: 'pass', by: seatId };
    if (s.variant === 'teams' && s.pendingTeamPlay && s.pendingTeamPlay.partner === seatId) {
      if (s.pendingTeamPlay.hadPlayable) {
        drawCards(s, s.pendingTeamPlay.by, 2);
        log(s, seatById(s, s.pendingTeamPlay.partner).name + ' could not play — ' + seatById(s, s.pendingTeamPlay.by).name + ' draws 2 (Wild Team Play penalty)!');
      }
      s.pendingTeamPlay = null;
    }
    log(s, seat.name + ' passed.');
    advanceTurn(s, 0);
    return { ok: true };
  }

  if (action.t === 'playCard') {
    const card = hand.find(c => c.uid === action.uid);
    if (!card) return { ok: false, error: 'Card not in your hand.' };
    if (s.drawnUid && card.uid !== s.drawnUid) return { ok: false, error: 'You may only play the card you just drew.' };
    // Flex: a flex-side play needs a flex card and a green Power Card;
    // a flex number may also match via its flex colour.
    const flexed = s.variant === 'flex' && !!action.flex;
    if (flexed) {
      if (!cardHasFlex(card)) return { ok: false, error: 'That card has no flex side.' };
      if (s.power[seatId] !== 'green') return { ok: false, error: 'Your Power Card is red — you cannot use flex sides.' };
    }
    const flexColourMatch = flexed && !!card.flexColor && card.flexColor === s.currentColor;
    if (!matches(card, s) && !flexColourMatch) return { ok: false, error: 'That card does not match the discard pile.' };
    if ((s.variant === 'spin' || s.variant === 'spin2') && card.value === 'W4' && spinWd4Blocked(s, seatId, card))
      return { ok: false, error: 'You have a card matching the colour — Wild Draw Four cannot be played!' };

    const f = faceOf(s, card);
    const prevColor = s.currentColor;
    const playsBefore = s.spinPlays || 0;

    // wild color choice (All Wild has no colours — nothing to choose)
    if (f.color === null) {
      if (s.variant === 'allwild') {
        s.currentValue = f.value;
      } else {
        const color = action.color;
        if (!paletteOf(s).includes(color)) return { ok: false, error: 'Choose a color for the wild card.' };
        s.currentColor = color;
        s.currentValue = null;
      }
    } else {
      s.currentColor = f.color;
      s.currentValue = f.value;
    }

    hand.splice(hand.indexOf(card), 1);
    s.discard.push(card);
    s.drawnUid = null;
    s.moveNo++;
    s.lastAction = { type: 'play', by: seatId, uid: card.uid, color: f.color, value: f.value, wildColor: f.color === null ? s.currentColor : null };

    // effects
    const n = s.seats.length;
    const nextSeatId = () => s.seats[(((s.turnIdx + s.dir) % n) + n) % n].id;
    let flipLog = null;
    let extraLog = null;
    if (f.value === 'S') {
      advanceTurn(s, 1);
    } else if (f.value === 'SE') {
      advanceTurn(s, n - 1); // Skip Everyone: turn comes straight back to you
    } else if (f.value === 'WS2') {
      advanceTurn(s, Math.min(2, n - 1)); // Wild Skip Two: next two players lose their turns
    } else if (f.value === 'R') {
      s.dir *= -1;
      advanceTurn(s, n === 2 ? 1 : 0);
    } else if (f.value === 'D1') {
      drawCards(s, nextSeatId(), 1);
      advanceTurn(s, 1);
    } else if (f.value === 'D2') {
      drawCards(s, nextSeatId(), 2);
      advanceTurn(s, 1);
    } else if (f.value === 'D5') {
      drawCards(s, nextSeatId(), 5);
      advanceTurn(s, 1);
    } else if (f.value === 'W4' && s.variant === 'allwild') {
      drawCards(s, nextSeatId(), 4);
      advanceTurn(s, 1);
    } else if (f.value === 'W4' && s.variant === 'spin') {
      const w4t = nextSeatId();
      drawCards(s, w4t, 4);
      advanceTurn(s, 1);
      extraLog = seat.name + ' played Wild Draw Four! ' + seatById(s, w4t).name + ' draws 4 cards and loses their turn.';
    } else if (f.value === 'W4' || f.value === 'W2' || f.value === 'WDC') {
      // Official rule (Classic + Flip): freeze the turn — the next
      // player may accept the draw or challenge the play.
      s.pendingChallenge = { by: seatId, target: nextSeatId(), colorBefore: prevColor, chosenColor: s.currentColor, kind: f.value, uid: card.uid };
      const tgName = seatById(s, s.pendingChallenge.target).name;
      const cn = f.value === 'W4' ? 'Wild Draw Four' : f.value === 'W2' ? 'Wild Draw Two' : 'Wild Draw Color';
      const must = f.value === 'WDC'
        ? 'must draw until they get a ' + colorName(s.currentColor) + ' card'
        : 'must draw ' + (f.value === 'W4' ? 4 : 2) + ' cards';
      extraLog = seat.name + ' played ' + cn + '! ' + tgName + ' ' + must + ' — or challenge!';
    } else if (f.value === 'WTD2') {
      s.pendingTarget = { by: seatId, kind: 'WTD2' };
      if (hand.length === 0 && !s.pendingWin) s.pendingWin = seatId;
      extraLog = seat.name + ' played Wild Targeted Draw Two! Choose who draws 2 cards.';
    } else if (f.value === 'WFS') {
      if (hand.length === 0) {
        extraLog = seat.name + ' played Wild Forced Swap — out of cards!';
      } else {
        s.pendingSwap = { by: seatId };
        extraLog = seat.name + ' played Wild Forced Swap! Choose a player to swap hands with.';
      }
    } else if (f.value === 'FS') {
      if (flexed) advanceTurn(s, n - 1); // Flex Skip flex side: SKIP ALL — turn returns to you
      else advanceTurn(s, 1);            // regular side: classic Skip
    } else if (f.value === 'FR') {
      s.dir *= -1;
      if (flexed) advanceTurn(s, 1);     // flex side: Reverse then Skip (2P: you go again)
      else advanceTurn(s, n === 2 ? 1 : 0);
    } else if (f.value === 'FD2') {
      if (flexed) {
        for (const x of s.seats) if (x.id !== seatId) drawCards(s, x.id, 1);
        advanceTurn(s, 0);               // everyone else draws 1; next player keeps their turn
      } else {
        drawCards(s, nextSeatId(), 2);
        advanceTurn(s, 1);
      }
    } else if (f.value === 'FWT') {
      if (flexed) {
        s.pendingTarget = { by: seatId, kind: 'FW2', amount: 2 };
        if (hand.length === 0 && !s.pendingWin) s.pendingWin = seatId;
        extraLog = seat.name + ' played Flex Wild Target Draw 2 (flex side)! Choose who draws 2 cards.';
      } else {
        advanceTurn(s, 0);               // regular side: classic Wild
      }
    } else if (f.value === 'FWA') {
      if (flexed) {
        for (const x of s.seats) if (x.id !== seatId) drawCards(s, x.id, 2);
        advanceTurn(s, 0);               // every other player draws 2; nobody loses a turn
      } else {
        advanceTurn(s, 0);               // regular side: classic Wild
      }
    } else if (f.value === 'FW4') {
      if (flexed) {
        s.pendingTarget = { by: seatId, kind: 'FW4', amount: 4 };
        if (hand.length === 0 && !s.pendingWin) s.pendingWin = seatId;
        extraLog = seat.name + ' played Flex Wild Draw Four (flex side, unchallengeable)! Choose who draws 4 cards.';
      } else {
        s.pendingChallenge = { by: seatId, target: nextSeatId(), colorBefore: prevColor, chosenColor: s.currentColor, kind: 'FW4', uid: card.uid };
        const tgName = seatById(s, s.pendingChallenge.target).name;
        extraLog = seat.name + ' played Flex Wild Draw Four! ' + tgName + ' must draw 4 cards — or challenge!';
      }
    } else if (f.value === 'WAF') {
      for (const x of s.seats) s.power[x.id] = s.power[x.id] === 'green' ? 'red' : 'green';
      advanceTurn(s, 0);
      extraLog = seat.name + ' played Wild All Flip! Everyone flips their Power Card.';
    } else if (f.value === 'WTP') {
      const partnerId = teamsPartnerId(s, seatId);
      const pIdx = s.seats.findIndex(x => x.id === partnerId);
      if (!partnerId || s.hands[partnerId].length === 0) {
        drawCards(s, seatId, 2);
        extraLog = seat.name + ' played Wild Team Play! Their partner is out and cannot play — ' + seat.name + ' draws 2!';
        s.turnIdx = pIdx >= 0 ? pIdx : s.turnIdx;
        advanceTurn(s, 0); // play continues from the partner's position (skipping anyone out)
      } else {
        s.pendingTeamPlay = { by: seatId, partner: partnerId, hadPlayable: playableCards(s, partnerId).length > 0 };
        s.turnIdx = pIdx; // play jumps straight to the partner
        extraLog = seat.name + ' played Wild Team Play! Play jumps to partner ' + seatById(s, partnerId).name + '!';
      }
    } else if (f.value === 'WTDF') {
      const tgt = nextSeatId();
      const tgtPartner = teamsPartnerId(s, tgt);
      s._tagDefer = true;
      drawCards(s, tgt, 2);
      if (tgtPartner) drawCards(s, tgtPartner, 2);
      s._tagDefer = false;
      teamsTagCheck(s, tgt);
      if (tgtPartner) teamsTagCheck(s, tgtPartner);
      advanceTurn(s, 1); // the next player draws 2 and loses their turn
    } else if (f.value === 'DA' && s.variant === 'attack') {
      const col = f.color;
      let shedN = 0;
      for (let i = hand.length - 1; i >= 0; i--) {
        if (hand[i].color === col && hand[i].value !== 'DA') { s.discard.push(hand[i]); hand.splice(i, 1); shedN++; }
      }
      extraLog = seat.name + ' played Discard All! All ' + shedN + ' other ' + colorName(col) + ' cards fly onto the pile!';
      advanceTurn(s, 0);
    } else if ((f.value === 'H1' || f.value === 'H2') && s.variant === 'attack') {
      const pr = f.value === 'H1' ? 1 : 2;
      const vic = s.seats[stepIdx(s, s.turnIdx, 1)];
      s.pendingHit = { presses: pr, pressesLeft: pr, target: vic.id, firstBy: seatId, deflected: false, wata: false, lastLaunched: 0, starter: false };
      if (hand.length === 0) s.attackDeferWin = seatId;
      extraLog = seat.name + ' plays ' + VALUE_LABEL[f.value] + '! ' + vic.name + ' must hit the launcher ' + pr + '× (or deflect with a Hit card)!';
    } else if (f.value === 'WAA' && s.variant === 'attack') {
      s.pendingAttack = { byId: seatId, presses: 2, starter: false };
      if (hand.length === 0) s.attackDeferWin = seatId;
      extraLog = seat.name + ' plays Wild Attack-Attack! Choose ANY player to take 2 launcher hits!';
    } else if (card.passSymbol && s.variant === 'teams') {
      teamsStartExchange(s, seatId, teamsPartnerId(s, seatId));
      // the turn advances when the exchange completes (teamsAfterPlay rechecks going-out then)
    } else if (f.value === 'F') {
      // flip the whole game to the other side: discard pile reverses
      // (the Flip card just played ends up at the bottom) and play
      // continues against the new top card's other face
      s.side = s.side === 'dark' ? 'light' : 'dark';
      s.discard.reverse();
      const nf = faceOf(s, s.discard[s.discard.length - 1]);
      if (nf.color === null) { s.currentColor = prevColor; s.currentValue = null; }
      else { s.currentColor = nf.color; s.currentValue = nf.value; }
      flipLog = seat.name + ' flipped the deck to the ' + (s.side === 'dark' ? 'DARK' : 'LIGHT') + ' side!';
    } else if (card.spin && (s.variant === 'spin' || s.variant === 'spin2')) {
      if (hand.length === 0) s.spinDeferWin = seatId;
      if (s.variant === 'spin') {
        advanceTurn(s, 0); // the NEXT player must spin — spinning replaces their whole turn
        spinRoll(s, turnSeat(s).id);
        extraLog = seat.name + ' played a Spin card! ' + turnSeat(s).name + ' must spin the wheel instead of playing!';
      } else {
        spinRoll(s, seatId);
        extraLog = seat.name + ' played a Spin card and spins the wheel right away!';
      }
    } else {
      advanceTurn(s, 0);
    }

    const label = VALUE_LABEL[f.value];
    if (flipLog) log(s, flipLog);
    else if (extraLog) log(s, extraLog);
    else if (f.color === null && s.variant !== 'allwild') {
      log(s, seat.name + ' played ' + label + ' → ' + colorName(s.currentColor));
    } else {
      log(s, seat.name + ' played ' + label);
    }

    flexPowerAfterPlay(s, seatId, card, flexed);

    if (s.variant === 'teams') {
      if (s.pendingTeamPlay && s.pendingTeamPlay.partner === seatId) s.pendingTeamPlay = null;
      teamsAfterPlay(s, seatId);
      if (s.phase === 'playing') updateUnoPending(s, seatId);
    } else if (hand.length === 0 && !s.pendingChallenge && !s.pendingTarget && !s.pendingAttack && !s.pendingSpin && !s.spinDeferWin && !s.attackDeferWin) {
      finishRound(s, seatId);
    } else {
      updateUnoPending(s, seatId);
    }
    // UNO Spin 2025 wheel '2x': the first plain card does not end the turn —
    // the same player must play a second card on whatever is now on top.
    if (s.variant === 'spin2' && s.spin2x && s.phase === 'playing' && !card.spin && f.value !== 'W4' && !s.pendingChallenge && playsBefore === 0) {
      s.turnIdx = s.seats.indexOf(seat);
      s.spinPlays = 1;
      log(s, seat.name + ' plays a SECOND card (2x)!');
    }
    return { ok: true };
  }

  return { ok: false, error: 'Unknown action.' };
}


/* ---------------- UNO Attack + UNO Spin helpers ---------------- */

const stepIdx = (s, i, k) => { const n = s.seats.length; return (((i + s.dir * k) % n) + n) % n; };

/* Attack launcher: one button press launches a believable handful of
   cards (weighted 0-5, usually 1-2, sometimes none at all). */
function attackLaunchCount(s) {
  const r = Math.random();
  return r < 0.30 ? 0 : r < 0.62 ? 1 : r < 0.82 ? 2 : r < 0.94 ? 3 : r < 0.99 ? 4 : 5;
}

function attackState(s) {
  if (s.variant !== 'attack') return null;
  if (s.pendingHit) {
    const ph = s.pendingHit;
    return {
      phase: 'hit', presses: ph.presses, pressesLeft: ph.pressesLeft,
      target: ph.target, targetName: seatById(s, ph.target).name,
      deflected: !!ph.deflected, wata: !!ph.wata, starter: !!ph.starter,
      firstBy: ph.firstBy, lastLaunched: ph.lastLaunched || 0,
    };
  }
  if (s.pendingAttack) {
    return {
      phase: 'pick', presses: s.pendingAttack.presses, byId: s.pendingAttack.byId,
      starter: !!s.pendingAttack.starter,
    };
  }
  return { phase: 'idle' };
}

/* one launcher press for a player taking a Hit */
function attackPress(s, seatId) {
  const ph = s.pendingHit;
  const seat = seatById(s, seatId);
  const n = attackLaunchCount(s);
  if (n > 0) drawCards(s, seatId, n);
  ph.pressesLeft--;
  ph.lastLaunched = n;
  s.moveNo++;
  s.lastAction = { type: 'attackPress', by: seatId, presses: ph.presses, left: ph.pressesLeft, launched: n };
  log(s, seat.name + ' hits the launcher — ' + (n ? n + ' card' + (n === 1 ? '' : 's') + ' launched!' : 'nothing came out.'));
  if (ph.pressesLeft > 0) return { ok: true };
  const done = ph;
  s.pendingHit = null;
  if (s.attackDeferWin && s.hands[s.attackDeferWin].length === 0) {
    const w = s.attackDeferWin;
    s.attackDeferWin = null;
    finishRound(s, w);
    return { ok: true };
  }
  s.attackDeferWin = null;
  if (done.starter) {
    s.turnIdx = stepIdx(s, s.seats.findIndex(x => x.id === seatId), 1); // first-card Hit: play begins after the victim
  } else if (done.wata || !done.deflected) {
    s.turnIdx = stepIdx(s, s.seats.findIndex(x => x.id === seatId), 1); // plain hit / WAA: the victim's turn is spent — play moves past them
  } else {
    s.turnIdx = stepIdx(s, s.seats.findIndex(x => x.id === done.firstBy), 1); // Mega Hit stack: next after the first Hit card's player (sheet)
  }
  return { ok: true };
}

/* Spin rule: a Wild Draw Four may only be played with NO card matching
   the discard colour in hand (Wild cards count as a match). */
function spinWd4Blocked(s, seatId, wd4) {
  return s.hands[seatId].some(c => c !== wd4 && (c.color === null || c.color === s.currentColor));
}

function spinState(s) {
  if (s.variant !== 'spin' && s.variant !== 'spin2') return null;
  return {
    segment: s.spinSegment ? s.spinSegment.type : null,
    segmentColor: s.spinSegment ? (s.spinSegment.color || null) : null,
    byId: s.spinSegment ? s.spinSegment.byId : null,
    rollId: s.spinRollId,
    choiceType: s.pendingSpinChoice ? s.pendingSpinChoice.type : null,
    choiceSeat: s.pendingSpinChoice ? s.pendingSpinChoice.seatId : null,
    tour: s.pendingTour ? { current: s.pendingTour.current, mustSwap: !!s.pendingTour.mustSwap, seenCount: s.pendingTour.seen.length, total: s.seats.length } : null,
    shout: s.pendingShout ? { label: s.pendingShout.label, byId: s.pendingShout.byId } : null,
    reveal: (s.spinReveal && s.phase === 'playing') ? { seatId: s.spinReveal.seatId, uids: s.spinReveal.uids.filter(u => s.hands[s.spinReveal.seatId].some(c => c.uid === u)) } : null,
    x2: !!s.spin2x,
    plays: s.spinPlays || 0,
  };
}

/* The wheel has spoken and nobody owes a choice any more: finish the
   round if the spinner went out with their Spin card, else play passes
   to the player after the spinner (original) / next player (2025). */
function spinFinish(s) {
  s.pendingSpin = null;
  s.pendingSpinChoice = null;
  s.pendingTour = null;
  s.pendingShout = null;
  if (s.spinDeferWin) {
    const w = s.spinDeferWin;
    s.spinDeferWin = null;
    if (s.hands[w].length === 0) { finishRound(s, w); return; }
  }
  advanceTurn(s, 0);
}

/* Roll the wheel for spinnerId. Original edition: the spinner is the
   player whose turn the Spin card interrupted (spin replaces their
   turn). 2025 edition: the spinner is the player who played the card. */
function spinRoll(s, spinnerId) {
  s.spinRollId++;
  s.spinReveal = null;
  const nm = seatById(s, spinnerId).name;
  s.pendingSpin = { byId: spinnerId };
  if (s.variant === 'spin2') {
    const segs = ['colorDraw', 'wildColorDraw', 'colorDiscard', 'swapHands', 'x2'];
    const seg = segs[Math.floor(Math.random() * segs.length)];
    const wheelColor = COLORS[Math.floor(Math.random() * 4)];
    s.spinSegment = { type: seg, byId: spinnerId, color: wheelColor };
    if (seg === 'colorDraw') {
      const got = drawUntilColor(s, spinnerId, wheelColor, 0);
      log(s, 'The wheel lands on COLOR DRAW! ' + nm + ' draws until they reveal a ' + colorName(wheelColor) + ' card (' + got + ' drawn, all kept).');
      spinFinish(s);
    } else if (seg === 'x2') {
      s.spin2x = true;
      log(s, 'The wheel lands on 2x! From now on everyone plays TWO cards per turn — until the wheel spins again.');
      spinFinish(s);
    } else {
      s.pendingSpinChoice = { type: seg, seatId: spinnerId };
      const lbl = { wildColorDraw: 'WILD COLOR DRAW', colorDiscard: 'COLOR DISCARD', swapHands: 'SWAP HANDS' }[seg];
      log(s, 'The wheel lands on ' + lbl + ' — ' + nm + ' must choose!');
    }
    return;
  }
  const segs = ['almostUno', 'discardNumber', 'discardColor', 'drawStar', 'showHand', 'worldTour', 'sweet', 'unoSpin', 'draw2'];
  const seg = segs[Math.floor(Math.random() * segs.length)];
  s.spinSegment = { type: seg, byId: spinnerId, color: null };
  if (seg === 'almostUno') {
    const hand = s.hands[spinnerId];
    if (hand.length > 2) {
      const keep = hand.slice().sort((a, b) => cardPoints(s, b) - cardPoints(s, a)).slice(0, 2);
      const toss = hand.filter(c => !keep.includes(c));
      s.hands[spinnerId] = keep;
      for (const c of toss) s.discard.push(c);
      log(s, 'ALMOST UNO! ' + nm + ' discards down to just 2 cards!');
    } else {
      log(s, 'ALMOST UNO! ' + nm + ' already has only ' + hand.length + ' cards — nothing to shed!');
    }
    spinFinish(s);
  } else if (seg === 'drawStar') {
    let got = 0;
    for (let guard = 0; guard < 80; guard++) {
      const before = s.hands[spinnerId].length;
      drawCards(s, spinnerId, 1);
      if (s.hands[spinnerId].length === before) break;
      got++;
      const nc = s.hands[spinnerId][s.hands[spinnerId].length - 1];
      if (nc.color === null || (nc.value >= '6' && nc.value <= '9')) break;
    }
    log(s, 'DRAW STAR! ' + nm + ' draws until a Star or Wild card appears (' + got + ' cards kept).');
    spinFinish(s);
  } else if (seg === 'showHand') {
    s.spinReveal = { seatId: spinnerId, uids: s.hands[spinnerId].map(c => c.uid) };
    log(s, 'SHOW HAND! ' + nm + ' proudly reveals their whole hand to the table!');
    spinFinish(s);
  } else if (seg === 'draw2') {
    for (const x of s.seats) if (x.id !== spinnerId) drawCards(s, x.id, 2);
    log(s, 'DRAW 2! Everyone except ' + nm + ' draws 2 cards!');
    spinFinish(s);
  } else if (seg === 'discardNumber') {
    s.pendingSpinChoice = { type: seg, seatId: spinnerId };
    log(s, 'DISCARD NUMBER! ' + nm + ' names a number and discards every card of that number!');
  } else if (seg === 'discardColor') {
    s.pendingSpinChoice = { type: seg, seatId: spinnerId };
    log(s, 'DISCARD COLOR! ' + nm + ' names a colour and may shed all of it!');
  } else if (seg === 'worldTour') {
    s.pendingTour = { spinnerId, seen: [spinnerId], current: spinnerId, mustSwap: true };
    log(s, 'WORLD TOUR! ' + nm + ' must trade hands with another player — then the tour passes on!');
  } else {
    const shoutLabel = seg === 'sweet' ? 'SWEET NIBLETS!' : 'UNO SPIN!';
    s.pendingShout = { byId: spinnerId, label: shoutLabel };
    log(s, shoutLabel + ' Everyone shouts it — first to yell discards a card of their choice!');
  }
}

/* Resolve a wheel outcome that needs a human-style choice (also the
   shout race for SWEET NIBLETS! / UNO SPIN!). */
function applySpinChoice(s, seatId, action) {
  const seat = seatById(s, seatId);
  if (s.pendingShout) {
    if (action.t !== 'shout') return { ok: false, error: 'Shout ' + s.pendingShout.label + ' first — first to yell discards a card!' };
    if (seatId === s.pendingShout.byId) return { ok: false, error: 'The spinner cannot win their own shout!' };
    if (s.hands[seatId].length === 0) return { ok: false, error: 'You have no cards to discard.' };
    const lbl = s.pendingShout.label;
    s.pendingShout = null;
    s.pendingSpinChoice = { type: 'shoutDiscard', seatId };
    s.turnIdx = s.seats.findIndex(x => x.id === seatId); // play resumes after the shout winner
    s.moveNo++;
    s.lastAction = { type: 'spinShout', by: seatId, label: lbl };
    log(s, seat.name + ' yells ' + lbl + ' first — discard any one card!');
    return { ok: true };
  }
  if (s.pendingTour) {
    const pt = s.pendingTour;
    if (pt.current !== seatId) return { ok: false, error: 'The tour is with ' + seatById(s, pt.current).name + ' right now.' };
    if (action.keep && !pt.mustSwap) {
      s.moveNo++;
      s.lastAction = { type: 'spinTourKeep', by: seatId };
      log(s, seat.name + ' keeps the tour hand — World Tour over!');
      spinFinish(s);
      return { ok: true };
    }
    const tgt = seatById(s, action.target);
    if (!tgt || tgt.id === seatId || pt.seen.includes(action.target)) return { ok: false, error: 'Choose a player who has not been visited on the tour yet.' };
    const mine = s.hands[seatId];
    s.hands[seatId] = s.hands[action.target];
    s.hands[action.target] = mine;
    pt.seen.push(action.target);
    pt.current = action.target;
    pt.mustSwap = false;
    s.moveNo++;
    s.lastAction = { type: 'spinTourSwap', by: seatId, target: action.target };
    log(s, seat.name + ' trades hands with ' + tgt.name + ' — the tour passes to ' + tgt.name + '!');
    if (pt.seen.length >= s.seats.length) {
      log(s, tgt.name + ' is last on the tour and must keep the hand that is left. World Tour over!');
      spinFinish(s);
    }
    return { ok: true };
  }
  const pc = s.pendingSpinChoice;
  if (!pc) return { ok: false, error: 'No wheel choice is pending.' };
  if (pc.seatId !== seatId) return { ok: false, error: 'Not your wheel choice.' };
  const hand = s.hands[seatId];
  if (pc.type === 'shoutDiscard') {
    const card = hand.find(c => c.uid === action.uid);
    if (!card) return { ok: false, error: 'Choose a card in your hand to discard.' };
    hand.splice(hand.indexOf(card), 1);
    s.discard.push(card);
    if (card.color !== null) { s.currentColor = card.color; s.currentValue = card.value; }
    else s.currentValue = card.value;
    s.moveNo++;
    s.lastAction = { type: 'spinShoutDiscard', by: seatId, uid: card.uid };
    log(s, seat.name + ' discards the ' + (card.color ? colorName(card.color) + ' ' : '') + (VALUE_LABEL[card.value] || card.value) + '!');
    if (hand.length === 0) s.spinDeferWin = seatId;
    spinFinish(s);
    return { ok: true };
  }
  if (pc.type === 'discardNumber') {
    const num = String(action.number);
    const tossed = hand.filter(c => c.value === num);
    if (!tossed.length) {
      s.moveNo++;
      s.lastAction = { type: 'spinDiscardNumber', by: seatId, number: num, count: 0 };
      log(s, seat.name + ' has no ' + num + 's to discard — the wheel gives nothing!');
      spinFinish(s);
      return { ok: true };
    }
    const rest = hand.filter(c => c.value !== num);
    s.hands[seatId] = rest;
    for (const c of tossed) s.discard.push(c);
    const top = tossed[tossed.length - 1];
    s.currentColor = top.color;
    s.currentValue = top.value;
    s.moveNo++;
    s.lastAction = { type: 'spinDiscardNumber', by: seatId, number: num, count: tossed.length };
    log(s, seat.name + ' discards all ' + tossed.length + ' card' + (tossed.length === 1 ? '' : 's') + ' of number ' + num + '! The ' + VALUE_LABEL[top.value] + ' is on top now.');
    if (rest.length === 0) s.spinDeferWin = seatId;
    spinFinish(s);
    return { ok: true };
  }
  if (pc.type === 'discardColor') {
    if (!COLORS.includes(action.color)) return { ok: false, error: 'Choose a colour.' };
    const tossed = hand.filter(c => c.color === action.color);
    if (!tossed.length) {
      s.moveNo++;
      s.lastAction = { type: 'spinDiscardColor', by: seatId, color: action.color, count: 0 };
      log(s, seat.name + ' has no ' + colorName(action.color) + ' cards to discard — nothing shed!');
      spinFinish(s);
      return { ok: true };
    }
    const rest = hand.filter(c => c.color !== action.color);
    s.hands[seatId] = rest;
    for (const c of tossed) s.discard.push(c);
    const top = tossed[tossed.length - 1];
    s.currentColor = top.color;
    s.currentValue = top.value;
    s.moveNo++;
    s.lastAction = { type: 'spinDiscardColor', by: seatId, color: action.color, count: tossed.length };
    log(s, seat.name + ' discards all ' + tossed.length + ' ' + colorName(action.color) + ' cards!');
    if (rest.length === 0) s.spinDeferWin = seatId;
    spinFinish(s);
    return { ok: true };
  }
  if (pc.type === 'colorDiscard') {
    if (!COLORS.includes(action.color)) return { ok: false, error: 'Choose a colour.' };
    const moved = hand.filter(c => c.color === action.color);
    s.hands[seatId] = hand.filter(c => c.color !== action.color);
    s.discard = moved.concat(s.discard); // bottom of the pile — the top card is unchanged
    s.moveNo++;
    s.lastAction = { type: 'spinColorDiscard', by: seatId, color: action.color, count: moved.length };
    log(s, seat.name + ' tucks all ' + moved.length + ' ' + colorName(action.color) + ' cards under the BOTTOM of the discard pile!');
    if (s.hands[seatId].length === 0) s.spinDeferWin = seatId;
    spinFinish(s);
    return { ok: true };
  }
  if (pc.type === 'wildColorDraw') {
    if (!COLORS.includes(action.color)) return { ok: false, error: 'Choose a colour.' };
    const got = drawUntilColor(s, seatId, action.color, 0);
    s.moveNo++;
    s.lastAction = { type: 'spinWildColorDraw', by: seatId, color: action.color, got };
    log(s, seat.name + ' draws until a ' + colorName(action.color) + ' card appears (' + got + ' drawn, all kept)!');
    spinFinish(s);
    return { ok: true };
  }
  if (pc.type === 'swapHands') {
    const tgt = seatById(s, action.target);
    if (!tgt || tgt.id === seatId) return { ok: false, error: 'Choose another player to swap hands with.' };
    const mine = s.hands[seatId];
    s.hands[seatId] = s.hands[action.target];
    s.hands[action.target] = mine;
    s.moveNo++;
    s.lastAction = { type: 'spinSwapHands', by: seatId, target: action.target };
    log(s, seat.name + ' swaps hands with ' + tgt.name + '!');
    spinFinish(s);
    return { ok: true };
  }
  return { ok: false, error: 'Unknown wheel choice.' };
}

function spinBotAction(s, seatId) {
  if (s.pendingShout) {
    if (seatId === s.pendingShout.byId || s.hands[seatId].length === 0) return null;
    return { t: 'shout' };
  }
  if (s.pendingTour) {
    const pt = s.pendingTour;
    if (pt.current !== seatId) return null;
    if (!pt.mustSwap && Math.random() < 0.3) return { t: 'spinChoice', keep: true };
    const cands = s.seats.map(x => x.id).filter(id => id !== seatId && !pt.seen.includes(id));
    return { t: 'spinChoice', target: cands[Math.floor(Math.random() * cands.length)] };
  }
  const pc = s.pendingSpinChoice;
  if (!pc) return undefined;
  if (pc.seatId !== seatId) return null;
  const hand = s.hands[seatId];
  const mostColor = () => {
    let bc = 'R', bn = -1;
    for (const c of COLORS) { const n = hand.filter(x => x.color === c).length; if (n > bn) { bn = n; bc = c; } }
    return bc;
  };
  if (pc.type === 'discardNumber') {
    const counts = {};
    for (const c of hand) if (/^\d$/.test(c.value)) counts[c.value] = (counts[c.value] || 0) + 1;
    let bn = '0', bc = -1;
    for (const k in counts) if (counts[k] > bc) { bc = counts[k]; bn = k; }
    return { t: 'spinChoice', number: bn };
  }
  if (pc.type === 'discardColor' || pc.type === 'colorDiscard' || pc.type === 'wildColorDraw') return { t: 'spinChoice', color: mostColor() };
  if (pc.type === 'swapHands') {
    let bt = null, bn = 1e9;
    for (const x of s.seats) { if (x.id === seatId) continue; const cn = s.hands[x.id].length; if (cn < bn) { bn = cn; bt = x.id; } }
    return { t: 'spinChoice', target: bt };
  }
  if (pc.type === 'shoutDiscard') {
    let worst = null, wp = 1e9;
    for (const c of hand) { const pts = cardPoints(s, c); if (pts < wp) { wp = pts; worst = c; } }
    return worst ? { t: 'spinChoice', uid: worst.uid } : null;
  }
  return null;
}

function attackBotAction(s, seatId) {
  if (s.pendingAttack) {
    if (s.pendingAttack.byId !== seatId) return null;
    let bt = null, bn = 1e9;
    for (const x of s.seats) { if (x.id === seatId) continue; const cn = s.hands[x.id].length; if (cn < bn) { bn = cn; bt = x.id; } }
    return { t: 'attackPick', target: bt };
  }
  if (s.pendingHit) {
    if (s.pendingHit.target !== seatId) return null;
    if (s.pendingHit.starter) return { t: 'attackPress' };
    const def = s.hands[seatId].filter(c => c.value === 'H1' || c.value === 'H2' || c.value === 'WAA');
    if (def.length && s.pendingHit.presses <= 3 && Math.random() < 0.6) {
      let pick = def.find(c => c.value === 'H1') || def[0];
      if (s.pendingHit.presses >= 3) pick = def.find(c => c.value === 'WAA') || def.find(c => c.value === 'H2') || pick;
      else if (s.pendingHit.presses >= 2) pick = def.find(c => c.value === 'H2') || pick;
      return { t: 'playCard', uid: pick.uid, color: bestColor(s, seatId) };
    }
    return { t: 'attackPress' };
  }
  return undefined;
}

/* ---------------- bot AI ---------------- */

function bestColor(s, seatId) {
  const pal = paletteOf(s);
  const counts = {};
  for (const c of s.hands[seatId]) {
    const f = faceOf(s, c);
    if (f.color) counts[f.color] = (counts[f.color] || 0) + 1;
  }
  let best = pal[0], bestN = -1;
  for (const k of pal) if ((counts[k] || 0) > bestN) { bestN = counts[k] || 0; best = k; }
  return best;
}

function teamsBotPick(s, seatId) {
  // give away the least valuable card (keep wilds and actions when possible)
  let best = null, bestScore = 1e9;
  for (const c of s.hands[seatId]) {
    const pts = cardPoints(s, c) + Math.random() * 2;
    if (pts < bestScore) { bestScore = pts; best = c; }
  }
  return best ? best.uid : null;
}

/* ================= DOS (original) + DOS Second Edition =================
   Shared ideas: 7-card hands, several matches per turn, shout DOS!
   (unoPending) when down to 2 cards (dos) / 2 or fewer (dos2).
   Original (FRM36): a growing Center Row; match by NUMBER — a single
   card, or two cards that ADD UP to the row card's number (Wild DOS
   counts 2 of any colour; Wild # is any number 1-10 in its colour).
   Colour-match bonuses: at turn end matched row cards leave, the row
   refills to 2, and the player adds 1 hand card to the row per bonus
   (Double Colour Match also makes everyone else draw 1 first).
   If you drew and still cannot match anything, you must add 1 card.
   Second Edition (HNN01): two fixed discard piles; match colour,
   number or symbol; play any number of cards per turn; same-colour
   pairs (Wild DOS fills in as a 2) may add up to a pile's number.
   Action effects played in one turn STACK onto the next player:
   draws apply immediately at turn end, skips advance the turn extra
   steps, and Wild Play Two makes the next player play 2+ cards or
   draw 2 per Wild Play Two and lose their turn. */

function dosFreshTurn() { return { matchedAny: false, hasDrawn: false, bonusDumps: 0, doubleDraws: 0 }; }
function dos2FreshTurn() { return { plays: 0, hasDrawn: false, drawnUid: null, postDrawPlayed: false }; }
const dosCardName = c => (c.value === 'WD' ? 'Wild DOS' : ((c.color ? colorName(c.color) + ' ' : '') + (VALUE_LABEL[c.value] || c.value)));

/* ---- DOS (original) helpers ---- */
const dosFixedNum = c => (c.value === 'WD' ? 2 : c.value === 'WN' ? null : parseInt(c.value, 10));
function dosSlotNum(slot) { const c = slot.card; return c.value === 'WN' ? null : c.value === 'WD' ? 2 : parseInt(c.value, 10); }
function dosSlotColor(slot) { return slot.card.value === 'WD' ? null : slot.card.color; }
function dosEvalMatch(cards, slot) {
  const sn = dosSlotNum(slot);
  const sumRange = cs => cs.reduce((acc, c) => {
    const f = dosFixedNum(c);
    return f === null ? [acc[0] + 1, acc[1] + 10] : [acc[0] + f, acc[1] + f];
  }, [0, 0]);
  let ok = false;
  if (cards.length === 1) {
    ok = sn === null ? true : (() => { const f = dosFixedNum(cards[0]); return f === null ? (sn >= 1 && sn <= 10) : f === sn; })();
  } else {
    const [lo, hi] = sumRange(cards);
    ok = sn === null ? lo <= 10 : (sn >= lo && sn <= hi);
  }
  if (!ok) return null;
  const sc = dosSlotColor(slot);
  const pcs = cards.map(c => (c.value === 'WD' ? null : c.color));
  const D = sc !== null ? sc : (pcs.find(x => x !== null) || 'R');
  const colorBonus = pcs.every(x => x === null || x === D);
  return { kind: cards.length === 1 ? 'single' : 'double', colorBonus };
}
function dosAllMatches(s, seatId) {
  const hand = s.hands[seatId];
  const out = [];
  s.centerRow.forEach((slot, si) => {
    if (slot.matched) return;
    for (let i = 0; i < hand.length; i++) {
      const e1 = dosEvalMatch([hand[i]], slot);
      if (e1) out.push({ slot: si, uids: [hand[i].uid], kind: e1.kind, colorBonus: e1.colorBonus, cards: [hand[i]] });
      for (let j = i + 1; j < hand.length; j++) {
        const e2 = dosEvalMatch([hand[i], hand[j]], slot);
        if (e2) out.push({ slot: si, uids: [hand[i].uid, hand[j].uid], kind: e2.kind, colorBonus: e2.colorBonus, cards: [hand[i], hand[j]] });
      }
    }
  });
  return out;
}
const dosAnyMatch = (s, seatId) => dosAllMatches(s, seatId).length > 0;

function dosPhaseA(s) {
  const dt = s.dosTurn;
  const me = turnSeat(s).id;
  const removed = [];
  s.centerRow = s.centerRow.filter(slot => {
    if (slot.matched) { removed.push(slot.card); for (const c of slot.played) removed.push(c); }
    return !slot.matched;
  });
  if (removed.length) s.discard.push.apply(s.discard, removed);
  if (dt.doubleDraws > 0) {
    log(s, seatById(s, me).name + ' earned a Double Colour Match — everyone else draws ' + dt.doubleDraws + ' card' + (dt.doubleDraws === 1 ? '' : 's') + '!');
    for (const x of s.seats) if (x.id !== me) drawCards(s, x.id, dt.doubleDraws);
  }
  while (s.centerRow.length < 2) {
    const c = drawOne(s);
    if (!c) break;
    s.centerRow.push({ card: c, played: [], matched: false });
  }
}
function dosFinishTurn(s) {
  const me = turnSeat(s).id;
  s.dosTurn = dosFreshTurn();
  s.dosDump = null;
  if (s.hands[me].length === 0) {
    s.unoPending = null;
    finishRound(s, me);
    return;
  }
  advanceTurn(s, 0);
  if (s.hands[me].length === 2 && s.phase === 'playing') {
    s.unoPending = { seat: me, closedBy: turnSeat(s).id };
    s.lastAction = { type: 'dosRisk', by: me };
    log(s, seatById(s, me).name + ' is down to DOS (2 cards) — call DOS before the next player plays!');
  }
}
function dosMatchPlay(s, seatId, action) {
  if (turnSeat(s).id !== seatId) return { ok: false, error: 'Not your turn.' };
  const hand = s.hands[seatId];
  const uids = action.uids || [];
  if (!uids.length || uids.length > 2) return { ok: false, error: 'Pick one card — or two cards that add up to a Center Row number.' };
  if (new Set(uids).size !== uids.length) return { ok: false, error: 'Pick two different cards.' };
  const cards = uids.map(u => hand.find(c => c.uid === u));
  if (cards.some(c => !c)) return { ok: false, error: 'Card not in your hand.' };
  const slot = s.centerRow[action.slot];
  if (!slot) return { ok: false, error: 'That Center Row card is gone.' };
  if (slot.matched) return { ok: false, error: 'You already matched that card this turn.' };
  const ev = dosEvalMatch(cards, slot);
  if (!ev) return { ok: false, error: 'No match — match the number, or play two cards that add up to it.' };
  for (const u of uids) hand.splice(hand.findIndex(c => c.uid === u), 1);
  slot.played.push.apply(slot.played, cards);
  slot.matched = true;
  const dt = s.dosTurn;
  dt.matchedAny = true;
  if (ev.colorBonus) dt.bonusDumps++;
  if (ev.kind === 'double' && ev.colorBonus) dt.doubleDraws++;
  s.moveNo++;
  s.lastAction = { type: 'dosMatch', by: seatId };
  log(s, seatById(s, seatId).name + ' plays ' + cards.map(dosCardName).join(' + ') + ' on the ' + dosCardName(slot.card) + (ev.colorBonus ? ' — COLOUR MATCH BONUS!' : '') + (ev.kind === 'double' ? ' (adds up!)' : ''));
  if (hand.length === 0) { dosPhaseA(s); dosFinishTurn(s); }
  return { ok: true };
}
function dosDrawPlay(s, seatId) {
  if (turnSeat(s).id !== seatId) return { ok: false, error: 'Not your turn.' };
  const dt = s.dosTurn;
  if (dt.matchedAny) return { ok: false, error: 'You already matched cards — press Done to end your turn.' };
  if (dt.hasDrawn) return { ok: false, error: 'You already drew a card.' };
  const hand = s.hands[seatId];
  const before = hand.length;
  drawCards(s, seatId, 1);
  dt.hasDrawn = true;
  s.drawnUid = hand.length > before ? hand[hand.length - 1].uid : null;
  s.moveNo++;
  s.lastAction = { type: 'draw', by: seatId };
  return { ok: true };
}
function dosPass(s, seatId) {
  if (turnSeat(s).id !== seatId) return { ok: false, error: 'Not your turn.' };
  const dt = s.dosTurn;
  const forced = !dt.matchedAny && dt.bonusDumps === 0 && !dosAnyMatch(s, seatId);
  const dumps = forced ? 1 : dt.bonusDumps;
  dosPhaseA(s);
  s.moveNo++;
  s.lastAction = { type: 'dosPass', by: seatId };
  if (dumps > 0) {
    s.dosDump = { seat: seatId, left: dumps, forced: !!forced };
    log(s, forced
      ? seatById(s, seatId).name + ' could not match — add a card face-up to the Center Row!'
      : seatById(s, seatId).name + ' earned a Colour Match Bonus — add ' + dumps + ' card' + (dumps === 1 ? '' : 's') + ' to the Center Row!');
    return { ok: true };
  }
  dosFinishTurn(s);
  return { ok: true };
}

/* ---- DOS Second Edition helpers ---- */
const dos2TopCard = (s, i) => s.piles[i][s.piles[i].length - 1] || null;
function dos2TopNumOf(c) {
  if (!c) return null;
  if (c.value === 'WD') return 2;
  return /^[0-9]+$/.test(c.value) ? parseInt(c.value, 10) : null;
}
function dos2TopColorOf(s, i) {
  const t = dos2TopCard(s, i);
  if (!t) return null;
  return (t.value === 'WD' || t.value === 'WPT') ? (s.pileTopColor[i] || null) : t.color;
}
function dos2SingleOk(s, i, card) {
  const top = dos2TopCard(s, i);
  if (!top) return true;
  if (card.value === 'WPT') return true;
  if (card.value === 'WD') return top.value === 'WD';
  const tc = dos2TopColorOf(s, i);
  if (card.color && tc && card.color === tc) return true;
  const cn = dos2TopNumOf(card), tn = dos2TopNumOf(top);
  if (cn !== null && tn !== null && cn === tn) return true;
  if (['S', 'R', 'D2'].includes(card.value) && card.value === top.value) return true;
  return false;
}
function dos2PairOk(a, b, top) {
  const an = dos2TopNumOf(a), bn = dos2TopNumOf(b), tn = dos2TopNumOf(top);
  if (an === null || bn === null || tn === null) return false;
  const ca = a.value === 'WD' ? null : a.color;
  const cb = b.value === 'WD' ? null : b.color;
  return (ca === null || cb === null || ca === cb) && an + bn === tn;
}
function dos2PendingCheck(s, seatId) {
  const h = s.hands[seatId].length;
  if (h <= 2 && s.phase === 'playing') {
    if (!s.unoPending || s.unoPending.seat !== seatId) {
      const n = s.seats.length;
      const idx = s.seats.findIndex(x => x.id === seatId);
      const nb = s.seats[(((idx + s.dir) % n) + n) % n].id;
      s.unoPending = { seat: seatId, closedBy: nb };
      s.lastAction = { type: 'dosRisk', by: seatId };
      log(s, seatById(s, seatId).name + ' is down to ' + h + ' card' + (h === 1 ? '' : 's') + ' — call DOS before the next player plays!');
    }
  } else if (s.unoPending && s.unoPending.seat === seatId) {
    s.unoPending = null;
  }
}
function dos2Play(s, seatId, action) {
  if (turnSeat(s).id !== seatId) return { ok: false, error: 'Not your turn.' };
  const hand = s.hands[seatId];
  const uids = action.uids || [];
  if (!uids.length || uids.length > 2) return { ok: false, error: 'Pick one card — or two same-colour cards that add up to a pile number.' };
  if (new Set(uids).size !== uids.length) return { ok: false, error: 'Pick two different cards.' };
  const cards = uids.map(u => hand.find(c => c.uid === u));
  if (cards.some(c => !c)) return { ok: false, error: 'Card not in your hand.' };
  const pile = action.pile | 0;
  if (pile !== 0 && pile !== 1) return { ok: false, error: 'Pick a discard pile.' };
  const top = dos2TopCard(s, pile);
  const dt = s.dos2Turn;
  if (dt.hasDrawn && !dt.postDrawPlayed && !uids.includes(dt.drawnUid)) return { ok: false, error: 'You can only play the card you just drew.' };
  if (dt.postDrawPlayed) return { ok: false, error: 'Press Done to end your turn.' };
  const stack = s.dos2Stack;
  const who = seatById(s, seatId).name;
  if (cards.length === 1) {
    const card = cards[0];
    if (!dos2SingleOk(s, pile, card)) return { ok: false, error: 'That does not match that pile — match colour, number or symbol.' };
    if ((card.value === 'WPT' || card.value === 'WD') && !COLORS.includes(action.color)) return { ok: false, error: 'Choose a colour first.' };
    hand.splice(hand.findIndex(c => c.uid === card.uid), 1);
    s.piles[pile].push(card);
    if (card.value === 'S') { stack.skips++; log(s, who + ' plays a Skip — effects stack on the next player.'); }
    else if (card.value === 'R') { s.dir *= -1; log(s, who + ' plays Reverse — direction flips!'); }
    else if (card.value === 'D2') { stack.draws += 2; stack.skips++; log(s, who + ' plays Draw Two — the next player will draw 2 and lose their turn.'); }
    else if (card.value === 'WPT') { stack.wpt++; s.pileTopColor[pile] = action.color; log(s, who + ' plays Wild Play Two (' + colorName(action.color) + ') — the next player must play at least 2 cards!'); }
    else if (card.value === 'WD') { s.pileTopColor[pile] = action.color; log(s, who + ' plays a Wild DOS as a ' + colorName(action.color) + ' 2.'); }
    else { s.pileTopColor[pile] = null; log(s, who + ' plays a ' + dosCardName(card) + '.'); }
    dt.plays += 1;
  } else {
    const [a, b] = cards;
    if (!dos2PairOk(a, b, top)) return { ok: false, error: 'Two-card plays must be same-colour number cards (Wild DOS counts as a 2) that add up to the pile card.' };
    for (const u of uids) hand.splice(hand.findIndex(c => c.uid === u), 1);
    let firstC = a, secondC = b;
    if (a.value === 'WD' && b.value !== 'WD') { firstC = b; secondC = a; }
    s.piles[pile].push(firstC, secondC);
    s.pileTopColor[pile] = secondC.value === 'WD' ? firstC.color : null;
    dt.plays += 2;
    log(s, who + ' plays ' + dosCardName(a) + ' + ' + dosCardName(b) + ' — they add up!');
  }
  s.moveNo++;
  s.lastAction = { type: 'dosMatch', by: seatId };
  dos2PendingCheck(s, seatId);
  if (dt.hasDrawn && !dt.postDrawPlayed && uids.includes(dt.drawnUid)) {
    dt.postDrawPlayed = true;
    dos2Finalize(s);
    return { ok: true };
  }
  if (hand.length === 0) dos2Finalize(s);
  return { ok: true };
}
function dos2DrawPlay(s, seatId) {
  if (turnSeat(s).id !== seatId) return { ok: false, error: 'Not your turn.' };
  const dt = s.dos2Turn;
  if (s.dos2Must && s.dos2Must.seat === seatId) return { ok: false, error: 'Wild Play Two! You must play at least 2 cards — no drawing.' };
  if (dt.plays > 0) return { ok: false, error: 'You already played cards — press Done to end your turn.' };
  if (dt.hasDrawn) return { ok: false, error: 'You already drew a card.' };
  const hand = s.hands[seatId];
  const before = hand.length;
  drawCards(s, seatId, 1);
  dt.hasDrawn = true;
  dt.drawnUid = hand.length > before ? hand[hand.length - 1].uid : null;
  s.drawnUid = dt.drawnUid;
  s.moveNo++;
  s.lastAction = { type: 'draw', by: seatId };
  return { ok: true };
}
function dos2Finalize(s) {
  const me = turnSeat(s).id;
  const meIdx = s.turnIdx;
  const stack = s.dos2Stack;
  const n = s.seats.length;
  const atStep = k => s.seats[(((meIdx + s.dir * k) % n) + n) % n];
  if (s.hands[me].length === 0) {
    if (stack.draws > 0) {
      const t = atStep(1);
      log(s, 'Draw Two cards still count — ' + t.name + ' draws ' + stack.draws + ' cards before scoring.');
      drawCards(s, t.id, stack.draws);
    }
    s.unoPending = null;
    s.dos2Must = null;
    s.dos2Snapshot = null;
    s.dos2Turn = dos2FreshTurn();
    s.dos2Stack = { draws: 0, skips: 0, wpt: 0 };
    s.drawnUid = null;
    finishRound(s, me);
    return;
  }
  let advance = 1 + (stack.skips > 0 ? 1 : 0); // sheet: stacked effects hit ONE next player (draw + skip)
  const T = atStep(1);
  if (stack.draws > 0) drawCards(s, T.id, stack.draws);
  let newMust = null;
  if (stack.wpt > 0) {
    if (dos2CanPlay2(s, T.id)) {
      advance = 1;
      newMust = { seat: T.id, stack: stack.wpt };
    } else {
      const pen = 2 * stack.wpt;
      drawCards(s, T.id, pen);
      advance = 2 + (stack.skips > 0 ? 1 : 0);
      log(s, T.name + ' cannot play 2 cards — draws ' + pen + ' and loses the turn (Wild Play Two)!');
    }
  }
  s.dos2Turn = dos2FreshTurn();
  s.dos2Stack = { draws: 0, skips: 0, wpt: 0 };
  s.drawnUid = null;
  advanceTurn(s, advance - 1);
  if (newMust) {
    s.dos2Must = newMust;
    s.dos2Snapshot = { seat: newMust.seat, hand: s.hands[newMust.seat].slice(), piles: s.piles.map(pl => pl.length), dir: s.dir };
    log(s, T.name + ' must play at least 2 cards this turn!');
  } else {
    s.dos2Must = null;
    s.dos2Snapshot = null;
  }
  if (s.unoPending && s.unoPending.seat === me) {
    s.unoPending.closedBy = turnSeat(s).id;
    if (s.hands[me].length > 2) s.unoPending = null;
  }
  s.lastAction = { type: 'dosPass', by: me };
}
function dos2Pass(s, seatId) {
  if (turnSeat(s).id !== seatId) return { ok: false, error: 'Not your turn.' };
  const must = s.dos2Must;
  if (must && must.seat === seatId && s.dos2Turn.plays < 2) {
    const snap = s.dos2Snapshot;
    if (snap && snap.seat === seatId) {
      s.hands[seatId] = snap.hand.slice();
      s.piles.forEach((pl, i) => { pl.length = snap.piles[i]; });
      s.discard = s.piles[0];
      s.pileTopColor = [null, null];
      s.dir = snap.dir;
    }
    const pen = 2 * must.stack;
    s.dos2Must = null;
    s.dos2Snapshot = null;
    s.dos2Turn = dos2FreshTurn();
    s.dos2Stack = { draws: 0, skips: 0, wpt: 0 };
    s.drawnUid = null;
    drawCards(s, seatId, pen);
    s.moveNo++;
    s.lastAction = { type: 'dosPass', by: seatId };
    log(s, seatById(s, seatId).name + ' could not play 2 cards — the played cards come back, draws ' + pen + ' and loses the turn!');
    advanceTurn(s, 0); // skip only this player
    dos2PendingCheck(s, seatId);
    return { ok: true };
  }
  s.moveNo++;
  dos2Finalize(s);
  return { ok: true };
}
function applyDos(s, seatId, action) {
  if (action.t === 'dosMatch') return s.variant === 'dos' ? dosMatchPlay(s, seatId, action) : dos2Play(s, seatId, action);
  if (action.t === 'draw') return s.variant === 'dos' ? dosDrawPlay(s, seatId) : dos2DrawPlay(s, seatId);
  if (action.t === 'pass') return s.variant === 'dos' ? dosPass(s, seatId) : dos2Pass(s, seatId);
  return { ok: false, error: 'That action is not available in DOS.' };
}

/* ---- DOS2 play-sequence search (Wild Play Two + bot play) ---- */
function dos2TopDesc(s, i) {
  const t = dos2TopCard(s, i);
  return t ? { value: t.value, color: dos2TopColorOf(s, i), num: dos2TopNumOf(t) } : { value: null, color: null, num: null };
}
function dos2DescSingleOk(card, top) {
  if (!top || !top.value) return true;
  if (card.value === 'WPT') return true;
  if (card.value === 'WD') return top.value === 'WD';
  if (card.color && top.color && card.color === top.color) return true;
  const cn = dos2TopNumOf(card);
  if (cn !== null && top.num !== null && cn === top.num) return true;
  if (['S', 'R', 'D2'].includes(card.value) && card.value === top.value) return true;
  return false;
}
function dos2DescPairOk(a, b, top) {
  const an = dos2TopNumOf(a), bn = dos2TopNumOf(b);
  if (an === null || bn === null || !top || top.num === null) return false;
  const ca = a.value === 'WD' ? null : a.color;
  const cb = b.value === 'WD' ? null : b.color;
  return (ca === null || cb === null || ca === cb) && an + bn === top.num;
}
function dos2GenPlays(cards, tops) {
  const plays = [];
  cards.forEach(card => {
    tops.forEach((top, pi) => {
      if (!dos2DescSingleOk(card, top)) return;
      if (card.value === 'WPT') for (const col of COLORS) plays.push({ uids: [card.uid], pile: pi, color: col, cards: [card], newTop: { value: 'WPT', color: col, num: null } });
      else if (card.value === 'WD') for (const col of COLORS) plays.push({ uids: [card.uid], pile: pi, color: col, cards: [card], newTop: { value: 'WD', color: col, num: 2 } });
      else plays.push({ uids: [card.uid], pile: pi, color: null, cards: [card], newTop: { value: card.value, color: card.color, num: dos2TopNumOf(card) } });
    });
  });
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
    const a = cards[i], b = cards[j];
    tops.forEach((top, pi) => {
      if (!dos2DescPairOk(a, b, top)) return;
      let orders;
      if (a.value === 'WD' && b.value !== 'WD') orders = [[b, a]];
      else if (b.value === 'WD' && a.value !== 'WD') orders = [[a, b]];
      else if (a.value === 'WD' && b.value === 'WD') orders = [[a, b]];
      else orders = [[a, b], [b, a]];
      for (const [x, y] of orders) {
        const newTop = y.value === 'WD' ? { value: 'WD', color: x.color, num: 2 } : { value: y.value, color: y.color, num: dos2TopNumOf(y) };
        plays.push({ uids: [x.uid, y.uid], pile: pi, color: null, cards: [x, y], newTop });
      }
    });
  }
  return plays;
}
function dos2CanReach(cards, tops, need) {
  if (need <= 0) return true;
  for (const pl of dos2GenPlays(cards, tops)) {
    if (pl.cards.length >= need) return true;
    const rest = cards.filter(c => !pl.cards.includes(c));
    const nt = tops.slice();
    nt[pl.pile] = pl.newTop;
    if (dos2CanReach(rest, nt, need - pl.cards.length)) return true;
  }
  return false;
}
function dos2CanPlay2(s, seatId) {
  return dos2CanReach(s.hands[seatId].slice(), [dos2TopDesc(s, 0), dos2TopDesc(s, 1)], 2);
}
function dos2FindPlay(s, seatId, need) {
  const cards = s.hands[seatId].slice();
  const tops = [dos2TopDesc(s, 0), dos2TopDesc(s, 1)];
  for (const pl of dos2GenPlays(cards, tops)) {
    if (pl.cards.length >= need) return pl;
    const rest = cards.filter(c => !pl.cards.includes(c));
    const nt = tops.slice();
    nt[pl.pile] = pl.newTop;
    if (dos2CanReach(rest, nt, need - pl.cards.length)) return pl;
  }
  return null;
}

/* ---- DOS bots ---- */
function dosBotAction(s, seatId, skill) {
  if (s.variant === 'dos' && s.dosDump) {
    if (s.dosDump.seat !== seatId) return null;
    let best = null, bv = -1;
    for (const c of s.hands[seatId]) { const v = cardPoints(s, c); if (v > bv) { bv = v; best = c; } }
    return best ? { t: 'passCard', uid: best.uid } : null;
  }
  if (turnSeat(s).id !== seatId) return null;
  return s.variant === 'dos' ? dosBotTurn(s, seatId, skill) : dos2BotTurn(s, seatId, skill);
}
function dosBotTurn(s, seatId, skill) {
  const dt = s.dosTurn;
  const ms = dosAllMatches(s, seatId);
  if (ms.length) {
    const score = m => {
      let sc = Math.random() * 8 + m.cards.reduce((a, c) => a + cardPoints(s, c), 0) * 0.6;
      if (m.kind === 'double') sc += 25;
      if (m.colorBonus) sc += m.kind === 'double' ? 45 : 30;
      return sc;
    };
    let best = ms[0], bs = score(ms[0]);
    for (const m of ms) { const sc = score(m); if (sc > bs) { bs = sc; best = m; } }
    if (skill !== 'pro' && Math.random() < 0.3) best = ms[(Math.random() * ms.length) | 0];
    return { t: 'dosMatch', uids: best.uids, slot: best.slot };
  }
  if (!dt.hasDrawn && !dt.matchedAny) return { t: 'draw' };
  return { t: 'pass' };
}
function dos2BotTurn(s, seatId, skill) {
  const hand = s.hands[seatId];
  const dt = s.dos2Turn;
  const must = s.dos2Must && s.dos2Must.seat === seatId;
  if (must && dt.plays < 2) {
    const pl = dos2FindPlay(s, seatId, 2 - dt.plays);
    if (pl) return { t: 'dosMatch', uids: pl.uids, pile: pl.pile, color: pl.color };
    return { t: 'pass' };
  }
  let pool = hand;
  if (dt.hasDrawn && !dt.postDrawPlayed) {
    const dc = hand.find(c => c.uid === dt.drawnUid);
    pool = dc ? [dc] : [];
  }
  const plays = dos2GenPlays(pool, [dos2TopDesc(s, 0), dos2TopDesc(s, 1)]);
  if (plays.length) {
    let best = plays[0], bs = -1e9;
    for (const pl of plays) {
      let sc = Math.random() * 6;
      for (const c of pl.cards) sc += cardPoints(s, c) * 0.55;
      if (pl.cards.length === 2) sc += 22;
      const v = pl.cards[0].value;
      if (v === 'WPT') sc += 55; else if (v === 'D2') sc += 38; else if (v === 'S') sc += 24; else if (v === 'R') sc += 12; else if (v === 'WD') sc += 6;
      if (sc > bs) { bs = sc; best = pl; }
    }
    if (skill !== 'pro' && Math.random() < 0.3) best = plays[(Math.random() * plays.length) | 0];
    return { t: 'dosMatch', uids: best.uids, pile: best.pile, color: best.color };
  }
  if (!dt.hasDrawn && dt.plays === 0 && !must) return { t: 'draw' };
  return { t: 'pass' };
}

function botMove(s, seatId, skill) {
  // Teams: setup pass, tag-in passes and Passing Symbol exchanges come first
  if (s.variant === 'teams') {
    if (s.setupPass && s.setupPass.needed.includes(seatId)) return { t: 'passCard', uid: teamsBotPick(s, seatId) };
    if (s.pendingTag && s.pendingTag.from === seatId) return { t: 'passCard', uid: teamsBotPick(s, seatId) };
    if (s.pendingExchange && s.pendingExchange.turn === seatId) return { t: 'passCard', uid: teamsBotPick(s, seatId) };
    if (s.setupPass || s.pendingTag || s.pendingExchange) return null; // waiting for someone else's pick
  }
  if (s.variant === 'spin' || s.variant === 'spin2') {
    const sa = spinBotAction(s, seatId);
    if (sa !== undefined) return sa;
  }
  if (s.variant === 'attack') {
    const aa = attackBotAction(s, seatId);
    if (aa !== undefined) return aa;
  }
  if (s.awaitingColor) {
    if (seatId !== s.awaitingColor) return null;
    return { t: 'chooseColor', color: bestColor(s, seatId) };
  }
  // UNO call: call your own UNO at once; as the next player to act, shout
  // "catch!" before playing your card if they forgot
  if (s.unoPending) {
    if (s.unoPending.seat === seatId) return { t: 'callUno' };
    if (s.variant === 'teams' && teamsPartnerId(s, s.unoPending.seat) === seatId) return { t: 'callUno' }; // call it for your partner
    if (turnSeat(s).id === seatId) {
      const pCatch = skill === 'chill' ? 0.35 : 0.8;
      if (Math.random() < pCatch) return { t: 'catchUno' };
    }
  }
  // DOS / DOS Second Edition: multi-play turns, Center Row dumps, must-play-2
  if (s.variant === 'dos' || s.variant === 'dos2') return dosBotAction(s, seatId, skill);
  // All Wild: the player who played Forced Swap / Targeted Draw Two picks a target
  if ((s.variant === 'allwild' || s.variant === 'flex') && (s.pendingSwap || s.pendingTarget)) {
    const pend = s.pendingSwap || s.pendingTarget;
    if (pend.by !== seatId) return null;
    let bestT = null, bestN = 1e9;
    for (const x of s.seats) {
      if (x.id === seatId) continue;
      const cn = s.hands[x.id].length;
      if (cn < bestN) { bestN = cn; bestT = x.id; }
    }
    return s.pendingSwap ? { t: 'swap7', target: bestT } : { t: 'targetPlayer', target: bestT };
  }
  // draw-wild challenge decision belongs to the target player
  if (s.pendingChallenge) {
    if (seatId !== s.pendingChallenge.target) return null;
    const pc = s.pendingChallenge;
    const guilty = s.hands[pc.by].some(c => { const f = faceOf(s, c); return f.color !== null && f.color === pc.colorBefore; });
    const pCh = skill === 'chill' ? (guilty ? 0.4 : 0.1) : (guilty ? 0.75 : 0.2);
    return { t: Math.random() < pCh ? 'challenge' : 'accept' };
  }
  if (s.variant === 'nomercy') return botMoveNoMercy(s, seatId, skill);
  if (turnSeat(s).id !== seatId) return null;
  const chill = skill !== 'pro';
  const hand = s.hands[seatId];

  // after drawing: play the drawn card if possible, else pass
  if (s.drawnUid) {
    const dc = hand.find(c => c.uid === s.drawnUid);
    if (dc && playableCards(s, seatId).some(c => c.uid === dc.uid)) {
      const flexedDrawn = s.variant === 'flex' && dc.flexColor && dc.flexColor === s.currentColor
        && !matches(dc, s) && s.power[seatId] === 'green';
      return { t: 'playCard', uid: dc.uid, color: bestColor(s, seatId), flex: !!flexedDrawn };
    }
    return { t: 'pass' };
  }

  const playable = playableCards(s, seatId);
  if (!playable.length) return s.variant === 'attack' ? { t: 'attackDraw' } : { t: 'draw' };

  // opponent pressure: use draw wilds when someone is about to win
  const oppMin = s.seats
    .filter(x => x.id !== seatId)
    .reduce((m, x) => Math.min(m, s.hands[x.id].length), 99);
  const wild = playable.find(c => faceOf(s, c).value === 'W');

  // score candidates
  let best = null, bestScore = -1e9;
  for (const c of playable) {
    const f = faceOf(s, c);
    let score = Math.random() * 15;
    if (f.color === s.currentColor) score += 60;          // keep the color train
    else if (f.value === s.currentValue) score += 25;
    if (f.value === '0') score -= 5;
    if (f.value === 'S' || f.value === 'R' || f.value === 'D1' || f.value === 'D2' || f.value === 'D5') score += 8;
    if (f.value === 'SE') score += 45;                    // extra turn — strong
    if (f.value === 'F') score += 12;                     // flipping shakes the game up
    if (f.color === null) {
      if (f.value === 'W') score += 5;                    // hold wilds unless needed
      else score = oppMin <= 2 ? 120 : 35;                // draw wilds: big when opponent close
    }
    if (s.variant === 'flex') {
      const powerGreen = s.power[seatId] === 'green';
      if (f.value === 'FS') score += 10;
      else if (f.value === 'FR') score += 8;
      else if (f.value === 'FD2') score += 9;
      else if (f.value === 'WAF') score = 18;                            // flips everyone's Power Card
      else if (f.value === 'FWT' || f.value === 'FWA') score = powerGreen ? 30 : 6;
      else if (f.value === 'FW4') score = oppMin <= 2 ? 110 : 28;
      else if (c.flexColor && powerGreen && !matches(c, s)) score += 22; // only playable via flex colour
    }
    if (s.variant === 'teams') {
      if (f.value === 'WTP') score = 42;                       // jump straight to your partner
      else if (f.value === 'WTDF') score = oppMin <= 2 ? 95 : 48;
      else if (f.value === 'W') score = 8;
    }
    if (s.variant === 'allwild') {
      if (f.value === 'W') score = 1 + Math.random() * 3;      // plain wild: dump it last
      else if (f.value === 'WFS') score = hand.length - oppMin >= 2 ? 48 : -30;
      else if (f.value === 'WTD2') score = 30;
      else if (f.value === 'WS2') score = 38;
    }
    if (score > bestScore) { bestScore = score; best = c; }
  }
  if (chill && Math.random() < 0.3) {
    best = playable[Math.floor(Math.random() * playable.length)];
    const bf = faceOf(s, best);
    if (bf.color === null && bf.value !== 'W' && oppMin > 2 && wild) best = wild;
  }
  // Flex: with a green Power Card, sometimes the flex side is the better play
  if (s.variant === 'flex' && s.power[seatId] === 'green') {
    let flexBest = null, flexBestScore = -1e9;
    for (const c of playable) {
      if (!cardHasFlex(c)) continue;
      const f = faceOf(s, c);
      let sc = -1e9;
      if (f.value === 'FS') sc = 52;                             // skip everyone — play again
      else if (f.value === 'FR') sc = 46;                        // reverse + skip
      else if (f.value === 'FD2') sc = 44;                       // all others draw 1
      else if (f.value === 'FW4') sc = oppMin <= 2 ? 115 : 40;   // targeted +4, no challenge
      else if (f.value === 'FWT') sc = oppMin <= 2 ? 60 : 30;
      else if (f.value === 'FWA') sc = 34;
      else if (c.flexColor && !matches(c, s)) sc = 58;           // flex colour is the only way in
      if (sc > flexBestScore) { flexBestScore = sc; flexBest = c; }
    }
    if (flexBest && flexBestScore > bestScore + 4) {
      return { t: 'playCard', uid: flexBest.uid, color: bestColor(s, seatId), flex: true };
    }
  }
  // a flex number picked for its regular value may only match via its flex colour
  const needFlex = s.variant === 'flex' && best.flexColor && !matches(best, s) && s.power[seatId] === 'green';
  return { t: 'playCard', uid: best.uid, color: bestColor(s, seatId), flex: !!needFlex };
}

function botMoveNoMercy(s, seatId, skill) {
  const chill = skill !== 'pro';
  const hand = s.hands[seatId];
  if (s.eliminated[seatId]) return null;
  if (s.unoPending) {
    if (s.unoPending.seat === seatId) return { t: 'callUno' };
    if (turnSeat(s).id === seatId) {
      const pCatch = skill === 'chill' ? 0.35 : 0.8;
      if (Math.random() < pCatch) return { t: 'catchUno' };
    }
  }
  if (s.pendingSwap) {
    if (s.pendingSwap.by !== seatId) return null;
    let bestT = null, bestN = 1e9;
    for (const x of s.seats) {
      if (x.id === seatId || s.eliminated[x.id]) continue;
      const n = s.hands[x.id].length;
      if (n < bestN) { bestN = n; bestT = x.id; }
    }
    return { t: 'swap7', target: bestT };
  }
  if (s.pendingRoulette) {
    if (s.pendingRoulette.target !== seatId) return null;
    return { t: 'rouletteColor', color: bestColor(s, seatId) };
  }
  if (s.stackPending) {
    if (s.stackPending.target !== seatId) return null;
    const opts = hand.filter(c => nmDrawVal(c) >= s.stackPending.lastValue);
    if (!opts.length) return { t: 'takeStack' };
    opts.sort((a, b) => nmDrawVal(a) - nmDrawVal(b));
    const pick = chill ? opts[Math.floor(Math.random() * opts.length)] : opts[0];
    return { t: 'playCard', uid: pick.uid, color: bestColor(s, seatId) };
  }
  if (turnSeat(s).id !== seatId) return null;
  if (s.drawnUid) {
    const dc = hand.find(c => c.uid === s.drawnUid);
    if (dc) return { t: 'playCard', uid: dc.uid, color: bestColor(s, seatId) };
    return { t: 'draw' };
  }
  const playable = hand.filter(c => matches(c, s));
  if (!playable.length) return { t: 'draw' };
  const nextId = s.seats[nmNthActiveIdx(s, s.turnIdx, s.dir, 1)].id;
  const nextHand = s.hands[nextId].length;
  const minOpp = s.seats.filter(x => x.id !== seatId && !s.eliminated[x.id]).reduce((m, x) => Math.min(m, s.hands[x.id].length), 99);
  let best = null, bestScore = -1e9;
  for (const c of playable) {
    let score = Math.random() * (chill ? 40 : 10);
    if (c.value === '7') score = (playable.length === 1 || hand.length - minOpp >= 2) ? 30 : -60;
    else if (c.value === '0') score -= 25;
    else if (c.value === 'DA') score += 18 * Math.max(0, hand.filter(x => x.color === c.color).length - 1);
    else if (c.value === 'SE') score += 40;
    else if (c.value === 'S') score += 12;
    else if (c.value === 'R') score += nmActiveCount(s) === 2 ? 30 : 6;
    else if (c.value === 'D2' || c.value === 'D4') score += nextHand <= 2 ? 45 : nextHand <= 4 ? 22 : 6;
    else if (c.value === 'WD6' || c.value === 'WD10') score += nextHand <= 2 ? 70 : nextHand >= 15 ? 45 : -15;
    else if (c.value === 'WR4') {
      if (nmActiveCount(s) === 2) score += hand.some(x => x.uid !== c.uid && nmDrawVal(x) >= 4) ? 20 : -50;
      else score += nextHand <= 2 ? 50 : 12;
    }
    else if (c.value === 'WCR') score += nextHand >= 16 ? 55 : nextHand <= 2 ? 18 : -8;
    else if (c.color === s.currentColor) score += 18;
    else if (c.value === s.currentValue) score += 8;
    if (score > bestScore) { bestScore = score; best = c; }
  }
  if (!best) best = playable[0];
  return { t: 'playCard', uid: best.uid, color: bestColor(s, seatId) };
}

/* ---------------- public state ---------------- */

function publicState(s, viewerSeatId) {
  const hand = s.hands[viewerSeatId].map(c => { const f = faceOf(s, c); return { uid: c.uid, color: f.color, value: f.value }; });
  const topCard = s.discard[s.discard.length - 1] || null;
  const topFace = topCard ? faceOf(s, topCard) : null;
  return {
    phase: s.phase,
    variant: s.variant,
    side: s.side,
    challenge: s.pendingChallenge ? { by: s.pendingChallenge.by, target: s.pendingChallenge.target, colorBefore: s.pendingChallenge.colorBefore, kind: s.pendingChallenge.kind, chosenColor: s.pendingChallenge.chosenColor } : null,
    awaitingColor: s.awaitingColor || null,
    unoPending: s.unoPending ? s.unoPending.seat : null,
    targetPending: s.pendingTarget ? { by: s.pendingTarget.by, kind: s.pendingTarget.kind } : null,
    swapPending: s.pendingSwap ? { by: s.pendingSwap.by } : null,
    power: s.variant === 'flex' ? Object.assign({}, s.power) : null,
    setupPass: s.setupPass ? { remaining: s.setupPass.needed.slice() } : null,
    exchange: s.pendingExchange ? { a: s.pendingExchange.a, b: s.pendingExchange.b, turn: s.pendingExchange.turn } : null,
    tagPass: s.pendingTag ? { from: s.pendingTag.from, to: s.pendingTag.to, left: s.pendingTag.left, count: s.pendingTag.count } : null,
    teamPlay: s.pendingTeamPlay ? { by: s.pendingTeamPlay.by, partner: s.pendingTeamPlay.partner } : null,
    dosRow: s.variant === 'dos' ? s.centerRow.map(slot => ({
      card: { uid: slot.card.uid, color: slot.card.color, value: slot.card.value },
      played: slot.played.map(c => ({ uid: c.uid, color: c.color, value: c.value })),
      matched: !!slot.matched,
    })) : null,
    dosDump: s.dosDump ? { seat: s.dosDump.seat, left: s.dosDump.left, forced: !!s.dosDump.forced } : null,
    dosTurn: s.variant === 'dos' && s.dosTurn ? { matchedAny: !!s.dosTurn.matchedAny, hasDrawn: !!s.dosTurn.hasDrawn, canDraw: !s.dosTurn.matchedAny && !s.dosTurn.hasDrawn } : null,
    piles: s.variant === 'dos2' && s.piles ? [0, 1].map(i => {
      const tc = s.piles[i][s.piles[i].length - 1];
      return tc ? { uid: tc.uid, color: tc.color, value: tc.value } : null;
    }) : null,
    pileColors: s.variant === 'dos2' ? [s.pileTopColor[0] || null, s.pileTopColor[1] || null] : null,
    dos2Turn: s.variant === 'dos2' && s.dos2Turn ? {
      plays: s.dos2Turn.plays, hasDrawn: !!s.dos2Turn.hasDrawn,
      canDraw: s.dos2Turn.plays === 0 && !s.dos2Turn.hasDrawn && !(s.dos2Must && s.dos2Must.seat === turnSeat(s).id),
      must: s.dos2Must ? { seat: s.dos2Must.seat, stack: s.dos2Must.stack } : null,
    } : null,
    attack: attackState(s),
    spin: spinState(s),
    stack: s.stackPending ? { amount: s.stackPending.amount, lastValue: s.stackPending.lastValue, target: s.stackPending.target } : null,
    swap: s.pendingSwap ? { by: s.pendingSwap.by } : null,
    roulette: s.pendingRoulette ? { by: s.pendingRoulette.by, target: s.pendingRoulette.target } : null,
    knockouts: s.knockouts || 0,
    scores: s.scores,
    roundPoints: s.roundPoints,
    matchWinner: s.matchWinner,
    seats: s.seats.map(x => ({ id: x.id, name: x.name, isBot: x.isBot, skill: x.skill, handCount: s.hands[x.id].length, out: !!(s.eliminated && s.eliminated[x.id]) })),
    turn: turnSeat(s).id,
    yourTurn: s.phase === 'playing' && turnSeat(s).id === viewerSeatId,
    discardTop: topCard ? { uid: topCard.uid, color: topFace.color, value: topFace.value } : null,
    currentColor: s.currentColor,
    currentValue: s.currentValue,
    direction: s.dir,
    deckCount: s.deck.length,
    drawnUid: s.drawnUid,
    hand,
    winner: s.winner,
    lastAction: s.lastAction,
    log: s.log.slice(-30),
    moveNo: s.moveNo,
  };
}

module.exports = {
  COLORS, COLOR_HEX, COLOR_NAMES, VALUE_LABEL, VALUE_SYM,
  isWild, matches, buildDeck, buildDeckFlip, buildDeckNoMercy, buildDeckAllWild, buildDeckFlex, buildDeckTeams, buildDeckDos, buildDeckDos2, buildDeckAttack, buildDeckSpinOrig, buildDeckSpin2, teamsPartnerId, faceOf, paletteOf, playableCards,
  FLIP_DARK_COLORS,
  createGame, apply, botMove, publicState,
};
