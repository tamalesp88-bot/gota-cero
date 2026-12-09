/* ==========================================================
   Vista: Distribución de agua (cisternas ⇄ tinacos)
   Tres operaciones en un mismo apartado:
   1) Traspaso: pasar agua de un depósito a otro
   2) Llegada:  reportar si llegó agua, a qué depósito y cuánta
   3) Gasto:    capturar manualmente el agua que se usó (o la lectura final)
   Cada operación queda en el historial y ajusta el nivel de los depósitos.
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtL, fmtN, fmtDateTime } = AC.ui;

  const TABS = [
    { key: 'Traspaso', label: 'Traspaso', icon: 'swap', hint: 'Pasa agua de una cisterna o tinaco a otro.' },
    { key: 'Llegada', label: 'Llegada de agua', icon: 'download', hint: 'Reporta si llegó agua y cuánta recibió cada depósito.' },
    { key: 'Gasto', label: 'Gasto / lectura final', icon: 'drop', hint: 'Captura a mano el agua que se usó de un depósito.' }
  ];
  const TIPO_BADGE = { Traspaso: 'info', Llegada: 'ok', Gasto: 'warn' };

  let tab = 'Traspaso';
  let filtro = '';
  let pick = { origen: '', destino: '' };

  const tanks = () => AC.store.all('cisternas').filter((c) => c.estado !== 'Inactiva')
    .slice().sort((a, b) => ((a.tipo || 'Cisterna') === (b.tipo || 'Cisterna') ? a.nombre.localeCompare(b.nombre, 'es', { numeric: true }) : (a.tipo || 'Cisterna') === 'Cisterna' ? -1 : 1));
  const liters = (id) => AC.calc.tankLiters(id);
  const tankById = (id) => AC.store.find('cisternas', id);

  /** <select> de depósitos agrupado en Cisternas / Tinacos. */
  function tankSelect(name, value, label, placeholder, exclude) {
    const groups = { Cisterna: [], Tinaco: [] };
    tanks().forEach((t) => {
      if (t.id === exclude) return;
      const l = liters(t.id);
      groups[t.tipo || 'Cisterna'].push(`<option value="${esc(t.id)}" ${t.id === value ? 'selected' : ''}>${esc(t.nombre)} — ${fmtN(l)} / ${fmtN(t.capacidad)} L</option>`);
    });
    return `<label class="wf-field"><span>${esc(label)}</span>
      <select class="select" name="${name}"><option value="">${esc(placeholder)}</option>
        ${groups.Cisterna.length ? `<optgroup label="Cisternas">${groups.Cisterna.join('')}</optgroup>` : ''}
        ${groups.Tinaco.length ? `<optgroup label="Tinacos">${groups.Tinaco.join('')}</optgroup>` : ''}
      </select></label>`;
  }

  /** Depósito dibujado: cisterna (ancha) o tinaco (cilindro con tapa). */
  function vessel(t, opts) {
    const l = liters(t.id); const pct = t.capacidad ? Math.max(0, Math.min(100, l / t.capacidad * 100)) : 0;
    const low = pct < AC.store.settings().umbralNivelBajo;
    const isT = (t.tipo || 'Cisterna') === 'Tinaco';
    const sel = opts && opts.sel ? ` is-${opts.sel}` : '';
    return `<button type="button" class="wt ${isT ? 'wt-tinaco' : 'wt-cisterna'}${low ? ' low' : ''}${pct < 0.5 ? ' empty' : ''}${sel}" data-tank="${esc(t.id)}" style="--p:${pct.toFixed(1)}%"
        aria-label="${esc(t.nombre)}: ${fmtL(l)} de ${fmtL(t.capacidad)}">
      ${isT ? '<i class="wt-lid"></i>' : ''}<span class="wt-vessel"><i class="wt-liq"><b></b></i><i class="wt-glass"></i>
        <em class="wt-pct">${Math.round(pct)}%</em></span>
      <span class="wt-name">${esc(t.nombre)}</span>
      <span class="wt-sub">${fmtL(l)} <small>/ ${fmtN(t.capacidad)}</small></span>
      ${sel ? `<span class="wt-tag">${opts.sel === 'origen' ? 'Entrega' : 'Recibe'}</span>` : ''}
    </button>`;
  }

  /** Barra antes → después para la vista previa. */
  function previewRow(t, delta) {
    if (!t) return '';
    const before = liters(t.id); const after = before + delta;
    const ok = after >= -0.5 && after <= t.capacidad + 0.5;
    const p = (v) => Math.max(0, Math.min(100, v / t.capacidad * 100));
    return `<div class="wp-row ${ok ? '' : 'bad'}">
      <div class="wp-head"><b>${esc(t.nombre)}</b><span>${fmtL(before)} → <strong>${fmtL(Math.max(0, after))}</strong></span></div>
      <div class="wp-bar"><i class="wp-before" style="width:${p(before)}%"></i><i class="wp-after ${delta < 0 ? 'down' : 'up'}" style="left:${p(Math.min(before, after))}%;width:${Math.abs(p(after) - p(before))}%"></i></div>
      <div class="wp-foot">${ok ? `${delta < 0 ? '−' : '+'}${fmtL(Math.abs(delta))} · quedará al ${Math.round(p(after))}%` : (after < 0 ? `Solo tiene ${fmtL(before)}` : `Solo caben ${fmtL(Math.max(0, t.capacidad - before))}`)}</div>
    </div>`;
  }

  AC.views.agua = {
    perm: 'cisternas',
    heading: () => ({ title: 'Distribución de agua', subtitle: 'Traspasa agua entre cisternas y tinacos, reporta llegadas y registra el gasto.', icon: 'swap', tone: 'blue' }),

    render(root) {
      const t = AC.date.today();
      const hoy = AC.calc.moves(t, t);
      const sum = (tp) => hoy.filter((m) => m.tipo === tp).reduce((a, m) => a + Number(m.litros || 0), 0);
      const cis = tanks().filter((x) => (x.tipo || 'Cisterna') === 'Cisterna');
      const tin = tanks().filter((x) => x.tipo === 'Tinaco');
      const totalCap = tanks().reduce((a, x) => a + Number(x.capacidad), 0);
      const totalL = tanks().reduce((a, x) => a + liters(x.id), 0);
      const sel = (id) => (id === pick.origen && tab !== 'Llegada' ? { sel: 'origen' } : id === pick.destino && tab !== 'Gasto' ? { sel: 'destino' } : null);

      root.innerHTML = `
      <section class="kpi-grid water-kpis">
        <div class="kpi"><small>Agua almacenada</small><b>${fmtN(totalL)} L</b><em>${totalCap ? Math.round(totalL / totalCap * 100) : 0}% de ${fmtL(totalCap)}</em></div>
        <div class="kpi"><small>Traspasado hoy</small><b>${fmtN(sum('Traspaso'))} L</b><em>${hoy.filter((m) => m.tipo === 'Traspaso').length} movimiento(s)</em></div>
        <div class="kpi"><small>Llegó hoy</small><b>${fmtN(sum('Llegada'))} L</b><em>${hoy.filter((m) => m.tipo === 'Llegada').length} llegada(s)</em></div>
        <div class="kpi"><small>Gastado hoy</small><b>${fmtN(sum('Gasto'))} L</b><em>captura manual</em></div>
      </section>

      <section class="card water-map">
        <div class="card-title"><h3>${AC.icon('tank', 20)} Depósitos</h3><span class="small muted">Toca un depósito para elegirlo en el formulario.</span></div>
        <div class="wm-grid">
          <div class="wm-group"><h4>Cisternas</h4><div class="wm-row wm-cis">${cis.map((x) => vessel(x, sel(x.id))).join('') || '<p class="muted small">Sin cisternas.</p>'}</div></div>
          <div class="wm-pipe" aria-hidden="true"><i></i><i></i><i></i></div>
          <div class="wm-group"><h4>Tinacos <small>· ${fmtL(2000)} c/u</small></h4><div class="wm-row wm-tin">${tin.map((x) => vessel(x, sel(x.id))).join('') || '<p class="muted small">Sin tinacos.</p>'}</div></div>
        </div>
      </section>

      <section class="card water-ops">
        <div class="seg seg-lg water-tabs" role="tablist">${TABS.map((x) => `<button type="button" role="tab" data-tab="${x.key}" class="${x.key === tab ? 'active' : ''}" aria-selected="${x.key === tab}">${AC.icon(x.icon, 17)} ${x.label}</button>`).join('')}</div>
        <p class="muted small wo-hint">${esc(TABS.find((x) => x.key === tab).hint)}</p>
        <form class="water-form" id="waterForm" novalidate>${this.formHtml()}</form>
      </section>

      <section class="card">
        <div class="card-title"><h3>${AC.icon('list', 20)} Historial de movimientos</h3>
          <div class="seg">${[['', 'Todos'], ['Traspaso', 'Traspasos'], ['Llegada', 'Llegadas'], ['Gasto', 'Gastos']].map(([k, l]) => `<button type="button" data-filter="${k}" class="${k === filtro ? 'active' : ''}">${l}</button>`).join('')}</div></div>
        <div id="waterHist">${this.historyHtml()}</div>
      </section>`;

      this.bind(root);
      this.updatePreview(root);
    },

    formHtml() {
      if (tab === 'Traspaso') {
        return `<div class="wf-grid">
          ${tankSelect('origen', pick.origen, 'Depósito que entrega', 'Elige origen…')}
          <div class="wf-arrow" aria-hidden="true">${AC.icon('arrow', 22)}</div>
          ${tankSelect('destino', pick.destino, 'Depósito que recibe', 'Elige destino…', pick.origen)}
        </div>
        <div class="wf-grid wf-grid-2">
          <label class="wf-field"><span>Litros a pasar</span><input class="input input-xl" name="litros" type="number" min="1" step="1" inputmode="numeric" placeholder="0"></label>
          <div class="wf-quick" id="wfQuick"></div>
        </div>
        <label class="wf-field"><span>Notas (opcional)</span><input class="input" name="notas" maxlength="300" placeholder="Ej. llenado para la cafetería"></label>
        <div class="wf-preview" id="wfPreview"></div>
        <div class="wf-actions"><button class="btn btn-primary btn-lg" type="submit">${AC.icon('swap', 18)} Pasar agua</button></div>`;
      }
      if (tab === 'Llegada') {
        return `<div class="wf-yesno" role="radiogroup" aria-label="¿Llegó agua?">
          <span>¿Llegó agua?</span>
          <label><input type="radio" name="llego" value="si" checked><b>${AC.icon('check', 16)} Sí llegó</b></label>
          <label><input type="radio" name="llego" value="no"><b>${AC.icon('x', 16)} No llegó</b></label>
        </div>
        <div class="wf-yes">
          <div class="wf-grid wf-grid-2">
            ${tankSelect('destino', pick.destino, 'Depósito que recibió el agua', 'Elige depósito…')}
            <label class="wf-field"><span>Litros que llegaron</span><input class="input input-xl" name="litros" type="number" min="1" step="1" inputmode="numeric" placeholder="0"></label>
          </div>
          <div class="wf-quick" id="wfQuick"></div>
        </div>
        <label class="wf-field"><span>Notas (opcional)</span><input class="input" name="notas" maxlength="300" placeholder="Ej. pipa del ayuntamiento, toma municipal…"></label>
        <div class="wf-preview" id="wfPreview"></div>
        <div class="wf-actions"><button class="btn btn-primary btn-lg" type="submit" id="wfSubmit">${AC.icon('download', 18)} Registrar llegada</button></div>`;
      }
      return `<div class="wf-grid wf-grid-3">
          ${tankSelect('origen', pick.origen, 'Depósito', 'Elige depósito…')}
          <label class="wf-field"><span>Litros gastados</span><input class="input input-xl" name="litros" type="number" min="1" step="1" inputmode="numeric" placeholder="0"></label>
          <label class="wf-field"><span>…o lectura final (litros que quedan)</span><input class="input input-xl" name="quedan" type="number" min="0" step="1" inputmode="numeric" placeholder="—"></label>
        </div>
        <label class="wf-field"><span>¿En qué se usó? (opcional)</span><input class="input" name="notas" maxlength="300" placeholder="Ej. limpieza de baños, riego…"></label>
        <div class="wf-preview" id="wfPreview"></div>
        <div class="wf-actions"><button class="btn btn-primary btn-lg" type="submit">${AC.icon('save', 18)} Registrar gasto</button></div>`;
    },

    historyHtml() {
      const list = AC.store.all('movimientos').filter((m) => !filtro || m.tipo === filtro).slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      const name = (id, fallback) => { const t = id && tankById(id); return esc(t ? t.nombre : fallback || '—'); };
      return AC.ui.table({
        rows: list.slice(0, 150), empty: 'Todavía no hay movimientos de agua.',
        columns: [
          { label: 'Fecha', render: (m) => fmtDateTime(m.fecha) },
          { label: 'Tipo', render: (m) => AC.ui.badge(m.tipo, TIPO_BADGE[m.tipo]) },
          { label: 'Movimiento', render: (m) => (m.tipo === 'Traspaso' ? `<span class="mv-flow">${name(m.origenId, m.origenNombre)} <i>${AC.icon('arrow', 14)}</i> ${name(m.destinoId, m.destinoNombre)}</span>`
            : m.tipo === 'Llegada' ? `Llegó a <b>${name(m.destinoId, m.destinoNombre)}</b>` : `Se gastó de <b>${name(m.origenId, m.origenNombre)}</b>`) },
          { label: 'Litros', num: true, render: (m) => `<b class="mv-l ${m.tipo}">${m.tipo === 'Gasto' ? '−' : m.tipo === 'Llegada' ? '+' : ''}${fmtL(m.litros)}</b>` },
          { label: 'Registró', render: (m) => esc(AC.ui.userName(m.usuarioId)) },
          { label: 'Notas', render: (m) => `<span class="muted">${esc(m.notas || '')}</span>` }
        ]
      });
    },

    /** Lee el formulario y arma el movimiento. */
    read(form) {
      const f = form.elements; const v = (n) => (f[n] ? f[n].value : '');
      const body = { tipo: tab, origenId: v('origen'), destinoId: v('destino'), litros: v('litros') === '' ? '' : Number(v('litros')), notas: v('notas') };
      if (tab === 'Gasto' && v('litros') === '' && v('quedan') !== '' && body.origenId) body.litros = Math.round(liters(body.origenId) - Number(v('quedan')));
      return body;
    },

    updatePreview(root) {
      const form = root.querySelector('#waterForm'); if (!form) return;
      const b = this.read(form);
      const o = b.origenId && tab !== 'Llegada' ? tankById(b.origenId) : null;
      const d = b.destinoId && tab !== 'Gasto' ? tankById(b.destinoId) : null;
      const n = Number(b.litros) || 0;
      const prev = form.querySelector('#wfPreview');
      if (prev) prev.innerHTML = n > 0 && (o || d) ? `${previewRow(o, -n)}${previewRow(d, n)}` : '';
      // Botones rápidos de cantidad
      const quick = form.querySelector('#wfQuick');
      if (quick) {
        let max = null;
        if (tab === 'Traspaso' && o && d) max = Math.floor(Math.min(liters(o.id), d.capacidad - liters(d.id)));
        if (tab === 'Llegada' && d) max = Math.floor(d.capacidad - liters(d.id));
        quick.innerHTML = max === null ? '' : max <= 0 ? '<span class="small muted">No hay espacio o agua disponible para este movimiento.</span>'
          : [[250, '250 L'], [500, '500 L'], [1000, '1,000 L']].filter(([q]) => q < max).map(([q, l]) => `<button type="button" class="chip" data-qty="${q}">${l}</button>`).join('')
            + `<button type="button" class="chip chip-hi" data-qty="${max}">${tab === 'Traspaso' ? 'Llenar' : 'Hasta llenar'} · ${fmtL(max)}</button>`;
      }
      // Gasto: lecturas enlazadas (litros gastados ↔ litros que quedan)
      if (tab === 'Gasto' && o && document.activeElement !== form.elements.quedan) {
        form.elements.quedan.placeholder = `${fmtN(liters(o.id))} hoy`;
      }
      // Marca los depósitos elegidos en el mapa
      root.querySelectorAll('.wt').forEach((el) => {
        el.classList.toggle('is-origen', !!o && el.dataset.tank === o.id);
        el.classList.toggle('is-destino', !!d && el.dataset.tank === d.id);
      });
    },

    bind(root) {
      const form = root.querySelector('#waterForm');
      const rerenderForm = () => { form.innerHTML = this.formHtml(); this.updatePreview(root); };
      AC.ui.delegate(root, 'click', '[data-tab]', (ev, el) => {
        if (el.dataset.tab === tab) return;
        tab = el.dataset.tab;
        root.querySelectorAll('[data-tab]').forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
        root.querySelector('.wo-hint').textContent = TABS.find((x) => x.key === tab).hint;
        rerenderForm();
      });
      AC.ui.delegate(root, 'click', '[data-filter]', (ev, el) => {
        filtro = el.dataset.filter;
        root.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b.dataset.filter === filtro));
        root.querySelector('#waterHist').innerHTML = this.historyHtml();
      });
      // Elegir depósitos desde el mapa
      AC.ui.delegate(root, 'click', '[data-tank]', (ev, el) => {
        const id = el.dataset.tank;
        const b = this.read(form);
        if (tab === 'Llegada') pick.destino = id;
        else if (tab === 'Gasto') pick.origen = id;
        else if (!b.origenId || b.destinoId) { pick.origen = id; pick.destino = ''; }   // 1er toque: origen
        else if (id === b.origenId) { pick.origen = ''; }                               // mismo: lo quita
        else { pick.origen = b.origenId; pick.destino = id; }                          // 2º toque: destino
        const keep = { litros: form.elements.litros ? form.elements.litros.value : '', notas: form.elements.notas ? form.elements.notas.value : '' };
        rerenderForm();
        if (form.elements.litros) form.elements.litros.value = keep.litros;
        if (form.elements.notas) form.elements.notas.value = keep.notas;
        this.updatePreview(root);
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      AC.ui.delegate(form, 'click', '[data-qty]', (ev, el) => { form.elements.litros.value = el.dataset.qty; this.updatePreview(root); });
      AC.ui.delegate(form, 'change', 'select', () => {
        const b = this.read(form); pick.origen = b.origenId || pick.origen; pick.destino = b.destinoId || '';
        if (tab === 'Traspaso' && form.elements.origen) {
          // El destino no puede ser el mismo depósito que el origen
          const keep = { litros: form.elements.litros.value, notas: form.elements.notas.value };
          pick.origen = form.elements.origen.value; if (pick.destino === pick.origen) pick.destino = '';
          rerenderForm(); form.elements.litros.value = keep.litros; form.elements.notas.value = keep.notas;
        }
        this.updatePreview(root);
      });
      AC.ui.delegate(form, 'input', 'input', (ev, el) => {
        if (tab === 'Gasto' && (el.name === 'litros' || el.name === 'quedan')) {
          const o = form.elements.origen.value && tankById(form.elements.origen.value);
          const other = el.name === 'litros' ? form.elements.quedan : form.elements.litros;
          if (o && el.value !== '') other.value = Math.max(0, Math.round(liters(o.id) - Number(el.value)));
          else other.value = '';
        }
        this.updatePreview(root);
      });
      AC.ui.delegate(form, 'change', 'input[name="llego"]', () => {
        const no = form.elements.llego.value === 'no';
        form.classList.toggle('no-llego', no);
        const btn = form.querySelector('#wfSubmit');
        btn.innerHTML = no ? `${AC.icon('alert', 18)} Reportar que no llegó` : `${AC.icon('download', 18)} Registrar llegada`;
        this.updatePreview(root);
      });
      form.addEventListener('submit', (e) => { e.preventDefault(); this.submit(root, form); });
    },

    async submit(root, form) {
      if (tab === 'Llegada' && form.elements.llego.value === 'no') {
        const nota = form.elements.notas.value.trim();
        AC.store.log(`Se reportó que no llegó agua${nota ? `: ${nota}` : ''}`, 'cisterna');
        AC.ui.toast('Reporte guardado: no llegó agua hoy.', 'warn');
        form.elements.notas.value = '';
        return;
      }
      const b = this.read(form);
      const err = AC.calc.checkMove(b);
      if (err) { AC.ui.toast(err, 'error'); this.shake(form); return; }
      const btn = form.querySelector('[type="submit"]'); btn.disabled = true; btn.classList.add('busy');
      try {
        const m = await AC.store.moveWater(b);
        const o = m.origenId && tankById(m.origenId); const d = m.destinoId && tankById(m.destinoId);
        const txt = m.tipo === 'Traspaso' ? `Se pasaron ${fmtL(m.litros)} de ${o.nombre} a ${d.nombre}`
          : m.tipo === 'Llegada' ? `Llegaron ${fmtL(m.litros)} a ${d.nombre}` : `Se gastaron ${fmtL(m.litros)} de ${o.nombre}`;
        AC.store.log(txt, 'cisterna');
        AC.ui.toast(`${txt} 💧`);
        const target = (d || o) && root.querySelector(`[data-tank="${(d || o).id}"]`);
        const rect = target && target.getBoundingClientRect();
        if (m.tipo !== 'Traspaso') pick = { origen: m.tipo === 'Gasto' ? pick.origen : '', destino: m.tipo === 'Llegada' ? pick.destino : '' };
        this.render(root);
        if (rect && AC.fx && AC.fx.splash) AC.fx.splash(rect.left + rect.width / 2, rect.top + rect.height * 0.4, 14);
        const again = root.querySelector(`[data-tank="${(d || o).id}"]`); if (again) { again.classList.add('wt-pulse'); setTimeout(() => again.classList.remove('wt-pulse'), 1300); }
      } catch (e2) {
        AC.ui.toast(e2.message, 'error'); this.shake(form);
      } finally { btn.disabled = false; btn.classList.remove('busy'); }
    },

    shake(form) { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); setTimeout(() => form.classList.remove('shake'), 600); }
  };
})(window.AC);
