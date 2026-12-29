/* In-room voice call for every multiplayer game page.
 *
 * The button lives in the shared game header. Tapping it opens the
 * existing Open Mic room experience in an embedded panel, linked to the
 * current game room through a derived voice-room code (GAMECODE + "V").
 * The game stays open underneath; minimising the panel keeps the call
 * live, and End call fully closes the voice connection.
 */
(() => {
  'use strict';

  const doc = document;
  let btn = null;
  let panel = null;
  let frameWrap = null;
  let codeLabel = null;
  let iframe = null;
  let activeCode = '';
  let toastTimer = 0;
  let initialized = false;

  function gameState() {
    try { return S; } catch { return null; }
  }

  function cleanCode(value) {
    return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function gameSlug() {
    const fromBody = cleanCode(doc.body?.dataset?.game || '');
    if (fromBody) return fromBody.toLowerCase();
    return (location.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
  }

  function stateSeat(state) {
    if (!state?.you) return null;
    const keys = ['seats', 'codenamesSeats', 'skipboSeats', 'unoSeats', 'ludoSeats', 'monopolySeats', 'tttSeats', 'phase10Seats'];
    for (const key of keys) {
      const seat = (state[key] || []).find(item => item && item.id === state.you && item.name);
      if (seat) return seat;
    }
    for (const value of Object.values(state)) {
      if (!Array.isArray(value)) continue;
      const seat = value.find(item => item && typeof item === 'object' && item.id === state.you && item.name);
      if (seat) return seat;
    }
    return null;
  }

  function savedSeat(code) {
    const game = gameSlug();
    try {
      const loaded = window.SeatTools?.load?.(game);
      if (loaded && (!code || loaded.room === code)) return loaded;
    } catch { /* saved seats are optional */ }
    try {
      const raw = localStorage.getItem(`perfectgames.${game}.savedSeat`);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && (!code || parsed.room === code) && parsed.token) return parsed;
    } catch { /* saved seats are optional */ }
    return null;
  }

  function domCode() {
    const textSelectors = ['#lobbyCodeBig', '#lobbyCode', '#roomCodeLabel', '#roomCodeValue', '.code-big'];
    for (const selector of textSelectors) {
      const code = cleanCode(doc.querySelector(selector)?.textContent);
      if (code.length >= 4) return code;
    }
    const inputCode = cleanCode(doc.querySelector('#roomCode')?.value);
    return inputCode.length >= 4 ? inputCode : '';
  }

  function roomInfo() {
    const game = gameState();
    const state = game?.st || null;
    const params = new URLSearchParams(location.search);
    let code = cleanCode(game?.code || state?.code || params.get('r'));
    if (code.length < 4) code = domCode();

    const seat = stateSeat(state);
    const saved = savedSeat(code);
    let name = seat?.name || game?.name || saved?.name || '';
    if (!name) {
      for (const selector of ['#playerName', '#modeName', '#nameInput', '#joinName']) {
        name = doc.querySelector(selector)?.value?.trim();
        if (name) break;
      }
    }
    if (!name) {
      try { name = localStorage.getItem(`${gameSlug()}Name`) || ''; } catch { /* optional */ }
    }

    const token = state?.rejoinToken || game?.token || saved?.token || params.get('p') || '';
    return {
      code: code.length >= 4 ? code : '',
      name: String(name || 'Guest').trim().slice(0, 16) || 'Guest',
      token: String(token || ''),
      isLocal: !!state?.isLocal,
      hasState: !!state,
    };
  }

  function showToast(message) {
    if (typeof window.toast === 'function') {
      try { window.toast(message); return; } catch { /* fall through */ }
    }
    let toast = doc.querySelector('#gameCallToast');
    if (!toast) {
      toast = doc.createElement('div');
      toast.id = 'gameCallToast';
      toast.className = 'game-call-toast';
      toast.setAttribute('role', 'status');
      doc.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function phoneIcon() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
  }

  function insertButton() {
    if (!btn) {
      btn = doc.createElement('button');
      btn.id = 'gameCallBtn';
      btn.type = 'button';
      btn.className = 'icon-btn game-call-btn';
      btn.setAttribute('aria-label', 'Voice call');
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = `${phoneIcon()}<span class="game-call-label">Call</span>`;
      btn.addEventListener('click', onButtonClick);
    }
    if (btn.isConnected) return btn;
    const actions = doc.querySelector('header .top-actions, header .header-tools, header nav');
    if (actions) actions.prepend(btn);
    else doc.body.appendChild(btn);
    return btn;
  }

  function createPanel() {
    if (panel) return panel;
    panel = doc.createElement('div');
    panel.id = 'gameCallPanel';
    panel.className = 'game-call-panel hidden';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'false');
    panel.setAttribute('aria-label', 'Voice call');
    panel.innerHTML = `
      <div class="game-call-backdrop" data-game-call-minimize></div>
      <section class="game-call-card">
        <header class="game-call-head">
          <div>
            <strong>Voice call</strong>
            <small data-game-call-code>Game room</small>
          </div>
          <div class="game-call-head-actions">
            <button type="button" data-game-call-minimize>Minimize</button>
            <button type="button" class="game-call-end" data-game-call-end>End call</button>
          </div>
        </header>
        <div class="game-call-frame" data-game-call-frame></div>
        <p class="game-call-hint">Minimize keeps your microphone live while you play. End call leaves the voice room.</p>
      </section>`;
    doc.body.appendChild(panel);
    frameWrap = panel.querySelector('[data-game-call-frame]');
    codeLabel = panel.querySelector('[data-game-call-code]');
    panel.querySelectorAll('[data-game-call-minimize]').forEach(el => el.addEventListener('click', minimizeCall));
    panel.querySelector('[data-game-call-end]').addEventListener('click', () => stopCall());
    return panel;
  }

  function setOpen(open) {
    createPanel();
    panel.classList.toggle('hidden', !open);
    btn?.setAttribute('aria-expanded', String(open));
  }

  function stopCall() {
    if (iframe) {
      try { iframe.src = 'about:blank'; } catch { /* already gone */ }
      iframe.remove();
      iframe = null;
    }
    activeCode = '';
    setOpen(false);
    refresh();
  }

  function minimizeCall() {
    setOpen(false);
    refresh();
  }

  function ensureIframe(info) {
    if (iframe && activeCode === info.code) return iframe;
    stopCall();
    createPanel();
    iframe = doc.createElement('iframe');
    iframe.title = 'Open Mic voice call';
    iframe.setAttribute('allow', 'microphone; camera; autoplay; encrypted-media');
    iframe.setAttribute('allowfullscreen', '');
    const query = new URLSearchParams({
      r: `${info.code}V`,
      voiceFor: info.code,
      name: info.name,
      embed: '1',
    });
    if (info.token) query.set('p', info.token);
    iframe.src = `/openmic/?${query.toString()}`;
    frameWrap.replaceChildren(iframe);
    activeCode = info.code;
    return iframe;
  }

  function openCall(info) {
    ensureIframe(info);
    setOpen(true);
    refresh();
    panel.querySelector('[data-game-call-end]')?.focus?.({ preventScroll: true });
  }

  function onButtonClick() {
    init();
    if (panel && !panel.classList.contains('hidden')) {
      minimizeCall();
      return;
    }
    const info = roomInfo();
    if (!info.code || !info.hasState) {
      showToast('Create or join a game room first, then tap Call.');
      return;
    }
    if (info.isLocal) {
      showToast('Voice call needs friends on separate devices.');
      return;
    }
    if (!info.token) {
      showToast('Room details are still loading — tap Call again in a moment.');
      return;
    }
    openCall(info);
  }

  function refresh() {
    if (!initialized) return;
    insertButton();
    const info = roomInfo();
    if (activeCode && info.code !== activeCode) stopCall();
    const ready = !!info.code && info.hasState && !info.isLocal;
    btn.classList.toggle('is-ready', ready);
    btn.classList.toggle('is-live', !!iframe);
    btn.classList.toggle('is-unavailable', !ready);
    btn.setAttribute('aria-disabled', String(!ready));
    btn.title = !info.hasState || !info.code
      ? 'Voice call — join a game room first'
      : info.isLocal
        ? 'Voice call needs separate devices'
        : iframe
          ? 'Voice call is live — tap to show or hide it'
          : 'Voice call with your game room';
    const label = btn.querySelector('.game-call-label');
    if (label) label.textContent = iframe ? 'Live' : 'Call';
    if (codeLabel) codeLabel.textContent = activeCode ? `Linked to game room ${activeCode}` : 'Linked to your game room';
  }

  function init() {
    if (initialized) {
      insertButton();
      createPanel();
      return;
    }
    if (!doc.body) return;
    initialized = true;
    insertButton();
    createPanel();
    refresh();
    setInterval(refresh, 800);
  }

  doc.addEventListener('click', event => {
    if (!panel || panel.classList.contains('hidden')) return;
    if (event.target === panel.querySelector('.game-call-backdrop')) minimizeCall();
  });
  doc.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel && !panel.classList.contains('hidden')) minimizeCall();
  });
  window.addEventListener('message', event => {
    if (!iframe || event.origin !== location.origin || event.source !== iframe.contentWindow) return;
    if (event.data?.type === 'pg-game-call-ended') stopCall();
  });

  window.PGGameCall = {
    roomInfo,
    refresh,
    init,
    stop: stopCall,
    minimize: minimizeCall,
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
