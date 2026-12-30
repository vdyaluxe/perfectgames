/* Perfect Games — voice announcement language (English / Gujarati).
   Loaded by every page (hub + all games). Mounts a small bar at the
   very bottom of the page (in normal flow, after all content — it
   scrolls with the page, never floats over it) with English |
   ગુજરાતી buttons, remembers
   the choice in localStorage, and provides PGVoice.speak(en, gu) for
   each game's announcer. The in-game voice on/off toggle still
   controls WHETHER announcements play; this only chooses the
   language (and a matching TTS voice) they use. */
(function () {
  var KEY = 'pgVoiceLang';

  function get() {
    try { return localStorage.getItem(KEY) === 'gu' ? 'gu' : 'en'; } catch (e) { return 'en'; }
  }
  function isGu() { return get() === 'gu'; }
  function pick(en, gu) { return isGu() && gu ? gu : en; }
  function set(lang) {
    var v = lang === 'gu' ? 'gu' : 'en';
    try { localStorage.setItem(KEY, v); } catch (e) {}
    render();
  }

  var FEMALE = /female|feminine|woman|aarti|aditi|ananya|anjali|dhwani|heera|hetal|janki|kalpana|neerja|nirali|pooja|priya|rashi|raveena|rupal|shreya|suhani|swara|tejal|veena/i;
  function pickVoice(lang) {
    var voices = [];
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) {}
    if (!voices.length) return null;
    var byLang = function (re) { return voices.filter(function (v) { return re.test(v.lang || ''); }); };
    var fem = function (v) { return FEMALE.test(v.name || '') || /^(female|feminine|woman)$/i.test(v.gender || ''); };
    var male = function (v) { return /^(male|masculine|man)$/i.test(v.gender || '') || /\bmale\b|\bmasculine\b/i.test(v.name || ''); };
    var pools = lang === 'gu'
      ? [byLang(/^gu[-_]in\b/i), byLang(/^gu\b/i), byLang(/^en[-_]in\b/i), voices]
      : [byLang(/^en[-_]in\b/i), byLang(/^en\b/i), voices];
    for (var i = 0; i < pools.length; i++) {
      var pool = pools[i];
      var f = pool.find(fem);
      if (f) return f;
      if (lang === 'gu') {
        var nf = pool.find(function (v) { return !male(v); });
        if (nf) return nf;
      } else if (pool[0]) return pool[0];
    }
    return voices[0] || null;
  }

  function speak(textEn, textGu, opts) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
    var text = pick(textEn, textGu);
    if (!text) return false;
    try {
      if (opts && opts.cancel) window.speechSynthesis.cancel();
      var lang = isGu() ? 'gu-IN' : 'en-IN';
      var u = new window.SpeechSynthesisUtterance(text);
      u.lang = lang;
      var voice = pickVoice(get());
      if (voice) { u.voice = voice; if (voice.lang) u.lang = voice.lang; }
      u.rate = (opts && opts.rate) || 0.96;
      if (opts && opts.pitch) u.pitch = opts.pitch;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }

  var CSS = '.pg-lang-bar{width:fit-content;margin:14px auto calc(16px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:4px;background:rgba(13,20,36,.93);border:1px solid rgba(255,255,255,.22);border-radius:999px;padding:4px 8px 4px 12px;box-shadow:0 6px 20px rgba(0,0,0,.5)}'
    + '.pg-lang-label{color:#f6c453;font-size:15px;margin-right:2px;line-height:1}'
    + '.pg-lang-btn{border:0;background:transparent;color:#dbe7ff;font:700 13px system-ui,sans-serif;padding:5px 12px;border-radius:999px;cursor:pointer;line-height:1.2}'
    + '.pg-lang-btn.on{background:#f6c453;color:#101828}';

  function render() {
    if (!document.querySelector('.pg-lang-bar')) return;
    document.querySelectorAll('.pg-lang-btn').forEach(function (b) {
      var on = b.dataset.lang === get();
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  var obsStarted = false;
  function armObserver() {
    if (obsStarted || !window.MutationObserver || !document.body) return;
    obsStarted = true;
    // keep the bar as the last element of <body> even when an app
    // appends its own containers later — it always sits at the very
    // bottom of the page content
    new MutationObserver(function () {
      var bar = document.querySelector('.pg-lang-bar');
      if (bar && bar.nextElementSibling) document.body.appendChild(bar);
    }).observe(document.body, { childList: true });
  }

  function mount() {
    var existing = document.querySelector('.pg-lang-bar');
    if (existing) { document.body.appendChild(existing); armObserver(); return; } // keep at page bottom
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    var bar = document.createElement('div');
    bar.className = 'pg-lang-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Voice announcement language');
    bar.innerHTML = '<span class="pg-lang-label" aria-hidden="true">🗣</span>'
      + '<button type="button" class="pg-lang-btn" data-lang="en">English</button>'
      + '<button type="button" class="pg-lang-btn" data-lang="gu">ગુજરાતી</button>';
    document.body.appendChild(bar);
    armObserver();
    bar.querySelectorAll('.pg-lang-btn').forEach(function (b) {
      b.addEventListener('click', function () { set(b.dataset.lang); });
    });
    render();
  }

  if (document.body) mount();
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  // after the page finishes building, move the bar to the very end of
  // the body so it always sits at the bottom of the page content
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);

  window.PGVoice = { get: get, set: set, isGu: isGu, pick: pick, speak: speak };
})();
