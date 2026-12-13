(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const home = $('home'), grid = $('grid'), player = $('player'), frame = $('frame');
  const loading = $('loading'), menu = $('menu');
  let games = [];
  let current = null;
  let wakeLock = null;
  const t = (k, p) => window.I18N ? I18N.t(k, p) : k;
  // título y descripción de cada juego: del idioma elegido, o de game.json si falta
  const gt = (g, f) => (window.I18N && I18N.has('game.' + g.id + '.' + f)) ? t('game.' + g.id + '.' + f) : (f === 'desc' ? g.description : g.title);

  const isStandalone = () =>
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone === true;
  const isFullscreenDisplay = () => window.matchMedia('(display-mode: fullscreen)').matches;
  const canFullscreen = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ---------- Pantalla completa ---------- */
  function toggleFullscreen() {
    const d = document, el = d.documentElement;
    const active = d.fullscreenElement || d.webkitFullscreenElement;
    try {
      if (active) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
    } catch (e) { /* no disponible */ }
  }

  /* ---------- Mantener la pantalla encendida mientras se juega ---------- */
  async function keepAwake(on) {
    try {
      if (on && 'wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!on && wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (e) { /* sin permiso: no pasa nada */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && current) keepAwake(true);
  });

  /* ---------- Lista de juegos ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  /* favoritos (se guardan en este dispositivo) */
  const FAV_KEY = 'favs';
  const loadFavs = () => { try { return new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); } catch (e) { return new Set(); } };
  let favs = loadFavs();
  function toggleFav(id) {
    if (favs.has(id)) favs.delete(id); else favs.add(id);
    try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch (e) {}
    render(false);
  }

  /* «nuevo» = añadido en los últimos NEW_DAYS días (campo "added": "AAAA-MM-DD" de game.json) */
  const NEW_DAYS = 30;
  const addedTime = g => { const d = Date.parse(g.added || ''); return isNaN(d) ? 0 : d; };
  const isNew = g => { const d = addedTime(g); return d > 0 && (Date.now() - d) / 864e5 <= NEW_DAYS; };

  const byTitle = (a, b) => gt(a, 'title').localeCompare(gt(b, 'title'), (window.I18N && I18N.lang) || 'es', { sensitivity: 'base', numeric: true });

  function card(g, i, animate) {
    const wrap = document.createElement('div');
    wrap.className = 'card';
    wrap.style.setProperty('--c', g.color || '#6366f1');
    if (animate) wrap.style.animationDelay = Math.min(i, 12) * 50 + 'ms'; else wrap.style.animation = 'none';
    const art = g.icon ? `<img src="${esc(g.icon)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'emoji',textContent:'${esc(g.emoji || '🎮')}'}))">`
                       : `<span class="emoji">${esc(g.emoji || '🎮')}</span>`;
    const badge = isNew(g) ? `<span class="badge-new">${esc(t('app.newBadge'))}</span>` : '';
    wrap.innerHTML = `<button class="cbtn"><div class="art">${art}${badge}</div>
      <div class="info"><div class="name">${esc(gt(g, 'title'))}</div>
      <div class="desc">${esc(gt(g, 'desc') || '')}</div>
      <span class="play">${esc(t('app.play'))}</span></div></button>`;
    wrap.firstChild.addEventListener('click', () => openGame(g.id, true));
    const on = favs.has(g.id);
    const f = document.createElement('button');
    f.className = 'fav' + (on ? ' on' : '');
    f.textContent = on ? '★' : '☆';
    f.setAttribute('aria-pressed', on);
    f.setAttribute('aria-label', t(on ? 'app.favRemove' : 'app.favAdd', { title: gt(g, 'title') }));
    f.addEventListener('click', e => { e.stopPropagation(); toggleFav(g.id); });
    wrap.appendChild(f);
    return wrap;
  }

  function fill(el, list, animate) { el.innerHTML = ''; list.forEach((g, i) => el.appendChild(card(g, i, animate))); }

  /* pestañas: Favoritos (al arrancar), Todos (A–Z) y Nuevos */
  let tab = 'fav';
  function setTab(x) { tab = x; render(); }
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('tab-empty-btn').addEventListener('click', () => setTab('all'));

  function render(animate = true) {
    $('empty').hidden = games.length > 0;
    const all = games.slice().sort(byTitle);
    const lists = {
      fav: all.filter(g => favs.has(g.id)),
      all,
      new: games.filter(isNew).sort((a, b) => addedTime(b) - addedTime(a) || byTitle(a, b))
    };
    document.querySelectorAll('.tab').forEach(b => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
      let c = b.querySelector('.n'); if (!c) { c = document.createElement('span'); c.className = 'n'; b.appendChild(c); }
      c.textContent = lists[b.dataset.tab].length;
    });
    const list = lists[tab];
    fill(grid, list, animate);
    const none = !list.length && games.length > 0;
    $('tab-empty').hidden = !none;
    if (none) {
      $('tab-empty-text').innerHTML = t(tab === 'fav' ? 'app.favEmpty_html' : 'app.newEmpty_html');
      $('tab-empty-btn').hidden = tab !== 'fav';
    }
  }

  async function loadGames() {
    try { await I18N.ready; } catch (e) {}
    try {
      const r = await fetch('games.json', { cache: 'no-cache' });
      games = await r.json();
    } catch (e) {
      games = [];
    }
    if (!favs.size) tab = 'all'; /* sin favoritos todavía: se empieza en «Todos» */
    render();
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && games.some(g => g.id === id)) openGame(id, false);
    if (location.hash === '#creditos') openCredits(false);
  }

  /* ---------- Abrir / cerrar juego ---------- */
  const guard = document.createElement('style');
  guard.textContent = 'html,body{overscroll-behavior:none!important;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}';

  // Cambia la página del marco sin añadir entradas al historial (así «atrás» siempre vuelve al inicio)
  function go(url) {
    try { frame.contentWindow.location.replace(new URL(url, location.href).href); }
    catch (e) { frame.src = url; }
  }

  function openGame(id, push) {
    const g = games.find(x => x.id === id);
    if (!g) return;
    if (g.external && !navigator.onLine) {
      alert(t('app.offline', { title: gt(g, 'title') }));
      return;
    }
    current = g;
    if (push) history.pushState({ game: id }, '', '#' + encodeURIComponent(id));
    $('menu-title').textContent = gt(g, 'title');
    $('bar-title').textContent = gt(g, 'title');
    loading.hidden = false;
    player.hidden = false;
    frame.onload = () => {
      loading.hidden = true;
      try { frame.contentDocument.head.appendChild(guard.cloneNode(true)); } catch (e) {}
      try { frame.contentWindow.focus(); } catch (e) {}
    };
    go(g.path);
    keepAwake(true);
  }

  function closeGameUI() {
    menu.hidden = true;
    player.hidden = true;
    frame.onload = null;
    go('about:blank');   // corta el audio y libera memoria
    current = null;
    keepAwake(false);
  }

  function goHome() {
    history.replaceState(null, '', location.pathname);
    closeGameUI();
  }

  window.addEventListener('popstate', () => {
    if (location.hash === '#creditos') { openCredits(false); return; }
    credits.hidden = true;
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && games.some(g => g.id === id)) { if (!current) openGame(id, false); }
    else closeGameUI();
  });

  /* ---------- Créditos ---------- */
  const credits = $('credits');
  function openCredits(push) {
    credits.hidden = false; credits.scrollTop = 0;
    if (push) history.pushState({ credits: true }, '', '#creditos');
  }
  function closeCredits() {
    credits.hidden = true;
    if (location.hash === '#creditos') history.replaceState(null, '', location.pathname);
  }
  $('btn-credits').onclick = () => openCredits(true);
  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('#link-credits')) { e.preventDefault(); openCredits(true); }
  });
  $('cr-back').onclick = () => { if (history.state && history.state.credits) history.back(); else closeCredits(); };

  /* ---------- Menú del juego ---------- */
  $('m-resume').onclick = () => { menu.hidden = true; try { frame.contentWindow.focus(); } catch (e) {} };
  $('m-home').onclick = goHome;
  $('m-restart').onclick = () => {
    menu.hidden = true;
    loading.hidden = false;
    go('about:blank');
    setTimeout(() => { if (current) go(current.path); }, 60);
  };
  $('m-fs').onclick = toggleFullscreen;
  $('btn-fs-home').onclick = toggleFullscreen;
  menu.addEventListener('click', e => { if (e.target === menu) menu.hidden = true; });

  const showFs = canFullscreen && !isFullscreenDisplay();
  $('m-fs').hidden = !showFs;
  $('btn-fs-home').hidden = !showFs;

  /* ---------- Barra superior ---------- */
  $('bar-home').onclick = () => { menu.hidden = false; };
  $('bar-menu').onclick = toggleFullscreen;
  /* silencio: se guarda en localStorage ("mute"); los juegos lo reciben por el evento "storage" (ver games/_shared/mute.js) */
  const isMuted = () => { try { return localStorage.getItem('mute') === '1'; } catch (e) { return false; } };
  function paintMute() {
    const m = isMuted(), b = $('bar-mute');
    b.textContent = m ? '🔇' : '🔊';
    const k = m ? 'app.unmute' : 'app.mute'; b.setAttribute('aria-label', t(k)); b.title = t(k);
  }
  $('bar-mute').onclick = () => {
    try { localStorage.setItem('mute', isMuted() ? '0' : '1'); } catch (e) {}
    try { const w = $('frame').contentWindow; if (w && w.GameMute) w.GameMute.set(isMuted()); } catch (e) {}
    paintMute();
  };
  paintMute();
  if (!showFs) $('bar-menu').style.visibility = 'hidden';

  /* ---------- Instalación ---------- */
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    $('btn-install').hidden = false;
  });
  $('btn-install').onclick = async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    $('btn-install').hidden = true;
  };
  window.addEventListener('appinstalled', () => { $('btn-install').hidden = true; });
  if (isIOS && !isStandalone()) $('ios-hint').hidden = false;

  /* ---------- Service worker (modo sin conexión) ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(reg => reg.update()).catch(() => {});
    });
  }

  /* ---------- Idioma ---------- */
  if (window.I18N) {
    I18N.ready.then(() => {
      const sel = $('sel-lang');
      if (I18N.langs.length < 2) return;
      I18N.langs.forEach(l => { const o = document.createElement('option'); o.value = l.code; o.textContent = l.name; sel.appendChild(o); });
      sel.value = I18N.lang; sel.hidden = false;
      sel.onchange = () => I18N.setLang(sel.value);
    });
    I18N.onChange(() => {
      paintMute(); render();
      if (current) { $('menu-title').textContent = gt(current, 'title'); $('bar-title').textContent = gt(current, 'title'); }
    });
  }

  loadGames();
})();
