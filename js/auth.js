/* ==========================================================
   Autenticación y roles

   - Modo servidor (API): el inicio de sesión se valida en PHP con
     password_verify (bcrypt) y se recibe un token de sesión; los
     permisos se vuelven a validar en el servidor en cada operación.
   - Modo local (demostración): las contraseñas se guardan como hash
     SHA-256 con sal; nunca en texto plano.
   ========================================================== */
(function (AC) {
  'use strict';

  /* ---------- Hash de contraseñas (modo local) ---------- */
  function sha256Fallback(ascii) {
    // Implementación compacta de SHA-256 para navegadores sin crypto.subtle
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const bytes = new TextEncoder().encode(ascii);
    const K = []; const H = []; let p = 2; let n = 0;
    const isP = (x) => { for (let f = 2; f * f <= x; f++) if (x % f === 0) return false; return true; };
    while (n < 64) { if (isP(p)) { if (n < 8) H[n] = (Math.pow(p, 1 / 2) * 2 ** 32) | 0; K[n++] = (Math.pow(p, 1 / 3) * 2 ** 32) | 0; } p++; }
    const l = bytes.length; const words = [];
    const withPad = new Uint8Array(((l + 9 + 63) >> 6) << 6); withPad.set(bytes); withPad[l] = 0x80;
    const bits = l * 8; const dv = new DataView(withPad.buffer);
    dv.setUint32(withPad.length - 4, bits >>> 0); dv.setUint32(withPad.length - 8, Math.floor(bits / 2 ** 32));
    for (let i = 0; i < withPad.length; i += 4) words.push(dv.getUint32(i));
    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16); const h = H.slice();
      for (let i = 0; i < 64; i++) {
        if (i >= 16) {
          const w15 = w[i - 15]; const w2 = w[i - 2];
          w[i] = (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0;
        }
        const [a, b, c, d, e, f, g, hh] = h;
        const t1 = (hh + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h.unshift((t1 + t2) | 0); h.pop(); h[4] = (h[4] + t1) | 0;
      }
      for (let i = 0; i < 8; i++) H[i] = (H[i] + h[i]) | 0;
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }

  async function sha256(text) {
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* usa la implementación propia */ }
    return sha256Fallback(text);
  }

  AC.crypto = {
    sha256,
    async makeHash(password) {
      const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map((b) => b.toString(16).padStart(2, '0')).join('');
      return { salt, passHash: await sha256(`${salt}:${password}`) };
    },
    async verify(u, password) { return !!(u.salt && u.passHash) && (await sha256(`${u.salt}:${password}`)) === u.passHash; }
  };

  const SESSION_KEY = 'gotacero.session.v1';

  /* Roles del proyecto: Dirección, Administración, Mantenimiento, Docentes y Alumnos.
     (La misma tabla existe en api/config.php para validar en el servidor.) */
  const ROLES = {
    direccion: { label: 'Administrador (Dirección)', perms: ['*'] },
    administracion: { label: 'Administración', perms: ['dashboard', 'consumo', 'fugas', 'fugas.manage', 'reportes', 'cisternas', 'medidores', 'metas', 'config.school', 'delete'] },
    mantenimiento: { label: 'Mantenimiento', perms: ['dashboard', 'consumo', 'fugas', 'fugas.manage', 'cisternas', 'medidores', 'mantenimiento'] },
    docente: { label: 'Docente', perms: ['dashboard', 'consumo', 'fugas'] },
    alumno: { label: 'Alumno', perms: ['dashboard', 'fugas'] }
  };

  let current = null;

  const auth = {
    ROLES,
    roleLabel: (r) => (ROLES[r] ? ROLES[r].label : r),
    user: () => current,
    can(perm) {
      if (!current) return false;
      const p = ROLES[current.rol] ? ROLES[current.rol].perms : [];
      return p.includes('*') || p.includes(perm);
    },

    /** Datos de contraseña para guardar: en servidor se envía y PHP la convierte a hash. */
    async passwordPatch(password) {
      if (AC.store.isApi()) return { password };
      return AC.crypto.makeHash(password);
    },

    async login(correo, password) {
      correo = String(correo).trim().toLowerCase();
      if (!correo || !password) return { ok: false, error: 'Escribe tu correo y contraseña.' };
      if (AC.store.isApi()) {
        try {
          const j = await AC.store.api('POST', 'login', null, { correo, password });
          AC.store.setToken(j.token);
          await AC.store.loadAll();
          current = AC.store.find('usuarios', j.user.id) || j.user;
          return { ok: true };
        } catch (e) { return { ok: false, error: e.message }; }
      }
      const u = AC.store.all('usuarios').find((x) => x.correo.toLowerCase() === correo);
      if (!u || !(await AC.crypto.verify(u, password))) return { ok: false, error: 'Correo o contraseña incorrectos.' };
      if (u.activo === false) return { ok: false, error: 'Tu cuenta está desactivada. Contacta a Dirección.' };
      current = u;
      try { localStorage.setItem(SESSION_KEY, u.id); } catch (e) { /* sesión solo en memoria */ }
      return { ok: true };
    },

    /** Crea una cuenta nueva con rol Alumno e inicia sesión con ella. */
    async register(nombre, correo, password) {
      nombre = String(nombre).trim().replace(/\s+/g, ' ');
      correo = String(correo).trim().toLowerCase();
      if (nombre.length < 3) return { ok: false, error: 'Escribe tu nombre completo.' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { ok: false, error: 'Escribe un correo válido.' };
      if (String(password).length < 6) return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
      if (AC.store.isApi()) {
        try {
          const j = await AC.store.api('POST', 'register', null, { nombre, correo, password });
          AC.store.setToken(j.token);
          await AC.store.loadAll();
          current = AC.store.find('usuarios', j.user.id) || j.user;
          return { ok: true };
        } catch (e) { return { ok: false, error: e.message }; }
      }
      if (AC.store.all('usuarios').some((x) => x.correo.toLowerCase() === correo)) return { ok: false, error: 'Ya existe una cuenta con ese correo. Inicia sesión.' };
      const u = AC.store.add('usuarios', Object.assign({ nombre, correo, rol: 'alumno', activo: true }, await AC.crypto.makeHash(password)));
      current = u;
      try { localStorage.setItem(SESSION_KEY, u.id); } catch (e) { /* sesión solo en memoria */ }
      return { ok: true };
    },

    async restore() {
      if (AC.store.isApi()) {
        if (!AC.store.hasToken()) return false;
        try {
          const j = await AC.store.api('GET', 'me');
          await AC.store.loadAll();
          current = AC.store.find('usuarios', j.user.id) || j.user;
          return true;
        } catch (e) { AC.store.setToken(null); return false; }
      }
      try {
        const id = localStorage.getItem(SESSION_KEY);
        const u = id && AC.store.find('usuarios', id);
        if (u && u.activo !== false) { current = u; return true; }
      } catch (e) { /* sin acceso */ }
      return false;
    },

    refresh() { if (current) current = AC.store.find('usuarios', current.id) || current; return current; },

    logout() {
      if (AC.store.isApi()) {
        AC.store.api('POST', 'logout').catch(() => { /* la sesión expira sola */ });
        AC.store.setToken(null); AC.store.clearCache();
      }
      current = null;
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* noop */ }
    }
  };

  AC.auth = auth;
})(window.AC);
