/* ==========================================================
   Aplicación: arranque, inicio de sesión, menú y enrutador
   ========================================================== */
(function (AC) {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const NAV = [
    { key: 'dashboard', label: 'Dashboard', icon: 'home' },
    { key: 'consumo', label: 'Registrar Consumo', icon: 'drop' },
    { key: 'fugas', label: 'Reportar Fuga', icon: 'alert' },
    { key: 'reportes', label: 'Reportes', icon: 'bars' },
    { group: 'Gestión' },
    { key: 'agua', label: 'Distribución de agua', icon: 'swap' },
    { key: 'cisternas', label: 'Cisternas y tinacos', icon: 'tank' },
    { key: 'medidores', label: 'Medidores de agua', icon: 'gauge' },
    { key: 'mantenimiento', label: 'Mantenimiento', icon: 'wrench' },
    { key: 'metas', label: 'Metas', icon: 'target' },
    { key: 'usuarios', label: 'Usuarios', icon: 'users' },
    { key: 'bitacora', label: 'Bitácora', icon: 'list' },
    { sep: true },
    { key: 'config', label: 'Configuración', icon: 'gear' }
  ];

  const FEATS = [['gauge', 'Medidores y balance hídrico'], ['alert', 'Alertas de fugas'], ['bars', 'Reportes e informes PDF'], ['target', 'Metas de ahorro']];

  const allowed = (key) => {
    const v = AC.views[key];
    return !!v && (!v.perm || AC.auth.can(v.perm));
  };
  const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

  /* ---------- Login ---------- */
  function showLogin() {
    $('app').classList.add('hidden');
    const login = $('login');
    login.classList.remove('hidden', 'leaving');
    $('loginForm').classList.remove('leaving');
    $('loginLogo').innerHTML = AC.art.logo(44, 50);
    $('loginLogo2').innerHTML = AC.art.logo(40, 46);
    [['icMail', 'mail'], ['icLock', 'lock'], ['icLock2', 'lock'], ['icUser', 'user']].forEach(([id, ic]) => {
      const el = $(id); if (el) el.outerHTML = AC.icon(ic, 18).replace('class="ic"', 'class="ic lead"');
    });
    $('pwToggle').innerHTML = AC.icon('eye', 18);
    $('loginGo').innerHTML = AC.icon('arrow', 18);
    $('year').textContent = new Date().getFullYear();
    $('loginFeats').innerHTML = FEATS.map(([ic, t]) => `<span class="lh-feat">${AC.icon(ic, 16)}${t}</span>`).join('');
    setMode('login');
    const api = AC.store.isApi();
    const note = $('modeNote');
    note.classList.toggle('api', api);
    note.innerHTML = `<i></i>${api ? 'Conectado al servidor (API PHP + MySQL).' : 'Modo demostración: los datos se guardan solo en este navegador.'}`;
    setTimeout(() => { try { $('loginEmail').focus({ preventScroll: true }); } catch (e) { /* noop */ } }, 50);
    if (AC.navidad) AC.navidad.refresh();
  }

  /* Alterna entre "Iniciar sesión" y "Crear cuenta" en la misma tarjeta */
  let loginMode = 'login';
  function setMode(mode) {
    loginMode = mode;
    const reg = mode === 'register';
    const form = $('loginForm');
    form.classList.toggle('is-register', reg);
    form.querySelectorAll('.lc-tabs button').forEach((b) => {
      const on = b.dataset.mode === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
    });
    $('lcTitle').textContent = reg ? 'Crea tu cuenta' : 'Bienvenido';
    $('lcSub').textContent = reg ? 'Únete y empieza a cuidar el agua de tu escuela.' : 'Ingresa con tu cuenta escolar.';
    $('loginLbl').textContent = reg ? 'Crear cuenta' : 'Entrar';
    $('loginPass').setAttribute('autocomplete', reg ? 'new-password' : 'current-password');
    $('lcSwitch').innerHTML = reg ? '¿Ya tienes cuenta? <button type="button" data-mode="login">Inicia sesión</button>'
      : '¿No tienes cuenta? <button type="button" data-mode="register">Crea una aquí</button>';
    $('loginError').classList.add('hidden');
  }

  function bindLogin() {
    let busy = false;
    const form = $('loginForm');
    const fail = (msg, focusEl) => {
      const b = $('loginError'); b.textContent = msg; b.classList.remove('hidden');
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
      if (focusEl) focusEl.select();
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const reg = loginMode === 'register';
      if (reg && $('loginPass').value !== $('regPass2').value) return fail('Las contraseñas no coinciden.', $('regPass2'));
      busy = true;
      const btn = $('loginBtn'); btn.disabled = true; btn.classList.add('busy');
      const r = reg
        ? await AC.auth.register($('regName').value, $('loginEmail').value, $('loginPass').value)
        : await AC.auth.login($('loginEmail').value, $('loginPass').value);
      busy = false; btn.disabled = false; btn.classList.remove('busy');
      if (!r.ok) return fail(r.error, reg ? null : $('loginPass'));
      $('loginPass').value = ''; $('regPass2').value = ''; $('regName').value = '';
      if (reg) AC.ui.toast('¡Cuenta creada! Bienvenido a Gota Cero 💧');
      // Transición de salida antes de mostrar el panel
      const reduce = AC.fx && AC.fx.reduce;
      form.classList.add('leaving'); $('login').classList.add('leaving');
      setTimeout(() => showApp(true), reduce ? 0 : 520);
    });
    form.addEventListener('animationend', (e) => { if (e.animationName === 'shake') form.classList.remove('shake'); });
    $('pwToggle').addEventListener('click', () => {
      const p = $('loginPass'); const show = p.type === 'password';
      p.type = show ? 'text' : 'password';
      $('pwToggle').innerHTML = AC.icon(show ? 'eyeOff' : 'eye', 18);
      $('pwToggle').setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      p.focus();
    });
    AC.ui.delegate(form, 'click', 'button[data-mode]', (ev, el) => {
      if (el.dataset.mode === loginMode) return;
      setMode(el.dataset.mode);
      setTimeout(() => { try { $(loginMode === 'register' ? 'regName' : 'loginEmail').focus(); } catch (e) { /* noop */ } }, 60);
    });
  }

  /* ---------- Marco de la aplicación ---------- */
  function buildNav() {
    const cur = currentKey();
    let html = ''; let pendingGroup = null;
    NAV.forEach((n) => {
      if (n.group) { pendingGroup = n.group; return; }
      if (n.sep) { html += '<div class="nav-sep"></div>'; return; }
      if (!allowed(n.key)) return;
      if (pendingGroup) { html += `<div class="nav-label">${pendingGroup}</div>`; pendingGroup = null; }
      html += `<a class="nav-item ${cur === n.key ? 'active' : ''}" href="#/${n.key}" data-key="${n.key}" ${cur === n.key ? 'aria-current="page"' : ''}>${AC.icon(n.icon, 20)}<span>${n.label}</span></a>`;
    });
    $('nav').innerHTML = html;
  }

  function refreshChrome() {
    const u = AC.auth.user(); if (!u) return;
    const ini = AC.ui.esc(initials(u.nombre));
    $('sidebarUser').innerHTML = `<span class="avatar">${ini}</span><span class="su-txt"><b>${AC.ui.esc(u.nombre)}</b><span>${AC.ui.esc(AC.auth.roleLabel(u.rol))}</span></span>`;
    $('avatarBtn').innerHTML = `<span class="avatar">${ini}</span>`;
    refreshUserMenu();
    $('topDate').innerHTML = `${AC.icon('calendar', 20)}<span>${AC.ui.longDate(new Date())}</span>`;
    refreshBell();
    if (AC.views[currentKey()]) setHeading(currentKey());
  }

  function refreshUserMenu() {
    const u = AC.auth.user(); if (!u) return;
    $('userMenu').innerHTML = `
      <div class="um-head"><b>${AC.ui.esc(u.nombre)}</b><span>${AC.ui.esc(AC.auth.roleLabel(u.rol))} · ${AC.ui.esc(u.correo)}</span></div>
      ${allowed('config') ? `<button type="button" data-um="config">${AC.icon('gear', 18)} Configuración</button>` : ''}
      <button type="button" data-um="logout">${AC.icon('logout', 18)} Cerrar sesión</button>
      ${AC.eggs ? AC.eggs.menuHtml() : ''}`;
  }

  /* ---------- Campana de alertas ---------- */
  const SEV_ICON = { fuga: 'alert', nivel: 'tank', consumo: 'bars', medidor: 'gauge', balance: 'balance' };
  function refreshBell() {
    const btn = $('bellBtn'); if (!btn || !AC.auth.user()) return;
    let list = [];
    try { list = AC.calc.alerts().filter((a) => allowed(a.ruta) || a.ruta === 'fugas'); } catch (e) { list = []; }
    btn.innerHTML = `${AC.icon('bell', 22)}${list.length ? `<span class="bell-count">${list.length > 9 ? '9+' : list.length}</span>` : ''}`;
    btn.classList.toggle('has-alerts', list.length > 0);
    $('bellMenu').innerHTML = `
      <div class="bm-head"><b>Alertas</b><span>${list.length ? `${list.length} activa(s)` : 'Todo en orden'}</span></div>
      ${list.length ? list.map((a) => `<button type="button" class="bm-item ${a.sev}" data-route="${AC.ui.esc(a.ruta)}" role="menuitem">
          <span class="bm-ic">${AC.icon(SEV_ICON[a.tipo] || 'info', 18)}</span><span>${AC.ui.esc(a.texto)}</span></button>`).join('')
        : `<div class="bm-empty">${AC.icon('check', 28)}<span>No hay alertas activas.</span></div>`}`;
  }

  function showApp(fromLogin) {
    $('login').classList.add('hidden');
    const app = $('app');
    app.classList.remove('hidden');
    if (fromLogin && !(AC.fx && AC.fx.reduce)) {
      app.classList.add('intro');
      setTimeout(() => app.classList.remove('intro'), 1200);
    }
    // La transición del menú móvil se activa después de pintar (evita que "parpadee" al cargar)
    requestAnimationFrame(() => requestAnimationFrame(() => app.classList.add('anim')));
    $('brandLogo').innerHTML = AC.art.logo(62, 70);
    $('logoutBtn').innerHTML = `${AC.icon('logout', 20)}<span>Cerrar sesión</span>`;
    $('menuToggle').innerHTML = AC.icon('menu', 22);
    if (!location.hash || location.hash === '#') location.hash = '#/dashboard';
    refreshChrome();
    route();
    if (AC.eggs) AC.eggs.onLogin();
    if (AC.navidad) AC.navidad.refresh();
  }

  function logout() {
    AC.auth.logout(); location.hash = '';
    $('userMenu').classList.add('hidden');
    $('app').classList.remove('nav-open');
    showLogin();
  }

  /* ---------- Enrutador ---------- */
  function currentKey() {
    const m = /^#\/([\w-]+)/.exec(location.hash);
    return m ? m[1] : 'dashboard';
  }

  function setHeading(key) {
    const v = AC.views[key]; const u = AC.auth.user();
    const h = v.heading ? v.heading(u) : { title: key, subtitle: '' };
    const tone = h.tone === 'red' ? 'var(--danger)' : 'var(--blue-600)';
    $('topTitle').innerHTML = `
      ${h.icon ? `<span class="ic-badge" style="color:${tone}">${AC.icon(h.icon, 40)}</span>` : ''}
      <div><h1>${h.title}</h1><p>${AC.ui.esc(h.subtitle)}</p></div>`;
    document.title = `Gota Cero · ${h.title.replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, '')}`;
  }

  function route() {
    if (!AC.auth.user()) return;
    let key = currentKey();
    if (!AC.views[key]) key = 'dashboard';
    if (!allowed(key)) {
      AC.ui.toast('No tienes permiso para ver esa sección.', 'warn');
      location.replace('#/dashboard'); return;
    }
    buildNav();
    setHeading(key);
    refreshBell();
    $('topDate').innerHTML = `${AC.icon('calendar', 20)}<span>${AC.ui.longDate(new Date())}</span>`;
    $('app').classList.remove('nav-open');

    // Contenedor nuevo en cada ruta: descarta los listeners de la vista anterior
    const old = $('view'); const fresh = old.cloneNode(false);
    old.replaceWith(fresh);
    try {
      AC.views[key].render(fresh);
    } catch (err) {
      console.error(err);
      fresh.innerHTML = '<div class="banner bad" role="alert">Ocurrió un error al mostrar esta sección. Recarga la página; si persiste, exporta un respaldo desde Configuración.</div>';
    }
    if (AC.fx) AC.fx.enter(fresh);
    window.scrollTo(0, 0);
    fresh.focus({ preventScroll: true });
  }

  /* ---------- Eventos globales ---------- */
  function bindChrome() {
    window.addEventListener('hashchange', route);
    $('logoutBtn').addEventListener('click', logout);
    $('menuToggle').addEventListener('click', () => $('app').classList.toggle('nav-open'));
    $('scrim').addEventListener('click', () => $('app').classList.remove('nav-open'));
    $('avatarBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = $('userMenu');
      if (menu.classList.contains('hidden')) refreshUserMenu();   // el contador de secretos se actualiza al abrir
      const open = menu.classList.toggle('hidden') === false;
      $('bellMenu').classList.add('hidden');
      $('avatarBtn').setAttribute('aria-expanded', String(open));
    });
    $('bellBtn').addEventListener('click', (e) => {
      e.stopPropagation(); refreshBell();
      const open = $('bellMenu').classList.toggle('hidden') === false;
      $('bellBtn').setAttribute('aria-expanded', String(open));
      $('userMenu').classList.add('hidden');
    });
    AC.ui.delegate($('bellMenu'), 'click', '[data-route]', (ev, el) => {
      $('bellMenu').classList.add('hidden'); location.hash = `#/${el.dataset.route}`;
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.user-menu-wrap')) { $('userMenu').classList.add('hidden'); $('avatarBtn').setAttribute('aria-expanded', 'false'); }
      if (!e.target.closest('.bell-wrap')) { $('bellMenu').classList.add('hidden'); $('bellBtn').setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('userMenu').classList.add('hidden'); $('bellMenu').classList.add('hidden'); $('app').classList.remove('nav-open'); } });
    AC.ui.delegate($('userMenu'), 'click', '[data-um]', (ev, el) => {
      $('userMenu').classList.add('hidden');
      if (el.dataset.um === 'logout') logout(); else location.hash = '#/config';
    });
  }

  AC.app = { refreshChrome, route, refreshBell };

  /* Si el token del servidor expiró, se regresa al inicio de sesión. */
  let expiredShown = false;
  AC.onSessionExpired = () => {
    if (!AC.auth.user() || expiredShown) return;
    expiredShown = true;
    AC.ui.toast('Tu sesión expiró. Vuelve a iniciar sesión.', 'warn');
    logout();
    setTimeout(() => { expiredShown = false; }, 1000);
  };

  document.addEventListener('DOMContentLoaded', async () => {
    bindLogin(); bindChrome();
    try {
      await AC.store.init();
      if (await AC.auth.restore()) showApp(); else showLogin();
    } finally {
      if (AC.fx) AC.fx.ready();
    }
  });
})(window.AC);
