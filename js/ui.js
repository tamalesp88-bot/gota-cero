/* ==========================================================
   Utilidades de interfaz: formato, avisos, modales, formularios,
   tablas, exportación CSV y manejo de imágenes
   ========================================================== */
(function (AC) {
  'use strict';

  const MESES_CORTOS = ['Ene.', 'Feb.', 'Mar.', 'Abr.', 'May.', 'Jun.', 'Jul.', 'Ago.', 'Sep.', 'Oct.', 'Nov.', 'Dic.'];
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

  const ui = {};
  ui.MESES = MESES; ui.DIAS_CORTOS = DIAS_CORTOS; ui.DIAS = DIAS;

  /* ---------- Formato ---------- */
  ui.esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  ui.fmtN = (n, dec) => Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: dec == null ? 0 : dec });
  ui.fmtL = (n) => `${ui.fmtN(n)} L`;
  ui.fmtMoney = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  ui.fmtDate = (s) => {
    if (!s) return '—';
    const d = AC.date.parseYmd(String(s).slice(0, 10));
    return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]} ${d.getFullYear()}`;
  };
  ui.fmtDateTime = (s) => {
    if (!s) return '—';
    const d = new Date(s);
    let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]} ${d.getFullYear()}, ${AC.date.pad(h)}:${AC.date.pad(d.getMinutes())} ${ap}`;
  };
  ui.longDate = (d) => `${d.getDate()} de ${MESES[d.getMonth()]}, ${d.getFullYear()}`;
  ui.monthLabel = (periodo) => { const [y, m] = periodo.split('-').map(Number); return `${MESES[m - 1]} ${y}`; };
  ui.fmtHours = (h) => (h == null ? '—' : h < 48 ? `${ui.fmtN(h, 1)} h` : `${ui.fmtN(h / 24, 1)} días`);
  ui.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms || 200); }; };
  ui.userName = (id) => { const u = AC.store.find('usuarios', id); return u ? u.nombre : '—'; };
  /** Número de reporte de una fuga, p. ej. F-0007. */
  ui.folio = (f) => (f && f.folio ? `F-${String(f.folio).padStart(4, '0')}` : 'F-????');

  /* ---------- Insignias ---------- */
  const ESTADO_FUGA = { Pendiente: 'bad', Abierta: 'bad', 'En atención': 'warn', Resuelta: 'ok' };
  const ESTADO_MANT = { Pendiente: 'mute', 'En proceso': 'warn', Completado: 'ok' };
  const PRIORIDAD = { Baja: 'info', Media: 'warn', Alta: 'bad' };
  ui.badge = (text, kind) => `<span class="badge ${kind || 'info'}">${ui.esc(text)}</span>`;
  ui.badgeFuga = (e) => ui.badge(e, ESTADO_FUGA[e]);
  ui.badgeMant = (e) => ui.badge(e, ESTADO_MANT[e]);
  ui.badgePrioridad = (p) => ui.badge(p, PRIORIDAD[p]);

  /* ---------- Delegación de eventos ---------- */
  /* Si una vista se vuelve a dibujar sobre el mismo contenedor, el manejador
     anterior se reemplaza (evita acciones duplicadas, p. ej. dos modales). */
  ui.delegate = (root, type, selector, fn) => {
    const reg = root.__acDelegates || (root.__acDelegates = {});
    const key = `${type}|${selector}`;
    if (reg[key]) { reg[key].fn = fn; return; }
    const entry = { fn };
    reg[key] = entry;
    root.addEventListener(type, (ev) => {
      const t = ev.target.closest(selector);
      if (t && root.contains(t)) entry.fn(ev, t);
    });
  };

  /* ---------- Avisos ---------- */
  ui.toast = (msg, type) => {
    const box = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = `toast ${type || ''}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `${AC.icon(type === 'error' || type === 'warn' ? 'alert' : 'check', 18)}<span>${ui.esc(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, type === 'error' ? 5200 : 3200);
  };
  AC.onStorageError = () => ui.toast('No se pudo guardar en este navegador (almacenamiento lleno o bloqueado). Exporta un respaldo.', 'error');
  /* Modo servidor: si una operación no se pudo guardar, se avisa y se redibuja la vista con los datos reales. */
  AC.onSyncError = (e) => {
    ui.toast(`No se guardó el cambio: ${e.message}`, 'error');
    if (AC.app && AC.app.route) AC.app.route();
  };

  /* ---------- Modales ---------- */
  ui.modal = (opts) => {
    const root = document.getElementById('modalRoot');
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `
      <div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${ui.esc(opts.title)}">
        <div class="modal-head"><h3>${ui.esc(opts.title)}</h3><button class="icon-btn" type="button" data-close aria-label="Cerrar">${AC.icon('x', 20)}</button></div>
        <div class="modal-body">${opts.body || ''}</div>
        ${opts.footer ? `<div class="modal-foot">${opts.footer}</div>` : ''}
      </div>`;
    const prevFocus = document.activeElement;
    const api = {
      el: back,
      body: back.querySelector('.modal-body'),
      close() {
        document.removeEventListener('keydown', onKey);
        back.remove();
        if (opts.onClose) opts.onClose();
        if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (e) { /* noop */ }
      }
    };
    function onKey(e) { if (e.key === 'Escape' && root.lastElementChild === back) api.close(); }
    document.addEventListener('keydown', onKey);
    back.addEventListener('mousedown', (e) => { if (e.target === back) api.close(); });
    back.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) api.close(); });
    root.appendChild(back);
    const first = back.querySelector('input,select,textarea,button:not([data-close])');
    if (first) first.focus({ preventScroll: true });
    if (opts.onOpen) opts.onOpen(api);
    return api;
  };

  ui.confirm = (o) => new Promise((resolve) => {
    let done = false;
    const m = ui.modal({
      title: o.title || 'Confirmar',
      body: `<p>${ui.esc(o.message || '')}</p>`,
      footer: `<button class="btn btn-ghost" data-close type="button">Cancelar</button>
               <button class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-ok type="button">${ui.esc(o.okText || 'Aceptar')}</button>`,
      onClose: () => { if (!done) resolve(false); }
    });
    m.el.querySelector('[data-ok]').addEventListener('click', () => { done = true; resolve(true); m.close(); });
  });

  /* ---------- Formularios ---------- */
  function fieldHtml(f, value, idp) {
    const id = `${idp}_${f.name}`;
    const v = value == null ? '' : value;
    const req = f.required ? 'required' : '';
    const ph = f.placeholder ? `placeholder="${ui.esc(f.placeholder)}"` : '';
    let ctl = '';
    if (f.type === 'select') {
      const opts = (f.options || []).map((o) => {
        const val = typeof o === 'object' ? o.value : o; const lab = typeof o === 'object' ? o.label : o;
        return `<option value="${ui.esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${ui.esc(lab)}</option>`;
      }).join('');
      ctl = `<select class="select" id="${id}" name="${f.name}" ${req}>${f.placeholder ? `<option value="">${ui.esc(f.placeholder)}</option>` : ''}${opts}</select>`;
    } else if (f.type === 'textarea') {
      ctl = `<textarea class="textarea" id="${id}" name="${f.name}" ${ph} ${req} rows="${f.rows || 3}">${ui.esc(v)}</textarea>`;
    } else if (f.type === 'checkbox') {
      ctl = `<label class="checkbox"><input type="checkbox" id="${id}" name="${f.name}" ${v ? 'checked' : ''}> ${ui.esc(f.checkLabel || '')}</label>`;
    } else {
      const extra = ['min', 'max', 'step', 'maxlength', 'autocomplete'].filter((k) => f[k] != null).map((k) => `${k}="${ui.esc(f[k])}"`).join(' ');
      ctl = `<input class="input" id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${ui.esc(v)}" ${ph} ${req} ${extra}>`;
    }
    return `<div class="field ${f.inline ? '' : 'stack'}"><label for="${id}">${ui.esc(f.label)}${f.required ? ' *' : ''}</label>
      <div class="ctl">${ctl}${f.hint ? `<div class="hint">${ui.esc(f.hint)}</div>` : ''}<div class="error" data-err="${f.name}"></div></div></div>`;
  }

  /** HTML de una lista de campos (para formularios incrustados en las vistas). */
  ui.fieldsHtml = (fields, values, idp) => fields.map((f) => fieldHtml(f, (values || {})[f.name], idp || 'fx')).join('');

  ui.readForm = (form, fields) => {
    const out = {};
    fields.forEach((f) => {
      const el = form.elements[f.name]; if (!el) return;
      if (f.type === 'checkbox') out[f.name] = el.checked;
      else if (f.type === 'number') out[f.name] = el.value === '' ? '' : Number(el.value);
      else out[f.name] = typeof el.value === 'string' ? el.value.trim() : el.value;
    });
    return out;
  };

  /** Valida campos requeridos/min/max. Devuelve {campo: mensaje}. */
  ui.validate = (values, fields) => {
    const errs = {};
    fields.forEach((f) => {
      const v = values[f.name];
      if (f.required && (v === '' || v == null)) { errs[f.name] = 'Este campo es obligatorio.'; return; }
      if (f.type === 'number' && v !== '' && v != null) {
        if (!isFinite(v)) errs[f.name] = 'Ingresa un número válido.';
        else if (f.min != null && v < f.min) errs[f.name] = `Debe ser mayor o igual a ${f.min}.`;
        else if (f.max != null && v > f.max) errs[f.name] = `Debe ser menor o igual a ${f.max}.`;
      }
      if (f.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errs[f.name] = 'Correo no válido.';
    });
    return errs;
  };

  ui.showErrors = (form, errs) => {
    form.querySelectorAll('[data-err]').forEach((e) => { e.textContent = ''; });
    form.querySelectorAll('.invalid').forEach((e) => e.classList.remove('invalid'));
    Object.keys(errs).forEach((k) => {
      const box = form.querySelector(`[data-err="${k}"]`); if (box) box.textContent = errs[k];
      if (form.elements[k]) form.elements[k].classList.add('invalid');
    });
    const first = Object.keys(errs)[0];
    if (first && form.elements[first] && form.elements[first].focus) form.elements[first].focus();
  };

  /** Modal con formulario. onSubmit(values) puede devolver false para no cerrar. */
  ui.formModal = (o) => {
    const idp = `f${Math.random().toString(36).slice(2, 7)}`;
    const body = `<form class="form-grid" novalidate>${o.fields.map((f) => fieldHtml(f, (o.values || {})[f.name], idp)).join('')}${o.note ? `<p class="small muted">${ui.esc(o.note)}</p>` : ''}</form>`;
    const m = ui.modal({
      title: o.title, body, wide: o.wide,
      footer: `<button class="btn btn-ghost" data-close type="button">Cancelar</button><button class="btn btn-primary" data-submit type="button">${AC.icon('save', 16)} ${ui.esc(o.submitText || 'Guardar')}</button>`
    });
    const form = m.el.querySelector('form');
    const submit = () => {
      const values = ui.readForm(form, o.fields);
      let errs = ui.validate(values, o.fields);
      if (!Object.keys(errs).length && o.validate) errs = o.validate(values) || {};
      if (Object.keys(errs).length) { ui.showErrors(form, errs); return; }
      if (o.onSubmit(values, m) !== false) m.close();
    };
    m.el.querySelector('[data-submit]').addEventListener('click', submit);
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    return m;
  };

  /* ---------- Tablas ---------- */
  ui.table = (o) => {
    if (!o.rows.length) return `<div class="table-empty">${ui.esc(o.empty || 'Sin registros.')}</div>`;
    const head = o.columns.map((c) => `<th class="${c.num ? 'num' : ''}">${ui.esc(c.label)}</th>`).join('');
    const body = o.rows.map((r) => `<tr>${o.columns.map((c) => {
      const val = c.render ? c.render(r) : ui.esc(r[c.key]);
      return `<td class="${c.num ? 'num' : ''} ${c.cls || ''}">${val}</td>`;
    }).join('')}</tr>`).join('');
    return `<div class="table-wrap"><table class="table ${o.cls || ''}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  };
  ui.actionBtn = (action, id, icon, label, danger) =>
    `<button class="icon-btn ${danger ? 'danger' : ''}" type="button" data-action="${action}" data-id="${ui.esc(id)}" title="${ui.esc(label)}" aria-label="${ui.esc(label)}">${AC.icon(icon, 17)}</button>`;

  /* ---------- Exportación ---------- */
  ui.download = (filename, text, mime) => {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
  };
  ui.toCSV = (rows, columns) => {
    const q = (v) => {
      let s = v == null ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = `'${s}`;            // evita inyección de fórmulas en Excel
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = [columns.map((c) => q(c.label)).join(',')];
    rows.forEach((r) => lines.push(columns.map((c) => q(c.get(r))).join(',')));
    return `﻿${lines.join('\r\n')}`;           // BOM para acentos en Excel
  };

  /* ---------- Imágenes ---------- */
  ui.compressImage = (file, maxDim, quality) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        const k = Math.min(1, (maxDim || 1024) / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality || 0.75));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  AC.ui = ui;
})(window.AC);
