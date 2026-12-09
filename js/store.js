/* ==========================================================
   Capa de datos + cálculos
   Entidades (según el diseño del proyecto): Usuario, Cisterna,
   Lectura, Medidor, Consumo, Suministro (toma municipal), Fuga,
   Mantenimiento, Meta, Actividad (bitácora) y Configuración.

   Dos modos de funcionamiento:
   - "api"   → la app se abre desde un servidor web (XAMPP/Apache) y
               los datos viven en MySQL a través de la API PHP (api/).
   - "local" → modo demostración sin servidor (doble clic en index.html):
               los datos viven en el navegador (localStorage).

   Las vistas solo usan all/find/add/update/remove; esta capa decide
   si guarda en el navegador o envía la operación a la API.
   ========================================================== */
(function (AC) {
  'use strict';

  const KEY = 'gotacero.data.v1';
  const TOKEN_KEY = 'gotacero.token.v1';
  const API = 'api/index.php';
  const COLLECTIONS = ['usuarios', 'consumos', 'cisternas', 'lecturas', 'movimientos', 'medidores', 'suministros', 'fugas', 'mantenimientos', 'metas', 'actividades'];

  /* ---------- Utilidades de fecha (siempre en hora local) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const ymdhm = (d) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const ymdhms = (d) => `${ymdhm(d)}:${pad(d.getSeconds())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
  const today = () => ymd(new Date());
  const monthRange = (periodo) => {
    const [y, m] = periodo.split('-').map(Number);
    return { from: `${periodo}-01`, to: ymd(new Date(y, m, 0)), days: new Date(y, m, 0).getDate() };
  };
  const hoursBetween = (a, b) => Math.max(0, (new Date(b) - new Date(a)) / 36e5);

  AC.date = { pad, ymd, ymdhm, ymdhms, parseYmd, addDays, today, monthRange, hoursBetween };

  /* ---------- Valores por omisión ---------- */
  const DEFAULT_SETTINGS = () => ({
    escuela: 'CBTIS No. 166',
    alumnos: 1200,
    trabajadores: 120,
    tarifaM3: 32,             // $ por m³ (1,000 L) según el recibo del ayuntamiento
    diasSinLectura: 3,        // días sin lectura de un medidor que disparan alerta
    umbralPerdidas: 12,       // % de diferencia entrada − consumo medido que sugiere fugas ocultas
    lineaBase: 2100,          // L/día antes del programa (para estimar el ahorro)
    metaDiaria: 1500,         // L/día objetivo
    umbralNivelBajo: 25,      // % de cisterna que dispara alerta
    umbralConsumo: 1.4,       // veces el promedio de 14 días que dispara alerta
    caudalFuga: { Baja: 5, Media: 30, Alta: 120 }, // L/hora estimados por prioridad
    areas: ['Dirección', 'Administración', 'Aulas – Edificio A', 'Aulas – Edificio B', 'Baños', 'Cafetería', 'Laboratorio', 'Jardines', 'Canchas', 'Mantenimiento'],
    ubicaciones: ['Área Norte', 'Área Sur', 'Edificio A', 'Edificio B', 'Baños de alumnos', 'Cafetería', 'Jardines', 'Canchas deportivas', 'Cuarto de bombas', 'Laboratorio', 'Dirección y oficinas']
  });

  /* Tinacos de la escuela: todos de 2,000 L */
  const TINACO_LITROS = 2000;
  const TINACOS = [['tq1', 'Tinaco 1', 'Edificio A'], ['tq2', 'Tinaco 2', 'Edificio B'], ['tq3', 'Tinaco 3', 'Baños de alumnos'],
    ['tq4', 'Tinaco 4', 'Cafetería'], ['tq5', 'Tinaco 5', 'Laboratorio'], ['tq6', 'Tinaco 6', 'Dirección y oficinas']];
  const tinacoRecords = () => TINACOS.map(([id, nombre, ubicacion]) => ({ id, nombre, ubicacion, tipo: 'Tinaco', capacidad: TINACO_LITROS, estado: 'Activa' }));

  /* ---------- Datos de demostración ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seed() {
    const rnd = mulberry32(20261118);
    const now = new Date();
    const settings = DEFAULT_SETTINGS();
    const db = { version: 3, settings, tinacosV4: true };
    COLLECTIONS.forEach((c) => (db[c] = []));
    let n = 0;
    const id = (p) => `${p}${++n}`;

    // Las contraseñas de demostración se convierten a hash al cargar (nunca se guardan en texto plano).
    db.usuarios = [
      { id: 'u1', nombre: 'Matus', correo: 'matus@escuela.edu', rol: 'direccion', password: 'gota123', activo: true },
      { id: 'u2', nombre: 'Marta Vázquez', correo: 'marta@escuela.edu', rol: 'administracion', password: 'gota123', activo: true },
      { id: 'u3', nombre: 'Luis Ramírez', correo: 'luis@escuela.edu', rol: 'mantenimiento', password: 'gota123', activo: true },
      { id: 'u4', nombre: 'Ana Torres', correo: 'ana@escuela.edu', rol: 'docente', password: 'gota123', activo: true },
      { id: 'u5', nombre: 'Pedro Díaz', correo: 'pedro@escuela.edu', rol: 'alumno', password: 'gota123', activo: true }
    ];

    // Cisternas
    db.cisternas = [
      { id: 'ci1', nombre: 'Cisterna 1', ubicacion: 'Área Norte', tipo: 'Cisterna', capacidad: 20000, estado: 'Activa' },
      { id: 'ci2', nombre: 'Cisterna 2', ubicacion: 'Área Sur', tipo: 'Cisterna', capacidad: 10000, estado: 'Activa' }
    ].concat(tinacoRecords());

    // Medidores de agua: uno de entrada (toma municipal) y submedidores por área
    db.medidores = [
      { id: 'md0', codigo: 'M-00', nombre: 'Toma municipal', tipo: 'Entrada', area: '', ubicacion: 'Acceso principal', lecturaInicial: 1250000, estado: 'Activo', notas: 'Medidor del ayuntamiento' },
      { id: 'md1', codigo: 'M-01', nombre: 'Edificio A', tipo: 'Consumo', area: 'Aulas – Edificio A', ubicacion: 'Edificio A, planta baja', lecturaInicial: 48210, estado: 'Activo', notas: '' },
      { id: 'md2', codigo: 'M-02', nombre: 'Edificio B', tipo: 'Consumo', area: 'Aulas – Edificio B', ubicacion: 'Edificio B, planta baja', lecturaInicial: 31500, estado: 'Activo', notas: '' },
      { id: 'md3', codigo: 'M-03', nombre: 'Baños generales', tipo: 'Consumo', area: 'Baños', ubicacion: 'Módulo de baños', lecturaInicial: 77320, estado: 'Activo', notas: '' },
      { id: 'md4', codigo: 'M-04', nombre: 'Cafetería', tipo: 'Consumo', area: 'Cafetería', ubicacion: 'Cocina', lecturaInicial: 15040, estado: 'Activo', notas: '' },
      { id: 'md5', codigo: 'M-05', nombre: 'Laboratorio', tipo: 'Consumo', area: 'Laboratorio', ubicacion: 'Laboratorio de química', lecturaInicial: 8300, estado: 'Activo', notas: '' },
      { id: 'md6', codigo: 'M-06', nombre: 'Riego de jardines', tipo: 'Consumo', area: 'Jardines', ubicacion: 'Jardín central', lecturaInicial: 22650, estado: 'Activo', notas: '' }
    ];
    const meterOf = {}; db.medidores.forEach((m) => { if (m.area) meterOf[m.area] = m; });
    const running = {}; db.medidores.forEach((m) => { running[m.id] = m.lecturaInicial; });
    const dayTotal = {};

    // Consumos de los últimos 90 días
    const areas = settings.areas;
    for (let i = 89; i >= 0; i--) {
      const d = addDays(now, -i);
      const dow = d.getDay();
      let total; let parts;
      if (i === 0) { total = 1250; parts = [['Aulas – Edificio A', 380], ['Aulas – Edificio B', 180], ['Baños', 390], ['Cafetería', 300]]; }
      else if (i === 1) { total = 1116; parts = [['Aulas – Edificio A', 300], ['Aulas – Edificio B', 150], ['Baños', 330], ['Laboratorio', 170], ['Jardines', 166]]; }
      else {
        const weekend = dow === 0 || dow === 6;
        total = weekend ? 520 + rnd() * 260 : 950 + rnd() * 380;
        total = Math.round(total / 5) * 5;
        // Entre semana se leen todos los submedidores (+ un área sin medidor); en fin de semana, cuatro.
        const metered = Object.keys(meterOf).sort(() => rnd() - 0.5);
        const others = areas.filter((a) => !meterOf[a]).sort(() => rnd() - 0.5);
        const pool = weekend ? metered.slice(0, 4) : metered.concat(others.slice(0, 1));
        const w = pool.map(() => 0.5 + rnd());
        const sw = w.reduce((a, b) => a + b, 0);
        let left = total;
        parts = pool.map((a, idx) => {
          const v = idx === pool.length - 1 ? left : Math.round((total * w[idx] / sw) / 5) * 5;
          left -= v; return [a, v];
        });
      }
      parts.forEach(([area, litros], idx) => {
        const m = meterOf[area];
        const rec = {
          id: id('c'), fecha: ymd(d), area, medidorId: m ? m.id : '', lecturaInicial: '', lecturaFinal: '', litros, obs: '', usuarioId: 'u3',
          creado: `${ymd(d)}T${pad(8 + idx * 2)}:${pad(10 + idx * 7)}`
        };
        if (m) { rec.lecturaInicial = running[m.id]; running[m.id] += litros; rec.lecturaFinal = running[m.id]; }
        db.consumos.push(rec);
      });
      dayTotal[ymd(d)] = total;
    }
    // Suministro del ayuntamiento (lunes y jueves): llena las cisternas para los días siguientes,
    // con un 5–10 % adicional (pérdidas normales de la red interna).
    const supplyDays = Object.keys(dayTotal).filter((k) => [1, 4].includes(parseYmd(k).getDay()));
    supplyDays.forEach((k, i) => {
      const end = supplyDays[i + 1] || ymd(addDays(parseYmd(k), parseYmd(k).getDay() === 1 ? 3 : 4));
      let need = 0;
      for (let x = parseYmd(k); ymd(x) < end; x = addDays(x, 1)) need += dayTotal[ymd(x)] != null ? dayTotal[ymd(x)] : 1000;
      const litrosIn = Math.round(need * (1.05 + rnd() * 0.05) / 10) * 10;
      const ini = running.md0; running.md0 += litrosIn;
      db.suministros.push({ id: id('s'), fecha: k, medidorId: 'md0', lecturaInicial: ini, lecturaFinal: running.md0, litros: litrosIn, costo: Math.round(litrosIn / 1000 * settings.tarifaM3), notas: '', usuarioId: 'u3' });
    });
    const todayC = db.consumos.filter((c) => c.fecha === ymd(now));
    if (todayC[0]) todayC[0].creado = `${ymd(now)}T10:24`;

    // Lecturas de nivel
    [['ci1', 80], ['ci2', 74]].forEach(([cid, last]) => {
      const vals = [last];
      for (let i = 1; i <= 14; i++) {
        const prev = vals[0];
        vals.unshift(Math.max(28, Math.min(96, Math.round(prev + (rnd() - 0.45) * 12))));
      }
      vals.forEach((pct, idx) => {
        const daysAgo = (vals.length - 1 - idx) + 2; // la última lectura fue hace 2 días
        db.lecturas.push({ id: id('l'), cisternaId: cid, fecha: `${ymd(addDays(now, -daysAgo))}T09:12`, nivel: pct, usuarioId: 'u3' });
      });
    });

    // Tinacos: nivel inicial y algunos movimientos de ejemplo (hace 2 días y ayer)
    const d2 = ymd(addDays(now, -2)); const d1 = ymd(addDays(now, -1));
    [['tq1', 55], ['tq2', 40], ['tq3', 70], ['tq4', 25], ['tq5', 85], ['tq6', 60]].forEach(([tid, pct]) => {
      db.lecturas.push({ id: id('l'), cisternaId: tid, fecha: `${d2}T08:00:00`, nivel: pct, usuarioId: 'u3', movimientoId: '' });
    });
    const level = (cid) => Number(db.lecturas.filter((l) => l.cisternaId === cid).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0].nivel);
    const cap = (cid) => db.cisternas.find((c) => c.id === cid).capacidad;
    const demoMove = (fecha, tipo, origenId, destinoId, litros, notas) => {
      const mid = id('w');
      db.movimientos.push({ id: mid, fecha, tipo, origenId, destinoId, litros, origenNombre: origenId ? db.cisternas.find((c) => c.id === origenId).nombre : '', destinoNombre: destinoId ? db.cisternas.find((c) => c.id === destinoId).nombre : '', notas, usuarioId: 'u3' });
      [[origenId, -1], [destinoId, 1]].forEach(([cid, sg]) => {
        if (!cid) return;
        const nivel = Math.round(Math.max(0, Math.min(100, level(cid) + sg * litros / cap(cid) * 100)) * 100) / 100;
        db.lecturas.push({ id: id('l'), cisternaId: cid, fecha, nivel, usuarioId: 'u3', movimientoId: mid });
      });
    };
    demoMove(`${d2}T09:30:00`, 'Traspaso', 'ci1', 'tq4', 1200, 'Llenado para la cafetería');
    demoMove(`${d2}T13:10:00`, 'Gasto', 'tq3', '', 650, 'Limpieza de baños');
    demoMove(`${d1}T07:45:00`, 'Llegada', '', 'tq2', 900, 'Pipa del ayuntamiento');
    demoMove(`${d1}T10:20:00`, 'Traspaso', 'ci2', 'tq1', 800, '');
    demoMove(`${d1}T16:05:00`, 'Gasto', 'tq4', '', 480, 'Preparación de alimentos');

    // Fugas
    const f1 = { id: id('f'), folio: 4, fecha: `${ymd(addDays(now, -1))}T15:17`, ubicacion: 'Baños de alumnos · Mujeres · Servicios escolares', descripcion: 'Fuga en la llave del lavabo, gotea constantemente.', prioridad: 'Media', foto: '', estado: 'Pendiente', reportadoPor: 'u4', atendida: '', resuelta: '', notas: '' };
    const f2 = { id: id('f'), folio: 3, fecha: `${ymd(addDays(now, -14))}T10:05`, ubicacion: 'Baños de alumnos · Hombres · Cancha', descripcion: 'Sanitario con descarga continua.', prioridad: 'Alta', foto: '', estado: 'Resuelta', reportadoPor: 'u4', atendida: `${ymd(addDays(now, -14))}T10:40`, resuelta: `${ymd(addDays(now, -14))}T16:05`, notas: 'Se cambió el flotador.' };
    const f3 = { id: id('f'), folio: 2, fecha: `${ymd(addDays(now, -30))}T08:30`, ubicacion: 'Jardines', descripcion: 'Manguera de riego rota.', prioridad: 'Media', foto: '', estado: 'Resuelta', reportadoPor: 'u5', atendida: `${ymd(addDays(now, -30))}T11:00`, resuelta: `${ymd(addDays(now, -29))}T04:30`, notas: 'Se reemplazó la manguera.' };
    const f4 = { id: id('f'), folio: 1, fecha: `${ymd(addDays(now, -47))}T13:20`, ubicacion: 'Laboratorio de cómputo', descripcion: 'Goteo en el lavabo junto a la entrada.', prioridad: 'Baja', foto: '', estado: 'Resuelta', reportadoPor: 'u2', atendida: `${ymd(addDays(now, -47))}T14:00`, resuelta: `${ymd(addDays(now, -47))}T16:20`, notas: '' };
    db.fugas.push(f1, f2, f3, f4);

    // Mantenimiento
    db.mantenimientos = [
      { id: id('m'), fecha: ymd(addDays(now, -14)), actividad: 'Reparar descarga de sanitario', responsable: 'Luis Ramírez', estado: 'Completado', fugaId: f2.id, costo: 350, notas: '' },
      { id: id('m'), fecha: ymd(addDays(now, -29)), actividad: 'Cambiar manguera de riego', responsable: 'Luis Ramírez', estado: 'Completado', fugaId: f3.id, costo: 420, notas: '' },
      { id: id('m'), fecha: ymd(addDays(now, 5)), actividad: 'Revisión preventiva de bomba', responsable: 'Luis Ramírez', estado: 'Pendiente', fugaId: '', costo: 0, notas: 'Revisar presión y sellos.' },
      { id: id('m'), fecha: ymd(addDays(now, 1)), actividad: 'Limpieza de cisterna principal', responsable: 'Luis Ramírez', estado: 'En proceso', fugaId: '', costo: 0, notas: '' }
    ];

    // Metas (mes actual y anterior)
    const cur = ymd(now).slice(0, 7);
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    db.metas = [
      { id: id('g'), periodo: cur, porcentaje: 20, litrosObjetivo: 36000, notas: 'Reducir 20 % frente a la línea base.' },
      { id: id('g'), periodo: ymd(prevDate).slice(0, 7), porcentaje: 15, litrosObjetivo: 38000, notas: '' }
    ];

    // Actividades (bitácora)
    db.actividades = [
      { id: id('a'), fecha: `${ymd(now)}T10:24`, texto: 'Se registró un nuevo consumo: 1,250 L', tipo: 'consumo', usuarioId: 'u3' },
      { id: id('a'), fecha: f1.fecha, texto: 'Se reportó la fuga F-0004 en Baños de alumnos · Mujeres · Servicios escolares', tipo: 'fuga', usuarioId: 'u4' },
      { id: id('a'), fecha: `${ymd(addDays(now, -2))}T09:12`, texto: 'Se actualizó el nivel de cisterna: 78%', tipo: 'cisterna', usuarioId: 'u3' },
      { id: id('a'), fecha: `${ymd(addDays(now, -14))}T16:05`, texto: 'Se resolvió la fuga F-0003 en Baños de alumnos · Hombres · Cancha', tipo: 'fuga', usuarioId: 'u3' },
      { id: id('a'), fecha: `${ymd(addDays(now, -16))}T11:30`, texto: 'Se dio de alta el medidor M-06 Riego de jardines', tipo: 'medidor', usuarioId: 'u2' }
    ];
    return db;
  }

  /* ---------- Estado ---------- */
  let db = null;
  let mode = 'local';
  let memoryOnly = false;
  let token = null;

  const emptyDb = () => { const d = { version: 3, settings: DEFAULT_SETTINGS() }; COLLECTIONS.forEach((c) => (d[c] = [])); return d; };

  /** Completa campos faltantes y migra datos de versiones anteriores. */
  function normalize(d) {
    const base = DEFAULT_SETTINGS();
    d.settings = Object.assign(base, d.settings || {});
    d.settings.caudalFuga = Object.assign(base.caudalFuga, (d.settings || {}).caudalFuga || {});
    COLLECTIONS.forEach((c) => { if (!Array.isArray(d[c])) d[c] = []; });
    let maxFolio = d.fugas.reduce((a, f) => Math.max(a, Number(f.folio) || 0), 0);
    d.fugas.slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).forEach((f) => {
      if (f.estado === 'Abierta') f.estado = 'Pendiente';
      if (!f.folio) f.folio = ++maxFolio;
    });
    // v3: las pipas se sustituyeron por medidores de agua
    delete d.pipas;
    ['costoPipa', 'capacidadPipa'].forEach((k) => delete d.settings[k]);
    d.consumos.forEach((c) => { if (c.medidorId === undefined) c.medidorId = ''; delete c.cisternaId; });
    d.cisternas.forEach((c) => { if (!c.tipo) c.tipo = 'Cisterna'; });
    if ((d.version || 1) < 3) {
      // Datos de versiones anteriores: las lecturas de cisterna no corresponden a medidores
      d.consumos.forEach((c) => { if (!c.medidorId) { c.lecturaInicial = ''; c.lecturaFinal = ''; } });
      if (!d.medidores.length) d.medidores.push({ id: 'md0', codigo: 'M-00', nombre: 'Toma municipal', tipo: 'Entrada', area: '', ubicacion: 'Acceso principal', lecturaInicial: 0, estado: 'Activo', notas: '' });
    }
    // La cuenta de Dirección de demostración anterior se reemplaza por la de Matus (administrador)
    const old = d.usuarios.find((u) => u.correo === 'shadday@escuela.edu');
    if (old) {
      if (d.usuarios.some((u) => u.correo === 'matus@escuela.edu')) d.usuarios.splice(d.usuarios.indexOf(old), 1);
      else Object.assign(old, { nombre: 'Matus', correo: 'matus@escuela.edu', rol: 'direccion', activo: true });
    }
    d.version = 3;
    return d;
  }

  /* ---------- Persistencia local ---------- */
  function loadLocal() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        db = normalize(JSON.parse(raw));
        if (!db.tinacosV4) {
          // v4: se agregan los tinacos una sola vez
          if (!db.cisternas.some((c) => c.tipo === 'Tinaco')) db.cisternas.push(...tinacoRecords().filter((t) => !db.cisternas.some((c) => c.id === t.id)));
          db.tinacosV4 = true; saveLocal();
        }
        return;
      }
    } catch (e) { /* datos corruptos o sin acceso: se regeneran */ }
    db = seed();
    saveLocal();
  }

  function saveLocal() {
    if (mode !== 'local' || memoryOnly) return true;
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      return true;
    } catch (e) {
      memoryOnly = e && e.name !== 'QuotaExceededError';
      if (AC.onStorageError) AC.onStorageError(e);
      return false;
    }
  }

  /** En modo local, convierte contraseñas en texto plano a hash con sal. */
  async function hashLocalPasswords() {
    let changed = false;
    for (const u of db.usuarios) {
      if (u.password) { Object.assign(u, await AC.crypto.makeHash(u.password)); delete u.password; changed = true; }
    }
    if (changed) saveLocal();
  }

  /* ---------- Cliente de la API ---------- */
  async function api(method, r, params, body) {
    let url = `${API}?r=${encodeURIComponent(r)}`;
    if (params) url += `&${new URLSearchParams(params)}`;
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers['X-Auth-Token'] = token;
    let res; let j = null;
    try {
      res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, cache: 'no-store' });
    } catch (e) { throw new Error('No hay conexión con el servidor.'); }
    try { j = await res.json(); } catch (e) { /* respuesta no JSON */ }
    if (!res.ok || !j || j.ok === false) {
      const err = new Error((j && j.error) || `Error del servidor (${res.status}).`);
      err.status = res.status;
      if (res.status === 401 && r !== 'login' && AC.onSessionExpired) AC.onSessionExpired();
      throw err;
    }
    return j;
  }

  /** Ejecuta la escritura en el servidor; si falla, deshace el cambio local. */
  function sync(promise, onOk, rollback) {
    promise.then((j) => { if (onOk) onOk(j); }).catch((e) => {
      if (rollback) rollback();
      if (AC.onSyncError) AC.onSyncError(e);
    });
  }

  const uid = (p) => `${p || 'x'}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  /** Avisa a la interfaz (campana de alertas) que cambiaron los datos. */
  const notify = () => { if (AC.app && AC.app.refreshBell) setTimeout(AC.app.refreshBell, 0); };
  const nextFolio = () => db.fugas.reduce((a, f) => Math.max(a, Number(f.folio) || 0), 0) + 1;

  const store = {
    COLLECTIONS,
    uid,
    api,
    mode: () => mode,
    isApi: () => mode === 'api',

    /** Detecta si hay servidor (API) disponible y carga los datos locales si no. */
    async init() {
      if (/^https?:$/.test(location.protocol)) {
        try {
          const r = await fetch(`${API}?r=ping`, { cache: 'no-store' });
          const j = r.ok ? await r.json() : null;
          if (j && j.ok && j.app === 'gotacero') mode = 'api';
        } catch (e) { /* sin servidor: modo local */ }
      }
      if (mode === 'local') { loadLocal(); await hashLocalPasswords(); }
      else {
        db = emptyDb();
        try { token = sessionStorage.getItem(TOKEN_KEY); } catch (e) { token = null; }
      }
    },

    /* --- Sesión con la API --- */
    setToken(t) { token = t; try { if (t) sessionStorage.setItem(TOKEN_KEY, t); else sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* noop */ } },
    hasToken: () => !!token,
    async loadAll() {
      const j = await api('GET', 'data');
      db = normalize(Object.assign(emptyDb(), j.data));
    },
    clearCache() { if (mode === 'api') db = emptyDb(); },

    /* --- CRUD --- */
    all: (name) => db[name],
    find: (name, id) => db[name].find((x) => x.id === id),

    add(name, obj) {
      const rec = Object.assign({ id: uid(name[0]) }, obj);
      if (name === 'fugas' && !rec.folio) rec.folio = nextFolio();
      db[name].push(rec); notify();
      if (mode === 'local') { saveLocal(); return rec; }
      sync(api('POST', name, null, rec), (j) => Object.assign(rec, j.data), () => {
        const i = db[name].indexOf(rec); if (i >= 0) db[name].splice(i, 1);
      });
      return rec;
    },

    /** Igual que add, pero espera la respuesta del servidor (p. ej. para obtener el folio real). */
    async addAsync(name, obj) {
      if (mode === 'local') return store.add(name, obj);
      const rec = Object.assign({ id: uid(name[0]) }, obj);
      const j = await api('POST', name, null, rec);
      const saved = Object.assign(rec, j.data);
      db[name].push(saved);
      return saved;
    },

    update(name, id, patch) {
      const rec = db[name].find((x) => x.id === id);
      if (!rec) return null;
      const before = Object.assign({}, rec);
      Object.assign(rec, patch); notify();
      if (mode === 'local') { saveLocal(); return rec; }
      sync(api('PUT', name, { id }, patch), (j) => Object.assign(rec, j.data), () => {
        Object.keys(rec).forEach((k) => delete rec[k]); Object.assign(rec, before);
      });
      return rec;
    },

    remove(name, id) {
      const i = db[name].findIndex((x) => x.id === id);
      if (i < 0) return false;
      const [rec] = db[name].splice(i, 1); notify();
      if (mode === 'local') { saveLocal(); return true; }
      sync(api('DELETE', name, { id }), null, () => db[name].splice(i, 0, rec));
      return true;
    },

    /**
     * Mueve agua entre depósitos y genera las lecturas resultantes.
     * tipo: Traspaso (origen → destino) · Llegada (→ destino) · Gasto (origen →)
     */
    async moveWater(p) {
      const litros = Math.round(Number(p.litros));
      const body = { tipo: p.tipo, origenId: p.tipo === 'Llegada' ? '' : p.origenId || '', destinoId: p.tipo === 'Gasto' ? '' : p.destinoId || '', litros, notas: (p.notas || '').trim() };
      if (mode === 'api') {
        const j = await api('POST', 'movimientos', null, body);
        db.movimientos.push(j.data); (j.lecturas || []).forEach((l) => db.lecturas.push(l)); notify();
        return j.data;
      }
      const err = calc.checkMove(body);
      if (err) throw new Error(err);
      const fecha = ymdhms(new Date()); const u = AC.auth && AC.auth.user();
      const o = body.origenId ? store.find('cisternas', body.origenId) : null;
      const d = body.destinoId ? store.find('cisternas', body.destinoId) : null;
      const mov = Object.assign({ id: uid('w'), fecha, origenNombre: o ? o.nombre : '', destinoNombre: d ? d.nombre : '', usuarioId: u ? u.id : '' }, body);
      [[o, -1], [d, 1]].forEach(([t, sg]) => {
        if (!t) return;
        const nivel = Math.round(Math.max(0, Math.min(100, (calc.tankLiters(t.id) + sg * litros) / t.capacidad * 100)) * 100) / 100;
        db.lecturas.push({ id: uid('l'), cisternaId: t.id, fecha, nivel, usuarioId: mov.usuarioId, movimientoId: mov.id });
      });
      db.movimientos.push(mov); notify(); saveLocal();
      return mov;
    },

    settings: () => db.settings,
    setSettings(patch) {
      const before = JSON.parse(JSON.stringify(db.settings));
      Object.assign(db.settings, patch);
      if (mode === 'local') { saveLocal(); return; }
      sync(api('PUT', 'settings', null, patch), null, () => { db.settings = before; });
    },

    /** Bitácora de actividades: conserva fecha, usuario y acción. */
    log(texto, tipo) {
      const u = AC.auth && AC.auth.user();
      const rec = { id: uid('a'), fecha: ymdhm(new Date()), texto, tipo: tipo || 'sistema', usuarioId: u ? u.id : '' };
      db.actividades.unshift(rec);
      if (mode === 'local') {
        if (db.actividades.length > 500) db.actividades.length = 500;
        saveLocal(); return;
      }
      sync(api('POST', 'actividades', null, rec), null, null);
    },

    /** Bitácora técnica de auditoría (servidor) o actividades (modo local). */
    async audit() {
      if (mode === 'api') { const j = await api('GET', 'bitacora'); return j.data; }
      return db.actividades.map((a) => ({ fecha: a.fecha, usuarioId: a.usuarioId, accion: a.tipo, detalle: a.texto }));
    },

    /* --- Respaldos y mantenimiento de datos --- */
    seed,
    async reset() {
      if (mode === 'api') { await api('POST', 'restore', null, seed()); return; }
      db = seed(); memoryOnly = false; await hashLocalPasswords(); saveLocal();
    },
    async clearOperational() {
      if (mode === 'api') { await api('POST', 'clear'); await store.loadAll(); return; }
      ['consumos', 'lecturas', 'movimientos', 'suministros', 'fugas', 'mantenimientos', 'metas', 'actividades'].forEach((c) => (db[c] = []));
      saveLocal();
    },
    async exportJSON() {
      if (mode === 'api') { const j = await api('GET', 'backup'); return JSON.stringify(j.data, null, 2); }
      return JSON.stringify(db, null, 2);
    },
    async importJSON(text) {
      const d = JSON.parse(text);
      if (!d || typeof d !== 'object' || !Array.isArray(d.usuarios) || !d.usuarios.some((u) => u.rol === 'direccion' && u.activo !== false)) {
        throw new Error('El archivo no es un respaldo válido de Gota Cero.');
      }
      if (mode === 'api') { await api('POST', 'restore', null, d); return; }
      db = normalize(d); await hashLocalPasswords(); saveLocal();
    },
    isMemoryOnly: () => memoryOnly
  };

  /* ---------- Cálculos ---------- */
  const calc = {
    consumos(from, to, area) {
      return db.consumos.filter((c) => c.fecha >= from && c.fecha <= to && (!area || c.area === area));
    },
    sum(from, to, area) {
      return calc.consumos(from, to, area).reduce((a, c) => a + Number(c.litros || 0), 0);
    },
    dailySeries(from, to, area) {
      const map = {};
      calc.consumos(from, to, area).forEach((c) => { map[c.fecha] = (map[c.fecha] || 0) + Number(c.litros || 0); });
      const out = [];
      for (let d = parseYmd(from); ymd(d) <= to; d = addDays(d, 1)) out.push({ fecha: ymd(d), litros: map[ymd(d)] || 0 });
      return out;
    },
    byArea(from, to) {
      const map = {};
      calc.consumos(from, to).forEach((c) => { map[c.area] = (map[c.area] || 0) + Number(c.litros || 0); });
      return Object.keys(map).map((area) => ({ area, litros: map[area] })).sort((a, b) => b.litros - a.litros);
    },
    daysBetween(from, to) { return Math.round((parseYmd(to) - parseYmd(from)) / 864e5) + 1; },

    /** Agua recibida por la toma municipal (medidores de entrada) y gasto del periodo. */
    supply(from, to) {
      const list = db.suministros.filter((s) => s.fecha >= from && s.fecha <= to);
      const litros = list.reduce((a, s) => a + Number(s.litros || 0), 0);
      const recibos = list.reduce((a, s) => a + Number(s.costo || 0), 0);
      const consumo = calc.sum(from, to);
      return {
        list, litros,
        dias: new Set(list.map((s) => s.fecha)).size,
        gasto: recibos || Math.round(litros / 1000 * db.settings.tarifaM3),
        gastoConsumo: Math.round(consumo / 1000 * db.settings.tarifaM3)
      };
    },

    /** Gasto estimado de una cantidad de litros según la tarifa por m³. */
    cost(litros) { return Math.round(Number(litros || 0) / 1000 * db.settings.tarifaM3); },

    /** Balance hídrico: lo que entra por la toma vs. lo que miden los submedidores/registros. */
    balance(from, to) {
      const entrada = calc.supply(from, to).litros;
      const consumo = calc.sum(from, to);
      const perdidas = entrada - consumo;
      return { entrada, consumo, perdidas, pct: entrada ? perdidas / entrada * 100 : null };
    },

    /* --- Medidores --- */
    meterReadings(m) {
      const src = m.tipo === 'Entrada' ? db.suministros : db.consumos;
      return src.filter((r) => r.medidorId === m.id && r.lecturaFinal !== '' && r.lecturaFinal !== null && r.lecturaFinal !== undefined)
        .map((r) => ({ id: r.id, fecha: r.fecha, creado: r.creado || r.fecha, lecturaInicial: Number(r.lecturaInicial), lecturaFinal: Number(r.lecturaFinal), litros: Number(r.litros || 0) }))
        .sort((a, b) => (a.fecha === b.fecha ? (a.creado < b.creado ? -1 : 1) : (a.fecha < b.fecha ? -1 : 1)));
    },
    meterStats(m) {
      const rs = calc.meterReadings(m);
      const last = rs[rs.length - 1] || null;
      const t = today();
      const series = calc.daysRange(ymd(addDays(parseYmd(t), -13)), t).map((f) => ({ fecha: f, litros: rs.filter((r) => r.fecha === f).reduce((a, r) => a + r.litros, 0) }));
      const mes = t.slice(0, 7);
      return {
        lectura: last ? last.lecturaFinal : Number(m.lecturaInicial || 0),
        fecha: last ? last.fecha : null,
        dias: last ? calc.daysBetween(last.fecha, t) - 1 : null,
        hoy: rs.filter((r) => r.fecha === t).reduce((a, r) => a + r.litros, 0),
        mes: rs.filter((r) => r.fecha.slice(0, 7) === mes).reduce((a, r) => a + r.litros, 0),
        series, total: rs.length
      };
    },
    daysRange(from, to) { const out = []; for (let d = parseYmd(from); ymd(d) <= to; d = addDays(d, 1)) out.push(ymd(d)); return out; },
    byMeter(from, to) {
      return db.medidores.map((m) => {
        const litros = calc.meterReadings(m).filter((r) => r.fecha >= from && r.fecha <= to).reduce((a, r) => a + r.litros, 0);
        return { medidor: m, litros };
      }).sort((a, b) => b.litros - a.litros);
    },

    lastReading(cid) {
      return db.lecturas.filter((l) => l.cisternaId === cid).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0] || null;
    },
    /** Litros actuales de un depósito según su última lectura (0 si no tiene). */
    tankLiters(cid) {
      const c = db.cisternas.find((x) => x.id === cid); const l = calc.lastReading(cid);
      return c && l ? Math.round(Number(l.nivel) * c.capacidad) / 100 : 0;
    },
    /** Valida un movimiento de agua; devuelve el mensaje de error o '' si es válido. */
    checkMove(b) {
      const fmt = (n) => `${Math.floor(n).toLocaleString('es-MX')} L`;
      const litros = Number(b.litros);
      if (!(litros >= 1) || Math.round(litros) !== litros) return 'Escribe una cantidad entera de litros mayor a 0.';
      const needO = b.tipo !== 'Llegada'; const needD = b.tipo !== 'Gasto';
      if (needO && !b.origenId) return b.tipo === 'Gasto' ? 'Elige el depósito del que se gastó el agua.' : 'Elige el depósito que entrega el agua.';
      if (needD && !b.destinoId) return 'Elige el depósito que recibe el agua.';
      if (needO && needD && b.origenId === b.destinoId) return 'El origen y el destino deben ser diferentes.';
      const o = needO ? db.cisternas.find((c) => c.id === b.origenId) : null;
      const d = needD ? db.cisternas.find((c) => c.id === b.destinoId) : null;
      if ((needO && !o) || (needD && !d)) return 'El depósito indicado no existe.';
      if (o && litros > Math.floor(calc.tankLiters(o.id))) return `${o.nombre} solo tiene ${fmt(calc.tankLiters(o.id))} disponibles.`;
      if (d) { const free = d.capacidad - calc.tankLiters(d.id); if (litros > Math.floor(free)) return `En ${d.nombre} solo caben ${fmt(Math.max(0, free))} más (capacidad ${fmt(d.capacidad)}).`; }
      return '';
    },
    /** Resumen de movimientos de un periodo (por día). */
    moves(from, to) {
      return db.movimientos.filter((m) => m.fecha.slice(0, 10) >= from && m.fecha.slice(0, 10) <= to).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    },
    tankLevels(tipo) {
      const items = db.cisternas.filter((c) => !tipo || (c.tipo || 'Cisterna') === tipo).map((c) => {
        const l = calc.lastReading(c.id);
        const litros = l ? Math.round(c.capacidad * Number(l.nivel)) / 100 : null;
        return { cisterna: c, pct: l ? Math.round(Number(l.nivel)) : null, nivel: l ? Number(l.nivel) : null, litros, fecha: l ? l.fecha : null };
      });
      const withData = items.filter((i) => i.pct !== null);
      const cap = withData.reduce((a, i) => a + Number(i.cisterna.capacidad), 0);
      const pct = cap ? Math.round(withData.reduce((a, i) => a + i.pct * i.cisterna.capacidad, 0) / cap) : null;
      return { pct, items };
    },

    activeLeaks: () => db.fugas.filter((f) => f.estado !== 'Resuelta'),
    leakAttentionHours(f) { return f.estado === 'Resuelta' && f.resuelta ? hoursBetween(f.fecha, f.resuelta) : null; },
    leakWasteLiters(f) {
      const flow = db.settings.caudalFuga[f.prioridad] || 0;
      const end = f.resuelta || ymdhm(new Date());
      return Math.round(flow * hoursBetween(f.fecha, end));
    },

    alerts() {
      const s = db.settings; const out = [];
      calc.activeLeaks().forEach((f) => out.push({ tipo: 'fuga', sev: f.prioridad === 'Alta' ? 'bad' : 'warn', texto: `Fuga ${AC.ui ? AC.ui.folio(f) : ''} ${f.estado === 'En atención' ? 'en atención' : 'pendiente'} en ${f.ubicacion}`, ref: f.id, ruta: 'fugas' }));
      calc.tankLevels().items.forEach((i) => {
        if (i.pct !== null && i.pct < s.umbralNivelBajo) out.push({ tipo: 'nivel', sev: 'bad', texto: `${i.cisterna.nombre} con nivel bajo (${i.pct}%)`, ref: i.cisterna.id, ruta: 'cisternas' });
      });
      const t = today();
      const hoy = calc.sum(t, t);
      const prev = calc.dailySeries(ymd(addDays(parseYmd(t), -14)), ymd(addDays(parseYmd(t), -1)));
      const avg = prev.reduce((a, d) => a + d.litros, 0) / (prev.length || 1);
      if (avg > 0 && hoy > avg * s.umbralConsumo) out.push({ tipo: 'consumo', sev: 'warn', texto: `Consumo de hoy (${hoy.toLocaleString('es-MX')} L) por encima de lo normal (prom. ${Math.round(avg).toLocaleString('es-MX')} L)`, ref: '', ruta: 'reportes' });
      // Medidores sin lectura reciente
      db.medidores.filter((m) => m.estado === 'Activo').forEach((m) => {
        const st = calc.meterStats(m);
        const lim = m.tipo === 'Entrada' ? Math.max(Number(s.diasSinLectura), 4) : Number(s.diasSinLectura);
        if (st.dias === null || st.dias > lim) out.push({ tipo: 'medidor', sev: 'warn', texto: `Medidor ${m.codigo} ${m.nombre} ${st.dias === null ? 'sin lecturas registradas' : `sin lectura desde hace ${st.dias} días`}`, ref: m.id, ruta: 'medidores' });
      });
      db.medidores.filter((m) => m.estado === 'Dañado').forEach((m) => out.push({ tipo: 'medidor', sev: 'bad', texto: `Medidor ${m.codigo} ${m.nombre} marcado como dañado`, ref: m.id, ruta: 'medidores' }));
      // Balance hídrico de los últimos 14 días: posible fuga oculta
      const b = calc.balance(ymd(addDays(parseYmd(t), -13)), t);
      if (b.pct !== null && b.entrada > 0 && b.pct > s.umbralPerdidas) out.push({ tipo: 'balance', sev: 'bad', texto: `Posible fuga oculta: entró ${Math.round(b.pct)}% más agua de la que se registró como consumo (14 días)`, ref: '', ruta: 'medidores' });
      return out;
    },

    /** Ahorro estimado de hoy = línea base diaria − consumo de hoy (nunca negativo). */
    savingToday() { const t = today(); return Math.max(0, db.settings.lineaBase - calc.sum(t, t)); },

    monthProgress(meta) {
      const r = monthRange(meta.periodo);
      const consumido = calc.sum(r.from, r.to);
      const t = today();
      let transcurridos = r.days;
      if (t >= r.from && t <= r.to) transcurridos = calc.daysBetween(r.from, t);
      else if (t < r.from) transcurridos = 0;
      const proyeccion = transcurridos ? Math.round(consumido / transcurridos * r.days) : 0;
      return { consumido, proyeccion, dias: r.days, transcurridos, pct: meta.litrosObjetivo ? consumido / meta.litrosObjetivo * 100 : 0 };
    }
  };

  AC.store = store;
  AC.calc = calc;
})(window.AC);
