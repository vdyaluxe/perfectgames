(() => {
  const palettes = {
    Classic: ['#e53e3e','#38a169','#dd9b16','#3182ce','#f8fafc','#9da4c6','#ffffff'],
    Lagoon: ['#ef476f','#00947c','#ffae21','#1668d4','#e1faf8','#19797f','#98ffeb'],
    Midnight: ['#ff4770','#00b885','#ffb11b','#5685ff','#232c49','#12172e','#9eacff'],
    Orchid: ['#d53380','#229278','#ef9417','#7054e5','#f8ecff','#8d6cb9','#ffcbec'],
    Sandstone: ['#bf4934','#648433','#dc8d18','#277d9d','#fff3d9','#a36642','#ffe0b1']
  };
  const fields = ['Red','Green','Yellow','Blue','Track','Frame','Die'];
  const defaults = {colors:palettes.Classic, piece:'Pawn', marker:'★', numbers:true, speed:'Normal'};
  let settings = {...defaults};
  try {
    const saved = JSON.parse(localStorage.getItem('pgLudoBoard'));
    if (saved?.colors?.length === fields.length && saved.colors.every(c => /^#[0-9a-f]{6}$/i.test(c))) {
      Object.assign(settings,saved);
    }
  } catch {}
  const dialog = document.createElement('dialog');
  dialog.className = 'board-settings';
  dialog.innerHTML = `
    <form method="dialog">
      <header><h2>Board style</h2><button aria-label="Close">×</button></header>
      <div class="style-preview" aria-hidden="true"><i></i><i></i><i></i><i></i><b>⚄</b></div>
      <div class="style-presets"></div>
      <div class="style-colors"></div>
      <label>Pieces<select name="piece"><option>Pawn</option><option>Disc</option><option>Gem</option></select></label>
      <label>Safe squares<select name="marker"><option>★</option><option>◆</option><option>✦</option></select></label>
      <label>Pawn numbers<input type="checkbox" name="numbers"></label>
      <label>Animation<select name="speed"><option>Normal</option><option>Fast</option><option>Off</option></select></label>
      <footer><button type="button" class="restore">Reset</button><button class="done">Done</button></footer>
    </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const inputs = fields.map((name,i) => {
    const label = document.createElement('label');
    label.textContent = name;
    const input = document.createElement('input');
    input.type = 'color';
    input.oninput = () => {
      settings.colors = settings.colors.slice();
      settings.colors[i] = input.value;
      apply();
    };
    label.prepend(input);
    form.querySelector('.style-colors').append(label);
    return input;
  });
  const presets = Object.entries(palettes).map(([name,colors]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.style.setProperty('--swatch','conic-gradient(' + colors.slice(0,4).map((c,i) => c+' '+i*25+'% '+(i+1)*25+'%').join(',') + ')');
    button.onclick = () => { settings.colors = colors; apply(); };
    form.querySelector('.style-presets').append(button);
    return {button,colors};
  });
  function apply() {
    const body = document.body;
    inputs.forEach((input,i) => {
      input.value = settings.colors[i];
      body.style.setProperty('--team-'+fields[i].toLowerCase(),input.value);
    });
    for (const {button,colors} of presets) {
      button.setAttribute('aria-pressed',String(colors.every((c,i) => c===settings.colors[i])));
    }
    for (const key of ['piece','marker','speed']) {
      form.elements[key].value = settings[key];
      body.dataset[key] = form.elements[key].value;
    }
    body.classList.toggle('plain-pieces',!settings.numbers);
    form.elements.numbers.checked = settings.numbers;
    const light = hex => [1,3,5].reduce((sum,i,j) => sum+parseInt(hex.slice(i,i+2),16)*[.299,.587,.114][j],0)>150;
    body.style.setProperty('--track-ink',light(settings.colors[4])?'#53647c':'white');
    body.style.setProperty('--pip',light(settings.colors[6])?'#151d35':'white');
    try { localStorage.setItem('pgLudoBoard',JSON.stringify(settings)); } catch {}
  }
  form.onchange = e => {
    const input = e.target;
    if (!input.name) return;
    settings[input.name] = input.type==='checkbox' ? input.checked : input.value;
    apply();
  };
  form.querySelector('.restore').onclick = () => { settings = {...defaults}; apply(); };
  for (const selector of ['.arc-setup .mode-cards','#lobbyView .players-card','#gameView #turnBanner']) {
    const anchor = document.querySelector(selector);
    const button = document.createElement('button');
    button.className = 'board-style-button';
    button.textContent = 'Board style';
    button.onclick = () => dialog.showModal();
    anchor.before(button);
  }
  apply();
})();
