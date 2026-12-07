/* ==========================================================
   Vista: Medidores de agua
   - Catálogo de medidores (toma municipal de entrada y submedidores por área)
   - Registro rápido de lecturas (consumo por área / suministro recibido)  RF-06, RF-07, RF-08
   - Balance hídrico: agua que entra vs. consumo medido (detección de fugas ocultas)
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtL, fmtN, fmtMoney, fmtDate } = AC.ui;
  const { today, ymd, addDays, parseYmd } = AC.date;

  const ESTADOS = ['Activo', 'Inactivo', 'Dañado'];
  const TIPOS = [{ value: 'Consumo', label: 'Submedidor de consumo (por área)' }, { value: 'Entrada', label: 'Entrada / toma municipal' }];
  const BADGE = { Activo: 'ok', Inactivo: 'mute', 'Dañado': 'bad' };
  let filtro = 'Todos';

  const canManage = () => AC.auth.can('delete');

  /** Mini gráfica de barras de 14 días para cada tarjeta. */
  function spark(series) {
    const max = Math.max(1, ...series.map((d) => d.litros));
    const w = 140; const h = 36; const bw = w / series.length;
    const bars = series.map((d, i) => {
      const bh = Math.max(d.litros ? 2 : 0, Math.round((d.litros / max) * (h - 2)));
      return `<rect x="${(i * bw + 1).toFixed(1)}" y="${h - bh}" width="${(bw - 2).toFixed(1)}" height="${bh}" rx="1.5" fill="url(#gAqua)" opacity="${i === series.length - 1 ? 1 : 0.75}"><title>${fmtDate(d.fecha)}: ${fmtL(d.litros)}</title></rect>`;
    }).join('');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
  }

  /** Carátula tipo odómetro con la lectura actual. */
  function dial(n) {
    const s = String(Math.max(0, Math.round(n))).padStart(7, '0');
    return `<div class="odo" aria-label="Lectura ${fmtN(n)} litros">${s.split('').map((c, i) => `<span class="${i >= s.length - 3 ? 'red' : ''}">${c}</span>`).join('')}<em>L</em></div>`;
  }

  function meterFields() {
    const s = AC.store.settings();
    return [
      { name: 'codigo', label: 'Código', type: 'text', required: true, maxlength: 20, placeholder: 'M-07' },
      { name: 'nombre', label: 'Nombre', type: 'text', required: true, maxlength: 80 },
      { name: 'tipo', label: 'Tipo', type: 'select', required: true, options: TIPOS },
      { name: 'area', label: 'Área que mide (submedidores)', type: 'select', options: [{ value: '', label: '— Ninguna —' }].concat(s.areas) },
      { name: 'ubicacion', label: 'Ubicación física', type: 'text', maxlength: 120 },
      { name: 'lecturaInicial', label: 'Lectura al instalar (L)', type: 'number', required: true, min: 0, max: 1e10, step: 1 },
      { name: 'estado', label: 'Estado', type: 'select', required: true, options: ESTADOS },
      { name: 'notas', label: 'Notas', type: 'textarea', rows: 2 }
    ];
  }

  AC.views.medidores = {
    perm: 'medidores',
    heading: () => ({ title: 'Medidores de agua', subtitle: 'Lecturas de la toma municipal y de los submedidores por área.', icon: 'gauge', tone: 'blue' }),

    render(root) {
      const s = AC.store.settings();
      const t = today(); const mes = t.slice(0, 7); const r = AC.date.monthRange(mes);
      const from14 = ymd(addDays(parseYmd(t), -13));
      const meds = AC.store.all('medidores');
      const activos = meds.filter((m) => m.estado === 'Activo');
      const sup = AC.calc.supply(r.from, t);
      const bal = AC.calc.balance(from14, t);
      const medidoHoy = meds.filter((m) => m.tipo !== 'Entrada').reduce((a, m) => a + AC.calc.meterStats(m).hoy, 0);
      const list = meds.filter((m) => filtro === 'Todos' || m.tipo === filtro || m.estado === filtro)
        .slice().sort((a, b) => (a.tipo === b.tipo ? (a.codigo < b.codigo ? -1 : 1) : a.tipo === 'Entrada' ? -1 : 1));
      const balPct = bal.pct === null ? null : Math.round(bal.pct * 10) / 10;
      const balTone = balPct === null ? 'mute' : balPct > s.umbralPerdidas ? 'bad' : balPct > s.umbralPerdidas / 2 ? 'warn' : 'ok';

      root.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi"><small>Medidores activos</small><b>${activos.length} / ${meds.length}</b><em>${meds.filter((m) => m.estado === 'Dañado').length} dañado(s)</em></div>
        <div class="kpi"><small>Consumo medido hoy</small><b>${fmtL(medidoHoy)}</b><em>Submedidores</em></div>
        <div class="kpi"><small>Agua recibida este mes</small><b>${fmtL(sup.litros)}</b><em>${sup.dias} día(s) de suministro</em></div>
        <div class="kpi"><small>Gasto estimado del mes</small><b>${fmtMoney(sup.gasto)}</b><em>Tarifa ${fmtMoney(s.tarifaM3)} por m³</em></div>
      </div>

      <section class="card balance-card">
        <div class="bc-head">
          <div><h3>${AC.icon('balance', 22)} Balance hídrico · últimos 14 días</h3>
          <p class="small muted">Compara el agua que entra por la toma municipal con el consumo registrado. Una diferencia mayor a ${fmtN(s.umbralPerdidas)} % sugiere fugas ocultas o consumos sin registrar.</p></div>
          ${AC.ui.badge(balPct === null ? 'Sin datos de entrada' : balTone === 'bad' ? 'Revisar: posible fuga oculta' : balTone === 'warn' ? 'Atención' : 'Normal', balTone)}
        </div>
        <div class="bc-bars">
          ${['entrada', 'consumo'].map((k) => {
            const v = bal[k]; const max = Math.max(bal.entrada, bal.consumo, 1);
            return `<div class="bc-row"><span>${k === 'entrada' ? 'Entrada (toma municipal)' : 'Consumo registrado'}</span>
              <div class="bc-track"><div class="bc-fill ${k}" style="width:${(v / max * 100).toFixed(1)}%"></div></div><b>${fmtL(v)}</b></div>`;
          }).join('')}
          <div class="bc-row total"><span>Diferencia (pérdidas / sin registrar)</span><div></div><b class="${balTone}">${fmtL(bal.perdidas)}${balPct === null ? '' : ` · ${fmtN(balPct, 1)} %`}</b></div>
        </div>
      </section>

      <div class="section-title"><h2>Medidores</h2>
        <div class="flex gap-2 wrap">
          ${canManage() ? `<button class="btn btn-primary btn-sm" type="button" data-action="new">${AC.icon('plus', 16)} Nuevo medidor</button>` : ''}
        </div></div>
      <div class="tabs">${['Todos', 'Entrada', 'Consumo', 'Dañado', 'Inactivo'].map((e) => `<button type="button" class="tab ${filtro === e ? 'active' : ''}" data-action="tab" data-v="${e}">${e === 'Consumo' ? 'Submedidores' : e}</button>`).join('')}</div>
      <div class="meter-grid">
        ${list.length ? list.map((m) => this.card(m)).join('') : '<div class="card table-empty">No hay medidores con este filtro.</div>'}
      </div>`;

      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action; const id = el.dataset.id;
        if (a === 'tab') { filtro = el.dataset.v; this.render(root); }
        if (a === 'new') this.form(root);
        if (a === 'edit') this.form(root, id);
        if (a === 'del') this.remove(root, id);
        if (a === 'read') this.reading(root, id);
        if (a === 'hist') this.history(id);
      });
    },

    card(m) {
      const st = AC.calc.meterStats(m); const s = AC.store.settings();
      const lim = m.tipo === 'Entrada' ? Math.max(Number(s.diasSinLectura), 4) : Number(s.diasSinLectura);
      const late = m.estado === 'Activo' && (st.dias === null || st.dias > lim);
      const canRead = m.estado !== 'Inactivo' && (m.tipo === 'Entrada' ? AC.auth.can('medidores') : AC.auth.can('consumo'));
      return `
      <article class="card meter-card ${m.tipo === 'Entrada' ? 'entrada' : ''} ${late ? 'late' : ''}">
        <header>
          <div class="mc-id"><span class="mc-code">${esc(m.codigo)}</span><div><b>${esc(m.nombre)}</b><small>${m.tipo === 'Entrada' ? 'Toma municipal' : esc(m.area || 'Sin área')}${m.ubicacion ? ` · ${esc(m.ubicacion)}` : ''}</small></div></div>
          ${AC.ui.badge(m.estado, BADGE[m.estado])}
        </header>
        ${dial(st.lectura)}
        <div class="mc-stats">
          <div><small>Última lectura</small><b>${st.fecha ? fmtDate(st.fecha) : '—'}</b><em class="${late ? 'bad' : ''}">${st.dias === null ? 'Sin lecturas' : st.dias === 0 ? 'Hoy' : `Hace ${st.dias} día(s)`}</em></div>
          <div><small>${m.tipo === 'Entrada' ? 'Recibido este mes' : 'Este mes'}</small><b>${fmtL(st.mes)}</b><em>${fmtMoney(AC.calc.cost(st.mes))}</em></div>
        </div>
        ${spark(st.series)}
        <footer>
          ${canRead ? `<button class="btn btn-primary btn-sm" type="button" data-action="read" data-id="${esc(m.id)}">${AC.icon('gauge', 16)} Registrar lectura</button>` : ''}
          <button class="btn btn-outline btn-sm" type="button" data-action="hist" data-id="${esc(m.id)}">${AC.icon('list', 16)} Historial</button>
          <span class="grow"></span>
          ${canManage() ? AC.ui.actionBtn('edit', m.id, 'edit', 'Editar medidor') + AC.ui.actionBtn('del', m.id, 'trash', 'Eliminar medidor', true) : ''}
        </footer>
      </article>`;
    },

    /** Registro rápido de una lectura: crea un consumo (submedidor) o un suministro (entrada). */
    reading(root, id) {
      const m = AC.store.find('medidores', id); if (!m) return;
      const st = AC.calc.meterStats(m);
      const entrada = m.tipo === 'Entrada';
      const fields = [
        { name: 'fecha', label: 'Fecha', type: 'date', required: true, max: today() },
        { name: 'lecturaFinal', label: `Lectura actual del medidor (L) — anterior: ${fmtN(st.lectura)}`, type: 'number', required: true, min: 0, max: 1e10, step: 1 },
        entrada
          ? { name: 'costo', label: 'Importe del recibo ($, opcional)', type: 'number', min: 0, max: 1e8, step: 0.01, hint: 'Si lo dejas vacío se estima con la tarifa por m³.' }
          : { name: 'obs', label: 'Observaciones', type: 'textarea', rows: 2 },
        entrada ? { name: 'notas', label: 'Notas', type: 'textarea', rows: 2 } : null
      ].filter(Boolean);
      const md = AC.ui.formModal({
        title: `Lectura de ${m.codigo} · ${m.nombre}`, fields, values: { fecha: today() }, submitText: 'Guardar lectura',
        note: m.tipo !== 'Entrada' && !m.area ? 'Este medidor no tiene área asignada; edítalo para asignarla.' : '',
        validate: (v) => {
          const e = {};
          if (v.fecha > today()) e.fecha = 'La fecha no puede ser futura.';
          if (v.lecturaFinal <= st.lectura) e.lecturaFinal = `Debe ser mayor que la lectura anterior (${fmtN(st.lectura)}).`;
          else if (v.lecturaFinal - st.lectura > 2000000) e.lecturaFinal = 'La diferencia es demasiado grande; revisa la lectura.';
          if (!entrada && !m.area) e.lecturaFinal = 'Asigna un área al medidor antes de registrar lecturas.';
          return e;
        },
        onSubmit: (v) => {
          const litros = v.lecturaFinal - st.lectura; const u = AC.auth.user();
          if (entrada) {
            AC.store.add('suministros', { fecha: v.fecha, medidorId: m.id, lecturaInicial: st.lectura, lecturaFinal: v.lecturaFinal, litros, costo: v.costo === '' ? AC.calc.cost(litros) : v.costo, notas: v.notas || '', usuarioId: u.id });
            AC.store.log(`Se registró un suministro de ${fmtL(litros)} en ${m.codigo} (${m.nombre})`, 'medidor');
          } else {
            AC.store.add('consumos', { fecha: v.fecha, area: m.area, medidorId: m.id, lecturaInicial: st.lectura, lecturaFinal: v.lecturaFinal, litros, obs: v.obs || '', usuarioId: u.id, creado: AC.date.ymdhm(new Date()) });
            AC.store.log(`Se registró la lectura de ${m.codigo}: consumo de ${fmtL(litros)} en ${m.area}`, 'consumo');
          }
          AC.ui.toast(`Lectura guardada: ${fmtL(litros)}`); this.render(root);
          if (AC.app.refreshBell) AC.app.refreshBell();
        }
      });
      // Vista previa de los litros calculados
      const form = md.el.querySelector('form'); const inp = form.elements.lecturaFinal;
      const prev = document.createElement('div'); prev.className = 'reading-preview'; inp.closest('.ctl').appendChild(prev);
      inp.addEventListener('input', () => {
        const d = Number(inp.value) - st.lectura;
        prev.innerHTML = inp.value === '' ? '' : d > 0 ? `${AC.icon('drop', 16)} Consumo del periodo: <b>${fmtL(d)}</b> · ${fmtMoney(AC.calc.cost(d))}` : '<span class="bad">La lectura debe ser mayor que la anterior.</span>';
      });
    },

    history(id) {
      const m = AC.store.find('medidores', id); if (!m) return;
      const rs = AC.calc.meterReadings(m).slice().reverse();
      const body = AC.ui.table({
        rows: rs.slice(0, 120), empty: 'Este medidor aún no tiene lecturas.',
        columns: [
          { label: 'Fecha', render: (r) => fmtDate(r.fecha), cls: 'nowrap' },
          { label: 'Inicial', num: true, render: (r) => fmtN(r.lecturaInicial) },
          { label: 'Final', num: true, render: (r) => fmtN(r.lecturaFinal) },
          { label: 'Litros', num: true, render: (r) => fmtL(r.litros) },
          { label: 'Costo est.', num: true, render: (r) => fmtMoney(AC.calc.cost(r.litros)) }
        ]
      });
      const total = rs.reduce((a, r) => a + r.litros, 0);
      AC.ui.modal({
        title: `Historial · ${m.codigo} ${m.nombre}`, wide: true,
        body: `<p class="small muted mb-1">${rs.length} lectura(s) · Total: <b>${fmtL(total)}</b> · Lectura al instalar: ${fmtN(m.lecturaInicial)} L</p>${body}`,
        footer: `<button class="btn btn-outline" type="button" data-csv>${AC.icon('download', 16)} CSV</button><button class="btn btn-primary" type="button" data-close>Cerrar</button>`,
        onOpen: (md) => md.el.querySelector('[data-csv]').addEventListener('click', () => {
          AC.ui.download(`medidor_${m.codigo}.csv`, AC.ui.toCSV(rs, [
            { label: 'Fecha', get: (r) => r.fecha }, { label: 'Lectura inicial', get: (r) => r.lecturaInicial },
            { label: 'Lectura final', get: (r) => r.lecturaFinal }, { label: 'Litros', get: (r) => r.litros }
          ]), 'text/csv;charset=utf-8');
        })
      });
    },

    form(root, id) {
      if (!canManage()) return;
      const rec = id ? AC.store.find('medidores', id) : null;
      const n = AC.store.all('medidores').length;
      AC.ui.formModal({
        title: rec ? 'Editar medidor' : 'Nuevo medidor', fields: meterFields(),
        values: rec || { codigo: `M-${String(n).padStart(2, '0')}`, tipo: 'Consumo', estado: 'Activo', lecturaInicial: 0 },
        validate: (v) => {
          const e = {};
          if (AC.store.all('medidores').some((x) => x.codigo.toLowerCase() === v.codigo.toLowerCase() && x.id !== id)) e.codigo = 'Ya existe un medidor con ese código.';
          if (v.tipo === 'Consumo' && !v.area) e.area = 'Selecciona el área que mide.';
          if (rec && AC.calc.meterReadings(rec).length && Number(v.lecturaInicial) !== Number(rec.lecturaInicial)) e.lecturaInicial = 'No se puede cambiar: el medidor ya tiene lecturas.';
          return e;
        },
        onSubmit: (v) => {
          if (v.tipo === 'Entrada') v.area = '';
          if (rec) { AC.store.update('medidores', id, v); AC.store.log(`Se modificó el medidor ${v.codigo} (${v.nombre})`, 'medidor'); }
          else { AC.store.add('medidores', v); AC.store.log(`Se dio de alta el medidor ${v.codigo} (${v.nombre})`, 'medidor'); }
          AC.ui.toast(rec ? 'Medidor actualizado' : 'Medidor registrado'); this.render(root);
        }
      });
    },

    async remove(root, id) {
      const m = AC.store.find('medidores', id); if (!m) return;
      const n = AC.calc.meterReadings(m).length;
      const ok = await AC.ui.confirm({
        title: 'Eliminar medidor', danger: true, okText: 'Eliminar',
        message: n ? `${m.codigo} tiene ${n} lectura(s). Los registros de consumo se conservan, pero quedarán sin medidor. ¿Eliminarlo? (Si solo dejó de usarse, márcalo como "Inactivo".)` : `¿Eliminar el medidor ${m.codigo} ${m.nombre}?`
      });
      if (!ok) return;
      AC.store.remove('medidores', id);
      AC.store.log(`Se eliminó el medidor ${m.codigo} (${m.nombre})`, 'medidor');
      AC.ui.toast('Medidor eliminado'); this.render(root);
    }
  };
})(window.AC);
