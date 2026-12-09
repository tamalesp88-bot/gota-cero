/* ==========================================================
   Gota Cero · Efectos visuales
   - Fondo vivo en <canvas>: plancton luminoso, burbujas, ondas
     al hacer clic, salpicaduras y lluvia (sin librerías).
   - Cursor personalizado en forma de gota con anillo.
   - Inclinación 3D y brillo que sigue al cursor en tarjetas.
   - Onda de agua en botones, contadores animados y pantalla
     de carga. Todo se desactiva con "prefers-reduced-motion".
   ========================================================== */
(function (AC) {
  'use strict';

  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  const fx = { reduce, fine };
  const T0 = performance.now();

  /* ==========================================================
     Lienzo del fondo
     ========================================================== */
  const cv = document.getElementById('fxCanvas');
  const ctx = cv && cv.getContext ? cv.getContext('2d') : null;
  let W = 0, H = 0, DPR = 1;
  const motes = [], bubbles = [], ripples = [], drops = [];
  const mouse = { x: -999, y: -999, lx: -999, ly: -999, nx: 0, ny: 0, sx: 0, sy: 0 };
  const COLORS = ['103, 232, 249', '45, 212, 191', '124, 196, 255', '165, 243, 252'];
  const rnd = (a, b) => a + Math.random() * (b - a);

  function resize() {
    if (!ctx) return;
    DPR = Math.min(1.5, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = Math.round(Math.min(110, Math.max(36, (W * H) / 16000)));
    while (motes.length < n) motes.push(newMote(true));
    motes.length = n;
    while (bubbles.length < 14) bubbles.push(newBubble(true));
  }
  function newMote(init) {
    return { x: rnd(0, W), y: init ? rnd(0, H) : H + 6, r: rnd(.4, 1.9), s: rnd(.08, .4), ph: rnd(0, 6.28), z: rnd(.25, 1), c: COLORS[(Math.random() * COLORS.length) | 0] };
  }
  function newBubble(init) {
    return { x: rnd(0, W), y: init ? rnd(0, H) : H + rnd(10, 60), r: rnd(1.5, 6), s: rnd(.35, 1.1), w: rnd(0, 6.28), a: rnd(.12, .35) };
  }

  function drawDrop(x, y, r, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2);
    ctx.bezierCurveTo(x + r * .3, y - r * 1.2, x + r, y - r * .6, x + r, y);
    ctx.arc(x, y, r, 0, Math.PI);
    ctx.bezierCurveTo(x - r, y - r * .6, x - r * .3, y - r * 1.2, x, y - r * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    // Parallax suave con el cursor
    mouse.sx += (mouse.nx - mouse.sx) * .04; mouse.sy += (mouse.ny - mouse.sy) * .04;

    // Plancton luminoso
    for (const m of motes) {
      m.y -= m.s * m.z; m.x += Math.sin(now / 3200 + m.ph) * .18 * m.z;
      if (m.y < -8) Object.assign(m, newMote(false));
      const px = m.x - mouse.sx * 26 * m.z, py = m.y - mouse.sy * 18 * m.z;
      const tw = .5 + .5 * Math.sin(now / 900 + m.ph);
      const a = (.18 + .6 * tw) * m.z;
      if (m.r > 1.3) {
        ctx.fillStyle = `rgba(${m.c}, ${a * .18})`;
        ctx.beginPath(); ctx.arc(px, py, m.r * 4, 0, 6.283); ctx.fill();
      }
      ctx.fillStyle = `rgba(${m.c}, ${a})`;
      ctx.beginPath(); ctx.arc(px, py, m.r, 0, 6.283); ctx.fill();
    }

    // Burbujas
    const wantB = 14;
    while (bubbles.length < wantB) bubbles.push(newBubble(false));
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y -= b.s; b.w += .035;
      const x = b.x + Math.sin(b.w) * 7 - mouse.sx * 10;
      if (b.y < -20) { if (bubbles.length > wantB) { bubbles.splice(i, 1); continue; } Object.assign(b, newBubble(false)); }
      ctx.strokeStyle = `rgba(165, 243, 252, ${b.a})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, 6.283); ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${b.a * 1.4})`;
      ctx.beginPath(); ctx.arc(x - b.r * .35, b.y - b.r * .35, b.r * .28, 0, 6.283); ctx.fill();
    }

    // Ondas (clics)
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]; const k = (now - r.t) / r.dur;
      if (k >= 1) { ripples.splice(i, 1); continue; }
      const e = 1 - Math.pow(1 - k, 3);
      for (let j = 0; j < r.rings; j++) {
        const kk = e - j * .14; if (kk <= 0) continue;
        ctx.strokeStyle = `rgba(${r.c}, ${(1 - k) * (.7 - j * .18)})`;
        ctx.lineWidth = 2 - j * .5;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, r.max * kk, r.max * kk * r.flat, 0, 0, 6.283); ctx.stroke();
      }
    }

    // Gotas con gravedad (salpicaduras y estela del cursor)
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy += d.g; d.x += d.vx; d.y += d.vy; d.life -= d.decay;
      if (d.life <= 0 || d.y > H + 30) { drops.splice(i, 1); continue; }
      drawDrop(d.x, d.y, d.r, d.color, Math.max(0, d.life));
    }

    if (!reduce && !fx.lite) requestAnimationFrame(frame);
  }

  /* ---------- Modo ligero automático ----------
     Mide cuántos cuadros por segundo logra el equipo; si son muy
     pocos, apaga los efectos más costosos (se recuerda en la sesión). */
  const LITE_KEY = 'gotacero.fxlite';
  fx.lite = false;
  function goLite() {
    if (fx.lite) return;
    fx.lite = true;
    document.documentElement.classList.add('fx-lite');
    try { sessionStorage.setItem(LITE_KEY, '1'); } catch (e) { /* noop */ }
  }
  try { if (sessionStorage.getItem(LITE_KEY) === '1') goLite(); } catch (e) { /* noop */ }
  function measure(ms) {
    if (fx.lite || reduce) return;
    let n = 0; const t0 = performance.now();
    const tick = (now) => {
      n++;
      if (now - t0 < ms) { requestAnimationFrame(tick); return; }
      const rate = n / ((now - t0) / 1000);
      if (rate < 28 && document.visibilityState === 'visible') goLite();
    };
    requestAnimationFrame(tick);
  }
  fx.measure = measure;

  /* ==========================================================
     Capa superior de efectos (secretos, salpicaduras, lluvia…)
     Va ENCIMA del contenido y funciona aun en modo ligero: solo
     corre mientras hay algo que dibujar y luego se detiene.
     ========================================================== */
  const top = (() => {
    const c = document.createElement('canvas');
    c.className = 'fx-top'; c.setAttribute('aria-hidden', 'true');
    const g = c.getContext && c.getContext('2d');
    let w = 0, h = 0, running = false, mounted = false;
    const P = { drops: [], ripples: [], rain: [], bubbles: [], bolts: [], sparks: [] };
    let rainEnd = 0, bubEnd = 0;
    function size() {
      const d = Math.min(1.5, window.devicePixelRatio || 1);
      w = window.innerWidth; h = window.innerHeight;
      c.width = Math.round(w * d); c.height = Math.round(h * d); g.setTransform(d, 0, 0, d, 0, 0);
    }
    function mount() {
      if (mounted || !g || !document.body) return;
      mounted = true; document.body.appendChild(c); size();
      window.addEventListener('resize', size);
    }
    const busy = (now) => now < rainEnd || now < bubEnd || P.drops.length || P.ripples.length || P.rain.length || P.bubbles.length || P.bolts.length || P.sparks.length;
    function drop(x, y, r, color, alpha) {
      g.globalAlpha = alpha; g.fillStyle = color; g.beginPath();
      g.moveTo(x, y - r * 2); g.bezierCurveTo(x + r * .3, y - r * 1.2, x + r, y - r * .6, x + r, y);
      g.arc(x, y, r, 0, Math.PI); g.bezierCurveTo(x - r, y - r * .6, x - r * .3, y - r * 1.2, x, y - r * 2); g.fill();
      g.globalAlpha = 1;
    }
    function star(x, y, r, rot) {
      g.beginPath();
      for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .38 : r; const a = rot + i * Math.PI / 4; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    }
    function step(now) {
      g.clearRect(0, 0, w, h);
      // Lluvia inclinada con salpicaduras en el piso
      if (now < rainEnd) while (P.rain.length < (fx.lite ? 140 : 280)) P.rain.push({ x: rnd(-200, w), y: rnd(-h, 0), l: rnd(14, 30), v: rnd(14, 22), a: rnd(.25, .6) });
      if (P.rain.length) {
        g.lineWidth = 1.2; g.lineCap = 'round';
        for (let i = P.rain.length - 1; i >= 0; i--) {
          const p = P.rain[i]; p.y += p.v; p.x += p.v * .28;
          if (p.y > h - rnd(0, 30)) {
            if (Math.random() < .5) P.ripples.push({ x: p.x, y: p.y, t: now, dur: 520, max: rnd(5, 12), rings: 1, flat: .3, c: '186, 230, 253' });
            if (now < rainEnd) { p.y = rnd(-80, 0); p.x = rnd(-200, w); } else { P.rain.splice(i, 1); continue; }
          }
          g.strokeStyle = `rgba(200, 235, 255, ${p.a})`;
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.l * .28, p.y - p.l); g.stroke();
        }
      }
      // Rayos ramificados
      for (let i = P.bolts.length - 1; i >= 0; i--) {
        const b = P.bolts[i]; const k = (now - b.t) / b.dur;
        if (k >= 1) { P.bolts.splice(i, 1); continue; }
        const a = k < .15 ? 1 : (1 - k) * (Math.sin(k * 60) > 0 ? 1 : .45);
        g.save(); g.shadowColor = '#bae6fd'; g.shadowBlur = 24; g.lineJoin = 'round';
        for (const seg of b.segs) {
          g.strokeStyle = `rgba(240, 249, 255, ${a * seg.a})`; g.lineWidth = seg.w;
          g.beginPath(); seg.pts.forEach((pt, j) => (j ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1]))); g.stroke();
        }
        g.restore();
      }
      // Burbujas que suben
      if (now < bubEnd) while (P.bubbles.length < (fx.lite ? 40 : 80)) P.bubbles.push({ x: rnd(0, w), y: h + rnd(10, 300), r: rnd(2, 9), s: rnd(1, 2.6), wv: rnd(0, 6.28), a: rnd(.25, .6) });
      for (let i = P.bubbles.length - 1; i >= 0; i--) {
        const b = P.bubbles[i]; b.y -= b.s; b.wv += .05;
        if (b.y < -20) { if (now < bubEnd) { b.y = h + rnd(10, 60); b.x = rnd(0, w); } else { P.bubbles.splice(i, 1); continue; } }
        const x = b.x + Math.sin(b.wv) * 8;
        g.strokeStyle = `rgba(186, 240, 255, ${b.a})`; g.lineWidth = 1.2;
        g.beginPath(); g.arc(x, b.y, b.r, 0, 6.283); g.stroke();
        g.fillStyle = `rgba(255, 255, 255, ${b.a})`; g.beginPath(); g.arc(x - b.r * .35, b.y - b.r * .35, b.r * .3, 0, 6.283); g.fill();
      }
      // Ondas
      for (let i = P.ripples.length - 1; i >= 0; i--) {
        const r = P.ripples[i]; const k = (now - r.t) / r.dur;
        if (k >= 1) { P.ripples.splice(i, 1); continue; }
        const e = 1 - Math.pow(1 - k, 3);
        for (let j = 0; j < r.rings; j++) {
          const kk = e - j * .14; if (kk <= 0) continue;
          g.strokeStyle = `rgba(${r.c}, ${(1 - k) * (.75 - j * .18)})`; g.lineWidth = 2 - j * .5;
          g.beginPath(); g.ellipse(r.x, r.y, r.max * kk, r.max * kk * r.flat, 0, 0, 6.283); g.stroke();
        }
      }
      // Gotas con gravedad
      for (let i = P.drops.length - 1; i >= 0; i--) {
        const d = P.drops[i]; d.vy += d.g; d.x += d.vx; d.y += d.vy; d.life -= d.decay;
        if (d.life <= 0 || d.y > h + 30) { P.drops.splice(i, 1); continue; }
        drop(d.x, d.y, d.r, d.color, Math.max(0, d.life));
      }
      // Chispas, confeti y fuegos artificiales
      for (let i = P.sparks.length - 1; i >= 0; i--) {
        const p = P.sparks[i]; p.vy += p.g; p.vx *= p.fr; p.vy *= p.fr; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.decay;
        if (p.life <= 0 || p.y > h + 40) { P.sparks.splice(i, 1); continue; }
        g.globalAlpha = Math.min(1, p.life * 1.6); g.fillStyle = p.color;
        if (p.kind === 'star') { g.shadowColor = p.color; g.shadowBlur = 10; star(p.x, p.y, p.r, p.rot); g.shadowBlur = 0; }
        else if (p.kind === 'conf') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.rot * 2)); g.fillRect(-p.r, -p.r * .45, p.r * 2, p.r * .9); g.restore(); }
        else { g.shadowColor = p.color; g.shadowBlur = 8; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); g.shadowBlur = 0; }
        g.globalAlpha = 1;
      }
      if (busy(now)) requestAnimationFrame(step); else { running = false; g.clearRect(0, 0, w, h); }
    }
    function kick() {
      if (!g || reduce) return false;
      mount(); if (!running) { running = true; requestAnimationFrame(step); }
      return true;
    }
    function boltPath(x0, y0, len, ang, width, depth, out) {
      const pts = [[x0, y0]]; let x = x0, y = y0; const n = Math.max(4, Math.round(len / 26));
      for (let i = 0; i < n; i++) {
        x += Math.sin(ang) * (len / n) + rnd(-18, 18); y += Math.cos(ang) * (len / n);
        pts.push([x, y]);
        if (depth < 2 && Math.random() < .22) boltPath(x, y, len * rnd(.25, .45), ang + rnd(-.9, .9), width * .55, depth + 1, out);
      }
      out.push({ pts, w: width, a: depth ? .7 : 1 });
      return out;
    }
    return {
      P, kick,
      rain(ms) { rainEnd = performance.now() + (ms || 8000); kick(); },
      bubbles(ms) { bubEnd = performance.now() + (ms || 8000); kick(); },
      bolt(x) { if (!kick()) return; P.bolts.push({ t: performance.now(), dur: 650, segs: boltPath(x == null ? rnd(w * .15, w * .85) : x, -10, h * rnd(.55, .85), rnd(-.25, .25), 3.2, 0, []) }); },
      get size() { return { w, h }; }
    };
  })();

  /* ---------- API pública de efectos ---------- */
  fx.ripple = (x, y, o) => {
    o = o || {};
    const r = { x, y, t: performance.now(), dur: o.dur || 900, max: o.max || 60, rings: o.rings || 3, flat: o.flat || 1, c: o.c || '103, 232, 249' };
    if (o.top || fx.lite) { if (top.kick()) top.P.ripples.push(r); } else ripples.push(r);
  };
  fx.splash = (x, y, n, o) => {
    o = o || {};
    if (!top.kick()) return;
    for (let i = 0; i < (n || 18); i++) {
      const a = rnd(Math.PI * 1.05, Math.PI * 1.95); const sp = rnd(o.min || 3, o.max || 9);
      top.P.drops.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g || .32, r: rnd(2, o.size || 5), life: 1, decay: rnd(.008, .018), color: o.color || (Math.random() < .5 ? '#67e8f9' : '#a5f3fc') });
    }
    fx.ripple(x, y, { max: 80, flat: .35, top: true });
  };
  /** Chispas: kind 'star' | 'conf' | 'dot'; colors = lista de colores. */
  fx.sparks = (x, y, n, o) => {
    o = o || {};
    if (!top.kick()) return;
    const colors = o.colors || ['#fde68a', '#fbbf24', '#fef3c7'];
    for (let i = 0; i < (n || 24); i++) {
      const a = o.up ? rnd(Math.PI * 1.15, Math.PI * 1.85) : rnd(0, 6.283); const sp = rnd(o.min || 2, o.max || 8);
      top.P.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g == null ? .12 : o.g, fr: o.fr || .985, r: rnd(o.rmin || 2, o.rmax || 5),
        rot: rnd(0, 6.28), vr: rnd(-.25, .25), life: 1, decay: rnd(.008, .016) * (o.fast ? 1.8 : 1), color: colors[(Math.random() * colors.length) | 0], kind: o.kind || 'star' });
    }
  };
  /** Fuego artificial: cohete invisible que estalla en un anillo de chispas. */
  fx.firework = (x, y, colors) => {
    fx.sparks(x, y, 46, { kind: 'dot', colors: colors || ['#fde68a', '#f59e0b', '#fff'], min: 3, max: 7.5, g: .06, fr: .965, rmin: 1.4, rmax: 2.6 });
    fx.sparks(x, y, 10, { kind: 'star', colors: ['#fff'], min: 1, max: 3, g: .04, rmin: 3, rmax: 5 });
  };
  fx.confetti = (x, y, n) => fx.sparks(x, y, n || 80, { kind: 'conf', up: true, min: 6, max: 15, g: .25, fr: .975, rmin: 3, rmax: 6,
    colors: ['#22d3ee', '#a5f3fc', '#fde68a', '#f472b6', '#34d399', '#818cf8'] });
  fx.rain = (ms) => { top.rain(ms); };
  fx.bubbles = (ms) => { top.bubbles(ms); };
  fx.bolt = (x) => top.bolt(x);

  /* ==========================================================
     Cursor personalizado
     ========================================================== */
  let dot = null, ring = null;
  const ringPos = { x: -100, y: -100 };
  const HOVER_SEL = 'a, button, select, label, summary, [data-action], [data-route], .nav-item, .drop3d, .mascot, .brand-logo-wrap, .hm-cell, .dropzone, .leak-drop';
  function initCursor() {
    if (!fine || reduce) return;
    document.documentElement.classList.add('has-cursor');
    dot = document.createElement('div'); dot.className = 'cursor-dot hide';
    ring = document.createElement('div'); ring.className = 'cursor-ring hide';
    document.body.append(ring, dot);
    const loop = () => {
      ringPos.x += (mouse.x - ringPos.x) * .2; ringPos.y += (mouse.y - ringPos.y) * .2;
      ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    document.addEventListener('pointerover', (e) => {
      const t = e.target;
      const isText = t.closest && t.closest('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea');
      ring.classList.toggle('text', !!isText);
      ring.classList.toggle('hover', !isText && !!(t.closest && t.closest(HOVER_SEL)));
    });
    document.addEventListener('pointerdown', () => ring.classList.add('down'));
    document.addEventListener('pointerup', () => ring.classList.remove('down'));
    document.documentElement.addEventListener('mouseleave', () => { dot.classList.add('hide'); ring.classList.add('hide'); });
    document.documentElement.addEventListener('mouseenter', () => { dot.classList.remove('hide'); ring.classList.remove('hide'); });
  }

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    mouse.lx = mouse.x; mouse.ly = mouse.y;
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.nx = e.clientX / (W || 1) - .5; mouse.ny = e.clientY / (H || 1) - .5;
    if (dot) {
      dot.classList.remove('hide'); ring.classList.remove('hide');
      dot.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) rotate(-45deg)`;
      // Estela de gotitas cuando el cursor va rápido
      const sp = Math.hypot(mouse.x - mouse.lx, mouse.y - mouse.ly);
      if (sp > 22 && drops.length < 160 && Math.random() < .55) {
        drops.push({ x: e.clientX, y: e.clientY, vx: rnd(-.6, .6), vy: rnd(-.5, .5), g: .12, r: rnd(1.2, 2.6), life: .8, decay: .03, color: '#67e8f9' });
      }
    }
  }, { passive: true });

  /* Onda en el fondo al hacer clic (no en campos de texto) */
  document.addEventListener('pointerdown', (e) => {
    if (reduce || fx.lite) return;
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    fx.ripple(e.clientX, e.clientY, { max: 46, dur: 800 });
  }, { passive: true });

  /* ==========================================================
     Onda de agua dentro de botones
     ========================================================== */
  const RIP_SEL = '.btn, .btn-mini, .tab, .seg button, .lc-tabs button, .nav-item, .user-menu button, .bm-item';
  document.addEventListener('pointerdown', (e) => {
    if (reduce) return;
    const el = e.target.closest && e.target.closest(RIP_SEL);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const s = document.createElement('span');
    s.className = 'rip';
    s.style.left = `${e.clientX - r.left}px`; s.style.top = `${e.clientY - r.top}px`;
    s.style.setProperty('--rs', String(Math.ceil(Math.max(r.width, r.height) / 4)));
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(s);
    setTimeout(() => s.remove(), 720);
  }, { passive: true });

  /* ==========================================================
     Inclinación 3D + brillo que sigue al cursor
     ========================================================== */
  const TILT_SEL = '.stat, .kpi, .tank, .meter-card, .goal, .mascot-card, .leak, .info-panel, .login-card, .wt, .tq-mini, .lp-zone, .xmas-tree-wrap';
  const GLARE_SEL = '.card, .stat, .kpi, .info-panel, .mascot-card';
  let tiltEl = null;
  function untilt(el) { el.classList.remove('tilting'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const t = e.target;
    if (!t.closest) return;
    const g = t.closest(GLARE_SEL);
    if (g) {
      const r = g.getBoundingClientRect();
      g.style.setProperty('--mx', `${e.clientX - r.left}px`); g.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
    if (reduce || !fine) return;
    let el = t.closest(TILT_SEL);
    // Las tarjetas con formularios grandes no se inclinan (molestaría al escribir)
    if (el && el.querySelector('form, textarea')) el = null;
    if (el !== tiltEl) { if (tiltEl) untilt(tiltEl); tiltEl = el; if (el) el.classList.add('tilt', 'tilting'); }
    if (el) {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      const max = el.classList.contains('login-card') ? 4 : el.matches('.wt, .tq-mini, .lp-zone, .xmas-tree-wrap') ? 14 : 7;
      el.style.setProperty('--ry', `${(px * max * 2).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${(-py * max * 2).toFixed(2)}deg`);
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (tiltEl) { untilt(tiltEl); tiltEl = null; } });

  /* Escena 3D de la gota en el inicio de sesión: sigue al cursor */
  document.addEventListener('pointermove', (e) => {
    const scene = document.getElementById('dropScene');
    if (!scene || reduce || document.getElementById('login').classList.contains('hidden')) return;
    const nx = e.clientX / window.innerWidth - .5, ny = e.clientY / window.innerHeight - .5;
    scene.style.setProperty('--sy', `${(nx * 28).toFixed(2)}deg`);
    scene.style.setProperty('--sx', `${(-ny * 18).toFixed(2)}deg`);
  }, { passive: true });

  /* ==========================================================
     Contadores animados (números que "suben" al entrar)
     ========================================================== */
  fx.countUp = (root) => {
    if (reduce || !root) return;
    root.querySelectorAll('.stat-value, .kpi b, .tank-pct, .goal .big').forEach((el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node && !/\d/.test(node.nodeValue)) node = walker.nextNode();
      if (!node) return;
      const m = /-?\d[\d,]*(?:\.\d+)?/.exec(node.nodeValue);
      if (!m) return;
      const raw = m[0]; const target = parseFloat(raw.replace(/,/g, ''));
      if (!isFinite(target) || Math.abs(target) < 3) return;
      const dec = (raw.split('.')[1] || '').length;
      const pre = node.nodeValue.slice(0, m.index), post = node.nodeValue.slice(m.index + raw.length);
      const fmt = (v) => v.toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      const final = node.nodeValue;
      const t0 = performance.now(), dur = 1200;
      const step = (now) => {
        if (!node.isConnected) return;
        const k = Math.min(1, (now - t0) / dur); const ease = 1 - Math.pow(1 - k, 4);
        node.nodeValue = k >= 1 ? final : pre + fmt(target * ease) + post;
        if (k < 1) requestAnimationFrame(step);
      };
      node.nodeValue = pre + fmt(0) + post;
      requestAnimationFrame(step);
      // Respaldo: si el navegador pausa la animación (pestaña oculta), el valor real se pone igual
      setTimeout(() => { if (node.isConnected) node.nodeValue = final; }, dur + 400);
    });
  };

  /** Animación de entrada de una vista recién dibujada. */
  fx.enter = (view) => {
    if (!view) return;
    view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
    fx.countUp(view);
  };

  /* ==========================================================
     Pantalla de carga
     ========================================================== */
  const pl = document.getElementById('preloader');
  const plTitle = document.getElementById('plTitle');
  if (plTitle && !reduce) {
    plTitle.innerHTML = [...plTitle.textContent].map((ch, i) =>
      `<span style="animation-delay:${(1.0 + i * .055).toFixed(3)}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
  }
  let plDone = false;
  fx.ready = () => {
    if (plDone || !pl) return;
    plDone = true;
    const wait = reduce ? 0 : Math.max(0, 2300 - (performance.now() - T0));
    setTimeout(() => {
      pl.classList.add('done'); setTimeout(() => pl.remove(), 900);
      // Ya sin la pantalla de carga se mide la fluidez real del equipo
      setTimeout(() => measure(1500), 1400);
    }, wait);
  };
  // Un clic salta la animación de carga
  if (pl) pl.addEventListener('click', () => { pl.classList.add('done'); setTimeout(() => pl.remove(), 900); });

  /* ---------- Arranque ---------- */
  if (ctx) {
    resize();
    window.addEventListener('resize', AC.ui ? AC.ui.debounce(resize, 150) : resize);
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCursor);
  else initCursor();

  AC.fx = fx;
})(window.AC);
