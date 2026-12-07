/* ==========================================================
   Vista: Bitácora de modificaciones (RF-20, RNF Auditoría)
   Conserva fecha, usuario y acción de las operaciones importantes.
   Solo Dirección.
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtDateTime } = AC.ui;
  let q = '';

  AC.views.bitacora = {
    perm: 'bitacora',
    heading: () => ({ title: 'Bitácora', subtitle: 'Registro de quién hizo qué y cuándo.', icon: 'list', tone: 'blue' }),

    async render(root) {
      root.innerHTML = `
      <div class="filters">
        <div class="f grow"><label for="bQ">Buscar</label><input class="input" id="bQ" type="search" placeholder="Usuario, acción o detalle…" value="${esc(q)}"></div>
        <div class="grow"></div>
        <button class="btn btn-outline btn-sm" type="button" id="bCsv">${AC.icon('download', 16)} Exportar CSV</button>
        <button class="btn btn-primary btn-sm" type="button" id="bPdf">${AC.icon('pdf', 16)} Exportar PDF</button>
      </div>
      <p class="small muted" style="margin-bottom:10px">${AC.store.isApi()
        ? 'Bitácora de auditoría del servidor: se registra automáticamente cada alta, cambio o baja hecha a través de la API.'
        : 'Modo demostración: se muestran las actividades registradas en este navegador.'}</p>
      <div class="card" style="padding:12px" id="bTable"><p class="muted">Cargando…</p></div>`;
      let rows = [];
      try { rows = (await AC.store.audit()).slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1)); }
      catch (e) { root.querySelector('#bTable').innerHTML = `<div class="banner bad">${esc(e.message)}</div>`; return; }
      const name = (r) => r.usuario || AC.ui.userName(r.usuarioId);
      const filtered = () => {
        const t = q.toLowerCase();
        return t ? rows.filter((r) => `${name(r)} ${r.accion} ${r.entidad || ''} ${r.detalle}`.toLowerCase().includes(t)) : rows;
      };
      const draw = () => {
        const list = filtered();
        root.querySelector('#bTable').innerHTML = AC.ui.table({
          rows: list.slice(0, 300), empty: 'Sin registros.',
          columns: [
            { label: 'Fecha y hora', render: (r) => fmtDateTime(r.fecha), cls: 'nowrap' },
            { label: 'Usuario', render: (r) => esc(name(r)) },
            { label: 'Acción', render: (r) => AC.ui.badge(r.accion, r.accion === 'eliminar' || r.accion === 'DELETE' ? 'bad' : 'info') },
            { label: 'Detalle', render: (r) => `${r.entidad ? `<b>${esc(r.entidad)}</b> · ` : ''}${esc(r.detalle)}` }
          ]
        }) + (list.length > 300 ? '<p class="small muted mt-1">Se muestran los 300 más recientes; el CSV incluye todos.</p>' : '');
      };
      draw();
      root.querySelector('#bQ').addEventListener('input', AC.ui.debounce((e) => { q = e.target.value; draw(); }, 200));
      root.querySelector('#bPdf').addEventListener('click', () => {
        const list = filtered().slice(0, 2000);
        AC.informe.tablePdf('Bitácora de modificaciones', q ? `Registros que contienen "${q}"` : 'Todas las operaciones registradas',
          [{ label: 'Fecha y hora', w: 1.3 }, { label: 'Usuario', w: 1.4 }, { label: 'Acción', w: 1 }, { label: 'Detalle', w: 4 }],
          list.map((r) => [fmtDateTime(r.fecha), name(r), r.accion, `${r.entidad ? `${r.entidad} · ` : ''}${r.detalle}`]), `Bitacora_${AC.date.today()}.pdf`);
      });
      root.querySelector('#bCsv').addEventListener('click', () => {
        AC.ui.download(`bitacora_${AC.date.today()}.csv`, AC.ui.toCSV(filtered(), [
          { label: 'Fecha', get: (r) => r.fecha }, { label: 'Usuario', get: (r) => name(r) }, { label: 'Acción', get: (r) => r.accion },
          { label: 'Entidad', get: (r) => r.entidad || '' }, { label: 'Detalle', get: (r) => r.detalle }
        ]), 'text/csv;charset=utf-8');
      });
    }
  };
})(window.AC);
