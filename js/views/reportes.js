/* ==========================================================
   Vista: Reportes (resumen, mensual, consumo, fugas, medidores e impacto)
   Exporta CSV por pestaña, imprime y genera informes PDF completos.
   ========================================================== */
(function (AC) {
  'use strict';
  AC.views = AC.views || {};
  const { esc, fmtL, fmtN, fmtMoney, fmtDate, fmtHours } = AC.ui;
  const { today, ymd, addDays, parseYmd } = AC.date;

  const TABS = [['resumen', 'Resumen'], ['mensual', 'Mensual'], ['consumo', 'Consumo'], ['fugas', 'Fugas'], ['medidores', 'Medidores y gasto'], ['impacto', 'Impacto (antes / después)']];
  let st = null;

  const metrics = (f, t, a) => AC.informe.metrics(f, t, a);
  const monthly = () => AC.informe.monthly();
  const prevRange = (f, t) => AC.informe.prevRange(f, t);

  /** Mapa de calor (calendario) del consumo diario: semanas en columnas, días en filas. */
  function heatmap(from, to, area) {
    const series = AC.calc.dailySeries(from, to, area);
    const max = Math.max(1, ...series.map((d) => d.litros));
    const first = parseYmd(series[0].fecha); const pad = first.getDay();
    const cells = Array(pad).fill(null).concat(series);
    const weeks = Math.ceil(cells.length / 7);
    let cols = '';
    for (let w = 0; w < weeks; w++) {
      cols += '<div class="hm-col">' + cells.slice(w * 7, w * 7 + 7).map((d) => {
        if (!d) return '<span class="hm-cell empty"></span>';
        const k = d.litros ? Math.min(4, Math.ceil(d.litros / max * 4)) : 0;
        return `<span class="hm-cell l${k}" title="${fmtDate(d.fecha)}: ${fmtL(d.litros)}"></span>`;
      }).join('') + '</div>';
    }
    return `<div class="heatmap"><div class="hm-days">${AC.ui.DIAS_CORTOS.map((x, i) => `<span>${i % 2 ? x : ''}</span>`).join('')}</div><div class="hm-grid">${cols}</div></div>
      <div class="hm-legend"><span>Menos</span>${[0, 1, 2, 3, 4].map((k) => `<span class="hm-cell l${k}"></span>`).join('')}<span>Más</span><span class="muted">· Máximo diario: ${fmtL(max)}</span></div>`;
  }

  const kpi = (label, value, note) => `<div class="kpi"><small>${esc(label)}</small><b>${value}</b>${note ? `<em>${esc(note)}</em>` : ''}</div>`;

  AC.views.reportes = {
    perm: 'reportes',
    heading: () => ({ title: 'Reportes', subtitle: 'Analiza el consumo, las fugas, los medidores y el gasto en agua.', icon: 'bars', tone: 'blue' }),

    render(root) {
      if (!st) st = { tab: 'resumen', from: ymd(addDays(parseYmd(today()), -29)), to: today(), area: '' };
      const s = AC.store.settings();
      root.innerHTML = `
      <div class="print-title"><h2>Gota Cero · ${esc(s.escuela)}</h2><p id="printSub"></p></div>
      <div class="filters">
        <div class="f"><label for="rFrom">Desde</label><input class="input" type="date" id="rFrom" value="${st.from}"></div>
        <div class="f"><label for="rTo">Hasta</label><input class="input" type="date" id="rTo" value="${st.to}" max="${today()}"></div>
        <div class="f"><label for="rArea">Área (consumo)</label><select class="select" id="rArea"><option value="">Todas</option>${s.areas.map((a) => `<option ${st.area === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div>
        <div class="f seg-f"><label>Atajos</label><div class="seg" role="group">
          <button type="button" data-action="preset" data-v="7">7 días</button><button type="button" data-action="preset" data-v="30">30 días</button><button type="button" data-action="preset" data-v="90">90 días</button><button type="button" data-action="preset" data-v="mes">Este mes</button></div></div>
        <div class="grow"></div>
        <button class="btn btn-outline btn-sm" type="button" data-action="csv">${AC.icon('download', 16)} Exportar CSV</button>
        <button class="btn btn-outline btn-sm" type="button" data-action="print">${AC.icon('print', 16)} Imprimir</button>
        <button class="btn btn-primary btn-sm" type="button" data-action="pdf">${AC.icon('pdf', 16)} Exportar PDF</button>
      </div>
      <div id="rError" class="banner bad hidden" role="alert"></div>
      <div class="tabs" id="rTabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" class="tab ${st.tab === k ? 'active' : ''}" data-action="tab" data-v="${k}">${l}</button>`).join('')}</div>
      <div id="rBody"></div>`;

      const apply = () => {
        const from = root.querySelector('#rFrom').value; const to = root.querySelector('#rTo').value;
        const err = root.querySelector('#rError');
        if (!from || !to || from > to) { err.textContent = 'El rango de fechas no es válido: la fecha inicial debe ser anterior o igual a la final.'; err.classList.remove('hidden'); return; }
        err.classList.add('hidden');
        st.from = from; st.to = to; st.area = root.querySelector('#rArea').value; this.draw(root);
      };
      ['#rFrom', '#rTo', '#rArea'].forEach((q) => root.querySelector(q).addEventListener('change', apply));

      AC.ui.delegate(root, 'click', '[data-action]', (ev, el) => {
        const a = el.dataset.action;
        if (a === 'tab') { st.tab = el.dataset.v; root.querySelectorAll('#rTabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.v === st.tab)); this.draw(root); }
        if (a === 'preset') {
          const v = el.dataset.v;
          st.to = today(); st.from = v === 'mes' ? `${today().slice(0, 7)}-01` : ymd(addDays(parseYmd(today()), -(Number(v) - 1)));
          root.querySelector('#rFrom').value = st.from; root.querySelector('#rTo').value = st.to; apply();
        }
        if (a === 'csv') this.csv();
        if (a === 'print') window.print();
        if (a === 'pdf') AC.informe.exportDialog({ from: st.from, to: st.to, area: st.area });
      });
      this.draw(root);
    },

    draw(root) {
      const { from, to, area, tab } = st;
      root.querySelector('#printSub').textContent = `Periodo: ${fmtDate(from)} al ${fmtDate(to)}${area ? ` · Área: ${area}` : ''}`;
      const m = metrics(from, to, area);
      const body = root.querySelector('#rBody');
      const s = AC.store.settings();

      if (tab === 'resumen') {
        body.innerHTML = `
        <div class="kpi-grid">
          ${kpi('Consumo total', fmtL(m.total), `${m.days} días`)}
          ${kpi('Promedio diario', fmtL(m.avg), `Meta: ${fmtL(s.metaDiaria)}`)}
          ${kpi('Litros por alumno / día', fmtN(m.perStudent, 2), `${fmtN(s.alumnos)} alumnos`)}
          ${kpi('Litros por persona / día', fmtN(m.perPerson, 2), `${fmtN(Number(s.alumnos) + Number(s.trabajadores || 0))} personas (alumnos + trabajadores)`)}
          ${kpi('Agua recibida (toma municipal)', fmtL(m.entrada), `${m.diasSum} día(s) de suministro`)}
          ${kpi('Gasto en agua', fmtMoney(m.gasto), `Tarifa ${fmtMoney(s.tarifaM3)} por m³`)}
          ${kpi('Balance hídrico (pérdidas)', m.balance.pct === null ? '—' : `${fmtN(m.balance.pct, 1)} %`, m.balance.pct === null ? 'Sin lecturas de entrada' : fmtL(m.balance.perdidas))}
          ${kpi('Fugas reportadas', fmtN(m.fugasN), m.atencion !== null ? `Atención prom. ${fmtHours(m.atencion)}` : 'Sin fugas resueltas')}
          ${kpi('Desperdicio por fugas (est.)', fmtL(m.desperdicio))}
          ${kpi('Ahorro estimado', fmtL(m.ahorro), `vs. línea base ${fmtL(s.lineaBase)}/día`)}
        </div>
        <div class="report-grid">
          <article class="card"><div class="card-title"><h3>${AC.icon('bars', 20)} Consumo diario</h3></div><div class="chart-box" id="cLine"></div></article>
          <article class="card"><div class="card-title"><h3>${AC.icon('drop', 20)} Consumo por área</h3></div><div id="cDonut"></div></article>
        </div>`;
        const series = AC.calc.dailySeries(from, to, area);
        AC.charts.line(body.querySelector('#cLine'), { labels: series.map((d) => { const x = parseYmd(d.fecha); return `${x.getDate()}/${x.getMonth() + 1}`; }), values: series.map((d) => d.litros), unit: 'L', aria: 'Consumo diario del periodo' });
        AC.charts.donut(body.querySelector('#cDonut'), { items: AC.calc.byArea(from, to).filter((a) => !area || a.area === area).map((a) => ({ label: a.area, value: a.litros })), centerLabel: 'Total (L)', aria: 'Consumo por área' });
      }

      if (tab === 'mensual') {
        const rows = monthly();
        body.innerHTML = `
        <article class="card"><div class="card-title"><h3>${AC.icon('bars', 20)} Consumo mensual (últimos 12 meses)</h3></div><div class="chart-box" id="cBar"></div></article>
        <article class="card mt-2"><div class="card-title"><h3>Reporte mensual</h3></div>
          ${AC.ui.table({ rows: rows.slice().reverse(), empty: 'Sin datos mensuales.', columns: [
            { label: 'Mes', render: (r) => AC.ui.monthLabel(r.per), cls: 'nowrap' },
            { label: 'Consumo', num: true, render: (r) => fmtL(r.m.total) },
            { label: 'Prom. diario', num: true, render: (r) => fmtL(r.m.avg) },
            { label: 'L/alumno/día', num: true, render: (r) => fmtN(r.m.perStudent, 2) },
            { label: 'Agua recibida', num: true, render: (r) => fmtL(r.m.entrada) },
            { label: 'Gasto', num: true, render: (r) => fmtMoney(r.m.gasto) },
            { label: 'Pérdidas', num: true, render: (r) => (r.m.balance.pct === null ? '—' : `${fmtN(r.m.balance.pct, 1)} %`) },
            { label: 'Fugas', num: true, render: (r) => fmtN(r.m.fugasN) },
            { label: 'Meta', render: (r) => (r.meta ? `${fmtL(r.meta.litrosObjetivo)} ${r.m.total <= r.meta.litrosObjetivo ? AC.ui.badge('Cumple', 'ok') : AC.ui.badge('Excede', 'bad')}` : '<span class="muted">—</span>') }
          ] })}
          <p class="small muted mt-1">El mes en curso se cuenta hasta hoy.</p></article>`;
        AC.charts.bar(body.querySelector('#cBar'), { labels: rows.map((r) => AC.ui.monthLabel(r.per).slice(0, 3) + ' ' + r.per.slice(2, 4)), values: rows.map((r) => r.m.total), unit: 'L', aria: 'Consumo mensual' });
      }

      if (tab === 'consumo') {
        const series = AC.calc.dailySeries(from, to, area).filter((d) => d.litros > 0).reverse();
        const byArea = AC.calc.byArea(from, to).filter((a) => !area || a.area === area);
        body.innerHTML = `
        <article class="card" style="margin-bottom:16px"><div class="card-title"><h3>${AC.icon('calendar', 20)} Mapa de calor del consumo diario</h3></div>${heatmap(from, to, area)}</article>
        <div class="report-grid">
          <article class="card"><div class="card-title"><h3>Detalle por día</h3></div>
            ${AC.ui.table({ rows: series.slice(0, 60), empty: 'Sin consumos en el periodo.', columns: [
              { label: 'Fecha', render: (r) => fmtDate(r.fecha) }, { label: 'Litros', num: true, render: (r) => fmtL(r.litros) },
              { label: 'vs. meta', render: (r) => r.litros <= s.metaDiaria ? AC.ui.badge('Dentro', 'ok') : AC.ui.badge(`+${fmtN(r.litros - s.metaDiaria)} L`, 'warn') }] })}
            ${series.length > 60 ? '<p class="small muted mt-1">Se muestran los 60 días más recientes; el CSV incluye todos los registros.</p>' : ''}</article>
          <article class="card"><div class="card-title"><h3>Detalle por área</h3></div>
            ${AC.ui.table({ rows: byArea, empty: 'Sin consumos en el periodo.', columns: [
              { label: 'Área', render: (r) => esc(r.area) }, { label: 'Litros', num: true, render: (r) => fmtL(r.litros) },
              { label: '%', num: true, render: (r) => `${fmtN(r.litros / (m.total || 1) * 100, 1)}%` }] })}</article>
        </div>`;
      }

      if (tab === 'fugas') {
        const rows = m.fugas.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
        // HU-18: zonas problemáticas (historial de fugas por ubicación)
        const zonas = {};
        rows.forEach((f) => {
          const z = zonas[f.ubicacion] || (zonas[f.ubicacion] = { ubicacion: f.ubicacion, n: 0, activas: 0, desperdicio: 0, ultima: '' });
          z.n++; if (f.estado !== 'Resuelta') z.activas++; z.desperdicio += AC.calc.leakWasteLiters(f); if (f.fecha > z.ultima) z.ultima = f.fecha;
        });
        const zonasRows = Object.values(zonas).sort((a, b) => b.n - a.n || b.desperdicio - a.desperdicio);
        body.innerHTML = `
        <article class="card" style="margin-bottom:16px"><div class="card-title"><h3>${AC.icon('alert', 20)} Zonas con más fugas</h3></div>
          ${AC.ui.table({ rows: zonasRows, empty: 'No hay fugas en el periodo.', columns: [
            { label: 'Ubicación', render: (z) => `<b>${esc(z.ubicacion)}</b>` }, { label: 'Fugas', num: true, render: (z) => fmtN(z.n) },
            { label: 'Activas', num: true, render: (z) => fmtN(z.activas) }, { label: 'Desperdicio est.', num: true, render: (z) => fmtL(z.desperdicio) },
            { label: 'Último reporte', render: (z) => fmtDate(z.ultima) }] })}</article>
        <div class="kpi-grid">${kpi('Fugas reportadas', fmtN(m.fugasN))}${kpi('Resueltas', fmtN(rows.filter((f) => f.estado === 'Resuelta').length))}${kpi('Activas', fmtN(rows.filter((f) => f.estado !== 'Resuelta').length))}${kpi('Tiempo de atención prom.', fmtHours(m.atencion))}${kpi('Desperdicio estimado', fmtL(m.desperdicio))}</div>
        <article class="card">${AC.ui.table({ rows, empty: 'No hay fugas reportadas en el periodo.', columns: [
          { label: 'Folio', render: (f) => AC.ui.folio(f), cls: 'nowrap' },
          { label: 'Fecha', render: (f) => AC.ui.fmtDateTime(f.fecha), cls: 'nowrap' }, { label: 'Ubicación', render: (f) => esc(f.ubicacion) },
          { label: 'Prioridad', render: (f) => AC.ui.badgePrioridad(f.prioridad) }, { label: 'Estado', render: (f) => AC.ui.badgeFuga(f.estado) },
          { label: 'Atención', num: true, render: (f) => fmtHours(AC.calc.leakAttentionHours(f)) }, { label: 'Desperdicio est.', num: true, render: (f) => fmtL(AC.calc.leakWasteLiters(f)) },
          { label: 'Reportó', render: (f) => esc(AC.ui.userName(f.reportadoPor)) }] })}</article>`;
      }

      if (tab === 'medidores') {
        const rows = m.suministros.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
        const meters = AC.calc.byMeter(from, to).filter((x) => x.medidor.tipo !== 'Entrada');
        const b = m.balance;
        body.innerHTML = `
        <div class="kpi-grid">${kpi('Agua recibida', fmtL(m.entrada), `${m.diasSum} día(s) de suministro`)}${kpi('Consumo registrado', fmtL(b.consumo))}${kpi('Diferencia (pérdidas)', b.pct === null ? '—' : `${fmtN(b.pct, 1)} %`, b.pct === null ? 'Sin lecturas de entrada' : fmtL(b.perdidas))}${kpi('Gasto en agua', fmtMoney(m.gasto), `Tarifa ${fmtMoney(s.tarifaM3)}/m³`)}${kpi('Costo por alumno', fmtMoney(s.alumnos ? m.gasto / s.alumnos : 0), 'En el periodo')}${kpi('Costo del desperdicio por fugas', fmtMoney(m.costoDesperdicio), fmtL(m.desperdicio))}</div>
        <div class="report-grid">
          <article class="card"><div class="card-title"><h3>${AC.icon('gauge', 20)} Consumo por submedidor</h3></div>
            ${AC.ui.table({ rows: meters, empty: 'Sin medidores.', columns: [
              { label: 'Medidor', render: (x) => `<b>${esc(x.medidor.codigo)}</b> ${esc(x.medidor.nombre)}` }, { label: 'Área', render: (x) => esc(x.medidor.area || '—') },
              { label: 'Litros', num: true, render: (x) => fmtL(x.litros) }, { label: 'Costo est.', num: true, render: (x) => fmtMoney(AC.calc.cost(x.litros)) }] })}</article>
          <article class="card"><div class="card-title"><h3>${AC.icon('drop', 20)} Suministro de la toma municipal</h3></div>
            ${AC.ui.table({ rows, empty: 'No hay lecturas de entrada en el periodo.', columns: [
              { label: 'Fecha', render: (p) => fmtDate(p.fecha) }, { label: 'Lectura', num: true, render: (p) => `${fmtN(p.lecturaInicial)} → ${fmtN(p.lecturaFinal)}` },
              { label: 'Litros', num: true, render: (p) => fmtL(p.litros) }, { label: 'Importe', num: true, render: (p) => fmtMoney(p.costo) }] })}</article>
        </div>`;
      }

      if (tab === 'impacto') {
        const pr = prevRange(from, to); const b = metrics(pr.from, pr.to, area);
        const row = (label, before, after, f, dec) => {
          const diff = (after == null || before == null) ? null : after - before;
          const pct = diff !== null && before ? diff / before * 100 : null;
          const good = diff !== null && diff <= 0;
          return `<tr><td>${esc(label)}</td><td class="num">${before == null ? '—' : f(before, dec)}</td><td class="num">${after == null ? '—' : f(after, dec)}</td>
            <td class="num ${diff === null ? '' : good ? 'delta-good' : 'delta-bad'}">${diff === null ? '—' : `${diff <= 0 ? '↓' : '↑'} ${pct === null ? fmtN(Math.abs(diff), dec) : fmtN(Math.abs(pct), 1) + '%'}`}</td></tr>`;
        };
        const nf = (v, d) => fmtN(v, d);
        body.innerHTML = `
        <article class="card">
          <div class="card-title"><h3>Impacto: periodo anterior vs. periodo seleccionado</h3></div>
          <p class="small muted" style="margin-bottom:12px"><b>Antes:</b> ${fmtDate(pr.from)} – ${fmtDate(pr.to)} · <b>Después:</b> ${fmtDate(from)} – ${fmtDate(to)} (mismo número de días).</p>
          <div class="table-wrap"><table class="table impact"><thead><tr><th>Indicador</th><th class="before num">Antes</th><th class="after num">Después</th><th class="num">Cambio</th></tr></thead><tbody>
            ${row('Consumo promedio (L/día)', b.avg, m.avg, nf, 0)}
            ${row('Litros por alumno / día', b.perStudent, m.perStudent, nf, 2)}
            ${row('Agua recibida (L)', b.entrada, m.entrada, nf, 0)}
            ${row('Gasto en agua ($)', b.gasto, m.gasto, (v) => fmtMoney(v), 0)}
            ${row('Pérdidas del balance (%)', b.balance.pct, m.balance.pct, nf, 1)}
            ${row('Fugas reportadas', b.fugasN, m.fugasN, nf, 0)}
            ${row('Tiempo de atención (h)', b.atencion, m.atencion, nf, 1)}
            ${row('Litros desperdiciados (est.)', b.desperdicio, m.desperdicio, nf, 0)}
          </tbody></table></div>
          <div class="card-title mt-2"><h3>${AC.icon('leaf', 20)} Indicadores ambientales del periodo seleccionado</h3></div>
          <div class="kpi-grid">
            ${kpi('Agua ahorrada vs. línea base', fmtL(m.ahorro), `Línea base: ${fmtL(s.lineaBase)}/día`)}
            ${kpi('Metros cúbicos ahorrados', fmtN(m.m3Ahorrados, 1), 'm³ (1 m³ = 1,000 L)')}
            ${kpi('Dinero ahorrado (estimado)', fmtMoney(m.dineroAhorrado), `Tarifa ${fmtMoney(s.tarifaM3)} por m³`)}
            ${kpi('Agua perdida por fugas (est.)', fmtL(m.desperdicio), `Antes: ${fmtL(b.desperdicio)}`)}
          </div>
          <div class="impact-foot"><span style="color:#45b1ff">${AC.icon('drop', 34)}</span><div><b>Medir, controlar y reducir.</b><span>El agua es un recurso valioso.</span></div></div>
        </article>`;
      }
    },

    csv() {
      const { from, to, area, tab } = st; const m = metrics(from, to, area);
      let rows, cols, name = `reporte_${tab}_${from}_${to}`;
      if (tab === 'fugas') {
        rows = m.fugas; cols = [{ label: 'Fecha', get: (f) => f.fecha }, { label: 'Ubicación', get: (f) => f.ubicacion }, { label: 'Descripción', get: (f) => f.descripcion }, { label: 'Prioridad', get: (f) => f.prioridad }, { label: 'Estado', get: (f) => f.estado }, { label: 'Horas de atención', get: (f) => { const h = AC.calc.leakAttentionHours(f); return h === null ? '' : h.toFixed(1); } }, { label: 'Desperdicio estimado (L)', get: (f) => AC.calc.leakWasteLiters(f) }, { label: 'Reportó', get: (f) => AC.ui.userName(f.reportadoPor) }];
      } else if (tab === 'medidores') {
        rows = m.suministros; cols = [{ label: 'Fecha', get: (p) => p.fecha }, { label: 'Medidor', get: (p) => { const md = AC.store.find('medidores', p.medidorId); return md ? md.codigo : ''; } }, { label: 'Lectura inicial', get: (p) => p.lecturaInicial }, { label: 'Lectura final', get: (p) => p.lecturaFinal }, { label: 'Litros', get: (p) => p.litros }, { label: 'Importe', get: (p) => p.costo }, { label: 'Notas', get: (p) => p.notas }];
        name = `reporte_suministro_${from}_${to}`;
      } else if (tab === 'mensual') {
        rows = monthly(); name = 'reporte_mensual';
        cols = [{ label: 'Mes', get: (r) => r.per }, { label: 'Consumo (L)', get: (r) => r.m.total }, { label: 'Promedio diario (L)', get: (r) => r.m.avg.toFixed(1) }, { label: 'L/alumno/día', get: (r) => r.m.perStudent.toFixed(2) }, { label: 'Agua recibida (L)', get: (r) => r.m.entrada }, { label: 'Gasto ($)', get: (r) => r.m.gasto }, { label: 'Días de suministro', get: (r) => r.m.diasSum }, { label: 'Pérdidas (%)', get: (r) => (r.m.balance.pct === null ? '' : r.m.balance.pct.toFixed(1)) }, { label: 'Fugas', get: (r) => r.m.fugasN }, { label: 'Meta (L)', get: (r) => (r.meta ? r.meta.litrosObjetivo : '') }];
      } else if (tab === 'impacto') {
        const pr = prevRange(from, to); const b = metrics(pr.from, pr.to, area);
        const r = (k, x, y) => ({ k, x, y });
        rows = [r('Consumo promedio (L/día)', b.avg.toFixed(1), m.avg.toFixed(1)), r('Litros por alumno/día', b.perStudent.toFixed(2), m.perStudent.toFixed(2)), r('Agua recibida (L)', b.entrada, m.entrada), r('Gasto en agua', b.gasto, m.gasto), r('Fugas reportadas', b.fugasN, m.fugasN), r('Tiempo de atención (h)', b.atencion == null ? '' : b.atencion.toFixed(1), m.atencion == null ? '' : m.atencion.toFixed(1)), r('Litros desperdiciados (est.)', b.desperdicio, m.desperdicio)];
        cols = [{ label: 'Indicador', get: (x) => x.k }, { label: `Antes (${pr.from} a ${pr.to})`, get: (x) => x.x }, { label: `Después (${from} a ${to})`, get: (x) => x.y }];
      } else {
        rows = AC.calc.consumos(from, to, area).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
        cols = [{ label: 'Fecha', get: (c) => c.fecha }, { label: 'Área', get: (c) => c.area }, { label: 'Litros', get: (c) => c.litros }, { label: 'Observaciones', get: (c) => c.obs }, { label: 'Registró', get: (c) => AC.ui.userName(c.usuarioId) }];
        name = `reporte_consumo_${from}_${to}`;
      }
      AC.ui.download(`${name}.csv`, AC.ui.toCSV(rows, cols), 'text/csv;charset=utf-8');
      AC.ui.toast('CSV exportado');
    }
  };
})(window.AC);
