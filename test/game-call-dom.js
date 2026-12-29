'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'public/shared/game-call.js'), 'utf8');
const games = ['sequence', 'ludo', 'uno', 'phase10', 'skipbo', 'codenames', 'monopolydeal', 'ttt'];

for (const game of games) {
  const html = fs.readFileSync(path.join(root, `public/${game}/index.html`), 'utf8');
  assert(html.includes('/shared/game-call.css?v=2'), `${game} loads the shared call panel styles`);
  assert(html.includes('/shared/game-call.js?v=2'), `${game} loads the shared call button script`);
  assert(html.indexOf('/shared/game-call.js') < html.indexOf('/shared/responsive-header.js'), `${game} adds the call button before responsive header grouping`);
}
const openMicHtml = fs.readFileSync(path.join(root, 'public/openmic/index.html'), 'utf8');
assert(!openMicHtml.includes('/shared/game-call.js'), 'standalone Open Mic does not embed itself');

const dom = new JSDOM(`<!doctype html><body data-game="uno">
  <header><div class="top-actions"><button id="btnVoice">Voice</button><button id="rulesBtn">Rules</button></div></header>
  <main>Board</main>
  <script>
    const S = {
      code: 'ABC123', name: 'Ada Lovelace', token: 'stale-token',
      st: { code: 'ABC123', you: 's1', isLocal: false, rejoinToken: 'rejoin-token', seats: [{ id: 's1', name: 'Ada Lovelace' }] }
    };
    window.__gameState = S;
    window.__toast = '';
    window.toast = message => { window.__toast = message; };
  <\/script>
  <script>${source}<\/script>
</body>`, {
  url: 'http://localhost:8080/uno?r=ABC123&p=stale-token',
  runScripts: 'dangerously',
  pretendToBeVisual: true,
});

const { window } = dom;
const { document } = window;
const tick = () => new Promise(resolve => setTimeout(resolve, 30));

(async () => {
  await tick();
  const btn = document.querySelector('#gameCallBtn');
  assert(btn, 'adds a call button to the game header');
  assert.equal(btn.parentElement.className.includes('top-actions'), true, 'call button starts in the header actions');
  assert(btn.classList.contains('is-ready'), 'call button is ready inside an online game room');
  assert.equal(btn.querySelector('.game-call-label').textContent, 'Call');
  assert.equal(btn.querySelector('.game-call-dot'), null, 'call button has no status dot');

  btn.click();
  await tick();
  const panel = document.querySelector('#gameCallPanel');
  assert(panel && !panel.classList.contains('hidden'), 'tapping Call opens the in-room voice panel');
  const iframe = panel.querySelector('iframe');
  assert(iframe, 'voice panel embeds Open Mic');
  assert.match(iframe.getAttribute('allow') || '', /microphone/, 'embedded Open Mic may request the microphone');
  const src = new URL(iframe.src);
  assert.equal(src.pathname, '/openmic/');
  assert.equal(src.searchParams.get('r'), 'ABC123V', 'voice room code is linked to the game code');
  assert.equal(src.searchParams.get('voiceFor'), 'ABC123');
  assert.equal(src.searchParams.get('name'), 'Ada Lovelace', 'voice seat uses the current game name');
  assert.equal(src.searchParams.get('p'), 'rejoin-token', 'voice join uses the server-issued game rejoin token');
  assert.equal(src.searchParams.get('embed'), '1');
  assert.match(panel.querySelector('[data-game-call-code]').textContent, /ABC123/);

  const minimize = [...panel.querySelectorAll('button')].find(button => button.textContent.trim() === 'Minimize');
  minimize.click();
  assert(panel.classList.contains('hidden'), 'Minimize hides the panel without leaving the board');
  assert(panel.querySelector('iframe'), 'minimised call stays loaded in the background');
  assert(btn.classList.contains('is-live'), 'header button shows the call is still live while minimised');
  assert.equal(btn.querySelector('.game-call-label').textContent, 'Live');

  btn.click();
  assert(!panel.classList.contains('hidden'), 'tapping the live header button reopens the call panel');

  panel.querySelector('[data-game-call-end]').click();
  assert(!panel.querySelector('iframe'), 'End call unloads the embedded voice room');
  assert(!btn.classList.contains('is-live'), 'header button clears the live state after ending');

  const state = window.__gameState;
  state.code = null;
  state.st = null;
  window.PGGameCall.refresh();
  btn.click();
  assert.match(window.__toast, /Create or join a game room first/);

  state.code = 'LOCAL1';
  state.st = { code: 'LOCAL1', you: 's1', isLocal: true, rejoinToken: 'local-token', seats: [{ id: 's1', name: 'Ada Lovelace' }] };
  window.PGGameCall.refresh();
  assert.match(btn.title, /separate devices/);
  btn.click();
  assert.match(window.__toast, /separate devices/);

  console.log('In-room voice call button and panel tests passed.');
  window.close();
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
  window.close();
});
