'use strict';
/* Perfect Games — Ludo client (vanilla JS) */

const $ = s => document.querySelector(s);

/* board geometry (mirrors the engine) */
const TRACK = [
  [6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],
  [8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],
  [13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0],
];
const STARTS = [0, 13, 26, 39];
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const COLORS = ['red', 'green', 'yellow', 'blue'];
const HEX = ['red','green','yellow','blue'].map(color => 'var(--team-' + color + ')'); // display colors (tokens, pills, avatars)
// physical corner slots: 0 TL green, 1 TR yellow, 2 BR blue, 3 BL red (classic board)
const SLOT_HEX = [HEX[1], HEX[2], HEX[3], HEX[0]];
const COLOR_NAMES = ['Red', 'Green', 'Yellow', 'Blue'];
const DOTS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

const S = {
  ws: null, code: null, seatId: null, name: null, token: null,
  st: null, retries: 0, tab: 'chat', pending: null,
  soundOn: true, voiceOn: true, botCount: 2, botSkill: 'pro',
  hsNames: ['Player 1', 'Player 2'], hsCount: 2,
};

/* ---------------- websocket ---------------- */

function wsUrl() {
  return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
}

function wsSend(obj) {
  if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify(obj));
  else { S.pending = obj; toast('Connecting…'); }
}

function connect() {
  S.ws = new WebSocket(wsUrl());
  S.ws.onopen = () => {
    S.retries = 0;
    hideConnBanner();
    if (S.pending) { wsSend(S.pending); S.pending = null; }
    if (!S.code) startFlow();
    else wsSend({ t: 'join', room: S.code, name: S.name, token: S.token });
  };
  S.ws.onmessage = e => { try { handle(JSON.parse(e.data)); } catch (err) { console.error(err); } };
  S.ws.onclose = () => {
    showConnBanner();
    const delay = Math.min(800 * Math.pow(1.6, S.retries++), 6000);
    setTimeout(connect, delay);
  };
}

/* ---------------- flow ---------------- */

function startFlow() {
  const params = new URLSearchParams(location.search);
  const code = (params.get('r') || '').toUpperCase();
  S.token = params.get('p') || null;
  if (code && code.length >= 4) {
    S.code = code;
    openModal('Join game', 'Join', () => {
      S.name = ($('#nameInput').value || guessName()).trim();
      wsSend({ t: 'join', room: S.code, name: S.name, token: S.token });
    });
    $('#modalNote').textContent = 'Joining room ' + code + ' — no sign-up needed.';
  } else {
    $('#modeView').classList.remove('hidden');
  }
}

function guessName() {
  const adj = ['Swift', 'Clever', 'Mighty', 'Sunny', 'Brave', 'Lucky', 'Cosmic', 'Fancy'];
  return adj[Math.floor(Math.random() * adj.length)] + (10 + Math.floor(Math.random() * 90));
}

function modeName() { return ($('#modeName').value || guessName()).trim(); }

function startWithBots() {
  $('#botModal').classList.add('hidden');
  wsSend({ t: 'quickPlay', game: 'ludo', name: modeName(), token: S.token || makeToken(), bots: S.botCount, skill: S.botSkill });
}

function startHotseat() {
  while (S.hsNames.length < S.hsCount) S.hsNames.push('');
  S.hsNames.length = S.hsCount;
  const names = S.hsNames.map((n, i) => (n || '').trim() || 'Player ' + (i + 1));
  $('#hotseatModal').classList.add('hidden');
  wsSend({ t: 'localPlay', game: 'ludo', names, token: S.token || makeToken() });
}

function leaveToMenu() {
  Snd.stopMusic();
  try { S.ws.close(); } catch (e) { /* noop */ }
  S.code = null; S.seatId = null; S.st = null; S.pending = null;
  $('#board').replaceChildren();
  history.replaceState(null, '', location.pathname);
  ['modeView', 'lobbyView', 'gameView', 'winnerOverlay', 'gameOverBar', 'friendsModal', 'hotseatModal', 'botModal', 'joinModal']
    .forEach(id => $('#' + id).classList.add('hidden'));
  $('#modeView').classList.remove('hidden');
  connect();
}

function openModal(title, actionLabel, onAction) {
  $('#modalTitle').textContent = title;
  $('#modalAction').textContent = actionLabel;
  $('#nameInput').value = S.name || guessName();
  $('#joinModal').classList.remove('hidden');
  const go = () => {
    if (!$('#nameInput').value.trim()) return;
    $('#joinModal').classList.add('hidden');
    onAction();
  };
  $('#modalAction').onclick = go;
  $('#nameInput').onkeydown = e => { if (e.key === 'Enter') go(); };
  setTimeout(() => $('#nameInput').focus(), 60);
}

function makeToken() {
  let t = '';
  const A = 'abcdefghjkmnpqrstuvwxyz23456789';
  for (let i = 0; i < 8; i++) t += A[Math.floor(Math.random() * A.length)];
  return t;
}

function syncUrl() {
  const params = new URLSearchParams();
  params.set('r', S.code);
  if (S.token) params.set('p', S.token);
  history.replaceState(null, '', location.pathname + '?' + params.toString());
}

function cleanLink() { return location.origin + '/ludo?r=' + S.code; }

/* ---------------- state handling ---------------- */

function handle(m) {
  if (m.t === 'state') {
    const prev = S.st;
    if (prev && prev.turn !== m.turn && S.voiceOn && window.speechSynthesis) { const active=(m.seats||[]).find(seat=>seat.id===m.turn); if(active) speakTurn(active.name); }
    S.st = m;
    S.code = m.code;
    if (!S.token) S.token = makeToken();
    syncUrl();
    ['modeView', 'botModal', 'friendsModal', 'hotseatModal'].forEach(id => $('#' + id).classList.add('hidden'));
    const changed = prev && prev.code === m.code && m.moveNo > prev.moveNo && m.lastAction;
    // soft background music while playing; silence in lobby/over
    if (m.phase === 'playing') Snd.startMusic();
    else Snd.stopMusic();
    render();
    if (changed) {
      onAction(m.lastAction, prev);
      if (m.lastAction.type === 'roll' || !prev.pending) rollDieAnim();
      if (m.lastAction.type === 'move') animateMove(m.lastAction, prev);
    }
    if (prev && prev.phase !== 'over' && m.phase === 'over' && m.winner != null) onWin(m.winner);
    hideConnBanner();
  } else if (m.t === 'chat') {
    S.st.chat = m.chat;
    if (S.tab === 'chat') renderPanel();
  } else if (m.t === 'error') {
    if (S.st?.phase === "playing") renderDie();
    toast(m.msg, true);
    Snd.error();
  } else if (m.t === 'kicked') {
    toast(m.msg, true);
    setTimeout(() => { location.href = '/ludo'; }, 1200);
  }
}

function onAction(a, prev) {
  if (!S.soundOn) return;
  if (a.type === 'roll') {
    Snd.roll();
    if (a.die === 6) setTimeout(Snd.rollExtra, 320);
  } else if (a.type === 'move') {
    setTimeout(Snd.tokenStep, 60);
    // capture detection
    if (prev && prev.tokens) {
      for (const c of COLORS) {
        const before = prev.tokens[c].filter(t => t.state === 'base').length;
        const after = S.st.tokens[c].filter(t => t.state === 'base').length;
        if (after > before) { setTimeout(Snd.capture, 350); break; }
      }
    }
    if (prev && prev.tokens) {
      const doneBefore = prev.tokens[COLORS[a.color]].filter(t => t.state === 'done').length;
      const doneAfter = S.st.tokens[COLORS[a.color]].filter(t => t.state === 'done').length;
      if (doneAfter > doneBefore) setTimeout(Snd.tokenHome, 350);
    }
  }
}

function onWin(colorIdx) {
  if (S.soundOn) Snd.win();
  confetti();
}

/* ---------------- render ---------------- */

function render() {
  renderHeader();
  const phase = S.st.phase;
  $('#lobbyView').classList.toggle('hidden', phase !== 'lobby');
  $('#gameView').classList.toggle('hidden', phase === 'lobby');
  $('#btnLeave').classList.toggle('hidden', !S.code);
  if (phase === 'lobby') renderLobby();
  else renderGame();
}

function renderHeader() {
  $('#btnSound').innerHTML = iconSVG(S.soundOn ? 'sound' : 'mute', 20);
  $('#btnVoice').innerHTML = iconSVG(S.voiceOn ? 'voice' : 'voiceOff', 20);
  $('#btnVoice').setAttribute('aria-pressed', String(S.voiceOn));
  $('#btnVoice').title = S.voiceOn ? 'Voice announcements on' : 'Voice announcements off';
}
function speakTurn(name) { if(!S.voiceOn||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return; window.speechSynthesis.cancel(); if(window.PGVoice){window.PGVoice.speak(`${name}'s turn`,`${name} નો વારો`);return;} const u=new SpeechSynthesisUtterance(`${name}'s turn`); u.rate=.96; window.speechSynthesis.speak(u); }

function seatColorOf(seat) { return HEX[seat.color % 4]; }

function mySeat() { return S.st.seats.find(s => s.id === S.st.you); }

function isMyTurn() {
  const st = S.st;
  if (st.isLocal) return st.phase === 'playing';
  return st.phase === 'playing' && st.turn === st.you;
}

/* ---------- lobby ---------- */

function renderLobby() {
  const st = S.st;
  const n = st.seats.length;
  $('#seatCount').textContent = n + '/4';
  $('#lobbyTitle').textContent = st.isLocal ? 'Same device · Pass & play' : 'Invite a friend to join';
  $('#lobbySub').textContent = st.isLocal
    ? 'Take turns on this screen — each player rolls when it is their turn.'
    : 'Share the room code — friends enter it on their screen to join.';

  const actions = $('#inviteActions');
  if (st.isLocal) {
    actions.innerHTML = `<p class="pass-note">📱 <b>Pass &amp; play</b> — everyone sits together and takes turns on this device.</p>`;
  } else {
    actions.innerHTML = `
      <div class="code-hero">
        <span class="code-label">Room code</span>
        <span class="code-big" id="lobbyCodeBig">${esc(S.code || '------')}</span>
        <button class="ghost code-copy-btn" data-act="copyCode">${iconSVG('copy', 14)}&nbsp;Copy</button>
      </div>
      <div class="invite-divider"><span>or share the invite link</span></div>
      <div class="invite-bar">
        <input id="inviteLink" readonly spellcheck="false" value="${esc(cleanLink())}">
        <button class="primary copy-btn" data-act="copyLink">${iconSVG('copy', 15)}&nbsp;Copy</button>
      </div>
      <div class="waiting-row" id="waitingRow">
        <span class="wdot"></span><span class="wdot"></span><span class="wdot"></span>
        <span id="waitText">Waiting for friends to join…</span>
      </div>`;
    const wRow = $('#waitingRow');
    wRow.classList.toggle('ready', n >= 2);
    $('#waitText').textContent = n >= 2 ? 'Ready to start!' : 'Waiting for friends to join…';
  }

  // color assignment preview
  const colorNames = st.seats.map(s => `<span style="color:${seatColorOf(s)};font-weight:800">● ${COLOR_NAMES[s.color % 4]}</span>`).join(' ');
  $('#setupInfo').innerHTML = n < 2
    ? 'Waiting for one more player…'
    : `${colorNames}<br><span class="small">First to bring all <b>4 tokens</b> home wins!</span>`;

  // players
  const list = $('#playerList');
  list.innerHTML = '';
  st.seats.forEach(s => {
    const row = document.createElement('div');
    row.className = 'prow';
    const col = seatColorOf(s);
    const initials = s.name.replace(/\s*\(bot\)\s*$/i, '').slice(0, 2).toUpperCase();
    const avatar = s.isBot
      ? `<span class="avatar bot-avatar" style="background:${col}">${iconSVG('bot', 18)}</span>`
      : `<span class="avatar" style="background:${col};color:#fff">${esc(initials)}</span>`;
    let status = '';
    if (s.id === st.you) status += '<span class="you-tag">You</span>';
    if (s.id === st.hostId && !s.isBot) status += (status ? ' · ' : '') + '<span class="host-tag">Host</span>';
    if (s.isBot) status += (status ? ' · ' : '') + `<span class="bot-tag">${s.skill === 'chill' ? 'Chill bot' : 'Pro bot'}</span>`;
    if (!status) status = s.connected ? 'Connected' : 'Offline';
    row.innerHTML = `${avatar}
      <span class="pinfo"><span class="pname">${esc(s.name)}</span><span class="pstatus">${status}</span></span>
      <span class="pmeta">
        <span class="tag" style="color:${col};border:1px solid ${col}55;border-radius:999px;padding:3px 9px;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.06em">${COLOR_NAMES[s.color % 4]}</span>
        ${s.isBot ? `<button class="skill-btn" data-seat="${s.id}">${s.skill === 'chill' ? '😴' : '🧠'}</button>` : ''}
        ${st.you === st.hostId && s.id !== st.hostId ? `<button class="x-btn" data-remove="${s.id}">✕</button>` : ''}
      </span>`;
    list.appendChild(row);
  });
  list.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => wsSend({ t: 'removeSeat', seatId: b.dataset.remove }));
  list.querySelectorAll('[data-seat]').forEach(b => {
    b.onclick = () => {
      const seat = st.seats.find(x => x.id === b.dataset.seat);
      wsSend({ t: 'setBotSkill', seatId: b.dataset.seat, skill: seat.skill === 'chill' ? 'pro' : 'chill' });
    };
  });

  // controls
  const ctrl = $('#lobbyControls');
  ctrl.innerHTML = '';
  if (st.you === st.hostId) {
    const addBot = document.createElement('button');
    addBot.className = 'ghost add-bot-btn';
    addBot.innerHTML = iconSVG('bot', 16) + '&nbsp;+ Add bot';
    addBot.onclick = () => wsSend({ t: 'addBot', skill: 'pro' });
    const start = document.createElement('button');
    start.className = 'primary start-btn';
    start.innerHTML = iconSVG('play', 15) + '&nbsp;' + (n >= 2 ? 'Start game' : 'Start game');
    start.disabled = n < 2;
    start.onclick = () => wsSend({ t: 'start' });
    ctrl.append(addBot, start);
  } else {
    const w = document.createElement('span');
    w.className = 'muted small';
    w.textContent = 'Waiting for the host to start…';
    ctrl.appendChild(w);
  }
}

/* ---------- game ---------- */

function renderGame() {
  const st = S.st;
  const my = isMyTurn();

  const turn = st.ludoSeats.find(seat => seat.id === st.turn);
  const label = my && !st.isLocal ? 'Your turn' : turn.name + '’s turn';
  const banner = $('#turnBanner');
  banner.style.setProperty('--turn', HEX[turn.color]);
  banner.textContent = st.phase === 'over' ? COLOR_NAMES[st.winner] + ' wins!' :
    label + ' · ' + COLOR_NAMES[turn.color] + (st.pending ? ' · Rolled ' + st.die : '');
  banner.className = my ? 'your' : '';

  // player strip
  const strip = $('#playerStrip');
  strip.innerHTML = '';
  for (const s of st.ludoSeats) {
    const pill = document.createElement('div');
    pill.className = 'player-pill' + (st.turn === s.id && st.phase === 'playing' ? ' on' : '');
    pill.style.setProperty('--pcolor', seatColorOf(s));
    let dots = '';
    for (let i = 0; i < s.done; i++) dots += '<i class="on"></i>';
    for (let i = s.done; i < 4; i++) dots += '<i></i>';
    pill.innerHTML = `<span class="pdot"></span><span>${esc(s.name)}</span><span class="pmeter">${dots}</span>`;
    strip.appendChild(pill);
  }

  renderBoard();
  renderDie();
  renderFeed();
  renderPanel();
  renderWinner();
}

// Keep the grid and pieces mounted across server updates. Positions are in
// grid units so resizing mid-move does not change the destination.
const slotFor = color => (color + 3) % 4;
const pieceId = (color, index) => 'pawn-' + color + '-' + index;
const position = ([r, c]) => ({left: (c + .5) * 100 / 15 + '%', top: (r + .5) * 100 / 15 + '%'});
const motionAllowed = () => document.body.dataset.speed !== 'Off' && document.documentElement.dataset.motion !== 'reduced' &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches;

function buildBoard() {
  const board = $('#board');
  for (let slot = 0; slot < 4; slot++) {
    const base = document.createElement('div');
    base.className = 'yard';
    base.style.setProperty('--paint', SLOT_HEX[slot]);
    base.style.gridArea = (slot > 1 ? 10 : 1) + ' / ' + (slot === 1 || slot === 2 ? 10 : 1) + ' / span 6 / span 6';
    base.innerHTML = '<div><i></i><i></i><i></i><i></i></div>';
    board.append(base);
    for (let step = 0; step < 5; step++) {
      const [r, c] = laneCell(slot, step);
      const lane = document.createElement('div');
      lane.className = 'lane';
      lane.style.gridArea = (r + 1) + ' / ' + (c + 1);
      lane.style.setProperty('--paint', SLOT_HEX[slot]);
      lane.textContent = ['›','⌄','‹','⌃'][slot];
      board.append(lane);
    }
  }
  TRACK.forEach(([r,c], index) => {
    const tile = document.createElement('div');
    tile.className = 'track-square';
    tile.style.gridArea = (r + 1) + ' / ' + (c + 1);
    if (SAFE.has(index)) tile.classList.add('safe');
    const slot = STARTS.indexOf(index);
    if (slot !== -1) {
      tile.classList.add('launch-square');
      tile.style.setProperty('--paint', SLOT_HEX[slot]);
    }
    board.append(tile);
  });
  const finish = document.createElement('div');
  finish.className = 'finish';
  board.append(finish);
  for (let color = 0; color < 4; color++) {
    for (let idx = 0; idx < 4; idx++) {
      const pawn = document.createElement('button');
      pawn.type = 'button';
      pawn.id = pieceId(color, idx);
      pawn.className = 'pawn';
      pawn.style.setProperty('--paint', HEX[color]);
      pawn.innerHTML = '<span>' + (idx + 1) + '</span>';
      pawn.onclick = () => choosePawn(color, idx);
      board.append(pawn);
    }
  }
}

function laneCell(slot, step) {
  return [[7,1+step],[1+step,7],[7,13-step],[13-step,7]][slot];
}

function choosePawn(color, idx) {
  const st = S.st;
  if (!isMyTurn() || !st.pending || !st.legal.includes(idx) ||
      st.ludoSeats.find(s => s.id === st.turn)?.color !== color) return;
  wsSend({t:'move', token:idx, as:st.isLocal ? st.turn : undefined});
  Snd.click();
}

// The engine uses two home steps and a finish. Spread the two stops across
// the painted lane, leaving all shared track coordinates exactly as issued.
function pawnCell(color, tk) {
  const slot = slotFor(color);
  if (tk.state === 'base') {
    // The white yard inset occupies 84% of the six-square corner.
    return tk.cell.map(value => value + (value % 9 === 1 ? .24 : -.24));
  }
  if (tk.state === 'home') return laneCell(slot, tk.dist === 0 ? 1 : 3);
  if (tk.state === 'done') {
    const [r,c] = laneCell(slot, 5);
    const offset = (tk.idx - 1.5) * .43;
    return slot % 2 ? [r,c+offset] : [r+offset,c];
  }
  return tk.cell;
}

function renderBoard() {
  const board = $('#board');
  if (!board.querySelector('.yard')) buildBoard();
  const st = S.st;
  const turn = st.ludoSeats.find(seat => seat.id === st.turn);
  const active = new Set(st.ludoSeats.map(seat => seat.color));
  const stacks = new Map();
  for (const [color,name] of COLORS.entries()) {
    for (const tk of st.tokens[name]) {
      const pawn = document.getElementById(pieceId(color,tk.idx));
      pawn.hidden = !active.has(color);
      if (pawn.hidden) continue;
      const cell = pawnCell(color,tk);
      const key = cell.join(',');
      if (!stacks.has(key)) stacks.set(key,[]);
      stacks.get(key).push({pawn,tk,cell,color});
    }
  }
  board.querySelectorAll('.yard').forEach((base,slot) => {
    base.classList.toggle('current', turn && slotFor(turn.color) === slot && st.phase === 'playing');
  });
  for (const stack of stacks.values()) {
    stack.forEach(({pawn,tk,cell,color}, i) => {
      const canMove = isMyTurn() && st.pending && turn.color === color && st.legal.includes(tk.idx);
      const columns = Math.ceil(Math.sqrt(stack.length));
      const rows = Math.ceil(stack.length / columns);
      const row = Math.floor(i / columns);
      const column = i % columns;
      const compact = stack.length > 1;
      const scale = tk.state === 'done' ? .42 : compact ? 1 / columns : tk.state === 'base' ? 1.5 : .93;
      const coords = [cell[0]+(row-(rows-1)/2)/columns, cell[1]+(column-(columns-1)/2)/columns];
      Object.assign(pawn.style,position(coords));
      pawn.style.setProperty('--size', scale*100/15+'%');
      pawn.classList.toggle('playable', !!canMove);
      pawn.classList.toggle('small-piece', scale < .6);
      pawn.disabled = !canMove;
      pawn.setAttribute('aria-label', COLOR_NAMES[color]+' pawn '+(tk.idx+1)+', '+tk.state);
    });
  }
}

function animateMove(action, prev) {
  if (!motionAllowed() || !prev.tokens) return;
  const {color,token} = action;
  const name = COLORS[color];
  const before = prev.tokens[name][token];
  const after = S.st.tokens[name][token];
  const pawn = document.getElementById(pieceId(color,token));
  const path = [pawnCell(color,before)];
  if (before.state === 'track') {
    const limit = after.state === 'track' ? after.dist : 50;
    for (let step = before.dist+1; step <= limit; step++) {
      path.push(TRACK[(STARTS[slotFor(color)] + step) % 52]);
    }
  }
  if (after.state === 'home' || after.state === 'done') {
    const first = before.state === 'home' ? before.dist*2+2 : 0;
    const end = after.state === 'done' ? 5 : after.dist*2+1;
    for (let step = first; step < end; step++) path.push(laneCell(slotFor(color),step));
  }
  const frames = path.map(cell => position(cell));
  frames.push({left:pawn.style.left,top:pawn.style.top});
  const speed = document.body.dataset.speed === 'Fast' ? .6 : 1;
  const duration = Math.min(510, Math.max(230,(frames.length-1)*94)) * speed;
  const delay = prev.pending ? 0 : 230 * speed;
  pawn.animate(frames,{duration,delay,easing:'ease-in-out',fill:'backwards'});
  pawn.querySelector('span').animate([{translate:'0 0'},{translate:'0 -28%'},{translate:'0 0'}],
    {duration:duration/(frames.length-1),iterations:frames.length-1,delay});
  for (const [other,key] of COLORS.entries()) {
    for (const old of prev.tokens[key]) {
      if (old.state !== 'track' || S.st.tokens[key][old.idx].state !== 'base') continue;
      const captured = document.getElementById(pieceId(other,old.idx));
      captured.animate([position(old.cell),{left:captured.style.left,top:captured.style.top}],
        {duration:245,delay:delay+duration-65,fill:'backwards',easing:'ease-out'});
    }
  }
}

function renderDie() {
  const st = S.st;
  const turn = st.ludoSeats.find(seat => seat.id === st.turn);
  const die = $('#die3d');
  const value = st.die || 1;
  die.querySelectorAll('i').forEach((pip,index) => pip.classList.toggle('on', DOTS[value].includes(index)));
  die.setAttribute('aria-label', st.die ? 'Rolled '+value : 'Roll die');
  const roll = $('#btnRoll');
  roll.disabled = die.disabled = !isMyTurn() || st.pending;
  roll.onclick = die.onclick = () => {
    if (roll.disabled) return;
    roll.disabled = die.disabled = true;
    wsSend({t:'roll',as:st.isLocal ? st.turn : undefined});
    Snd.click();
  };
  const choices = $('#pawnChoices');
  choices.replaceChildren();
  const picking = st.pending && isMyTurn();
  roll.hidden = picking;
  if (picking) {
    for (const idx of st.legal) {
      const choice = document.createElement('button');
      choice.textContent = idx+1;
      choice.setAttribute('aria-label','Move pawn '+(idx+1));
      choice.style.setProperty('--paint', HEX[turn.color]);
      choice.onclick = () => choosePawn(turn.color,idx);
      choices.append(choice);
    }
  }
  $('#dieStatus').textContent = st.phase === 'over' ? 'Game over' :
    picking ? 'Choose a pawn' : !isMyTurn() ? 'Waiting for '+turn.name :
    st.rollsLeft ? 'Extra roll' : turn.inBase === 4 ? 'Roll a 6 to start' : COLOR_NAMES[turn.color]+' to play';
}

function rollDieAnim() {
  if (!motionAllowed()) return;
  $('#die3d').animate([
    {transform:'translateY(0) rotate(0deg)'},
    {transform:'translateY(-10px) rotate(165deg) scale(1.06)'},
    {transform:'translateY(2px) rotate(342deg)'},
    {transform:'translateY(0) rotate(360deg)'}
  ],{duration:document.body.dataset.speed === 'Fast' ? 210 : 350,easing:'ease-out'});
}


function renderFeed() {
  const feed = $('#feedStrip');
  feed.innerHTML = '';
  const logs = S.st.log || [];
  for (const l of logs.slice(-5)) {
    const item = document.createElement('div');
    item.className = 'feed-item' + (l.n === S.st.moveNo ? ' hot' : '');
    item.textContent = l.text;
    feed.appendChild(item);
  }
}

function setTab(tab) {
  S.tab = tab;
  document.querySelectorAll('.panel-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  renderPanel();
}

function renderPanel() {
  const body = $('#panelBody');
  body.innerHTML = '';
  if (S.tab === 'players') {
    for (const s of (S.st.ludoSeats || [])) {
      const row = document.createElement('div');
      row.className = 'prow';
      const col = seatColorOf(s);
      row.innerHTML = `<span class="avatar" style="background:${col};color:#fff">${esc(s.name.slice(0, 2).toUpperCase())}</span>
        <span class="pinfo"><span class="pname">${esc(s.name)} ${S.st.turn === s.id ? '▶' : ''}</span>
        <span class="pstatus">${s.inBase} in base · ${s.done}/4 home</span></span>`;
      body.appendChild(row);
    }
  } else if (S.tab === 'moves') {
    const logs = S.st.log || [];
    if (!logs.length) { body.innerHTML = '<div class="muted small">No moves yet.</div>'; return; }
    for (const l of logs.slice(-40)) {
      const line = document.createElement('div');
      line.className = 'move-line';
      line.textContent = l.text;
      body.appendChild(line);
    }
  } else {
    renderChat();
  }
}

function renderChat() {
  const body = $('#panelBody');
  body.innerHTML = '';
  const log = document.createElement('div');
  log.className = 'chat-log';
  for (const c of (S.st.chat || [])) {
    const msg = document.createElement('div');
    msg.className = 'msg' + (c.name === S.name ? ' me' : '');
    msg.innerHTML = `<span class="who">${esc(c.name)}</span><span class="when">${new Date(c.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span><br>${esc(c.text)}`;
    log.appendChild(msg);
  }
  body.appendChild(log);
  const row = document.createElement('div');
  row.className = 'chat-input-row';
  row.innerHTML = `<input id="chatInput" maxlength="200" placeholder="Say hi…"><button class="primary small">Send</button>`;
  body.appendChild(row);
  const inp = row.querySelector('input');
  const send = () => {
    const v = inp.value.trim();
    if (!v) return;
    wsSend({ t: 'chat', text: v });
    inp.value = '';
  };
  row.querySelector('button').onclick = send;
  inp.onkeydown = e => { if (e.key === 'Enter') send(); };
  body.scrollTop = body.scrollHeight;
}

function renderWinner() {
  const ov = $('#winnerOverlay');
  const st = S.st;
  const bar = $('#gameOverBar');
  if (st.phase !== 'over' || st.winner == null) {
    ov.classList.add('hidden');
    bar.classList.add('hidden');
    return;
  }
  ov.classList.remove('hidden');
  const who = COLOR_NAMES[st.winner];
  const col = HEX[st.winner];
  $('#winTitle').textContent = who + ' wins!';
  $('#winTitle').style.color = col;
  $('#winSub').textContent = 'All 4 tokens reached home first. Close this to review the board.';
  const isHost = st.you === st.hostId;
  const rematch = $('#btnRematch');
  rematch.classList.toggle('hidden', !isHost);
  rematch.onclick = () => { ov.classList.add('hidden'); wsSend({ t: 'rematch' }); };
  $('#winClose').onclick = () => {
    ov.classList.add('hidden');
    bar.classList.remove('hidden');
    bar.innerHTML = `<span>🏆 ${who} wins!</span>
      <span class="go-btns">
        <button id="goReopen" class="ghost small">${iconSVG('trophy', 14)}&nbsp;View result</button>
        ${isHost ? '<button id="goRematch" class="primary small">' + iconSVG('refresh', 14) + '&nbsp;Play again</button>' : ''}
      </span>`;
    $('#goReopen').onclick = () => { bar.classList.add('hidden'); ov.classList.remove('hidden'); };
    const gr = $('#goRematch');
    if (gr) gr.onclick = () => wsSend({ t: 'rematch' });
  };
}

/* ---------------- board sizing ---------------- */

function toast(msg, isErr) {
  const t = document.createElement('div');
  t.className = 'toast' + (isErr ? ' err' : '');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 3000);
}
function showConnBanner() { $('#connBanner').classList.remove('hidden'); }
function hideConnBanner() { $('#connBanner').classList.add('hidden'); }

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) { return false; }
  ta.remove();
  return true;
}

function confetti() {
  const colors = ['#f6c453', '#ef4444', '#22c55e', '#3b82f6', '#eab308', '#c084fc'];
  for (let i = 0; i < 70; i++) {
    const el = document.createElement('div');
    el.className = 'confetti';
    el.style.left = Math.random() * 100 + 'vw';
    el.style.background = colors[i % colors.length];
    el.style.animationDuration = (2.2 + Math.random() * 2.2) + 's';
    el.style.animationDelay = (Math.random() * 0.8) + 's';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 5600);
  }
}

/* ---------------- wire up ---------------- */

function wire() {
  $('#btnBots').onclick = () => { $('#botModal').classList.remove('hidden'); };
  $('#btnFriends').onclick = () => $('#btnDevices').click();
  $('#localTable').onclick = () => $('#btnSame').click();
  $('#diceName').onclick = () => { $('#modeName').value = guessName(); };
  $('#btnHome').onclick = leaveToMenu;
  $('#btnSame').onclick = () => { $('#friendsModal').classList.add('hidden'); buildHsNames(); $('#hotseatModal').classList.remove('hidden'); };
  $('#btnDevices').onclick = () => { $('#friendsModal').classList.add('hidden'); wsSend({ t: 'create', game: 'ludo', name: modeName(), token: S.token || makeToken() }); };
  $('#friendsClose').onclick = () => $('#friendsModal').classList.add('hidden');
  $('#hotseatClose').onclick = () => $('#hotseatModal').classList.add('hidden');
  $('#botClose').onclick = () => $('#botModal').classList.add('hidden');
  ['#friendsModal', '#hotseatModal', '#botModal'].forEach(sel => {
    document.querySelector(sel).addEventListener('click', e => {
      if (e.target === document.querySelector(sel)) document.querySelector(sel).classList.add('hidden');
    });
  });

  // hotseat setup
  const hsRow = $('#hsCountRow');
  S.hsNames = ['Player 1', 'Player 2'];
  S.hsCount = 2;
  for (let n = 2; n <= 4; n++) {
    const b = document.createElement('button');
    b.textContent = n;
    b.dataset.n = n;
    if (n === S.hsCount) b.classList.add('on');
    b.onclick = () => {
      S.hsCount = n;
      hsRow.querySelectorAll('button').forEach(x => x.classList.toggle('on', +x.dataset.n === n));
      Snd.click();
      buildHsNames();
    };
    hsRow.appendChild(b);
  }
  $('#hsStart').onclick = startHotseat;

  // bot setup
  const bcRow = $('#botCountRow');
  for (let n = 1; n <= 3; n++) {
    const b = document.createElement('button');
    b.textContent = n;
    b.dataset.n = n;
    if (n === S.botCount) b.classList.add('on');
    b.onclick = () => {
      S.botCount = n;
      bcRow.querySelectorAll('button').forEach(x => x.classList.toggle('on', +x.dataset.n === n));
      Snd.click();
    };
    bcRow.appendChild(b);
  }
  $('#diffPro').onclick = () => { S.botSkill = 'pro'; $('#diffPro').classList.add('on'); $('#diffChill').classList.remove('on'); };
  $('#diffChill').onclick = () => { S.botSkill = 'chill'; $('#diffChill').classList.add('on'); $('#diffPro').classList.remove('on'); };
  $('#botStart').onclick = startWithBots;

  // lobby actions
  $('#inviteActions').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'copyCode') copyText(S.code || '').then(ok => toast(ok ? 'Room code ' + S.code + ' copied' : ''));
    else if (b.dataset.act === 'copyLink') copyText(cleanLink()).then(ok => toast(ok ? 'Link copied — send it to friends!' : 'Copy failed.'));
  });

  // join by code
  const joinWithCode = () => {
    const code = ($('#joinCodeInput').value || '').trim().toUpperCase();
    if (code.length < 4) { toast('Enter a valid room code.', true); Snd.error(); return; }
    S.code = code;
    S.token = S.token || makeToken();
    wsSend({ t: 'join', room: code, name: modeName(), token: S.token });
  };
  $('#joinCodeBtn').onclick = joinWithCode;
  $('#joinCodeInput').onkeydown = e => { if (e.key === 'Enter') joinWithCode(); };

  $('#btnSound').onclick = () => {
    S.soundOn = !S.soundOn;
    Snd.setEnabled(S.soundOn);
    $('#btnSound').innerHTML = iconSVG(S.soundOn ? 'sound' : 'mute', 20);
    if (S.soundOn) Snd.click();
  };
  $('#btnVoice').onclick = () => { S.voiceOn=!S.voiceOn; if(!S.voiceOn)window.speechSynthesis?.cancel(); renderHeader(); };
  $('#btnLeave').onclick = leaveToMenu;
  $('#btnNewRoom').onclick = leaveToMenu;
  const TAB_NAMES = { players: 'Players', moves: 'Moves', chat: 'Chat' };
  document.querySelectorAll('.panel-tabs button').forEach(b => {
    b.title = TAB_NAMES[b.dataset.tab] || '';
    b.onclick = () => setTab(b.dataset.tab);
  });
}

function buildHsNames() {
  while (S.hsNames.length < S.hsCount) S.hsNames.push('');
  S.hsNames.length = S.hsCount;
  const box = $('#hsNames');
  box.innerHTML = '';
  for (let i = 1; i <= S.hsCount; i++) {
    const row = document.createElement('div');
    row.className = 'hs-name-row';
    const num = document.createElement('span');
    num.className = 'hs-num';
    num.textContent = i;
    const inp = document.createElement('input');
    inp.maxLength = 16;
    inp.placeholder = 'Player ' + i;
    inp.value = S.hsNames[i - 1] || 'Player ' + i;
    inp.addEventListener('input', () => { S.hsNames[i - 1] = inp.value; });
    row.append(num, inp);
    box.appendChild(row);
  }
}

/* ---------------- boot ---------------- */

(function boot() {
  wire();
  mountIcons();
  connect();
  const unlock = () => { Snd.unlock(); document.removeEventListener('pointerdown', unlock); document.removeEventListener('keydown', unlock); };
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('keydown', unlock);
})();
