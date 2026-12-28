'use strict';
(function () {
  const key = game => `perfectgames.${game}.savedSeat`;
  function load(game) {
    try {
      const seat = JSON.parse(localStorage.getItem(key(game)) || 'null');
      if (!seat || !/^[A-Z0-9]{4,8}$/.test(seat.room || '') || !seat.name || !seat.token) return null;
      return { room: seat.room, name: String(seat.name).slice(0, 16), token: String(seat.token).slice(0, 128) };
    } catch (_) { return null; }
  }
  function display(saved, game) {
    const card = document.querySelector('#savedSeatCard');
    if (!card || !saved) return;
    card.querySelector('[data-saved-name]').textContent = saved.name;
    card.querySelector('[data-saved-room]').textContent = saved.room;
    card.classList.remove('hidden');
    card.querySelector('[data-saved-restore]').onclick = () => {
      location.href = `/${game}?r=${encodeURIComponent(saved.room)}&p=${encodeURIComponent(saved.token)}`;
    };
    card.querySelector('[data-saved-forget]').onclick = () => {
      try { localStorage.removeItem(key(game)); } catch (_) {}
      card.classList.add('hidden');
    };
  }
  function capture(game, state) {
    if (!state || state.isLocal || !state.rejoinToken || !state.code) return;
    const seat = (state.seats || []).find(item => item.id === state.you);
    if (!seat?.name) return;
    const saved = { room: state.code, name: seat.name, token: state.rejoinToken };
    try {
      localStorage.setItem(key(game), JSON.stringify(saved));
      localStorage.setItem(`${game}Name`, saved.name);
    } catch (_) { /* persistence is optional */ }
    display(saved, game);
  }
  function init(game) { display(load(game), game); }
  function copy(text, label) {
    const done = ok => {
      const toast = document.querySelector('#toast');
      if (toast) { toast.textContent = ok ? `${label} copied` : `Could not copy ${label}`; toast.classList.remove('hidden'); toast.classList.add('show'); setTimeout(() => { toast.classList.remove('show'); toast.classList.add('hidden'); }, 2400); }
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    else {
      const field = document.createElement('textarea'); field.value = text; document.body.appendChild(field); field.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} field.remove(); done(ok);
    }
  }
  function mount(container, game, state, send) {
    if (!container || !state || state.isLocal) return;
    const own = (state.seats || []).find(seat => seat.id === state.you);
    if (!own || own.isBot || !state.rejoinToken) return;
    const roomUrl = token => `${location.origin}/${game}?r=${encodeURIComponent(state.code)}&p=${encodeURIComponent(token || '')}`;
    const panel = document.createElement('section'); panel.className = 'seat-tools-card';
    const title = document.createElement('strong'); title.textContent = 'YOUR REJOIN DETAILS'; panel.append(title);
    const buttons = document.createElement('div'); buttons.className = 'seat-tools-actions';
    const rejoin = document.createElement('button'); rejoin.type = 'button'; rejoin.textContent = 'Copy rejoin link'; rejoin.onclick = () => copy(roomUrl(state.rejoinToken), 'Rejoin link');
    const token = document.createElement('button'); token.type = 'button'; token.textContent = 'Copy token'; token.onclick = () => copy(state.rejoinToken, 'Reconnect token');
    const rename = document.createElement('button'); rename.type = 'button'; rename.textContent = 'Rename me'; rename.onclick = () => {
      const entered = window.prompt('Choose a new player name (up to 16 characters)', own.name);
      if (entered == null) return;
      const name = entered.trim().slice(0, 16);
      if (name) send({ t: 'setName', name });
    };
    buttons.append(rejoin, token, rename); panel.append(buttons);
    const note = document.createElement('small'); note.textContent = 'Keep this link private. Anyone with it can reclaim your seat.'; panel.append(note);
    const credentials = state.you === state.hostId && Array.isArray(state.rejoinCredentials) ? state.rejoinCredentials.filter(item => item.seatId !== state.you) : [];
    if (credentials.length) {
      const host = document.createElement('div'); host.className = 'seat-tools-host';
      const label = document.createElement('b'); label.textContent = 'HOST · PLAYER RECOVERY'; host.append(label);
      for (const credential of credentials) {
        const row = document.createElement('div'); row.className = 'seat-tools-host-row';
        const name = document.createElement('span'); name.textContent = credential.name;
        const link = document.createElement('button'); link.type = 'button'; link.textContent = 'Copy link'; link.onclick = () => copy(roomUrl(credential.token), `${credential.name} rejoin link`);
        row.append(name, link); host.append(row);
      }
      panel.append(host);
    }
    container.append(panel);
  }
  const game = document.body?.dataset?.game;
  if (game) init(game);
  window.SeatTools = { key, load, capture, init, mount };
})();
