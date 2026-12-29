/* Adds an accessible compact menu to game headers on narrow screens. */
(() => {
  function initResponsiveGameHeaders() {
    document.querySelectorAll('header').forEach((header, index) => {
      if (!header.querySelector('.brand-logo')) return;
      const actions = header.querySelector('.top-actions, .header-tools');
      if (!actions || header.querySelector('.pg-header-toggle')) return;

      header.classList.add('pg-app-header');
      actions.classList.add('pg-header-actions', 'pg-header-more');
      if (!actions.id) actions.id = `pg-game-header-actions-${index + 1}`;

      const quickSelector = '#gameCallBtn, #voiceBtn, #voiceToggle, #btnVoice, #btnFullscreen';
    // Sound effects deliberately stay in the hamburger menu: on narrow
    // screens the header must hold the logo + menu button on one row.
      const quickControls = Array.from(actions.children).filter((control) => control.matches(quickSelector));
      let quick = null;
      if (quickControls.length) {
        quick = document.createElement('div');
        quick.className = 'pg-header-quick';
        quick.setAttribute('aria-label', 'Quick game controls');
        quickControls.forEach((control) => quick.appendChild(control));
      }

      const toggle = document.createElement('button');
      toggle.className = 'pg-header-toggle';
      toggle.type = 'button';
      toggle.setAttribute('aria-label', 'Open game menu');
      toggle.setAttribute('aria-controls', actions.id);
      toggle.setAttribute('aria-expanded', 'false');
      toggle.title = 'Game menu';
      toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
      header.insertBefore(toggle, actions);
      if (quick) header.insertBefore(quick, toggle);

      const closeMenu = () => {
        header.classList.remove('pg-menu-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open game menu');
      };
      toggle.addEventListener('click', () => {
        const open = header.classList.toggle('pg-menu-open');
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close game menu' : 'Open game menu');
      });
      actions.addEventListener('click', (event) => {
        if (event.target.closest('button, a')) closeMenu();
      });
      if (quick) quick.addEventListener('click', (event) => {
        if (event.target.closest('button, a')) closeMenu();
      });
      document.addEventListener('click', (event) => {
        if (!header.contains(event.target)) closeMenu();
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeMenu();
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initResponsiveGameHeaders, { once: true });
  } else {
    initResponsiveGameHeaders();
  }
})();
