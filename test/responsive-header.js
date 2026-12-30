const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'public/shared/responsive-header.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/shared/responsive-header.css'), 'utf8');
const dom = new JSDOM(`<!doctype html><header id="topbar"><a class="brand"><img class="brand-logo" alt="Perfect Games"></a><div class="top-actions"><button id="gameCallBtn" class="icon-btn">Call</button><button id="btnSound" class="icon-btn">Sound</button><button id="btnVoice" class="icon-btn">Voice</button><button id="btnFullscreen" class="icon-btn">Fullscreen</button><button id="rulesBtn">Rules</button><button id="leaveBtn" class="hidden">Leave</button></div></header><main id="outside"></main>`, { runScripts: 'outside-only' });
const { window } = dom;
window.eval(source);
window.document.dispatchEvent(new window.Event('DOMContentLoaded'));

const header = window.document.querySelector('#topbar');
const actions = window.document.querySelector('.top-actions');
const toggle = window.document.querySelector('.pg-header-toggle');
assert.ok(toggle, 'adds hamburger toggle to a game header');
assert.ok(header.classList.contains('pg-app-header'), 'marks the header for compact shared styling');
// Sound effects moved into the hamburger menu so the narrow header can hold
// the logo, the quick controls and the menu button on a single row.
assert.equal(actions.children.length, 3, 'keeps sound, rules and leave in the hamburger menu');
const quick = window.document.querySelector('.pg-header-quick');
assert.ok(quick, 'creates a visible quick-controls group outside the menu');
for (const id of ['gameCallBtn', 'btnVoice', 'btnFullscreen']) {
  assert.equal(window.document.getElementById(id).parentElement, quick, `${id} stays outside the hamburger menu`);
}
assert.equal(window.document.getElementById('btnSound').parentElement, actions, 'sound effects live inside the hamburger menu');
assert.equal(toggle.getAttribute('aria-expanded'), 'false');

toggle.click();
assert.ok(header.classList.contains('pg-menu-open'), 'opens the responsive feature menu');
assert.equal(toggle.getAttribute('aria-expanded'), 'true');
assert.equal(toggle.getAttribute('aria-label'), 'Close game menu');
window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
assert.ok(!header.classList.contains('pg-menu-open'), 'Escape closes the menu');
toggle.click();
window.document.querySelector('#outside').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
assert.ok(!header.classList.contains('pg-menu-open'), 'outside click closes the menu');
assert.match(css, /height:\s*56px\s*!important/, 'reduces the header height');
assert.match(css, /max-width:\s*560px/, 'switches to hamburger navigation on small screens');
assert.match(css, /\.pg-app-header\.pg-menu-open/, 'reveals the menu after tapping the hamburger');
assert.match(css, /header \.brand-logo \{[^}]*height:\s*var\(--brand-h\)/, 'logo is sized by --brand-h even before responsive-header.js runs');
assert.match(css, /\.pg-app-header \.brand \{[^}]*--brand-h:\s*35px/, 'game logo matches the landing header at desktop width');
assert.match(css, /@media \(max-width: 560px\) \{[\s\S]*?\.pg-app-header \.brand \{ --brand-h:\s*31px/, 'game logo matches the landing header at small widths');
assert.match(css, /@media \(max-width: 360px\) \{[\s\S]*?\.pg-app-header \.brand \{ --brand-h:\s*28px/, 'game logo matches the landing header at very small widths');
const cssBeforeMobile = css.split('@media (max-width: 560px)')[0];
assert.match(cssBeforeMobile, /\.pg-app-header \.pg-header-quick \{[^}]*margin-left:\s*auto\s*;/, 'quick controls carry the header auto margin, pushing them and the following actions to the right as one group');
assert.match(cssBeforeMobile, /\.header-tools\.pg-header-actions \{[^}]*margin-left:\s*0;/, 'plain actions container has no auto margin of its own, so voice is not stranded mid-header');
assert.match(css, /:not\(:has\(> \.pg-header-quick\)\)/, 'headers without a quick-controls group (Open Mic) still push their actions to the right');
assert.match(css.split('@media (max-width: 560px)')[1], /\.pg-app-header \.pg-header-quick \{ margin-left:\s*auto/, 'on narrow screens the quick group takes the right-edge auto margin (menu is a dropdown then)');
// ---- Landscape phones (installed PWA rotation) ----
const landscapeCss = fs.readFileSync(path.join(root, 'public/shared/landscape.css'), 'utf8');
assert.match(landscapeCss, /@media \(orientation: landscape\) and \(max-height: 700px\)/, 'landscape layout only applies to short landscape viewports');
assert.match(landscapeCss, /\.mode-hero \{[^}]*display: grid/, 'game home posters move beside the controls in landscape');
assert.match(landscapeCss, /#gameLayout \{[^}]*grid-template-columns/, 'boards switch to a side-by-side layout in landscape');
assert.match(landscapeCss, /\.games \{[^}]*repeat\(4/, 'hub game posters go four-across in landscape');
for (const rel of ['public/index.html', 'public/codenames/index.html', 'public/phase10/index.html', 'public/sequence/index.html', 'public/uno/index.html', 'public/skipbo/index.html', 'public/ludo/index.html', 'public/monopolydeal/index.html', 'public/ttt/index.html', 'public/openmic/index.html']) {
  assert.ok(fs.readFileSync(path.join(root, rel), 'utf8').includes('/shared/landscape.css?v=3'), `${rel} loads the landscape stylesheet`);
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.webmanifest'), 'utf8'));
assert.equal(manifest.orientation, 'any', 'installed app is allowed to rotate to landscape');
assert.ok(fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8').includes("'/shared/landscape.css'"), 'service worker precaches the landscape stylesheet for the installed app');
console.log('Responsive game header behavior and compact mobile styling passed.');
