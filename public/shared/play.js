// Preserve the identity of played cards across the games' full hand redraws.
(() => {
  const game = document.querySelector('#gameView, #game');
  if (!game) return;
  // A setup button can be far down the page on a short screen. Start the
  // match at the board without pulling players out of chat on later turns.
  let atTable = !game.classList.contains('hidden');
  new MutationObserver(() => {
    const visible = !game.classList.contains('hidden');
    if (visible && !atTable) window.scrollTo({ top:0, behavior:'instant' });
    atTable = visible;
  }).observe(game, {attributes:true, attributeFilter:['class']});

  const title = document.querySelector('.arc-title');
  const brand = document.querySelector('.pg-app-header .brand');
  if (brand && title) {
    const name = document.createElement('span');
    name.className = 'table-name';
    name.textContent = title.textContent;
    brand.after(name);
  }

  const reducedMotion = () => document.body.dataset.speed === 'Off' ||
    document.documentElement.dataset.motion === 'reduced' ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  function feedback(event) {
    const control = event.target.closest('button,[role="button"],.cell,.card,.hcard,.hand-card,.phase-card');
    if (!control || control.disabled || reducedMotion() || !control.animate) return;
    control.animate([{scale:1},{scale:.94},{scale:1}],{duration:175,easing:'ease-out'});
  }
  document.addEventListener('pointerdown',feedback,true);
  document.addEventListener('click',event => {
    if (event.detail === 0) feedback(event);
  },true);

  // Animate a detached copy so server redraws can replace the hand immediately.
  function travel(source, destination) {
    if (!source || !destination || reducedMotion()) return;
    const {rect, card} = source;
    const end = destination.getBoundingClientRect();
    if (!end.width || !rect.width || !card.animate) return;
    const x = end.left + end.width/2 - rect.left - rect.width/2;
    const y = end.top + end.height/2 - rect.top - rect.height/2;
    const scale = Math.min(1.25,end.width/rect.width,end.height/rect.height);
    card.inert = true;
    card.setAttribute('aria-hidden','true');
    card.classList.remove('selected','hand-card');
    Object.assign(card.style, {
      position:'fixed', left:rect.left+'px', top:rect.top+'px',
      width:rect.width+'px', height:rect.height+'px', margin:'0',
      zIndex:1000, pointerEvents:'none', transform:'none', animation:'none'
    });
    document.body.append(card);
    const flight = card.animate([
      {transform:'translate(0,0)',opacity:1},
      {transform:'translate('+x*.45+'px,'+(y*.45-26)+'px) rotate(-6deg)',opacity:1,offset:.42},
      {transform:'translate('+x+'px,'+y+'px) scale('+scale+')',opacity:.15}
    ], {duration:540,easing:'cubic-bezier(.25,.68,.25,1)',fill:'both'});
    flight.onfinish = flight.oncancel = () => card.remove();
  }
  function snapshot(card) {
    const copy = card.cloneNode(true);
    const originals = [card,...card.querySelectorAll('*')];
    [copy,...copy.querySelectorAll('*')].forEach((el,index) => {
      const css = getComputedStyle(originals[index]);
      for (const name of ['background','color','font','text-shadow','box-shadow','border','border-radius','padding','display','align-items','justify-content','flex-direction','gap','position','top','left','right','bottom','width','height','text-align','line-height','overflow','box-sizing','transform']) {
        el.style.setProperty(name,css.getPropertyValue(name));
      }
      el.removeAttribute('id');
    });
    return {rect:card.getBoundingClientRect(),card:copy};
  }
  const hand = game.querySelector('#hand');
  const mode = document.body.dataset.arcade;
  game.addEventListener('card-flight',event => {
    const {source,destination} = event.detail;
    if (source && destination && !reducedMotion()) travel(snapshot(source),destination);
  });
  const sources = new Map();
  let target;
  let drawOrigin;
  if (hand && ['monopolydeal','phase10','skipbo','sequence'].includes(mode)) {
    game.addEventListener('click', event => {
      sources.clear();
      target = null;
      if (reducedMotion()) return;
      const cell = event.target.closest('.cell.target,.cell.remove-target,[data-pile],[data-discard]');
      const draw = event.target.closest('#drawDeck,#drawDiscard,#turnAction,#drawPile,#btnDraw');
      drawOrigin = draw ? (draw.id==='turnAction' ? game.querySelector('#drawPile') : draw) : null;
      if (cell) {
        if (cell.dataset.pile) target = '[data-pile="'+cell.dataset.pile+'"]';
        else if (cell.dataset.discard) target = '[data-discard="'+cell.dataset.discard+'"]';
        else target = '#board .cell:nth-child(' + (Array.from(cell.parentElement.children).indexOf(cell)+1) + ')';
      }
      if ((mode==='skipbo' || mode==='sequence') && !cell) return;
      for (const el of hand.children) {
        if (['phase10','monopolydeal'].includes(mode) && !el.classList.contains('selected') && !el.contains(event.target)) continue;
        if (mode==='sequence' && !el.classList.contains('selected')) continue;
        if (mode==='skipbo' && !el.querySelector('.selected')) continue;
        const uid = el.dataset.uid || el.dataset.card;
        if (uid) sources.set(uid,snapshot(el.querySelector('.md-card,.sb-card') || el));
      }
      if (mode==='skipbo') {
        const selected = game.querySelector('#stockCard .selected,#discardPiles .selected');
        if (selected) sources.set(selected.dataset.uid,snapshot(selected));
      }
    },true);
    new MutationObserver(() => {
      if (!sources.size || !atTable) return;
      if (game.classList.contains('hidden') || game.querySelector('#passOverlay:not(.hidden),#passCurtain:not(.hidden)')) {
        sources.clear();
        return;
      }
      const remaining = new Set(Array.from(hand.children, el => el.dataset.uid || el.dataset.card));
      const destinations = Array.from(game.querySelectorAll('#dealBoards [data-uid],#discardTop [data-uid],#drawDiscard [data-uid],#laid [data-uid]'));
      for (const [uid,source] of sources) {
        if (remaining.has(uid)) continue;
        const destination = destinations.find(el => el.dataset.uid===uid);
        const fallback = mode==='monopolydeal' && remaining.size ? '#discardTop' : target;
        travel(source,destination || (fallback && game.querySelector(fallback)));
        sources.delete(uid);
      }
    }).observe(hand,{childList:true});
  }

  function watchZone(selector, items, identity) {
    const zone = game.querySelector(selector);
    if (!zone) return;
    let previous = new Set();
    const update = () => {
      const next = new Set();
      const reduced = reducedMotion();
      let delay = 0;
      for (const item of zone.querySelectorAll(items)) {
        const key = identity(item);
        next.add(key);
        if (reduced || previous.has(key) || !item.animate) continue;
        if (zone.id === 'hand' && previous.size && mode !== 'uno' && mode !== 'sequence') {
          const pile = drawOrigin || game.querySelector('#btnDraw,#drawDeck,#drawPile');
          if (pile?.offsetWidth) {
            const from = pile.getBoundingClientRect();
            const to = item.getBoundingClientRect();
            item.animate([
              {translate:(from.left-to.left)+'px '+(from.top-to.top)+'px',scale:'.65',opacity:.4},
              {translate:'0 0',scale:'1',opacity:1}
            ],{duration:480,delay,easing:'cubic-bezier(.23,.75,.32,1)',fill:'backwards'});
            delay = Math.min(delay+45,180);
            continue;
          }
        }
        if (zone.id === 'wordGrid') {
          const rect = item.getBoundingClientRect();
          const cover = document.createElement('span');
          cover.className = 'peeling-word';
          cover.textContent = item.querySelector('span')?.textContent;
          cover.setAttribute('aria-hidden','true');
          Object.assign(cover.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',font:getComputedStyle(item.querySelector('span') || item).font});
          document.body.append(cover);
          const peel = cover.animate([
            {clipPath:'polygon(0 0,100% 0,100% 100%,0 100%)',transform:'none'},
            {clipPath:'polygon(0 0,100% 0,76% 62%,0 100%)',transform:'translate(-2%, -3%) rotate(-2deg)',offset:.35},
            {clipPath:'polygon(0 0,30% 0,0 28%,0 28%)',transform:'translate(-18%,-24%) rotate(-12deg)',opacity:.8,offset:.85},
            {clipPath:'polygon(0 0,0 0,0 0,0 0)',transform:'translate(-28%,-40%) rotate(-20deg)',opacity:0}
          ],{duration:620,easing:'ease-in-out',fill:'both'});
          peel.onfinish = peel.oncancel = () => cover.remove();
          continue;
        }
        item.animate([
          {opacity:.25, translate:'0 6px', scale:'.93'},
          {opacity:1, translate:'0 0', scale:'1'}
        ], {duration:215, delay, easing:'cubic-bezier(.22,.74,.24,1)', fill:'backwards'});
        delay = Math.min(130, delay + 22);
      }
      previous = next;
    };
    new MutationObserver(update).observe(zone, {childList:true,subtree:true});
    update();
  }
  watchZone('#hand', ':scope > .card, :scope > .hand-card, :scope > .hcard',
    card => card.dataset.uid || card.dataset.card || card.textContent);
  watchZone('#board', '.ttt-cell .mark', mark =>
    Array.prototype.indexOf.call(mark.parentElement.parentElement.children, mark.parentElement));
  watchZone('#wordGrid', '.word-card[class*="reveal-"],.word-card.marked-bystander', card => card.dataset.index);
  watchZone('#buildings', '.sb-card', card => card.dataset.uid + card.textContent);
  watchZone('#dealBoards', '.board-property, .bank-card', card => card.textContent);
  watchZone('#laid', '.phase-card', card => card.dataset.uid);
})();
