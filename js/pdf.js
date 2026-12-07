/* ==========================================================
   Generador de PDF ligero (sin librerías ni conexión a internet)
   - Tamaño carta (612 × 792 pt), origen arriba a la izquierda.
   - Texto con Helvetica / Helvetica-Bold (codificación WinAnsi:
     acentos, ñ, ¿, ¡, °, $ y signos del español).
   - Rectángulos (con esquinas redondeadas), líneas, círculos,
     trazos libres e imágenes JPEG (fotografías de fugas).
   Uso:
     const doc = AC.pdf.create({ title: 'Informe' });
     doc.text('Hola', 40, 60, { size: 14, bold: true, color: '#0a4f8f' });
     doc.rect(40, 80, 200, 40, { fill: '#e8f6ff', radius: 6 });
     const bytes = doc.output();   // Uint8Array
   ========================================================== */
(function (AC) {
  'use strict';

  const PAGE_W = 612; const PAGE_H = 792;

  /* ---------- Anchos de carácter (unidades de 1/1000 em) ---------- */
  const W_REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const W_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
    975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
    333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  // Caracteres fuera de ASCII: ancho del carácter base equivalente
  const BASE = { 'á': 'a', 'à': 'a', 'ä': 'a', 'â': 'a', 'é': 'e', 'è': 'e', 'ë': 'e', 'ê': 'e', 'í': 'i', 'ì': 'i', 'ï': 'i', 'î': 'i', 'ó': 'o', 'ò': 'o', 'ö': 'o', 'ô': 'o',
    'ú': 'u', 'ù': 'u', 'ü': 'u', 'û': 'u', 'ñ': 'n', 'ç': 'c', 'Á': 'A', 'À': 'A', 'Ä': 'A', 'É': 'E', 'È': 'E', 'Ë': 'E', 'Í': 'I', 'Ï': 'I', 'Ó': 'O', 'Ö': 'O', 'Ú': 'U', 'Ü': 'U', 'Ñ': 'N', 'Ç': 'C' };
  const EXTRA_W = { '¿': [611, 611], '¡': [333, 333], '°': [400, 400], 'º': [365, 365], 'ª': [370, 370], '·': [278, 278], '×': [584, 584], '—': [1000, 1000], '–': [556, 556],
    '“': [333, 500], '”': [333, 500], '‘': [222, 278], '’': [222, 278], '•': [350, 350], '…': [1000, 1000], '€': [556, 556], '²': [333, 333], '³': [333, 333], '±': [584, 584], '«': [556, 556], '»': [556, 556] };
  // Códigos WinAnsi para caracteres que no coinciden con Latin-1
  const WINANSI = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 };
  // Sustitutos para símbolos que la fuente estándar no tiene
  const SUBST = { '→': '->', '←': '<-', '↑': '+', '↓': '-', '≈': '~', '≥': '>=', '≤': '<=', '✓': 'Si', '✔': 'Si', '⚠': '!', ' ': ' ', ' ': ' ', '\t': ' ' };

  function clean(str) {
    let s = String(str == null ? '' : str).normalize('NFC');
    s = s.replace(/[→←↑↓≈≥≤✓✔⚠  \t]/g, (c) => SUBST[c]);
    return s.replace(/[\r\n]+/g, ' ');
  }

  function charWidth(c, bold) {
    const code = c.charCodeAt(0);
    if (code >= 32 && code <= 126) return (bold ? W_BOLD : W_REG)[code - 32];
    if (BASE[c]) return charWidth(BASE[c], bold);
    if (EXTRA_W[c]) return EXTRA_W[c][bold ? 1 : 0];
    return 556;
  }

  /** Convierte texto a un literal PDF (bytes WinAnsi, con escapes). */
  function pdfString(str) {
    let out = '(';
    for (const c of clean(str)) {
      let code = c.charCodeAt(0);
      if (WINANSI[c]) code = WINANSI[c];
      else if (code > 255 || (code >= 0x80 && code < 0xa0)) code = 63; // '?'
      if (code === 40 || code === 41 || code === 92) out += `\\${String.fromCharCode(code)}`;
      else if (code < 32 || code > 126) out += `\\${code.toString(8).padStart(3, '0')}`;
      else out += String.fromCharCode(code);
    }
    return `${out})`;
  }

  const num = (n) => (Math.round(n * 100) / 100).toString();
  function rgb(hex) {
    if (Array.isArray(hex)) return hex;
    const h = String(hex || '#000').replace('#', '');
    const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
    return [parseInt(f.slice(0, 2), 16) / 255, parseInt(f.slice(2, 4), 16) / 255, parseInt(f.slice(4, 6), 16) / 255];
  }
  const fillOp = (c) => `${rgb(c).map(num).join(' ')} rg`;
  const strokeOp = (c) => `${rgb(c).map(num).join(' ')} RG`;

  /** Lee ancho, alto y canales de un JPEG (marcador SOF). */
  function jpegInfo(bytes) {
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    let i = 2;
    while (i < bytes.length) {
      if (bytes[i] !== 0xff) { i++; continue; }
      const marker = bytes[i + 1];
      const len = (bytes[i + 2] << 8) | bytes[i + 3];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { h: (bytes[i + 5] << 8) | bytes[i + 6], w: (bytes[i + 7] << 8) | bytes[i + 8], comps: bytes[i + 9] };
      }
      i += 2 + len;
    }
    return null;
  }

  const bytesToBin = (bytes) => {
    let s = ''; const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return s;
  };

  function create(meta) {
    meta = meta || {};
    const pages = []; const images = [];
    let cur = null;

    const doc = {
      W: PAGE_W, H: PAGE_H,
      get pageCount() { return pages.length; },
      get pageIndex() { return pages.indexOf(cur); },

      addPage() { cur = { ops: [] }; pages.push(cur); return doc; },
      setPage(i) { cur = pages[i]; return doc; },
      raw(op) { if (!cur) doc.addPage(); cur.ops.push(op); return doc; },

      textWidth(str, size, bold) {
        let w = 0; for (const c of clean(str)) w += charWidth(c, bold);
        return w * (size || 10) / 1000;
      },

      /** Recorta el texto con "…" para que quepa en el ancho dado. */
      fit(str, width, size, bold) {
        let s = clean(str);
        if (doc.textWidth(s, size, bold) <= width) return s;
        while (s.length > 1 && doc.textWidth(`${s}…`, size, bold) > width) s = s.slice(0, -1);
        return `${s.trimEnd()}…`;
      },

      /** Divide el texto en líneas que caben en el ancho dado. */
      wrap(str, width, size, bold) {
        const words = clean(str).split(' ').filter((w) => w !== '');
        const lines = []; let line = '';
        words.forEach((w) => {
          const test = line ? `${line} ${w}` : w;
          if (doc.textWidth(test, size, bold) <= width) { line = test; return; }
          if (line) lines.push(line);
          line = doc.textWidth(w, size, bold) > width ? doc.fit(w, width, size, bold) : w;
        });
        if (line) lines.push(line);
        return lines.length ? lines : [''];
      },

      /** Texto en (x, y) = línea base. o: {size, bold, color, align:'left'|'center'|'right', maxWidth} */
      text(str, x, y, o) {
        o = o || {};
        const size = o.size || 10; const bold = !!o.bold;
        let s = o.maxWidth ? doc.fit(str, o.maxWidth, size, bold) : clean(str);
        if (s === '') return doc;
        const w = doc.textWidth(s, size, bold);
        let xx = x;
        if (o.align === 'center') xx = x - w / 2;
        else if (o.align === 'right') xx = x - w;
        return doc.raw(`BT /${bold ? 'F2' : 'F1'} ${num(size)} Tf ${fillOp(o.color || '#14202b')} ${num(xx)} ${num(PAGE_H - y)} Td ${pdfString(s)} Tj ET`);
      },

      /** Párrafo con ajuste de línea; devuelve la nueva coordenada y. */
      paragraph(str, x, y, width, o) {
        o = o || {}; const size = o.size || 10; const lh = o.lineHeight || size * 1.38;
        doc.wrap(str, width, size, o.bold).forEach((ln, i) => doc.text(ln, x, y + i * lh, o));
        return y + doc.wrap(str, width, size, o.bold).length * lh;
      },

      rect(x, y, w, h, o) {
        o = o || {};
        const ops = ['q'];
        if (o.opacity != null) ops.push(`/GS${doc._gs(o.opacity)} gs`);
        if (o.fill) ops.push(fillOp(o.fill));
        if (o.stroke) ops.push(strokeOp(o.stroke), `${num(o.lineWidth || 0.8)} w`);
        const r = Math.min(o.radius || 0, w / 2, h / 2);
        const X = x; const Y = PAGE_H - y - h;
        if (r > 0) {
          const k = r * 0.5523;
          ops.push(`${num(X + r)} ${num(Y)} m ${num(X + w - r)} ${num(Y)} l ${num(X + w - r + k)} ${num(Y)} ${num(X + w)} ${num(Y + r - k)} ${num(X + w)} ${num(Y + r)} c`,
            `${num(X + w)} ${num(Y + h - r)} l ${num(X + w)} ${num(Y + h - r + k)} ${num(X + w - r + k)} ${num(Y + h)} ${num(X + w - r)} ${num(Y + h)} c`,
            `${num(X + r)} ${num(Y + h)} l ${num(X + r - k)} ${num(Y + h)} ${num(X)} ${num(Y + h - r + k)} ${num(X)} ${num(Y + h - r)} c`,
            `${num(X)} ${num(Y + r)} l ${num(X)} ${num(Y + r - k)} ${num(X + r - k)} ${num(Y)} ${num(X + r)} ${num(Y)} c h`);
        } else ops.push(`${num(X)} ${num(Y)} ${num(w)} ${num(h)} re`);
        ops.push(o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S', 'Q');
        return doc.raw(ops.join(' '));
      },

      line(x1, y1, x2, y2, o) {
        o = o || {};
        return doc.raw(`q ${strokeOp(o.color || '#9fb6c4')} ${num(o.width || 0.7)} w ${o.dash ? `[${o.dash.join(' ')}] 0 d` : ''} ${num(x1)} ${num(PAGE_H - y1)} m ${num(x2)} ${num(PAGE_H - y2)} l S Q`);
      },

      circle(cx, cy, r, o) {
        o = o || {}; const k = r * 0.5523; const Y = PAGE_H - cy;
        return doc.raw(`q ${o.fill ? fillOp(o.fill) : ''} ${o.stroke ? `${strokeOp(o.stroke)} ${num(o.lineWidth || 1)} w` : ''} ${num(cx + r)} ${num(Y)} m ` +
          `${num(cx + r)} ${num(Y + k)} ${num(cx + k)} ${num(Y + r)} ${num(cx)} ${num(Y + r)} c ${num(cx - k)} ${num(Y + r)} ${num(cx - r)} ${num(Y + k)} ${num(cx - r)} ${num(Y)} c ` +
          `${num(cx - r)} ${num(Y - k)} ${num(cx - k)} ${num(Y - r)} ${num(cx)} ${num(Y - r)} c ${num(cx + k)} ${num(Y - r)} ${num(cx + r)} ${num(Y - k)} ${num(cx + r)} ${num(Y)} c ${o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S'} Q`);
      },

      /** Trazo libre: pts = [[x,y], ...] (curva = ['c', x1,y1,x2,y2,x,y]). */
      path(pts, o) {
        o = o || {};
        const seg = pts.map((p, i) => (p[0] === 'c'
          ? `${num(p[1])} ${num(PAGE_H - p[2])} ${num(p[3])} ${num(PAGE_H - p[4])} ${num(p[5])} ${num(PAGE_H - p[6])} c`
          : `${num(p[0])} ${num(PAGE_H - p[1])} ${i ? 'l' : 'm'}`)).join(' ');
        const paint = o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S';
        return doc.raw(`q ${o.opacity != null ? `/GS${doc._gs(o.opacity)} gs` : ''} ${o.fill ? fillOp(o.fill) : ''} ${o.stroke ? `${strokeOp(o.stroke)} ${num(o.width || 1)} w 1 j 1 J` : ''} ${seg} ${o.close ? 'h' : ''} ${paint} Q`);
      },

      /** Imagen JPEG (Uint8Array). Devuelve false si no es un JPEG válido. */
      image(bytes, x, y, w, h) {
        const info = jpegInfo(bytes); if (!info) return false;
        let img = images.find((im) => im.bytes === bytes);
        if (!img) { img = { bytes, info, name: `Im${images.length + 1}` }; images.push(img); }
        doc.raw(`q ${num(w)} 0 0 ${num(h)} ${num(x)} ${num(PAGE_H - y - h)} cm /${img.name} Do Q`);
        return true;
      },
      jpegInfo,

      _gsList: [],
      _gs(alpha) {
        const a = Math.round(alpha * 100) / 100;
        let i = doc._gsList.indexOf(a); if (i < 0) { doc._gsList.push(a); i = doc._gsList.length - 1; }
        return i + 1;
      },

      /** Genera el archivo PDF. */
      output() {
        if (!pages.length) doc.addPage();
        const objs = []; // cada elemento: string binario del cuerpo del objeto
        const add = (body) => { objs.push(body); return objs.length; };
        const catalogId = add(null); const pagesId = add(null);
        const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
        const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        const gsIds = doc._gsList.map((a) => add(`<< /Type /ExtGState /ca ${a} /CA ${a} >>`));
        const imgIds = images.map((im) => {
          const bin = bytesToBin(im.bytes);
          const cs = im.info.comps === 1 ? '/DeviceGray' : im.info.comps === 4 ? '/DeviceCMYK' : '/DeviceRGB';
          return add(`<< /Type /XObject /Subtype /Image /Width ${im.info.w} /Height ${im.info.h} /ColorSpace ${cs} /BitsPerComponent 8 /Filter /DCTDecode ${im.info.comps === 4 ? '/Decode [1 0 1 0 1 0 1 0] ' : ''}/Length ${bin.length} >>\nstream\n${bin}\nendstream`);
        });
        const res = `<< /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${gsIds.length ? ` /ExtGState << ${gsIds.map((id, i) => `/GS${i + 1} ${id} 0 R`).join(' ')} >>` : ''}${imgIds.length ? ` /XObject << ${imgIds.map((id, i) => `/${images[i].name} ${id} 0 R`).join(' ')} >>` : ''} >>`;
        const resId = add(res);
        const pageIds = pages.map((p) => {
          const content = p.ops.join('\n');
          const cId = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
          return add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources ${resId} 0 R /Contents ${cId} 0 R >>`);
        });
        objs[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
        objs[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
        const d = new Date(); const p2 = (n) => String(n).padStart(2, '0');
        const infoId = add(`<< /Title ${pdfString(meta.title || 'Documento')} /Author ${pdfString(meta.author || 'Gota Cero')} /Creator ${pdfString('Gota Cero')} /Producer ${pdfString('Gota Cero PDF')} /CreationDate (D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}) >>`);

        let out = '%PDF-1.4\n%âãÏÓ\n';
        const offsets = [];
        objs.forEach((body, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
        const xref = out.length;
        out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
        out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
        const bytes = new Uint8Array(out.length);
        for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
        return bytes;
      }
    };
    return doc;
  }

  /** Descarga los bytes como archivo PDF. */
  function save(bytes, filename) {
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  /** Obtiene los bytes de una imagen (data URL o ruta del servidor); null si no es JPEG. */
  async function loadJpeg(src) {
    if (!src) return null;
    try {
      let bytes;
      if (/^data:/.test(src)) {
        const b64 = src.split(',')[1] || ''; const bin = atob(b64);
        bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      } else {
        const r = await fetch(src, { cache: 'no-store' }); if (!r.ok) return null;
        bytes = new Uint8Array(await r.arrayBuffer());
      }
      if (jpegInfo(bytes)) return bytes;
      // PNG u otro formato: se convierte a JPEG con un canvas
      const blob = new Blob([bytes]); const url = URL.createObjectURL(blob);
      const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      return loadJpeg(c.toDataURL('image/jpeg', 0.85));
    } catch (e) { return null; }
  }

  AC.pdf = { create, save, loadJpeg, rgb };
})(window.AC);
