/* ==========================================================
   Vista: Reportar Fuga (formulario + seguimiento de reportes)
   Flujo de estados: Pendiente → En atención → Resuelta (HU-06, HU-07, HU-08)
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtDateTime, fmtL, fmtHours } = AC.ui;

  const MAX_MB = 5;
  let foto = '';
  let filtro = 'Todas';

  const manage = () => AC.auth.can('fugas.manage');

  function visibles() {
    const me = AC.auth.user();
    return AC.store.all('fugas')
      .filter((f) => manage() || f.reportadoPor === me.id)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  }

  AC.views.fugas = {
    perm: 'fugas',
    heading: () => ({ title: 'Reportar Fuga', subtitle: 'Notifica una fuga o anomalía en el sistema.', icon: 'alert', tone: 'red' }),

    render(root) {
      foto = '';
      const s = AC.store.settings();
      root.innerHTML = `
      <section class="form-layout">
        <div class="card form-card">
          <form id="fugaForm" class="form-grid" novalidate>
            <div class="field stack"><label for="fu_ubicacion">Ubicación de la fuga: *</label>
              <div class="ctl"><select class="select" id="fu_ubicacion" name="ubicacion" required>
                <option value="">Selecciona una ubicación</option>${s.ubicaciones.map((u) => `<option>${esc(u)}</option>`).join('')}</select>
                <div class="error" data-err="ubicacion"></div></div></div>
            <div class="field stack"><label for="fu_desc">Descripción del problema: *</label>
              <div class="ctl"><textarea class="textarea" id="fu_desc" name="descripcion" rows="3" maxlength="500" placeholder="Describe el problema..."></textarea>
                <div class="error" data-err="descripcion"></div></div></div>
            <div class="field stack"><label for="fu_prio">Prioridad:</label>
              <div class="ctl"><select class="select" id="fu_prio" name="prioridad">
                <option value="Baja">Baja · goteo leve</option><option value="Media" selected>Media · fuga constante</option><option value="Alta">Alta · chorro o inundación</option></select></div></div>
            <div class="field stack"><label>Foto (opcional):</label>
              <div class="ctl">
                <div class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="Subir imagen">
                  <div id="dzEmpty">${AC.icon('camera', 26)}<b>Subir imagen</b><small>PNG, JPG (Máx. ${MAX_MB} MB)</small></div>
                  <div class="preview hidden" id="dzPreview"><img alt="Vista previa de la foto"><button type="button" id="dzRemove" aria-label="Quitar foto">${AC.icon('x', 14)}</button></div>
                </div>
                <input type="file" id="fu_file" accept="image/png,image/jpeg" class="hidden">
                <div class="error" data-err="foto" id="fotoErr"></div></div></div>
            <div class="form-actions">
              <button class="btn btn-primary" type="submit">${AC.icon('send', 18)} Enviar Reporte</button>
              <button class="btn btn-outline" type="button" id="fugaCancel">${AC.icon('x', 18)} Cancelar</button>
            </div>
          </form>
        </div>
        <aside class="info-panel">
          <h3><span style="color:var(--danger)">${AC.icon('alert', 22)}</span> Importante</h3>
          <p>Tu reporte será enviado a mantenimiento para su pronta atención.</p>
          ${AC.art.warnDrop()}
        </aside>
      </section>

      <section>
        <div class="section-title"><h2>${manage() ? 'Reportes de fugas' : 'Mis reportes'}</h2></div>
        <div class="tabs" id="leakTabs" role="tablist"></div>
        <div class="leak-list" id="leakList"></div>
      </section>`;

      this.bindForm(root);
      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action; const id = el.dataset.id;
        if (a === 'tab') { filtro = el.dataset.v; this.drawList(root); }
        if (a === 'view') this.detail(id);
        if (a === 'pdf') { const f = AC.store.find('fugas', id); if (f) AC.informe.fugaPdf(f).then(() => AC.ui.toast(`Ficha ${AC.ui.folio(f)} descargada`)).catch(() => AC.ui.toast('No se pudo generar el PDF.', 'error')); }
        if (a === 'attend') this.attend(root, id);
        if (a === 'resolve') this.resolve(root, id);
        if (a === 'reopen') this.reopen(root, id);
        if (a === 'del') this.remove(root, id);
      });
      this.drawList(root);
    },

    bindForm(root) {
      const form = root.querySelector('#fugaForm');
      const dz = root.querySelector('#dropzone'); const file = root.querySelector('#fu_file');
      const errBox = root.querySelector('#fotoErr');

      const setPhoto = (data) => {
        foto = data || '';
        root.querySelector('#dzEmpty').classList.toggle('hidden', !!foto);
        root.querySelector('#dzPreview').classList.toggle('hidden', !foto);
        if (foto) root.querySelector('#dzPreview img').src = foto;
      };
      const handle = async (f) => {
        errBox.textContent = '';
        if (!f) return;
        if (!/^image\/(png|jpe?g)$/.test(f.type)) { errBox.textContent = 'Solo se permiten imágenes PNG o JPG.'; return; }
        if (f.size > MAX_MB * 1024 * 1024) { errBox.textContent = `La imagen supera ${MAX_MB} MB.`; return; }
        try { setPhoto(await AC.ui.compressImage(f, 1024, 0.75)); } catch (e) { errBox.textContent = e.message; }
      };
      dz.addEventListener('click', (e) => { if (!e.target.closest('#dzRemove')) file.click(); });
      dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
      file.addEventListener('change', () => { handle(file.files[0]); file.value = ''; });
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
      dz.addEventListener('drop', (e) => handle(e.dataTransfer.files[0]));
      root.querySelector('#dzRemove').addEventListener('click', (e) => { e.stopPropagation(); setPhoto(''); });

      const reset = () => { form.reset(); setPhoto(''); errBox.textContent = ''; AC.ui.showErrors(form, {}); };
      root.querySelector('#fugaCancel').addEventListener('click', reset);

      let sending = false;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (sending) return;
        const v = AC.ui.readForm(form, [{ name: 'ubicacion' }, { name: 'descripcion' }, { name: 'prioridad' }]);
        const errs = {};
        if (!v.ubicacion) errs.ubicacion = 'Selecciona la ubicación.';
        if (v.descripcion.length < 5) errs.descripcion = 'Describe el problema (mínimo 5 caracteres).';
        if (Object.keys(errs).length) { AC.ui.showErrors(form, errs); return; }
        // HU-06 / CP-03: se genera número de reporte, fecha y hora, usuario y estado "Pendiente"
        sending = true;
        const btn = form.querySelector('button[type="submit"]'); btn.disabled = true;
        let f;
        try {
          f = await AC.store.addAsync('fugas', { fecha: AC.date.ymdhm(new Date()), ubicacion: v.ubicacion, descripcion: v.descripcion, prioridad: v.prioridad, foto, estado: 'Pendiente', reportadoPor: AC.auth.user().id, atendida: '', resuelta: '', notas: '' });
        } catch (err) {
          AC.ui.toast(`No se pudo enviar el reporte: ${err.message}`, 'error');
          return;
        } finally { sending = false; btn.disabled = false; }
        AC.store.log(`Se reportó la fuga ${AC.ui.folio(f)} en ${v.ubicacion}`, 'fuga');
        reset(); filtro = 'Todas'; this.drawList(root);
        AC.ui.modal({
          title: 'Reporte enviado',
          body: `<div class="banner info">${AC.icon('check', 22)}<div>Tu reporte fue enviado a mantenimiento para su atención.</div></div>
            <dl class="dl mt-2">
              <dt>Número de reporte</dt><dd><b style="font-size:1.25em">${AC.ui.folio(f)}</b></dd>
              <dt>Fecha y hora</dt><dd>${fmtDateTime(f.fecha)}</dd>
              <dt>Ubicación</dt><dd>${esc(f.ubicacion)}</dd>
              <dt>Descripción</dt><dd>${esc(f.descripcion)}</dd>
              <dt>Prioridad</dt><dd>${AC.ui.badgePrioridad(f.prioridad)}</dd>
              <dt>Reportó</dt><dd>${esc(AC.auth.user().nombre)}</dd>
              <dt>Estado</dt><dd>${AC.ui.badgeFuga(f.estado)}</dd>
            </dl>`,
          footer: '<button class="btn btn-primary" type="button" data-close>Entendido</button>'
        });
      });
    },

    drawList(root) {
      const all = visibles();
      const cnt = (e) => (e === 'Todas' ? all.length : all.filter((f) => f.estado === e).length);
      root.querySelector('#leakTabs').innerHTML = ['Todas', 'Pendiente', 'En atención', 'Resuelta'].map((e) =>
        `<button type="button" class="tab ${filtro === e ? 'active' : ''}" data-action="tab" data-v="${e}">${e === 'Pendiente' ? 'Pendientes' : e === 'Resuelta' ? 'Resueltas' : e} (${cnt(e)})</button>`).join('');
      const list = filtro === 'Todas' ? all : all.filter((f) => f.estado === filtro);
      const cls = { Pendiente: 'abierta', 'En atención': 'proceso', Resuelta: 'resuelta' };
      root.querySelector('#leakList').innerHTML = list.length ? list.map((f) => {
        const h = AC.calc.leakAttentionHours(f);
        return `<article class="leak ${cls[f.estado]}">
          <div class="thumb">${f.foto ? `<img src="${f.foto}" alt="Foto de la fuga">` : AC.icon('drop', 30)}</div>
          <div>
            <h4><span class="muted small">${AC.ui.folio(f)}</span> ${esc(f.ubicacion)} ${AC.ui.badgeFuga(f.estado)} ${AC.ui.badgePrioridad(f.prioridad)}</h4>
            <p>${esc(f.descripcion)}</p>
            <div class="meta">${fmtDateTime(f.fecha)} · Reportó: ${esc(AC.ui.userName(f.reportadoPor))}${h !== null ? ` · Resuelta en ${fmtHours(h)}` : ''}</div>
          </div>
          <div class="side">
            <div class="flex gap-1">
              <button class="btn btn-outline btn-sm" type="button" data-action="view" data-id="${f.id}">${AC.icon('eye', 15)} Ver</button>
              ${manage() && f.estado === 'Pendiente' ? `<button class="btn btn-primary btn-sm" type="button" data-action="attend" data-id="${f.id}">Atender</button>` : ''}
              ${manage() && f.estado !== 'Resuelta' ? `<button class="btn btn-primary btn-sm" type="button" data-action="resolve" data-id="${f.id}">${AC.icon('check', 15)} Resolver</button>` : ''}
              ${manage() && f.estado === 'Resuelta' ? `<button class="btn btn-outline btn-sm" type="button" data-action="reopen" data-id="${f.id}">Reabrir</button>` : ''}
              ${AC.ui.actionBtn('pdf', f.id, 'pdf', 'Descargar ficha PDF')}
              ${AC.auth.can('delete') ? AC.ui.actionBtn('del', f.id, 'trash', 'Eliminar reporte', true) : ''}
            </div>
          </div></article>`;
      }).join('') : '<div class="card table-empty">No hay reportes en esta categoría.</div>';
    },

    detail(id) {
      const f = AC.store.find('fugas', id); if (!f) return;
      const h = AC.calc.leakAttentionHours(f);
      AC.ui.modal({
        title: `Reporte ${AC.ui.folio(f)} · Fuga en ${f.ubicacion}`,
        body: `${f.foto ? `<img src="${f.foto}" alt="Foto de la fuga" style="width:100%;border-radius:14px;margin-bottom:14px">` : ''}
          <dl class="dl">
            <dt>Estado</dt><dd>${AC.ui.badgeFuga(f.estado)} ${AC.ui.badgePrioridad(f.prioridad)}</dd>
            <dt>Descripción</dt><dd>${esc(f.descripcion)}</dd>
            <dt>Reportada</dt><dd>${fmtDateTime(f.fecha)} por ${esc(AC.ui.userName(f.reportadoPor))}</dd>
            <dt>En atención</dt><dd>${f.atendida ? fmtDateTime(f.atendida) : '—'}</dd>
            <dt>Resuelta</dt><dd>${f.resuelta ? fmtDateTime(f.resuelta) : '—'}</dd>
            <dt>Tiempo de atención</dt><dd>${h !== null ? fmtHours(h) : '—'}</dd>
            <dt>Desperdicio estimado</dt><dd>${fmtL(AC.calc.leakWasteLiters(f))} <span class="muted small">(según prioridad)</span></dd>
            <dt>Notas de cierre</dt><dd>${esc(f.notas) || '—'}</dd>
          </dl>`
      });
    },

    attend(root, id) {
      const f = AC.store.find('fugas', id); if (!f) return;
      AC.store.update('fugas', id, { estado: 'En atención', atendida: AC.date.ymdhm(new Date()) });
      // Se crea la tarea de mantenimiento vinculada (si no existe)
      if (!AC.store.all('mantenimientos').some((m) => m.fugaId === id)) {
        AC.store.add('mantenimientos', { fecha: AC.date.today(), actividad: `Atender fuga en ${f.ubicacion}`, responsable: AC.auth.user().nombre, estado: 'En proceso', fugaId: id, notas: '' });
      }
      AC.store.log(`La fuga ${AC.ui.folio(f)} en ${f.ubicacion} está en atención`, 'fuga');
      AC.ui.toast('Fuga en atención. Se creó la tarea de mantenimiento.');
      this.drawList(root);
    },

    resolve(root, id) {
      const f = AC.store.find('fugas', id); if (!f) return;
      AC.ui.formModal({
        title: `Resolver fuga en ${f.ubicacion}`, submitText: 'Marcar como resuelta',
        fields: [{ name: 'notas', label: 'Notas de cierre (qué se reparó)', type: 'textarea', placeholder: 'Ej. Se cambió el empaque de la llave.' }],
        values: { notas: f.notas },
        onSubmit: (v) => {
          const now = AC.date.ymdhm(new Date());
          AC.store.update('fugas', id, { estado: 'Resuelta', resuelta: now, atendida: f.atendida || now, notas: v.notas });
          AC.store.all('mantenimientos').filter((m) => m.fugaId === id && m.estado !== 'Completado').forEach((m) => AC.store.update('mantenimientos', m.id, { estado: 'Completado' }));
          AC.store.log(`Se resolvió la fuga ${AC.ui.folio(f)} en ${f.ubicacion}`, 'fuga');
          AC.ui.toast('Fuga marcada como resuelta');
          this.drawList(root);
        }
      });
    },

    reopen(root, id) {
      const f = AC.store.find('fugas', id); if (!f) return;
      AC.store.update('fugas', id, { estado: 'Pendiente', resuelta: '' });
      AC.store.log(`Se reabrió la fuga ${AC.ui.folio(f)} en ${f.ubicacion}`, 'fuga');
      AC.ui.toast('Fuga reabierta', 'warn'); this.drawList(root);
    },

    async remove(root, id) {
      const f = AC.store.find('fugas', id); if (!f) return;
      if (await AC.ui.confirm({ title: 'Eliminar reporte', message: `¿Eliminar el reporte de fuga en ${f.ubicacion}? Esta acción no se puede deshacer.`, okText: 'Eliminar', danger: true })) {
        AC.store.remove('fugas', id);
        AC.store.log(`Se eliminó el reporte de fuga ${AC.ui.folio(f)} (${f.ubicacion})`, 'fuga');
        AC.store.all('mantenimientos').filter((m) => m.fugaId === id).forEach((m) => AC.store.update('mantenimientos', m.id, { fugaId: '' }));
        AC.ui.toast('Reporte eliminado'); this.drawList(root);
      }
    }
  };
})(window.AC);
