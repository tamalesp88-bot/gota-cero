/* ==========================================================
   Vista: Cisternas y lecturas de nivel
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtL, fmtDateTime } = AC.ui;

  const structural = () => AC.auth.can('delete');
  const nowLocal = () => AC.date.ymdhm(new Date());

  AC.views.cisternas = {
    perm: 'cisternas',
    heading: () => ({ title: 'Cisternas', subtitle: 'Controla el nivel de agua almacenada.', icon: 'tank', tone: 'blue' }),

    render(root) {
      const lv = AC.calc.tankLevels(); const s = AC.store.settings();
      root.innerHTML = `
      <div class="section-title"><h2>Niveles actuales ${lv.pct !== null ? `· promedio ${lv.pct}%` : ''}</h2>
        ${structural() ? `<button class="btn btn-primary btn-sm" type="button" data-action="new">${AC.icon('plus', 16)} Nueva cisterna</button>` : ''}</div>
      ${lv.items.length ? `<div class="tank-grid">${lv.items.map((i) => {
        const low = i.pct !== null && i.pct < s.umbralNivelBajo;
        return `<article class="card tank">
          <div class="tank-head"><div><h3>${esc(i.cisterna.nombre)}</h3><div class="small muted">${esc(i.cisterna.ubicacion)} · ${fmtL(i.cisterna.capacidad)}</div></div>
            ${low ? AC.ui.badge('Nivel bajo', 'bad') : i.pct === null ? AC.ui.badge('Sin lecturas', 'mute') : AC.ui.badge('Normal', 'ok')}</div>
          <div class="tank-level">
            <div class="tank-vis ${low ? 'low' : ''}" role="img" aria-label="Nivel ${i.pct || 0}%"><i style="height:${i.pct || 0}%"></i></div>
            <div><div class="tank-pct">${i.pct === null ? '—' : i.pct}<small>${i.pct === null ? '' : '%'}</small></div>
              <div class="small muted">${i.litros === null ? '' : `≈ ${fmtL(i.litros)}`}</div>
              <div class="small muted">${i.fecha ? `Lectura: ${fmtDateTime(i.fecha)}` : ''}</div></div>
          </div>
          <div class="tank-actions">
            <button class="btn btn-primary btn-sm" type="button" data-action="reading" data-id="${i.cisterna.id}">${AC.icon('plus', 15)} Registrar lectura</button>
            <button class="btn btn-outline btn-sm" type="button" data-action="history" data-id="${i.cisterna.id}">Historial</button>
            ${structural() ? AC.ui.actionBtn('edit', i.cisterna.id, 'edit', 'Editar') + AC.ui.actionBtn('del', i.cisterna.id, 'trash', 'Eliminar', true) : ''}
          </div></article>`;
      }).join('')}</div>` : '<div class="card table-empty">No hay cisternas registradas.</div>'}`;

      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action; const id = el.dataset.id;
        if (a === 'new') this.form(root);
        if (a === 'edit') this.form(root, id);
        if (a === 'del') this.remove(root, id);
        if (a === 'reading') this.reading(root, id);
        if (a === 'history') this.history(root, id);
      });
    },

    form(root, id) {
      const rec = id ? AC.store.find('cisternas', id) : null;
      AC.ui.formModal({
        title: rec ? 'Editar cisterna' : 'Nueva cisterna',
        fields: [
          { name: 'nombre', label: 'Nombre', type: 'text', required: true, maxlength: 60 },
          { name: 'ubicacion', label: 'Ubicación', type: 'text', required: true, maxlength: 60 },
          { name: 'capacidad', label: 'Capacidad (L)', type: 'number', required: true, min: 100, max: 5000000, step: 1 }
        ],
        values: rec || { capacidad: 10000 },
        onSubmit: (v) => {
          if (rec) AC.store.update('cisternas', id, v); else AC.store.add('cisternas', v);
          AC.ui.toast(rec ? 'Cisterna actualizada' : 'Cisterna creada'); this.render(root);
        }
      });
    },

    async remove(root, id) {
      const c = AC.store.find('cisternas', id); if (!c) return;
      if (await AC.ui.confirm({ title: 'Eliminar cisterna', message: `¿Eliminar "${c.nombre}" y todas sus lecturas?`, okText: 'Eliminar', danger: true })) {
        AC.store.all('lecturas').filter((l) => l.cisternaId === id).forEach((l) => AC.store.remove('lecturas', l.id));
        AC.store.remove('cisternas', id); AC.ui.toast('Cisterna eliminada'); this.render(root);
      }
    },

    reading(root, id) {
      const c = AC.store.find('cisternas', id); if (!c) return;
      const last = AC.calc.lastReading(id);
      AC.ui.formModal({
        title: `Registrar lectura · ${c.nombre}`,
        fields: [
          { name: 'nivel', label: 'Nivel de agua (%)', type: 'number', required: true, min: 0, max: 100, step: 1, hint: last ? `Última lectura: ${last.nivel}%` : '' },
          { name: 'fecha', label: 'Fecha y hora', type: 'datetime-local', required: true, max: nowLocal() }
        ],
        values: { fecha: nowLocal() },
        validate: (v) => (v.fecha > nowLocal() ? { fecha: 'La fecha no puede ser futura.' } : {}),
        onSubmit: (v) => {
          AC.store.add('lecturas', { cisternaId: id, fecha: v.fecha, nivel: v.nivel, usuarioId: AC.auth.user().id });
          AC.store.log(`Se actualizó el nivel de ${c.nombre}: ${v.nivel}%`, 'cisterna');
          if (v.nivel < AC.store.settings().umbralNivelBajo) AC.ui.toast(`¡Nivel bajo en ${c.nombre}! Revisa el suministro de la toma municipal.`, 'warn');
          else AC.ui.toast('Lectura registrada');
          this.render(root);
        }
      });
    },

    history(root, id) {
      const c = AC.store.find('cisternas', id); if (!c) return;
      const m = AC.ui.modal({
        title: `Historial · ${c.nombre}`, wide: true,
        body: `<div class="chart-box" id="hChart"></div><div class="mt-2" id="hTable"></div>`
      });
      const draw = () => {
        const list = AC.store.all('lecturas').filter((l) => l.cisternaId === id).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
        const asc = list.slice(0, 30).reverse();
        AC.charts.line(m.el.querySelector('#hChart'), { labels: asc.map((l) => { const d = new Date(l.fecha); return `${d.getDate()}/${d.getMonth() + 1}`; }), values: asc.map((l) => Number(l.nivel)), unit: '%', yMax: 100, height: 210, aria: 'Nivel de cisterna' });
        m.el.querySelector('#hTable').innerHTML = AC.ui.table({
          rows: list.slice(0, 15), empty: 'Sin lecturas.',
          columns: [
            { label: 'Fecha', render: (l) => fmtDateTime(l.fecha) }, { label: 'Nivel', num: true, render: (l) => `${l.nivel}%` },
            { label: 'Litros aprox.', num: true, render: (l) => fmtL(c.capacidad * l.nivel / 100) },
            { label: 'Registró', render: (l) => esc(AC.ui.userName(l.usuarioId)) },
            { label: '', cls: 'actions', render: (l) => (AC.auth.can('delete') ? AC.ui.actionBtn('delread', l.id, 'trash', 'Eliminar lectura', true) : '') }
          ]
        });
      };
      draw();
      AC.ui.delegate(m.el, 'click', '[data-action="delread"]', async (ev, el) => {
        if (await AC.ui.confirm({ title: 'Eliminar lectura', message: '¿Eliminar esta lectura?', okText: 'Eliminar', danger: true })) {
          AC.store.remove('lecturas', el.dataset.id); draw(); this.render(root);
        }
      });
    }
  };
})(window.AC);
