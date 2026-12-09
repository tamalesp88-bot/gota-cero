/* ==========================================================
   Vista: Usuarios y roles (solo Dirección)
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc } = AC.ui;

  const activeDirectors = (exceptId) => AC.store.all('usuarios').filter((u) => u.rol === 'direccion' && u.activo !== false && u.id !== exceptId).length;

  AC.views.usuarios = {
    perm: 'usuarios',
    heading: () => ({ title: 'Usuarios', subtitle: 'Administra cuentas, roles y permisos.', icon: 'users', tone: 'blue' }),

    render(root) {
      const me = AC.auth.user();
      const users = AC.store.all('usuarios');
      root.innerHTML = `
      <div class="section-title"><h2>Cuentas del sistema</h2><button class="btn btn-primary btn-sm" type="button" data-action="new">${AC.icon('plus', 16)} Nuevo usuario</button></div>
      <div class="card" style="padding:12px">${AC.ui.table({
        rows: users, columns: [
          { label: 'Nombre', render: (u) => `<b>${esc(u.nombre)}</b>${u.id === me.id ? ' <span class="muted small">(tú)</span>' : ''}` },
          { label: 'Correo', render: (u) => esc(u.correo) },
          { label: 'Rol', render: (u) => AC.ui.badge(AC.auth.roleLabel(u.rol), 'info') },
          { label: 'Estado', render: (u) => (u.activo !== false ? AC.ui.badge('Activo', 'ok') : AC.ui.badge('Inactivo', 'mute')) },
          { label: '', cls: 'actions', render: (u) => AC.ui.actionBtn('edit', u.id, 'edit', 'Editar') + (u.id !== me.id ? AC.ui.actionBtn('del', u.id, 'trash', 'Eliminar', true) : '') }
        ]
      })}</div>
      <div class="banner info mt-2">${AC.icon('shield', 20)}<div><b>Permisos por rol.</b> Administrador (Dirección): acceso total. Administración: operación, reportes, medidores, metas y datos de la escuela. Mantenimiento: consumo, fugas, cisternas y tinacos (distribución de agua), lecturas de medidores y tareas. Docentes: consumo y fugas. Alumnos: reportar fugas y ver el dashboard.</div></div>`;
      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action;
        if (a === 'new') this.form(root);
        if (a === 'edit') this.form(root, el.dataset.id);
        if (a === 'del') this.remove(root, el.dataset.id);
      });
    },

    form(root, id) {
      const rec = id ? AC.store.find('usuarios', id) : null;
      const me = AC.auth.user();
      AC.ui.formModal({
        title: rec ? 'Editar usuario' : 'Nuevo usuario',
        fields: [
          { name: 'nombre', label: 'Nombre completo', type: 'text', required: true, maxlength: 80 },
          { name: 'correo', label: 'Correo', type: 'email', required: true, maxlength: 120 },
          { name: 'rol', label: 'Rol', type: 'select', required: true, options: Object.keys(AC.auth.ROLES).map((k) => ({ value: k, label: AC.auth.ROLES[k].label })) },
          { name: 'password', label: rec ? 'Nueva contraseña (opcional)' : 'Contraseña', type: 'password', required: !rec, autocomplete: 'new-password', hint: 'Mínimo 6 caracteres.' },
          { name: 'activo', label: 'Estado', type: 'checkbox', checkLabel: 'Cuenta activa' }
        ],
        values: rec ? Object.assign({}, rec, { password: '' }) : { rol: 'docente', activo: true },
        validate: (v) => {
          const e = {};
          if (AC.store.all('usuarios').some((u) => u.correo.toLowerCase() === v.correo.toLowerCase() && u.id !== id)) e.correo = 'Ese correo ya está registrado.';
          if (v.password && v.password.length < 6) e.password = 'La contraseña debe tener al menos 6 caracteres.';
          if (rec && rec.rol === 'direccion' && (v.rol !== 'direccion' || !v.activo) && activeDirectors(id) === 0) e.rol = 'Debe quedar al menos un usuario de Dirección activo.';
          if (rec && rec.id === me.id && !v.activo) e.activo = 'No puedes desactivar tu propia cuenta.';
          return e;
        },
        onSubmit: async (v) => {
          const data = { nombre: v.nombre, correo: v.correo.toLowerCase(), rol: v.rol, activo: v.activo };
          // La contraseña nunca se guarda en texto plano: se convierte a hash (en el navegador o en el servidor)
          if (v.password) Object.assign(data, await AC.auth.passwordPatch(v.password));
          const saved = rec ? AC.store.update('usuarios', id, data) : AC.store.add('usuarios', data);
          if (saved) delete saved.password;
          AC.store.log(`${rec ? 'Se modificó' : 'Se creó'} la cuenta de ${v.nombre} (${AC.auth.roleLabel(v.rol)}${v.activo ? '' : ', inactiva'})`, 'usuario');
          AC.auth.refresh();
          AC.ui.toast(rec ? 'Usuario actualizado' : 'Usuario creado'); this.render(root);
        }
      });
    },

    async remove(root, id) {
      const u = AC.store.find('usuarios', id); if (!u) return;
      if (u.rol === 'direccion' && u.activo !== false && activeDirectors(id) === 0) { AC.ui.toast('Debe quedar al menos un usuario de Dirección activo.', 'error'); return; }
      if (await AC.ui.confirm({ title: 'Eliminar usuario', message: `¿Eliminar a ${u.nombre}? Sus registros se conservarán.`, okText: 'Eliminar', danger: true })) {
        AC.store.remove('usuarios', id); AC.ui.toast('Usuario eliminado');
        AC.store.log(`Se eliminó la cuenta de ${u.nombre}`, 'usuario'); this.render(root);
      }
    }
  };
})(window.AC);
