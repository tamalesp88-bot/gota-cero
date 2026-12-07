/* ==========================================================
   Informes: métricas de un periodo y exportación a PDF
   - AC.informe.metrics(from, to, area)  → indicadores del periodo
   - AC.informe.monthly()                → resumen de 12 meses
   - AC.informe.exportDialog(opts)       → modal para elegir periodo y secciones
   - AC.informe.reportPdf(opts)          → informe completo en PDF
   - AC.informe.fugaPdf(fuga)            → ficha individual de una fuga
   - AC.informe.tablePdf(title, sub, columns, rows, filename) → tabla simple
   ========================================================== */
(function (AC) {
  'use strict';

  const C = { navy: '#0a3046', navy2: '#0d4466', blue: '#1597ff', aqua: '#14d6c4', text: '#14202b', muted: '#5b7383', line: '#d5e3ec', light: '#eef6fb', zebra: '#f6fafc', ok: '#16a867', warn: '#e58a00', bad: '#e0364f', white: '#ffffff' };
  const fmtN = (n, d) => AC.ui.fmtN(n, d);
  const fmtL = (n) => AC.ui.fmtL(n);
  const fmtMoney = (n) => AC.ui.fmtMoney(n);
  const fmtDate = (s) => AC.ui.fmtDate(s);

  /* ================= Métricas ================= */
  function metrics(from, to, area) {
    const s = AC.store.settings();
    const days = AC.calc.daysBetween(from, to);
    const total = AC.calc.sum(from, to, area);
    const sup = AC.calc.supply(from, to);
    const bal = AC.calc.balance(from, to);
    const fugas = AC.store.all('fugas').filter((f) => f.fecha.slice(0, 10) >= from && f.fecha.slice(0, 10) <= to);
    const resueltas = fugas.map((f) => AC.calc.leakAttentionHours(f)).filter((h) => h !== null);
    const personas = Number(s.alumnos || 0) + Number(s.trabajadores || 0);
    const ahorro = Math.max(0, s.lineaBase * days - total);
    const desperdicio = fugas.reduce((a, f) => a + AC.calc.leakWasteLiters(f), 0);
    return {
      days, total, avg: total / days, perStudent: s.alumnos ? total / days / s.alumnos : 0, perPerson: personas ? total / days / personas : 0,
      suministros: sup.list, entrada: sup.litros, diasSum: sup.dias, gasto: sup.gasto, gastoConsumo: sup.gastoConsumo,
      balance: bal,
      fugas, fugasN: fugas.length, atencion: resueltas.length ? resueltas.reduce((a, b) => a + b, 0) / resueltas.length : null,
      desperdicio, costoDesperdicio: AC.calc.cost(desperdicio),
      ahorro, m3Ahorrados: ahorro / 1000, dineroAhorrado: AC.calc.cost(ahorro)
    };
  }

  function monthly() {
    const out = []; const now = new Date(); const t = AC.date.today();
    for (let i = 11; i >= 0; i--) {
      const per = AC.date.ymd(new Date(now.getFullYear(), now.getMonth() - i, 1)).slice(0, 7);
      const r = AC.date.monthRange(per);
      const m = metrics(r.from, r.to > t ? t : r.to, '');
      const meta = AC.store.all('metas').find((g) => g.periodo === per);
      out.push({ per, m, meta });
    }
    return out.filter((x) => x.m.total > 0 || x.m.entrada > 0 || x.m.fugasN > 0);
  }

  function prevRange(from, to) {
    const { ymd, addDays, parseYmd } = AC.date;
    const days = AC.calc.daysBetween(from, to);
    const pTo = ymd(addDays(parseYmd(from), -1));
    return { from: ymd(addDays(parseYmd(pTo), -(days - 1))), to: pTo };
  }

  /* ================= Maquetación del PDF ================= */
  const M = 40; const CW = 612 - M * 2; const BOTTOM = 792 - 54;

  function layout(doc, header) {
    const L = {
      doc, y: M,
      newPage() { doc.addPage(); L.y = 74; return L; },
      ensure(h) { if (L.y + h > BOTTOM) L.newPage(); return L; },
      gap(h) { L.y += h; return L; },

      /** Título de sección; need = espacio mínimo del contenido que sigue (evita títulos huérfanos). */
      h2(title, sub, need) {
        L.ensure((sub ? 60 : 46) + (need == null ? 70 : need));
        L.y += 8;
        doc.rect(M, L.y - 2, 4, 18, { fill: C.blue, radius: 2 });
        doc.text(title, M + 12, L.y + 12, { size: 13.5, bold: true, color: C.navy });
        L.y += 22;
        if (sub) { L.y = doc.paragraph(sub, M + 12, L.y + 4, CW - 12, { size: 8.5, color: C.muted }); }
        L.y += 6;
        return L;
      },

      note(text, color) { L.ensure(16); L.y = doc.paragraph(text, M, L.y + 8, CW, { size: 8.5, color: color || C.muted }) + 2; return L; },

      /** Tarjetas de indicadores: items = [{label, value, note, tone}] */
      kpis(items, cols) {
        cols = cols || 3; const g = 10; const w = (CW - g * (cols - 1)) / cols; const h = 58;
        for (let i = 0; i < items.length; i += cols) {
          L.ensure(h + g);
          items.slice(i, i + cols).forEach((k, j) => {
            const x = M + j * (w + g); const y = L.y;
            doc.rect(x + 1.5, y + 2, w, h, { fill: '#c9dbe6', radius: 8, opacity: 0.6 });
            doc.rect(x, y, w, h, { fill: C.white, stroke: C.line, radius: 8 });
            doc.rect(x, y + 8, 3, h - 16, { fill: k.tone === 'bad' ? C.bad : k.tone === 'warn' ? C.warn : k.tone === 'ok' ? C.ok : C.aqua, radius: 1.5 });
            doc.text(k.label, x + 12, y + 16, { size: 7.8, color: C.muted, maxWidth: w - 20 });
            doc.text(k.value, x + 12, y + 35, { size: 15, bold: true, color: C.navy, maxWidth: w - 20 });
            if (k.note) doc.text(k.note, x + 12, y + 49, { size: 7.2, color: C.muted, maxWidth: w - 20 });
          });
          L.y += h + g;
        }
        return L;
      },

      /** Tabla con encabezado repetido en cada página.
          columns = [{label, w (proporción), align}], rows = [[celdas]], o.tones = fn(row,i)->color de texto por celda */
      table(columns, rows, o) {
        o = o || {};
        const total = columns.reduce((a, c) => a + (c.w || 1), 0);
        const widths = columns.map((c) => (c.w || 1) / total * CW);
        const rh = o.rowHeight || 16; const fs = o.size || 8;
        const head = () => {
          doc.rect(M, L.y, CW, rh + 2, { fill: C.navy, radius: 4 });
          let x = M;
          columns.forEach((c, i) => {
            const pad = 6; const tx = c.align === 'right' ? x + widths[i] - pad : c.align === 'center' ? x + widths[i] / 2 : x + pad;
            doc.text(c.label, tx, L.y + rh - 4, { size: fs, bold: true, color: C.white, align: c.align, maxWidth: widths[i] - pad * 2 });
            x += widths[i];
          });
          L.y += rh + 2;
        };
        if (!rows.length) { L.ensure(rh * 2); head(); doc.text(o.empty || 'Sin registros en el periodo.', M + 6, L.y + rh - 4, { size: fs, color: C.muted }); L.y += rh + 6; return L; }
        L.ensure(rh * 3); head();
        rows.forEach((r, ri) => {
          if (L.y + rh > BOTTOM) { L.newPage(); head(); }
          if (ri % 2 === 1) doc.rect(M, L.y, CW, rh, { fill: C.zebra });
          let x = M;
          r.forEach((cell, i) => {
            const c = columns[i]; const pad = 6;
            const tx = c.align === 'right' ? x + widths[i] - pad : c.align === 'center' ? x + widths[i] / 2 : x + pad;
            const tone = o.tone ? o.tone(r, i, ri) : null;
            doc.text(String(cell == null ? '' : cell), tx, L.y + rh - 4.5, { size: fs, color: tone || C.text, bold: !!(o.boldFirst && i === 0) || (tone && tone !== C.text), align: c.align, maxWidth: widths[i] - pad * 2 });
            x += widths[i];
          });
          L.y += rh;
        });
        doc.line(M, L.y, M + CW, L.y, { color: C.line });
        if (o.footer) { L.ensure(rh); doc.rect(M, L.y, CW, rh, { fill: C.light }); let x = M; o.footer.forEach((cell, i) => { const c = columns[i]; const tx = c.align === 'right' ? x + widths[i] - 6 : x + 6; doc.text(String(cell || ''), tx, L.y + rh - 4.5, { size: fs, bold: true, color: C.navy, align: c.align, maxWidth: widths[i] - 12 }); x += widths[i]; }); L.y += rh; }
        L.y += 8;
        return L;
      },

      /** Gráfica de barras verticales con eje Y. */
      bars(labels, values, o) {
        o = o || {}; const h = o.height || 150; const top = 8;
        L.ensure(h + 34);
        const x0 = M + 44; const w = CW - 50; const y0 = L.y + top; const ih = h - 22;
        const max = Math.max(1, ...values, o.ref || 0);
        const mag = Math.pow(10, Math.floor(Math.log10(max / 4))); const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= max / 4);
        const ymax = Math.ceil(max / step) * step;
        for (let v = 0; v <= ymax + 0.001; v += step) {
          const yy = y0 + ih - (v / ymax) * ih;
          doc.line(x0, yy, x0 + w, yy, { color: v === 0 ? '#9fb6c4' : '#e1ebf1', width: v === 0 ? 0.8 : 0.5 });
          doc.text(fmtN(v), x0 - 6, yy + 3, { size: 7, color: C.muted, align: 'right' });
        }
        const bw = w / values.length; const every = Math.ceil(values.length / 16);
        values.forEach((v, i) => {
          const bh = (v / ymax) * ih; const x = x0 + i * bw + bw * 0.16;
          if (bh > 0) {
            doc.rect(x, y0 + ih - bh, bw * 0.68, bh, { fill: o.colorFn ? o.colorFn(v, i) : C.blue, radius: Math.min(2.5, bw * 0.2) });
            if (bh > 6) doc.rect(x, y0 + ih - bh, bw * 0.68 * 0.35, bh, { fill: C.white, opacity: 0.18, radius: Math.min(2.5, bw * 0.1) });
          }
          if (i % every === 0) doc.text(labels[i], x0 + i * bw + bw / 2, y0 + ih + 12, { size: 6.8, color: C.muted, align: 'center' });
        });
        if (o.ref) {
          const yy = y0 + ih - (o.ref / ymax) * ih;
          doc.line(x0, yy, x0 + w, yy, { color: C.bad, width: 0.9, dash: [4, 3] });
          doc.text(o.refLabel || '', x0 + w, yy - 3, { size: 7, color: C.bad, align: 'right', bold: true });
        }
        L.y += h + 18;
        return L;
      },

      /** Barras horizontales con etiqueta y valor. items = [{label, value, note}] */
      hbars(items, o) {
        o = o || {}; const max = Math.max(1, ...items.map((i) => i.value)); const lw = 150; const vw = 110;
        items.forEach((it, idx) => {
          L.ensure(18);
          const bw = CW - lw - vw - 10;
          doc.text(it.label, M, L.y + 10, { size: 8.3, color: C.text, maxWidth: lw - 8 });
          doc.rect(M + lw, L.y + 2, bw, 10, { fill: C.light, radius: 5 });
          const fw = Math.max(it.value > 0 ? 4 : 0, (it.value / max) * bw);
          if (fw) doc.rect(M + lw, L.y + 2, fw, 10, { fill: [C.blue, C.aqua, '#0a4f8f', '#2fd48b', '#5cc9e4', '#114460'][idx % 6], radius: 5 });
          doc.text(o.fmt ? o.fmt(it) : fmtL(it.value), M + CW, L.y + 10, { size: 8.3, bold: true, color: C.navy, align: 'right' });
          L.y += 17;
        });
        L.y += 6;
        return L;
      }
    };
    return L;
  }

  /** Gota del logotipo dibujada con curvas. */
  function drop(doc, cx, cy, r, color) {
    doc.path([[cx, cy - 2 * r], ['c', cx + 0.3 * r, cy - 1.4 * r, cx + r, cy - 0.7 * r, cx + r, cy], ['c', cx + r, cy + 0.55 * r, cx + 0.55 * r, cy + r, cx, cy + r],
      ['c', cx - 0.55 * r, cy + r, cx - r, cy + 0.55 * r, cx - r, cy], ['c', cx - r, cy - 0.7 * r, cx - 0.3 * r, cy - 1.4 * r, cx, cy - 2 * r]], { fill: color || C.aqua, close: true });
    doc.path([[cx - 0.5 * r, cy - 0.1 * r], ['c', cx - 0.5 * r, cy + 0.3 * r, cx - 0.25 * r, cy + 0.55 * r, cx + 0.05 * r, cy + 0.6 * r]], { stroke: C.white, width: Math.max(1, r * 0.14), opacity: 0.75 });
  }

  /** Portada / encabezado grande de la primera página. */
  function cover(doc, title, lines) {
    const s = AC.store.settings();
    doc.rect(0, 0, 612, 132, { fill: C.navy });
    doc.path([[0, 132], ['c', 160, 104, 300, 150, 612, 108], [612, 132]], { fill: C.navy2, close: true });
    doc.path([[0, 118], ['c', 170, 92, 330, 140, 612, 96]], { stroke: C.aqua, width: 1.6, opacity: 0.8 });
    doc.circle(560, 20, 70, { fill: C.blue }); doc.rect(0, 0, 612, 132, { fill: C.navy, opacity: 0.55 });
    drop(doc, 66, 66, 18, C.aqua);
    doc.text('Gota Cero', 96, 50, { size: 11, bold: true, color: C.aqua });
    doc.text(title, 96, 76, { size: 21, bold: true, color: C.white, maxWidth: 470 });
    doc.text(s.escuela || '', 96, 96, { size: 10.5, color: '#cfe6f3', maxWidth: 470 });
    // Recuadro de datos
    const y = 150; const h = 16 + lines.length * 15;
    doc.rect(M + 1.5, y + 2, CW, h, { fill: '#c9dbe6', radius: 8, opacity: 0.6 });
    doc.rect(M, y, CW, h, { fill: C.light, stroke: C.line, radius: 8 });
    lines.forEach(([k, v], i) => {
      doc.text(k, M + 14, y + 20 + i * 15, { size: 8.6, bold: true, color: C.navy });
      doc.text(v, M + 130, y + 20 + i * 15, { size: 8.6, color: C.text, maxWidth: CW - 144 });
    });
    return y + h + 10;
  }

  /** Encabezado (páginas 2+) y pie de página con numeración. */
  function decorate(doc, title) {
    const u = AC.auth.user(); const s = AC.store.settings();
    const gen = `Generado el ${AC.ui.fmtDateTime(AC.date.ymdhm(new Date()))}${u ? ` por ${u.nombre}` : ''}`;
    const n = doc.pageCount;
    for (let i = 0; i < n; i++) {
      doc.setPage(i);
      if (i > 0) {
        doc.rect(0, 0, 612, 46, { fill: C.navy });
        doc.rect(0, 46, 612, 2.5, { fill: C.aqua });
        drop(doc, M + 8, 26, 7, C.aqua);
        doc.text('Gota Cero', M + 22, 22, { size: 8.5, bold: true, color: C.aqua });
        doc.text(title, M + 22, 35, { size: 9.5, bold: true, color: C.white, maxWidth: 330 });
        doc.text(s.escuela || '', 612 - M, 30, { size: 8.5, color: '#cfe6f3', align: 'right', maxWidth: 180 });
      }
      doc.line(M, 792 - 36, 612 - M, 792 - 36, { color: C.line });
      doc.text(gen, M, 792 - 22, { size: 7.3, color: C.muted, maxWidth: 400 });
      doc.text(`Página ${i + 1} de ${n}`, 612 - M, 792 - 22, { size: 7.3, bold: true, color: C.navy, align: 'right' });
    }
  }

  const fileDate = () => AC.date.today();
  const safe = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_');

  /* ================= Informe completo ================= */
  const SECTIONS = [
    ['resumen', 'Resumen ejecutivo e indicadores', true],
    ['consumo', 'Consumo diario, por área y por medidor', true],
    ['medidores', 'Medidores, suministro y balance hídrico', true],
    ['fugas', 'Fugas (zonas y listado)', true],
    ['fotos', 'Fotografías de las fugas', true],
    ['mantenimiento', 'Mantenimiento', true],
    ['metas', 'Metas de ahorro', true],
    ['impacto', 'Impacto (antes / después) e indicadores ambientales', true],
    ['alertas', 'Alertas activas', true],
    ['registros', 'Anexo: todos los registros de consumo', false]
  ];

  async function reportPdf(opts) {
    const { from, to } = opts; const area = opts.area || '';
    const sec = new Set(opts.sections || SECTIONS.filter((x) => x[2]).map((x) => x[0]));
    const s = AC.store.settings(); const u = AC.auth.user();
    const m = metrics(from, to, area);
    const title = 'Informe de consumo de agua';
    const doc = AC.pdf.create({ title: `${title} · ${s.escuela}`, author: u ? u.nombre : 'Gota Cero' });
    doc.addPage();
    const L = layout(doc);
    L.y = cover(doc, title, [
      ['Periodo', `${fmtDate(from)} al ${fmtDate(to)} (${m.days} días)`],
      ['Área', area || 'Todas las áreas'],
      ['Generado', AC.ui.fmtDateTime(AC.date.ymdhm(new Date()))],
      ['Elaborado por', u ? `${u.nombre} · ${AC.auth.roleLabel(u.rol)}` : '—'],
      ['Población', `${fmtN(s.alumnos)} alumnos · ${fmtN(s.trabajadores)} trabajadores`]
    ]);

    if (sec.has('resumen')) {
      const balPct = m.balance.pct;
      L.h2('Resumen ejecutivo', `Indicadores principales del periodo. Línea base: ${fmtL(s.lineaBase)} por día · Meta diaria: ${fmtL(s.metaDiaria)} · Tarifa: ${fmtMoney(s.tarifaM3)} por m³.`);
      L.kpis([
        { label: 'Consumo total', value: fmtL(m.total), note: `${m.days} días` },
        { label: 'Promedio diario', value: fmtL(m.avg), note: `Meta: ${fmtL(s.metaDiaria)}`, tone: m.avg <= s.metaDiaria ? 'ok' : 'warn' },
        { label: 'Litros por alumno al día', value: fmtN(m.perStudent, 2), note: `Por persona: ${fmtN(m.perPerson, 2)} L` },
        { label: 'Agua recibida (toma municipal)', value: fmtL(m.entrada), note: `${m.diasSum} día(s) de suministro` },
        { label: 'Gasto en agua', value: fmtMoney(m.gasto), note: `Consumo valorado: ${fmtMoney(m.gastoConsumo)}` },
        { label: 'Balance hídrico (pérdidas)', value: balPct === null ? 'Sin datos' : `${fmtN(balPct, 1)} %`, note: balPct === null ? 'Sin lecturas de entrada' : fmtL(m.balance.perdidas), tone: balPct === null ? '' : balPct > s.umbralPerdidas ? 'bad' : 'ok' },
        { label: 'Fugas reportadas', value: fmtN(m.fugasN), note: m.atencion !== null ? `Atención prom. ${AC.ui.fmtHours(m.atencion)}` : 'Sin fugas resueltas', tone: m.fugasN ? 'warn' : 'ok' },
        { label: 'Desperdicio por fugas (est.)', value: fmtL(m.desperdicio), note: fmtMoney(m.costoDesperdicio), tone: m.desperdicio ? 'warn' : 'ok' },
        { label: 'Ahorro vs. línea base', value: fmtL(m.ahorro), note: `${fmtN(m.m3Ahorrados, 1)} m³ · ${fmtMoney(m.dineroAhorrado)}`, tone: 'ok' }
      ]);
    }

    if (sec.has('consumo')) {
      const series = AC.calc.dailySeries(from, to, area);
      L.h2('Consumo diario', area ? `Área: ${area}` : 'Suma de todos los registros de consumo por día. La línea roja es la meta diaria.', 190);
      L.bars(series.map((d) => { const x = AC.date.parseYmd(d.fecha); return `${x.getDate()}/${x.getMonth() + 1}`; }), series.map((d) => d.litros),
        { ref: area ? 0 : s.metaDiaria, refLabel: `Meta ${fmtL(s.metaDiaria)}`, colorFn: (v) => (!area && v > s.metaDiaria ? '#ff8a5b' : C.blue) });
      const byArea = AC.calc.byArea(from, to).filter((a) => !area || a.area === area);
      L.h2('Consumo por área', '', Math.min(180, byArea.length * 17 + 10));
      L.hbars(byArea.map((a) => ({ label: a.area, value: a.litros })), { fmt: (it) => `${fmtL(it.value)} · ${fmtN(it.value / (m.total || 1) * 100, 1)}%` });
      const meters = AC.calc.byMeter(from, to).filter((x) => x.medidor.tipo !== 'Entrada' && (!area || x.medidor.area === area));
      const medido = meters.reduce((a, x) => a + x.litros, 0);
      L.h2('Consumo por medidor', `Medido por submedidores: ${fmtL(medido)} de ${fmtL(m.total)} registrados (${fmtN(medido / (m.total || 1) * 100, 1)} %). El resto corresponde a registros sin medidor (estimados).`);
      L.table([{ label: 'Código', w: 0.8 }, { label: 'Medidor', w: 2 }, { label: 'Área', w: 2 }, { label: 'Litros', w: 1.2, align: 'right' }, { label: '% del total', w: 1, align: 'right' }, { label: 'Costo est.', w: 1.1, align: 'right' }],
        meters.map((x) => [x.medidor.codigo, x.medidor.nombre, x.medidor.area || '—', fmtL(x.litros), `${fmtN(x.litros / (m.total || 1) * 100, 1)}%`, fmtMoney(AC.calc.cost(x.litros))]),
        { boldFirst: true, footer: ['', 'Total medido', '', fmtL(medido), `${fmtN(medido / (m.total || 1) * 100, 1)}%`, fmtMoney(AC.calc.cost(medido))] });
    }

    if (sec.has('medidores')) {
      const b = m.balance;
      L.h2('Medidores y balance hídrico', `Entrada por la toma municipal frente al consumo registrado. Una diferencia mayor a ${fmtN(s.umbralPerdidas)} % sugiere fugas ocultas o consumos sin registrar.`);
      L.kpis([
        { label: 'Entrada (toma municipal)', value: fmtL(b.entrada) },
        { label: 'Consumo registrado', value: fmtL(b.consumo) },
        { label: 'Diferencia', value: b.pct === null ? '—' : `${fmtL(b.perdidas)} (${fmtN(b.pct, 1)} %)`, tone: b.pct === null ? '' : b.pct > s.umbralPerdidas ? 'bad' : 'ok', note: b.pct === null ? 'Sin lecturas de entrada' : b.pct > s.umbralPerdidas ? 'Revisar: posible fuga oculta' : 'Dentro de lo normal' }
      ]);
      const meds = AC.store.all('medidores').slice().sort((a, c) => (a.codigo < c.codigo ? -1 : 1));
      L.table([{ label: 'Código', w: 0.8 }, { label: 'Medidor', w: 1.8 }, { label: 'Tipo / área', w: 1.9 }, { label: 'Estado', w: 0.9 }, { label: 'Última lectura', w: 1.3, align: 'right' }, { label: 'Fecha', w: 1.1 }, { label: 'Periodo', w: 1.1, align: 'right' }],
        meds.map((md) => {
          const st = AC.calc.meterStats(md);
          const per = AC.calc.meterReadings(md).filter((r) => r.fecha >= from && r.fecha <= to).reduce((a, r) => a + r.litros, 0);
          return [md.codigo, md.nombre, md.tipo === 'Entrada' ? 'Entrada (toma municipal)' : (md.area || 'Sin área'), md.estado, `${fmtN(st.lectura)} L`, st.fecha ? fmtDate(st.fecha) : '—', fmtL(per)];
        }), { boldFirst: true, tone: (r, i) => (i === 3 ? (r[3] === 'Dañado' ? C.bad : r[3] === 'Inactivo' ? C.muted : C.text) : null) });
      L.h2('Suministro recibido', `${m.suministros.length} lectura(s) de la toma municipal en el periodo.`);
      const sl = m.suministros.slice().sort((a, c) => (a.fecha < c.fecha ? -1 : 1));
      L.table([{ label: 'Fecha', w: 1 }, { label: 'Lectura inicial', w: 1.3, align: 'right' }, { label: 'Lectura final', w: 1.3, align: 'right' }, { label: 'Litros', w: 1.1, align: 'right' }, { label: 'Importe', w: 1, align: 'right' }, { label: 'Notas', w: 2 }],
        sl.map((x) => [fmtDate(x.fecha), fmtN(x.lecturaInicial), fmtN(x.lecturaFinal), fmtL(x.litros), fmtMoney(x.costo), x.notas || '']),
        { footer: ['Total', '', '', fmtL(m.entrada), fmtMoney(sl.reduce((a, x) => a + Number(x.costo || 0), 0)), ''] });
    }

    if (sec.has('fugas')) {
      const rows = m.fugas.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      const zonas = {};
      rows.forEach((f) => {
        const z = zonas[f.ubicacion] || (zonas[f.ubicacion] = { u: f.ubicacion, n: 0, act: 0, d: 0 });
        z.n++; if (f.estado !== 'Resuelta') z.act++; z.d += AC.calc.leakWasteLiters(f);
      });
      L.h2('Fugas', `${m.fugasN} fuga(s) reportada(s) · ${rows.filter((f) => f.estado === 'Resuelta').length} resuelta(s) · tiempo de atención promedio: ${AC.ui.fmtHours(m.atencion)}.`);
      L.table([{ label: 'Zona', w: 2.4 }, { label: 'Fugas', w: 0.8, align: 'right' }, { label: 'Activas', w: 0.8, align: 'right' }, { label: 'Desperdicio est.', w: 1.3, align: 'right' }, { label: 'Costo est.', w: 1, align: 'right' }],
        Object.values(zonas).sort((a, b) => b.n - a.n).map((z) => [z.u, z.n, z.act, fmtL(z.d), fmtMoney(AC.calc.cost(z.d))]), { boldFirst: true, empty: 'No hubo fugas en el periodo.' });
      L.table([{ label: 'Folio', w: 0.8 }, { label: 'Fecha', w: 1.2 }, { label: 'Ubicación', w: 1.5 }, { label: 'Descripción', w: 2.6 }, { label: 'Prioridad', w: 0.85 }, { label: 'Estado', w: 0.95 }, { label: 'Atención', w: 0.85, align: 'right' }, { label: 'Desperdicio', w: 1, align: 'right' }],
        rows.map((f) => [AC.ui.folio(f), AC.ui.fmtDateTime(f.fecha), f.ubicacion, f.descripcion, f.prioridad, f.estado, AC.ui.fmtHours(AC.calc.leakAttentionHours(f)), fmtL(AC.calc.leakWasteLiters(f))]),
        { boldFirst: true, size: 7.4, empty: 'No hubo fugas en el periodo.', tone: (r, i) => (i === 5 ? (r[5] === 'Resuelta' ? C.ok : r[5] === 'Pendiente' ? C.bad : C.warn) : i === 4 && r[4] === 'Alta' ? C.bad : null) });

      if (sec.has('fotos')) {
        const withPhoto = rows.filter((f) => f.foto).slice(0, 12);
        const imgs = [];
        for (const f of withPhoto) { const b = await AC.pdf.loadJpeg(f.foto); if (b) imgs.push({ f, b }); }
        if (imgs.length) {
          L.h2('Fotografías de las fugas');
          const cols = 3; const g = 12; const w = (CW - g * (cols - 1)) / cols; const ih = w * 0.72;
          for (let i = 0; i < imgs.length; i += cols) {
            L.ensure(ih + 30);
            imgs.slice(i, i + cols).forEach(({ f, b }, j) => {
              const x = M + j * (w + g); const info = doc.jpegInfo(b);
              const sc = Math.min(w / info.w, ih / info.h); const dw = info.w * sc; const dh = info.h * sc;
              doc.rect(x, L.y, w, ih, { fill: C.light, radius: 6 });
              doc.image(b, x + (w - dw) / 2, L.y + (ih - dh) / 2, dw, dh);
              doc.text(`${AC.ui.folio(f)} · ${f.ubicacion}`, x, L.y + ih + 12, { size: 7.8, bold: true, color: C.navy, maxWidth: w });
              doc.text(`${AC.ui.fmtDateTime(f.fecha)} · ${f.estado}`, x, L.y + ih + 22, { size: 7, color: C.muted, maxWidth: w });
            });
            L.y += ih + 32;
          }
        }
      }
    }

    if (sec.has('mantenimiento')) {
      const list = AC.store.all('mantenimientos').filter((x) => (x.fecha >= from && x.fecha <= to) || x.estado !== 'Completado')
        .slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
      const costo = list.filter((x) => x.fecha >= from && x.fecha <= to).reduce((a, x) => a + Number(x.costo || 0), 0);
      L.h2('Mantenimiento', `Tareas del periodo y tareas pendientes. Costo de las tareas del periodo: ${fmtMoney(costo)}.`);
      L.table([{ label: 'Fecha', w: 1 }, { label: 'Actividad', w: 2.8 }, { label: 'Responsable', w: 1.5 }, { label: 'Estado', w: 1 }, { label: 'Fuga', w: 0.8 }, { label: 'Costo', w: 0.9, align: 'right' }],
        list.map((x) => { const f = x.fugaId ? AC.store.find('fugas', x.fugaId) : null; return [fmtDate(x.fecha), x.actividad, x.responsable, x.estado, f ? AC.ui.folio(f) : '—', fmtMoney(x.costo)]; }),
        { empty: 'Sin tareas de mantenimiento.', tone: (r, i) => (i === 3 ? (r[3] === 'Completado' ? C.ok : r[3] === 'En proceso' ? C.warn : C.muted) : null) });
    }

    if (sec.has('metas')) {
      const metas = AC.store.all('metas').filter((g) => { const r = AC.date.monthRange(g.periodo); return r.to >= from && r.from <= to; })
        .slice().sort((a, b) => (a.periodo < b.periodo ? -1 : 1));
      L.h2('Metas de ahorro');
      L.table([{ label: 'Mes', w: 1.3 }, { label: 'Reducción', w: 0.9, align: 'right' }, { label: 'Objetivo', w: 1.2, align: 'right' }, { label: 'Consumido', w: 1.2, align: 'right' }, { label: 'Proyección', w: 1.2, align: 'right' }, { label: 'Avance', w: 0.9, align: 'right' }, { label: 'Estado', w: 1.1 }],
        metas.map((g) => {
          const p = AC.calc.monthProgress(g); const ok = p.proyeccion <= g.litrosObjetivo;
          return [AC.ui.monthLabel(g.periodo), `${fmtN(g.porcentaje)} %`, fmtL(g.litrosObjetivo), fmtL(p.consumido), fmtL(p.proyeccion), `${fmtN(p.pct, 0)} %`, ok ? 'En camino' : 'En riesgo'];
        }), { empty: 'No hay metas para los meses del periodo.', tone: (r, i) => (i === 6 ? (r[6] === 'En camino' ? C.ok : C.bad) : null) });
    }

    if (sec.has('impacto')) {
      const pr = prevRange(from, to); const b = metrics(pr.from, pr.to, area);
      const row = (label, x, y, f, lowerIsBetter) => {
        const d = (x == null || y == null) ? null : y - x;
        const pct = d !== null && x ? d / x * 100 : null;
        const txt = d === null ? '—' : Math.abs(d) < 1e-9 ? '0 %' : `${d < 0 ? '-' : '+'}${pct === null ? fmtN(Math.abs(d), 1) : `${fmtN(Math.abs(pct), 1)} %`}`;
        const good = d === null ? null : (lowerIsBetter ? d <= 0 : d >= 0);
        return [label, x == null ? '—' : f(x), y == null ? '—' : f(y), txt, good];
      };
      const nf = (d) => (v) => fmtN(v, d);
      const rows = [
        row('Consumo promedio (L/día)', b.avg, m.avg, nf(0), true),
        row('Litros por alumno al día', b.perStudent, m.perStudent, nf(2), true),
        row('Agua recibida (L)', b.entrada, m.entrada, nf(0), true),
        row('Gasto en agua ($)', b.gasto, m.gasto, fmtMoney, true),
        row('Pérdidas del balance (%)', b.balance.pct, m.balance.pct, nf(1), true),
        row('Fugas reportadas', b.fugasN, m.fugasN, nf(0), true),
        row('Tiempo de atención (h)', b.atencion, m.atencion, nf(1), true),
        row('Litros desperdiciados (est.)', b.desperdicio, m.desperdicio, nf(0), true)
      ];
      L.h2('Impacto: antes y después', `Antes: ${fmtDate(pr.from)} – ${fmtDate(pr.to)} · Después: ${fmtDate(from)} – ${fmtDate(to)} (mismo número de días).`);
      L.table([{ label: 'Indicador', w: 2.6 }, { label: 'Antes', w: 1.2, align: 'right' }, { label: 'Después', w: 1.2, align: 'right' }, { label: 'Cambio', w: 1, align: 'right' }],
        rows.map((r) => r.slice(0, 4)), { boldFirst: true, tone: (r, i, ri) => (i === 3 && rows[ri][4] !== null ? (rows[ri][4] ? C.ok : C.bad) : null) });
      L.kpis([
        { label: 'Agua ahorrada vs. línea base', value: fmtL(m.ahorro), note: `${fmtN(m.m3Ahorrados, 1)} m³`, tone: 'ok' },
        { label: 'Dinero ahorrado (estimado)', value: fmtMoney(m.dineroAhorrado), note: `Tarifa ${fmtMoney(s.tarifaM3)}/m³`, tone: 'ok' },
        { label: 'Equivalente en garrafones (20 L)', value: fmtN(m.ahorro / 20), note: 'Agua que se dejó de consumir', tone: 'ok' }
      ]);
    }

    if (sec.has('alertas')) {
      const al = AC.calc.alerts();
      L.h2('Alertas activas', 'Situaciones que requieren atención al momento de generar el informe.');
      L.table([{ label: 'Tipo', w: 1 }, { label: 'Descripción', w: 5 }, { label: 'Gravedad', w: 1 }],
        al.map((a) => [{ fuga: 'Fuga', nivel: 'Cisterna', consumo: 'Consumo', medidor: 'Medidor', balance: 'Balance' }[a.tipo] || a.tipo, a.texto, a.sev === 'bad' ? 'Alta' : 'Media']),
        { empty: 'No hay alertas activas.', tone: (r, i) => (i === 2 ? (r[2] === 'Alta' ? C.bad : C.warn) : null) });
    }

    if (sec.has('registros')) {
      const list = AC.calc.consumos(from, to, area).slice().sort((a, b) => (a.fecha === b.fecha ? (a.creado < b.creado ? -1 : 1) : a.fecha < b.fecha ? -1 : 1));
      L.newPage();
      L.h2('Anexo: registros de consumo', `${list.length} registro(s) · total ${fmtL(m.total)}.`);
      L.table([{ label: 'Fecha', w: 1 }, { label: 'Área', w: 1.8 }, { label: 'Medidor', w: 0.8 }, { label: 'Inicial', w: 1, align: 'right' }, { label: 'Final', w: 1, align: 'right' }, { label: 'Litros', w: 0.9, align: 'right' }, { label: 'Registró', w: 1.4 }, { label: 'Obs.', w: 1.4 }],
        list.map((c) => { const md = AC.store.find('medidores', c.medidorId); return [fmtDate(c.fecha), c.area, md ? md.codigo : '—', c.lecturaInicial === '' ? '—' : fmtN(c.lecturaInicial), c.lecturaFinal === '' ? '—' : fmtN(c.lecturaFinal), fmtN(c.litros), AC.ui.userName(c.usuarioId), c.obs || '']; }),
        { size: 7.2, rowHeight: 14, footer: ['Total', '', '', '', '', fmtN(m.total), '', ''] });
    }

    L.ensure(40); L.y += 10;
    doc.paragraph('Los valores marcados como estimados (desperdicio por fugas, gasto y ahorro) se calculan con los parámetros de Configuración: caudal por prioridad de fuga, línea base y tarifa por m³.', M, L.y, CW, { size: 7.6, color: C.muted });

    decorate(doc, title);
    const name = `Informe_GotaCero_${from}_a_${to}${area ? `_${safe(area)}` : ''}.pdf`;
    AC.pdf.save(doc.output(), name);
    AC.store.log(`Se exportó el informe PDF del ${fmtDate(from)} al ${fmtDate(to)}`, 'reporte');
    return name;
  }

  /* ================= Ficha de una fuga ================= */
  async function fugaPdf(f) {
    const doc = AC.pdf.create({ title: `Ficha de fuga ${AC.ui.folio(f)}` });
    doc.addPage();
    const L = layout(doc);
    const tone = f.estado === 'Resuelta' ? C.ok : f.estado === 'Pendiente' ? C.bad : C.warn;
    L.y = cover(doc, `Ficha de fuga ${AC.ui.folio(f)}`, [
      ['Estado', f.estado], ['Prioridad', f.prioridad], ['Ubicación', f.ubicacion],
      ['Reportada', `${AC.ui.fmtDateTime(f.fecha)} por ${AC.ui.userName(f.reportadoPor)}`]
    ]);
    doc.rect(612 - M - 120, 160, 106, 24, { fill: tone, radius: 12 });
    doc.text(f.estado.toUpperCase(), 612 - M - 67, 176, { size: 9.5, bold: true, color: C.white, align: 'center' });
    L.h2('Descripción');
    L.y = doc.paragraph(f.descripcion || '—', M, L.y + 4, CW, { size: 10, color: C.text }) + 6;
    const h = AC.calc.leakAttentionHours(f); const w = AC.calc.leakWasteLiters(f);
    L.kpis([
      { label: 'Tiempo de atención', value: AC.ui.fmtHours(h), note: f.estado === 'Resuelta' ? 'Desde el reporte hasta la reparación' : 'Aún no se resuelve', tone: f.estado === 'Resuelta' ? 'ok' : 'warn' },
      { label: 'Desperdicio estimado', value: fmtL(w), note: `${fmtN(AC.store.settings().caudalFuga[f.prioridad] || 0)} L/h por prioridad ${f.prioridad}`, tone: 'warn' },
      { label: 'Costo estimado del agua perdida', value: fmtMoney(AC.calc.cost(w)), note: `Tarifa ${fmtMoney(AC.store.settings().tarifaM3)}/m³` }
    ]);
    L.h2('Seguimiento');
    L.table([{ label: 'Etapa', w: 1.4 }, { label: 'Fecha y hora', w: 1.6 }, { label: 'Detalle', w: 3 }], [
      ['Reportada', AC.ui.fmtDateTime(f.fecha), `Por ${AC.ui.userName(f.reportadoPor)}`],
      ['En atención', f.atendida ? AC.ui.fmtDateTime(f.atendida) : '—', f.atendida ? 'Mantenimiento comenzó la reparación' : 'Pendiente'],
      ['Resuelta', f.resuelta ? AC.ui.fmtDateTime(f.resuelta) : '—', f.notas || (f.resuelta ? 'Reparación concluida' : 'Pendiente')]
    ], { boldFirst: true });
    const tasks = AC.store.all('mantenimientos').filter((x) => x.fugaId === f.id);
    if (tasks.length) {
      L.h2('Mantenimiento relacionado');
      L.table([{ label: 'Fecha', w: 1 }, { label: 'Actividad', w: 3 }, { label: 'Responsable', w: 1.6 }, { label: 'Estado', w: 1 }, { label: 'Costo', w: 0.9, align: 'right' }],
        tasks.map((x) => [fmtDate(x.fecha), x.actividad, x.responsable, x.estado, fmtMoney(x.costo)]));
    }
    const b = await AC.pdf.loadJpeg(f.foto);
    if (b) {
      const info = doc.jpegInfo(b); const maxW = CW; const maxH = 175;
      const sc = Math.min(maxW / info.w, maxH / info.h, 1.5); const dw = info.w * sc; const dh = info.h * sc;
      L.h2('Fotografía', '', dh + 24);
      doc.rect(M, L.y, CW, dh + 16, { fill: C.light, radius: 8 });
      doc.image(b, M + (CW - dw) / 2, L.y + 8, dw, dh);
      L.y += dh + 24;
    }
    decorate(doc, `Ficha de fuga ${AC.ui.folio(f)}`);
    AC.pdf.save(doc.output(), `Ficha_${AC.ui.folio(f)}.pdf`);
  }

  /* ================= Tabla simple (bitácora, historial) ================= */
  function tablePdf(title, sub, columns, rows, filename) {
    const doc = AC.pdf.create({ title });
    doc.addPage();
    const L = layout(doc);
    const u = AC.auth.user();
    L.y = cover(doc, title, [['Contenido', sub], ['Registros', fmtN(rows.length)], ['Generado', AC.ui.fmtDateTime(AC.date.ymdhm(new Date()))], ['Elaborado por', u ? `${u.nombre} · ${AC.auth.roleLabel(u.rol)}` : '—']]);
    L.table(columns, rows, { size: 7.4, rowHeight: 14 });
    decorate(doc, title);
    AC.pdf.save(doc.output(), filename || `${safe(title)}_${fileDate()}.pdf`);
  }

  /* ================= Diálogo de exportación ================= */
  function exportDialog(o) {
    o = o || {};
    const s = AC.store.settings(); const esc = AC.ui.esc;
    const body = `
      <form class="form-grid pdf-form" novalidate>
        <div class="pdf-hero">${AC.icon('pdf', 34)}<div><b>Informe en PDF</b><span>Incluye portada, indicadores, gráficas, tablas y numeración de páginas. Se genera en tu equipo, sin internet.</span></div></div>
        <div class="grid-2">
          <div class="field stack"><label for="pdfFrom">Desde</label><div class="ctl"><input class="input" type="date" id="pdfFrom" name="from" value="${esc(o.from)}" max="${AC.date.today()}"></div></div>
          <div class="field stack"><label for="pdfTo">Hasta</label><div class="ctl"><input class="input" type="date" id="pdfTo" name="to" value="${esc(o.to)}" max="${AC.date.today()}"><div class="error" data-err="to"></div></div></div>
        </div>
        <div class="field stack"><label for="pdfArea">Área</label><div class="ctl"><select class="select" id="pdfArea" name="area"><option value="">Todas las áreas</option>${s.areas.map((a) => `<option ${o.area === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div></div>
        <fieldset class="pdf-sections"><legend>Secciones</legend>
          ${SECTIONS.map(([k, label, def]) => `<label class="checkbox"><input type="checkbox" name="sec" value="${k}" ${def ? 'checked' : ''}> ${esc(label)}</label>`).join('')}
        </fieldset>
      </form>`;
    const md = AC.ui.modal({
      title: 'Exportar informe a PDF', body,
      footer: `<button class="btn btn-ghost" data-close type="button">Cancelar</button><button class="btn btn-primary" data-go type="button">${AC.icon('pdf', 16)} Generar PDF</button>`
    });
    const form = md.el.querySelector('form'); const go = md.el.querySelector('[data-go]');
    go.addEventListener('click', async () => {
      const from = form.elements.from.value; const to = form.elements.to.value;
      if (!from || !to || from > to) { AC.ui.showErrors(form, { to: 'Rango de fechas no válido.' }); return; }
      const sections = [...form.querySelectorAll('[name="sec"]:checked')].map((x) => x.value);
      if (!sections.length) { AC.ui.toast('Elige al menos una sección.', 'warn'); return; }
      go.disabled = true; go.innerHTML = `${AC.icon('refresh', 16)} Generando…`;
      try {
        const name = await reportPdf({ from, to, area: form.elements.area.value, sections });
        AC.ui.toast(`PDF generado: ${name}`); md.close();
      } catch (e) {
        console.error(e); AC.ui.toast('No se pudo generar el PDF.', 'error');
        go.disabled = false; go.innerHTML = `${AC.icon('pdf', 16)} Generar PDF`;
      }
    });
  }

  AC.informe = { metrics, monthly, prevRange, reportPdf, fugaPdf, tablePdf, exportDialog, SECTIONS };
})(window.AC);
