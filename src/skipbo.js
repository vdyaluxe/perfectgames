'use strict';

const COLORS = ['#27a8e0', '#ef3a45', '#ffd22d', '#35b56a'];
const TARGET_SCORE = 500;

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function makeDeck() {
  const cards = [];
  let uid = 1;
  for (let n = 1; n <= 12; n++) {
    for (let i = 0; i < 12; i++) cards.push({ uid: `k${uid++}`, value: n });
  }
  for (let i = 0; i < 18; i++) cards.push({ uid: `k${uid++}`, value: 'W' });
  return shuffle(cards);
}

function createGame({ seats, stockSize, quick = false, pointsMode = false, scores = null, round = 1 } = {}) {
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > 6) throw new Error('Skip-Bo needs 2–6 players.');
  const actualStock = Number(stockSize) === 10 || quick ? 10 : (seats.length >= 5 ? 20 : 30);
  const deck = makeDeck();
  const stocks = Object.create(null), hands = Object.create(null), discards = Object.create(null);
  const cleanSeats = seats.map(s => ({ id: String(s.id), name: String(s.name || 'Player'), isBot: !!s.isBot, skill: s.skill || 'pro' }));
  for (const seat of cleanSeats) {
    stocks[seat.id] = deck.splice(0, actualStock);
    hands[seat.id] = [];
    discards[seat.id] = [[], [], [], []];
  }
  const game = {
    seats: cleanSeats, stocks, hands, discards, draw: deck, buildings: [null, null, null, null], completed: [],
    turnIdx: 0, phase: 'playing', winner: null, scores: Object.fromEntries(cleanSeats.map(s => [s.id, Number(scores?.[s.id]) || 0])),
    pointsMode: !!pointsMode, targetScore: TARGET_SCORE, stockSize: actualStock, round: Math.max(1, Number(round) || 1),
    mustDraw: true, skipDrawThisTurn: false, turnHadFive: false, penaltyDraw: Object.create(null), moveNo: 0, lastAction: null,
    log: [`Round ${Math.max(1, Number(round) || 1)} begins. ${cleanSeats[0].name} goes first.`],
  };
  return game;
}

const currentSeat = g => g.seats[g.turnIdx];
const topOf = pile => pile && pile.length ? pile[pile.length - 1] : null;
function expected(g, idx) {
  const pile = g.buildings[idx];
  return pile && pile.length ? (pile[pile.length - 1].as || pile[pile.length - 1].value) + 1 : 1;
}
function refillDraw(g) {
  if (g.draw.length || !g.completed.length) return;
  g.draw = shuffle(g.completed.splice(0));
  g.log.push('The draw pile ran out; completed building piles were shuffled into a new draw pile.');
}
function drawOne(g) {
  refillDraw(g);
  return g.draw.pop() || null;
}
function drawToFive(g, id) {
  let count = 0;
  while (g.hands[id].length < 5) {
    const card = drawOne(g);
    if (!card) break;
    g.hands[id].push(card);
    count++;
  }
  return count;
}
function addLog(g, line) {
  g.log.push(line);
  if (g.log.length > 70) g.log.shift();
}
function endRound(g, winnerId) {
  g.winner = winnerId;
  const winner = g.seats.find(s => s.id === winnerId);
  if (g.pointsMode) {
    const leftover = g.seats.filter(s => s.id !== winnerId).reduce((n, s) => n + g.stocks[s.id].length, 0);
    const earned = 25 + 5 * leftover;
    g.scores[winnerId] += earned;
    g.roundPoints = earned;
    addLog(g, `${winner.name} wins the round and scores ${earned} points (25 for going out, plus 5 per opposing stock card).`);
    g.phase = g.scores[winnerId] >= g.targetScore ? 'over' : 'roundOver';
  } else {
    g.phase = 'over';
    addLog(g, `${winner.name} emptied their Stock pile and wins!`);
  }
}
function advanceTurn(g) {
  if (g.phase !== 'playing') return;
  g.turnIdx = (g.turnIdx + 1) % g.seats.length;
  const seat = currentSeat(g);
  g.skipDrawThisTurn = !!g.penaltyDraw[seat.id];
  g.turnHadFive = false;
  if (g.skipDrawThisTurn) {
    delete g.penaltyDraw[seat.id];
    g.mustDraw = false;
    addLog(g, `${seat.name} forfeits drawing cards this turn for an out-of-turn play.`);
  } else {
    g.mustDraw = true;
  }
}
function record(g, action) {
  g.moveNo++;
  g.lastAction = action;
}

function apply(g, seatId, action = {}) {
  if (!g || g.phase !== 'playing') return { ok: false, error: 'The round is not active.' };
  const seat = currentSeat(g);
  if (!seat || seat.id !== String(seatId)) return { ok: false, error: 'It is not your turn.' };
  const id = seat.id;

  if (action.t === 'draw') {
    if (!g.mustDraw) return { ok: false, error: 'You have already drawn this turn.' };
    const count = drawToFive(g, id);
    g.mustDraw = false;
    g.skipDrawThisTurn = false;
    g.turnHadFive = g.hands[id].length === 5;
    addLog(g, `${seat.name} draws ${count} card${count === 1 ? '' : 's'} to fill their hand.`);
    record(g, { type: 'draw', by: id, count });
    return { ok: true };
  }

  if (action.t === 'play') {
    if (g.mustDraw) return { ok: false, error: 'Draw up to five cards before playing.' };
    const pileIndex = Number(action.pile);
    if (!Number.isInteger(pileIndex) || pileIndex < 0 || pileIndex > 3) return { ok: false, error: 'Choose one of the four building piles.' };
    const need = expected(g, pileIndex);
    if (need > 12) return { ok: false, error: 'That building pile is already complete.' };
    const source = action.source;
    let card;
    if (source === 'hand') {
      const hand = g.hands[id];
      const i = hand.findIndex(c => c.uid === String(action.uid));
      if (i < 0) return { ok: false, error: 'That card is not in your hand.' };
      card = hand[i];
      if (card.value !== 'W' && card.value !== need) return { ok: false, error: `This pile needs a ${need}.` };
      hand.splice(i, 1);
    } else if (source === 'stock') {
      card = topOf(g.stocks[id]);
      if (!card || (card.value !== 'W' && card.value !== need)) return { ok: false, error: `Your Stock top cannot play here; the pile needs a ${need}.` };
      g.stocks[id].pop();
    } else if (source === 'discard') {
      const di = Number(action.discardIndex);
      if (!Number.isInteger(di) || di < 0 || di > 3) return { ok: false, error: 'Choose one of your four Discard piles.' };
      const pile = g.discards[id][di];
      card = topOf(pile);
      if (!card || (card.value !== 'W' && card.value !== need)) return { ok: false, error: `That Discard top cannot play here; the pile needs a ${need}.` };
      pile.pop();
    } else return { ok: false, error: 'Choose a card from your hand, Stock, or a Discard pile.' };

    const as = card.value === 'W' ? need : card.value;
    if (!g.buildings[pileIndex]) g.buildings[pileIndex] = [];
    g.buildings[pileIndex].push({ ...card, as });
    const cleared = as === 12;
    if (cleared) {
      g.completed.push(...g.buildings[pileIndex]);
      g.buildings[pileIndex] = null;
    }
    addLog(g, `${seat.name} plays ${card.value === 'W' ? `Skip-Bo as ${as}` : as} from ${source === 'hand' ? 'hand' : source === 'stock' ? 'Stock' : `Discard ${Number(action.discardIndex) + 1}`}${cleared ? ' and clears a completed 12 pile' : ''}.`);
    record(g, { type: 'play', by: id, source, cardValue: card.value, as, pile: pileIndex, cleared });

    if (source === 'stock' && g.stocks[id].length === 0) {
      endRound(g, id);
      return { ok: true };
    }
    if (source === 'hand' && g.hands[id].length === 0 && g.turnHadFive && !g.skipDrawThisTurn) {
      const count = drawToFive(g, id);
      g.turnHadFive = g.hands[id].length === 5;
      addLog(g, `${seat.name} played their whole hand and immediately draws ${count} new card${count === 1 ? '' : 's'}.`);
    }
    return { ok: true };
  }

  if (action.t === 'discard') {
    if (g.mustDraw) return { ok: false, error: 'Draw up to five cards before ending your turn.' };
    const di = Number(action.discardIndex);
    if (!Number.isInteger(di) || di < 0 || di > 3) return { ok: false, error: 'Choose one of your four Discard piles.' };
    const hand = g.hands[id];
    const i = hand.findIndex(c => c.uid === String(action.uid));
    if (i < 0) return { ok: false, error: 'Choose a card from your hand to discard.' };
    const [card] = hand.splice(i, 1);
    g.discards[id][di].push(card);
    addLog(g, `${seat.name} discards ${card.value === 'W' ? 'a Skip-Bo wild' : card.value} to Discard ${di + 1}; turn ends.`);
    record(g, { type: 'discard', by: id, cardValue: card.value, discardIndex: di });
    advanceTurn(g);
    return { ok: true };
  }

  if (action.t === 'end') {
    if (g.mustDraw || g.hands[id].length) return { ok: false, error: 'Discard one card to end your turn.' };
    addLog(g, `${seat.name} has no cards to discard and ends the turn without a discard.`);
    record(g, { type: 'end', by: id });
    advanceTurn(g);
    return { ok: true };
  }
  return { ok: false, error: 'Unknown Skip-Bo action.' };
}

function markOutOfTurnPenalty(g, seatId) {
  if (!g || g.phase !== 'playing' || !g.seats.some(s => s.id === String(seatId))) return false;
  g.penaltyDraw[String(seatId)] = true;
  const s = g.seats.find(x => x.id === String(seatId));
  addLog(g, `${s.name} attempted a play out of turn and will forfeit drawing cards on their next turn.`);
  g.lastAction = { type: 'penalty', by: String(seatId) };
  g.moveNo++;
  return true;
}

function nextRound(g) {
  if (!g || g.phase !== 'roundOver') return { ok: false, error: 'There is no scored round waiting to continue.' };
  const opts = { seats: g.seats, stockSize: g.stockSize, pointsMode: true, scores: g.scores, round: g.round + 1 };
  const next = createGame(opts);
  Object.assign(g, next);
  return { ok: true };
}

function botMove(g, seatId) {
  if (g.phase !== 'playing' || currentSeat(g).id !== String(seatId)) return null;
  if (g.mustDraw) return { t: 'draw' };
  const id = String(seatId);
  // Stock has strategic priority: every stock card played advances toward the win.
  const sources = [{ source: 'stock', card: topOf(g.stocks[id]) }];
  for (let i = 0; i < 4; i++) sources.push({ source: 'discard', discardIndex: i, card: topOf(g.discards[id][i]) });
  for (const card of g.hands[id]) sources.push({ source: 'hand', card, uid: card.uid });
  for (let pile = 0; pile < 4; pile++) {
    const need = expected(g, pile);
    const match = sources.find(x => x.card && (x.card.value === need || x.card.value === 'W'));
    if (match) return { t: 'play', source: match.source, uid: match.uid, discardIndex: match.discardIndex, pile };
  }
  if (g.hands[id].length) {
    // Keep high cards/wilds out of the stacks: discard a low card when possible.
    const hand = g.hands[id];
    const candidates = hand.map((card, i) => ({ card, i })).sort((a, b) => (a.card.value === 'W' ? 99 : a.card.value) - (b.card.value === 'W' ? 99 : b.card.value));
    return { t: 'discard', uid: candidates[0].card.uid, discardIndex: 0 };
  }
  return { t: 'end' };
}

function publicState(g, viewerId, local = false) {
  if (!g) return {};
  const seatPublic = g.seats.map(s => ({
    id: s.id, name: s.name, isBot: s.isBot,
    handCount: g.hands[s.id].length, stockCount: g.stocks[s.id].length, stockTop: topOf(g.stocks[s.id]),
    discardTops: g.discards[s.id].map(topOf), score: g.scores[s.id] || 0,
  }));
  const state = {
    skipboSeats: seatPublic,
    turn: currentSeat(g)?.id || null,
    turnName: currentSeat(g)?.name || null,
    winner: g.winner, phase: g.phase, mustDraw: g.mustDraw, skipDrawThisTurn: g.skipDrawThisTurn,
    handCount: null, stockTop: null, stockCount: null, discardTops: null,
    buildings: g.buildings.map(p => p ? p.map(c => ({ value: c.as || c.value, wild: c.value === 'W' })) : null),
    deckCount: g.draw.length, completedCount: g.completed.length, round: g.round,
    pointsMode: g.pointsMode, targetScore: g.targetScore, roundPoints: g.roundPoints || 0,
    scores: { ...g.scores }, stockSize: g.stockSize,
    lastAction: g.lastAction, moveNo: g.moveNo, log: g.log.slice(-35),
  };
  if (local) {
    state.localHands = Object.create(null);
    for (const s of g.seats) state.localHands[s.id] = {
      hand: g.hands[s.id].map(c => ({ ...c })), stockTop: topOf(g.stocks[s.id]), stockCount: g.stocks[s.id].length,
      discardTops: g.discards[s.id].map(topOf),
    };
    state.hand = [];
  } else {
    state.hand = (g.hands[String(viewerId)] || []).map(c => ({ ...c }));
    state.handCount = state.hand.length;
    state.stockTop = topOf(g.stocks[String(viewerId)]);
    state.stockCount = g.stocks[String(viewerId)]?.length || 0;
    state.discardTops = (g.discards[String(viewerId)] || []).map(topOf);
  }
  return state;
}

module.exports = { TARGET_SCORE, makeDeck, createGame, apply, botMove, publicState, nextRound, markOutOfTurnPenalty, expected };
