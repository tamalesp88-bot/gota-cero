/* ==========================================================
   Vista: Configuración (perfil, escuela, catálogos y datos)
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc } = AC.ui;

  const lines = (txt) => Array.from(new Set(String(txt).split('\n').map((x) => x.trim()).filter(Boolean)));

  AC.views.config = {
    perm: null,
    heading: () => ({ title: 'Configuración', subtitle: 'Ajusta tu perfil y los parámetros del sistema.', icon: 'gear', tone: 'blue' }),

    /** Rincón secreto: arbolito 3D que enciende el modo navideño. */
    secret() {
      const on = AC.navidad && AC.navidad.active;
      const tier = (n) => `<div class="xt-tier xt-t${n}">${[0, 60, 120].map((d) => `<i class="xt-plane" style="--ry:${d}deg"><b></b><b></b><b></b></i>`).join('')}</div>`;
      const m = AC.ui.modal({
        title: '🎄 Rincón secreto',
        body: `<div class="xmas-scene ${on ? 'lit' : ''}">
            <div class="xmas-tree-wrap"><div class="xmas-tree">
              <span class="xt-star">★</span>${tier(1)}${tier(2)}${tier(3)}<i class="xt-trunk"></i>
            </div><i class="xt-floor"></i>
            <span class="xt-gift g1"></span><span class="xt-gift g2"></span><span class="xt-gift g3"></span></div>
          </div>
          <p class="xmas-msg">Encontraste el arbolito escondido. ¿Quieres que Gota Cero se vista de Navidad?</p>
          <label class="xmas-switch"><input type="checkbox" ${on ? 'checked' : ''}><span class="xs-track"><i></i></span><b>Modo navideño</b></label>`,
        footer: '<button class="btn btn-ghost" type="button" data-close>Cerrar</button>'
      });
      const sw = m.el.querySelector('.xmas-switch input');
      sw.addEventListener('change', () => {
        AC.navidad.set(sw.checked, { fanfare: true });
        m.el.querySelector('.xmas-scene').classList.toggle('lit', sw.checked);
        AC.ui.toast(sw.checked ? '🎄 ¡Feliz Navidad! Gota Cero se vistió de fiesta.' : 'Modo navideño apagado. ¡Hasta el próximo diciembre!');
      });
    },

    render(root) {
      const me = AC.auth.user(); const s = AC.store.settings();
      const school = AC.auth.can('config.school'); const admin = AC.auth.can('*');
      const F = (name, label, type, val, extra) => AC.ui.fieldsHtml([Object.assign({ name, label, type, required: true }, extra || {})], { [name]: val }, 'cf');

      root.innerHTML = `<div class="cfg-grid">
        <section class="card">
          <div class="card-title"><h3>${AC.icon('user', 20)} Mi perfil</h3>${AC.ui.badge(AC.auth.roleLabel(me.rol), 'info')}</div>
          <form id="fPerfil" class="form-grid" novalidate>
            ${F('nombre', 'Nombre', 'text', me.nombre, { maxlength: 80 })}
            <div class="field stack"><label>Correo</label><div class="ctl"><input class="input" value="${esc(me.correo)}" disabled></div></div>
            ${F('password', 'Nueva contraseña (opcional)', 'password', '', { required: false, autocomplete: 'new-password', hint: 'Déjalo vacío para conservar la actual.' })}
            ${F('password2', 'Confirmar contraseña', 'password', '', { required: false, autocomplete: 'new-password' })}
            <div class="form-actions"><button class="btn btn-primary" type="submit">${AC.icon('save', 18)} Guardar perfil</button></div>
          </form>
        </section>

        ${school ? `
        <section class="card">
          <div class="card-title"><h3>${AC.icon('home', 20)} Datos de la escuela</h3></div>
          <form id="fEscuela" class="form-grid" novalidate>
            ${F('escuela', 'Nombre de la escuela', 'text', s.escuela, { maxlength: 80 })}
            ${F('alumnos', 'Número de alumnos', 'number', s.alumnos, { min: 1, max: 100000, step: 1 })}
            ${F('trabajadores', 'Número de trabajadores', 'number', s.trabajadores, { min: 0, max: 100000, step: 1 })}
            ${F('tarifaM3', 'Tarifa del agua ($ por m³ = 1,000 L)', 'number', s.tarifaM3, { min: 0, max: 10000, step: 0.01, hint: 'Según el recibo del ayuntamiento; se usa para estimar el gasto.' })}
            ${F('diasSinLectura', 'Alerta: días sin lectura de un medidor', 'number', s.diasSinLectura, { min: 1, max: 60, step: 1 })}
            ${F('umbralPerdidas', 'Alerta de balance hídrico (% de pérdidas)', 'number', s.umbralPerdidas, { min: 1, max: 90, step: 0.5, hint: 'Diferencia entre lo que entra por la toma y lo que se registra como consumo.' })}
            ${F('lineaBase', 'Línea base de consumo (L/día)', 'number', s.lineaBase, { min: 1, step: 1, hint: 'Consumo promedio antes del programa; se usa para estimar el ahorro.' })}
            ${F('metaDiaria', 'Meta de consumo diario (L)', 'number', s.metaDiaria, { min: 1, step: 1 })}
            ${F('umbralNivelBajo', 'Alerta de nivel bajo de cisterna (%)', 'number', s.umbralNivelBajo, { min: 1, max: 99, step: 1 })}
            ${F('umbralConsumo', 'Alerta de consumo anormal (× promedio 14 días)', 'number', s.umbralConsumo, { min: 1.05, max: 10, step: 0.05 })}
            ${F('cBaja', 'Fuga baja: litros por hora estimados', 'number', s.caudalFuga.Baja, { min: 0, step: 1 })}
            ${F('cMedia', 'Fuga media: litros por hora estimados', 'number', s.caudalFuga.Media, { min: 0, step: 1 })}
            ${F('cAlta', 'Fuga alta: litros por hora estimados', 'number', s.caudalFuga.Alta, { min: 0, step: 1 })}
            <div class="form-actions"><button class="btn btn-primary" type="submit">${AC.icon('save', 18)} Guardar datos</button></div>
          </form>
        </section>

        <section class="card">
          <div class="card-title"><h3>${AC.icon('list', 20)} Catálogos</h3></div>
          <form id="fCatalogos" class="form-grid" novalidate>
            <div class="field stack"><label for="cat_areas">Áreas o departamentos (una por línea)</label><div class="ctl"><textarea class="textarea" id="cat_areas" rows="7">${esc(s.areas.join('\n'))}</textarea><div class="error" data-err="areas"></div></div></div>
            <div class="field stack"><label for="cat_ubi">Ubicaciones para fugas (una por línea)</label><div class="ctl"><textarea class="textarea" id="cat_ubi" rows="7">${esc(s.ubicaciones.join('\n'))}</textarea><div class="error" data-err="ubicaciones"></div></div></div>
            <div class="form-actions"><button class="btn btn-primary" type="submit">${AC.icon('save', 18)} Guardar catálogos</button></div>
          </form>
        </section>

        <section class="card">
          <div class="card-title"><h3>${AC.icon('shield', 20)} Datos y respaldos</h3></div>
          <p class="small muted">${AC.store.isApi()
            ? 'Los datos se guardan en la base de datos MySQL del servidor. El servidor genera una copia de respaldo automática cada 24 horas (carpeta <code>api/backups</code>); también puedes descargar una aquí.'
            : 'Modo demostración: los datos se guardan en este navegador. Exporta un respaldo con regularidad.'}</p>
          <div class="flex gap-1 wrap mt-2">
            <button class="btn btn-outline" type="button" data-action="export">${AC.icon('download', 17)} Exportar respaldo</button>
            ${admin ? `<button class="btn btn-outline" type="button" data-action="import">${AC.icon('upload', 17)} Importar respaldo</button><input type="file" id="importFile" accept="application/json,.json" class="hidden">` : ''}
          </div>
          ${admin ? `<div class="banner warn mt-2">${AC.icon('alert', 20)}<div>Zona delicada: estas acciones reemplazan o borran información.</div></div>
          <div class="flex gap-1 wrap mt-2">
            <button class="btn btn-danger-outline btn-sm" type="button" data-action="demo">${AC.icon('refresh', 15)} Restablecer datos de demostración</button>
            <button class="btn btn-danger-outline btn-sm" type="button" data-action="clear">${AC.icon('trash', 15)} Borrar datos operativos</button>
          </div>` : ''}
        </section>` : ''}
      </div>
      <footer class="cfg-foot">
        <span>Gota Cero v4 · Hecho con 💧 para cuidar el agua</span>
        <button class="secret-pine" type="button" data-secret aria-label="Rincón secreto">${AC.icon('tree', 18)}</button>
      </footer>`;

      // ----- Perfil
      const fP = root.querySelector('#fPerfil');
      fP.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = AC.ui.readForm(fP, [{ name: 'nombre' }, { name: 'password' }, { name: 'password2' }]);
        const errs = {};
        if (!v.nombre) errs.nombre = 'El nombre es obligatorio.';
        if (v.password && v.password.length < 6) errs.password = 'Mínimo 6 caracteres.';
        if (v.password !== v.password2) errs.password2 = 'Las contraseñas no coinciden.';
        if (Object.keys(errs).length) { AC.ui.showErrors(fP, errs); return; }
        const patch = { nombre: v.nombre }; if (v.password) Object.assign(patch, await AC.auth.passwordPatch(v.password));
        AC.store.update('usuarios', me.id, patch); AC.auth.refresh();
        delete me.password;
        if (v.password) AC.store.log('Cambió su contraseña', 'usuario');
        AC.ui.toast('Perfil actualizado'); AC.app.refreshChrome();
        fP.elements.password.value = ''; fP.elements.password2.value = ''; AC.ui.showErrors(fP, {});
      });

      if (school) {
        const defs = [
          { name: 'escuela', required: true }, { name: 'alumnos', type: 'number', required: true, min: 1 }, { name: 'trabajadores', type: 'number', required: true, min: 0 }, { name: 'tarifaM3', type: 'number', required: true, min: 0, max: 10000 },
          { name: 'diasSinLectura', type: 'number', required: true, min: 1, max: 60 }, { name: 'umbralPerdidas', type: 'number', required: true, min: 1, max: 90 }, { name: 'lineaBase', type: 'number', required: true, min: 1 }, { name: 'metaDiaria', type: 'number', required: true, min: 1 },
          { name: 'umbralNivelBajo', type: 'number', required: true, min: 1, max: 99 }, { name: 'umbralConsumo', type: 'number', required: true, min: 1.05, max: 10 },
          { name: 'cBaja', type: 'number', required: true, min: 0 }, { name: 'cMedia', type: 'number', required: true, min: 0 }, { name: 'cAlta', type: 'number', required: true, min: 0 }
        ];
        const fE = root.querySelector('#fEscuela');
        fE.addEventListener('submit', (e) => {
          e.preventDefault();
          const v = AC.ui.readForm(fE, defs); const errs = AC.ui.validate(v, defs);
          if (Object.keys(errs).length) { AC.ui.showErrors(fE, errs); return; }
          AC.store.log('Se modificaron los datos y parámetros de la escuela', 'sistema');
          AC.store.setSettings({ escuela: v.escuela, alumnos: v.alumnos, trabajadores: v.trabajadores, tarifaM3: v.tarifaM3, diasSinLectura: v.diasSinLectura, umbralPerdidas: v.umbralPerdidas, lineaBase: v.lineaBase, metaDiaria: v.metaDiaria, umbralNivelBajo: v.umbralNivelBajo, umbralConsumo: v.umbralConsumo, caudalFuga: { Baja: v.cBaja, Media: v.cMedia, Alta: v.cAlta } });
          AC.ui.toast('Datos de la escuela guardados'); AC.ui.showErrors(fE, {});
        });

        const fC = root.querySelector('#fCatalogos');
        fC.addEventListener('submit', (e) => {
          e.preventDefault();
          const areas = lines(root.querySelector('#cat_areas').value); const ubi = lines(root.querySelector('#cat_ubi').value);
          fC.querySelectorAll('[data-err]').forEach((x) => { x.textContent = ''; });
          let bad = false;
          if (!areas.length) { fC.querySelector('[data-err="areas"]').textContent = 'Agrega al menos un área.'; bad = true; }
          if (!ubi.length) { fC.querySelector('[data-err="ubicaciones"]').textContent = 'Agrega al menos una ubicación.'; bad = true; }
          if (bad) return;
          AC.store.setSettings({ areas, ubicaciones: ubi }); AC.ui.toast('Catálogos guardados');
          AC.store.log('Se modificaron los catálogos de áreas y ubicaciones', 'sistema');
        });
      }

      AC.ui.delegate(root, 'click', '[data-action]', async (ev, el) => {
        const a = el.dataset.action;
        try {
          if (a === 'export') {
            AC.ui.download(`gotacero_respaldo_${AC.date.today()}.json`, await AC.store.exportJSON(), 'application/json;charset=utf-8');
            AC.ui.toast('Respaldo exportado');
          }
          if (a === 'import') root.querySelector('#importFile').click();
          if (a === 'demo' && await AC.ui.confirm({ title: 'Restablecer datos de demostración', message: 'Se reemplazarán TODOS los datos actuales por los datos de ejemplo. ¿Continuar?', okText: 'Restablecer', danger: true })) {
            await AC.store.reset(); AC.auth.logout(); location.hash = ''; location.reload();
          }
          if (a === 'clear' && await AC.ui.confirm({ title: 'Borrar datos operativos', message: 'Se borrarán consumos, lecturas, suministros, fugas, mantenimientos, metas y actividades. Los usuarios y la configuración se conservan. ¿Continuar?', okText: 'Borrar todo', danger: true })) {
            await AC.store.clearOperational(); AC.ui.toast('Datos operativos borrados'); this.render(root);
          }
        } catch (e) { AC.ui.toast(e.message || 'No se pudo completar la operación.', 'error'); }
      });

      AC.ui.delegate(root, 'click', '[data-secret]', () => this.secret());

      const imp = root.querySelector('#importFile');
      if (imp) imp.addEventListener('change', async () => {
        const f = imp.files[0]; imp.value = ''; if (!f) return;
        if (f.size > 20 * 1024 * 1024) { AC.ui.toast('El archivo es demasiado grande.', 'error'); return; }
        try {
          const text = await f.text();
          if (!(await AC.ui.confirm({ title: 'Importar respaldo', message: 'Se reemplazarán los datos actuales por los del archivo. ¿Continuar?', okText: 'Importar', danger: true }))) return;
          await AC.store.importJSON(text);
          AC.auth.logout(); location.hash = ''; location.reload();
        } catch (e) { AC.ui.toast(e.message || 'No se pudo importar el archivo.', 'error'); }
      });
    }
  };
})(window.AC);
