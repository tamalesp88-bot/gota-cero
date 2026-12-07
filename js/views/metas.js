/* ==========================================================
   Vista: Metas de ahorro (consumo mensual objetivo)
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtL, fmtN } = AC.ui;

  function state(meta) {
    const p = AC.calc.monthProgress(meta);
    const cur = AC.date.today().slice(0, 7);
    let badge;
    if (meta.periodo < cur) badge = p.consumido <= meta.litrosObjetivo ? AC.ui.badge('Meta cumplida', 'ok') : AC.ui.badge('No cumplida', 'bad');
    else if (meta.periodo > cur) badge = AC.ui.badge('Futura', 'mute');
    else if (p.consumido > meta.litrosObjetivo) badge = AC.ui.badge('Excedida', 'bad');
    else badge = p.proyeccion <= meta.litrosObjetivo ? AC.ui.badge('En ruta', 'ok') : AC.ui.badge('En riesgo', 'warn');
    return { p, badge, cur };
  }

  AC.views.metas = {
    perm: 'metas',
    heading: () => ({ title: 'Metas de ahorro', subtitle: 'Define y da seguimiento a objetivos mensuales.', icon: 'target', tone: 'blue' }),

    render(root) {
      const metas = AC.store.all('metas').slice().sort((a, b) => (a.periodo < b.periodo ? 1 : -1));
      const s = AC.store.settings();
      root.innerHTML = `
      <div class="section-title"><h2>Objetivos mensuales</h2><button class="btn btn-primary btn-sm" type="button" data-action="new">${AC.icon('plus', 16)} Nueva meta</button></div>
      <p class="muted" style="margin-bottom:14px">Meta diaria configurada: <b>${fmtL(s.metaDiaria)}</b> · Línea base: <b>${fmtL(s.lineaBase)}/día</b> (se edita en Configuración).</p>
      ${metas.length ? `<div class="goal-grid">${metas.map((m) => {
        const { p, badge, cur } = state(m); const pct = Math.min(100, p.pct);
        return `<article class="card goal">
          <h3>${AC.ui.monthLabel(m.periodo)} ${badge}</h3>
          <div class="big">${fmtL(p.consumido)} <small class="muted" style="font-size:14px;font-weight:500">de ${fmtL(m.litrosObjetivo)}</small></div>
          <div class="progress light ${p.pct > 100 ? 'bad' : p.pct > 85 ? 'warn' : ''}" role="progressbar" aria-valuenow="${Math.round(p.pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
          <p class="small muted mt-1">${m.porcentaje ? `Reducción planteada: <b>${m.porcentaje}%</b> · ` : ''}${fmtN(p.pct, 1)}% del objetivo${m.periodo === cur ? ` · Proyección al cierre: <b>${fmtL(p.proyeccion)}</b>` : ''}</p>
          ${m.notas ? `<p class="small mt-1">${esc(m.notas)}</p>` : ''}
          <div class="flex gap-1 mt-2">${AC.ui.actionBtn('edit', m.id, 'edit', 'Editar')}${AC.ui.actionBtn('del', m.id, 'trash', 'Eliminar', true)}</div>
        </article>`;
      }).join('')}</div>` : '<div class="card table-empty">Aún no hay metas. Crea la primera.</div>'}`;
      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action;
        if (a === 'new') this.form(root);
        if (a === 'edit') this.form(root, el.dataset.id);
        if (a === 'del') this.remove(root, el.dataset.id);
      });
    },

    form(root, id) {
      const rec = id ? AC.store.find('metas', id) : null;
      const s = AC.store.settings();
      // Consumo objetivo = línea base diaria × días del mes × (1 − % de reducción)
      const objetivo = (periodo, pct) => Math.round(s.lineaBase * AC.date.monthRange(periodo).days * (1 - pct / 100));
      const m = AC.ui.formModal({
        title: rec ? 'Editar meta' : 'Nueva meta',
        fields: [
          { name: 'periodo', label: 'Mes', type: 'month', required: true },
          { name: 'porcentaje', label: 'Porcentaje de reducción vs. línea base (%)', type: 'number', min: 0, max: 90, step: 1, hint: `Línea base: ${fmtL(s.lineaBase)}/día. Al escribir el %, se calcula el consumo objetivo.` },
          { name: 'litrosObjetivo', label: 'Consumo objetivo del mes (L)', type: 'number', required: true, min: 1, max: 100000000, step: 1 },
          { name: 'notas', label: 'Notas', type: 'textarea', rows: 2 }
        ],
        values: rec || { periodo: AC.date.today().slice(0, 7), porcentaje: 10, litrosObjetivo: objetivo(AC.date.today().slice(0, 7), 10) },
        validate: (v) => (AC.store.all('metas').some((x) => x.periodo === v.periodo && x.id !== id) ? { periodo: 'Ya existe una meta para ese mes.' } : {}),
        onSubmit: (v) => {
          if (v.porcentaje === '') v.porcentaje = Math.max(0, Math.round((1 - v.litrosObjetivo / (s.lineaBase * AC.date.monthRange(v.periodo).days)) * 100));
          if (rec) AC.store.update('metas', id, v); else AC.store.add('metas', v);
          AC.store.log(`${rec ? 'Se actualizó' : 'Se estableció'} la meta de ${AC.ui.monthLabel(v.periodo)}: ${fmtL(v.litrosObjetivo)} (−${v.porcentaje}%)`, 'meta');
          AC.ui.toast(rec ? 'Meta actualizada' : 'Meta creada'); this.render(root);
        }
      });
      const form = m.el.querySelector('form');
      const recalc = () => {
        const p = form.elements.porcentaje.value; const per = form.elements.periodo.value;
        if (p !== '' && per) form.elements.litrosObjetivo.value = objetivo(per, Number(p));
      };
      form.elements.porcentaje.addEventListener('input', recalc);
      form.elements.periodo.addEventListener('change', recalc);
    },

    async remove(root, id) {
      const m = AC.store.find('metas', id); if (!m) return;
      if (await AC.ui.confirm({ title: 'Eliminar meta', message: `¿Eliminar la meta de ${AC.ui.monthLabel(m.periodo)}?`, okText: 'Eliminar', danger: true })) {
        AC.store.remove('metas', id); AC.ui.toast('Meta eliminada');
        AC.store.log(`Se eliminó la meta de ${AC.ui.monthLabel(m.periodo)}`, 'meta'); this.render(root);
      }
    }
  };
})(window.AC);
