/* ==========================================================
   Vista: Dashboard (resumen del sistema)
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtL, fmtN, fmtDateTime } = AC.ui;
  const { ymd, addDays, parseYmd, today } = AC.date;
  let range = 7;

  const first = (n) => String(n || '').split(' ')[0];

  function statLink(key, cls, inner) {
    return AC.auth.can(key) ? `<a class="stat ${cls}" href="#/${key}">${inner}</a>` : `<div class="stat ${cls}">${inner}</div>`;
  }

  function tips() {
    const t = today(); const s = AC.store.settings();
    const out = [];
    const week = AC.calc.byArea(ymd(addDays(parseYmd(t), -6)), t);
    const total = week.reduce((a, x) => a + x.litros, 0);
    if (week[0]) out.push(`El área con más consumo en los últimos 7 días es <b>${esc(week[0].area)}</b> (${fmtL(week[0].litros)}, ${Math.round(week[0].litros / total * 100)}% del total). Revisa llaves, sanitarios y horarios de uso ahí primero.`);
    const leaks = AC.calc.activeLeaks();
    if (leaks.length) {
      const perDay = leaks.reduce((a, f) => a + (s.caudalFuga[f.prioridad] || 0) * 24, 0);
      out.push(`Hay <b>${leaks.length}</b> fuga(s) activa(s). Se estima que desperdician unos <b>${fmtL(perDay)}</b> por día; repararlas es la acción de mayor impacto.`);
    }
    const hoy = AC.calc.sum(t, t);
    out.push(hoy > s.metaDiaria
      ? `Hoy el consumo (${fmtL(hoy)}) superó la meta diaria de ${fmtL(s.metaDiaria)}. Revisa si hay consumos atípicos.`
      : `Hoy el consumo (${fmtL(hoy)}) va dentro de la meta diaria de ${fmtL(s.metaDiaria)}. ¡Buen trabajo!`);
    out.push('Riega jardines temprano o al atardecer para reducir la evaporación.');
    out.push('Instala aireadores y descargas de doble botón en baños; reducen el consumo sin afectar el servicio.');
    out.push('Reporta cualquier gota o charco de inmediato: una fuga pequeña puede perder cientos de litros al mes.');
    out.push('Haz campañas con alumnos y docentes: cerrar bien la llave y usar solo el agua necesaria.');
    return out;
  }

  AC.views.dashboard = {
    perm: 'dashboard',
    heading: (u) => {
      const h = new Date().getHours();
      const saludo = h < 5 ? 'Buenas noches' : h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
      return { title: `${saludo}, ${esc(first(u.nombre))}`, subtitle: 'Así va el agua de tu escuela hoy. Cada gota cuenta 💧', icon: null };
    },

    render(root) {
      const t = today();
      const hoy = AC.calc.sum(t, t);
      const ayer = AC.calc.sum(ymd(addDays(parseYmd(t), -1)), ymd(addDays(parseYmd(t), -1)));
      const delta = ayer > 0 ? Math.round((hoy - ayer) / ayer * 100) : null;
      const deltaHtml = delta === null ? '' :
        `<span class="stat-delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'}" title="Comparado con ayer (${fmtL(ayer)})">${delta > 0 ? '↑' : delta < 0 ? '↓' : '='} ${Math.abs(delta)}%</span>`;
      const lv = AC.calc.tankLevels('Cisterna');
      const tin = AC.calc.tankLevels('Tinaco');
      const alerts = AC.calc.alerts();
      const ahorro = AC.calc.savingToday();
      const lvlClass = lv.pct !== null && lv.pct < AC.store.settings().umbralNivelBajo ? 'bad' : '';

      root.innerHTML = `
      <section class="stat-grid" aria-label="Indicadores">
        ${statLink('consumo', '', `
          <span class="stat-ic" style="color:#45b1ff">${AC.icon('drop', 54)}</span>
          <span class="stat-body"><span class="stat-label">Consumo de hoy</span>
            <span class="stat-value">${fmtL(hoy)} ${deltaHtml}</span></span>`)}
        ${statLink('cisternas', '', `
          <span class="stat-ic" style="color:#5cc9e4">${AC.icon('tank', 54)}</span>
          <span class="stat-body"><span class="stat-label">Nivel de cisterna</span>
            <span class="stat-value">${lv.pct === null ? '—' : lv.pct + '%'}</span>
            <span class="progress ${lvlClass}" role="progressbar" aria-valuenow="${lv.pct || 0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${lv.pct || 0}%"></i></span></span>`)}
        <div class="stat">
          <span class="stat-ic" style="color:#ff5d6c">${AC.icon('alert', 54)}</span>
          <span class="stat-body"><span class="stat-label">Alertas activas</span>
            <span class="stat-value">${alerts.length}</span></span>
          <button class="btn-mini" type="button" data-action="alerts">Ver detalles ${AC.icon('arrow', 14)}</button>
        </div>
        <div class="stat" title="Línea base diaria (${fmtL(AC.store.settings().lineaBase)}) menos el consumo de hoy">
          <span class="stat-ic" style="color:#2fd48b">${AC.icon('leaf', 54)}</span>
          <span class="stat-body"><span class="stat-label">Ahorro estimado</span>
            <span class="stat-value">${fmtL(ahorro)}</span></span>
        </div>
      </section>

      <section class="dash-row">
        <article class="card">
          <div class="card-title">
            <h3>${AC.icon('bars', 20)} <span id="chartTitle"></span></h3>
            <div class="seg" role="group" aria-label="Rango del historial">
              <button type="button" data-action="range" data-v="7" class="${range === 7 ? 'active' : ''}">7 días</button>
              <button type="button" data-action="range" data-v="30" class="${range === 30 ? 'active' : ''}">30 días</button>
            </div>
          </div>
          <div class="chart-box" id="dashChart"></div>
        </article>

        <article class="card">
          <div class="card-title">
            <h3>${AC.icon('bell', 20)} Últimas actividades</h3>
            <button class="card-link" type="button" data-action="activities">Ver todas ${AC.icon('arrow', 12)}</button>
          </div>
          <ul class="timeline" id="dashActivities"></ul>
        </article>

        <aside class="mascot-card">
          <h3>Cada gota<br>cuenta ${AC.icon('heart', 20)}</h3>
          <p>Cuida el agua, asegura nuestro futuro.</p>
          ${AC.art.mascot()}
          ${AC.art.splash()}
          <button class="btn-mini" type="button" data-action="tips">Ver recomendaciones ${AC.icon('arrow', 14)}</button>
        </aside>
      </section>
      ${tin.items.length ? `<section class="card tq-strip">
        <div class="card-title"><h3>${AC.icon('tank', 20)} Tinacos <span class="muted small">· promedio ${tin.pct === null ? '—' : tin.pct + '%'}</span></h3>
          ${AC.auth.can('cisternas') ? `<a class="card-link" href="#/agua">Distribuir agua ${AC.icon('arrow', 12)}</a>` : ''}</div>
        <div class="tq-row">${tin.items.map((i) => {
          const p = i.nivel === null ? 0 : i.nivel; const low = i.nivel !== null && i.nivel < AC.store.settings().umbralNivelBajo;
          return `<div class="tq-mini ${low ? 'low' : ''}" style="--p:${p}%" title="${esc(i.cisterna.ubicacion)}">
            <span class="tq-can"><i class="tq-lid"></i><i class="tq-liq"></i><em>${Math.round(p)}%</em></span>
            <b>${esc(i.cisterna.nombre)}</b><small>${fmtL(i.litros || 0)}</small></div>`;
        }).join('')}</div></section>` : ''}`;

      this.drawChart(root);

      const acts = AC.store.all('actividades').slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      root.querySelector('#dashActivities').innerHTML = acts.slice(0, 3).map((a) =>
        `<li class="${a.tipo === 'fuga' ? 't-fuga' : ''}"><div class="when">${fmtDateTime(a.fecha)}</div><div class="what">${esc(a.texto)}${a.usuarioId ? ` <span class="muted small">· ${esc(AC.ui.userName(a.usuarioId))}</span>` : ''}</div></li>`).join('')
        || '<li class="muted">Aún no hay actividades.</li>';

      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action;
        if (a === 'range') { range = Number(el.dataset.v); this.render(root); }
        if (a === 'alerts') this.alertsModal();
        if (a === 'activities') this.activitiesModal(acts);
        if (a === 'tips') AC.ui.modal({ title: 'Recomendaciones para ahorrar agua', body: `<ul class="tips">${tips().map((x) => `<li>${AC.icon('leaf', 20)}<span>${x}</span></li>`).join('')}</ul>` });
      });
    },

    drawChart(root) {
      const t = today();
      const data = AC.calc.dailySeries(ymd(addDays(parseYmd(t), -(range - 1))), t);
      root.querySelector('#chartTitle').textContent = `Historial de consumo (últimos ${range} días)`;
      AC.charts.line(root.querySelector('#dashChart'), {
        labels: data.map((d) => { const x = parseYmd(d.fecha); return range === 7 ? AC.ui.DIAS_CORTOS[x.getDay()] : `${x.getDate()}/${x.getMonth() + 1}`; }),
        values: data.map((d) => d.litros), unit: 'L', aria: `Consumo diario de los últimos ${range} días`
      });
    },

    alertsModal() {
      const alerts = AC.calc.alerts();
      const body = alerts.length
        ? `<ul class="tips">${alerts.map((a) => `<li>${AC.icon('alert', 20)}<span style="flex:1">${esc(a.texto)}</span>${AC.ui.badge(a.tipo === 'fuga' ? 'Fuga' : a.tipo === 'nivel' ? 'Nivel' : 'Consumo', a.sev)}${AC.auth.can(a.ruta === 'fugas' ? 'fugas' : a.ruta) ? `<a href="#/${a.ruta}" data-close>Ver</a>` : ''}</li>`).join('')}</ul>`
        : `<div class="banner info">${AC.icon('check', 20)}<div>No hay alertas activas. Todo está en orden.</div></div>`;
      AC.ui.modal({ title: 'Alertas activas', body });
    },

    activitiesModal(acts) {
      AC.ui.modal({
        title: 'Todas las actividades', wide: true,
        body: acts.length ? `<ul class="timeline">${acts.slice(0, 60).map((a) =>
          `<li class="${a.tipo === 'fuga' ? 't-fuga' : ''}"><div class="when">${fmtDateTime(a.fecha)}</div><div class="what">${esc(a.texto)}${a.usuarioId ? ` <span class="muted small">· ${esc(AC.ui.userName(a.usuarioId))}</span>` : ''}</div></li>`).join('')}</ul>` : '<p class="muted">Sin actividades.</p>'
      });
    }
  };
  void fmtN;
})(window.AC);
