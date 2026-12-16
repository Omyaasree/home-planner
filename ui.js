// Side panel (tool rail + one panel), account popover and starter gallery. A plain script, run before main.js.
  // side panel (tool rail + one panel), account popover and starter gallery; remembered between visits
  (() => {
    const KEY = 'bhk-ui-v1';
    let st = {};
    try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
    if (typeof st !== 'object' || Array.isArray(st)) st = {};
    const panel = document.getElementById('panel');
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
    const apply = () => {
      panel.classList.toggle('collapsed', !st.open);
      document.querySelectorAll('#rail [data-tab]').forEach(b => b.setAttribute('aria-expanded', !!st.open && b.dataset.tab === st.tab));
      dispatchEvent(new Event('resize')); // re-center the 3D view
    };
    const tab = t => {
      st.tab = t; save();
      document.querySelectorAll('#rail [data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-selected', b.dataset.tab === t); });
      document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === t));
      document.getElementById('paneTitle').innerHTML = document.querySelector(`.pane[data-pane="${t}"]`)?.dataset.title || '';
    };
    const open = on => { st.open = on; save(); apply(); };
    // click a tool to open its panel; click it again (or ✕) to close
    document.querySelectorAll('#rail [data-tab]').forEach(b => b.onclick = () => {
      if (st.open && st.tab === b.dataset.tab) open(false); else { tab(b.dataset.tab); open(true); }
    });
    document.getElementById('panelClose').onclick = () => open(false);
    // used by the app: open the panel on a given tab
    window.openPanelTab = t => { tab(t); if (!st.open || panel.classList.contains('collapsed')) open(true); };
    tab(st.tab || 'view');
    apply();
    // keys 1–5 open the panels (not while typing or in a dialog)
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName) || document.querySelector('#modal.show,#gallery.show')) return;
      const t = ['view', 'sun', 'edit', 'rooms', 'layouts'][+e.key - 1];
      if (t && e.key.length === 1) { if (st.open && st.tab === t) open(false); else window.openPanelTab(t); }
    });

    // account popover
    const ab = document.getElementById('acctBtn'), ap = document.getElementById('acctPop');
    const showAcct = on => { ap.classList.toggle('show', on); ab.setAttribute('aria-expanded', on); if (on) setTimeout(() => ap.querySelector('input')?.focus(), 30); };
    ab.onclick = e => { e.stopPropagation(); showAcct(!ap.classList.contains('show')); };
    window.showAccount = showAcct;
    addEventListener('pointerdown', e => { if (ap.classList.contains('show') && !ap.contains(e.target) && !ab.contains(e.target) && !e.target.closest?.('#modal')) showAcct(false); });

    // starter gallery
    const g = document.getElementById('gallery');
    let galleryFrom = null;
    window.openGallery = on => {
      const show = on !== false;
      if (show === g.classList.contains('show')) return;
      if (show) galleryFrom = document.activeElement;
      g.classList.toggle('show', show);
      if (show) setTimeout(() => g.querySelector('.st, button')?.focus(), 30);
      else galleryFrom?.focus?.();
    };
    g.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const f = [...g.querySelectorAll('button, [tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    });
    document.getElementById('galleryX').onclick = () => openGallery(false);
    g.addEventListener('click', e => { if (e.target === g) openGallery(false); });
    document.getElementById('lyNew').onclick = () => openGallery(true);

    document.getElementById('layoutChip').addEventListener('click', () => window.openPanelTab('layouts'));
    addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (g.classList.contains('show') && !document.querySelector('#modal.show')) { e.stopImmediatePropagation(); openGallery(false); }
      else if (ap.classList.contains('show')) { e.stopImmediatePropagation(); showAcct(false); }
    }, true);
  })();
