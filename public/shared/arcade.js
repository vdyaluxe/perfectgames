(() => {
  const root = document.documentElement;
  const defaults = {theme: 'dark', accent: 'violet', artwork: 'studio', motion: 'auto', density: 'normal'};
  const key = 'pgAppearance';
  let prefs = {...defaults};
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(key))); } catch {}

  if (prefs.artwork === 'pixel') prefs.artwork = 'studio';
  function apply() {
    for (const name of Object.keys(defaults)) root.dataset[name] = prefs[name];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', prefs.theme === 'dark' ? '#100f1c' : '#f5f5fb');
  }
  apply();

  const icon = name => `<svg class="arc-icon" aria-hidden="true"><use href="/shared/arcade-icons.svg#${name}"></use></svg>`;
  document.addEventListener('DOMContentLoaded', () => {
    const footer = document.createElement('footer');
    footer.className = 'arc-footer';
    footer.innerHTML = `
      <div class="arc-voice">${icon('volume-2')}</div>
      <div class="arc-controls">
        <button type="button" data-customize>${icon('settings-2')} Customize</button>
        <button type="button" class="arc-theme" aria-label="Light theme"></button>
      </div>`;
    const voice = document.querySelector('.pg-lang-bar');
    if (voice) footer.querySelector('.arc-voice').append(voice);
    const install = document.querySelector('#installBtn');
    if (install && document.body.classList.contains('arc-hub')) footer.prepend(install);
    document.body.append(footer);

    const dialog = document.createElement('dialog');
    dialog.className = 'arc-dialog';
    dialog.setAttribute('aria-labelledby', 'arc-title');
    const group = (id, label, options) => `<fieldset><legend>${label}</legend><div>
      ${Object.entries(options).map(([value, text]) => `
        <button type="button" data-setting="${id}" data-choice="${value}" aria-label="${text}" title="${text}">
          ${id === 'accent' ? icon('check') : text}
        </button>`).join('')}
    </div></fieldset>`;
    dialog.innerHTML = `
      <div class="arc-dialog-top"><h2 id="arc-title">Customize</h2>
        <button type="button" class="arc-icon-button" aria-label="Close settings">${icon('x')}</button>
      </div>
      ${group('theme', 'Theme', {dark:'Dark', light:'Light'})}
      ${group('accent', 'Accent color', {violet:'Violet', blue:'Blue', pink:'Pink', mint:'Mint', amber:'Amber'})}
      ${group('artwork', 'Game covers', {studio:'Studio 3D', classic:'Original'})}
      ${group('density', 'Layout', {normal:'Comfortable', compact:'Compact'})}
      ${group('motion', 'Motion', {auto:'Use device setting', reduced:'Reduced'})}
      <button type="button" class="arc-reset">Reset to defaults</button>`;
    document.body.append(dialog);
    const toggle = footer.querySelector('.arc-theme');
    function render() {
      apply();
      toggle.setAttribute('aria-pressed', prefs.theme === 'light');
      toggle.innerHTML = prefs.theme === 'light' ? icon('sun') + ' Light' : icon('moon') + ' Dark';
      dialog.querySelectorAll('[data-setting]').forEach(option => {
        option.setAttribute('aria-pressed', prefs[option.dataset.setting] === option.dataset.choice);
      });
    }
    function save() {
      render();
      try { localStorage.setItem(key, JSON.stringify(prefs)); } catch {}
    }
    render();
    document.querySelectorAll('[data-customize]').forEach(button => {
      button.addEventListener('click', () => dialog.showModal());
    });
    toggle.onclick = () => {
      prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
      save();
    };
    dialog.querySelector('.arc-icon-button').onclick = () => dialog.close();
    dialog.querySelector('.arc-reset').onclick = () => {
      prefs = {...defaults};
      save();
    };
    dialog.querySelectorAll('[data-setting]').forEach(button => {
      button.onclick = () => {
        prefs[button.dataset.setting] = button.dataset.choice;
        save();
      };
    });
  });
})();
