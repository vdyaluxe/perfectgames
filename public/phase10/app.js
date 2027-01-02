'use strict';
const $ = selector => document.querySelector(selector);
const COLORS = { R: '#e7434d', Y: '#e9b51b', G: '#17824f', B: '#1854a6' };
const COLOR_NAMES = { R: 'Red', Y: 'Yellow', G: 'Green', B: 'Blue' };
const S = {
  ws: null, st: null, token: null, name: '', selected: new Set(), joinRoom: null,
  retries: 0, pending: [], passLock: false, passTo: '', drawUid: null, drawSource: '',
  voiceOn: true, soundOn: true, socialTab: 'chat', speechVoice: null, speechWaitId: 0,
  voiceAudio: new Map(), voiceHoldActive: false, voiceStarting: false,
  voiceRecording: false, voiceSending: false, voiceError: '', voiceStream: null,
  voiceRecorder: null, voiceChunks: [], voiceStartedAt: 0, voiceTimer: null,
  voiceShouldSend: false, voicePlayback: null, handSort: 'number',
  roundRevealKey: null, roundRevealTimers: [], roundRevealReady: false,
};

function send(message) {
  if (S.ws?.readyState === 1) S.ws.send(JSON.stringify(message));
  else S.pending.push(message);
}
function esc(value) { const e = document.createElement('span'); e.textContent = String(value ?? ''); return e.innerHTML; }
function toast(text) { const e = $('#toast'); e.textContent = text; e.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => e.classList.remove('show'), 2400); }
function randomToken() { return Math.random().toString(36).slice(2, 10); }
function name() { return ($('#yourName').value || '').trim() || `Player ${10 + Math.floor(Math.random() * 89)}`; }
function show(view) { ['home', 'lobby', 'game'].forEach(id => $('#' + id).classList.toggle('hidden', id !== view)); }
function modal(html) { $('#modalContent').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }

/* ---------- multiplayer socket ---------- */
function connect() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  S.ws = ws;
  ws.onopen = () => {
    S.retries = 0;
    while (S.pending.length) ws.send(JSON.stringify(S.pending.shift()));
    const query = new URLSearchParams(location.search);
    S.token = query.get('p') || S.token;
    const room = query.get('r');
    if (room && !S.st) { S.joinRoom = room.toUpperCase(); const saved = window.SeatTools?.load('phase10'); if (S.token && saved?.room === S.joinRoom) { S.name = saved.name; send({ t: 'join', room: S.joinRoom, name: S.name, token: S.token }); } else joinDialog(); }
    else if (room && S.st) { S.joinRoom = room.toUpperCase(); send({ t: 'join', room: S.joinRoom, name: S.name, token: S.token }); }
    else if (S.st?.code) send({ t: 'join', room: S.st.code, name: S.name, token: S.token });
  };
  ws.onmessage = event => {
    let message; try { message = JSON.parse(event.data); } catch { return; }
    if (message.t === 'state') handleState(message);
    else if (message.t === 'chat') handleChatUpdate(message.chat || []);
    else if (message.t === 'voiceMessage') handleVoiceMessage(message.message);
    else if (message.t === 'voiceHistory') (message.messages || []).forEach(item => handleVoiceMessage(item, true));
    else if (message.t === 'error') { S.voiceError = message.msg || ''; toast(message.msg || 'That move could not be played.'); updateVoiceUi(); }
    else if (message.t === 'kicked') toast(message.msg || 'You left the room.');
  };
  ws.onclose = () => {
    cancelVoiceRecording();
    if (S.retries < 7) setTimeout(connect, Math.min(900 * Math.pow(1.55, S.retries++), 7000));
  };
}
function handleState(state) {
  const previous = S.st;
  if (previous?.isLocal && state.isLocal && state.phase === 'playing' && state.turn !== previous.turn && (previous.phase === 'playing' || previous.phase === 'roundOver')) {
    S.passLock = true;
    S.passTo = state.seats.find(seat => seat.id === state.turn)?.name || 'the next player';
  }
  if (previous && state.moveNo !== previous.moveNo && state.lastAction) {
    if (state.lastAction.type === 'draw') {
      S.drawUid = state.lastAction.uid;
      S.drawSource = state.lastAction.source || 'deck';
      playEffect('draw');
    } else {
      S.drawUid = null;
      playEffect(state.lastAction.type);
    }
  }
  if (previous && previous.code !== state.code) {
    S.voiceAudio.clear();
    if (S.voicePlayback) { try { S.voicePlayback.pause(); } catch (_) {} S.voicePlayback = null; }
  }
  S.st = state;
  window.SeatTools?.capture('phase10', state);
  if (!state.isLocal) S.name = state.seats.find(seat => seat.id === state.you)?.name || S.name;
  S.token = state.rejoinToken || S.token || randomToken();
  history.replaceState(null, '', location.pathname + '?r=' + state.code + (S.token ? '&p=' + S.token : ''));
  S.selected.clear();
  if (!voiceMessageContext()) cancelVoiceRecording();
  render();
  if (S.passLock) showPassOverlay();
  if (state.phase === 'playing' && (!previous || previous.phase !== 'playing' || previous.turn !== state.turn)) {
    announceTurn(state);
    if (state.yourTurn || state.isLocal) playEffect('turn');
  }
}
function handleChatUpdate(chat) {
  if (!S.st) return;
  const before = S.st.chat || [], latest = chat[chat.length - 1], prior = before[before.length - 1];
  const isNew = latest && (!prior || latest.id !== prior.id || latest.at !== prior.at || latest.text !== prior.text);
  S.st.chat = chat;
  if (isNew) { playEffect('chat'); if (latest.type !== 'voice') announceChat(latest); }
  renderChat();
}
function action(move) { send({ t: 'phase10Action', action: move, as: S.st?.isLocal ? currentSeat()?.id : undefined }); }
function currentSeat() { const state = S.st; return state?.seats.find(seat => seat.id === state.turn) || state?.seats[state.turnIdx] || null; }
/* Display order for the hand, so it can be managed at a glance:
   default 'number' mode arranges the cards in sequence — 1 to 12 from
   left to right (colour breaks ties between equal numbers) — with Skip,
   then Wild, at the far end. The 'color' mode groups each colour
   together (also 1 to 12 within a colour), which suits run-heavy
   phases. Sorting a copy only — state.hand order is left untouched so
   selection uids and the draw animation stay exactly as they were.
   The Sort button in the hand header toggles the two modes. */
function handSortKey(card) {
  const colorOrder = { R: 0, Y: 1, G: 2, B: 3 };
  if (card.type === 'skip') return [1, 0, 0];
  if (card.type === 'wild') return [2, 0, 0];
  if (S.handSort === 'color') return [0, colorOrder[card.color] ?? 9, card.value ?? 99];
  return [0, card.value ?? 99, colorOrder[card.color] ?? 9];
}
function renderSortButton() {
  const button = $('#sortHand');
  if (!button) return;
  const byColor = S.handSort === 'color';
  button.textContent = byColor ? 'Sort: Colour' : 'Sort: 1→12';
  button.setAttribute('aria-pressed', String(byColor));
  button.title = byColor ? 'Hand grouped by colour — tap to arrange in number sequence (1 to 12)' : 'Hand arranged in number sequence 1 to 12 — tap to group by colour';
  button.setAttribute('aria-label', button.title);
}

function sortedHand() {
  return currentHand().slice().sort((a, b) => {
    const ka = handSortKey(a), kb = handSortKey(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return 0;
  });
}

function currentHand() {
  const state = S.st;
  if (!state || S.passLock) return [];
  if (state.isLocal) return state.localHands?.[state.turn] || [];
  return state.hand || [];
}
function updateActionButtons() {
  const state = S.st;
  if (!state) return;
  const active = state.phase === 'playing' && (state.isLocal || state.turn === state.you) && !S.passLock;
  const phaseNo = Math.min(10, (currentSeat()?.phaseIndex || 0) + 1);
  const required = state.phaseDefs?.[phaseNo - 1]?.cards || 0;
  const selectedCount = S.selected.size;
  const showLay = active && state.hasDrawn && !state.laidThisRound && required > 0 && selectedCount === required;
  const showDiscard = active && state.hasDrawn && selectedCount === 1;
  const showHit = showDiscard && state.laidThisRound;
  $('#layPhase').classList.toggle('hidden', !showLay);
  $('#layPhase').disabled = !showLay;
  $('#layPhase').title = `Lay your selected Phase ${phaseNo}`;
  $('#discardSelected').classList.toggle('hidden', !showDiscard);
  $('#hitSelected').classList.toggle('hidden', !showHit);
  $('#handTools').classList.toggle('hidden', !showDiscard);
  let prompt = '';
  const compact = window.matchMedia?.('(max-width: 620px)').matches;
  if (active) {
    if (!state.hasDrawn) prompt = selectedCount ? (compact ? 'Draw 1 first' : 'Draw 1 card to play') : (compact ? 'Your turn · draw 1' : 'Your turn · draw 1 card');
    else if (state.laidThisRound) {
      if (!showHit) prompt = selectedCount ? (compact ? 'Select 1 card' : 'Select one card to hit or discard') : (compact ? 'Your turn · pick a card' : 'Your turn · select a card to hit or discard');
    } else if (!showLay) prompt = selectedCount ? (compact ? `${selectedCount}/${required} selected` : `Select ${required} cards · ${selectedCount} selected`) : (compact ? `Your turn · choose ${required}` : `Your turn · select ${required} cards for Phase ${phaseNo}`);
  }
  $('#handPrompt').textContent = prompt;
  $('#handPrompt').classList.toggle('hidden', !prompt);
}


/* ---------- card faces: classic white Phase 10-style number cards ---------- */
function cardHTML(card, extraClass = '') {
  const color = card.type === 'number' ? (COLORS[card.color] || '#1854a6') : card.type === 'skip' ? '#26324b' : '#fff';
  const kind = card.type === 'number' ? `number-card value-${card.value}` : card.type === 'wild' ? 'card-wild' : 'card-skip';
  let content;
  if (card.type === 'number') {
    content = `<span class="corner tl">${card.value}</span><strong>${card.value}</strong><span class="corner br">${card.value}</span>`;
  } else if (card.type === 'wild') {
    content = '<span class="corner tl wild-corner">WILD</span><strong>WILD</strong><span class="corner br wild-corner">WILD</span><i class="wild-stripe stripe-tl" aria-hidden="true"></i><i class="wild-stripe stripe-br" aria-hidden="true"></i><i class="wild-star star-a" aria-hidden="true">✦</i><i class="wild-star star-b" aria-hidden="true">✦</i>';
  } else {
    content = '<span class="corner tl">⊘</span><strong>⊘</strong><span class="skip-word">SKIP</span><span class="corner br">⊘</span>';
  }
  const hint = card.type === 'number' ? `${COLOR_NAMES[card.color]} ${card.value}` : card.type === 'wild' ? 'Wild card' : 'Skip card';
  const source = extraClass.includes('from-discard') ? 'discard' : 'deck';
  return `<div class="phase-card ${kind} ${extraClass}" data-uid="${esc(card.uid)}" data-value="${card.value ?? ''}" data-source="${source}" style="--card-color:${color}" title="${hint}">${content}</div>`;
}

/* ---------- shared state + screen rendering ---------- */
function render() {
  if (!S.st) return;
  const state = S.st;
  show(state.phase === 'lobby' ? 'lobby' : 'game');
  $('#shareBtn').classList.toggle('hidden', state.phase === 'lobby' && state.isLocal || state.isLocal);
  renderLobby();
  if (state.phase !== 'lobby') renderGame();
  renderHeader();
}
function renderHeader() {
  $('#soundToggle').setAttribute('aria-pressed', String(S.soundOn));
  $('#soundToggle').innerHTML = `${S.soundOn ? '🔊' : '🔇'} <span>Sound</span>`;
  $('#voiceToggle').setAttribute('aria-pressed', String(S.voiceOn));
  $('#voiceToggle').innerHTML = `${S.voiceOn ? '🗣' : '🔕'} <span>Voice</span>`;
  $('#soundToggle').innerHTML = window.iconSVG ? window.iconSVG(S.soundOn ? 'sound' : 'mute', 20) : (S.soundOn ? '🔊' : '🔇');
  $('#soundToggle').setAttribute('aria-label', S.soundOn ? 'Mute sound effects' : 'Enable sound effects');
  $('#soundToggle').title = S.soundOn ? 'Sound effects on' : 'Sound effects off';
  $('#voiceToggle').innerHTML = window.iconSVG ? window.iconSVG(S.voiceOn ? 'voice' : 'voiceOff', 20) : (S.voiceOn ? '🗣' : '🔕');
  $('#voiceToggle').setAttribute('aria-pressed', String(S.voiceOn));
  $('#voiceToggle').setAttribute('aria-label', S.voiceOn ? 'Turn voice announcements off' : 'Turn voice announcements on');
  $('#voiceToggle').title = S.voiceOn ? 'Voice announcements on' : 'Voice announcements off';
}
function renderLobby() {
  const state = S.st;
  if (!state) return;
  $('#roomCode').textContent = state.code;
  $('#count').textContent = `${state.seats.length}/6`;
  $('#shareLink').innerHTML = state.isLocal ? 'Same-device table · pass the screen between turns.' : `<span class="share-label">Invite link</span><b>${esc(location.origin + '/phase10?r=' + state.code)}</b>`;
  $('#copyInvite')?.classList.toggle('hidden', !!state.isLocal);
  const AV_COLORS = ['#f8c76a', '#73e0bd', '#7cc7ff', '#f78fb3', '#b79cff', '#ffd166'];
  const initials = name => String(name || '?').replace(/\([^)]*\)/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const seatRow = (seat, index) => {
    const pill = seat.id === state.hostId ? '<span class="status-pill st-host">Host</span>' : seat.connected === false ? '<span class="status-pill st-off">Offline</span>' : seat.isBot ? '<span class="status-pill st-bot">Bot</span>' : '<span class="status-pill st-ready">Ready</span>';
    const sub = seat.id === state.you && !state.isLocal ? 'You' : seat.isBot ? 'Bot player' : 'Player';
    return `<div class="player-row"><span class="avatar" style="--av:${AV_COLORS[index % AV_COLORS.length]}">${esc(initials(seat.name))}</span><span class="player-meta"><b>${esc(seat.name)}</b><small>${sub}</small></span>${pill}</div>`;
  };
  const emptyRow = `<div class="player-row empty"><span class="avatar empty">+</span><span class="player-meta"><b>Open seat</b><small>Share the code to fill it</small></span></div>`;
  $('#players').innerHTML = state.seats.map(seatRow).join('') + emptyRow.repeat(Math.max(0, 6 - state.seats.length));
  const subEl = $('#playersSub'); if (subEl) subEl.textContent = state.seats.length < 2 ? 'Waiting for one more player…' : 'Table is ready — deal when you are!';
  const hintEl = $('#startHint'); if (hintEl) hintEl.textContent = state.seats.length < 2 ? 'Add one more player to start the game.' : 'Everyone is here — tap Start game.';
  $('#addBot').classList.toggle('hidden', state.you !== state.hostId);
  $('#start').classList.toggle('hidden', state.you !== state.hostId);
  $('#start').disabled = state.seats.length < 2;
}
function renderGame() {
  const state = S.st, activeSeat = currentSeat();
  $('#round').textContent = state.round;
  $('#deckCount').textContent = state.deckCount;
  $('#deckLeft').textContent = `${state.deckCount} in deck`;
  $('#playersBoard').innerHTML = state.seats.map(seat => `<div class="seat ${seat.id === state.turn && state.phase === 'playing' ? 'active' : ''}"><div class="seat-top"><span>${esc(seat.name)}${seat.id === state.you ? ' · You' : ''}</span><span>${seat.handCount} 🂠</span></div><div class="seat-meta"><span>Phase ${Math.min(10, seat.phaseNo)}</span><span>${seat.score} pts total</span></div><div class="progress"><i style="width:${Math.min(100, (seat.phaseIndex || 0) * 10)}%"></i></div><div class="seat-meta"><span>${seat.laidThisRound ? 'Phase laid ✓' : 'Working on phase'}</span><span>Round +${seat.roundScore || 0}</span></div></div>`).join('');
  const me = state.isLocal ? activeSeat : state.seats.find(seat => seat.id === state.you);
  const canAct = state.phase === 'playing' && (state.isLocal || state.turn === state.you) && !S.passLock;
  const hand = sortedHand();
  const phaseNo = Math.min(10, (me?.phaseIndex || 0) + 1), phase = state.phaseDefs?.[phaseNo - 1];
  $('#phaseTitle').textContent = `Phase ${phaseNo} · ${phase?.name || ''}`;
  $('#phaseHint').textContent = me?.laidThisRound ? 'Phase down! Shed cards by adding matching cards to laid groups.' : `Find ${phase?.cards || ''} cards that make this phase, then lay them together.`;
  $('#phaseTrack').innerHTML = Array.from({ length: 10 }, (_, i) => `<span class="phase-dot ${i < (me?.phaseIndex || 0) ? 'done' : i === (me?.phaseIndex || 0) ? 'current' : ''}" title="Phase ${i + 1}"></span>`).join('');
  $('#handCount').textContent = S.passLock ? '—' : hand.length;
  renderSortButton();
  $('#hand').innerHTML = S.passLock ? '<p class="muted" style="margin:auto">Cards hidden until the next player is ready.</p>' : hand.map(card => cardHTML(card, `hand-card${card.uid === S.drawUid ? ` drawn-card ${S.drawSource === 'discard' ? 'from-discard' : 'from-deck'}` : ''}`)).join('');
  $('#hand').querySelectorAll('[data-uid]').forEach(element => {
    const uid = element.dataset.uid;
    element.classList.toggle('selected', S.selected.has(uid));
    element.onclick = canAct ? () => {
      if (S.selected.has(uid)) S.selected.delete(uid); else S.selected.add(uid);
      element.classList.toggle('selected', S.selected.has(uid));
      updateActionButtons();
    } : null;
  });
  const top = state.discardTop;
  const viewerSeatId = state.isLocal ? activeSeat?.id : state.you;
  const discardBlocked = !!(top?.type === 'skip' && state.discardLockedFor === viewerSeatId);
  $('#drawDiscard').innerHTML = top ? cardHTML(top, 'discard-face') : '';
  $('#drawDiscard').classList.toggle('blocked', discardBlocked);
  $('#drawDiscard').title = discardBlocked ? 'The next player cannot pick up this Skip card.' : top ? 'Draw the top discard' : 'No discard card available';
  $('#discardHint').textContent = discardBlocked ? 'Skip card locked for you — draw from the deck' : top?.type === 'skip' ? 'Skip · next player cannot take it' : 'Or take the discard';
  $('#drawDeck').disabled = !canAct || state.hasDrawn;
  $('#drawDiscard').disabled = !canAct || state.hasDrawn || !top || discardBlocked;
  $('#drawDeck').onclick = () => action({ t: 'draw', source: 'deck' });
  $('#drawDiscard').onclick = () => action({ t: 'draw', source: 'discard' });
  updateActionButtons();
  renderLaid(state);
  $('#feed').innerHTML = (state.log || []).slice(-6).reverse().map(item => `<span class="feed-item ${item.n === state.moveNo ? 'hot' : ''}">${esc(item.text)}</span>`).join('');
  renderRoundOver();
  renderChat();
  renderSocialTabs();
}
function renderSocialTabs(){const st=S.st;if(!st)return;document.querySelectorAll('[data-social-tab]').forEach(button=>{const active=button.dataset.socialTab===S.socialTab;button.classList.toggle('on',active);button.setAttribute('aria-selected',String(active))});$('#phaseSocialChat').classList.toggle('hidden',S.socialTab!=='chat');$('#phaseSocialPlayers').classList.toggle('hidden',S.socialTab!=='players');$('#phaseSocialMoves').classList.toggle('hidden',S.socialTab!=='moves');$('#socialPlayerCount').textContent=`${st.seats.length} seated`;$('#socialPlayersList').innerHTML=st.seats.map(seat=>`<div class="social-player-row ${seat.id===st.turn&&st.phase==='playing'?'active':''}"><span class="social-player-avatar">${esc(seat.name.slice(0,1).toUpperCase())}</span><span class="social-player-info"><b>${esc(seat.name)}${seat.id===st.you?' · You':''}${seat.isBot?' · BOT':''}</b><small>Phase ${Math.min(10,seat.phaseNo)} · ${seat.handCount} cards · ${seat.score} pts</small></span><strong>${seat.id===st.turn&&st.phase==='playing'?'TURN':''}</strong></div>`).join('');window.SeatTools?.mount($('#socialPlayersList'),'phase10',st,send);}
function renderLaid(state){const bySeat=new Map((state.laid||[]).map(player=>[player.seatId,player]));$('#laid').innerHTML=(state.seats||[]).map(seat=>{const player=bySeat.get(seat.id),groups=player?.groups||[],handCount=Math.max(0,Number(seat.handCount)||0),backCount=Math.min(3,handCount);const backs=Array.from({length:backCount},(_,i)=>`<i class="laid-hand-back-card" style="--back-index:${i}" aria-hidden="true"></i>`).join('');return`<article class="laid-player"><header class="laid-player-head"><div><div class="laid-title">${esc(seat.name)} · Phase ${player?.phaseNo||Math.min(10,seat.phaseNo||1)}</div><small>${player?'Phase laid this round':'No phase laid yet'} · ${handCount} cards in hand</small></div><div class="laid-hand-stack" aria-label="${handCount} cards remaining in ${esc(seat.name)}’s hand"><div class="laid-hand-fan">${backs}</div><b>${handCount}</b><small>IN HAND</small></div></header>${groups.length?groups.map((group,index)=>`<div class="laid-group"><div class="laid-group-label">SET ${index+1}<span>Tap to hit this set</span></div><div class="group-row" data-target="${esc(seat.id)}" data-group="${index}" title="Tap this set to hit it">${group.cards.map(card=>cardHTML(card,'mini-card')).join('')}</div></div>`).join(''):'<div class="laid-empty">Waiting for this player to lay a phase.</div>'}</article>`}).join('');$('#laid').querySelectorAll('.group-row').forEach(row=>row.onclick=()=>hit(row.dataset.target,Number(row.dataset.group)))}
function celebrateRoundWinner() {
  playEffect('win');
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#f8c76a', '#ff6b72', '#45c8a5', '#63a9ff', '#c47bff'];
  for (let i = 0; i < 38; i++) {
    const piece = document.createElement('i'); piece.className = 'round-confetti';
    piece.style.left = `${Math.random() * 100}vw`; piece.style.setProperty('--confetti-color', colors[i % colors.length]);
    piece.style.setProperty('--fall-time', `${2.2 + Math.random() * 1.8}s`); piece.style.setProperty('--fall-delay', `${Math.random() * .45}s`);
    piece.style.setProperty('--spin', `${Math.random() * 600 - 300}deg`); document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 4700);
  }
}
function renderRoundOver() {
  const state = S.st, panel = $('#roundOver');
  const finished = ['roundOver', 'over'].includes(state.phase);
  panel.classList.toggle('hidden', !finished);
  if (!finished) { S.roundRevealKey = null; S.roundRevealTimers.forEach(clearTimeout); S.roundRevealTimers = []; panel.classList.remove('dismissed'); $('#reopenRoundResult').classList.add('hidden'); return; }
  const revealKey = `${state.code}:${state.round}:${state.phase}:${state.roundWinnerId}:${state.seats.map(seat => `${seat.id}-${seat.score}-${seat.roundScore}`).join('|')}`;
  if (S.roundRevealKey === revealKey) return;
  S.roundRevealTimers.forEach(clearTimeout); S.roundRevealTimers = []; S.roundRevealReady = false; const celebrate = S.roundRevealKey !== revealKey; S.roundRevealKey = revealKey; if (celebrate) celebrateRoundWinner();
  const roundWinner = state.seats.find(seat => seat.id === state.roundWinnerId);
  const overallWinner = state.winner == null ? null : state.seats[state.winner];
  const scores = state.seats.map((seat, index) => {
    const start = Math.max(0, seat.score - (seat.roundScore || 0));
    return `<article class="score-calc-row waiting" data-score-index="${index}"><div class="calc-player"><b>${esc(seat.name)}</b><span>Phase ${Math.min(10, seat.phaseNo)}</span></div><div class="calc-details"><span>${seat.handCount} cards left</span><span class="round-points">Round +<b data-round-points>0</b></span><span class="total-points">Total <b data-total-points>${start}</b></span></div><div class="calc-meter"><i></i></div></article>`;
  }).join('');
  panel.classList.remove('dismissed');$('#reopenRoundResult').classList.add('hidden');
  panel.innerHTML = `<div class="round-popup-card"><button id="closeRoundPopup" class="round-popup-close" type="button" aria-label="Close round results">×</button><section class="winner-celebration"><div class="celebration-sparkles" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i><i>✧</i><i>✦</i></div><div class="trophy-pop">🏆</div><div class="eyebrow">ROUND ${state.round} WINNER</div><h2 id="roundWinnerTitle">${esc(roundWinner?.name || 'Player')}</h2><p>Went out first — the round ended immediately.</p>${overallWinner ? `<div class="overall-champion">🏅 ${esc(overallWinner.name)} wins Phase 10!</div>` : ''}</section><section class="score-calculation"><div class="calc-heading"><div><small>ROUND POINTS</small><h3>Round score &amp; standings</h3></div><span>Lower score is better</span></div><div class="score-calc-list">${scores}</div></section><div class="round-actions">${state.phase === 'roundOver' ? (state.you === state.hostId ? '<button id="nextRound" class="btn primary" disabled>Calculating scores…</button>' : '<span class="muted">Waiting for the host to begin the next round.</span>') : (state.you === state.hostId ? '<button id="rematch" class="btn primary">Play again</button>' : '<span class="muted">Game complete</span>')}</div></div>`;
  $('#closeRoundPopup').onclick=()=>{panel.classList.add('dismissed');$('#reopenRoundResult').classList.remove('hidden')};$('#reopenRoundResult').onclick=()=>{panel.classList.remove('dismissed');$('#reopenRoundResult').classList.add('hidden')};
  const rows = [...panel.querySelectorAll('.score-calc-row')];
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const duration = reduceMotion ? 0 : 760, stagger = reduceMotion ? 0 : 230;
  const animateRow = (row, index) => new Promise(resolve => {
    const seat = state.seats[Number(row.dataset.scoreIndex)];
    const roundTarget = seat.roundScore || 0, totalStart = Math.max(0, seat.score - roundTarget), totalTarget = seat.score;
    const roundValue = row.querySelector('[data-round-points]'), totalValue = row.querySelector('[data-total-points]'), meter = row.querySelector('.calc-meter i');
    const started = performance.now(); row.classList.add('calculating');
    const tick = now => {
      const t = duration ? Math.min(1, (now - started) / duration) : 1;
      const eased = 1 - Math.pow(1 - t, 3);
      roundValue.textContent = String(Math.round(roundTarget * eased));
      totalValue.textContent = String(Math.round(totalStart + (totalTarget - totalStart) * eased));
      meter.style.width = `${Math.round(100 * eased)}%`;
      if (t < 1) requestAnimationFrame(tick);
      else { row.classList.remove('calculating'); row.classList.add('calculated'); resolve(); }
    };
    requestAnimationFrame(tick);
  });
  const sequence = rows.reduce((promise, row, index) => promise.then(() => new Promise(resolve => {
    const timer = setTimeout(() => animateRow(row, index).then(resolve), index * stagger);
    S.roundRevealTimers.push(timer);
  })), Promise.resolve());
  sequence.then(() => {
    if (S.roundRevealKey !== revealKey) return;
    S.roundRevealReady = true;
    const next = $('#nextRound');
    if (next) { next.disabled = false; next.textContent = 'Next round →'; }
  });
  $('#nextRound')?.addEventListener('click', () => send({ t: 'phase10NextRound' }));
  $('#rematch')?.addEventListener('click', () => send({ t: 'rematch' }));
}
function showRules() {
  const definitions = S.st?.phaseDefs || [
    { name:'Two sets of 3' }, { name:'Set of 3 + run of 4' }, { name:'Set of 4 + run of 4' },
    { name:'Run of 7' }, { name:'Run of 8' }, { name:'Run of 9' }, { name:'Two sets of 4' },
    { name:'7 cards of one color' }, { name:'Set of 5 + set of 2' }, { name:'Set of 5 + set of 3' },
  ];
  const phases = definitions.map((phase, index) => `<li><span class="phase-rule-num">${index + 1}</span><span>${esc(phase.name)}</span></li>`).join('');
  modal(`<div class="rules-scroll"><div class="eyebrow">QUICK REFERENCE</div><h2>How to play Phase 10</h2><p>Be the first player to complete all ten phases. Each round, work on your current phase while trying to empty your hand.</p><h3>The ten phases</h3><ol class="phase-rule-list">${phases}</ol><h3>Your turn</h3><ol><li>Draw one card from the deck or take the top discard.</li><li>You may lay your complete current phase, or—if you have already laid it—add cards to any laid phase.</li><li>Discard one card to end your turn. A Skip discard lets you choose a player to miss their next turn.</li></ol><h3>Special cards</h3><p><b>Wild:</b> use it as any number or color needed for a phase or hit. <b>Skip:</b> discard it face-up and choose a player to skip. The next player cannot pick that Skip card up from the discard pile; they must draw from the deck.</p><h3>Round, phases &amp; scoring</h3><p>The moment a player uses their last card, that player wins the round and play stops. Everyone’s remaining cards are scored immediately: numbers 1–9 are 5 points, 10–12 are 10, Skip is 15, and Wild is 25. The round winner has no leftover-card points. Players who laid their current phase advance to the next phase; others keep working on the same one.</p><p>The first player to complete Phase 10 wins. If multiple players reach it in the same round, the lowest total score wins.</p></div>`);
}
function renderChat() {
  const log = $('#chatLog');
  if (!log || !S.st) return;
  const messages = S.st.chat || [];
  log.innerHTML = messages.length ? '' : '<div class="chat-empty">Say hello to your table. Friendly banter and card-counting welcome.</div>';
  messages.slice(-35).forEach(message => {
    const item = document.createElement('div');
    item.className = `chat-msg${message.name === S.name ? ' mine' : ''}`;
    const time = message.at ? new Date(message.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    if (message.type === 'voice') {
      item.innerHTML = `<span class="who">${esc(message.name)} <span class="when">${time}</span></span><span class="voice-label">🎙 Voice note</span>`;
      const clip = S.voiceAudio.get(message.id);
      if (clip) { const audio = document.createElement('audio'); audio.controls = true; audio.preload = 'none'; audio.src = `data:${clip.mime};base64,${clip.audio}`; audio.setAttribute('aria-label', `Voice message from ${message.name}`); item.appendChild(audio); }
      else { const label = document.createElement('span'); label.className = 'voice-label'; label.textContent = 'Audio loading…'; item.appendChild(label); }
    } else item.innerHTML = `<span class="who">${esc(message.name)} <span class="when">${time}</span></span><span class="text">${esc(message.text)}</span>`;
    log.appendChild(item);
  });
  log.scrollTop = log.scrollHeight;
  updateVoiceUi();
}

/* ---------- selected-card actions ---------- */
function lay() {
  if (!S.st?.hasDrawn) return toast('Draw a card first.');
  if (!S.selected.size) return toast('Select all the cards needed for your phase.');
  action({ t: 'lay', ids: [...S.selected] });
}
function hit(targetId, groupIndex) {
  if (S.selected.size !== 1) return toast('Select exactly one card to hit.');
  action({ t: 'hit', uid: [...S.selected][0], targetId, groupIndex });
}
function discard() {
  if (S.selected.size !== 1) return toast('Select one card to discard.');
  const uid = [...S.selected][0], card = currentHand().find(item => item.uid === uid);
  if (card?.type !== 'skip') return action({ t: 'discard', uid });
  const targets = S.st.seats.filter(seat => seat.id !== currentSeat()?.id);
  modal(`<h2>Choose who to skip</h2><p>That player misses their next turn.</p><div class="choice-list">${targets.map(seat => `<button class="btn ghost" data-skip="${esc(seat.id)}">${esc(seat.name)}</button>`).join('')}</div>`);
  document.querySelectorAll('[data-skip]').forEach(button => button.onclick = () => { closeModal(); action({ t: 'discard', uid, skipTarget: button.dataset.skip }); });
}
function chooseHitGroup() {
  const groups = (S.st.laid || []).flatMap(player => player.groups.map((group, index) => ({ player, index, group })));
  if (!groups.length) return toast('There are no laid phases to hit yet.');
  modal(`<h2>Choose a group to hit</h2><p>Pick the set, run, or color group that fits your card.</p><div class="choice-list">${groups.map((entry, i) => `<button class="btn ghost" data-hit="${i}">${esc(entry.player.name)} · ${entry.group.type === 'run' ? 'Run' : entry.group.type === 'color' ? 'Color' : 'Set'} ${entry.index + 1}</button>`).join('')}</div>`);
  document.querySelectorAll('[data-hit]').forEach(button => button.onclick = () => { const entry = groups[Number(button.dataset.hit)]; closeModal(); hit(entry.player.seatId, entry.index); });
}

/* ---------- online room setup ---------- */
function joinDialog() {
  modal(`<h2>Join room ${esc(S.joinRoom)}</h2><p>Choose the name your friends will see.</p><input id="joinName" maxlength="16" placeholder="Your name" style="width:100%"><button id="joinRoomBtn" class="btn primary" style="width:100%;margin-top:12px">Join table</button>`);
  $('#joinName').value = name();
  const join = () => { S.name = $('#joinName').value.trim() || 'Player'; closeModal(); send({ t: 'join', room: S.joinRoom, name: S.name, token: S.token || randomToken() }); };
  $('#joinRoomBtn').onclick = join;
  $('#joinName').onkeydown = event => { if (event.key === 'Enter') join(); };
}
function openFriends() {
  modal('<h2>Play with friends</h2><p>Choose how your table plays.</p><div class="choice-list"><button id="devices" class="btn ghost">Different devices · create a room</button><button id="same" class="btn ghost">Same device · pass &amp; play</button></div>');
  $('#devices').onclick = () => { closeModal(); send({ t: 'create', game: 'phase10', name: name(), token: randomToken() }); };
  $('#same').onclick = () => {
    modal(`<h2>Pass &amp; play</h2><p>Set up a 2–6 player table on this device.</p><label style="display:block;color:#a7b2ca;font-size:12px;margin:15px 0">Players <select id="localCount" style="display:block;width:100%;margin-top:7px;background:#10182a;border:1px solid #34415b;color:white;border-radius:10px;padding:11px">${[2,3,4,5,6].map(count => `<option value="${count}">${count} players</option>`).join('')}</select></label><div id="names"></div><button id="launchLocal" class="btn primary" style="width:100%">Create table</button>`);
    const createNameInputs = () => { $('#names').innerHTML = Array.from({ length: Number($('#localCount').value) }, (_, index) => `<input class="local-name" maxlength="16" placeholder="Player ${index + 1}" style="width:100%;margin:4px 0">`).join(''); };
    $('#localCount').onchange = createNameInputs; createNameInputs();
    $('#launchLocal').onclick = () => { const names = [...document.querySelectorAll('.local-name')].map((input, index) => input.value.trim() || `Player ${index + 1}`); closeModal(); send({ t: 'localPlay', game: 'phase10', names, token: randomToken() }); };
  };
}

/* ---------- chat, voice notes and spoken announcements ---------- */
function voiceMessageContext() { return !!(S.st && S.st.gameType === 'phase10' && S.st.phase === 'playing' && !S.st.isLocal); }
function recordingSupported() { return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder); }
function voiceStatusText() {
  return S.voiceError || (S.voiceStarting ? 'Requesting microphone…' : S.voiceRecording ? 'Recording — release to send' : S.voiceSending ? 'Sending voice note…' : 'Hold to record, release to send');
}
function updateVoiceUi() {
  const button = $('#voiceRecordButton'), status = $('#voiceStatus');
  if (!button || !status) return;
  const available = voiceMessageContext() && recordingSupported();
  button.disabled = !available || S.voiceSending;
  button.textContent = !available ? (S.st?.isLocal ? 'Voice notes need separate devices' : 'Microphone unavailable') : S.voiceSending ? 'Sending…' : S.voiceRecording ? '● Recording…' : 'Hold to record';
  button.setAttribute('aria-pressed', String(S.voiceRecording));
  status.textContent = !recordingSupported() && voiceMessageContext() ? 'Allow microphone access in your browser to send a voice note.' : voiceStatusText();
}
async function startVoiceRecording() {
  if (S.voiceStarting || S.voiceRecording || S.voiceSending || !voiceMessageContext() || !recordingSupported()) return;
  S.voiceStarting = true; S.voiceError = ''; updateVoiceUi();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    if (!S.voiceHoldActive || !voiceMessageContext() || S.ws?.readyState !== 1) { stream.getTracks().forEach(track => track.stop()); S.voiceStream = null; S.voiceStarting = false; updateVoiceUi(); return; }
    S.voiceStream = stream;
    const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
    const mimeType = types.find(type => MediaRecorder.isTypeSupported?.(type));
    S.voiceRecorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 48000 } : { audioBitsPerSecond: 48000 });
    S.voiceChunks = []; S.voiceShouldSend = false; S.voiceStartedAt = Date.now();
    S.voiceRecorder.ondataavailable = event => { if (event.data?.size) S.voiceChunks.push(event.data); };
    S.voiceRecorder.onerror = () => { S.voiceError = 'Recording failed. Check your microphone.'; stopVoiceRecording(true); };
    S.voiceRecorder.onstop = () => {
      const recorder = S.voiceRecorder;
      const blob = new Blob(S.voiceChunks, { type: recorder?.mimeType || S.voiceChunks[0]?.type || 'audio/webm' });
      const shouldSend = S.voiceShouldSend, elapsed = Date.now() - S.voiceStartedAt;
      S.voiceChunks = []; S.voiceRecorder = null; S.voiceRecording = false; S.voiceShouldSend = false;
      clearTimeout(S.voiceTimer); S.voiceTimer = null;
      S.voiceStream?.getTracks().forEach(track => { try { track.stop(); } catch (_) {} }); S.voiceStream = null;
      if (shouldSend && elapsed >= 450 && blob.size) uploadVoice(blob);
      else if (shouldSend) S.voiceError = 'Hold for a little longer to record.';
      updateVoiceUi();
    };
    S.voiceRecorder.start(); S.voiceStarting = false; S.voiceRecording = true;
    S.voiceTimer = setTimeout(() => stopVoiceRecording(false), 15000);
    updateVoiceUi();
  } catch (error) {
    stream?.getTracks().forEach(track => { try { track.stop(); } catch (_) {} });
    S.voiceStream = null; S.voiceStarting = false; S.voiceRecording = false;
    S.voiceError = error?.name === 'NotAllowedError' ? 'Microphone permission was denied.' : 'Could not start recording. Check microphone access.';
    updateVoiceUi(); toast(S.voiceError);
  }
}
function stopVoiceRecording(cancel = false) {
  S.voiceHoldActive = false; clearTimeout(S.voiceTimer); S.voiceTimer = null;
  if (S.voiceRecorder && S.voiceRecorder.state !== 'inactive') {
    S.voiceShouldSend = !cancel;
    try { S.voiceRecorder.stop(); } catch (_) {}
  } else {
    if (cancel) S.voiceStream?.getTracks().forEach(track => { try { track.stop(); } catch (_) {} });
    if (cancel) { S.voiceStream = null; S.voiceStarting = false; S.voiceRecording = false; }
  }
  updateVoiceUi();
}
function cancelVoiceRecording() {
  S.voiceHoldActive = false; S.voiceShouldSend = false; clearTimeout(S.voiceTimer); S.voiceTimer = null;
  if (S.voiceRecorder && S.voiceRecorder.state !== 'inactive') { try { S.voiceRecorder.stop(); } catch (_) {} }
  else { S.voiceStream?.getTracks().forEach(track => { try { track.stop(); } catch (_) {} }); S.voiceStream = null; S.voiceStarting = false; S.voiceRecording = false; }
  updateVoiceUi();
}
function uploadVoice(blob) {
  if (!voiceMessageContext() || S.ws?.readyState !== 1) { S.voiceError = 'Cannot send now. Rejoin the room and try again.'; updateVoiceUi(); return; }
  S.voiceSending = true; updateVoiceUi();
  const reader = new FileReader();
  reader.onerror = () => { S.voiceSending = false; S.voiceError = 'Could not prepare the voice note.'; updateVoiceUi(); };
  reader.onload = () => {
    const data = String(reader.result || ''), encoded = data.slice(data.indexOf(',') + 1);
    if (!encoded || encoded.length > 160000) { S.voiceSending = false; S.voiceError = 'Voice note is too large. Try a shorter recording.'; updateVoiceUi(); return; }
    send({ t: 'voiceMessage', mime: (blob.type || 'audio/webm').split(';')[0], audio: encoded });
    S.voiceSending = false; updateVoiceUi();
  };
  reader.readAsDataURL(blob);
}
function handleVoiceMessage(message, isHistory = false) {
  if (!message?.id || !S.st) return;
  S.voiceAudio.set(message.id, { mime: message.mime, audio: message.audio });
  while (S.voiceAudio.size > 6) S.voiceAudio.delete(S.voiceAudio.keys().next().value);
  if (!S.st.chat.some(entry => entry.id === message.id)) S.st.chat.push({ id: message.id, type: 'voice', name: message.name, at: message.at });
  renderChat();
  if (!isHistory && message.fromSeatId !== S.st.you) {
    const audio = new Audio(`data:${message.mime};base64,${message.audio}`);
    if (S.voicePlayback && S.voicePlayback !== audio) { try { S.voicePlayback.pause(); } catch (_) {} }
    S.voicePlayback = audio;
    audio.play().catch(() => toast('Voice note received — tap play to listen.'));
  }
}
function sendChat(event) {
  event.preventDefault(); const input = $('#chatInput'), text = input.value.trim();
  if (!text) return; send({ t: 'chat', text }); input.value = ''; input.focus();
}
function chooseVoice(voices) {
  if (window.PGVoice && !PGVoice.isGu()) {
    const feminineEn = voice => /female|feminine|woman|aditi|ananya|anjali|heera|neerja|priya|raveena|shreya/i.test(voice.name || '');
    return voices.find(voice => /^en[-_]in/i.test(voice.lang || '') && feminineEn(voice))
      || voices.find(voice => /^en[-_]/i.test(voice.lang || '') && feminineEn(voice))
      || voices.find(voice => /^en[-_]in/i.test(voice.lang || ''))
      || voices.find(voice => /^en[-_]/i.test(voice.lang || ''))
      || null;
  }
  const gu = voices.filter(voice => /^gu[-_]in/i.test(voice.lang || ''));
  const feminine = voice => /female|feminine|woman|aarti|aditi|ananya|anjali|dhwani|heera|hetal|janki|kalpana|neerja|pooja|priya|raveena|shreya/i.test(voice.name || '');
  return gu.find(feminine) || voices.find(voice => /^en[-_]in/i.test(voice.lang || '') && feminine(voice)) || gu[0] || voices.find(feminine) || null;
}
function speak(text, interrupt = false, guText) {
  if (!S.voiceOn || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  try {
    if (interrupt) { window.speechSynthesis.cancel(); S.speechWaitId++; }
    const id = S.speechWaitId, voices = window.speechSynthesis.getVoices();
const langNow = window.PGVoice ? PGVoice.get() : 'en';
    if (!S.speechVoice || S.speechVoiceLang !== langNow) { S.speechVoice = chooseVoice(voices); S.speechVoiceLang = langNow; }
    const utterance = new SpeechSynthesisUtterance(window.PGVoice ? PGVoice.pick(text, guText) : text);
    utterance.lang = S.speechVoice?.lang || 'en-IN'; utterance.rate = .96; utterance.pitch = 1.08;
    if (S.speechVoice) utterance.voice = S.speechVoice;
    if (id === S.speechWaitId && S.voiceOn) window.speechSynthesis.speak(utterance);
  } catch (_) { /* speech is optional */ }
}
function announceTurn(state) {
  const seat = state.seats.find(item => item.id === state.turn);
  if (!seat) return;
  const name = seat.name.replace(/\s*\(bot\)\s*$/i, '').trim();
  speak(state.isLocal ? `Pass the device to ${name}.` : `It's ${name}'s turn.`, true, state.isLocal ? `ડિવાઇસ ${name} ને આપો.` : `${name} નો વારો છે.`);
}
function announceChat(message) {
  const text = String(message?.text || '').trim();
  if (text) speak(`${message.name || 'Player'} says: ${text}`, false, `${message.name || 'Player'} કહે છે: ${text}`);
}
function showPassOverlay() {
  modal(`<div class="eyebrow">PASS &amp; PLAY</div><h2>Pass the device to ${esc(S.passTo)}</h2><p>Keep the next hand private. Tap when the next player is ready.</p><button id="readyHand" class="btn primary" style="width:100%">Ready · show my cards</button>`);
  $('#readyHand').onclick = () => { S.passLock = false; closeModal(); S.selected.clear(); renderGame(); };
}

/* ---------- sounds + original generated background loop ---------- */
function playEffect(kind) {
  if (!S.soundOn || typeof Snd === 'undefined') return;
  if (kind === 'turn') Snd.turnChime();
  else if (kind === 'draw') Snd.unoDraw();
  else if (kind === 'discard' || kind === 'lay' || kind === 'hit') Snd.unoPlay();
  else if (kind === 'chat') Snd.chat();
  else if (kind === 'win') Snd.win();
  else if (kind === 'error') Snd.error();
}
/* ---------- entry, settings and action events ---------- */
$('#quick').onclick = () => send({ t: 'quickPlay', game: 'phase10', name: name(), token: randomToken(), bots: 2, skill: 'pro' });
$('#friends').onclick = () => send({ t:'create', game:'phase10', name:name(), token:randomToken() });
$('#localTable').onclick = () => { openFriends(); $('#same').click(); };
$('#modalClose').onclick = closeModal;
$('#modal').onclick = event => { if (event.target.id === 'modal') closeModal(); };
$('#join').onclick = () => { const room = $('#joinCode').value.trim().toUpperCase(); if (room.length < 4) return toast('Enter a room code.'); S.name = name(); send({ t: 'join', room, name: S.name, token: randomToken() }); };
$('#joinCode').onkeydown = event => { if (event.key === 'Enter') $('#join').click(); };
$('#addBot').onclick = () => send({ t: 'addBot', skill: 'pro' });
$('#start').onclick = () => send({ t: 'start' });
$('#sortHand').onclick = () => { S.handSort = S.handSort === 'color' ? 'number' : 'color'; renderGame(); };
$('#layPhase').onclick = lay;
$('#discardSelected').onclick = discard;
$('#hitSelected').onclick = chooseHitGroup;
$('#rulesBtn').onclick = showRules;
$('#chatForm').onsubmit = sendChat;
document.querySelectorAll('[data-social-tab]').forEach(button=>button.onclick=()=>{S.socialTab=button.dataset.socialTab;renderSocialTabs()});
$('#shareBtn').onclick = async () => { try { await navigator.clipboard.writeText(location.origin + '/phase10?r=' + S.st.code); toast('Room link copied!'); } catch { toast('Room code: ' + S.st.code); } };
$('#copyInvite')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.origin + '/phase10?r=' + S.st.code); toast('Invite link copied!'); } catch { toast('Room code: ' + S.st.code); } });
$('#leave').onclick = () => { cancelVoiceRecording(); location.href = '/phase10'; };
$('#soundToggle').onclick = () => { S.soundOn = !S.soundOn; if (typeof Snd !== 'undefined') Snd.setEnabled(S.soundOn); renderHeader(); if (S.soundOn) playEffect('turn'); };
$('#voiceToggle').onclick = () => { S.voiceOn = !S.voiceOn; if (!S.voiceOn) { S.speechWaitId++; window.speechSynthesis?.cancel(); } renderHeader(); };
const voiceButton = $('#voiceRecordButton');
voiceButton.onpointerdown = event => { if (event.button != null && event.button !== 0) return; event.preventDefault(); voiceButton.setPointerCapture?.(event.pointerId); S.voiceHoldActive = true; startVoiceRecording(); };
voiceButton.onpointerup = event => { event.preventDefault(); S.voiceHoldActive = false; stopVoiceRecording(false); };
voiceButton.onpointercancel = () => stopVoiceRecording(true);
voiceButton.onkeydown = event => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) { event.preventDefault(); S.voiceHoldActive = true; startVoiceRecording(); } };
voiceButton.onkeyup = event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); S.voiceHoldActive = false; stopVoiceRecording(false); } };
window.addEventListener('beforeunload', cancelVoiceRecording);
window.addEventListener('pagehide', cancelVoiceRecording);
if(window.mountIcons)window.mountIcons();
renderHeader();
connect();
