/* ==========================================================
   Vista: Mantenimiento (tareas, vinculadas o no a fugas)
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtDate } = AC.ui;

  const ESTADOS = ['Pendiente', 'En proceso', 'Completado'];
  let filtro = 'Todas';

  function fields() {
    const resp = AC.store.all('usuarios').filter((u) => u.activo !== false && ['mantenimiento', 'administracion', 'direccion'].includes(u.rol)).map((u) => u.nombre);
    const fugas = AC.store.all('fugas').map((f) => ({ value: f.id, label: `${AC.ui.folio(f)} · ${f.ubicacion} · ${AC.ui.fmtDate(f.fecha)} (${f.estado})` }));
    return [
      { name: 'actividad', label: 'Actividad', type: 'text', required: true, maxlength: 120 },
      { name: 'fecha', label: 'Fecha programada', type: 'date', required: true },
      { name: 'responsable', label: 'Responsable', type: 'select', required: true, options: resp },
      { name: 'estado', label: 'Estado', type: 'select', required: true, options: ESTADOS },
      { name: 'fugaId', label: 'Fuga vinculada (opcional)', type: 'select', options: [{ value: '', label: '— Ninguna —' }].concat(fugas) },
      { name: 'costo', label: 'Costo de materiales / reparación ($)', type: 'number', min: 0, max: 10000000, step: 0.01 },
      { name: 'notas', label: 'Notas', type: 'textarea', rows: 2 }
    ];
  }

  AC.views.mantenimiento = {
    perm: 'mantenimiento',
    heading: () => ({ title: 'Mantenimiento', subtitle: 'Da seguimiento a reparaciones y revisiones.', icon: 'wrench', tone: 'blue' }),

    render(root) {
      const all = AC.store.all('mantenimientos').slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      const cnt = (e) => (e === 'Todas' ? all.length : all.filter((m) => m.estado === e).length);
      const list = filtro === 'Todas' ? all : all.filter((m) => m.estado === filtro);
      const gasto = all.reduce((a, m) => a + Number(m.costo || 0), 0);
      const fugasAt = all.filter((m) => m.fugaId && m.estado === 'Completado').length;
      root.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi"><small>Tareas completadas</small><b>${cnt('Completado')}</b></div>
        <div class="kpi"><small>Pendientes / en proceso</small><b>${cnt('Pendiente') + cnt('En proceso')}</b></div>
        <div class="kpi"><small>Fugas reparadas con tarea</small><b>${fugasAt}</b></div>
        <div class="kpi"><small>Costo total de mantenimiento</small><b>${AC.ui.fmtMoney(gasto)}</b></div>
      </div>
      <div class="section-title"><h2>Tareas de mantenimiento</h2><button class="btn btn-primary btn-sm" type="button" data-action="new">${AC.icon('plus', 16)} Nueva tarea</button></div>
      <div class="tabs">${['Todas'].concat(ESTADOS).map((e) => `<button type="button" class="tab ${filtro === e ? 'active' : ''}" data-action="tab" data-v="${e}">${e} (${cnt(e)})</button>`).join('')}</div>
      <div class="card" style="padding:12px">${AC.ui.table({
        rows: list, empty: 'No hay tareas en esta categoría.',
        columns: [
          { label: 'Fecha', render: (m) => fmtDate(m.fecha), cls: 'nowrap' },
          { label: 'Actividad', render: (m) => `<b>${esc(m.actividad)}</b>${m.notas ? `<div class="small muted">${esc(m.notas)}</div>` : ''}` },
          { label: 'Responsable', render: (m) => esc(m.responsable) },
          { label: 'Fuga vinculada', render: (m) => { const f = AC.store.find('fugas', m.fugaId); return f ? esc(f.ubicacion) : '<span class="muted">—</span>'; } },
          { label: 'Costo', num: true, render: (m) => (Number(m.costo) ? AC.ui.fmtMoney(m.costo) : '<span class="muted">—</span>') },
          { label: 'Estado', render: (m) => AC.ui.badgeMant(m.estado) },
          { label: '', cls: 'actions', render: (m) => AC.ui.actionBtn('edit', m.id, 'edit', 'Editar') + (AC.auth.can('delete') ? AC.ui.actionBtn('del', m.id, 'trash', 'Eliminar', true) : '') }
        ]
      })}</div>`;
      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action;
        if (a === 'tab') { filtro = el.dataset.v; this.render(root); }
        if (a === 'new') this.form(root);
        if (a === 'edit') this.form(root, el.dataset.id);
        if (a === 'del') this.remove(root, el.dataset.id);
      });
    },

    form(root, id) {
      const rec = id ? AC.store.find('mantenimientos', id) : null;
      const me = AC.auth.user();
      AC.ui.formModal({
        title: rec ? 'Editar tarea' : 'Nueva tarea de mantenimiento', fields: fields(),
        values: rec || { fecha: AC.date.today(), responsable: me.nombre, estado: 'Pendiente', costo: 0 },
        onSubmit: async (v) => {
          let saved;
          if (v.costo === '') v.costo = 0;
          if (rec) saved = AC.store.update('mantenimientos', id, v); else saved = AC.store.add('mantenimientos', v);
          AC.store.log(`${rec ? 'Se actualizó' : 'Se registró'} la tarea de mantenimiento "${v.actividad}" (${v.estado})`, 'mantenimiento');
          AC.ui.toast(rec ? 'Tarea actualizada' : 'Tarea creada');
          this.render(root);
          // Si se completa una tarea vinculada a una fuga abierta, se ofrece cerrar la fuga
          const f = saved.fugaId ? AC.store.find('fugas', saved.fugaId) : null;
          if (saved.estado === 'Completado' && f && f.estado !== 'Resuelta') {
            if (await AC.ui.confirm({ title: 'Cerrar fuga', message: `La tarea está completada. ¿Marcar también como resuelta la fuga en ${f.ubicacion}?`, okText: 'Sí, resolver' })) {
              const now = AC.date.ymdhm(new Date());
              AC.store.update('fugas', f.id, { estado: 'Resuelta', resuelta: now, atendida: f.atendida || now });
              AC.store.log(`Se resolvió la fuga en ${f.ubicacion}`, 'fuga');
              AC.ui.toast('Fuga marcada como resuelta');
            }
          }
        }
      });
    },

    async remove(root, id) {
      const m = AC.store.find('mantenimientos', id); if (!m) return;
      if (await AC.ui.confirm({ title: 'Eliminar tarea', message: `¿Eliminar la tarea "${m.actividad}"?`, okText: 'Eliminar', danger: true })) {
        AC.store.remove('mantenimientos', id); AC.ui.toast('Tarea eliminada');
        AC.store.log(`Se eliminó la tarea de mantenimiento "${m.actividad}"`, 'mantenimiento'); this.render(root);
      }
    }
  };
})(window.AC);
