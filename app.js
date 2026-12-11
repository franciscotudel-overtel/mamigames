(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const home = $('home'), grid = $('grid'), player = $('player'), frame = $('frame');
  const loading = $('loading'), menu = $('menu');
  let games = [];
  let current = null;
  let wakeLock = null;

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

  function render() {
    grid.innerHTML = '';
    $('empty').hidden = games.length > 0;
    games.forEach((g, i) => {
      const b = document.createElement('button');
      b.className = 'card';
      b.style.setProperty('--c', g.color || '#6366f1');
      b.style.animationDelay = (i * 70) + 'ms';
      const art = g.icon ? `<img src="${esc(g.icon)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'emoji',textContent:'${esc(g.emoji || '🎮')}'}))">`
                         : `<span class="emoji">${esc(g.emoji || '🎮')}</span>`;
      b.innerHTML = `<div class="art">${art}</div>
        <div class="info"><div class="name">${esc(g.title)}</div>
        <div class="desc">${esc(g.description || '')}</div>
        <span class="play">Jugar</span></div>`;
      b.addEventListener('click', () => openGame(g.id, true));
      grid.appendChild(b);
    });
  }

  async function loadGames() {
    try {
      const r = await fetch('games.json', { cache: 'no-cache' });
      games = await r.json();
    } catch (e) {
      games = [];
    }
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
      alert('«' + g.title + '» necesita conexión a internet.');
      return;
    }
    current = g;
    if (push) history.pushState({ game: id }, '', '#' + encodeURIComponent(id));
    $('menu-title').textContent = g.title;
    $('bar-title').textContent = g.title;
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
  $('link-credits').onclick = e => { e.preventDefault(); openCredits(true); };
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

  loadGames();
})();
