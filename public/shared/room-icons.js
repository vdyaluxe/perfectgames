(() => {
  const icons = {
    '🎲':'dice','🎮':'play','🤝':'handshake','🤖':'bot','👥':'users','🔗':'link','📱':'phone',
    '🧠':'zap','😴':'clock','👀':'eye','🏆':'trophy','🏅':'trophy','🎉':'sparkles','⭐':'sparkles',
    '🎯':'target','⚡':'zap','🎙':'voice','🎧':'sound','🔊':'sound','🔇':'mute','🔕':'mute',
    '🗣':'voice','📖':'book','🎴':'cards','🂠':'cards','🃏':'cards','🏘':'home',
    '🔢':'grid','🔒':'checkCircle','🗑':'trash','✎':'pen','⬆':'arrowUpRight','▶':'play'
  };
  if (typeof iconSVG !== 'function') return;
  const pattern = new RegExp('('+Object.keys(icons).join('|')+')\\uFE0F?', 'gu');
  const labels = 'button, h1, h2, h3, h4, .eyebrow, .pass-note, .tag, .panel-tab, .mode-sub, .tags span, .mode-pills span, .skill-btn, .feed-item, .win-title, .section-title, #turnBanner, #statusBar, #handHint, #gameOverBar, .win-trophy, .hero-icon, .features span, .mic-orb span, .opt-ico, .mode-icon, .modal-logo, .play-icon, .talk-hint';
  function convert(node) {
    const parent = node.parentElement;
    if (!parent?.closest(labels) || parent.closest('svg,.ui-symbol,textarea,option,.chat-msg,.pname,.word-card,#board,#hand')) return;
    const value = node.data;
    pattern.lastIndex = 0;
    if (!pattern.test(value)) return;
    const fragment = document.createDocumentFragment();
    let offset = 0;
    pattern.lastIndex = 0;
    for (const match of value.matchAll(pattern)) {
      fragment.append(value.slice(offset,match.index));
      const icon = document.createElement('span');
      icon.className = 'ui-symbol';
      icon.innerHTML = iconSVG(icons[match[1]],16);
      if (parent.matches('button') && !parent.getAttribute('aria-label') && parent.textContent.trim()===match[0]) {
        parent.setAttribute('aria-label',parent.title || icons[match[1]]);
      }
      fragment.append(icon);
      offset = match.index + match[0].length;
    }
    fragment.append(value.slice(offset));
    node.replaceWith(fragment);
  }
  function scan(root) {
    if (root.nodeType===3) return convert(root);
    if (root.nodeType!==1 || root.matches('svg,.ui-symbol,script,style')) return;
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes = [];
    while(walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(convert);
  }
  scan(document.body);
  new MutationObserver(records => {
    for(const record of records) {
      if(record.type==='characterData') convert(record.target);
      else record.addedNodes.forEach(scan);
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true});
})();
