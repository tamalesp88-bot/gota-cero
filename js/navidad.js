/* ==========================================================
   Gota Cero · Modo navideño 🎄
   Se activa desde el rincón secreto de Configuración (el arbolito).
   Cambia la paleta a rojo/verde/dorado y agrega nieve, una guirnalda
   de luces, gorro de Santa en el logo y villancico sintetizado.
   La preferencia se guarda en este navegador.
   ========================================================== */
(function (AC) {
  'use strict';

  const KEY = 'gotacero.navidad';
  const root = document.documentElement;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let canvas = null, raf = 0, flakes = [];

  /* ---------- Nieve (canvas ligero) ---------- */
  function snowStart() {
    if (canvas || reduce) return;
    canvas = document.createElement('canvas');
    canvas.className = 'xmas-snow'; canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const size = () => { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); window.addEventListener('resize', size);
    const n = root.classList.contains('fx-lite') ? 45 : 110;
    flakes = Array.from({ length: n }, () => ({
      x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: .8 + Math.random() * 2.6,
      vy: .35 + Math.random() * 1.1, sway: Math.random() * Math.PI * 2, a: .35 + Math.random() * .6
    }));
    const step = () => {
      if (!canvas) return;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const f of flakes) {
        f.y += f.vy; f.sway += .012; f.x += Math.sin(f.sway) * .45;
        if (f.y > innerHeight + 6) { f.y = -6; f.x = Math.random() * innerWidth; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.a})`; ctx.shadowColor = 'rgba(255,255,255,.8)'; ctx.shadowBlur = f.r * 3; ctx.fill();
      }
      raf = document.hidden ? setTimeout(() => requestAnimationFrame(step), 400) : requestAnimationFrame(step);
    };
    step();
  }
  function snowStop() {
    cancelAnimationFrame(raf); clearTimeout(raf);
    if (canvas) { canvas.remove(); canvas = null; }
  }

  /* ---------- Decoraciones ---------- */
  const COLORS = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#f472b6'];
  function decorate() {
    if (!document.querySelector('.xmas-lights')) {
      const g = document.createElement('div'); g.className = 'xmas-lights'; g.setAttribute('aria-hidden', 'true');
      g.innerHTML = Array.from({ length: 34 }, (_, i) => `<i style="--c:${COLORS[i % COLORS.length]};--d:${(i % 5) * .25}s"></i>`).join('');
      document.body.appendChild(g);
    }
    document.querySelectorAll('.brand-logo-wrap, .lh-brand').forEach((w) => {
      if (w.querySelector('.santa-hat')) return;
      const h = document.createElement('span'); h.className = 'santa-hat'; h.setAttribute('aria-hidden', 'true');
      h.innerHTML = '<svg viewBox="0 0 64 48"><path d="M6 38C10 18 26 4 44 8c8 2 12 10 14 18-6-6-14-6-18-2L12 40z" fill="#dc2626"/><path d="M6 38C10 18 26 4 44 8" fill="none" stroke="#fca5a5" stroke-width="2" opacity=".5"/><rect x="2" y="34" width="44" height="11" rx="5.5" fill="#f8fafc"/><circle cx="58" cy="28" r="6" fill="#f8fafc"/></svg>';
      w.appendChild(h);
    });
  }
  function undecorate() { document.querySelectorAll('.xmas-lights, .santa-hat').forEach((e) => e.remove()); }

  /* ---------- Villancico (melodía tradicional, sintetizada) ---------- */
  function jingle() {
    let ac; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const E = 659.3, G = 784, C = 523.3, D = 587.3;
    const notes = [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, .5], [E, 4]];
    let t = ac.currentTime + .05;
    notes.forEach(([f, d]) => {
      const o = ac.createOscillator(); const g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.13, t + .02); g.gain.exponentialRampToValueAtTime(0.0001, t + d * .2);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d * .2 + .05);
      // cascabel
      const b = ac.createOscillator(); const bg = ac.createGain(); b.type = 'square'; b.frequency.value = f * 4;
      bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(.015, t + .005); bg.gain.exponentialRampToValueAtTime(0.0001, t + .08);
      b.connect(bg).connect(ac.destination); b.start(t); b.stop(t + .1);
      t += d * .2;
    });
    setTimeout(() => ac.close && ac.close(), 4000);
  }

  function apply(on) {
    root.classList.toggle('navidad', on);
    if (on) { decorate(); snowStart(); } else { undecorate(); snowStop(); }
  }

  const navidad = {
    get active() { return root.classList.contains('navidad'); },
    set(on, opts) {
      on = !!on;
      try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { /* sin almacenamiento */ }
      apply(on);
      if (opts && opts.fanfare && on) {
        jingle();
        if (AC.fx && AC.fx.splash) for (let i = 0; i < 5; i++) setTimeout(() => AC.fx.splash(Math.random() * innerWidth, innerHeight * (.2 + Math.random() * .4), 16), i * 220);
        if (AC.eggs) AC.eggs.unlock('navidad');
      }
    },
    toggle(opts) { navidad.set(!navidad.active, opts); return navidad.active; },
    /** Vuelve a colocar decoraciones tras redibujar la interfaz (logo nuevo, etc.). */
    refresh() { if (navidad.active) decorate(); }
  };

  let saved = false;
  try { saved = localStorage.getItem(KEY) === '1'; } catch (e) { saved = false; }
  if (saved) {
    root.classList.add('navidad');
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => apply(true)); else apply(true);
  }

  AC.navidad = navidad;
})(window.AC = window.AC || {});
