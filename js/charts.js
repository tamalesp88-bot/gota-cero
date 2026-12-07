/* ==========================================================
   Gráficas SVG ligeras (línea/área, barras y dona) sin librerías
   ========================================================== */
(function (AC) {
  'use strict';

  let uidN = 0;
  const esc = (v) => AC.ui.esc(v);
  const fmt = (n) => AC.ui.fmtN(n);
  const PALETTE = ['#3b9dff', '#22d3ee', '#5eead4', '#a78bfa', '#34d399', '#7cc4ff', '#fbbf24', '#f472b6', '#99f6e4', '#94a3b8'];

  /** Escala "bonita" para el eje Y. */
  function niceScale(max, ticks) {
    if (!(max > 0)) return { top: 100, step: 25, n: 4 };
    const rough = max / (ticks || 4);
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= rough);
    return { top: Math.ceil(max / step) * step, step, n: Math.ceil(max / step) };
  }

  function frame(o) {
    const W = 600, H = o.height || 250;
    const m = { l: o.unit ? 62 : 46, r: 16, t: 14, b: 30 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const sc = niceScale(Math.max(o.yMax || 0, ...o.values), 4);
    const y = (v) => m.t + ih - (v / sc.top) * ih;
    let grid = '';
    for (let i = 0; i <= sc.n; i++) {
      const v = i * sc.step; const yy = y(v);
      grid += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" stroke="#7aa9bd" stroke-opacity="${i === 0 ? .6 : .28}" ${i === 0 ? '' : 'stroke-dasharray="3 4"'}/>`;
      grid += `<text x="${m.l - 8}" y="${yy + 4}" text-anchor="end" font-size="11.5" fill="#123347">${fmt(v)}${o.unit ? ' ' + o.unit : ''}</text>`;
    }
    return { W, H, m, iw, ih, sc, y, grid };
  }

  const charts = { palette: PALETTE };

  /** Gráfica de línea con área. o = {labels, values, unit, height, yMax} */
  charts.line = (el, o) => {
    if (!o.values.length || o.values.every((v) => !v)) { el.innerHTML = '<div class="table-empty">Aún no hay datos para graficar.</div>'; return; }
    const f = frame(o); const id = `lg${++uidN}`;
    const n = o.values.length;
    const x = (i) => f.m.l + (n === 1 ? f.iw / 2 : (i / (n - 1)) * f.iw);
    const pts = o.values.map((v, i) => [x(i), f.y(v)]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L${x(n - 1).toFixed(1)} ${f.m.t + f.ih} L${x(0).toFixed(1)} ${f.m.t + f.ih} Z`;
    const every = Math.ceil(n / 8);
    // Se muestra cada `every` etiquetas; la última solo si no se encima con la anterior
    const lastShown = Math.floor((n - 1) / every) * every;
    const showX = (i) => i % every === 0 ? true : (i === n - 1 && (n - 1) - lastShown >= every * 0.6);
    const xl = o.labels.map((l, i) => showX(i) ? `<text x="${x(i)}" y="${f.H - 8}" text-anchor="middle" font-size="11.5" fill="#123347">${esc(l)}</text>` : '').join('');
    const dots = pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${n > 16 ? 2.6 : 5}" fill="#fff" stroke="#67e8f9" stroke-width="2.5" class="pt" style="animation-delay:${(0.3 + (i / Math.max(1, n - 1)) * 1.1).toFixed(2)}s"><title>${esc(o.labels[i])}: ${fmt(o.values[i])} ${o.unit || ''}</title></circle>`).join('');
    el.innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="${esc(o.aria || 'Gráfica de línea')}">
      <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f.m.t}" x2="0" y2="${f.m.t + f.ih}">
        <stop offset="0" stop-color="#22d3ee" stop-opacity=".45"/><stop offset="1" stop-color="#3b9dff" stop-opacity="0"/></linearGradient>
        <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3b9dff"/><stop offset=".5" stop-color="#22d3ee"/><stop offset="1" stop-color="#5eead4"/></linearGradient></defs>
      ${f.grid}${xl}
      <path class="ar" d="${area}" fill="url(#${id})"/>
      <path class="ln" pathLength="1" d="${line}" fill="none" stroke="url(#${id}s)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}</svg>`;
  };

  /** Barras verticales. o = {labels, values, unit, height, color} */
  charts.bar = (el, o) => {
    if (!o.values.length || o.values.every((v) => !v)) { el.innerHTML = '<div class="table-empty">Aún no hay datos para graficar.</div>'; return; }
    const f = frame(o); const id = `bg${++uidN}`;
    const n = o.values.length; const slot = f.iw / n; const bw = Math.min(46, slot * 0.6);
    let bars = '', xl = '';
    const every = Math.ceil(n / 10);
    o.values.forEach((v, i) => {
      const cx = f.m.l + slot * i + slot / 2; const h = f.ih - (f.y(v) - f.m.t);
      bars += `<rect class="br" style="animation-delay:${(i * 0.045).toFixed(3)}s" x="${cx - bw / 2}" y="${f.y(v)}" width="${bw}" height="${Math.max(0, h)}" rx="6" fill="url(#${id})"><title>${esc(o.labels[i])}: ${fmt(v)} ${o.unit || ''}</title></rect>`;
      if (i % every === 0) xl += `<text x="${cx}" y="${f.H - 8}" text-anchor="middle" font-size="11.5" fill="#123347">${esc(o.labels[i])}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="${esc(o.aria || 'Gráfica de barras')}">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.color || '#67e8f9'}"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs>
      ${f.grid}${xl}${bars}</svg>`;
  };

  /** Dona + leyenda. o = {items:[{label,value}], centerLabel, centerValue} */
  charts.donut = (el, o) => {
    const items = o.items.filter((i) => i.value > 0);
    const total = items.reduce((a, i) => a + i.value, 0);
    if (!total) { el.innerHTML = '<div class="table-empty">Aún no hay datos para graficar.</div>'; return; }
    let list = items;
    if (items.length > 6) {
      const top = items.slice(0, 5); const rest = items.slice(5).reduce((a, i) => a + i.value, 0);
      list = top.concat([{ label: 'Otros', value: rest }]);
    }
    const R = 62, C = 2 * Math.PI * R; let acc = 0;
    const segs = list.map((it, i) => {
      const len = (it.value / total) * C;
      const s = `<circle cx="90" cy="90" r="${R}" fill="none" stroke="${PALETTE[i % PALETTE.length]}" stroke-width="26" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-acc}" transform="rotate(-90 90 90)"><title>${esc(it.label)}: ${fmt(it.value)} (${(it.value / total * 100).toFixed(1)}%)</title></circle>`;
      acc += len; return s;
    }).join('');
    const legend = list.map((it, i) => `<div><i style="background:${PALETTE[i % PALETTE.length]}"></i><span>${esc(it.label)}</span><span>${(it.value / total * 100).toFixed(0)}%</span></div>`).join('');
    el.innerHTML = `<div class="donut-wrap"><svg viewBox="0 0 180 180" width="190" height="190" role="img" aria-label="${esc(o.aria || 'Gráfica de dona')}">
      ${segs}
      <text x="90" y="86" text-anchor="middle" font-size="11" fill="#3c5d70">${esc(o.centerLabel || 'Total')}</text>
      <text x="90" y="106" text-anchor="middle" font-size="18" font-weight="700" fill="#04141f">${esc(o.centerValue != null ? o.centerValue : fmt(total))}</text></svg></div>
      <div class="legend">${legend}</div>`;
  };

  AC.charts = charts;
})(window.AC);
