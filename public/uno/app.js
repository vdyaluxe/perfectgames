'use strict';
/* Perfect Games — UNO client (vanilla JS) */

const $ = s => document.querySelector(s);

const COLORS = ['R', 'Y', 'G', 'B'];
const COLOR_HEX = ['#e63946', '#f4a300', '#2a9d4c', '#2f6fdb'];
const COLOR_NAMES = ['Red', 'Yellow', 'Green', 'Blue'];
const DARK_COLORS = ['P', 'T', 'O', 'U'];
const ALL_HEX = { R: '#e63946', Y: '#f4a300', G: '#2a9d4c', B: '#2f6fdb', P: '#ef4fa3', T: '#0fb5a3', O: '#f28c28', U: '#8b5cf6' };
const VAL_LABEL = { S: 'SKIP', R: 'REV', D2: '+2', D1: '+1', D5: '+5', D4: '+4', DA: 'ALL', F: 'FLIP', SE: 'SKIP ALL', W: 'WILD', W4: '+4', W2: '+2', WDC: '★', WR4: 'REV +4', WD6: '+6', WD10: '+10', WCR: 'ROULETTE', FS: 'FLEX SKIP', FR: 'FLEX REV', FD2: 'FLEX +2', WN: 'WILD #', H1: 'HIT 1', H2: 'HIT 2' };
const VAL_SYM = { S: '⊘', SE: '⊘', R: '⟲', D2: '+2', D1: '+1', D5: '+5', D4: '+4', DA: '⇓', F: '⇄', W: '★', W4: '+4', W2: '+2', WDC: '★', WR4: '⟲', WD6: '+6', WD10: '+10', WCR: '◎', WS2: '⊘2', WTD2: '+2', WFS: '⇄', FS: '⊘', FR: '⟲', FD2: '+2', FWT: '+2', FWA: '+2', FW4: '+4', WAF: '⇄', WTP: '⇄', WTDF: '+4', WD: '2', WPT: '★', WN: '#', H1: '1', H2: '2', WAA: '★' };
const ACTION_VALUES = ['S', 'SE', 'R', 'D2', 'D1', 'D5', 'D4', 'DA', 'F', 'W', 'W4', 'W2', 'WDC', 'WR4', 'WD6', 'WD10', 'WCR', 'WS2', 'WTD2', 'WFS', 'FS', 'FR', 'FD2', 'FWT', 'FWA', 'FW4', 'WAF', 'WD', 'WPT', 'WN', 'WTP', 'WTDF', 'H1', 'H2', 'WAA'];
const flexBaseValClient = v => ({ FS: 'S', FR: 'R', FD2: 'D2' }[v] || v);
function flexMyPower(st) {
  if (!st || !st.power) return null;
  return st.power[st.isLocal ? st.turn : st.you] || null;
}
function flexRegularMatches(c, st) {
  return c.color === null || c.color === st.currentColor || flexBaseValClient(c.value) === flexBaseValClient(st.currentValue);
}

const S = {
  ws: null, code: null, seatId: null, name: null, token: null,
  st: null, retries: 0, tab: 'moves', pending: null,
  soundOn: true, voiceOn: true, botCount: 2, botSkill: 'pro', variant: 'classic',
  hsNames: ['Player 1', 'Player 2'], hsCount: 2,
  passLock: false, lastMoveNo: 0, pendingWild: null, unoAutoNo: -1, dosSel: [], dosColorPick: null, // {uid} awaiting color choice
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
    const saved = window.SeatTools?.load('uno');
    if (S.token && saved?.room === code) { S.name = saved.name; wsSend({ t: 'join', room: code, name: S.name, token: S.token }); return; }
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
  wsSend({ t: 'quickPlay', game: 'uno', name: modeName(), token: S.token || makeToken(), options: { variant: S.variant }, bots: S.botCount, skill: S.botSkill });
}

function startHotseat() {
  while (S.hsNames.length < S.hsCount) S.hsNames.push('');
  S.hsNames.length = S.hsCount;
  const names = S.hsNames.map((n, i) => (n || '').trim() || 'Player ' + (i + 1));
  $('#hotseatModal').classList.add('hidden');
  wsSend({ t: 'localPlay', game: 'uno', names, token: S.token || makeToken(), options: { variant: S.variant } });
}

function leaveToMenu() {
  Snd.stopMusic();
  try { S.ws.close(); } catch (e) { /* noop */ }
  S.code = null; S.seatId = null; S.st = null; S.pending = null; S.passLock = false;
  S.variant = 'classic'; selectVariant('classic');
  S.pendingWild = null;
  history.replaceState(null, '', location.pathname);
  ['modeView', 'lobbyView', 'gameView', 'winnerOverlay', 'gameOverBar', 'challengeBar', 'friendsModal', 'hotseatModal', 'botModal', 'passOverlay', 'joinModal', 'colorModal', 'flexModal']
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

function cleanLink() { return location.origin + '/uno?r=' + S.code; }

/* ---------------- state handling ---------------- */

function handle(m) {
  if (m.t === 'state') {
    const prev = S.st;
    if (prev && prev.turn !== m.turn && S.voiceOn && window.speechSynthesis) { const active=(m.seats||[]).find(seat=>seat.id===m.turn); if(active) speakTurn(active.name); }
    S.st = m;
    if (m.variant) S.variant = m.variant;
    S.code = m.code;
    window.SeatTools?.capture('uno', m);
    if (!S.token) S.token = makeToken();
    syncUrl();
    ['modeView', 'botModal', 'friendsModal', 'hotseatModal'].forEach(id => $('#' + id).classList.add('hidden'));
    if (prev && m.moveNo !== prev.moveNo && m.lastAction) onAction(m.lastAction, prev);
    if (prev && prev.phase !== 'over' && m.phase === 'over' && m.winner != null) onWin(m.winner);
    // hotseat: HOLD the pass-the-device screen until the next player taps OK
    if (prev && m.isLocal && m.phase === 'playing' && prev.turn && prev.turn !== m.turn) {
      const nm = (m.unoSeats || []).find(s => s.id === m.turn);
      showPass(nm ? nm.name : 'Next player');
    }
    // soft background music while playing; silence in lobby/over
    if (m.phase === 'playing') Snd.startMusic();
    else Snd.stopMusic();
    render();
    hideConnBanner();
  } else if (m.t === 'chat') {
    S.st.chat = m.chat;
    if (S.tab === 'chat') renderPanel();
  } else if (m.t === 'error') {
    toast(m.msg, true);
    Snd.error();
  } else if (m.t === 'kicked') {
    toast(m.msg, true);
    setTimeout(() => { location.href = '/uno'; }, 1200);
  }
}

function onAction(a, prev) {
  if (!S.soundOn) return;
  if (a.type === 'play') {
    Snd.unoPlay();
    if (['D2', 'W4', 'D5', 'W2', 'WDC'].includes(a.value)) setTimeout(Snd.unoPenalty, 260);
    // UNO call flash when a player drops to 1 card
    if (prev && prev.unoSeats) {
      const seat = prev.unoSeats.find(s => s.id === a.by);
      if (seat && seat.handCount === 2) {
        setTimeout(() => { flashUno(); Snd.unoCall(); }, 380);
      }
    }
  } else if (a.type === 'acceptDraw' || a.type === 'challengeInnocent' || a.type === 'challengeGuilty') {
    setTimeout(Snd.unoPenalty, 200);
  } else if (a.type === 'draw') {
    Snd.unoDraw();
  } else if (a.type === 'uno') {
    flashUno();
    Snd.unoCall();
  }
}

function onWin(winnerIdx) {
  if (S.soundOn) Snd.win();
  confetti();
}

function flashUno() {
  let el = $('#unoFlash');
  if (!el) {
    el = document.createElement('div');
    el.id = 'unoFlash';
    el.textContent = 'UNO!';
    document.body.appendChild(el);
  }
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  // mini card burst around the flash
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('div');
    s.className = 'uno-burst';
    s.style.left = (48 + Math.random() * 4) + 'vw';
    s.style.top = (30 + Math.random() * 8) + 'vh';
    s.style.background = ['#e63946', '#f4a300', '#2a9d4c', '#2f6fdb'][i % 4];
    s.style.animationDelay = (Math.random() * 0.3) + 's';
    s.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    s.style.setProperty('--dy', (-90 - Math.random() * 110) + 'px');
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1100);
  }
  clearTimeout(S._unoFlashT);
  S._unoFlashT = setTimeout(() => el.classList.remove('show'), 1700);
}

function showPass(name) {
  S.passLock = true;
  $('#passName').textContent = name;
  $('#passOverlay').classList.remove('hidden');
  renderHand();
}

function hidePass() {
  S.passLock = false;
  $('#passOverlay').classList.add('hidden');
  renderHand();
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

function mySeat() { return S.st.seats.find(s => s.id === S.st.you); }
function isMyTurn() {
  const st = S.st;
  if (st.isLocal) return st.phase === 'playing';
  return st.phase === 'playing' && st.turn === st.you;
}

function seatColor(i) { return COLOR_HEX[i % 4]; }

/* ---------- lobby ---------- */

function renderLobby() {
  const st = S.st;
  const n = st.seats.length;
  $('#seatCount').textContent = n + '/6';
  $('#lobbyTitle').textContent = st.isLocal ? 'Same device · Pass & play' : 'Invite a friend to join';
  $('#lobbySub').textContent = st.isLocal
    ? 'Take turns on this screen — each player plays when it is their turn.'
    : 'Share the room code — friends enter it on their screen to join.';

  const actions = $('#inviteActions');
  if (st.isLocal) {
    actions.innerHTML = `<p class="pass-note">${iconSVG('phone',16)} <b>Pass &amp; play</b> — everyone sits together and takes turns on this device.</p>`;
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

  const variantName = st.variant === 'flip' ? 'UNO Flip!' : st.variant === 'nomercy' ? "UNO Show 'Em No Mercy" : st.variant === 'allwild' ? 'UNO All Wild!' : st.variant === 'flex' ? 'UNO Flex!' : st.variant === 'teams' ? 'UNO Teams' : st.variant === 'dos' ? 'UNO DOS' : st.variant === 'dos2' ? 'DOS Second Edition' : st.variant === 'attack' ? 'UNO Attack' : st.variant === 'spin' ? 'UNO Spin' : st.variant === 'spin2' ? 'UNO Spin 2025' : 'UNO Classic';
  const matchTarget = st.variant === 'nomercy' ? 1000 : st.variant === 'dos' ? 200 : 500;
  $('#setupInfo').innerHTML = n < 2
    ? 'Waiting for one more player…'
    : `<span class="small"><b>${variantName}</b> — empty your hand to score points for cards left in rivals' hands. First to <b>${matchTarget}</b> wins the match!</span>`;

  const list = $('#playerList');
  list.innerHTML = '';
  st.seats.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'prow';
    const col = seatColor(i);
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
        ${s.isBot ? `<button class="skill-btn" data-seat="${s.id}">${iconSVG(s.skill === 'chill' ? 'sparkles' : 'bot',14)}</button>` : ''}
        ${st.you === st.hostId && s.id !== st.hostId ? `<button class="x-btn" data-remove="${s.id}" title="Remove player">${iconSVG('close',14)}</button>` : ''}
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

function teamsPickerSeat(st) {
  if (!st || st.variant !== 'teams') return null;
  if (st.setupPass && st.setupPass.remaining && st.setupPass.remaining.length) return st.setupPass.remaining[0];
  if (st.tagPass) return st.tagPass.from;
  if (st.exchange) return st.exchange.turn;
  return null;
}
function teamsAmPicker(st) {
  if (!st || st.variant !== 'teams') return false;
  const me = st.isLocal ? teamsPickerSeat(st) : st.you;
  if (st.setupPass && st.setupPass.remaining && st.setupPass.remaining.includes(me)) return true;
  if (st.tagPass && st.tagPass.from === me) return true;
  if (st.exchange && st.exchange.turn === me) return true;
  return false;
}
function currentHand() {
  const st = S.st;
  if (st.isLocal && st.localHands) {
    if (st.dosDump) return st.localHands[st.dosDump.seat] || [];
    if (st.variant === 'attack' && st.attack && st.attack.phase === 'hit') return st.localHands[st.attack.target] || [];
    if ((st.variant === 'spin' || st.variant === 'spin2') && st.spin && st.spin.choiceType === 'shoutDiscard') return st.localHands[st.spin.choiceSeat] || [];
    const picker = teamsPickerSeat(st);
    if (picker) return st.localHands[picker] || [];
    return st.localHands[st.turn] || [];
  }
  return st.hand || [];
}

function activePalette() {
  const st = S.st;
  return (st && st.variant === 'flip' && st.side === 'dark') ? DARK_COLORS : COLORS;
}
const COLOR_BTN_CLASS = { R: 'cr', Y: 'cy', G: 'cg', B: 'cb', P: 'cpk', T: 'cte', O: 'cor', U: 'cpu' };
function buildColorButtons() {
  const box = $('#colorModal .color-btns');
  if (!box) return;
  box.innerHTML = '';
  for (const col of activePalette()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cbtn ' + (COLOR_BTN_CLASS[col] || '');
    b.dataset.color = col;
    b.style.background = ALL_HEX[col] || '';
    b.setAttribute('aria-label', 'Choose colour ' + col);
    box.appendChild(b);
  }
}

/* playable uids for the current player's hand. Classic/Flip: normal
   matching (draw-wilds are always playable — the challenge decides).
   No Mercy: only stack-eligible Draw cards when facing a stack, nothing
   while a 7-swap / Color Roulette choice is pending. */
function playableUids() {
  const st = S.st;
  const uids = new Set();
  if (st.variant === 'attack' && st.attack && st.attack.phase === 'hit' && !st.attack.starter) {
    if (st.isLocal || st.attack.target === st.you) {
      for (const c of currentHand()) if (c.value === 'H1' || c.value === 'H2' || c.value === 'WAA') uids.add(c.uid);
    }
    return uids;
  }
  if ((st.variant === 'spin' || st.variant === 'spin2') && st.spin && (st.spin.choiceType || st.spin.tour || st.spin.shout)) {
    if (st.spin.choiceType === 'shoutDiscard' && (st.isLocal || st.spin.choiceSeat === st.you)) {
      for (const c of currentHand()) uids.add(c.uid);
    }
    return uids;
  }
  if (!isMyTurn()) return uids;
  if (st.awaitingColor) return uids;
  if (st.variant === 'attack' && st.attack && st.attack.phase !== 'idle') return uids;
  const cur = currentHand();
  if (st.variant === 'teams' && (st.setupPass || st.exchange || st.tagPass)) return uids;
  if (st.variant === 'dos' || st.variant === 'dos2') {
    if (st.dosDump) return uids;
    dosLegalUids(st, cur).forEach(u => uids.add(u));
    return uids;
  }
  if (st.variant === 'flex') {
    if (st.target) return uids;
    const powGreen = flexMyPower(st) === 'green';
    if (st.drawnUid) {
      const dc = cur.find(c => c.uid === st.drawnUid);
      if (dc && (flexRegularMatches(dc, st) || (dc.flexColor && dc.flexColor === st.currentColor && powGreen))) uids.add(dc.uid);
      return uids;
    }
    for (const c of cur) {
      if (flexRegularMatches(c, st) || (c.flexColor && c.flexColor === st.currentColor && powGreen)) uids.add(c.uid);
    }
    return uids;
  }
  if (st.variant === 'allwild') {
    if (st.swap || st.target) return uids;
    if (st.drawnUid) {
      const dc = cur.find(c => c.uid === st.drawnUid);
      if (dc) uids.add(dc.uid);
      return uids;
    }
    for (const c of cur) uids.add(c.uid);
    return uids;
  }
  if (st.variant === 'nomercy') {
    if (st.swap || st.roulette) return uids;
    if (st.stack) {
      if (st.isLocal || st.stack.target === st.you) {
        const DV = { D2: 2, D4: 4, WR4: 4, WD6: 6, WD10: 10 };
        for (const c of cur) if ((DV[c.value] || 0) >= st.stack.lastValue) uids.add(c.uid);
      }
      return uids;
    }
  } else if (st.challenge) return uids;
  if (st.drawnUid) {
    const dc = cur.find(c => c.uid === st.drawnUid);
    if (dc) {
      const wd4Blocked = (st.variant === 'spin' || st.variant === 'spin2') && dc.value === 'W4'
        && cur.some(x => x.uid !== dc.uid && (x.color === null || x.color === st.currentColor));
      if (!wd4Blocked) uids.add(st.drawnUid);
    }
    return uids;
  }
  for (const c of cur) {
    const wd4Blocked = (st.variant === 'spin' || st.variant === 'spin2') && c.value === 'W4'
      && cur.some(x => x.uid !== c.uid && (x.color === null || x.color === st.currentColor));
    if (!wd4Blocked && (c.color === null || c.color === st.currentColor || c.value === st.currentValue)) uids.add(c.uid);
  }
  return uids;
}

/* play animation: card flies from the hand to the discard pile */
function animatePlayToDiscard(el) {
  if (document.documentElement.dataset.motion === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dc = $('#discardCard');
  if (!dc) return;
  const r = el.getBoundingClientRect();
  const dr = dc.getBoundingClientRect();
  const clone = el.cloneNode(true);
  clone.classList.remove('playable', 'just-drawn');
  clone.classList.add('fly-clone');
  document.body.appendChild(clone);
  clone.style.left = r.left + 'px';
  clone.style.top = r.top + 'px';
  clone.style.width = r.width + 'px';
  clone.style.height = r.height + 'px';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      clone.style.transform = 'translate(' +
        (dr.left + dr.width / 2 - r.left - r.width / 2) + 'px, ' +
        (dr.top + dr.height / 2 - r.top - r.height / 2) + 'px) scale(0.7) rotate(-6deg)';
      clone.style.opacity = '0.4';
    });
  });
  setTimeout(() => { clone.remove(); dc.classList.add('pile-pop'); setTimeout(() => dc.classList.remove('pile-pop'), 400); }, 480);
}

/* draw-card fly animation: card-back flies from the pile to the hand */
function animateDrawToHand() {
  const pile = $('#drawPile');
  const hand = $('#hand');
  if (!pile || !hand) return;
  const pr = pile.getBoundingClientRect();
  const hr = hand.getBoundingClientRect();
  const fly = document.createElement('div');
  fly.className = 'draw-fly';
  document.body.appendChild(fly);
  fly.style.left = (pr.left + pr.width / 2) + 'px';
  fly.style.top = (pr.top + pr.height / 2) + 'px';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      fly.style.transform = 'translate(' +
        (hr.left + hr.width / 2 - pr.left - pr.width / 2) + 'px, ' +
        (hr.top + hr.height / 2 - pr.top - pr.height / 2) + 'px) rotate(16deg) scale(0.55)';
      fly.style.opacity = '0';
    });
  });
  setTimeout(() => fly.remove(), 600);
}

const SPIN_SEGMENT_NAMES = {
  almostUno: 'ALMOST UNO', discardNumber: 'DISCARD NUMBER', discardColor: 'DISCARD COLOR',
  drawStar: 'DRAW STAR', showHand: 'SHOW HAND', worldTour: 'WORLD TOUR', sweet: 'SWEET NIBLETS!',
  unoSpin: 'UNO SPIN!', draw2: 'DRAW 2', colorDraw: 'COLOR DRAW', wildColorDraw: 'WILD COLOR DRAW',
  colorDiscard: 'COLOR DISCARD', swapHands: 'SWAP HANDS', x2: '2x',
};

function renderSpinBar() {
  const st = S.st;
  const bar = $('#spinBar');
  if (!bar) return;
  const sp = st.spin;
  const show = st.phase === 'playing' && !!sp && !!(sp.choiceType || sp.tour || sp.shout);
  bar.classList.toggle('hidden', !show);
  if (!show) return;
  const mePick = id => st.isLocal || id === st.you;
  let html = '';
  if (sp.shout) {
    const cand = (st.unoSeats || []).some(s => s.id !== sp.shout.byId && s.handCount > 0 && (st.isLocal || s.id === st.you));
    html = `<span class="spin-bar-text">Shout <b>${esc(sp.shout.label)}</b> — first to yell discards a card!</span>`
      + (cand ? `<button id="btnShout" class="danger-btn spin-shout-btn" type="button">SHOUT ${esc(sp.shout.label)}</button>` : `<span class="spin-bar-wait">Waiting for someone to yell…</span>`);
  } else if (sp.tour) {
    const curS = (st.unoSeats || []).find(s => s.id === sp.tour.current);
    html = `<span class="spin-bar-text">World Tour — ${esc(curS ? curS.name : 'Someone')} ${sp.tour.mustSwap ? 'must trade hands' : 'may trade hands or keep theirs'}! Tap a player above.</span>`
      + (!sp.tour.mustSwap && mePick(sp.tour.current) ? `<button id="btnTourKeep" class="primary small" type="button">Keep this hand</button>` : '');
  } else if (sp.choiceType === 'discardNumber') {
    if (mePick(sp.choiceSeat)) {
      const nums = [...new Set(currentHand().filter(c => /^\d$/.test(c.value)).map(c => c.value))].sort();
      html = `<span class="spin-bar-text">Discard Number — pick a number to shed:</span>` + nums.map(n => `<button class="spin-num-btn" data-n="${n}" type="button">${n}</button>`).join('') + `<span class="spin-bar-wait">(or it sheds nothing)</span>`;
    } else html = `<span class="spin-bar-text">Discard Number — the spinner is choosing…</span>`;
  } else if (sp.choiceType === 'discardColor' || sp.choiceType === 'colorDiscard' || sp.choiceType === 'wildColorDraw') {
    const lbl = { discardColor: 'Discard Color — pick a colour to shed:', colorDiscard: 'Color Discard — pick a colour to bury at the bottom:', wildColorDraw: 'Wild Color Draw — pick a colour to draw until:' }[sp.choiceType];
    html = mePick(sp.choiceSeat)
      ? `<span class="spin-bar-text">${lbl}</span>` + COLORS.map(c => `<button class="spin-col-btn" data-c="${c}" style="background:${ALL_HEX[c]}" type="button" aria-label="${COLOR_NAMES[COLORS.indexOf(c)]}"></button>`).join('')
      : `<span class="spin-bar-text">The spinner is choosing a colour…</span>`;
  } else if (sp.choiceType === 'swapHands') {
    html = `<span class="spin-bar-text">${mePick(sp.choiceSeat) ? 'Swap Hands! Tap a player above to trade hands.' : 'The spinner is choosing whose hand to take…'}</span>`;
  } else if (sp.choiceType === 'shoutDiscard') {
    html = `<span class="spin-bar-text">${mePick(sp.choiceSeat) ? 'You won the shout! Tap a card to discard it.' : 'The shout winner is choosing a card…'}</span>`;
  } else {
    html = `<span class="spin-bar-text">The wheel decides…</span>`;
  }
  bar.innerHTML = html;
  const bShout = $('#btnShout');
  if (bShout) bShout.onclick = () => {
    Snd.click();
    let as;
    if (st.isLocal) { const c = (st.unoSeats || []).find(s => s.id !== sp.shout.byId && s.handCount > 0); as = c ? c.id : undefined; }
    wsSend({ t: 'shout', as });
  };
  const bKeep = $('#btnTourKeep');
  if (bKeep) bKeep.onclick = () => { Snd.click(); wsSend({ t: 'spinChoice', keep: true, as: st.isLocal ? sp.tour.current : undefined }); };
  bar.querySelectorAll('.spin-num-btn').forEach(b => { b.onclick = () => { Snd.click(); wsSend({ t: 'spinChoice', number: b.dataset.n, as: st.isLocal ? sp.choiceSeat : undefined }); }; });
  bar.querySelectorAll('.spin-col-btn').forEach(b => { b.onclick = () => { Snd.click(); wsSend({ t: 'spinChoice', color: b.dataset.c, as: st.isLocal ? sp.choiceSeat : undefined }); }; });
}

function renderGame() {
  const st = S.st;
  const my = isMyTurn();
  // hotseat: the device is being passed around, so a human's UNO is called for them
  if (st.isLocal && st.phase === 'playing' && st.unoPending && S.unoAutoNo !== st.moveNo) {
    const upSeat = (st.unoSeats || []).find(s => s.id === st.unoPending);
    if (upSeat && !upSeat.isBot) {
      S.unoAutoNo = st.moveNo;
      wsSend({ t: 'callUno', as: st.unoPending });
    }
  }

  if (!isMyTurn() && !dosAmPicker(S.st)) S.dosSel = [];

  // banner
  const banner = $('#turnBanner');
  const ch = st.challenge;
  const chDecider = !!ch && (st.isLocal || st.you === ch.target);
  const aw = st.awaitingColor;
  const awDecider = !!aw && (st.isLocal || st.you === aw);
  if (aw && st.phase === 'playing') {
    const awSeat = (st.unoSeats || []).find(s => s.id === aw);
    banner.innerHTML = awDecider
      ? `${iconSVG('zap', 17)}<span>First card is Wild! Choose the starting colour</span>`
      : `<span>Waiting for ${esc(awSeat ? awSeat.name : 'the first player')} to choose the starting colour…</span>`;
    banner.className = awDecider ? 'your' : '';
    if (awDecider && !S.pendingWild) {
      S.pendingWild = '__start';
      buildColorButtons();
      $('#colorModal').classList.remove('hidden');
    }
  } else if (ch && st.phase === 'playing') {
    const byS = (st.unoSeats || []).find(s => s.id === ch.by);
    const tgS = (st.unoSeats || []).find(s => s.id === ch.target);
    const cardName = { W4: 'Wild Draw Four', W2: 'Wild Draw Two', WDC: 'Wild Draw Color', FW4: 'Flex Wild Draw Four' }[ch.kind] || 'Wild Draw Four';
    const acceptWord = ch.kind === 'WDC' ? 'Draw cards' : ch.kind === 'W2' ? 'Draw 2' : 'Draw 4';
    if (chDecider) {
      banner.innerHTML = `${iconSVG('zap', 17)}<span>${esc(byS ? byS.name : 'Someone')} played ${cardName}! ${acceptWord} — or Challenge!</span>`;
      banner.className = 'your';
    } else {
      banner.textContent = cardName + '! Waiting for ' + (tgS ? tgS.name : 'the next player') + ' to decide…';
      banner.className = '';
    }
  } else if (st.stack && st.phase === 'playing') {
    const tgS = (st.unoSeats || []).find(s => s.id === st.stack.target);
    if (st.isLocal || st.you === st.stack.target) {
      banner.innerHTML = `${iconSVG('zap', 17)}<span>Stacked at +${st.stack.amount}! Play a +${st.stack.lastValue} or higher Draw card — or take the pile!</span>`;
      banner.className = 'your';
    } else {
      banner.textContent = (tgS ? tgS.name : 'Someone') + ' faces a +' + st.stack.amount + ' stack…';
      banner.className = '';
    }
  } else if (st.variant === 'teams' && st.setupPass && st.phase === 'playing') {
    const meIn = st.isLocal ? teamsPickerSeat(st) : (st.setupPass.remaining || []).includes(st.you);
    banner.innerHTML = meIn
      ? `${iconSVG('zap', 17)}<span>Setup pass! Tap a card to secretly pass to your partner</span>`
      : `<span>Everyone is secretly passing a card to their partner…</span>`;
    banner.className = meIn ? 'your' : '';
  } else if (st.variant === 'teams' && st.exchange && st.phase === 'playing') {
    const exMe = st.isLocal ? st.exchange.turn === teamsPickerSeat(st) : st.you === st.exchange.turn;
    banner.innerHTML = exMe
      ? `${iconSVG('zap', 17)}<span>Passing Symbol! Tap a card to secretly pass to your partner</span>`
      : `<span>Partners are secretly passing cards to each other…</span>`;
    banner.className = exMe ? 'your' : '';
  } else if (st.variant === 'teams' && st.tagPass && st.phase === 'playing') {
    const tg = st.tagPass;
    const tgFrom = (tg.fromSeat ? tg.fromSeat.name : null);
    const fromS = (st.unoSeats || []).find(s => s.id === tg.from);
    const toS = (st.unoSeats || []).find(s => s.id === tg.to);
    if (st.isLocal || st.you === tg.from) {
      banner.innerHTML = `${iconSVG('zap', 17)}<span>Pass ${tg.left} card${tg.left === 1 ? '' : 's'} to ${esc(toS ? toS.name : 'your partner')} — tap each card</span>`;
      banner.className = 'your';
    } else if (st.you === tg.to) {
      banner.innerHTML = `${iconSVG('zap', 17)}<span>${esc(fromS ? fromS.name : 'Your partner')} is passing you cards — tagging back in!</span>`;
      banner.className = 'your';
    } else {
      banner.textContent = (fromS ? fromS.name : 'Someone') + ' passes cards to their partner…';
      banner.className = '';
    }
  } else if (st.variant === 'teams' && st.teamPlay && st.phase === 'playing' && (st.isLocal ? st.turn === st.teamPlay.partner : st.you === st.teamPlay.partner)) {
    const byS = (st.unoSeats || []).find(s => s.id === st.teamPlay.by);
    banner.innerHTML = `${iconSVG('zap', 17)}<span>Wild Team Play! ${esc(byS ? byS.name : 'Your partner')} jumped the turn to you — play a card if you can!</span>`;
    banner.className = 'your';
  } else if ((st.variant === 'dos' || st.variant === 'dos2') && st.dosDump && st.phase === 'playing') {
    const dumpSeat = (st.unoSeats || []).find(s => s.id === st.dosDump.seat);
    const dumpMine = st.isLocal || st.dosDump.seat === st.you;
    banner.innerHTML = dumpMine
      ? `${iconSVG('zap', 17)}<span>${st.dosDump.forced ? 'No match — tap a card to add to the Center Row!' : 'Colour Match Bonus! Tap a card to add to the Center Row'}</span>`
      : `<span>${esc(dumpSeat ? dumpSeat.name : 'Someone')} is adding a card to the Center Row…</span>`;
    banner.className = dumpMine ? 'your' : '';
  } else if (st.variant === 'dos2' && st.dos2Turn && st.dos2Turn.must && (st.isLocal || st.dos2Turn.must.seat === st.you) && st.phase === 'playing') {
    banner.innerHTML = `${iconSVG('zap', 17)}<span>Wild Play Two! Play at least 2 cards this turn</span>`;
    banner.className = 'your';
  } else if (st.swap && st.phase === 'playing') {
    const byS = (st.unoSeats || []).find(s => s.id === st.swap.by);
    const what = st.variant === 'allwild' ? 'Wild Forced Swap' : 'a 7';
    if (st.isLocal || st.you === st.swap.by) {
      banner.innerHTML = `${iconSVG('zap', 17)}<span>You played ${what}! Tap a player to swap hands</span>`;
      banner.className = 'your';
    } else {
      banner.textContent = (byS ? byS.name : 'Someone') + ' played ' + what + ' and is choosing a hand to swap…';
      banner.className = '';
    }
  } else if (st.target && st.phase === 'playing') {
    const byS = (st.unoSeats || []).find(s => s.id === st.target.by);
    const amt = st.target.kind === 'FW4' ? 4 : 2;
    const tName = st.target.kind === 'FW2' ? 'Flex Wild Target Draw 2' : st.target.kind === 'FW4' ? 'Flex Wild Draw Four' : 'Targeted Draw Two';
    if (st.isLocal || st.you === st.target.by) {
      banner.innerHTML = `${iconSVG('zap', 17)}<span>${tName}! Tap a player to give them ${amt} cards</span>`;
      banner.className = 'your';
    } else {
      banner.textContent = (byS ? byS.name : 'Someone') + ' played ' + tName + ' and is choosing a target…';
      banner.className = '';
    }
  } else if (st.roulette && st.phase === 'playing') {
    const tgS = (st.unoSeats || []).find(s => s.id === st.roulette.target);
    if (st.isLocal || st.you === st.roulette.target) {
      banner.innerHTML = `${iconSVG('zap', 17)}<span>Wild Color Roulette! Pick a colour — you will draw until you find it!</span>`;
      banner.className = 'your';
      if (!S.pendingWild) {
        S.pendingWild = '__roulette';
        buildColorButtons();
        $('#colorModal').classList.remove('hidden');
      }
    } else {
      banner.textContent = (tgS ? tgS.name : 'The next player') + ' is in the Color Roulette…';
      banner.className = '';
    }
  } else if (st.variant === 'attack' && st.attack && st.attack.phase === 'hit' && st.phase === 'playing') {
    const atk = st.attack;
    const tgS = (st.unoSeats || []).find(s => s.id === atk.target);
    const mine = st.isLocal || st.you === atk.target;
    banner.innerHTML = mine
      ? `${iconSVG('zap', 17)}<span>${atk.deflected ? 'MEGA HIT!' : 'HIT!'} ${atk.pressesLeft} press${atk.pressesLeft === 1 ? '' : 'es'} to go — hit the launcher, or deflect with a Hit card!</span>`
      : `<span>${esc(tgS ? tgS.name : 'Someone')} is taking ${atk.presses} launcher hit${atk.presses === 1 ? '' : 's'}… ${atk.pressesLeft} to go</span>`;
    banner.className = mine ? 'your' : '';
  } else if (st.variant === 'attack' && st.attack && st.attack.phase === 'pick' && st.phase === 'playing') {
    const byS = (st.unoSeats || []).find(s => s.id === st.attack.byId);
    const mine = st.isLocal || st.you === st.attack.byId;
    banner.innerHTML = mine
      ? `${iconSVG('zap', 17)}<span>Wild Attack-Attack! Tap ANY player above to attack them!</span>`
      : `<span>${esc(byS ? byS.name : 'Someone')} is choosing who to Attack-Attack…</span>`;
    banner.className = mine ? 'your' : '';
  } else if ((st.variant === 'spin' || st.variant === 'spin2') && st.spin && (st.spin.choiceType || st.spin.tour || st.spin.shout) && st.phase === 'playing') {
    const sp = st.spin;
    if (sp.shout) {
      banner.innerHTML = `${iconSVG('zap', 17)}<span>Shout ${esc(sp.shout.label)} — first to tap SHOUT discards a card!</span>`;
      banner.className = 'your';
    } else if (sp.tour) {
      const curS = (st.unoSeats || []).find(s => s.id === sp.tour.current);
      const mine = st.isLocal || st.you === sp.tour.current;
      banner.innerHTML = mine
        ? `${iconSVG('refresh', 17)}<span>World Tour! Tap a player to trade hands${sp.tour.mustSwap ? '' : ' — or keep yours'}</span>`
        : `<span>World Tour is with ${esc(curS ? curS.name : 'someone')}…</span>`;
      banner.className = mine ? 'your' : '';
    } else {
      const chooser = (st.unoSeats || []).find(s => s.id === sp.choiceSeat);
      const mine = st.isLocal || st.you === sp.choiceSeat;
      const segName = SPIN_SEGMENT_NAMES[sp.segment] || 'SPIN!';
      banner.innerHTML = mine
        ? `${iconSVG('refresh', 17)}<span>${segName}! Choose below…</span>`
        : `<span>${esc(chooser ? chooser.name : 'Someone')} spins: ${segName}…</span>`;
      banner.className = mine ? 'your' : '';
    }
  } else if (st.phase === 'over') {
    const w = st.unoSeats && st.winner != null ? st.unoSeats[st.winner] : null;
    banner.innerHTML = `${iconSVG('trophy', 17)}<span>${esc(w ? w.name : 'Player')} wins!</span>`;
    banner.className = '';
  } else if (!st.isLocal && (st.unoSeats || []).some(s => s.id === st.you && s.out)) {
    banner.textContent = 'You are out! Knocked out by the Mercy Rule — watching the rest of the round…';
    banner.className = '';
  } else if (st.isLocal) {
    const cur = (st.unoSeats || []).find(s => s.id === st.turn);
    banner.innerHTML = `${iconSVG('phone', 17)}<span>${esc(cur ? cur.name : 'Player')}'s turn — pass the device</span>`;
    banner.className = 'your';
  } else if (my) {
    banner.innerHTML = `${iconSVG(st.drawnUid ? 'cards' : 'zap', 17)}<span>${st.drawnUid ? 'You drew — play the drawn card or pass' : st.variant === 'allwild' ? 'Your turn — play any card or draw' : 'Your turn — play a matching card or draw'}</span>`;
    banner.className = 'your';
  } else {
    const cur = (st.unoSeats || []).find(s => s.id === st.turn);
    banner.textContent = 'Waiting for ' + (cur ? cur.name : 'Player') + '…';
    banner.className = '';
  }

  // player strip
  const strip = $('#playerStrip');
  strip.innerHTML = '';
  for (const s of (st.unoSeats || [])) {
    const pill = document.createElement('div');
    const idx = st.unoSeats.indexOf(s);
    const nSeats = (st.unoSeats || []).length;
    const isTeams = st.variant === 'teams' && nSeats >= 2 && nSeats % 2 === 0;
    const teamIdx = isTeams ? (idx % (nSeats / 2)) : idx;
    const callAt = st.variant === 'dos' ? s.handCount === 2 : st.variant === 'dos2' ? (s.handCount <= 2 && s.handCount > 0) : s.handCount === 1;
    pill.className = 'player-pill' + (st.turn === s.id && st.phase === 'playing' ? ' on' : '') + (callAt && !s.out && st.unoPending !== s.id ? ' uno-call' : '') + (st.unoPending === s.id ? ' uno-risk' : '') + (s.out || (isTeams && s.handCount === 0) ? ' out' : '');
    pill.style.setProperty('--pcolor', seatColor(teamIdx));
    const swappable = !!st.swap && (st.isLocal || st.you === st.swap.by) && st.swap.by !== s.id && !s.out;
    if (swappable) pill.classList.add('swappable');
    const targetable = !!st.target && (st.isLocal || st.you === st.target.by) && st.target.by !== s.id && !s.out;
    if (targetable) pill.classList.add('swappable');
    const atkPickable = st.variant === 'attack' && st.attack && st.attack.phase === 'pick' && (st.isLocal || st.you === st.attack.byId) && st.attack.byId !== s.id && !s.out;
    if (atkPickable) pill.classList.add('swappable');
    const spinTgt = (st.variant === 'spin2' && st.spin && st.spin.choiceType === 'swapHands' && (st.isLocal || st.spin.choiceSeat === st.you) && st.spin.choiceSeat !== s.id && !s.out)
      || (st.variant === 'spin' && st.spin && st.spin.tour && s.id !== st.spin.tour.current && !((st.spin.tour.seen || []).includes(s.id)) && !s.out && (st.isLocal || st.spin.tour.current === st.you));
    if (spinTgt) pill.classList.add('swappable');
    pill.innerHTML = `<span class="pdot">${esc((s.name || '?').trim().charAt(0).toUpperCase() || '?')}</span><span>${esc(s.name)}</span><span class="pcards">${s.out ? 'OUT!' : isTeams && s.handCount === 0 ? 'OUT' : st.variant === 'dos' && s.handCount === 2 ? (st.unoPending === s.id ? '2 cards!' : 'DOS!') : st.variant === 'dos2' && s.handCount <= 2 && s.handCount > 0 ? (st.unoPending === s.id ? s.handCount + (s.handCount === 1 ? ' card!' : ' cards!') : 'DOS!') : s.handCount === 1 ? (st.unoPending === s.id ? '1 card!' : 'UNO!') : s.handCount + ' cards'}</span>${isTeams ? `<span class="pc-teamtag">TEAM ${teamIdx + 1}</span>` : ''}${st.variant === 'flex' && st.power ? `<span class="pc-power ${st.power[s.id] === 'green' ? 'on' : 'off'}">${st.power[s.id] === 'green' ? iconSVG('zap', 11) + ' flex ON' : 'flex off'}</span>` : ''}`;
    if (swappable) pill.onclick = () => { Snd.click(); wsSend({ t: 'swap7', target: s.id, as: st.isLocal ? st.swap.by : undefined }); };
    if (targetable) pill.onclick = () => { Snd.click(); wsSend({ t: 'targetPlayer', target: s.id, as: st.isLocal ? st.target.by : undefined }); };
    if (atkPickable) pill.onclick = () => { Snd.click(); wsSend({ t: 'attackPick', target: s.id, as: st.isLocal ? st.attack.byId : undefined }); };
    if (spinTgt) pill.onclick = () => { Snd.click(); wsSend({ t: 'spinChoice', target: s.id, as: st.isLocal ? (st.spin.tour ? st.spin.tour.current : st.spin.choiceSeat) : undefined }); };
    strip.appendChild(pill);
  }

  // UNO call / catch bar (online modes; hotseat auto-calls instead)
  const unoBar = $('#unoCallBar');
  if (unoBar) {
    const up = st.phase === 'playing' ? st.unoPending : null;
    const showBar = !!up && !st.isLocal;
    unoBar.classList.toggle('hidden', !showBar);
    if (showBar) {
      const upSeat = (st.unoSeats || []).find(s => s.id === up);
      const mine = st.you === up;
      $('#btnCallUno').classList.toggle('hidden', !mine);
      $('#btnCatchUno').classList.toggle('hidden', mine || !!(upSeat && upSeat.out));
      const dosV = st.variant === 'dos' || st.variant === 'dos2';
      const callWord = dosV ? 'DOS' : 'UNO';
      const upCount = upSeat ? upSeat.handCount : 1;
      $('#btnCallUno').textContent = 'CALL ' + callWord + '!';
      $('#unoCallText').textContent = mine
        ? (dosV ? 'You have ' + upCount + (upCount === 1 ? ' card' : ' cards') + ' — call DOS before the next player plays!' : 'You have 1 card — call UNO before the next player plays!')
        : (upSeat ? upSeat.name : 'Someone') + ' has ' + upCount + (upCount === 1 ? ' card' : ' cards') + ' but has not called ' + callWord + '!';
    }
  }

  renderSpinBar();
  renderTable();
  renderHand();
  renderFeed();
  renderPanel();
  renderWinner();
  renderChallenge();
}

function renderTable() {
  const st = S.st;
  const my = isMyTurn();
  // discard top — DOS (original) shows the Center Row; DOS 2E shows two piles
  const dc = $('#discardCard');
  const dc2 = $('#discardCard2');
  const crowEl = $('#centerRowEl');
  const isDos = st.variant === 'dos';
  const isDos2 = st.variant === 'dos2';
  if (dc2) dc2.classList.toggle('hidden', !isDos2);
  if (crowEl) crowEl.classList.toggle('hidden', !isDos);
  dc.classList.toggle('hidden', isDos);
  if (isDos) {
    dc.onclick = null;
    renderDosCenterRow(st);
  } else if (isDos2) {
    [dc, dc2].forEach((el, i) => {
      if (!el) return;
      const pileTop = (st.piles || [])[i];
      el.classList.toggle('dos-target', dosIsLegalTarget(st, { pile: i }));
      if (pileTop) {
        const effC = (st.pileColors || [])[i];
        const face = Object.assign({}, pileTop, { color: (pileTop.value === 'WD' || pileTop.value === 'WPT') ? (effC || pileTop.color) : pileTop.color });
        el.className = 'ucard top-card dos-pile' + (face.color ? ' c-' + face.color : ' c-wild') + (dosIsLegalTarget(st, { pile: i }) ? ' dos-target' : '');
        el.innerHTML = cardInner(face, 'u-corner') + ((pileTop.value === 'WD' || pileTop.value === 'WPT') && effC ? `<span class="dos-pile-color" style="background:${ALL_HEX[effC] || '#888'}"></span>` : '');
      } else {
        el.className = 'ucard top-card dos-pile';
        el.innerHTML = '';
      }
      el.onclick = () => dosTargetClick(st, { pile: i });
    });
  } else {
    const top = st.discardTop;
    if (top) {
      dc.className = 'ucard top-card ' + (top.color ? 'c-' + top.color : 'c-wild') + (st.variant === 'allwild' ? ' awc' + (top.value !== 'W' ? ' aw-act' : '') : '');
      dc.innerHTML = cardInner(top, 'u-corner');
    }
    dc.onclick = null;
  }
  // discard pile pulse when it's your turn
  const dZone = $('#discardZone');
  dZone.classList.toggle('my-turn', my);
  // color ring
  const ring = $('#colorRing');
  if (st.currentColor) {
    ring.classList.add('on');
    ring.style.setProperty('--cc', ALL_HEX[st.currentColor] || '#ffffff');
  } else {
    ring.classList.remove('on');
  }
  // flip side badge + dark table tint
  const isFlip = st.variant === 'flip';
  $('#gameView').classList.toggle('flip-dark', isFlip && st.side === 'dark');
  const badge = $('#sideBadge');
  if (badge) {
    badge.classList.toggle('hidden', !isFlip);
    if (isFlip) {
      const darkSide = st.side === 'dark';
      badge.textContent = darkSide ? 'DARK SIDE' : 'LIGHT SIDE';
      badge.classList.toggle('dark', darkSide);
      badge.classList.toggle('light', !darkSide);
    }
  }
  // deck count + draw button
  $('#deckCount').textContent = st.deckCount;
  const drawBtn = $('#btnDraw');
  const playable = playableUids();
  const hasPlayable = my && playable.size > 0;
  // Draw button rules:
  //  - after drawing a card  -> becomes PASS (always enabled so you can pass)
  //  - my turn, no playable   -> DRAW enabled (pulsing)
  //  - my turn, playable card -> DRAW disabled until you play it
  // official rule: you may also draw even when you hold a playable card
  // (after drawing, only the drawn card may be played — or pass)
  const nm = st.variant === 'nomercy';
  const stackMine = nm && !!st.stack && my && (st.isLocal || st.stack.target === st.you);
  const canAct = my && st.phase === 'playing' && !st.awaitingColor && !(nm && (st.swap || st.roulette))
    && !((st.variant === 'spin' || st.variant === 'spin2') && st.spin && (st.spin.choiceType || st.spin.tour || st.spin.shout))
    && !((st.variant === 'allwild' || st.variant === 'flex') && (st.swap || st.target))
    && !(st.variant === 'teams' && (st.setupPass || st.tagPass || st.exchange));
  drawBtn.disabled = !canAct || (nm && !!st.drawnUid && !stackMine) || (nm && !stackMine && hasPlayable);
  drawBtn.classList.toggle('pulse', canAct && !st.drawnUid && !hasPlayable);
  if (stackMine) {
    drawBtn.textContent = 'Draw ' + st.stack.amount + ' cards';
    drawBtn.title = 'Take the whole +' + st.stack.amount + ' stack';
  } else if (st.drawnUid) {
    if (nm) { drawBtn.textContent = 'Play the drawn card!'; drawBtn.title = 'No Mercy: you must play the card you drew'; }
    else { drawBtn.textContent = 'Pass'; drawBtn.title = 'Play the drawn card, or pass'; }
  } else {
    drawBtn.textContent = 'Draw a card';
    drawBtn.title = canAct ? (hasPlayable ? (nm ? 'You have a matching card — play it!' : st.variant === 'allwild' ? 'Draw a card — or play any card instead' : 'Draw a card — or play a matching card instead') : 'No matching cards — draw!') : '';
  }
  drawBtn.onclick = () => {
    if (!canAct || drawBtn.disabled) return;
    if (stackMine) {
      Snd.click();
      wsSend({ t: 'takeStack', as: st.isLocal ? st.turn : undefined });
    } else if (st.drawnUid) {
      Snd.click();
      wsSend({ t: 'pass', as: st.isLocal ? st.turn : undefined });
    } else {
      animateDrawToHand();
      Snd.unoDraw();
      wsSend({ t: 'draw', as: st.isLocal ? st.turn : undefined });
    }
  };
  if (st.variant === 'dos' || st.variant === 'dos2') {
    const dtD = st.variant === 'dos' ? st.dosTurn : st.dos2Turn;
    const dumpMine = !!st.dosDump && (st.isLocal || st.dosDump.seat === st.you);
    const canDrawNow = my && dtD && dtD.canDraw && !dumpMine && st.phase === 'playing';
    const mustUnmet = st.variant === 'dos2' && dtD && dtD.must && (st.isLocal || dtD.must.seat === st.you) && dtD.plays < 2;
    const showDone = my && !dumpMine && dtD && st.phase === 'playing' && (st.variant === 'dos' ? (dtD.matchedAny || dtD.hasDrawn) : (dtD.plays > 0 || dtD.hasDrawn || mustUnmet));
    drawBtn.disabled = !(canDrawNow || showDone);
    drawBtn.classList.toggle('pulse', !!canDrawNow);
    drawBtn.textContent = showDone ? (mustUnmet ? 'Give up — draw 2' : 'Done') : 'Draw a card';
    drawBtn.title = showDone ? (mustUnmet ? 'End turn: played cards come back, draw 2, lose turn' : 'End your turn') : 'Draw a card';
    drawBtn.onclick = () => {
      if (drawBtn.disabled) return;
      Snd.click();
      wsSend(showDone ? { t: 'pass', as: st.isLocal ? st.turn : undefined } : { t: 'draw', as: st.isLocal ? st.turn : undefined });
    };
  }
  if (st.variant === 'attack') {
    const atk = st.attack;
    const hitMine = !!(atk && atk.phase === 'hit' && (st.isLocal || atk.target === st.you));
    const idle = !atk || atk.phase === 'idle';
    if (hitMine) {
      drawBtn.disabled = false;
      drawBtn.classList.toggle('pulse', true);
      drawBtn.textContent = 'HIT THE LAUNCHER! ×' + atk.pressesLeft;
      drawBtn.title = 'Press the launcher ' + atk.pressesLeft + ' more time' + (atk.pressesLeft === 1 ? '' : 's') + ' — or deflect with a Hit card!';
      drawBtn.onclick = () => { Snd.click(); Snd.unoDraw(); wsSend({ t: 'attackPress', as: st.isLocal ? atk.target : undefined }); };
    } else if (my && idle && st.phase === 'playing' && !st.awaitingColor) {
      drawBtn.disabled = false;
      drawBtn.classList.toggle('pulse', !playable.size);
      drawBtn.textContent = 'Hit the launcher';
      drawBtn.title = 'No draw pile — hit the launcher! Cards may fly out, but they may NOT be played this turn.';
      drawBtn.onclick = () => { Snd.click(); Snd.unoDraw(); wsSend({ t: 'attackDraw', as: st.isLocal ? st.turn : undefined }); };
    } else {
      drawBtn.disabled = true;
      drawBtn.classList.remove('pulse');
      drawBtn.textContent = 'Hit the launcher';
      drawBtn.title = '';
      drawBtn.onclick = null;
    }
  }
  // UNO Spin wheel + Show Hand reveal
  const wheelEl = $('#spinWheel');
  if (wheelEl) {
    const sp = st.spin;
    const showWheel = !!sp && !!sp.segment && st.phase === 'playing';
    wheelEl.classList.toggle('hidden', !showWheel);
    if (showWheel) {
      const lbl = $('#spinWheelLabel');
      if (lbl) lbl.textContent = (SPIN_SEGMENT_NAMES[sp.segment] || sp.segment) + (sp.segment === 'colorDraw' && sp.segmentColor && COLORS.includes(sp.segmentColor) ? ' · ' + COLOR_NAMES[COLORS.indexOf(sp.segmentColor)] : '');
      if (S.lastSpinRoll !== sp.rollId) {
        S.lastSpinRoll = sp.rollId;
        const disc = wheelEl.querySelector('.spin-wheel-disc');
        if (disc) { disc.classList.remove('rolling'); void disc.offsetWidth; disc.classList.add('rolling'); }
      }
    }
  }
  const revEl = $('#revealStrip');
  if (revEl) {
    const rv = st.spin && st.spin.reveal;
    revEl.classList.toggle('hidden', !rv);
    if (rv) {
      const who = (st.unoSeats || []).find(s => s.id === rv.seatId);
      revEl.innerHTML = `<div class="reveal-title">${esc(who ? who.name : 'Someone')} shows their hand!</div><div class="reveal-cards">${(rv.cards || []).map(c => `<span class="ucard mini-card ${c.color ? 'c-' + c.color : 'c-wild'}">${cardInner(c, 'u-corner')}</span>`).join('')}</div>`;
    }
  }
  // direction indicator in banner
  let dirTag = $('#dirTag');
  if (!dirTag) {
    dirTag = document.createElement('span');
    dirTag.id = 'dirTag';
    dirTag.className = 'dir-tag';
    $('#turnBanner').appendChild(dirTag);
  }
  dirTag.innerHTML = iconSVG('refresh', 15);
  dirTag.classList.toggle('reverse', st.direction !== 1);
}

function actionCardArt(value) {
  if (value === 'S' || value === 'SE' || value === 'FS') return '<svg class="uno-action-mark" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="23" fill="none" stroke="currentColor" stroke-width="6"/><path d="M15 49 49 15" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>';
  if (value === 'R' || value === 'FR') return '<svg class="uno-action-mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M15 23a20 20 0 0 1 34-6l4 4M53 21V9M53 21H41M49 41a20 20 0 0 1-34 6l-4-4M11 43v12M11 43h12" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (value === 'F') return '<svg class="uno-action-mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M12 25h32M38 17l8 8-8 8M52 39H20M26 31l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (value === 'DA') return '<svg class="uno-action-mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 12v30m0 0-8-8m8 8 8-8M46 12v30m0 0-8-8m8 8 8-8M14 52h36" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (value === 'WS2') return '<svg class="uno-action-mark" viewBox="0 0 64 64" aria-hidden="true"><circle cx="20" cy="32" r="12" fill="none" stroke="currentColor" stroke-width="5"/><path d="M11 41 29 23" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><circle cx="44" cy="32" r="12" fill="none" stroke="currentColor" stroke-width="5"/><path d="M35 41 53 23" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>';
  if (value === 'WFS') return '<svg class="uno-action-mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M12 25h32M38 17l8 8-8 8M52 39H20M26 31l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (value === 'WTD2') return '<svg class="uno-action-mark" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="17" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="32" cy="32" r="6" fill="currentColor"/><path d="M12 32h10M42 32h10M32 12v10M32 42v10" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>';
  if (['W', 'W4', 'W2', 'WDC', 'WR4', 'WD6', 'WD10', 'WCR', 'FWT', 'FWA', 'FW4', 'WAF', 'WTP', 'WTDF', 'WD', 'WPT', 'WAA'].includes(value)) return '<svg class="uno-wild-emblem" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 7 93 50H50z" fill="#ed2939"/><path d="M93 50 50 93V50z" fill="#2764d7"/><path d="M50 93 7 50h43z" fill="#21a857"/><path d="M7 50 50 7v43z" fill="#f2c230"/><path d="m50 7 43 43-43 43L7 50z" fill="none" stroke="#fff" stroke-width="4"/></svg>';
  return esc(value === 'D2' ? '+2' : VAL_SYM[value] || value);
}
function cardInner(c, cornerCls) {
  const val = ACTION_VALUES.includes(c.value) ? (VAL_SYM[c.value] || c.value) : String(c.value);
  const WILD_LABELS = { W: 'WILD', W4: 'WILD +4', W2: 'WILD +2', WDC: 'DRAW COLOR', WR4: 'REV +4', WD6: 'WILD +6', WD10: 'WILD +10', WCR: 'ROULETTE', WS2: 'SKIP TWO', WTD2: 'TARGET +2', WFS: 'FORCED SWAP', S: 'SKIP', R: 'REVERSE', D2: 'WILD +2', FWT: 'TARGET +2', FWA: 'ALL DRAW +2', FW4: 'WILD +4', WAF: 'ALL FLIP', WTP: 'TEAM PLAY', WTDF: 'TEAM DRAW 4', WD: 'WILD DOS', WPT: 'PLAY TWO', WAA: 'ATTACK-ATTACK' };
  const label = c.color ? (c.value === 'D2' ? '' : VAL_LABEL[c.value] || '') : (WILD_LABELS[c.value] || 'WILD');
  const corner = `<span class="${cornerCls} tl">${val}</span><span class="${cornerCls} br">${val}</span>`;
  const stripes = c.color ? '' : '<i class="wild-stripe stripe-tl" aria-hidden="true"></i><i class="wild-stripe stripe-br" aria-hidden="true"></i>';
  const flexDeco = c.flexColor
    ? `<i class="flex-wedge" style="background:${ALL_HEX[c.flexColor] || '#888'}" aria-hidden="true"></i>`
    : c.flex ? '<i class="flex-band" aria-hidden="true"></i>' : '';
  const flipDeco = c.flipIcon ? '<span class="flip-icon-tag" title="Playing this card flips your Power Card">⇄</span>' : '';
  const passDeco = c.passSymbol ? '<span class="pass-symbol-tag" title="Passing Symbol: partners secretly exchange a card">⇄ PASS</span>' : '';
  const spinDeco = c.spin ? '<span class="spin-tag" title="Spin card — playing it spins the wheel!">⟳ SPIN</span>' : '';
  const starDeco = c.star ? '<span class="star-tag" title="Star card (6–9) — the Draw Star wheel segment wants these">★ STAR</span>' : '';
  return `${corner}${stripes}${flexDeco}${flipDeco}${passDeco}${spinDeco}${starDeco}<span class="u-val">${actionCardArt(c.value)}</span>${label ? `<span class="u-tag">${label}</span>` : ''}`;
}

/* ---- Flex: regular-or-flex side chooser ---- */
function flexSideText(c, flexed) {
  const cn = col => ({ R: 'Red', Y: 'Yellow', G: 'Green', B: 'Blue' }[col] || col);
  if (c.flexColor) return flexed
    ? 'Play as ' + cn(c.flexColor) + ' ' + c.value + ' — uses your flex (Power Card → red). Play continues as ' + cn(c.color) + '.'
    : 'Play as ' + cn(c.color) + ' ' + c.value + ' (regular side)';
  const FLEX_EFF = {
    FS: 'SKIP EVERYONE — every other player loses their turn.', FR: 'REVERSE + SKIP — flips direction and skips the next player.',
    FD2: 'ALL DRAW 1 — every other player draws a card.', FWT: 'TARGET +2 — choose a player to draw 2 cards.',
    FWA: 'ALL DRAW 2 — every other player draws 2 cards.', FW4: 'TARGET +4 — choose a player to draw 4. Cannot be challenged!',
  };
  const REG_EFF = {
    FS: 'Skip — next player loses their turn.', FR: 'Reverse — direction flips.', FD2: 'Draw Two — next player draws 2 and loses their turn.',
    FWT: 'Wild — choose the colour.', FWA: 'Wild — choose the colour.', FW4: 'Wild Draw Four — next player draws 4 or challenges.',
  };
  return flexed ? (FLEX_EFF[c.value] || 'Use the flex side') : (REG_EFF[c.value] || 'Play the regular side');
}
function openFlexChoice(c, el) {
  const st = S.st;
  S.flexPick = { uid: c.uid, el };
  const names = { FS: 'Flex Skip', FR: 'Flex Reverse', FD2: 'Flex Draw Two', FWT: 'Flex Wild Target Draw 2', FWA: 'Flex Wild All Draw', FW4: 'Flex Wild Draw Four' };
  $('#flexCardName').textContent = c.flexColor ? (c.value + ' — two-colour flex card') : (names[c.value] || 'Flex card');
  $('#flexRegularDesc').textContent = flexSideText(c, false);
  $('#flexSideDesc').textContent = flexSideText(c, true);
  $('#flexRegularBtn').disabled = !flexRegularMatches(c, st);
  $('#flexModal').classList.remove('hidden');
}
function chooseFlexSide(flexed) {
  const pick = S.flexPick;
  S.flexPick = null;
  $('#flexModal').classList.add('hidden');
  if (!pick) return;
  const st = S.st;
  const card = currentHand().find(x => x.uid === pick.uid);
  if (!card) return;
  Snd.click();
  if (card.color === null) {
    // wild: the colour modal follows, carrying the flex choice with it
    S.pendingWild = card.uid;
    S.pendingFlex = flexed;
    buildColorButtons();
    $('#colorModal').classList.remove('hidden');
    return;
  }
  wsSend({ t: 'playCard', uid: card.uid, flex: flexed, as: st.isLocal ? st.turn : undefined });
  try { animatePlayToDiscard(pick.el); } catch (e) { /* animation must never block gameplay */ }
}

/* ---------- DOS / DOS Second Edition play helpers ---------- */
function dosPickerSeat(st) { return (st && st.variant === 'dos' && st.dosDump) ? st.dosDump.seat : null; }
function dosAmPicker(st) {
  if (!st || st.variant !== 'dos' || !st.dosDump) return false;
  return st.isLocal ? true : st.you === st.dosDump.seat;
}
function dosNumOf(c) {
  if (!c) return null;
  if (c.value === 'WD') return 2;
  if (c.value === 'WN') return null;
  const n = parseInt(c.value, 10);
  return isNaN(n) ? null : n;
}
function dos2EffTop(st, i) {
  const tp = st.piles && st.piles[i];
  if (!tp) return null;
  const col = (tp.value === 'WD' || tp.value === 'WPT') ? (((st.pileColors || [])[i]) || null) : tp.color;
  return { value: tp.value, color: col, num: dosNumOf(tp) };
}
function dosEvalClient(cards, slot) {
  const sn = slot.card.value === 'WN' ? null : dosNumOf(slot.card);
  if (cards.length === 1) {
    if (sn === null) return true;
    const f = dosNumOf(cards[0]);
    return f === null ? (sn >= 1 && sn <= 10) : f === sn;
  }
  let lo = 0, hi = 0;
  cards.forEach(c => { const f = dosNumOf(c); if (f === null) { lo += 1; hi += 10; } else { lo += f; hi += f; } });
  return sn === null ? lo <= 10 : (sn >= lo && sn <= hi);
}
function dos2SingleClient(card, top) {
  if (!top) return true;
  if (card.value === 'WPT') return true;
  if (card.value === 'WD') return top.value === 'WD';
  if (card.color && top.color && card.color === top.color) return true;
  const cn = dosNumOf(card);
  if (cn !== null && top.num !== null && cn === top.num) return true;
  return ['S', 'R', 'D2'].includes(card.value) && card.value === top.value;
}
function dos2PairClient(a, b, top) {
  const an = dosNumOf(a), bn = dosNumOf(b);
  if (an === null || bn === null || !top || top.num === null) return false;
  const ca = a.value === 'WD' ? null : a.color;
  const cb = b.value === 'WD' ? null : b.color;
  return (ca === null || cb === null || ca === cb) && an + bn === top.num;
}
function dosLegalForSelection(st, sel, target) {
  if (st.variant === 'dos') {
    const slot = (st.dosRow || [])[target.slot];
    if (!slot || slot.matched) return false;
    return !!dosEvalClient(sel, slot);
  }
  const top = dos2EffTop(st, target.pile);
  if (!top) return false;
  return sel.length === 1 ? dos2SingleClient(sel[0], top) : dos2PairClient(sel[0], sel[1], top);
}
function dosLegalUids(st, cur) {
  const out = new Set();
  if (st.variant === 'dos') {
    (st.dosRow || []).forEach(slot => {
      if (slot.matched) return;
      cur.forEach(c => { if (dosEvalClient([c], slot)) out.add(c.uid); });
      for (let i = 0; i < cur.length; i++) for (let j = i + 1; j < cur.length; j++) {
        if (dosEvalClient([cur[i], cur[j]], slot)) { out.add(cur[i].uid); out.add(cur[j].uid); }
      }
    });
    return out;
  }
  const drawnRestricted = !!(st.dos2Turn && st.dos2Turn.hasDrawn && st.dos2Turn.plays === 0);
  const drawnC = drawnRestricted ? cur.find(c => c.uid === st.drawnUid) : null;
  const consider = (cards, pile) => {
    if (drawnC && !cards.includes(drawnC)) return;
    if (dosLegalForSelection(st, cards, { pile })) cards.forEach(c => out.add(c.uid));
  };
  cur.forEach(c => [0, 1].forEach(pile => consider([c], pile)));
  for (let i = 0; i < cur.length; i++) for (let j = i + 1; j < cur.length; j++) [0, 1].forEach(pile => consider([cur[i], cur[j]], pile));
  return out;
}
function dosIsLegalTarget(st, target) {
  if (!isMyTurn() || !S.dosSel.length) return false;
  const hand = currentHand();
  const sel = S.dosSel.map(u => hand.find(c => c.uid === u)).filter(Boolean);
  if (sel.length !== S.dosSel.length) return false;
  return dosLegalForSelection(st, sel, target);
}
function dosCardClick(st, c) {
  if (dosAmPicker(st)) {
    Snd.click();
    wsSend({ t: 'passCard', uid: c.uid, as: st.isLocal ? dosPickerSeat(st) : undefined });
    return;
  }
  if (!isMyTurn()) { toast('Wait for your turn.', true); Snd.error(); return; }
  const i = S.dosSel.indexOf(c.uid);
  if (i >= 0) S.dosSel.splice(i, 1);
  else { if (S.dosSel.length >= 2) S.dosSel.shift(); S.dosSel.push(c.uid); }
  Snd.click();
  renderHand();
  renderDosBoard(st);
}
function dosTargetClick(st, target) {
  if (!isMyTurn()) return;
  const hand = currentHand();
  const sel = S.dosSel.map(u => hand.find(c => c.uid === u)).filter(Boolean);
  if (!sel.length) { toast(st.variant === 'dos' ? 'Tap your card(s) first — then tap a row card!' : 'Tap your card(s) first — then tap a pile!', true); return; }
  if (!dosLegalForSelection(st, sel, target)) {
    toast(st.variant === 'dos' ? 'No match there — match the number, or play two cards that add up!' : 'That does not match that pile!', true);
    Snd.error();
    return;
  }
  const needsColor = st.variant === 'dos2' && sel.length === 1 && (sel[0].value === 'WD' || sel[0].value === 'WPT');
  if (needsColor) {
    S.dosColorPick = { uids: sel.map(c => c.uid), pile: target.pile };
    S.pendingWild = '__dos';
    buildColorButtons();
    $('#colorModal').classList.remove('hidden');
    return;
  }
  Snd.click();
  const payload = { t: 'dosMatch', uids: sel.map(c => c.uid), as: st.isLocal ? st.turn : undefined };
  if (target.slot != null) payload.slot = target.slot; else payload.pile = target.pile;
  wsSend(payload);
  S.dosSel = [];
}
function renderDosBoard(st) {
  if (st.variant === 'dos2') {
    [$('#discardCard'), $('#discardCard2')].forEach((el, i) => {
      if (el) el.classList.toggle('dos-target', dosIsLegalTarget(st, { pile: i }));
    });
  } else if (st.variant === 'dos') {
    document.querySelectorAll('#centerRowEl .dos-slot').forEach((el, si) => {
      el.classList.toggle('dos-target', dosIsLegalTarget(st, { slot: si }));
    });
  }
}
function renderDosCenterRow(st) {
  const el = $('#centerRowEl');
  if (!el) return;
  el.innerHTML = '';
  (st.dosRow || []).forEach((slot, si) => {
    const wrap = document.createElement('div');
    wrap.className = 'dos-slot' + (slot.matched ? ' matched' : '') + (dosIsLegalTarget(st, { slot: si }) ? ' dos-target' : '');
    const base = document.createElement('div');
    base.className = 'ucard dos-mini ' + (slot.card.color ? 'c-' + slot.card.color : 'c-wild');
    base.innerHTML = cardInner(slot.card, 'u-corner');
    wrap.appendChild(base);
    slot.played.forEach((pc, pi) => {
      const pd = document.createElement('div');
      pd.className = 'ucard dos-mini dos-played p' + pi + ' ' + (pc.color ? 'c-' + pc.color : 'c-wild');
      pd.innerHTML = cardInner(pc, 'u-corner');
      wrap.appendChild(pd);
    });
    if (slot.matched) {
      const chk = document.createElement('div');
      chk.className = 'dos-check';
      chk.textContent = '✓';
      wrap.appendChild(chk);
    }
    wrap.onclick = () => dosTargetClick(st, { slot: si });
    el.appendChild(wrap);
  });
}

function renderHand() {
  const st = S.st;
  const hand = $('#hand');
  const hint = $('#handHint');
  // detect newly drawn cards BEFORE clearing (pop animation)
  const prevUids = new Set();
  hand.querySelectorAll('.hcard').forEach(el => { if (el.dataset.uid) prevUids.add(el.dataset.uid); });
  hand.innerHTML = '';
  const my = isMyTurn();
  const cur = currentHand();

  if (S.passLock) {
    hand.innerHTML = `<div class="hand-lock">${iconSVG('phone', 30)}<span>Cards hidden — pass the device to see them</span></div>`;
    hint.innerHTML = `${iconSVG('phone', 15)}<span>${esc((st.unoSeats || []).find(s => s.id === st.turn)?.name || 'Player')}'s cards are locked</span>`;
    return;
  }

  if (st.phase === 'over') { hint.textContent = 'Game over'; return; }
  if (!cur.length) { hint.textContent = 'No cards'; return; }

  const drawnUid = st.drawnUid;
  const playable = playableUids();

  let hintText = st.challenge
    ? ((st.isLocal || st.you === st.challenge.target)
        ? 'Draw-wild played! Use the buttons above to accept or challenge!'
        : 'Waiting for the draw-wild decision…')
    : my
      ? (drawnUid
          ? 'You drew a matching card — play it (or Pass)'
          : playable.size
            ? 'Tap a highlighted card to play it'
            : 'No matching cards — tap Draw!')
      : 'Waiting for your turn…';
  if (st.variant === 'teams') {
    const picker = teamsPickerSeat(st);
    const meId = st.isLocal ? picker : st.you;
    if (st.setupPass) hintText = (st.setupPass.remaining || []).includes(meId) ? 'Setup pass — tap a card to secretly pass to your partner!' : 'You passed — waiting for everyone else…';
    else if (st.exchange) hintText = st.exchange.turn === meId ? 'Passing Symbol — tap a card to secretly pass to your partner!' : 'Partners are secretly passing cards…';
    else if (st.tagPass) hintText = st.tagPass.from === meId ? 'Tap ' + st.tagPass.left + ' card' + (st.tagPass.left === 1 ? '' : 's') + ' to pass to your partner (you keep the larger half).' : st.tagPass.to === meId ? 'Your partner is passing you cards…' : 'Partner pass in progress…';
    else if (st.teamPlay && st.teamPlay.partner === meId) hintText = 'Wild Team Play jumped to you — play a card if you can!';
    else if (my && drawnUid) hintText = 'You drew — play it or Pass';
    else if (my) hintText = 'Play any matching card — your partner sits opposite (same team colour)';
  }
  if (st.variant === 'dos' || st.variant === 'dos2') {
    const dumpMe = !!st.dosDump && (st.isLocal || st.dosDump.seat === st.you);
    const dtD = st.variant === 'dos' ? st.dosTurn : st.dos2Turn;
    if (dumpMe) hintText = st.dosDump.forced ? 'No match! Tap a card to add face-up to the Center Row.' : 'Colour Match Bonus! Tap ' + st.dosDump.left + ' card' + (st.dosDump.left === 1 ? '' : 's') + ' to add to the Center Row.';
    else if (my) {
      const mustUnmet = st.variant === 'dos2' && dtD && dtD.must && (st.isLocal || dtD.must.seat === st.you) && dtD.plays < 2;
      if (mustUnmet) hintText = 'Wild Play Two! Play at least 2 cards this turn!';
      else if (S.dosSel.length) hintText = st.variant === 'dos' ? 'Now tap a glowing row card!' : 'Now tap a glowing pile!';
      else if (st.variant === 'dos') hintText = dtD && dtD.matchedAny ? 'Keep matching — or tap Done' : dtD && dtD.hasDrawn ? 'Match any cards you can — or tap Done' : 'Tap a card (or two that add up), then tap a row card!';
      else hintText = dtD && dtD.hasDrawn && dtD.plays === 0 ? 'Play the card you drew — tap it and a pile, or tap Done' : dtD && dtD.plays > 0 ? 'Keep playing — or tap Done' : 'Tap a card (or two that add up), then tap a pile!';
    }
  }
  if (st.variant === 'flex' && my) {
    const pow = flexMyPower(st);
    if (st.target) hintText = 'Tap a player above to target them!';
    else if (drawnUid) hintText = 'Play the card you drew — or Pass';
    else hintText = pow === 'green'
      ? 'Power Card GREEN — striped cards can be FLEXED for their stronger side!'
      : 'Power Card red — recharge it: play a ⇄ flip-icon number, a Wild All Flip, or wait until everyone is red.';
  }
  if (st.variant === 'allwild' && my) {
    if (st.swap) hintText = 'Wild Forced Swap! Tap a player above to swap hands.';
    else if (st.target) hintText = 'Targeted Draw Two! Tap a player above to give them 2 cards.';
    else if (drawnUid) hintText = 'Play the card you drew — or Pass';
    else hintText = 'Every card is wild — play any card, or draw!';
  }
  if (st.variant === 'nomercy' && my) {
    if (st.stack) hintText = 'Stack a Draw card of +' + st.stack.lastValue + ' or higher — or tap Draw to take +' + st.stack.amount + '!';
    else if (st.swap) hintText = 'You played a 7 — tap a player above to swap hands!';
    else if (st.roulette) hintText = 'Color Roulette! Choose a colour above.';
    else if (drawnUid) hintText = 'You must play the card you drew!';
    else if (playable.size) hintText = 'Tap a highlighted card to play it';
    else hintText = 'No matching cards — tap Draw to keep drawing until you can play!';
  }
  if (st.variant === 'attack') {
    const atk = st.attack;
    if (atk && atk.phase === 'hit') {
      const mine = st.isLocal || st.you === atk.target;
      hintText = atk.starter
        ? 'First card is a HIT! Mash the launcher — ' + atk.pressesLeft + ' press' + (atk.pressesLeft === 1 ? '' : 'es') + ' to go!'
        : mine
          ? (playable.size ? 'Deflect with a glowing Hit card — or press the launcher!' : 'No Hit cards to deflect — press the launcher!')
          : 'Someone is taking a Hit… watch out, it may deflect your way!';
    } else if (atk && atk.phase === 'pick') {
      hintText = (st.isLocal || st.you === atk.byId) ? 'Tap a player above to unleash Attack-Attack on them!' : 'Choosing an Attack-Attack victim…';
    } else if (my) {
      hintText = playable.size ? 'Tap a glowing card — or hit the launcher instead!' : 'Nothing matches — HIT THE LAUNCHER!';
    }
  }
  if (st.variant === 'spin' || st.variant === 'spin2') {
    const sp = st.spin;
    if (sp && sp.shout) hintText = 'SHOUT ' + sp.shout.label + ' — tap SHOUT below, first one wins!';
    else if (sp && sp.choiceType === 'shoutDiscard') hintText = (st.isLocal || sp.choiceSeat === st.you) ? 'You won the shout! Tap a card to discard it.' : 'The shout winner is choosing a card to discard…';
    else if (sp && sp.tour) hintText = ((st.isLocal || st.you === sp.tour.current) ? 'World Tour — tap a player above to trade hands!' : 'World Tour in progress…');
    else if (sp && sp.choiceType) hintText = ((st.isLocal || sp.choiceSeat === st.you) ? 'Make your wheel choice below!' : 'Wheel choice in progress…');
    else if (my) hintText = drawnUid ? 'You drew — play the drawn card or pass' : (st.variant === 'spin2' && sp && sp.x2 ? '2x is ON — play TWO cards this turn!' : playable.size ? 'Tap a glowing card to play it' : 'No matching cards — tap Draw!');
  }
  hint.innerHTML = `${iconSVG(my ? (drawnUid ? 'cards' : 'zap') : 'info', 15)}<span>${hintText}</span>`;

  for (const c of cur) {
    const el = document.createElement('div');
    el.className = 'hcard ' + (c.color ? 'c-' + c.color : 'c-wild') + (st.variant === 'allwild' ? ' awc' + (c.value !== 'W' ? ' aw-act' : '') : '');
    el.dataset.uid = c.uid;
    el.innerHTML = cardInner(c, 'u-corner');
    if (!prevUids.has(c.uid)) el.classList.add('just-drawn');
    const canPlay = playable.has(c.uid);
    const passMode = teamsAmPicker(st) || dosAmPicker(st);
    if (canPlay || passMode) el.classList.add('playable');
    if ((st.variant === 'dos' || st.variant === 'dos2') && S.dosSel.includes(c.uid)) el.classList.add('dos-selected');
    if (!my && !canPlay) el.classList.add('locked');
    el.onclick = () => {
      if (passMode) {
        Snd.click();
        wsSend({ t: 'passCard', uid: c.uid, as: st.isLocal ? (teamsPickerSeat(st) || dosPickerSeat(st)) : undefined });
        return;
      }
      if (st.variant === 'dos' || st.variant === 'dos2') { dosCardClick(st, c); return; }
      if (st.variant === 'attack' && st.attack && st.attack.phase === 'hit' && !st.attack.starter && (st.isLocal || st.attack.target === st.you)) {
        if (!canPlay) { toast('Only a Hit card can deflect — or press the launcher!', true); Snd.error(); return; }
        Snd.click();
        if (c.color === null) { S.pendingWild = c.uid; buildColorButtons(); $('#colorModal').classList.remove('hidden'); return; }
        wsSend({ t: 'playCard', uid: c.uid, as: st.isLocal ? st.attack.target : undefined });
        try { animatePlayToDiscard(el); } catch (e) { /* animation must never block gameplay */ }
        return;
      }
      if ((st.variant === 'spin' || st.variant === 'spin2') && st.spin && st.spin.choiceType === 'shoutDiscard' && (st.isLocal || st.spin.choiceSeat === st.you)) {
        Snd.click();
        wsSend({ t: 'spinChoice', uid: c.uid, as: st.isLocal ? st.spin.choiceSeat : undefined });
        return;
      }
      if (!my) { toast('Wait for your turn.', true); Snd.error(); return; }
      if (!canPlay) { toast('That card does not match.', true); Snd.error(); return; }
      Snd.click();
      // Flex: choose regular or flex side first (wilds still pick a colour after)
      if (st.variant === 'flex' && (c.flex || c.flexColor) && flexMyPower(st) === 'green') {
        openFlexChoice(c, el);
        return;
      }
      if (c.color === null) {
        if (st.variant === 'allwild') {
          wsSend({ t: 'playCard', uid: c.uid, as: st.isLocal ? st.turn : undefined });
          try { animatePlayToDiscard(el); } catch (e) { /* animation must never block gameplay */ }
          return;
        }
        if (st.variant === 'nomercy' && c.value === 'WCR') {
          // Color Roulette: the next player picks the colour — play right away
          wsSend({ t: 'playCard', uid: c.uid, as: st.isLocal ? st.turn : undefined });
          try { animatePlayToDiscard(el); } catch (e) { /* animation must never block gameplay */ }
          return;
        }
        // wild — ask for color FIRST (must pick to complete the play)
        S.pendingWild = c.uid;
        buildColorButtons();
        $('#colorModal').classList.remove('hidden');
        return;
      }
      // send the move immediately — animation is purely visual
      wsSend({ t: 'playCard', uid: c.uid, as: st.isLocal ? st.turn : undefined });
      try { animatePlayToDiscard(el); } catch (e) { /* animation must never block gameplay */ }
    };
    hand.appendChild(el);
  }

  // pass button after drawing
  if (drawnUid && my && st.variant !== 'nomercy' && st.variant !== 'dos' && st.variant !== 'dos2') {
    const p = document.createElement('button');
    p.className = 'ghost pass-btn';
    p.textContent = 'Pass';
    p.onclick = () => wsSend({ t: 'pass', as: st.isLocal ? st.turn : undefined });
    hand.appendChild(p);
  }
}

/* ---------- feed / panel / winner ---------- */

function renderChallenge() {
  const bar = $('#challengeBar');
  const st = S.st;
  const ch = st.challenge;
  const show = !!ch && st.phase === 'playing' && (st.isLocal || st.you === ch.target);
  bar.classList.toggle('hidden', !show);
  if (!show || !ch) return;
  const byS = (st.unoSeats || []).find(s => s.id === ch.by);
  const names = { W4: 'Wild Draw Four', W2: 'Wild Draw Two', WDC: 'Wild Draw Color', FW4: 'Flex Wild Draw Four' };
  const accepts = { W4: 'Draw 4 cards', W2: 'Draw 2 cards', WDC: 'Draw cards', FW4: 'Draw 4 cards' };
  const cardName = names[ch.kind] || 'Wild Draw Four';
  $('#challengeText').textContent = (byS ? byS.name : 'Someone') + ' played ' + cardName + '! ' + (accepts[ch.kind] || 'Draw 4 cards') + ', or challenge their hand?';
  $('#btnAcceptDraw').textContent = accepts[ch.kind] || 'Draw 4 cards';
}

function renderFeed() {
  const feed = $('#feedStrip');
  // The move log lives in the side panel's "Moves" tab; the board strip was
  // removed so the log no longer duplicates below the hand cards.
  if (!feed) return;
  feed.innerHTML = '';
  for (const l of (S.st.log || []).slice(-5)) {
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
    for (const s of (S.st.unoSeats || [])) {
      const row = document.createElement('div');
      row.className = 'prow';
      row.innerHTML = `<span class="avatar" style="background:${seatColor(S.st.unoSeats.indexOf(s))};color:#fff">${esc(s.name.slice(0, 2).toUpperCase())}</span>
        <span class="pinfo"><span class="pname">${esc(s.name)} ${S.st.turn === s.id ? `<span class="active-turn-icon">${iconSVG('play',12)}</span>` : ''}</span>
        <span class="pstatus">${s.handCount === 1 ? 'UNO! — 1 card left' : s.handCount + ' cards'}${st.scores ? ' · ' + (st.scores[s.id] || 0) + ' pts' : ''}</span></span>`;
      body.appendChild(row);
    }
    window.SeatTools?.mount(body, 'uno', S.st, wsSend);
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
  if (S.passLock) hidePass();
  ov.classList.remove('hidden');
  const w = st.unoSeats[st.winner];
  const name = w ? w.name : 'Player';
  const matchOver = !!st.matchWinner;
  $('#winTitle').textContent = matchOver ? name + ' wins the match!' : name + ' wins!';
  $('#winTitle').style.color = seatColor(st.winner);
  const scoreLine = (st.unoSeats || []).map(s => esc(s.name) + ' ' + (st.scores && st.scores[s.id] != null ? st.scores[s.id] : 0)).join(' · ');
  const targetPts = st.variant === 'nomercy' ? 1000 : 500;
  const emptied = !w || !w.handCount;
  const koNote = st.knockouts ? ' (incl. ' + (250 * st.knockouts) + ' pts knockout bonus)' : '';
  $('#winSub').textContent = matchOver
    ? 'First to ' + targetPts + ' points! Final scores — ' + scoreLine
    : (emptied ? name + ' emptied their hand' : name + ' is the last player standing') + (st.roundPoints != null ? ' and scored ' + st.roundPoints + ' points' + koNote : '') + '! Scores — ' + scoreLine;
  const isHost = st.you === st.hostId;
  const rematch = $('#btnRematch');
  rematch.classList.toggle('hidden', !isHost || matchOver);
  rematch.onclick = () => { ov.classList.add('hidden'); wsSend({ t: 'rematch' }); };
  $('#winClose').onclick = () => {
    ov.classList.add('hidden');
    bar.classList.remove('hidden');
    bar.innerHTML = `<span class="winner-mini">${iconSVG('trophy',15)} ${esc(name)} wins!</span>
      <span class="go-btns">
        <button id="goReopen" class="ghost small">${iconSVG('trophy', 14)}&nbsp;View result</button>
        ${(isHost && !matchOver) ? '<button id="goRematch" class="primary small">' + iconSVG('refresh', 14) + '&nbsp;Play again</button>' : ''}
      </span>`;
    $('#goReopen').onclick = () => { bar.classList.add('hidden'); ov.classList.remove('hidden'); };
    const gr = $('#goRematch');
    if (gr) gr.onclick = () => wsSend({ t: 'rematch' });
  };
}

/* ---------------- misc ---------------- */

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
  const colors = ['#e63946', '#f4a300', '#2a9d4c', '#2f6fdb', '#f6c453', '#c084fc'];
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

/* ---------------- mini board art (first page) ---------------- */

function buildMini() {
  const board = $('#miniBoard');
  if (!board) return;
  // a few stacked uno cards
  const cards = [
    { c: 'R', v: '7' }, { c: 'Y', v: 'S' }, { c: 'G', v: '+2' }, { c: 'B', v: '3' }, { c: null, v: 'W' },
  ];
  for (const cd of cards) {
    const el = document.createElement('div');
    el.className = 'mini-card ' + (cd.c ? 'mc-' + cd.c : 'mc-wild');
    el.innerHTML = `<span>${cd.v}</span>`;
    board.appendChild(el);
  }
}

/* ---------------- wire up ---------------- */

/* ---------------- official rules (Mattel instruction sheets) ---------------- */

const RULES = {
  classic: {
    title: 'UNO Classic — Official Rules',
    html: `
      <h3>Players and deck</h3>
      <p>2–10 players · 108 cards</p>
      <ul>
        <li>Each colour (red, yellow, green, blue): one <b>0</b>, two each of <b>1–9</b>, and two each of <b>Skip</b>, <b>Reverse</b> and <b>Draw Two</b> (25 cards per colour).</li>
        <li>Plus 4 <b>Wild</b> cards and 4 <b>Wild Draw Four</b> cards.</li>
      </ul>
      <h3>Goal</h3>
      <p>Be the first to empty your hand to win the round and score points. The first player to reach <b>500 points</b> wins the match.</p>
      <h3>Setup and the first card</h3>
      <ul>
        <li>Deal 7 cards to each player. Turn the top card over to start the discard pile.</li>
        <li>The first card has effects: <b>Draw Two</b> — the first player draws 2 and loses their turn. <b>Reverse</b> — play goes the other way and the dealer starts. <b>Skip</b> — the first player is skipped. <b>Wild</b> — the first player chooses the starting colour. <b>Wild Draw Four</b> — it goes back into the deck and another card is turned up.</li>
      </ul>
      <h3>Your turn</h3>
      <ul>
        <li>Play a card that matches the top discard card by <b>colour</b>, <b>number</b> or <b>symbol</b> — or any <b>Wild</b>.</li>
        <li>No match? Draw 1 card. You may play it straight away if it matches.</li>
        <li>You may also <b>choose not to play</b> a card you could play, and draw instead — but then you may play <b>only</b> the card you just drew.</li>
      </ul>
      <h3>Action cards</h3>
      <ul>
        <li><b>Skip</b> — the next player loses their turn.</li>
        <li><b>Reverse</b> — direction of play reverses (with 2 players, it acts like a Skip).</li>
        <li><b>Draw Two</b> — the next player draws 2 cards and loses their turn.</li>
        <li><b>Wild</b> — playable at any time; you choose the colour play continues with.</li>
        <li><b>Wild Draw Four</b> — choose a colour; the next player draws 4 and loses their turn. You may only play it if you have <b>no card matching the current colour</b> (a matching number or symbol in another colour is fine).</li>
      </ul>
      <h3>Challenging a Wild Draw Four</h3>
      <p>Before drawing, the next player may challenge. If you held a card matching the colour in play, you were bluffing — <b>you</b> draw the 4 instead. If you were honest, the challenger draws <b>6</b> (4 + 2 penalty).</p>
      <h3>Calling UNO!</h3>
      <p>When you are down to your last card, shout <b>"UNO!"</b> — in this app, tap the <b>CALL UNO!</b> button before the next player's turn begins. If another player catches you first, you must draw <b>2 cards</b>.</p>
      <h3>Winning a round</h3>
      <ul>
        <li>Playing your last card wins the round — even a Draw Two or Wild Draw Four still forces the next player to draw (those cards count for scoring).</li>
        <li>When the draw pile runs out, the discard pile is reshuffled into a new draw pile.</li>
      </ul>
      <h3>Scoring</h3>
      <p>The round winner scores the value of every card left in opponents' hands:</p>
      <table>
        <tr><td>Number cards</td><td>Face value</td></tr>
        <tr><td>Draw Two, Reverse, Skip</td><td>20 points each</td></tr>
        <tr><td>Wild, Wild Draw Four</td><td>50 points each</td></tr>
      </table>
      <p>First player to <b>500 points</b> wins the match.</p>`,
  },
  flip: {
    title: 'UNO Flip! — Official Rules',
    html: `
      <h3>Players and deck</h3>
      <p>2–10 players · 112 double-sided cards</p>
      <ul>
        <li>Every card has a <b>light side</b> (red, yellow, green, blue) and a <b>dark side</b> (pink, teal, orange, purple).</li>
        <li><b>Light side (72):</b> per colour 1–9 twice, Draw One, Reverse, Skip and Flip twice each, plus 4 Wild and 4 Wild Draw Two.</li>
        <li><b>Dark side (72):</b> per colour 1–9 twice, Draw Five, Reverse, Skip Everyone and Flip twice each, plus 4 Wild and 4 Wild Draw Color.</li>
      </ul>
      <h3>Goal</h3>
      <p>Empty your hand to win the round. First to <b>500 points</b> wins the match.</p>
      <h3>Setup and the first card</h3>
      <ul>
        <li>Deal 7 cards each, light side up. Turn the top card to start the discard pile (light side up).</li>
        <li>First-card effects work like Classic: <b>Skip</b> skips the first player, <b>Reverse</b> sends play the other way from the dealer, <b>Draw One</b> makes the first player draw 1 and lose their turn, <b>Wild</b> means the first player chooses the starting colour. A <b>Flip</b> card or <b>Wild Draw Two</b> turned up first goes back into the deck and another card is turned.</li>
      </ul>
      <h3>Your turn</h3>
      <ul>
        <li>Match the top card by colour, number or symbol (of the side currently up), or play a Wild.</li>
        <li>No match? Draw 1 card — you may play it at once if it matches. You may also choose not to play a playable card and draw instead, but then only the drawn card may be played.</li>
      </ul>
      <h3>Light side cards</h3>
      <ul>
        <li><b>Draw One</b> — next player draws 1 and loses their turn. Playable on its colour or on another Draw One.</li>
        <li><b>Skip</b> and <b>Reverse</b> — as in Classic.</li>
        <li><b>Wild Draw Two</b> — choose a colour; the next player draws 2 and loses their turn. Only legal with no card of the current colour. It can be challenged: if you held a matching-colour card, you draw the 2; otherwise the challenger draws 4.</li>
      </ul>
      <h3>The Flip card</h3>
      <p>Flips the entire game to the other side: the discard pile (the Flip card ends up at the bottom), the draw pile and every player's hand. Play continues in the same direction, matching the new top card's other face. If that face is Wild, the previous colour stays.</p>
      <h3>Dark side cards</h3>
      <ul>
        <li><b>Draw Five</b> — next player draws 5 and loses their turn. Playable on its colour or on another Draw Five.</li>
        <li><b>Skip Everyone</b> — every other player is skipped; you play again.</li>
        <li><b>Wild Draw Color</b> — choose a colour; the next player draws cards one by one until they get that colour (Wild cards do not count), then loses their turn. Only legal with no card of the current colour. It can be challenged: if you held a matching-colour card you draw until the chosen colour instead; if you were honest, the challenger draws until that colour <b>plus 2 more cards</b>.</li>
      </ul>
      <h3>Calling UNO!</h3>
      <p>Down to one card? Tap <b>CALL UNO!</b> before the next player's turn begins, or anyone may catch you and you draw <b>2 cards</b>.</p>
      <h3>Winning and scoring</h3>
      <ul>
        <li>Your last card wins the round — last-card Draw One / Draw Five / Wild Draw Two / Wild Draw Color still force their draws.</li>
        <li>When the draw pile empties, reshuffle the discard pile.</li>
      </ul>
      <p>The winner scores opponents' remaining cards, valued by the side the game ended on:</p>
      <table>
        <tr><td>Number cards</td><td>Face value</td></tr>
        <tr><td>Draw One</td><td>10 points</td></tr>
        <tr><td>Draw Five, Reverse, Skip, Flip</td><td>20 points each</td></tr>
        <tr><td>Skip Everyone</td><td>30 points</td></tr>
        <tr><td>Wild</td><td>40 points</td></tr>
        <tr><td>Wild Draw Two</td><td>50 points</td></tr>
        <tr><td>Wild Draw Color</td><td>60 points</td></tr>
      </table>
      <p>First player to <b>500 points</b> wins the match.</p>`,
  },
  nomercy: {
    title: "UNO Show 'Em No Mercy — Official Rules",
    html: `
      <h3>Players and deck</h3>
      <p>2–6 players · 168 cards</p>
      <ul>
        <li>Per colour (red, yellow, green, blue): 0–9 twice, Skip three times, Reverse three times, <b>Draw Two</b> three times, <b>Draw Four</b> twice, <b>Discard All</b> three times and <b>Skip Everyone</b> twice.</li>
        <li>Wild cards: <b>Wild Reverse Draw Four</b> ×8, <b>Wild Draw 6</b> ×4, <b>Wild Draw 10</b> ×4 and <b>Wild Color Roulette</b> ×8. There is no plain Wild!</li>
      </ul>
      <h3>Goal</h3>
      <p>Empty your hand to win the round — or be the <b>last player standing</b> after everyone else is knocked out. First to <b>1000 points</b> wins the match.</p>
      <h3>Setup</h3>
      <ul>
        <li>Deal 7 cards each. Turn the top card up to start the discard pile; if it is an Action or Wild card, ignore it and turn the next one.</li>
      </ul>
      <h3>Your turn</h3>
      <ul>
        <li>Play one card matching the discard top by colour, number or symbol — Wild cards can always be played.</li>
        <li>No matching card? Keep drawing until you draw one you can play — then you <b>must play that card</b>.</li>
      </ul>
      <h3>Action cards</h3>
      <ul>
        <li><b>Skip</b> — next player loses their turn. <b>Reverse</b> — direction reverses (with 2 players it acts as a Skip). <b>Skip Everyone</b> — you play again.</li>
        <li><b>Draw Two (+2)</b> and <b>Draw Four (+4)</b> — the next player must stack or draw (see Stacking).</li>
        <li><b>Discard All</b> — discard every card in your hand matching this card's colour.</li>
        <li><b>7 — Swap:</b> you MUST swap your whole hand with a player of your choice.</li>
        <li><b>0 — Pass:</b> ALL players pass their hand to the next player in the current direction of play.</li>
      </ul>
      <h3>Stacking (the brutal part)</h3>
      <p>If a Draw card (+2, +4, +6 or +10) is played on you, you may <b>stack</b> by playing a Draw card of <b>equal or higher</b> value (any colour). Your card adds to the pile for the next player — +2 answered by +4 makes a +6 pile, a +6 on top makes +12… Whoever cannot stack draws the <b>whole pile</b> and loses their turn.</p>
      <h3>Wild cards</h3>
      <ul>
        <li><b>Wild Reverse Draw Four</b> — reverse the direction, then the next player in the new direction faces a +4 stack. With 2 players that player is <b>you</b> — stack it back or draw 4!</li>
        <li><b>Wild Draw 6</b> and <b>Wild Draw 10</b> — a stackable +6 / +10; you choose the colour.</li>
        <li><b>Wild Color Roulette</b> — the next player chooses a colour, then draws until they find a card of that colour (Wild cards do not count). Roulette cannot be stacked.</li>
      </ul>
      <h3>The Mercy Rule</h3>
      <p>Ever hold <b>25 or more cards</b>? You are <b>knocked out</b> of the round immediately. Your cards are set aside until the next reshuffle. The round winner earns a <b>+250 point bonus for each player knocked out</b> during the round (knocked-out players' cards do not count for points).</p>
      <h3>Calling UNO!</h3>
      <p>Down to one card? Tap <b>CALL UNO!</b> before the next player's turn begins, or anyone may catch you and you draw <b>2 cards</b>.</p>
      <h3>Winning and scoring</h3>
      <ul>
        <li>Playing your last card wins — but last-card draw effects (and Roulette draws) are still resolved first. A last-card 7 or 0 ends the round before its effect.</li>
        <li>When the draw pile runs out, reshuffle the discard pile (set-aside cards from knocked-out players rejoin too).</li>
      </ul>
      <table>
        <tr><td>Number cards (0–9)</td><td>Face value</td></tr>
        <tr><td>Coloured actions: Skip, Reverse, Draw 2, Draw 4, Discard All, Skip Everyone</td><td>20 points each</td></tr>
        <tr><td>Wild actions: Wild Reverse +4, Wild Draw 6, Wild Draw 10, Wild Color Roulette</td><td>50 points each</td></tr>
        <tr><td>Bonus per player knocked out</td><td>+250 points</td></tr>
      </table>
      <p>First player to <b>1000 points</b> wins the match.</p>`,
  },
  allwild: {
    title: 'UNO All Wild! — Official Rules',
    html: `
      <p><b>Every card is wild.</b> There are no colours and no numbers — you never have to match anything. Just play any card from your hand, any time!</p>
      <h3>The deck (112 cards)</h3>
      <ul>
        <li><b>Wild</b> ×54 — just a wild. No effect, no colour to choose.</li>
        <li><b>Wild Reverse</b> ×14 — reverse the direction of play (with 2 players it acts as a Skip).</li>
        <li><b>Wild Skip</b> ×14 — the next player loses their turn.</li>
        <li><b>Wild Skip Two</b> ×6 — the next two players lose their turns.</li>
        <li><b>Wild Draw Two</b> ×10 — the next player draws 2 cards and loses their turn.</li>
        <li><b>Wild Draw Four</b> ×6 — the next player draws 4 cards and loses their turn. There is no challenge in All Wild!</li>
        <li><b>Wild Targeted Draw Two</b> ×4 — choose any player: they draw 2 cards. They do <b>not</b> lose their turn.</li>
        <li><b>Wild Forced Swap</b> ×4 — you MUST swap your whole hand with a player of your choice. If either of you ends up with one card, that player must remember to call UNO!</li>
      </ul>
      <h3>Setup</h3>
      <ul>
        <li>Deal <b>7 cards</b> to each player (2–10 players). Turn the top card up to start the discard pile — if it is a Wild Action card, ignore its action. The player to the left of the dealer goes first.</li>
      </ul>
      <h3>Your turn</h3>
      <ul>
        <li>Play <b>one card</b> — any card. Its effect (if any) happens straight away.</li>
        <li><b>Voluntary draw:</b> instead of playing, you may draw a card. You must then either play the card you just drew or pass your turn without playing.</li>
      </ul>
      <h3>Calling UNO!</h3>
      <p>Down to one card? Shout <b>UNO!</b> (tap CALL UNO!) before the next player's turn begins, or anyone may catch you and you draw <b>2 cards</b>.</p>
      <h3>Winning and scoring</h3>
      <ul>
        <li>First to empty their hand wins the round. When the draw pile runs out, reshuffle the discard pile.</li>
      </ul>
      <table>
        <tr><td>Wild card</td><td>20 points</td></tr>
        <tr><td>Any Wild Action card (Reverse, Skip, Skip Two, Draw Two, Draw Four, Targeted Draw Two, Forced Swap)</td><td>50 points</td></tr>
      </table>
      <p>First player to <b>500 points</b> wins the match.</p>`,
  },
  flex: {
    title: 'UNO Flex! — Official Rules',
    html: `
      <p><b>Classic UNO with a twist:</b> matching by colour, number or symbol as usual — but Flex cards have a stronger <b>flex side</b>, and your personal <b>Power Card</b> decides whether you may use it.</p>
      <h3>Your Power Card</h3>
      <p>Everyone starts with their Power Card on the green side — you may use flex sides. <b>Using a flex side flips your Power Card to red</b>, and while it is red you cannot flex. It flips back to green when:</p>
      <ul>
        <li><b>every player is red at the same time</b> — then everyone flips back to green together,</li>
        <li>you play a number card with the <b>⇄ flip icon</b> (odd Yellow/Blue and even Red/Green numbers) — your Power Card flips either way,</li>
        <li>someone plays a <b>Wild All Flip</b> — every player flips their Power Card.</li>
      </ul>
      <h3>Flex number cards (two colours)</h3>
      <ul>
        <li>The big centre-oval colour is the <b>regular</b> colour; the colour in the corner stripe is the <b>flex</b> colour. Play it flexed (Power Card green) to match the flex colour — but play then continues on the <b>regular</b> colour, not the flex colour!</li>
      </ul>
      <h3>Flex action cards (striped band)</h3>
      <table>
        <tr><td><b>Flex Skip</b></td><td>Regular: classic Skip. Flex: <b>SKIP EVERYONE</b> — the turn comes straight back to you.</td></tr>
        <tr><td><b>Flex Reverse</b></td><td>Regular: classic Reverse. Flex: <b>Reverse + Skip</b> — flips direction and skips the next player.</td></tr>
        <tr><td><b>Flex Draw Two</b></td><td>Regular: classic Draw Two. Flex: <b>every other player draws 1 card</b> (nobody loses their turn).</td></tr>
      </table>
      <h3>Flex wild cards</h3>
      <ul>
        <li><b>Flex Wild Target Draw 2</b> — Regular: classic Wild. Flex: choose any player to draw 2 cards, then call the colour.</li>
        <li><b>Flex Wild All Draw</b> — Regular: classic Wild. Flex: every other player draws 2 cards, then call the colour.</li>
        <li><b>Flex Wild Draw Four</b> — Regular: classic Wild Draw Four. You may only play it if you hold <b>no card matching the colour</b> in play (Wild cards in your hand also count as a match). The next player draws 4 and loses their turn — or challenges: a bluff means <b>you</b> draw 4; a wrong challenge means they draw 6. Flex side: choose any player to draw 4 — no restrictions, cannot be challenged. Either way, you call the colour.</li>
        <li><b>Wild All Flip</b> — every player flips their Power Card, and you call the colour.</li>
      </ul>
      <h3>Setup and your turn</h3>
      <ul>
        <li>Deal <b>7 cards</b> each. If the first card is an Action card, ignore it and flip the next one. If it is a Wild, the first player chooses the starting colour.</li>
        <li>Play one matching card — or <b>draw instead, even if you have a playable card</b>; then play the drawn card or pass.</li>
      </ul>
      <h3>Calling UNO!</h3>
      <p>Down to one card? Tap <b>CALL UNO!</b> before the next player's turn begins, or anyone may catch you and you draw <b>2 cards</b>.</p>
      <h3>Winning and scoring</h3>
      <table>
        <tr><td>Number cards (1–8)</td><td>Face value</td></tr>
        <tr><td>Action cards (Skip, Reverse, Draw Two, Flex Skip, Flex Reverse, Flex Draw Two)</td><td>20 points each</td></tr>
        <tr><td>Wild cards (Flex Wild Target Draw 2, Flex Wild All Draw, Flex Wild Draw Four, Wild All Flip)</td><td>50 points each</td></tr>
      </table>
      <p>First player to <b>500 points</b> wins the match.</p>`,
  },
  teams: {
    title: 'UNO Teams — Official Rules',
    html: `
      <p><b>Classic UNO played in pairs.</b> You and your partner sit opposite each other and play as a team — but <b>both</b> of you must empty your hands for your team to win the round.</p>
      <h3>Setup</h3>
      <ol>
        <li>Choose partners and sit across from them. Deal <b>7 cards</b> each.</li>
        <li>Flip the top card to start the discard pile — if it is an Action card, ignore it and flip the next one.</li>
        <li><b>Everyone secretly passes 1 card to their partner.</b> Try to pass a card your partner can use!</li>
        <li>The player left of the dealer starts.</li>
      </ol>
      <h3>Your turn</h3>
      <ul>
        <li>Play one card matching by colour, number or symbol — or <b>draw instead, even if you have a playable card</b>; then play the drawn card or pass.</li>
        <li>Teammates may talk, but <b>never</b> about the cards in your hand — and nobody may hint what colour to choose on a Wild.</li>
      </ul>
      <h3>Team cards</h3>
      <ul>
        <li><b>Wild Team Play</b> — choose a colour, then play <b>jumps straight to your partner</b>. If they can play a card, play continues from there. If they <b>can't</b> play, <b>you</b> draw 2 cards as a penalty.</li>
        <li><b>Wild Team Draw Four</b> — choose a colour: the next player draws 2 cards and loses their turn, <b>and that player's partner also draws 2</b> (even if they are currently out of the game). No challenge on this card!</li>
        <li><b>Passing Symbol ⇄</b> (some number cards 1–5) — when played, you and your partner each secretly pass 1 card to each other. No hints about which card!</li>
        <li>Draw Two, Skip and Reverse work exactly as in Classic UNO.</li>
      </ul>
      <h3>Going out and tagging back in</h3>
      <ul>
        <li>Empty your hand? Your partner passes you <b>half their hand</b> (rounded down — they keep the larger half) and you keep playing. If your partner has exactly <b>1 card</b>, they pass nothing and you stay out of the game for now.</li>
        <li>While you are out, if your partner draws cards for any reason, they immediately pass you half their cards and you are <b>back in</b>.</li>
        <li>When <b>both partners are out</b>, your team wins the round.</li>
      </ul>
      <h3>Calling UNO!</h3>
      <p>Every time a player is left with exactly 1 card, that player <b>or their partner</b> must call UNO before the next player's turn — otherwise opponents can catch you and you draw <b>2 cards</b>. Tap CALL UNO! (partners can tap it too).</p>
      <h3>Scoring</h3>
      <table>
        <tr><td>Number cards (1–9)</td><td>Face value</td></tr>
        <tr><td>Action cards (Skip, Reverse, Draw Two)</td><td>20 points each</td></tr>
        <tr><td>Wild cards (Wild, Wild Team Play, Wild Team Draw Four)</td><td>50 points each</td></tr>
      </table>
      <p>The winning team scores the cards left in their <b>opponents'</b> hands. First team to <b>500 points</b> wins the match.</p>`,
  },
  dos: {
    title: 'DOS — Official Rules',
    html: `
      <p>The card game from the makers of UNO — but here you match <b>numbers</b>, and you can play <b>two cards that add up</b> to a number in the middle!</p>
      <h3>Setup</h3>
      <ol>
        <li>Deal <b>7 cards</b> to each player.</li>
        <li>Flip <b>2 cards</b> face-up in the middle — this is the <b>Center Row</b>. There are always at least 2 cards in the row, and it can grow.</li>
        <li>The player left of the dealer starts.</li>
      </ol>
      <h3>Your turn — make matches!</h3>
      <ul>
        <li><b>Single Match:</b> play one card with the same number as a Center Row card (any colour).</li>
        <li><b>Double Match:</b> play <b>two cards that add up</b> to a Center Row number — e.g. a 3 and a 4 onto a 7, any colours.</li>
        <li>You may match as many row cards as you can in one turn — but each row card only <b>once</b> per turn. Tap your card(s), then tap the row card.</li>
      </ul>
      <h3>Colour Match Bonuses</h3>
      <ul>
        <li><b>Single Colour Match</b> (right number <i>and</i> right colour): at the end of your turn, add 1 card from your hand face-up to the Center Row.</li>
        <li><b>Double Colour Match</b> (both cards add up <i>and</i> both are the row card's colour): every other player draws 1 card, <b>and</b> you add 1 card to the row at the end of your turn.</li>
        <li>When your turn ends, the cards you matched (and the row cards under them) leave the row, and the row refills to 2 cards from the deck — then your bonus cards go in.</li>
      </ul>
      <h3>Special cards</h3>
      <ul>
        <li><b>Wild DOS</b> — counts as a <b>2 of any colour</b> you choose. Play it alone on a row 2, or in a double match (5 + Wild DOS = 7).</li>
        <li><b>Wild #</b> — counts as <b>any number 1–10</b> in its own colour. On a red 7, a red Wild # makes a Single Colour Match!</li>
        <li>If a Wild DOS is sitting in the Center Row, you choose its colour when you match it — it counts as your card's colour.</li>
      </ul>
      <h3>If you cannot match</h3>
      <p>Draw 1 card. If you can match now, you may. If you still cannot match anything, you must add 1 card from your hand face-up to the Center Row. (You may also draw instead of matching, even if you could match.)</p>
      <h3>Calling DOS!</h3>
      <p>If your turn ends with <b>exactly 2 cards</b>, shout <b>“DOS!”</b> (tap CALL DOS!) before the next player plays — or an opponent can catch you and you draw <b>2 cards</b>.</p>
      <h3>Scoring</h3>
      <table>
        <tr><td>Number cards (1, 3–10)</td><td>Face value</td></tr>
        <tr><td>Wild DOS</td><td>20 points</td></tr>
        <tr><td>Wild #</td><td>40 points</td></tr>
      </table>
      <p>Empty your hand to win the round (any Double Colour Match draws happen first). You score the cards left in everyone else's hands. First to <b>200 points</b> wins the game!</p>`,
  },
  dos2: {
    title: 'DOS Second Edition — Official Rules',
    html: `
      <p>DOS, rebuilt to play like UNO — on <b>two discard piles</b> at once, with action cards and a brand-new Wild Play Two!</p>
      <h3>Setup</h3>
      <ol>
        <li>Deal <b>7 cards</b> to each player.</li>
        <li>Flip the top two cards to start <b>two discard piles</b> — if either is an Action card, flip the next one instead.</li>
        <li>The player left of the dealer starts.</li>
      </ol>
      <h3>Your turn</h3>
      <ul>
        <li>Play <b>as many cards as you like</b>, on either pile (or both in one turn) — tap your card(s), then tap a glowing pile.</li>
        <li>A card matches a pile by <b>colour, number or symbol</b>, just like UNO.</li>
        <li><b>Adding up:</b> two cards of the <b>same colour</b> that add up to a pile's number can be played together (a 3 + a 4 onto a 7). A Wild DOS can fill in as the 2.</li>
        <li>No match? Draw 1 card — you may play the card you drew (alone, or with a partner card that adds up), then your turn ends. You may also draw instead of playing, even if you could match.</li>
        <li>Tap <b>Done</b> when you are finished playing.</li>
      </ul>
      <h3>Action cards stack!</h3>
      <p>If you play several action cards in one turn, <b>all of them hit the next player</b>: e.g. a Draw Two + a Skip makes the next player draw 2 cards and lose their turn; two Draw Twos make them draw 4 and lose their turn.</p>
      <ul>
        <li><b>Draw Two</b> — next player draws 2 and loses their turn.</li>
        <li><b>Skip</b> — next player loses their turn.</li>
        <li><b>Reverse</b> — direction of play flips right away.</li>
        <li><b>Wild DOS</b> — every “2” in this deck is a Wild DOS: a <b>2 of any colour you choose</b>. Play it alone on another Wild DOS, or use it in an adding-up pair.</li>
        <li><b>Wild Play Two</b> — choose a colour. The next player <b>must play at least 2 cards</b> on their turn (a pair that adds up counts as 2) — if they can't, they draw 2 cards (per Wild Play Two played) and lose their turn. Two Wild Play Twos at once means drawing 4!</li>
      </ul>
      <h3>Calling DOS!</h3>
      <p>The moment you are down to <b>2 or fewer cards</b>, call <b>“DOS!”</b> (tap CALL DOS!) before the next player plays — or someone catches you and you draw <b>2 cards</b>.</p>
      <h3>Scoring</h3>
      <table>
        <tr><td>Number cards (1, 3–10)</td><td>Face value</td></tr>
        <tr><td>Skip, Reverse, Draw Two</td><td>20 points each</td></tr>
        <tr><td>Wild DOS, Wild Play Two</td><td>50 points each</td></tr>
      </table>
      <p>Empty your hand to win the round — stacked Draw Two cards are still drawn before scoring. You score the cards left in everyone else's hands. First to <b>500 points</b> wins the game!</p>`,
  },
  attack: {
    title: 'UNO Attack — Official Rules',
    html: `
      <p>The draw pile lives in a motorised <b>launcher</b> — drawing cards means hitting its button and hoping!</p>
      <h3>Your turn</h3>
      <ul>
        <li>Match the top card by <b>colour, number or symbol</b>, as usual.</li>
        <li>Nothing matches? <b>Hit the launcher button once</b> — any number of cards may shoot out (even none!). Launched cards go in your hand but <b>may NOT be played this turn</b>. Your turn ends.</li>
        <li>You may even hit the launcher when you <i>could</i> play — but then your turn is over straight away.</li>
      </ul>
      <h3>Hit cards &amp; the Mega Hit!</h3>
      <ul>
        <li><b>Hit 1 / Hit 2</b> — the next player must hit the launcher that many times. Their turn is spent.</li>
        <li><b>Deflect!</b> A player being hit may instead play ANY Hit card of their own (any colour). The presses pass on and <b>add up</b> — this is a <b>Mega Hit</b> stack. It keeps growing until somebody has no Hit card and must press the whole lot!</li>
        <li><b>Wild Attack-Attack</b> — call a colour, then choose <b>ANY player</b> to be hit twice. Used as a deflection, it adds 2 to the stack and lets you pick the victim!</li>
      </ul>
      <h3>Discard All</h3>
      <p>Play a <b>Discard All</b> and every other card of that colour in your hand flies onto the pile. It can also be played on another Discard All.</p>
      <h3>Calling UNO</h3>
      <p>Down to 1 card? Shout <b>“UNO!”</b> (tap CALL UNO!) — if you're caught without calling, you must <b>hit the launcher twice</b>.</p>
      <h3>Scoring</h3>
      <table>
        <tr><td>Number cards</td><td>Face value</td></tr>
        <tr><td>Reverse / Skip / Hit 1</td><td>20 points</td></tr>
        <tr><td>Discard All</td><td>30 points</td></tr>
        <tr><td>Hit 2</td><td>40 points</td></tr>
        <tr><td>Wild / Wild Attack-Attack</td><td>50 points</td></tr>
      </table>
      <p>Empty your hand to win the round and score everyone else's leftover cards. First to <b>500 points</b> wins the game!</p>`,
  },
  spin: {
    title: 'UNO Spin — Official Rules',
    html: `
      <p>Classic UNO — with a spinning wheel between the deck and the discard pile!</p>
      <h3>Your turn</h3>
      <ul>
        <li>Match <b>colour, number or symbol</b> as usual. No match? Draw 1 card.</li>
        <li>Cards with a <b>⟳ SPIN swirl</b> (numbers 1–5, one copy per colour) play like normal numbers — but <b>the NEXT player must spin the wheel instead of taking their turn!</b></li>
        <li><b>★ STAR cards</b> are the 6s, 7s, 8s and 9s — you need them for the Draw Star segment.</li>
      </ul>
      <h3>The wheel</h3>
      <ul>
        <li><b>Almost UNO!</b> — the spinner discards down to just 2 cards.</li>
        <li><b>Discard Number / Discard Color</b> — name one and shed every matching card.</li>
        <li><b>Draw Star</b> — draw until a Star (6–9) or Wild card appears. Keep them all!</li>
        <li><b>Show Hand</b> — reveal your whole hand to the table. Pure bragging rights.</li>
        <li><b>World Tour</b> — the spinner must trade hands with someone — then <i>that</i> player may trade or keep, and the tour passes on. Nobody visited twice!</li>
        <li><b>SWEET NIBLETS!</b> and <b>UNO SPIN!</b> — everyone shouts! First to yell discards any one card, then play continues after them.</li>
        <li><b>Draw 2</b> — everyone except the spinner draws 2 cards.</li>
      </ul>
      <h3>Wild Draw Four</h3>
      <p>Playable only when you hold <b>no card of the discard colour</b> — and there is <b>no challenge</b> in this edition. The next player draws 4 and loses their turn.</p>
      <h3>Scoring</h3>
      <p>Numbers at face value; Skip/Reverse/Draw Two 20; Wilds 50. First to <b>500 points</b> wins!</p>`,
  },
  spin2: {
    title: 'UNO Spin 2025 — Official Rules',
    html: `
      <p>The 2025 spin on UNO Spin. This time, <b>you</b> spin the wheel when <i>you</i> play a Spin card!</p>
      <h3>Your turn</h3>
      <ul>
        <li>Match <b>colour, number or symbol</b>. No match? Draw 1 card — it may be played straight away.</li>
        <li><b>Spin cards</b> are the swirly ⟳ SPIN numbers 1–5 <b>and all Wild cards</b>. The player who plays one <b>immediately spins the wheel</b>.</li>
      </ul>
      <h3>The 2025 wheel</h3>
      <ul>
        <li><b>Color Draw</b> — the wheel picks a colour; draw until you reveal one. Keep everything!</li>
        <li><b>Wild Color Draw</b> — choose any colour, then draw until you find it.</li>
        <li><b>Color Discard</b> — choose a colour; all your cards of that colour go to the <b>BOTTOM</b> of the discard pile (the top card doesn't change).</li>
        <li><b>Swap Hands</b> — trade your whole hand with any player.</li>
        <li><b>2x</b> — from now on, EVERY player plays <b>two cards</b> per turn — until the wheel spins again!</li>
      </ul>
      <h3>Wild Draw Four &amp; the challenge</h3>
      <p>Playable only when you hold <b>no colour-matching card</b> (Wild cards count as a match!). The next player may accept 4 cards, or <b>challenge</b>: show your hand — had a match? You draw 4 instead. Clean? They draw 6!</p>
      <h3>Scoring</h3>
      <p>Numbers at face value; Skip/Reverse/Draw Two 20; Wilds 50. First to <b>500 points</b> wins!</p>`,
  },

};

function openRules(v) {
  const r = RULES[v] || RULES.classic;
  $('#rulesTitle').textContent = r.title;
  const body = $('#rulesBody');
  body.innerHTML = r.html;
  body.scrollTop = 0;
  $('#rulesModal').classList.remove('hidden');
}
function closeRules() {
  $('#rulesModal').classList.add('hidden');
  Snd.click();
}

const VARIANT_INFO = {
  classic: { desc: 'Classic UNO — match colour and number, shout UNO!', pill: '108 cards' },
  flip: { desc: 'UNO Flip! — play a Flip card and the whole deck turns to the dark side!', pill: '112 cards · 2 sides' },
  nomercy: { desc: "UNO Show 'Em No Mercy — stack huge Draw cards, swap hands on a 7, and don't reach 25 cards!", pill: '168 cards · stacking' },
  allwild: { desc: 'UNO All Wild! — every card is wild: no colours, no matching. Play any card, any time!', pill: '112 cards · all wild' },
  flex: { desc: 'UNO Flex! — flex cards have a stronger side. Your Power Card decides when you may use it!', pill: '104 cards · flex powers' },
  teams: { desc: 'UNO Teams — play in pairs with your partner opposite you. Both hands must empty to win!', pill: '112 cards · teams of 2' },
  dos: { desc: 'DOS — match numbers in the Center Row, or play two cards that add up to them!', pill: '108 cards · centre row' },
  dos2: { desc: 'DOS Second Edition — plays like UNO on two discard piles, with a Wild Play Two twist!', pill: '112 cards · two piles' },
  attack: { desc: 'UNO Attack — the draw pile is a launcher! Hit cards, Mega Hit deflections…', pill: '112 cards · launcher' },
  spin: { desc: 'UNO Spin — Spin cards make the NEXT player spin the wheel. World Tour, shout-offs and more!', pill: '108 cards · wheel' },
  spin2: { desc: 'UNO Spin 2025 — Spin cards make YOU spin right away. Colour draws, hand swaps and 2x turns!', pill: '108 cards · 2025 wheel' },
};

function selectVariant(v) {
  S.variant = v === 'flip' ? 'flip' : v === 'nomercy' ? 'nomercy' : v === 'allwild' ? 'allwild' : v === 'flex' ? 'flex' : v === 'teams' ? 'teams' : v === 'dos' ? 'dos' : v === 'dos2' ? 'dos2' : v === 'attack' ? 'attack' : v === 'spin' ? 'spin' : v === 'spin2' ? 'spin2' : 'classic';
  const info = VARIANT_INFO[S.variant];
  document.querySelectorAll('#variantGrid .variant-card').forEach(c => {
    c.classList.toggle('on', c.dataset.variant === S.variant);
  });
  const desc = $('#variantDesc');
  if (desc) desc.textContent = info.desc;
  const rn = $('#rulesVariantName');
  if (rn) rn.textContent = { classic: 'Classic', flip: 'Flip!', nomercy: 'No Mercy', allwild: 'All Wild!', flex: 'Flex!', teams: 'Teams', dos: 'DOS', dos2: 'DOS Second Edition', attack: 'Attack', spin: 'Spin', spin2: 'Spin 2025' }[S.variant];
  const pill = $('#pillCards');
  const currentVariant = $('#currentVariant');
  if (currentVariant && rn) currentVariant.textContent = rn.textContent;
  if (pill) {
    const txt = pill.childNodes[pill.childNodes.length - 1];
    if (txt && txt.nodeType === 3) txt.textContent = info.pill;
    else pill.appendChild(document.createTextNode(info.pill));
  }
}

function wire() {
  $('#btnBots').onclick = () => { $('#botModal').classList.remove('hidden'); };
  $('#btnFriends').onclick = () => { $('#friendsModal').classList.remove('hidden'); };
  $('#diceName').onclick = () => { $('#modeName').value = guessName(); };
  const vGrid = $('#variantGrid');
  if (vGrid) vGrid.addEventListener('click', e => {
    const card = e.target.closest('[data-variant]');
    if (!card) return;
    if (card.classList.contains('soon')) { toast('Coming soon! Classic, Flip!, No Mercy, All Wild!, Flex, Teams, DOS, DOS Second Edition, Attack and both Spins are ready to play now.'); Snd.click(); return; }
    selectVariant(card.dataset.variant);
    Snd.click();
  });
  $('#btnHome').onclick = leaveToMenu;
  $('#btnRules').onclick = () => { Snd.click(); openRules((S.st && S.st.variant) || S.variant); };
  const grBtn = $('#btnGameRules');
  if (grBtn) grBtn.onclick = () => { Snd.click(); openRules((S.st && S.st.variant) || S.variant); };
  const lbBtn = $('#btnLobbyRules');
  if (lbBtn) lbBtn.onclick = () => { Snd.click(); openRules((S.st && S.st.variant) || S.variant); };
  const homeRulesBtn = $('#btnHomeRules');
  if (homeRulesBtn) homeRulesBtn.onclick = () => { Snd.click(); openRules(S.variant); };
  $('#rulesClose').onclick = closeRules;
  $('#rulesModal').addEventListener('click', e => { if (e.target === $('#rulesModal')) closeRules(); });
  $('#btnCallUno').onclick = () => { Snd.click(); wsSend({ t: 'callUno' }); };
  $('#btnCatchUno').onclick = () => { Snd.click(); wsSend({ t: 'catchUno' }); };
  $('#btnSame').onclick = () => { $('#friendsModal').classList.add('hidden'); buildHsNames(); $('#hotseatModal').classList.remove('hidden'); };
  $('#btnDevices').onclick = () => { $('#friendsModal').classList.add('hidden'); wsSend({ t: 'create', game: 'uno', name: modeName(), token: S.token || makeToken(), options: { variant: S.variant } }); };
  $('#friendsClose').onclick = () => $('#friendsModal').classList.add('hidden');
  $('#hotseatClose').onclick = () => $('#hotseatModal').classList.add('hidden');
  $('#botClose').onclick = () => $('#botModal').classList.add('hidden');
  ['#friendsModal', '#hotseatModal', '#botModal'].forEach(sel => {
    document.querySelector(sel).addEventListener('click', e => {
      if (e.target === document.querySelector(sel)) document.querySelector(sel).classList.add('hidden');
    });
  });
  // color chooser: the x button (or a backdrop tap) closes it WITHOUT playing
  // the Wild, so the player can re-check their hand — tap the Wild again to reopen.
  const closeColorModal = () => {
    S.pendingWild = null;
    S.pendingFlex = null;
    S.dosColorPick = null;
    $('#colorModal').classList.add('hidden');
    Snd.click();
  };
  $('#closeColorModal').onclick = closeColorModal;
  $('#colorModal').addEventListener('click', e => {
    if (e.target === $('#colorModal')) closeColorModal();
  });
  const closeFlexModal = () => { S.flexPick = null; $('#flexModal').classList.add('hidden'); Snd.click(); };
  $('#closeFlexModal').onclick = closeFlexModal;
  $('#flexModal').addEventListener('click', e => { if (e.target === $('#flexModal')) closeFlexModal(); });
  $('#flexRegularBtn').onclick = () => chooseFlexSide(false);
  $('#flexBtn').onclick = () => chooseFlexSide(true);
  $('#colorModal .color-btns').addEventListener('click', e => {
    const b = e.target.closest('.cbtn');
    if (!b) return;
    const color = b.dataset.color;
    const uid = S.pendingWild;
    S.pendingWild = null;
    $('#colorModal').classList.add('hidden');
    if (!uid) return;
    const st = S.st;
    if (uid === '__start') {
      wsSend({ t: 'chooseColor', color, as: st.isLocal ? st.awaitingColor : undefined });
      Snd.click();
      return;
    }
    if (uid === '__roulette') {
      wsSend({ t: 'rouletteColor', color, as: st.isLocal ? st.turn : undefined });
      Snd.click();
      return;
    }
    if (uid === '__dos') {
      const pick = S.dosColorPick;
      S.dosColorPick = null;
      if (pick) wsSend({ t: 'dosMatch', uids: pick.uids, pile: pick.pile, color, as: st.isLocal ? st.turn : undefined });
      Snd.click();
      return;
    }
    wsSend({ t: 'playCard', uid, color, flex: !!S.pendingFlex, as: st.isLocal ? st.turn : undefined });
    S.pendingFlex = null;
    Snd.click();
  });

  const hsRow = $('#hsCountRow');
  S.hsNames = ['Player 1', 'Player 2'];
  S.hsCount = 2;
  for (let n = 2; n <= 6; n++) {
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
  $('#passOk').onclick = () => { hidePass(); Snd.click(); };

  const bcRow = $('#botCountRow');
  for (let n = 1; n <= 5; n++) {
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

  $('#inviteActions').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'copyCode') copyText(S.code || '').then(ok => toast(ok ? 'Room code ' + S.code + ' copied' : ''));
    else if (b.dataset.act === 'copyLink') copyText(cleanLink()).then(ok => toast(ok ? 'Link copied — send it to friends!' : 'Copy failed.'));
  });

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
  $('#btnAcceptDraw').onclick = () => {
    const st = S.st;
    if (st && st.challenge) { Snd.click(); wsSend({ t: 'accept', as: st.isLocal ? st.challenge.target : undefined }); }
  };
  $('#btnChallengeWd4').onclick = () => {
    const st = S.st;
    if (st && st.challenge) { Snd.click(); wsSend({ t: 'challenge', as: st.isLocal ? st.challenge.target : undefined }); }
  };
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
