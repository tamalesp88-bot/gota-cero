/* ==========================================================
   Vista: Registrar Consumo (+ historial editable)
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtL, fmtN, fmtDate } = AC.ui;
  const { today, ymd, addDays, parseYmd } = AC.date;

  const PAGE = 12;
  let shown = PAGE;
  let filt = null;

  function fields() {
    const s = AC.store.settings();
    return [
      { name: 'fecha', label: 'Fecha del registro:', type: 'date', required: true, inline: true, max: today() },
      { name: 'medidorId', label: 'Medidor de agua:', type: 'select', inline: true, options: [{ value: '', label: '— Sin medidor (estimado) —' }].concat(AC.store.all('medidores').filter((m) => m.tipo !== 'Entrada' && m.estado !== 'Inactivo').map((m) => ({ value: m.id, label: ` · ` }))) },
      { name: 'area', label: 'Área o departamento:', type: 'select', required: true, inline: true, placeholder: 'Selecciona un área', options: s.areas },
      { name: 'lecturaInicial', label: 'Lectura inicial del medidor (L):', type: 'number', inline: true, min: 0, max: 1e9, step: 1, placeholder: 'Opcional' },
      { name: 'lecturaFinal', label: 'Lectura final del medidor (L):', type: 'number', inline: true, min: 0, max: 1e9, step: 1, placeholder: 'Opcional', hint: 'Si capturas ambas lecturas, el consumo se calcula solo (final − inicial).' },
      { name: 'litros', label: 'Consumo calculado (L):', type: 'number', required: true, inline: true, min: 1, max: 500000, step: 1, placeholder: 'Ej. 1250' },
      { name: 'obs', label: 'Observaciones (opcional):', type: 'textarea', inline: true, placeholder: 'Agrega una nota...', rows: 3 }
    ];
  }

  const canEdit = (r) => AC.auth.can('delete') || r.usuarioId === AC.auth.user().id;

  /** Última lectura final registrada de un medidor (excluye el registro que se edita). */
  function lastFinal(medidorId, exceptId) {
    const m = AC.store.find('medidores', medidorId); if (!m) return null;
    const rs = AC.calc.meterReadings(m).filter((r) => r.id !== exceptId);
    return rs.length ? rs[rs.length - 1].lecturaFinal : Number(m.lecturaInicial || 0);
  }

  function validate(v, exceptId) {
    const errs = {};
    if (v.medidorId && v.lecturaInicial === '') errs.lecturaInicial = 'Con medidor, captura la lectura inicial y la final.';
    if (v.medidorId && v.lecturaInicial !== '' && !exceptId) {
      const prev = lastFinal(v.medidorId, exceptId);
      if (prev !== null && v.lecturaInicial < prev) errs.lecturaInicial = `No puede ser menor que la última lectura del medidor (${fmtN(prev)}).`;
    }
    if (v.fecha > today()) errs.fecha = 'La fecha no puede ser futura.';
    if (v.litros !== '' && !Number.isInteger(v.litros)) errs.litros = 'Ingresa litros enteros.';
    const ini = v.lecturaInicial; const fin = v.lecturaFinal;
    if ((ini === '') !== (fin === '')) errs[ini === '' ? 'lecturaInicial' : 'lecturaFinal'] = 'Captura ambas lecturas o ninguna.';
    else if (ini !== '' && fin <= ini) errs.lecturaFinal = 'La lectura final debe ser mayor que la inicial.';
    else if (ini !== '' && v.litros !== fin - ini) errs.litros = `No coincide con las lecturas (${fmtL(fin - ini)}).`;
    return errs;
  }

  /** RF-06: calcula el consumo del periodo a partir de las lecturas del medidor. */
  function bindAutoCalc(form) {
    const calcL = () => {
      const ini = form.elements.lecturaInicial.value; const fin = form.elements.lecturaFinal.value;
      if (ini !== '' && fin !== '' && Number(fin) > Number(ini)) form.elements.litros.value = Number(fin) - Number(ini);
    };
    form.elements.lecturaInicial.addEventListener('input', calcL);
    form.elements.lecturaFinal.addEventListener('input', calcL);
    form.elements.medidorId.addEventListener('change', () => {
      // Al elegir un medidor: se asigna su área y se sugiere como lectura inicial su última lectura
      const m = AC.store.find('medidores', form.elements.medidorId.value); if (!m) return;
      if (m.area && [...form.elements.area.options].some((o) => o.value === m.area)) form.elements.area.value = m.area;
      if (form.elements.lecturaInicial.value === '' || form.elements.lecturaInicial.dataset.auto) {
        form.elements.lecturaInicial.value = lastFinal(m.id); form.elements.lecturaInicial.dataset.auto = '1'; calcL();
      }
    });
    form.elements.lecturaInicial.addEventListener('input', () => { delete form.elements.lecturaInicial.dataset.auto; });
  }

  const record = (v) => ({ fecha: v.fecha, area: v.area, medidorId: v.medidorId, lecturaInicial: v.lecturaInicial, lecturaFinal: v.lecturaFinal, litros: v.litros, obs: v.obs });

  AC.views.consumo = {
    perm: 'consumo',
    heading: () => ({ title: 'Registrar Consumo', subtitle: 'Ingresa los datos del consumo de agua.', icon: 'drop', tone: 'blue' }),

    render(root) {
      const s = AC.store.settings();
      if (!filt) filt = { from: ymd(addDays(parseYmd(today()), -29)), to: today(), area: '' };
      const f = fields();
      root.innerHTML = `
      <section class="form-layout">
        <div class="card form-card">
          <div class="fc-icon">${AC.icon('clipboard', 36)}</div>
          <form id="consumoForm" class="form-grid" novalidate>
            ${AC.ui.fieldsHtml(f, { fecha: today() }, 'cons')}
            <div class="form-actions">
              <button class="btn btn-primary" type="submit">${AC.icon('save', 18)} Guardar Registro</button>
              <button class="btn btn-outline" type="reset" id="consumoClear">${AC.icon('refresh', 18)} Limpiar</button>
            </div>
          </form>
        </div>
        <aside class="info-panel">
          <h3>${AC.icon('drop', 22)} Información</h3>
          <p>Mantén un registro preciso para un mejor control del agua.</p>
          <p class="small muted mt-1">Meta diaria: <b>${fmtL(s.metaDiaria)}</b><br>Hoy llevas: <b id="todaySum">${fmtL(AC.calc.sum(today(), today()))}</b></p>
          ${AC.art.faucet()}
        </aside>
      </section>

      <section>
        <div class="section-title"><h2>Historial de registros</h2>
          <button class="btn btn-outline btn-sm" type="button" data-action="csv">${AC.icon('download', 16)} Exportar CSV</button></div>
        <div class="filters">
          <div class="f"><label for="hFrom">Desde</label><input class="input" type="date" id="hFrom" value="${filt.from}"></div>
          <div class="f"><label for="hTo">Hasta</label><input class="input" type="date" id="hTo" value="${filt.to}"></div>
          <div class="f"><label for="hArea">Área</label><select class="select" id="hArea"><option value="">Todas</option>${s.areas.map((a) => `<option ${filt.area === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div>
        </div>
        <div class="card" style="padding:12px" id="historial"></div>
      </section>`;

      const form = root.querySelector('#consumoForm');
      const clear = () => form.reset();
      bindAutoCalc(form);
      form.addEventListener('reset', () => setTimeout(() => {
        AC.ui.showErrors(form, {});
        form.elements.fecha.value = today();
      }, 0));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = AC.ui.readForm(form, f);
        let errs = AC.ui.validate(v, f);
        if (!Object.keys(errs).length) errs = validate(v, null);
        if (Object.keys(errs).length) { AC.ui.showErrors(form, errs); return; }
        AC.store.add('consumos', Object.assign(record(v), { usuarioId: AC.auth.user().id, creado: AC.date.ymdhm(new Date()) }));
        AC.store.log(`Se registró un nuevo consumo: ${fmtL(v.litros)}`, 'consumo');
        AC.ui.toast(`Consumo registrado: ${fmtL(v.litros)} en ${v.area}`);
        const alert = AC.calc.alerts().find((a) => a.tipo === 'consumo');
        if (alert) AC.ui.toast('Atención: el consumo de hoy está por encima de lo normal.', 'warn');
        clear();
        root.querySelector('#todaySum').textContent = fmtL(AC.calc.sum(today(), today()));
        this.drawTable(root);
      });

      const refilter = () => {
        filt = { from: root.querySelector('#hFrom').value, to: root.querySelector('#hTo').value, area: root.querySelector('#hArea').value };
        shown = PAGE; this.drawTable(root);
      };
      ['#hFrom', '#hTo', '#hArea'].forEach((sel) => root.querySelector(sel).addEventListener('change', refilter));

      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action; const id = el.dataset.id;
        if (a === 'more') { shown += PAGE; this.drawTable(root); }
        if (a === 'edit') this.edit(root, id);
        if (a === 'del') this.remove(root, id);
        if (a === 'csv') this.csv();
      });
      this.drawTable(root);
    },

    rows() {
      const from = filt.from || '0000-01-01'; const to = filt.to || '9999-12-31';
      return AC.calc.consumos(from, to, filt.area || '').sort((a, b) => (a.fecha === b.fecha ? (a.creado < b.creado ? 1 : -1) : a.fecha < b.fecha ? 1 : -1));
    },

    drawTable(root) {
      const all = this.rows(); const rows = all.slice(0, shown);
      const total = all.reduce((a, r) => a + r.litros, 0);
      const table = AC.ui.table({
        rows, empty: 'No hay registros con estos filtros.',
        columns: [
          { label: 'Fecha', render: (r) => fmtDate(r.fecha), cls: 'nowrap' },
          { label: 'Área', render: (r) => esc(r.area) },
          { label: 'Medidor', render: (r) => { const c = AC.store.find('medidores', r.medidorId); return r.lecturaInicial !== '' && r.lecturaInicial != null ? `<span class="small"><b>${c ? esc(c.codigo) + '</b> ' + esc(c.nombre) + '<br>' : '</b>'}${fmtN(r.lecturaInicial)} → ${fmtN(r.lecturaFinal)}</span>` : '<span class="muted">—</span>'; } },
          { label: 'Litros', num: true, render: (r) => fmtL(r.litros) },
          { label: 'Observaciones', render: (r) => esc(r.obs) || '<span class="muted">—</span>' },
          { label: 'Registró', render: (r) => esc(AC.ui.userName(r.usuarioId)) },
          { label: '', cls: 'actions', render: (r) => canEdit(r) ? AC.ui.actionBtn('edit', r.id, 'edit', 'Editar') + (AC.auth.can('delete') ? AC.ui.actionBtn('del', r.id, 'trash', 'Eliminar', true) : '') : '' }
        ]
      });
      root.querySelector('#historial').innerHTML = `${table}
        <div class="flex gap-2 wrap" style="justify-content:space-between;align-items:center;padding:10px 6px 2px">
          <span class="small muted">${all.length} registro(s) · Total: <b>${fmtL(total)}</b></span>
          ${all.length > shown ? '<button class="btn btn-outline btn-sm" type="button" data-action="more">Mostrar más</button>' : ''}
        </div>`;
    },

    edit(root, id) {
      const rec = AC.store.find('consumos', id); if (!rec || !canEdit(rec)) return;
      const f = fields().map((x) => Object.assign({}, x, { inline: false }));
      const m = AC.ui.formModal({
        title: 'Editar registro de consumo', fields: f, values: rec, validate: (v) => validate(v, id),
        onSubmit: (v) => {
          AC.store.update('consumos', id, record(v));
          AC.store.log(`Se modificó un registro de consumo del ${fmtDate(v.fecha)} (${fmtL(v.litros)})`, 'consumo');
          AC.ui.toast('Registro actualizado');
          this.drawTable(root);
          root.querySelector('#todaySum').textContent = fmtL(AC.calc.sum(today(), today()));
        }
      });
      bindAutoCalc(m.el.querySelector('form'));
    },

    async remove(root, id) {
      const rec = AC.store.find('consumos', id); if (!rec) return;
      if (await AC.ui.confirm({ title: 'Eliminar registro', message: `¿Eliminar el consumo de ${fmtL(rec.litros)} en ${rec.area} del ${fmtDate(rec.fecha)}?`, okText: 'Eliminar', danger: true })) {
        AC.store.remove('consumos', id); AC.ui.toast('Registro eliminado');
        AC.store.log(`Se eliminó un registro de consumo del ${fmtDate(rec.fecha)} (${fmtL(rec.litros)})`, 'consumo');
        this.drawTable(root);
        root.querySelector('#todaySum').textContent = fmtL(AC.calc.sum(today(), today()));
      }
    },

    csv() {
      const rows = this.rows();
      AC.ui.download(`consumo_${filt.from}_${filt.to}.csv`, AC.ui.toCSV(rows, [
        { label: 'Fecha', get: (r) => r.fecha }, { label: 'Área', get: (r) => r.area },
        { label: 'Medidor', get: (r) => { const m = AC.store.find('medidores', r.medidorId); return m ? m.codigo : ''; } },
        { label: 'Lectura inicial', get: (r) => r.lecturaInicial }, { label: 'Lectura final', get: (r) => r.lecturaFinal },
        { label: 'Litros', get: (r) => r.litros }, { label: 'Observaciones', get: (r) => r.obs },
        { label: 'Registró', get: (r) => AC.ui.userName(r.usuarioId) }
      ]), 'text/csv;charset=utf-8');
    }
  };
})(window.AC);
