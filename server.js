'use strict';
/* ============================================================
 * Perfect Games — server (multi-game)
 * In-memory rooms only: no database, no files, no accounts.
 * Rooms die when everyone leaves. Full state is pushed to
 * clients after every change (small payloads, dead simple sync).
 * Games: Sequence, Ludo, UNO, Monopoly Deal, Open Mic, Tic-Tac-Toe
 * ============================================================ */

const path = require('path');
const fs = require('node:fs');
const express = require('express');
const http = require('http');
const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');
const seq = require('./src/sequence.js');
const ludo = require('./src/ludo.js');
const monopolyDeal = require('./src/monopolydeal.js');
const uno = require('./src/uno.js');
const ttt = require('./src/ttt.js');
const phase10 = require('./src/phase10.js');
const skipbo = require('./src/skipbo.js');
const codenames = require('./src/codenames.js');

// Load KEY=VALUE lines from a local .env file if present. Real environment
// variables (hosting panel / shell) always win over the file.
try {
  const envText = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    if (!(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch { /* no .env file: fine */ }

const PORT = process.env.PORT || 8080;
// The public Open Relay demo secret is provider-published. For a private relay
// there are two server-side options:
// 1) Metered dashboard credential (simplest): set OPENMIC_TURN_USERNAME and
//    OPENMIC_TURN_CREDENTIAL to the username/password from a Metered TURN
//    credential ("Show ICE Servers Array"). OPENMIC_TURN_URLS is optional;
//    Metered's standard + global relay URLs are used by default.
// 2) Coturn/Metered REST-style: set OPENMIC_TURN_URLS and
//    OPENMIC_TURN_SHARED_SECRET; only short-lived HMAC credentials are sent
//    to browsers, never the shared secret itself.
const OPEN_RELAY_SECRET = 'openrelayprojectsecret';

function openMicIceServers() {
  const servers = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.relay.metered.ca:80'] },
    {
      urls: [
        'turn:staticauth.openrelay.metered.ca:80?transport=udp',
        'turn:staticauth.openrelay.metered.ca:80?transport=tcp',
        'turn:staticauth.openrelay.metered.ca:443?transport=tcp',
        'turns:staticauth.openrelay.metered.ca:443?transport=tcp',
      ],
      ...turnRestCredentials(OPEN_RELAY_SECRET),
    },
  ];
  const customUrls = String(process.env.OPENMIC_TURN_URLS || '').split(',').map(x => x.trim()).filter(Boolean);
  const staticUsername = String(process.env.OPENMIC_TURN_USERNAME || '').trim();
  const staticCredential = String(process.env.OPENMIC_TURN_CREDENTIAL || '').trim();
  if (customUrls.length && process.env.OPENMIC_TURN_SHARED_SECRET) {
    servers.unshift({ urls: customUrls, ...turnRestCredentials(process.env.OPENMIC_TURN_SHARED_SECRET) });
  }
  if (staticUsername && staticCredential) {
    const urls = customUrls.length ? customUrls : [
      'turn:standard.relay.metered.ca:80',
      'turn:standard.relay.metered.ca:80?transport=tcp',
      'turn:standard.relay.metered.ca:443',
      'turns:standard.relay.metered.ca:443?transport=tcp',
      'turn:global.relay.metered.ca:80',
      'turn:global.relay.metered.ca:80?transport=tcp',
      'turn:global.relay.metered.ca:443',
      'turns:global.relay.metered.ca:443?transport=tcp',
    ];
    servers.unshift({ urls, username: staticUsername, credential: staticCredential });
  }
  return servers;
}

function openMicTurnMode() {
  if (String(process.env.OPENMIC_TURN_USERNAME || '').trim() && String(process.env.OPENMIC_TURN_CREDENTIAL || '').trim()) return 'metered-credential';
  if (String(process.env.OPENMIC_TURN_URLS || '').trim() && process.env.OPENMIC_TURN_SHARED_SECRET) return 'shared-secret';
  return 'demo';
}

function turnRestCredentials(secret) {
  const username = `${Math.floor(Date.now() / 1000) + 24 * 60 * 60}:perfectgames-openmic`;
  return { username, credential: crypto.createHmac('sha1', secret).update(username).digest('base64') };
}

const app = express();
app.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.get('/openmic/ice-config', (req, res) => {
  res.json({ iceServers: openMicIceServers(), turnMode: openMicTurnMode() });
});
app.get(['/sequence', '/sequence/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'sequence', 'index.html')));
app.get(['/ludo', '/ludo/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'ludo', 'index.html')));
app.get(['/monopolydeal', '/monopolydeal/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'monopolydeal', 'index.html')));
app.get(['/openmic', '/openmic/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'openmic', 'index.html')));
app.get(['/phase10', '/phase10/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'phase10', 'index.html')));
app.get(['/uno', '/uno/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'uno', 'index.html')));
app.get(['/skipbo', '/skipbo/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'skipbo', 'index.html')));
app.get(['/codenames', '/codenames/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'codenames', 'index.html')));
// Fallback pack generator for the "My own words" AI button: picks categories
// server-side and returns only words — the picked categories never leave the server.
app.get('/codenames/generated-words', (req, res) => {
  const difficulty = ['beginner', 'average', 'mix', 'pro', 'advanced', 'fluent'].includes(req.query.difficulty) ? req.query.difficulty : 'mix';
  const fits = w => {
    const n = w.length;
    if (difficulty === 'beginner') return n <= 6;
    if (difficulty === 'average') return n >= 3 && n <= 8;
    if (difficulty === 'pro') return n >= 6;
    if (difficulty === 'advanced') return n >= 7;
    if (difficulty === 'fluent') return n >= 8;
    return true;
  };
  const shuffled = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Balanced fill: at most 3 words per category, categories in random order.
  const groups = shuffled(Object.entries(codenames.WORD_GROUPS));
  const words = [], used = new Set();
  for (const pass of [fits, () => true]) {
    for (const [, group] of groups) {
      const pool = shuffled(group.split(/\s+/).filter(w => w && !used.has(w) && pass(w)));
      for (const w of pool.slice(0, 3)) { words.push(w); used.add(w); if (words.length >= 60) break; }
      if (words.length >= 60) break;
    }
    if (words.length >= 25) break;
  }
  res.json({ ok: true, words: words.slice(0, 60), source: 'builtin', difficulty });
});
app.get(['/ttt', '/ttt/'], (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'ttt', 'index.html')));
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

/* ---------------- rooms ---------------- */

const rooms = new Map(); // code -> room
const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_SEATS = 6;
const maxSeats = room => room.type === 'openmic' ? 8 : room.type === 'monopolydeal' ? 5 : room.type === 'codenames' ? (room.options?.variant === 'duet' ? 2 : 8) : MAX_SEATS;
const newReconnectToken = () => crypto.randomBytes(24).toString('base64url');

function newCode() {
  let c = '';
  for (let i = 0; i < 6; i++) c += CODE_ALPHA[Math.floor(Math.random() * CODE_ALPHA.length)];
  return c;
}

function sanitizeCodenamesWordOptions(options = {}) {
  const wordPackMode = ['preset', 'categories', 'manual'].includes(options?.wordPackMode) ? options.wordPackMode : 'preset';
  return {
    wordPackMode,
    wordListPreset: ['full', 'balanced', 'nature', 'foodie', 'things', 'playful'].includes(options?.wordListPreset) ? options.wordListPreset : 'full',
    builtinWordLevel: codenames.normalizeBuiltinWordLevel(options?.builtinWordLevel),
    wordCategories: codenames.validCategories(options?.wordCategories),
    autoCategories: !!options?.autoCategories,
    customWords: wordPackMode === 'manual' ? codenames.parseCustomWords(options?.customWords).slice(0, 500) : [],
  };
}

function createRoom(type, options = {}, forcedCode = null) {
  let code;
  if (forcedCode) code = String(forcedCode).toUpperCase();
  else do { code = newCode(); } while (rooms.has(code));
  const wordOptions = type === 'codenames' ? sanitizeCodenamesWordOptions(options) : {};
  const room = {
    code,
    type: ['sequence', 'ludo', 'uno', 'ttt', 'monopolydeal', 'openmic', 'phase10', 'skipbo', 'codenames'].includes(type) ? type : 'sequence',
    options: { stockSize: Number(options?.stockSize) === 10 ? 10 : undefined, pointsMode: !!options?.pointsMode, variant: type === 'uno' ? (options?.variant === 'flip' ? 'flip' : options?.variant === 'nomercy' ? 'nomercy' : options?.variant === 'allwild' ? 'allwild' : options?.variant === 'flex' ? 'flex' : options?.variant === 'teams' ? 'teams' : options?.variant === 'dos' ? 'dos' : options?.variant === 'dos2' ? 'dos2' : options?.variant === 'attack' ? 'attack' : options?.variant === 'spin' ? 'spin' : options?.variant === 'spin2' ? 'spin2' : 'classic') : (options?.variant === 'duet' ? 'duet' : 'classic'), soloRole: ['spymaster', 'operative', 'cluegiver'].includes(options?.soloRole) ? options.soloRole : 'operative', botDifficulty: ['easy', 'normal', 'expert'].includes(options?.botDifficulty) ? options.botDifficulty : 'normal', ...wordOptions },
    seats: [],          // {id, name, isBot, skill, token, ws|null, disconnected, autoPilot, team}
    hostId: null,
    game: null,         // engine state
    chat: [],
    voiceMessages: [],
    botTimer: null,
    phase10Timer: null,
    local: false,       // hotseat: all seats share this one device
    linkedGameCode: null, // set only on an Open Mic room created for a game room
    teamColors: { red: null, blue: null }, // codenames custom team colors (null = default)
    matchScores: null, // UNO cumulative match scores across rounds (by seat id)
    sequenceTeamColors: [null, null, null, null, null, null], // sequence custom chip colors by team/player index (null = default)
    sequenceChipSize: null, // sequence board-wide chip size (percent of card width; null = default 72)
    createdAt: Date.now(),
    lastActive: Date.now(),
  };
  rooms.set(code, room);
  return room;
}

const voiceCodeForGame = code => `${String(code || '').trim().toUpperCase()}V`;

function linkedGameSeatProof(gameCode, msg) {
  const gameRoom = rooms.get(String(gameCode || '').toUpperCase());
  if (!gameRoom || gameRoom.type === 'openmic' || gameRoom.local || !msg?.token) return false;
  const wanted = sanitizeName(msg.name).trim().toLowerCase();
  const seat = gameRoom.seats.find(x => !x.isBot && x.token === String(msg.token));
  return !!seat && seat.name.trim().toLowerCase() === wanted;
}

function voiceRoomProof(room, msg) {
  if (!room?.linkedGameCode) return true;
  const token = msg?.token ? String(msg.token) : '';
  const wanted = sanitizeName(msg?.name).trim().toLowerCase();
  const voiceSeat = token ? room.seats.find(x => !x.isBot && x.token === token) : null;
  if (voiceSeat?.disconnected && voiceSeat.name.trim().toLowerCase() === wanted) return true;
  return linkedGameSeatProof(room.linkedGameCode, msg);
}

function ensureLinkedVoiceRoom(msg) {
  const gameCode = String(msg?.voiceFor || '').trim().toUpperCase();
  const voiceCode = voiceCodeForGame(gameCode);
  if (!gameCode || String(msg?.room || '').trim().toUpperCase() !== voiceCode) return null;
  const existing = rooms.get(voiceCode);
  if (existing) return existing.type === 'openmic' && existing.linkedGameCode === gameCode ? existing : null;
  if (!linkedGameSeatProof(gameCode, msg)) return null;
  const room = createRoom('openmic', {}, voiceCode);
  room.linkedGameCode = gameCode;
  return room;
}

const DEFAULT_SEQUENCE_TEAM_COLORS = ['#ff5b5b', '#4d9fff', '#34d399', '#f6c453', '#c084fc', '#fb923c'];
const sanitizeSequenceTeamColors = raw => Array.from({ length: 6 }, (_, i) => {
  const c = String(raw?.[i] || '').toLowerCase();
  return /^#[0-9a-f]{6}$/.test(c) ? c : null;
});
const sequenceColorIndices = room => (room.seats.length >= 2 && room.seats.length % 2 === 0 ? [0, 1] : room.seats.map((_, i) => i).slice(0, 6));
function effectiveSequenceTeamColors(room) {
  const custom = sanitizeSequenceTeamColors(room.sequenceTeamColors);
  return custom.map((c, i) => c || DEFAULT_SEQUENCE_TEAM_COLORS[i]);
}
const DEFAULT_SEQUENCE_CHIP_SIZE = 72;
const sanitizeSequenceChipSize = v => {
  const n = Number(v);
  return v !== null && v !== undefined && v !== '' && Number.isFinite(n) ? Math.max(40, Math.min(96, Math.round(n))) : null;
};

const seatOf = (room, seatId) => room.seats.find(x => x.id === seatId);

function sanitizeName(raw) {
  let n = String(raw || '').replace(/[<>&"']/g, '').trim().slice(0, 16);
  if (!n) n = 'Guest' + Math.floor(10 + Math.random() * 90);
  return n;
}

/* default lobby teams (sequence only): even count -> split halves, odd -> solo (-1) */
function assignDefaultTeams(room) {
  if (room.type !== 'sequence') return;
  const n = room.seats.length;
  if (n % 2 === 0 && n >= 2) {
    room.seats.forEach((s, i) => { s.team = i < n / 2 ? 0 : 1; });
  } else {
    room.seats.forEach(s => { s.team = -1; });
  }
}

function assignDefaultCodenames(room) {
  if (room.type !== 'codenames') return;
  if (room.options?.variant === 'duet') {
    for (const seat of room.seats) {
      if (seat.codenamesSide === 0 || seat.codenamesSide === 1) continue;
      const count = side => room.seats.filter(s => s.codenamesSide === side).length;
      seat.codenamesSide = count(0) <= count(1) ? 0 : 1;
    }
    return;
  }
  const startingRoles = [
    ['red', 'spymaster'], ['red', 'operative'], ['blue', 'spymaster'], ['blue', 'operative'],
  ];
  for (const seat of room.seats) {
    if (seat.codenamesTeam && seat.codenamesRole) continue;
    const openRole = startingRoles.find(([team, role]) =>
      !room.seats.some(s => s.codenamesTeam === team && s.codenamesRole === role));
    const count = team => room.seats.filter(s => s.codenamesTeam === team).length;
    const [team, role] = openRole || [count('red') <= count('blue') ? 'red' : 'blue', 'operative'];
    seat.codenamesTeam = team;
    seat.codenamesRole = role;
  }
}

/* Classic Codenames needs exactly one Spymaster and at least one Operative per team. */
const CODENAMES_TEAM_COLOR_NAMES = { '#f04a4b': 'Red', '#ff8a3d': 'Orange', '#f7c65c': 'Gold', '#7bd88f': 'Green', '#36a9e8': 'Blue', '#7c6cf0': 'Purple', '#e05fd8': 'Pink', '#ff5f8f': 'Rose' };
function codenamesTeamName(room, team) {
  const c = room.teamColors && room.teamColors[team];
  return (c && CODENAMES_TEAM_COLOR_NAMES[String(c).toLowerCase()]) || (team === 'blue' ? 'Blue' : 'Red');
}
function codenamesCompositionProblem(room) {
  for (const team of ['red', 'blue']) {
    const name = codenamesTeamName(room, team);
    const members = room.seats.filter(s => s.codenamesTeam === team);
    if (!members.length) return `The ${name} team has no players. Move someone onto the ${name} team.`;
    const spies = members.filter(s => s.codenamesRole === 'spymaster');
    if (spies.length === 0) return `The ${name} team needs a Spymaster. Set one player's role to Spymaster.`;
    if (spies.length > 1) return `The ${name} team has ${spies.length} Spymasters - only one is allowed.`;
    if (!members.some(s => s.codenamesRole === 'operative')) return `The ${name} team needs at least one Operative.`;
  }
  return null;
}

let seatCounter = 1;
function newSeatId() { return 's' + seatCounter++; }
let botCounter = 1;
const BOT_NAMES = ['Nova', 'Chip', 'Ace', 'Pixel', 'Rex', 'Momo', 'Ziggy', 'Onyx', 'Bolt', 'Sage'];

function addBot(room, skill) {
  if (room.type === 'openmic') return { ok: false, error: 'Open Mic needs real people with microphones — invite friends!' };
  if (room.seats.length >= maxSeats(room)) return { ok: false, error: 'Room is full.' };
  const id = 'bot' + botCounter++;
  room.seats.push({
    id, name: BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)] + ' (bot)',
    isBot: true, skill: skill || 'pro', ws: null, disconnected: false, autoPilot: false, team: -1,
  });
  return { ok: true };
}

function broadcast(room) {
  for (const s of room.seats) {
    if (!s.isBot && s.ws && s.ws.readyState === 1) {
      s.ws.send(JSON.stringify(viewerState(room, s.id)));
    }
  }
}

/* ---------------- per-game state builders ---------------- */

function seqPub(room) {
  const g = room.game;
  if (!g) return { board: null, hand: null, turn: null, winner: null, locked: [], sequences: [], pendingSequence: null, lastAction: null, log: [] };
  return {
    teams: g.seats.reduce((acc, s) => {
      if (!acc[s.team]) acc[s.team] = [];
      acc[s.team].push(s.name);
      return acc;
    }, []),
    teamCount: g.teamCount,
    seqNeeded: g.seqNeeded,
    seqCount: g.seqCount,
    board: g.board.map(c => ({ key: c.key, chip: c.chip, corner: c.corner })),
    deckCount: g.deck.length,
    discardCount: g.discard.length,
    locked: Array.from(g.locked),
    sequences: (g.sequences || []).flatMap((items, team) => items.map(cells => ({ team, cells: cells.slice() }))),
    pendingSequence: g.pendingSequence ? {
      by: g.pendingSequence.by,
      team: g.pendingSequence.team,
      target: g.pendingSequence.target,
      total: g.pendingSequence.total,
      selectedCount: g.pendingSequence.selected.length,
      options: g.pendingSequence.options.map(cells => cells.slice()),
    } : null,
    turn: seq.turnOf(g),
    winner: g.winner,
    lastAction: g.lastAction,
    log: g.log,
  };
}

function ludoPub(room) {
  const g = room.game;
  if (!g) return { board: null, turn: null, winner: null, lastAction: null, log: [] };
  const pub = ludo.publicState(g);
  return {
    board: null,
    turn: pub.turn,
    winner: pub.winner,
    lastAction: pub.lastAction,
    log: pub.log,
    die: pub.die,
    rollsLeft: pub.rollsLeft,
    sixes: pub.sixes,
    pending: pub.pending,
    legal: pub.legal,
    tokens: pub.tokens,
    ludoSeats: pub.seats,
    colorHex: ludo.COLOR_HEX,
  };
}

function unoPub(room) {
  const g = room.game;
  if (!g) return { board: null, turn: null, winner: null, lastAction: null, log: [], variant: (room.options && room.options.variant) || 'classic', side: 'light', challenge: null, awaitingColor: null, unoPending: null, stack: null, swap: null, target: null, power: null, setupPass: null, exchange: null, tagPass: null, teamPlay: null, roulette: null, dosRow: null, dosDump: null, dosTurn: null, piles: null, pileColors: null, dos2Turn: null, attack: null, spin: null, knockouts: 0, scores: null, roundPoints: null, matchWinner: null };
  const topCard = g.discard[g.discard.length - 1] || null;
  const topFace = topCard ? uno.faceOf(g, topCard) : null;
  const fc = c => { const f = uno.faceOf(g, c); return { uid: c.uid, color: f.color, value: f.value, flexColor: f.flexColor || null, flex: !!f.flex, flipIcon: !!f.flipIcon, passSymbol: !!f.passSymbol, spin: !!c.spin, star: !!c.star }; };
  return {
    variant: g.variant,
    side: g.side,
    challenge: g.pendingChallenge ? { by: g.pendingChallenge.by, target: g.pendingChallenge.target, colorBefore: g.pendingChallenge.colorBefore, kind: g.pendingChallenge.kind, chosenColor: g.pendingChallenge.chosenColor } : null,
    awaitingColor: g.awaitingColor || null,
    stack: g.stackPending ? { amount: g.stackPending.amount, lastValue: g.stackPending.lastValue, target: g.stackPending.target } : null,
    swap: g.pendingSwap ? { by: g.pendingSwap.by } : null,
    target: g.pendingTarget ? { by: g.pendingTarget.by, kind: g.pendingTarget.kind } : null,
    power: g.power ? Object.assign({}, g.power) : null,
    setupPass: g.setupPass ? { remaining: g.setupPass.needed.slice() } : null,
    exchange: g.pendingExchange ? { a: g.pendingExchange.a, b: g.pendingExchange.b, turn: g.pendingExchange.turn } : null,
    tagPass: g.pendingTag ? { from: g.pendingTag.from, to: g.pendingTag.to, left: g.pendingTag.left, count: g.pendingTag.count } : null,
    teamPlay: g.pendingTeamPlay ? { by: g.pendingTeamPlay.by, partner: g.pendingTeamPlay.partner } : null,
    dosRow: g.variant === 'dos' ? g.centerRow.map(slot => ({ card: fc(slot.card), played: slot.played.map(fc), matched: !!slot.matched })) : null,
    dosDump: g.dosDump ? { seat: g.dosDump.seat, left: g.dosDump.left, forced: !!g.dosDump.forced } : null,
    dosTurn: g.variant === 'dos' && g.dosTurn ? { matchedAny: !!g.dosTurn.matchedAny, hasDrawn: !!g.dosTurn.hasDrawn, canDraw: !g.dosTurn.matchedAny && !g.dosTurn.hasDrawn } : null,
    piles: g.variant === 'dos2' && g.piles ? [0, 1].map(i => { const tc = g.piles[i][g.piles[i].length - 1]; return tc ? fc(tc) : null; }) : null,
    pileColors: g.variant === 'dos2' ? [g.pileTopColor[0] || null, g.pileTopColor[1] || null] : null,
    dos2Turn: g.variant === 'dos2' && g.dos2Turn ? { plays: g.dos2Turn.plays, hasDrawn: !!g.dos2Turn.hasDrawn, canDraw: g.dos2Turn.plays === 0 && !g.dos2Turn.hasDrawn && !(g.dos2Must && g.dos2Must.seat === g.seats[g.turnIdx].id), must: g.dos2Must ? { seat: g.dos2Must.seat, stack: g.dos2Must.stack } : null } : null,
    roulette: g.pendingRoulette ? { by: g.pendingRoulette.by, target: g.pendingRoulette.target } : null,
    attack: g.variant === 'attack' ? (g.pendingHit ? { phase: 'hit', presses: g.pendingHit.presses, pressesLeft: g.pendingHit.pressesLeft, target: g.pendingHit.target, targetName: (g.seats.find(x => x.id === g.pendingHit.target) || {}).name, deflected: !!g.pendingHit.deflected, wata: !!g.pendingHit.wata, starter: !!g.pendingHit.starter, firstBy: g.pendingHit.firstBy, lastLaunched: g.pendingHit.lastLaunched || 0 } : g.pendingAttack ? { phase: 'pick', presses: g.pendingAttack.presses, byId: g.pendingAttack.byId, starter: !!g.pendingAttack.starter } : { phase: 'idle' }) : null,
    spin: (g.variant === 'spin' || g.variant === 'spin2') ? { segment: g.spinSegment ? g.spinSegment.type : null, segmentColor: g.spinSegment ? (g.spinSegment.color || null) : null, byId: g.spinSegment ? g.spinSegment.byId : null, rollId: g.spinRollId, choiceType: g.pendingSpinChoice ? g.pendingSpinChoice.type : null, choiceSeat: g.pendingSpinChoice ? g.pendingSpinChoice.seatId : null, tour: g.pendingTour ? { current: g.pendingTour.current, mustSwap: !!g.pendingTour.mustSwap, seenCount: g.pendingTour.seen.length, total: g.seats.length, seen: g.pendingTour.seen.slice() } : null, shout: g.pendingShout ? { label: g.pendingShout.label, byId: g.pendingShout.byId } : null, reveal: (g.spinReveal && g.hands[g.spinReveal.seatId]) ? { seatId: g.spinReveal.seatId, cards: g.hands[g.spinReveal.seatId].filter(c => g.spinReveal.uids.includes(c.uid)).map(fc) } : null, x2: !!g.spin2x, plays: g.spinPlays || 0 } : null,
    knockouts: g.knockouts || 0,
    unoPending: g.unoPending ? g.unoPending.seat : null,
    scores: g.scores,
    roundPoints: g.roundPoints,
    matchWinner: g.matchWinner,
    discardTop: topCard ? { uid: topCard.uid, color: topFace.color, value: topFace.value, flexColor: topFace.flexColor || null, flex: !!topFace.flex, flipIcon: !!topFace.flipIcon, passSymbol: !!topFace.passSymbol, spin: !!topCard.spin, star: !!topCard.star } : null,
    currentColor: g.currentColor,
    currentValue: g.currentValue,
    direction: g.dir,
    deckCount: g.deck.length,
    drawnUid: g.drawnUid,
    unoSeats: g.seats.map(x => ({ id: x.id, name: x.name, isBot: x.isBot, skill: x.skill, handCount: g.hands[x.id].length, out: !!(g.eliminated && g.eliminated[x.id]) })),
    turn: g.seats[g.turnIdx].id,
    winner: g.winner,
    lastAction: g.lastAction,
    log: g.log,
  };
}

function tttPub(room) {
  const g = room.game;
  if (!g) return { board: null, turn: null, winner: null, lastAction: null, log: [] };
  const pub = ttt.publicState(g);
  return {
    board: pub.board,
    turn: pub.turn,
    turnMark: pub.turnMark,
    winner: pub.winner,
    draw: pub.draw,
    winLine: pub.winLine,
    lastAction: pub.lastAction,
    log: pub.log,
    tttSeats: pub.seats,
  };
}

function pubState(room, viewerSeatId) {
  const isLobby = !room.game;
  const safeGameOptions = { ...(room.options || {}) };
  delete safeGameOptions.customWords; // a custom pack's full word list stays server-side; the board itself reveals what matters
  const st = {
    t: 'state',
    code: room.code,
    gameType: room.type,
    gameOptions: safeGameOptions,
    phase: isLobby ? 'lobby' : room.game.phase,
    you: null, // filled per viewer below
    hostId: room.hostId,
    seats: room.seats.map(s => ({
      id: s.id, name: s.name, isBot: s.isBot, skill: s.skill,
      connected: s.isBot ? true : (room.local ? true : !!(s.ws && s.ws.readyState === 1)),
      autoPilot: !s.isBot && s.disconnected && !!room.game,
      team: s.team,
      color: room.type === 'ludo' ? ludo.colorFor(room.seats.length, room.seats.indexOf(s)) : undefined,
      codenamesTeam: s.codenamesTeam || null, codenamesRole: s.codenamesRole || null, codenamesSide: Number.isInteger(s.codenamesSide) ? s.codenamesSide : null,
    })),
    chat: room.chat.slice(-50),
    moveNo: room.game ? room.game.moveNo : 0,
    isLocal: !!room.local,
    teamColors: room.type === 'codenames' ? (room.teamColors || { red: null, blue: null }) : undefined,
    sequenceTeamColors: room.type === 'sequence' ? sanitizeSequenceTeamColors(room.sequenceTeamColors) : undefined,
    sequenceChipSize: room.type === 'sequence' ? sanitizeSequenceChipSize(room.sequenceChipSize) : undefined,
    setupWarning: room.type === 'codenames' && !room.game ? codenamesCompositionProblem(room) : null,
    canSwitchTeams: room.type === 'codenames' ? !room.game : (room.type === 'sequence' && !room.game && room.seats.length % 2 === 0 && room.seats.length >= 4),
  };
  if (room.type === 'ludo') return Object.assign(st, ludoPub(room));
  if (room.type === 'monopolydeal') return room.game ? Object.assign(st, monopolyDeal.publicState(room.game, viewerSeatId, room.local)) : st;
  if (room.type === 'uno') return Object.assign(st, unoPub(room));
  if (room.type === 'ttt') return Object.assign(st, tttPub(room));
  if (room.type === 'phase10') return room.game ? Object.assign(st, phase10.publicState(room.game, viewerSeatId, room.local)) : st;
  if (room.type === 'skipbo') return room.game ? Object.assign(st, skipbo.publicState(room.game, viewerSeatId, room.local)) : st;
  if (room.type === 'codenames') return room.game ? Object.assign(st, codenames.publicState(room.game, viewerSeatId)) : st;
  return Object.assign(st, seqPub(room));
}

function viewerState(room, viewerSeatId) {
  const st = pubState(room, viewerSeatId);
  st.you = viewerSeatId;
  const viewerSeat = seatOf(room, viewerSeatId);
  st.rejoinToken = viewerSeat && !viewerSeat.isBot ? viewerSeat.token : null;
  if (['sequence', 'phase10', 'codenames', 'uno', 'skipbo'].includes(room.type) && !room.local && room.game && viewerSeatId === room.hostId) {
    st.rejoinCredentials = room.seats
      .filter(seat => !seat.isBot && seat.token)
      .map(seat => ({ seatId: seat.id, name: seat.name, token: seat.token }));
  }
  if (room.type === 'phase10') return st;
  if (room.type === 'skipbo') {
    st.yourTurn = room.game ? room.game.phase === 'playing' && st.turn === viewerSeatId : false;
    if (room.game && room.local) st.yourTurn = room.game.phase === 'playing';
    return st;
  }
  if (room.type === 'codenames') {
    st.yourTurn = room.game ? codenames.eligibleIds(room.game).includes(viewerSeatId) : false;
    return st;
  }
  if (room.type === 'monopolydeal') {
    st.yourTurn = room.game ? room.game.phase === 'playing' && st.turn === viewerSeatId : false;
    if (room.game && room.local) st.yourTurn = room.game.phase === 'playing';
    return st;
  }
  if (room.type === 'ludo') {
    st.hand = [];
    st.yourTurn = room.game ? room.game.phase === 'playing' && st.turn === viewerSeatId : false;
    if (room.game && room.local) st.yourTurn = room.game.phase === 'playing';
    return st;
  }
  if (room.type === 'uno') {
    st.hand = [];
    st.yourTurn = false;
    if (room.game) {
      if (room.local) {
        st.localHands = {};
        for (const x of room.game.seats) {
          st.localHands[x.id] = room.game.hands[x.id].map(c => { const f = uno.faceOf(room.game, c); return { uid: c.uid, color: f.color, value: f.value, flexColor: f.flexColor || null, flex: !!f.flex, flipIcon: !!f.flipIcon, passSymbol: !!f.passSymbol, spin: !!c.spin, star: !!c.star }; });
        }
        st.yourTurn = room.game.phase === 'playing';
      } else {
        st.hand = room.game.hands[viewerSeatId].map(c => { const f = uno.faceOf(room.game, c); return { uid: c.uid, color: f.color, value: f.value, flexColor: f.flexColor || null, flex: !!f.flex, flipIcon: !!f.flipIcon, passSymbol: !!f.passSymbol, spin: !!c.spin, star: !!c.star }; });
        st.yourTurn = room.game.phase === 'playing' && st.turn === viewerSeatId;
      }
    }
    return st;
  }
  if (room.type === 'ttt') {
    st.hand = [];
    st.yourTurn = room.game ? room.game.phase === 'playing' && st.turn === viewerSeatId : false;
    if (room.game && room.local) st.yourTurn = room.game.phase === 'playing';
    return st;
  }
  // sequence
  if (room.game) {
    if (room.local) {
      st.localHands = {};
      for (const s of room.game.seats) {
        st.localHands[s.id] = room.game.hands[s.id].map(c => ({
          uid: c.uid, key: c.key, kind: seq.kindOf(c.key),
          dead: seq.deadCards(room.game, s.id).includes(c.uid),
        }));
      }
      st.yourTurn = room.game.phase === 'playing';
      st.hand = [];
    } else {
      const pub = seq.publicState(room.game, viewerSeatId);
      st.hand = pub.hand;
      st.yourTurn = pub.yourTurn;
    }
  } else {
    st.hand = [];
    st.yourTurn = false;
  }
  return st;
}

function sendTo(room, seatId) {
  const seat = seatOf(room, seatId);
  if (seat && !seat.isBot && seat.ws && seat.ws.readyState === 1) {
    seat.ws.send(JSON.stringify(viewerState(room, seatId)));
    if (['sequence', 'phase10', 'codenames'].includes(room.type) && room.game && (room.type === 'codenames' ? ['clue', 'guess', 'sudden'].includes(room.game.phase) : room.game.phase === 'playing') && room.voiceMessages.length) {
      seat.ws.send(JSON.stringify({ t: 'voiceHistory', messages: room.voiceMessages.map(message => ({ ...message })) }));
    }
  }
}

function sendErr(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'error', msg }));
}

/* ---------------- bot scheduling ---------------- */

function spinShoutSeat(g) {
  const cands = g.seats.filter(x => x.id !== g.pendingShout.byId && g.hands[x.id].length > 0);
  const human = cands.find(x => !x.isBot);
  return (human || cands[0] || g.seats[0]).id;
}

function currentSeat(room) {
  if (!room.game) return null;
  if (room.type === 'codenames') return room.game.phase === 'over' ? null : room.game.seats.find(s => s.id === codenames.currentActor(room.game)) || null;
  if (room.game.phase !== 'playing') return null;
  if (room.type === 'monopolydeal') {
    const g = room.game;
    const id = g.pendingPayment ? g.pendingPayment.to : g.pendingRent ? g.pendingRent.from : g.pendingDiscard ? g.pendingDiscard.seat : g.seats[g.turnIdx].id;
    return g.seats.find(x => x.id === id);
  }
  if (room.type === 'ludo') return room.game.seats[room.game.turnIdx];
  if (room.type === 'uno' || room.type === 'skipbo') {
    const g = room.game;
    const id = g.setupPass ? g.setupPass.needed[0]
      : g.pendingTag ? g.pendingTag.from
      : g.pendingExchange ? g.pendingExchange.turn
      : g.pendingHit ? g.pendingHit.target
      : g.pendingAttack ? g.pendingAttack.byId
      : g.pendingTour ? g.pendingTour.current
      : g.pendingSpinChoice ? g.pendingSpinChoice.seatId
      : g.pendingShout ? spinShoutSeat(g)
      : g.dosDump ? g.dosDump.seat
      : g.pendingChallenge ? g.pendingChallenge.target
      : g.awaitingColor ? g.awaitingColor
      : g.stackPending ? g.stackPending.target
      : g.pendingRoulette ? g.pendingRoulette.target
      : g.pendingSwap ? g.pendingSwap.by
      : g.pendingTarget ? g.pendingTarget.by
      : (g.unoPending && g.seats.some(x => x.id === g.unoPending.seat && x.isBot)) ? g.unoPending.seat
      : g.seats[g.turnIdx].id;
    return g.seats.find(x => x.id === id);
  }
  if (room.type === 'ttt' || room.type === 'phase10') return room.game.seats[room.game.turnIdx];
  const id = seq.turnOf(room.game);
  return room.game.seats.find(x => x.id === id);
}

function isBotTurn(room) {
  const s = currentSeat(room);
  return s && (s.isBot || (s.disconnected && !!room.game));
}

function seqBotStep(room) {
  const s = currentSeat(room);
  const g = room.game;
  if (g.pendingSequence && g.pendingSequence.by === s.id) {
    const window = g.pendingSequence.options[0];
    const endpoints = seq.sequenceEndpoints(g, window);
    const picked = seq.selectSequence(g, s.id, endpoints);
    if (picked.ok) {
      broadcast(room);
      if (g.phase === 'playing') scheduleBot(room);
    }
    return;
  }
  const dead = seq.deadCards(g, s.id);
  if (dead.length) {
    const r = seq.apply(g, s.id, { t: 'swap', uid: dead[0] });
    if (r.ok) { broadcast(room); scheduleBot(room); return; }
  }
  const move = seq.botMove(g, s.id, s.skill);
  if (!move) { scheduleBot(room); return; }
  const r = seq.apply(g, s.id, move);
  if (r.ok) {
    broadcast(room);
    if (g.phase === 'playing') scheduleBot(room);
  } else {
    seq.skipTurn(g);
    broadcast(room);
    scheduleBot(room);
  }
}

function ludoBotStep(room) {
  const s = currentSeat(room);
  const g = room.game;
  const move = ludo.botMove(g, s.id, s.skill);
  if (!move) { scheduleBot(room); return; }
  const r = ludo.apply(g, s.id, move);
  if (r.ok) {
    broadcast(room);
    if (g.phase === 'playing') scheduleBot(room);
  } else {
    scheduleBot(room);
  }
}


function monopolyDealBotStep(room) {
  const seat = currentSeat(room);
  if (!seat) return;
  const action = monopolyDeal.botMove(room.game, seat.id, seat.skill);
  if (!action) { scheduleBot(room); return; }
  const r = monopolyDeal.apply(room.game, seat.id, action);
  if (r.ok) { broadcast(room); if (room.game.phase === 'playing') scheduleBot(room); }
  else { console.warn('[monopolydeal bot]', r.error); scheduleBot(room); }
}

function unoBotStep(room) {
  const s = currentSeat(room);
  const g = room.game;
  const move = uno.botMove(g, s.id, s.skill);
  if (!move) { scheduleBot(room); return; }
  const r = uno.apply(g, s.id, move);
  if (r.ok) {
    broadcast(room);
    if (g.phase === 'playing') scheduleBot(room);
  } else {
    scheduleBot(room);
  }
}

function phase10BotStep(room) {
  const seat = currentSeat(room);
  if (!seat) return;
  const action = phase10.botMove(room.game, seat.id);
  if (!action) { scheduleBot(room); return; }
  const result = phase10.apply(room.game, seat.id, action);
  if (!result.ok) { console.warn('[phase10 bot]', result.error); scheduleBot(room); return; }
  room.lastActive = Date.now();
  broadcast(room);
  if (room.game.phase === 'playing') scheduleBot(room);
}

function skipboBotStep(room) {
  const seat = currentSeat(room);
  if (!seat) return;
  const action = skipbo.botMove(room.game, seat.id);
  if (!action) { scheduleBot(room); return; }
  const result = skipbo.apply(room.game, seat.id, action);
  if (!result.ok) { console.warn('[skipbo bot]', result.error); scheduleBot(room); return; }
  room.lastActive = Date.now();
  broadcast(room);
  if (room.game.phase === 'playing') scheduleBot(room);
}

function codenamesBotStep(room) {
  const seat = currentSeat(room);
  if (!seat || !seat.isBot) return;
  const action = codenames.botMove(room.game, seat.id);
  if (!action) { scheduleBot(room); return; }
  const result = codenames.apply(room.game, seat.id, action);
  if (!result.ok) { console.warn('[codenames bot]', result.error); scheduleBot(room); return; }
  room.lastActive = Date.now();
  broadcast(room);
  if (room.game.phase !== 'over' && isBotTurn(room)) scheduleBot(room);
}

function tttBotStep(room) {
  const s = currentSeat(room);
  const g = room.game;
  const move = ttt.botMove(g, s.id, s.skill);
  if (!move) { scheduleBot(room); return; }
  const r = ttt.apply(g, s.id, move);
  if (r.ok) {
    broadcast(room);
    if (g.phase === 'playing') scheduleBot(room);
  } else {
    scheduleBot(room);
  }
}

function scheduleBot(room) {
  if (room.botTimer || !isBotTurn(room)) return;
  let delay = 700 + Math.random() * 900;
  if (room.type === 'codenames' && room.game) {
    // Codenames bots should feel like they're thinking: the clue-giver
    // pauses longest before offering a clue, and operatives reveal their
    // guesses one at a time with a gentle pause before each card (and a
    // slightly longer pause as the turn goes on), instead of rattling
    // through the whole turn in a second or two.
    const g = room.game;
    if (g.phase === 'clue') delay = 2300 + Math.random() * 1600;
    else if (g.phase === 'guess' || g.phase === 'sudden') delay = 1700 + Math.random() * 1300 + Math.min(g.guessesMade || 0, 3) * 250;
  }
  if (room.type === 'uno') {
    // UNO bots take a long, human-like pause to "think" before every
    // action — draw-then-play chains and multi-card turns pace out
    // one move at a time.
    delay = 1800 + Math.random() * 1700;
  }
  room.botTimer = setTimeout(() => {
    room.botTimer = null;
    if (!isBotTurn(room)) return;
    if (room.type === 'monopolydeal') monopolyDealBotStep(room);
    else if (room.type === 'ludo') ludoBotStep(room);
    else if (room.type === 'uno') unoBotStep(room);
    else if (room.type === 'ttt') tttBotStep(room);
    else if (room.type === 'phase10') phase10BotStep(room);
    else if (room.type === 'skipbo') skipboBotStep(room);
    else if (room.type === 'codenames') codenamesBotStep(room);
    else seqBotStep(room);
  }, delay);
}

function endBotChain(room) {
  if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }
}

/* ---------------- game lifecycle ---------------- */

function startGame(room) {
  if (room.game && room.game.scores) room.matchScores = { ...room.game.scores }; // UNO: carry match scores into the next round
  if (room.phase10Timer) { clearTimeout(room.phase10Timer); room.phase10Timer = null; }
  const seats = room.seats.map(s => ({ id: s.id, name: s.name, isBot: s.isBot, skill: s.skill, team: s.team, codenamesTeam: s.codenamesTeam, codenamesRole: s.codenamesRole, codenamesSide: s.codenamesSide }));
  if (room.type === 'uno' && room.options && room.options.variant === 'teams') {
    // Teams needs pairs: pad with bots to an even count of at least 4
    const botNames = ['Bot Vega', 'Bot Mira', 'Bot Otto', 'Bot Ivy', 'Bot Koda', 'Bot Nils', 'Bot Rue', 'Bot Sol'];
    let bi = 0;
    while (seats.length < 4 || seats.length % 2 === 1) {
      let id = 'teampad' + bi;
      while (seats.some(x => x.id === id)) id += 'x';
      seats.push({ id, name: botNames[bi % botNames.length], isBot: true, skill: (room.options && room.options.botDifficulty) || 'pro' });
      bi++;
    }
  }
  room.game = room.type === 'phase10' ? phase10.createGame({ seats })
    : room.type === 'monopolydeal' ? monopolyDeal.createGame({ seats })
    : room.type === 'ludo' ? ludo.createGame({ seats })
    : room.type === 'uno' ? uno.createGame({ seats, variant: room.options && room.options.variant, scores: room.matchScores || undefined })
    : room.type === 'ttt' ? ttt.createGame({ seats })
    : room.type === 'skipbo' ? skipbo.createGame({ seats, ...(room.options || {}) })
    : room.type === 'codenames' ? codenames.createGame({ seats, ...(room.options || {}), teamColors: room.teamColors || { red: null, blue: null } })
    : seq.createGame({ seats });
  if (room.type === 'codenames' && room.game) room.game.teamColors = { red: (room.teamColors && room.teamColors.red) || null, blue: (room.teamColors && room.teamColors.blue) || null };
  if (room.type === 'sequence') room.seats.forEach((s, i) => { s.team = room.game.seats[i].team; });
  room.chat = [];
  room.voiceMessages = [];
  endBotChain(room);
  scheduleBot(room);
}

function rematch(room) {
  if (!room.game || room.game.phase !== 'over') return { ok: false, error: 'No finished game to restart.' };
  startGame(room);
  broadcast(room);
  return { ok: true };
}

function destroyRoom(room) {
  endBotChain(room);
  if (room.phase10Timer) { clearTimeout(room.phase10Timer); room.phase10Timer = null; }
  for (const s of room.seats) {
    if (s.ws && s.ws.readyState === 1) {
      s.ws.send(JSON.stringify({ t: 'kicked', msg: 'Room closed.' }));
      try { s.ws.close(); } catch (e) { /* noop */ }
    }
  }
  rooms.delete(room.code);
}

// rooms with no humans and no fresh activity get swept
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const humans = room.seats.filter(s => !s.isBot && s.ws && s.ws.readyState === 1);
    if (humans.length === 0 && now - room.lastActive > 5 * 60 * 1000) destroyRoom(room);
  }
}, 60 * 1000);

/* ---------------- websocket handling ---------------- */

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    const room = rooms.get(ws.roomCode);
    const mySeat = room && ws.seatId ? seatOf(room, ws.seatId) : null;

    switch (msg.t) {
      case 'create': {
        if (ws.roomCode) return;
        const room = createRoom(msg.game, msg.options);
        const id = newSeatId();
        room.seats.push({ id, name: sanitizeName(msg.name), isBot: false, skill: 'pro', token: msg.token || newReconnectToken(), ws, disconnected: false, autoPilot: false, team: -1 });
        room.hostId = id;
        ws.roomCode = room.code;
        ws.seatId = id;
        assignDefaultTeams(room);
        assignDefaultCodenames(room);
        sendTo(room, id);
        break;
      }
      case 'join': {
        if (ws.roomCode) return;
        let room = rooms.get(String(msg.room || '').toUpperCase());
        if (!room && msg.voiceFor) room = ensureLinkedVoiceRoom(msg);
        if (!room) { sendErr(ws, 'Room not found. Double-check the code.'); return; }
        if (room.linkedGameCode && !voiceRoomProof(room, msg)) { sendErr(ws, 'Open the voice call from your game room.'); return; }
        const name = sanitizeName(msg.name);
        const token = msg.token || null;
        const tokenSeat = token ? room.seats.find(s => !s.isBot && s.token === token) : null;
        if (room.game && tokenSeat && tokenSeat.name.trim().toLowerCase() !== name.trim().toLowerCase()) {
          sendErr(ws, 'Player name must match the original seat name to rejoin this ongoing game.');
          return;
        }

        // reclaim own seat after a refresh: match reconnect token, then name
        let existing = token ? room.seats.find(s => !s.isBot && s.disconnected && s.token === token) : null;
        if (!existing) existing = room.seats.find(s => !s.isBot && s.disconnected && !s.autoPilot && s.name === name && !s.token);
        if (!existing && !token) existing = room.seats.find(s => !s.isBot && s.disconnected && s.name === name);
        if (existing) {
          existing.ws = ws; existing.disconnected = false; existing.autoPilot = false; existing.token = token || existing.token || newReconnectToken();
          ws.roomCode = room.code; ws.seatId = existing.id;
          room.lastActive = Date.now();
          sendTo(room, existing.id);
          broadcast(room);
          return;
        }
        if (room.game) { sendErr(ws, 'Game in progress — the room is locked until a rematch.'); return; }
        if (room.seats.length >= maxSeats(room)) { sendErr(ws, 'Room is full (' + maxSeats(room) + ' players max).'); return; }
        const id = newSeatId();
        room.seats.push({ id, name, isBot: false, skill: 'pro', token: token || newReconnectToken(), ws, disconnected: false, autoPilot: false, team: -1 });
        if (!room.hostId) room.hostId = id;
        ws.roomCode = room.code;
        ws.seatId = id;
        room.lastActive = Date.now();
        assignDefaultTeams(room);
        assignDefaultCodenames(room);
        broadcast(room);
        break;
      }
      case 'setTeam': {
        if (!room || !mySeat || room.game) return;
        if (room.type === 'codenames') {
          const cseat = msg.seatId ? seatOf(room, String(msg.seatId)) : mySeat;
          if (!cseat) return;
          if (msg.seatId && msg.seatId !== mySeat.id && mySeat.id !== room.hostId) {
            sendErr(ws, 'Only the host can move other players.'); return;
          }
          if (room.options?.variant === 'duet') {
            const cside = Number(msg.team) === 1 ? 1 : 0;
            if (cseat.codenamesSide === cside) return;
            cseat.codenamesSide = cside;
          } else {
            const cteam = msg.team === 'blue' ? 'blue' : 'red';
            if (cseat.codenamesTeam === cteam) return;
            cseat.codenamesTeam = cteam;
          }
          broadcast(room);
          break;
        }
        if (room.type !== 'sequence') return;
        const n = room.seats.length;
        if (room.type === 'sequence' && (n % 2 !== 0 || n < 4)) return; // solo mode or 1v1 — no switching
        const target = msg.team === 1 ? 1 : 0;
        const seat = msg.seatId ? seatOf(room, String(msg.seatId)) : mySeat;
        if (!seat) return;
        if (msg.seatId && msg.seatId !== mySeat.id && mySeat.id !== room.hostId) {
          sendErr(ws, 'Only the host can move other players.');
          return;
        }
        if (seat.team === target) return;
        seat.team = target;
        if (room.type === 'sequence') {
          // keep teams balanced: if a team is now bigger, swap its newest member back
          const c = t => room.seats.filter(s => s.team === t).length;
          if (c(0) !== c(1)) {
            const bigger = c(0) > c(1) ? 0 : 1;
            for (let i = room.seats.length - 1; i >= 0; i--) {
              const s = room.seats[i];
              if (s.team === bigger && s.id !== seat.id) { s.team = 1 - bigger; break; }
            }
          }
        }
        broadcast(room);
        break;
      }
      case 'setRole': {
        if (!room || !mySeat || room.game) return;
        if (room.type !== 'codenames') return;
        const rduet = room.options?.variant === 'duet';
        const rrole = String(msg.role || '');
        const rallowed = rduet ? ['cluegiver', 'operative'] : ['spymaster', 'operative'];
        if (!rallowed.includes(rrole)) return;
        const rseat = msg.seatId ? seatOf(room, String(msg.seatId)) : mySeat;
        if (!rseat) return;
        if (msg.seatId && msg.seatId !== mySeat.id && mySeat.id !== room.hostId) {
          sendErr(ws, "Only the host can change another player's role."); return;
        }
        if (rseat.codenamesRole === rrole) return;
        rseat.codenamesRole = rrole;
        broadcast(room);
        break;
      }
      case 'setTeamColor': {
        if (!room || !mySeat) return;
        if (room.game && room.type !== 'sequence') return; // sequence colors can change live on the board
        const scolor = String(msg.color || '').toLowerCase();
        if (!/^#[0-9a-f]{6}$/.test(scolor)) { sendErr(ws, 'Pick a valid color.'); return; }
        if (room.type === 'sequence') {
          const idx = Number(msg.team);
          if (!Number.isInteger(idx) || idx < 0 || idx > 5) return;
          const active = sequenceColorIndices(room);
          if (!active.includes(idx)) { sendErr(ws, 'That chip color is not used in this game yet.'); return; }
          const teamsMode = room.seats.length >= 2 && room.seats.length % 2 === 0;
          const myIndex = teamsMode && mySeat.team >= 0 ? mySeat.team : room.seats.indexOf(mySeat);
          const allowed = room.local ? mySeat.id === room.hostId : (mySeat.id === room.hostId || myIndex === idx);
          if (!allowed) { sendErr(ws, "Only the host or a player on that team can change its chip color."); return; }
          const effective = effectiveSequenceTeamColors(room);
          if (active.some(i => i !== idx && effective[i] === scolor)) { sendErr(ws, 'That color is already used by another team.'); return; }
          room.sequenceTeamColors = sanitizeSequenceTeamColors(room.sequenceTeamColors);
          room.sequenceTeamColors[idx] = scolor;
          room.lastActive = Date.now();
          broadcast(room);
          break;
        }
        if (room.type !== 'codenames') return;
        const cteam2 = msg.team === 'blue' ? 'blue' : 'red';
        if (msg.seatId && msg.seatId !== mySeat.id && mySeat.id !== room.hostId) {
          sendErr(ws, "Only the host can change another team's color."); return;
        }
        const ccolor = String(msg.color || '');
        if (!/^#[0-9a-fA-F]{6}$/.test(ccolor)) { sendErr(ws, 'Pick a valid color.'); return; }
        room.teamColors = room.teamColors || { red: null, blue: null };
        room.teamColors[cteam2] = ccolor.toLowerCase();
        broadcast(room);
        break;
      }
      case 'setChipSize': {
        if (!room || !mySeat || room.type !== 'sequence') return;
        const rawSize = Number(msg.size);
        if (!Number.isFinite(rawSize) || msg.size === '' || msg.size == null) { sendErr(ws, 'Pick a valid chip size.'); return; }
        if (mySeat.id !== room.hostId) { sendErr(ws, 'Only the host can change the chip size for the whole board.'); return; }
        room.sequenceChipSize = Math.max(40, Math.min(96, Math.round(rawSize)));
        room.lastActive = Date.now();
        broadcast(room);
        break;
      }
      case 'setName': {
        if (!room || !mySeat) return;
        // These games support changing a player's display name during a room.
        if (room.game && !['sequence', 'phase10', 'codenames', 'uno', 'skipbo'].includes(room.type)) return;
        let seat = mySeat;
        if (room.local && room.type === 'sequence' && msg.seatId) seat = seatOf(room, String(msg.seatId));
        else if (msg.seatId && String(msg.seatId) !== mySeat.id) {
          sendErr(ws, 'You can only change your own name.');
          return;
        }
        if (!seat || seat.isBot) return;
        seat.name = sanitizeName(msg.name);
        // Game engines keep their own seat snapshots for scoreboards and logs.
        if (room.game && Array.isArray(room.game.seats)) {
          const gameSeat = room.game.seats.find(s => s.id === seat.id);
          if (gameSeat) gameSeat.name = seat.name;
        }
        room.lastActive = Date.now();
        broadcast(room);
        break;
      }
      case 'addBot': {
        if (!room || !mySeat || mySeat.id !== room.hostId || room.game) return;
        const skill = msg.skill === 'chill' ? 'chill' : 'pro';
        const r = addBot(room, skill);
        if (!r.ok) sendErr(ws, r.error);
        else { assignDefaultTeams(room); assignDefaultCodenames(room); broadcast(room); }
        break;
      }
      case 'setBotSkill': {
        if (!room || !mySeat || mySeat.id !== room.hostId || room.game) return;
        const s = seatOf(room, msg.seatId);
        if (s && s.isBot) { s.skill = msg.skill === 'chill' ? 'chill' : 'pro'; broadcast(room); }
        break;
      }
      case 'removeSeat': {
        if (!room || !mySeat || mySeat.id !== room.hostId || room.game || msg.seatId === room.hostId) return;
        const idx = room.seats.findIndex(x => x.id === msg.seatId);
        if (idx > -1) {
          const s = room.seats[idx];
          if (s.ws && s.ws.readyState === 1) { try { s.ws.close(); } catch (e) { /* noop */ } }
          room.seats.splice(idx, 1);
          assignDefaultTeams(room);
          assignDefaultCodenames(room);
          broadcast(room);
        }
        break;
      }
      case 'start': {
        if (!room || !mySeat || mySeat.id !== room.hostId || room.game) return;
        if (room.type === 'openmic') { sendErr(ws, 'Open Mic is live as soon as friends join; it does not need a start button.'); return; }
        const minimum = room.type === 'codenames' ? (room.options?.variant === 'duet' ? 2 : 4) : 2;
        if (room.seats.length < minimum) { sendErr(ws, room.type === 'codenames' && room.options?.variant !== 'duet' ? 'Classic Codenames needs four players or bots: one Spymaster and one Operative per team.' : `Need at least ${minimum} players (add a bot or share the link).`); return; }
        if (room.type === 'codenames' && room.options?.variant !== 'duet') {
          const problem = codenamesCompositionProblem(room);
          if (problem) { sendErr(ws, problem); return; }
        }
        startGame(room);
        broadcast(room);
        break;
      }
      case 'quickPlay': {
        // "Play with bots": create a room, fill it with bots, start instantly
        if (ws.roomCode) return;
        if (msg.game === 'openmic') { sendErr(ws, 'Open Mic requires real friends with microphones.'); return; }
        const room = createRoom(msg.game, msg.options);
        const id = newSeatId();
        room.seats.push({ id, name: sanitizeName(msg.name), isBot: false, skill: 'pro', token: msg.token || newReconnectToken(), ws, disconnected: false, autoPilot: false, team: -1 });
        room.hostId = id;
        ws.roomCode = room.code;
        ws.seatId = id;
        const maxBots = room.type === 'monopolydeal' ? 4 : room.type === 'ludo' ? 3 : room.type === 'ttt' ? 1 : room.type === 'codenames' ? (room.options?.variant === 'duet' ? 1 : 7) : 5;
        const wantBots = parseInt(msg.bots, 10);
        let bots = Math.min(maxBots, Math.max(1, Number.isFinite(wantBots) ? wantBots : room.type === 'codenames' ? (room.options?.variant === 'duet' ? 1 : 3) : 2));
        if (room.type === 'codenames' && room.options?.variant === 'duet') bots = 1;
        if (room.type === 'codenames' && room.options?.variant !== 'duet') bots = Math.max(3, bots);
        const skill = msg.skill === 'chill' ? 'chill' : 'pro';
        for (let i = 0; i < bots; i++) addBot(room, skill);
        assignDefaultCodenames(room);
        startGame(room);
        sendTo(room, id);
        break;
      }
      case 'localPlay': {
        // "Same device" hotseat: every seat is controlled by this one device
        if (ws.roomCode) return;
        if (msg.game === 'openmic') { sendErr(ws, 'Live voice rooms require separate devices; pass-and-play is not available.'); return; }
        const localCap = msg.game === 'monopolydeal' ? 5 : MAX_SEATS;
        const names = (Array.isArray(msg.names) ? msg.names : [])
          .map(sanitizeName).filter(Boolean).slice(0, localCap);
        if (names.length < 2) { sendErr(ws, 'Need at least 2 players.'); return; }
        const room = createRoom(msg.game, msg.options);
        room.local = true;
        const token = msg.token || newReconnectToken();
        names.forEach((nm, i) => {
          room.seats.push({
            id: newSeatId(), name: nm, isBot: false, skill: 'pro', token,
            ws: i === 0 ? ws : null, disconnected: false, autoPilot: false,
            team: (Array.isArray(msg.teams) && (msg.teams[i] === 0 || msg.teams[i] === 1)) ? msg.teams[i] : -1,
          });
        });
        room.hostId = room.seats[0].id;
        ws.roomCode = room.code;
        ws.seatId = room.seats[0].id;
        assignDefaultTeams(room);
        sendTo(room, room.seats[0].id); // lobby — host reviews, then starts
        break;
      }
      case 'rematch': {
        if (!room || !mySeat || mySeat.id !== room.hostId) return;
        rematch(room);
        break;
      }
      // ---- sequence actions ----
      case 'selectSequence': {
        if (!room || !mySeat || !room.game || room.type !== 'sequence') return;
        let seatId = mySeat.id;
        if (room.local && msg.as) {
          const asSeat = seatOf(room, String(msg.as));
          if (asSeat && seq.turnOf(room.game) === asSeat.id) seatId = asSeat.id;
        }
        const r = seq.selectSequence(room.game, seatId, msg.cells);
        if (!r.ok) { sendErr(ws, r.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        scheduleBot(room);
        break;
      }
      case 'play':
      case 'playJack1':
      case 'swap': {
        if (!room || !mySeat || !room.game || room.type !== 'sequence') return;
        let seatId = mySeat.id;
        if (room.local && msg.as) {
          const asSeat = seatOf(room, String(msg.as));
          if (asSeat && seq.turnOf(room.game) === asSeat.id) seatId = asSeat.id;
        }
        const action = { t: msg.t, uid: msg.uid, cell: msg.cell != null ? msg.cell : null };
        const r = seq.apply(room.game, seatId, action);
        if (!r.ok) { sendErr(ws, r.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        scheduleBot(room);
        break;
      }
      // ---- ludo actions ----
      case 'roll':
      case 'move': {
        if (!room || !mySeat || !room.game || room.type !== 'ludo') return;
        let seatId = mySeat.id;
        if (room.local && msg.as) {
          const asSeat = seatOf(room, String(msg.as));
          if (asSeat && room.game.turnIdx >= 0 && room.game.seats[room.game.turnIdx].id === asSeat.id) seatId = asSeat.id;
        }
        const action = msg.t === 'roll' ? { t: 'roll' } : { t: 'move', token: msg.token };
        const r = ludo.apply(room.game, seatId, action);
        if (!r.ok) { sendErr(ws, r.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        scheduleBot(room);
        break;
      }
      // ---- Monopoly Deal actions ----
      case 'dealAction': {
        if (!room || !mySeat || !room.game || room.type !== 'monopolydeal') return;
        let seatId = mySeat.id;
        if (room.local && msg.as) {
          const asSeat = seatOf(room, String(msg.as));
          if (asSeat) seatId = asSeat.id;
        }
        const r = monopolyDeal.apply(room.game, seatId, msg.action || {});
        if (!r.ok) { sendErr(ws, r.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        scheduleBot(room);
        break;
      }
      // ---- uno actions ----
      case 'playCard':
      case 'draw':
      case 'pass':
      case 'challenge':
      case 'accept':
      case 'chooseColor':
      case 'swap7':
      case 'takeStack':
      case 'rouletteColor':
      case 'callUno':
      case 'catchUno':
      case 'passCard':
      case 'attackPress':
      case 'attackDraw':
      case 'attackPick':
      case 'spinChoice':
      case 'shout':
      case 'dosMatch': {
        if (!room || !mySeat || !room.game || room.type !== 'uno') return;
        let seatId = mySeat.id;
        if (room.local && msg.as) {
          const asSeat = seatOf(room, String(msg.as));
          if (asSeat && (room.game.seats[room.game.turnIdx].id === asSeat.id || (room.game.pendingChallenge && room.game.pendingChallenge.target === asSeat.id) || (room.game.awaitingColor && room.game.awaitingColor === asSeat.id) || (room.game.stackPending && room.game.stackPending.target === asSeat.id) || (room.game.pendingRoulette && room.game.pendingRoulette.target === asSeat.id) || (room.game.pendingSwap && room.game.pendingSwap.by === asSeat.id) || (room.game.pendingTarget && room.game.pendingTarget.by === asSeat.id) || (room.game.setupPass && room.game.setupPass.needed.includes(asSeat.id)) || (room.game.pendingTag && room.game.pendingTag.from === asSeat.id) || (room.game.pendingExchange && room.game.pendingExchange.turn === asSeat.id) || (room.game.dosDump && room.game.dosDump.seat === asSeat.id) || (room.game.unoPending && room.game.unoPending.seat === asSeat.id) || (room.game.pendingHit && room.game.pendingHit.target === asSeat.id) || (room.game.pendingAttack && room.game.pendingAttack.byId === asSeat.id) || (room.game.pendingTour && room.game.pendingTour.current === asSeat.id) || (room.game.pendingSpinChoice && room.game.pendingSpinChoice.seatId === asSeat.id) || (room.game.pendingShout && asSeat.id !== room.game.pendingShout.byId && room.game.hands[asSeat.id].length > 0))) seatId = asSeat.id;
        }
        const action = msg.t === 'playCard'
          ? { t: 'playCard', uid: msg.uid, color: msg.color || null }
          : msg.t === 'chooseColor'
            ? { t: 'chooseColor', color: msg.color || null }
            : msg.t === 'swap7'
              ? { t: 'swap7', target: msg.target }
              : msg.t === 'rouletteColor'
                ? { t: 'rouletteColor', color: msg.color || null }
                : msg.t === 'dosMatch'
                  ? { t: 'dosMatch', uids: msg.uids, slot: msg.slot, pile: msg.pile, color: msg.color || null }
                  : msg.t === 'passCard'
                    ? { t: 'passCard', uid: msg.uid }
                    : msg.t === 'attackPick'
                      ? { t: 'attackPick', target: msg.target }
                      : msg.t === 'spinChoice'
                        ? { t: 'spinChoice', uid: msg.uid, color: msg.color || null, number: msg.number, target: msg.target, keep: !!msg.keep }
                        : { t: msg.t };
        const r = uno.apply(room.game, seatId, action);
        if (!r.ok) { sendErr(ws, r.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        scheduleBot(room);
        break;
      }
      // ---- tic-tac-toe actions ----
      case 'tttMove': {
        if (!room || !mySeat || !room.game || room.type !== 'ttt') return;
        let seatId = mySeat.id;
        if (room.local && msg.as) {
          const asSeat = seatOf(room, String(msg.as));
          if (asSeat && room.game.seats[room.game.turnIdx].id === asSeat.id) seatId = asSeat.id;
        }
        const r = ttt.apply(room.game, seatId, { t: 'move', cell: msg.cell });
        if (!r.ok) { sendErr(ws, r.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        scheduleBot(room);
        break;
      }
      case 'phase10Action': {
        if (!room || !mySeat || !room.game || room.type !== 'phase10') return;
        let actorId = mySeat.id;
        if (room.local && msg.as) {
          const active = room.game.seats[room.game.turnIdx];
          if (active && active.id === String(msg.as)) actorId = active.id;
        }
        const result = phase10.apply(room.game, actorId, msg.action || {});
        if (!result.ok) { sendErr(ws, result.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        if (room.game.phase === 'playing') scheduleBot(room);
        break;
      }
      case 'phase10NextRound': {
        if (!room || !mySeat || mySeat.id !== room.hostId || !room.game || room.type !== 'phase10') return;
        if (room.phase10Timer) { clearTimeout(room.phase10Timer); room.phase10Timer = null; }
        const result = phase10.nextRound(room.game);
        if (!result.ok) { sendErr(ws, result.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        scheduleBot(room);
        break;
      }
      case 'skipboAction': {
        if (!room || !mySeat || !room.game || room.type !== 'skipbo') return;
        let actorId = mySeat.id;
        if (room.local && msg.as) {
          const active = room.game.seats[room.game.turnIdx];
          if (seatOf(room, String(msg.as)) && active) actorId = String(msg.as);
        }
        const result = skipbo.apply(room.game, actorId, msg.action || {});
        if (!result.ok) {
          if (result.error === 'It is not your turn.') { skipbo.markOutOfTurnPenalty(room.game, actorId); broadcast(room); }
          sendErr(ws, result.error); return;
        }
        room.lastActive = Date.now();
        broadcast(room);
        if (room.game.phase === 'playing') scheduleBot(room);
        break;
      }
      case 'skipboNextRound': {
        if (!room || !mySeat || mySeat.id !== room.hostId || !room.game || room.type !== 'skipbo') return;
        const result = skipbo.nextRound(room.game);
        if (!result.ok) { sendErr(ws, result.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        scheduleBot(room);
        break;
      }
      case 'codenamesAction': {
        if (!room || !mySeat || !room.game || room.type !== 'codenames') return;
        const result = codenames.apply(room.game, mySeat.id, msg.action || {});
        if (!result.ok) { sendErr(ws, result.error); return; }
        room.lastActive = Date.now();
        broadcast(room);
        if (room.game.phase !== 'over') scheduleBot(room);
        break;
      }
      case 'voiceSignal': {
        if (!room || !mySeat || room.type !== 'openmic' || room.local) return;
        const target = seatOf(room, String(msg.to || ''));
        const signalType = String(msg.signalType || '');
        if (!target || target.id === mySeat.id || target.isBot || target.disconnected || !target.ws || target.ws.readyState !== 1) return;
        if (!['offer', 'answer', 'candidate'].includes(signalType) || !msg.signal || typeof msg.signal !== 'object') return;
        let signalJson;
        try { signalJson = JSON.stringify(msg.signal); } catch (_) { return; }
        if (signalJson.length > 24000) { sendErr(ws, 'Voice connection setup message was too large.'); return; }
        target.ws.send(JSON.stringify({ t: 'voiceSignal', from: mySeat.id, signalType, signal: msg.signal }));
        break;
      }
      case 'voiceMessage': {
        if (!room || !mySeat || !['sequence', 'phase10', 'codenames'].includes(room.type) || room.local || !room.game) return;
        if (room.type === 'codenames' ? !['clue', 'guess', 'sudden'].includes(room.game.phase) : room.game.phase !== 'playing') return;
        const audio = typeof msg.audio === 'string' ? msg.audio : '';
        const mime = typeof msg.mime === 'string' ? msg.mime.toLowerCase().split(';')[0].trim() : '';
        const allowedMime = new Set(['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/wav']);
        if (!allowedMime.has(mime) || audio.length < 100 || audio.length > 160000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) {
          sendErr(ws, 'That voice recording could not be sent. Record a shorter clip and try again.');
          return;
        }
        const decoded = Buffer.from(audio, 'base64');
        if (!decoded.length || decoded.length > 120000 || decoded.toString('base64') !== audio) {
          sendErr(ws, 'That voice recording could not be sent. Record a shorter clip and try again.');
          return;
        }
        const now = Date.now();
        if (mySeat._lastVoiceMessage && now - mySeat._lastVoiceMessage < 1000) return;
        mySeat._lastVoiceMessage = now;
        const message = {
          id: crypto.randomUUID(),
          type: 'voice',
          fromSeatId: mySeat.id,
          name: mySeat.name,
          at: now,
          mime,
          audio,
        };
        room.voiceMessages.push(message);
        if (room.voiceMessages.length > 6) room.voiceMessages.shift();
        room.chat.push({ id: message.id, type: 'voice', name: mySeat.name, at: now });
        if (room.chat.length > 60) room.chat.shift();
        room.lastActive = now;
        broadcast(room);
        const payload = JSON.stringify({ t: 'voiceMessage', message });
        for (const s of room.seats) if (!s.isBot && s.ws && s.ws.readyState === 1) s.ws.send(payload);
        break;
      }
      case 'chat': {
        if (!room || !mySeat) return;
        const text = String(msg.text || '').replace(/[<>&]/g, '').trim().slice(0, 200);
        if (!text) return;
        const now = Date.now();
        if (mySeat._lastChat && now - mySeat._lastChat < 700) return; // anti-spam
        mySeat._lastChat = now;
        room.chat.push({ name: mySeat.name, text, at: now });
        if (room.chat.length > 60) room.chat.shift();
        const m = JSON.stringify({ t: 'chat', chat: room.chat.slice(-50) });
        for (const s of room.seats) if (!s.isBot && s.ws && s.ws.readyState === 1) s.ws.send(m);
        break;
      }
    }
  });

  ws.on('close', () => {
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    const seat = ws.seatId ? seatOf(room, ws.seatId) : null;
    if (!seat || seat.ws !== ws) return;
    seat.ws = null;
    seat.disconnected = true;

    if (!room.game) {
      // Keep the room creator as host during a temporary disconnect. Their
      // reconnect token reclaims the same seat; other players cannot take over.
      broadcast(room);
      if (room.seats.every(s => s.isBot)) destroyRoom(room);
    } else {
      // in-game: bot auto-pilot takes over; game continues
      room.lastActive = Date.now();
      broadcast(room);
      scheduleBot(room);
      if (room.seats.every(s => s.isBot)) {
        setTimeout(() => { if (!rooms.has(room.code)) return; if (room.seats.every(s => s.isBot)) destroyRoom(room); }, 10 * 60 * 1000);
      }
    }
  });
});

// keep-alive
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { try { ws.terminate(); } catch (e) { /* noop */ } continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch (e) { /* noop */ }
  }
}, 30 * 1000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Perfect Games running on http://0.0.0.0:${PORT}`);
  console.log(`Open Mic TURN mode: ${openMicTurnMode()}`);
});
