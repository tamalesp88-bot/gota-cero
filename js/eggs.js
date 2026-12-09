/* ==========================================================
   Gota Cero · Easter eggs 🥚💧
   Secretos escondidos con sonido sintetizado (WebAudio) y un
   contador de "gotas doradas" en el menú del usuario.
   (Si buscas pistas: el código está aquí mismo. Pero es más
   divertido encontrarlos solo.)
   ========================================================== */
(function (AC) {
  'use strict';

  const KEY = 'gotacero.eggs.v1';
  const EGGS = {
    konami: { icon: '⛈️', name: 'La Tormenta Perfecta', desc: 'Invocaste una tormenta con un código legendario.' },
    logo: { icon: '💧', name: 'Gotita al rescate', desc: 'Tanto clic al logo hizo que Gotita saliera a pasear.' },
    agua: { icon: '🐠', name: 'Veinte mil leguas', desc: 'Escribiste la palabra mágica y te sumergiste.' },
    cero: { icon: '🌀', name: 'Por el desagüe', desc: 'Todo se fue por el caño… y volvió.' },
    fuga: { icon: '🔧', name: 'Plomero legendario', desc: 'Tapaste todas las fugas antes de que se escaparan.' },
    mascota: { icon: '🗨️', name: 'Mejor amigo', desc: 'Platicaste con Gotita en el Dashboard.' },
    salpicon: { icon: '💦', name: 'Salpicón', desc: 'Reventaste la gota gigante de la entrada.' },
    arcoiris: { icon: '🌈', name: 'Después de la lluvia', desc: 'Pintaste todo de colores.' },
    buho: { icon: '🦉', name: 'Búho nocturno', desc: 'Entraste de madrugada. ¡Hasta el agua duerme!' },
    navidad: { icon: '🎄', name: 'Espíritu navideño', desc: 'Encontraste el arbolito escondido y encendiste la Navidad.' }
  };
  const TOTAL = Object.keys(EGGS).length;

  let found = [];
  try { found = JSON.parse(localStorage.getItem(KEY) || '[]').filter((k) => EGGS[k]); } catch (e) { found = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(found)); } catch (e) { /* sin almacenamiento */ } };

  const fx = () => AC.fx || { splash() {}, ripple() {}, rain() {}, bubbles() {}, reduce: false };
  const $ = (sel) => document.querySelector(sel);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };

  /* ==========================================================
     Sonido sintetizado (sin archivos)
     ========================================================== */
  let ac = null;
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator(); const g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .15, t + .015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .05);
  }
  function noise(dur, vol, freq, type, delay) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + (delay || 0);
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    const flat = dur > 3;
    for (let i = 0; i < d.length; i++) { const k = i / d.length; d[i] = (Math.random() * 2 - 1) * (flat ? Math.min(1, k * 8, (1 - k) * 6) : Math.pow(1 - k, 1.6)); }
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 800;
    const g = a.createGain(); g.gain.value = vol || .3;
    src.connect(f).connect(g).connect(a.destination); src.start(t);
  }
  const snd = {
    bloop: () => tone(rnd(420, 620), .16, 'sine', .22, rnd(1300, 1700)),
    splash: () => { noise(.4, .28, 2200, 'highpass'); tone(500, .12, 'sine', .15, 1500); },
    chime: () => [880, 1108.7, 1318.5, 1760].forEach((f, i) => tone(f, .45, 'triangle', .11, null, i * .09)),
    thunder: (delay) => { noise(2.8, .7, 260, 'lowpass', delay); noise(.5, .35, 900, 'lowpass', delay); },
    sonar: () => { tone(1180, 1.1, 'sine', .16); tone(1180, 1.1, 'sine', .05, null, .5); },
    gurgle: () => { for (let i = 0; i < 14; i++) tone(rnd(250, 700), .11, 'sine', .14, rnd(120, 300), i * .14); },
    fix: () => { tone(320, .07, 'square', .06, 640); tone(960, .18, 'triangle', .1, null, .07); },
    fanfare: () => [523.3, 659.3, 784, 1046.5, 784, 1046.5].forEach((f, i) => tone(f, i === 5 ? .9 : .22, 'triangle', .13, null, i * .16)),
    sad: () => [392, 370, 349, 330].forEach((f, i) => tone(f, .3, 'triangle', .1, null, i * .22)),
    rain: (dur) => { noise(dur, .09, 1400, 'lowpass'); noise(dur, .035, 5000, 'highpass'); },
    hoot: () => { tone(420, .32, 'sine', .14, 380); tone(400, .5, 'sine', .14, 340, .45); },
    whoosh: () => noise(.9, .25, 600, 'bandpass')
  };

  /* ==========================================================
     Logros
     ========================================================== */
  function achievement(icon, title, text, label, n) {
    document.querySelectorAll('.achv').forEach((x) => x.remove());
    const el = document.createElement('div');
    el.className = 'achv';
    el.setAttribute('role', 'status');
    const pips = n ? `<div class="achv-pips">${Array.from({ length: TOTAL }, (_, i) => `<i class="${i < n ? (i === n - 1 ? 'on new' : 'on') : ''}"></i>`).join('')}</div>` : '';
    el.innerHTML = `<div class="medal"><div class="coin"><span>${icon}</span></div></div>
      <div class="achv-txt"><small>${label || 'Secreto desbloqueado'}</small><b>${title}</b><span>${text}</span>${pips}</div><i class="achv-shine"></i>`;
    document.body.appendChild(el);
    // Estallido de chispas doradas desde la medalla
    requestAnimationFrame(() => {
      const m = el.querySelector('.medal').getBoundingClientRect();
      const x = m.left + m.width / 2, y = m.top + m.height / 2;
      setTimeout(() => { fx().sparks && fx().sparks(x, y, 34, { min: 2, max: 7, g: .08 }); }, 350);
    });
    setTimeout(() => el.remove(), 5200);
  }

  function unlock(id) {
    if (!EGGS[id] || found.includes(id)) return false;
    found.push(id); save();
    const e = EGGS[id];
    setTimeout(() => {
      snd.chime();
      achievement(e.icon, e.name, e.desc, `Secreto ${found.length} de ${TOTAL}`, found.length);
      if (found.length === TOTAL) setTimeout(finale, 3600);
    }, 600);
    return true;
  }

  function finale() {
    snd.fanfare();
    achievement('🏆', 'Maestro del Agua', '¡Encontraste todos los secretos de Gota Cero!', 'Logro máximo', TOTAL);
    const layer = document.createElement('div'); layer.className = 'egg-layer';
    for (let i = 0; i < 70; i++) {
      const d = document.createElement('div'); d.className = 'gold-drop';
      d.style.left = `${rnd(0, 100)}vw`; d.style.animationDuration = `${rnd(2.2, 4.5)}s`; d.style.animationDelay = `${rnd(0, 2.5)}s`;
      d.style.setProperty('--r', `${rnd(-40, 40)}deg`);
      d.innerHTML = '<svg viewBox="0 0 26 36"><path d="M13 1C19 10 25 16 25 23a12 12 0 0 1-24 0C1 16 7 10 13 1z" fill="url(#gGold)"/></svg>';
      layer.appendChild(d);
    }
    document.body.appendChild(layer);
    const F = fx();
    if (F.firework) for (let i = 0; i < 9; i++) setTimeout(() => F.firework(rnd(innerWidth * .15, innerWidth * .85), rnd(innerHeight * .15, innerHeight * .5)), 400 + i * 450);
    if (F.confetti) setTimeout(() => { F.confetti(innerWidth * .2, innerHeight, 90); F.confetti(innerWidth * .8, innerHeight, 90); }, 300);
    setTimeout(() => layer.remove(), 8000);
  }

  /* ==========================================================
     1) Código Konami → La Tormenta Perfecta
     ========================================================== */
  function storm() {
    if (document.body.classList.contains('storm')) return;
    document.body.classList.add('storm');
    const sky = document.createElement('div'); sky.className = 'storm-sky'; sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = '<i></i><i></i><i></i><i></i>';
    document.body.appendChild(sky);
    fx().rain(9500); snd.rain(10);
    let flash = $('.egg-flash');
    if (!flash) { flash = document.createElement('div'); flash.className = 'egg-flash'; document.body.appendChild(flash); }
    const main = $('#app:not(.hidden) .main') || $('#login .login-side');
    [700, 2900, 5200, 7600].forEach((ms, i) => setTimeout(() => {
      const x = rnd(innerWidth * .15, innerWidth * .85);
      if (fx().bolt) { fx().bolt(x); if (i % 2) setTimeout(() => fx().bolt(x + rnd(-120, 120)), 140); }
      flash.style.setProperty('--fx', `${(x / innerWidth * 100).toFixed(1)}%`);
      flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
      if (main) { main.classList.remove('quake'); void main.offsetWidth; main.classList.add('quake'); }
      snd.thunder(.18);
    }, ms));
    AC.ui.toast('⛈️ Se avecina una tormenta… ¡qué bueno que tenemos cisternas!');
    setTimeout(() => {
      sky.classList.add('out');
      setTimeout(() => { sky.remove(); document.body.classList.remove('storm'); if (main) main.classList.remove('quake'); }, 1200);
    }, 9600);
    unlock('konami');
  }

  /* ==========================================================
     2) Logo (5 clics rápidos) → Gotita sale a pasear
     ========================================================== */
  let logoClicks = 0, logoTimer = null;
  function logoClick(el) {
    const c = center(el);
    snd.bloop(); fx().splash(c.x, c.y, 8, { max: 6 });
    logoClicks++;
    clearTimeout(logoTimer); logoTimer = setTimeout(() => { logoClicks = 0; }, 1800);
    if (logoClicks < 5) return;
    logoClicks = 0;
    fx().splash(c.x, c.y, 40, { max: 12, size: 6 }); snd.splash();
    if ($('.walker')) return;
    const w = document.createElement('div'); w.className = 'walker';
    w.innerHTML = `${AC.art.mascot()}<span class="walker-say">¡Voy a revisar que todas las llaves estén cerradas! 🚰</span><i class="walker-shadow"></i>`;
    document.body.appendChild(w);
    const steps = setInterval(() => {
      if (!w.isConnected) { clearInterval(steps); return; }
      const r = w.getBoundingClientRect();
      fx().ripple(r.left + r.width / 2, r.bottom - 4, { max: 22, rings: 2, flat: .28, dur: 1100, top: true });
      if (Math.random() < .5) snd.bloop();
    }, 450);
    setTimeout(() => { clearInterval(steps); w.remove(); }, 9200);
    unlock('logo');
  }

  /* ==========================================================
     3) Escribir "agua" → Modo submarino
     ========================================================== */
  const SUB_SVG = `<svg viewBox="0 0 200 110" aria-hidden="true">
    <rect x="96" y="6" width="8" height="26" rx="3" fill="#f59e0b"/><rect x="96" y="6" width="26" height="8" rx="3" fill="#f59e0b"/>
    <path d="M70 34h50a10 10 0 0 1 10 10v6H60v-6a10 10 0 0 1 10-10z" fill="#fbbf24"/>
    <ellipse cx="100" cy="68" rx="82" ry="30" fill="url(#gGold)"/>
    <ellipse cx="100" cy="60" rx="70" ry="12" fill="#fff" opacity=".18"/>
    <circle cx="70" cy="68" r="9" fill="#0b3350" stroke="#fde68a" stroke-width="3"/><circle cx="100" cy="68" r="9" fill="#0b3350" stroke="#fde68a" stroke-width="3"/><circle cx="130" cy="68" r="9" fill="#0b3350" stroke="#fde68a" stroke-width="3"/>
    <circle cx="67" cy="65" r="3" fill="#a5f3fc"/><circle cx="97" cy="65" r="3" fill="#a5f3fc"/><circle cx="127" cy="65" r="3" fill="#a5f3fc"/>
    <path d="M18 60l-14-10v36l14-10z" fill="#d97706"/><circle cx="186" cy="68" r="5" fill="#fef3c7"/>
  </svg>`;
  const FISH = (c1, c2) => `<svg viewBox="0 0 60 34" aria-hidden="true"><path d="M44 17 58 5v24z" fill="${c2}"/><ellipse cx="26" cy="17" rx="22" ry="13" fill="${c1}"/><path d="M18 6c4 5 4 17 0 22" stroke="${c2}" stroke-width="2.5" fill="none" opacity=".6"/><circle cx="12" cy="14" r="3" fill="#fff"/><circle cx="11.4" cy="14" r="1.6" fill="#0b1b2b"/></svg>`;
  function submarine() {
    if (document.body.classList.contains('submarine')) return;
    document.body.classList.add('submarine');
    fx().bubbles(11000); snd.whoosh();
    const deep = document.createElement('div'); deep.className = 'deep-sea'; deep.setAttribute('aria-hidden', 'true');
    deep.innerHTML = '<i class="ds-rays"></i><i class="ds-caustics"></i>' +
      [['#fbbf24', '#f97316'], ['#f472b6', '#be185d'], ['#34d399', '#047857'], ['#60a5fa', '#1d4ed8'], ['#fde68a', '#d97706'], ['#c084fc', '#7e22ce']].map(([a, b], i) =>
        `<span class="fish ${i % 2 ? 'rev' : ''}" style="top:${rnd(12, 86).toFixed(0)}vh;--sd:${rnd(7, 11).toFixed(1)}s;--dl:${rnd(0, 2.5).toFixed(1)}s;--sz:${rnd(34, 64).toFixed(0)}px">${FISH(a, b)}</span>`).join('') +
      '<div class="depth-hud"><small>Profundidad</small><b>0 m</b></div>';
    document.body.appendChild(deep);
    const s = document.createElement('div'); s.className = 'sub'; s.innerHTML = SUB_SVG;
    document.body.appendChild(s);
    const hud = deep.querySelector('.depth-hud b'); const t0 = performance.now();
    const depth = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / 9000);
      hud.textContent = k >= 1 ? '20,000 leguas' : `${Math.round(k * k * 11000).toLocaleString('es-MX')} m`;
    }, 120);
    let n = 0;
    const ping = setInterval(() => {
      if (++n > 4) { clearInterval(ping); return; }
      const r = s.getBoundingClientRect();
      const p = document.createElement('div'); p.className = 'sonar';
      p.style.left = `${r.left + r.width * .9}px`; p.style.top = `${r.top + r.height * .6}px`;
      document.body.appendChild(p); snd.sonar();
      setTimeout(() => p.remove(), 2100);
    }, 2200);
    AC.ui.toast('🐠 Modo submarino activado. ¡Inmersión!');
    setTimeout(() => { deep.classList.add('out'); }, 10200);
    setTimeout(() => { clearInterval(depth); document.body.classList.remove('submarine'); s.remove(); deep.remove(); }, 11000);
    unlock('agua');
  }

  /* ==========================================================
     4) Escribir "cero" → Por el desagüe
     ========================================================== */
  function drain() {
    const target = !$('#app').classList.contains('hidden') ? $('#app .main') : $('#login .login-side');
    if (!target || target.classList.contains('draining')) return;
    const v = document.createElement('div'); v.className = 'vortex'; v.innerHTML = '<i></i><i></i><i></i><b></b>'; document.body.appendChild(v);
    target.classList.add('draining'); snd.gurgle();
    setTimeout(() => { target.classList.remove('draining'); v.remove(); AC.ui.toast('🌀 Gota Cero… pero no tanto. ¡Todo regresó a su lugar!'); }, 3300);
    unlock('cero');
  }

  /* ==========================================================
     5) Escribir "fuga" → Tapa las fugas a tiempo
     ========================================================== */
  const DROP_SVG = '<svg viewBox="0 0 26 36"><path d="M13 1C19 10 25 16 25 23a12 12 0 0 1-24 0C1 16 7 10 13 1z" fill="url(#gOrb)"/><ellipse cx="9" cy="20" rx="2.5" ry="5" fill="#fff" opacity=".7"/></svg>';
  let leakGame = null;
  function leaks() {
    if (leakGame) return;
    const N = 7; let fixedN = 0;
    const layer = document.createElement('div'); layer.className = 'egg-layer';
    const hud = document.createElement('div'); hud.className = 'leak-hud';
    hud.innerHTML = `<span class="lh-txt"></span><div class="lh-time"><i></i></div>`;
    const setHud = () => { hud.querySelector('.lh-txt').innerHTML = `🔧 <b>${fixedN}/${N}</b> fugas tapadas · ¡haz clic en las gotas!`; };
    setHud();
    for (let i = 0; i < N; i++) {
      const x = 6 + (88 / (N - 1)) * i + rnd(-3, 3);
      const src = document.createElement('div'); src.className = 'leak-src'; src.style.left = `calc(${x}vw - 3px)`; src.innerHTML = '<i></i>';
      const d = document.createElement('button'); d.type = 'button'; d.className = 'leak-drop'; d.setAttribute('aria-label', 'Tapar fuga');
      d.style.left = `calc(${x}vw - 14px)`; d.style.setProperty('--d', `${rnd(1.8, 3.2).toFixed(2)}s`); d.style.setProperty('--del', `${rnd(0, 1.5).toFixed(2)}s`);
      d.innerHTML = DROP_SVG;
      d.addEventListener('click', (e) => {
        if (d.classList.contains('fixed')) return;
        d.classList.add('fixed'); src.classList.add('fixed');
        fixedN++; setHud(); snd.fix();
        fx().splash(e.clientX, e.clientY, 12, { max: 7 });
        const w = document.createElement('div'); w.className = 'wrench-pop'; w.textContent = '🔧';
        w.style.left = `${e.clientX - 13}px`; w.style.top = `${e.clientY - 13}px`;
        document.body.appendChild(w); setTimeout(() => w.remove(), 820);
        if (fixedN === N) end(true);
      });
      layer.append(src, d);
    }
    document.body.append(layer, hud);
    const timer = setTimeout(() => end(false), 25000);
    function end(win) {
      clearTimeout(timer);
      hud.classList.add(win ? 'win' : 'lose');
      hud.querySelector('.lh-txt').innerHTML = win ? '🏅 ¡Todas las fugas tapadas! Ahorraste ~240 litros imaginarios.' : '💧 Se escaparon las fugas… escribe "fuga" para intentarlo otra vez.';
      if (win) { unlock('fuga'); if (fx().confetti) fx().confetti(innerWidth / 2, innerHeight, 120); } else snd.sad();
      setTimeout(() => { layer.remove(); hud.remove(); leakGame = null; }, 2600);
    }
    leakGame = { layer };
    AC.ui.toast('🚨 ¡Se reventaron 7 tuberías! Tápalas en menos de 25 segundos.', 'warn');
  }

  /* ==========================================================
     6) Gotita (la mascota del Dashboard) platica contigo
     ========================================================== */
  const FACTS = [
    'Una llave que gotea puede desperdiciar <b>más de 30 litros al día</b>. ¡Repórtala en “Reportar Fuga”!',
    'Solo cerca del <b>2.5%</b> del agua del planeta es dulce, y la mayor parte está congelada en glaciares.',
    '¿Qué le dijo una gota a otra? <b>¡Nos vemos en el mar!</b> 🌊',
    'Un sanitario con fuga puede perder <b>cientos de litros al día</b> sin hacer ruido.',
    'Regar al atardecer reduce la evaporación. Las plantas y yo te lo agradecemos 🌱',
    'Me llamo <b>Gotita</b> y mi meta es <b>cero desperdicio</b>. Por eso esto se llama Gota Cero 😉',
    'Soy 100% agua. Bueno… agua y <b>un poquito de actitud</b>.',
    'Cerrar la llave mientras te enjabonas las manos ahorra varios litros cada vez. ¡Se nota al mes!',
    'Psst… dicen que si escribes cierta palabra de cuatro letras pasan cosas raras. 🤫'
  ];
  let mascotTalks = 0;
  function say(el, html) {
    document.querySelectorAll('.bubble-say').forEach((b) => b.remove());
    const r = el.getBoundingClientRect();
    const b = document.createElement('div'); b.className = 'bubble-say'; b.innerHTML = html;
    document.body.appendChild(b);
    const bw = b.offsetWidth, bh = b.offsetHeight;
    b.style.left = `${Math.max(10, Math.min(window.innerWidth - bw - 10, r.left - bw * .55))}px`;
    b.style.top = `${Math.max(10, r.top - bh - 6)}px`;
    setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 320); }, 5200);
  }
  function mascotClick(el) {
    el.classList.remove('spin'); void el.getBoundingClientRect(); el.classList.add('spin');
    setTimeout(() => el.classList.remove('spin'), 1000);
    snd.bloop();
    const c = center(el); fx().splash(c.x, c.r.top + 20, 10, { max: 6 });
    say(el, FACTS[mascotTalks % FACTS.length]);
    if (++mascotTalks >= 3) unlock('mascota');
  }

  /* ==========================================================
     7) La gota gigante del inicio de sesión
     ========================================================== */
  let dropClicks = 0;
  function dropClick(el) {
    el.classList.remove('splat'); void el.getBoundingClientRect(); el.classList.add('splat');
    const c = center(el);
    snd.splash(); fx().splash(c.x, c.y + 20, 22 + dropClicks * 6, { max: 9 + dropClicks, size: 6 });
    if (++dropClicks === 5) {
      fx().ripple(c.x, c.y, { max: 260, rings: 4, dur: 1600, top: true });
      if (fx().sparks) fx().sparks(c.x, c.y, 40, { kind: 'dot', colors: ['#a5f3fc', '#67e8f9', '#fff'], min: 4, max: 11, g: .2 });
      unlock('salpicon');
    }
  }

  /* ==========================================================
     8) Escribir "arcoiris"
     ========================================================== */
  function rainbow() {
    if (document.body.classList.contains('rainbow')) return;
    document.body.classList.add('rainbow'); snd.chime();
    const arc = document.createElement('div'); arc.className = 'rainbow-arc'; arc.setAttribute('aria-hidden', 'true');
    arc.innerHTML = `<svg viewBox="0 0 1000 520" preserveAspectRatio="xMidYMax meet">${['#ef4444', '#f97316', '#facc15', '#22c55e', '#22d3ee', '#3b82f6', '#a855f7'].map((c, i) =>
      `<path d="M${60 + i * 22} 520 A${440 - i * 22} ${440 - i * 22} 0 0 1 ${940 - i * 22} 520" stroke="${c}" style="--i:${i}"/>`).join('')}</svg>
      <i class="cloud c1"></i><i class="cloud c2"></i>`;
    document.body.appendChild(arc);
    const F = fx();
    if (F.sparks) [1300, 2100, 2900].forEach((ms) => setTimeout(() => F.sparks(rnd(innerWidth * .25, innerWidth * .75), innerHeight * rnd(.3, .5), 26,
      { colors: ['#fde68a', '#f472b6', '#67e8f9', '#86efac', '#c4b5fd'], g: .05, min: 1.5, max: 5 }), ms));
    setTimeout(() => arc.classList.add('out'), 5600);
    setTimeout(() => { document.body.classList.remove('rainbow'); arc.remove(); }, 6500);
    unlock('arcoiris');
  }

  /* ==========================================================
     9) Búho nocturno (entrar entre 00:00 y 04:59)
     ========================================================== */
  function owl() {
    const n = document.createElement('div'); n.className = 'night-sky'; n.setAttribute('aria-hidden', 'true');
    n.innerHTML = Array.from({ length: 60 }, () => `<i style="left:${rnd(0, 100).toFixed(1)}%;top:${rnd(0, 70).toFixed(1)}%;--tw:${rnd(1, 3).toFixed(1)}s;--s:${rnd(1, 3).toFixed(1)}px"></i>`).join('') +
      '<b class="moon"></b><span class="owl">🦉</span>';
    document.body.appendChild(n); snd.hoot();
    AC.ui.toast('🦉 ¿Desvelado? Recuerda: hasta el agua necesita descansar.');
    setTimeout(() => n.classList.add('out'), 4200);
    setTimeout(() => n.remove(), 5200);
  }

  function onLogin() {
    const h = new Date().getHours();
    if (h < 5 && unlock('buho')) setTimeout(owl, 1200);
  }

  /* ==========================================================
     Teclado: código Konami y palabras secretas
     ========================================================== */
  const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  let kpos = 0, buf = '';
  const WORDS = { agua: submarine, cero: drain, fuga: leaks, arcoiris: rainbow };
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = (e.key || '').toLowerCase();
    kpos = k === KONAMI[kpos] ? kpos + 1 : (k === KONAMI[0] ? 1 : 0);
    if (kpos === KONAMI.length) { kpos = 0; storm(); return; }
    if (k.length === 1 && /[a-zñ]/.test(k)) {
      buf = (buf + k).slice(-12);
      for (const w of Object.keys(WORDS)) if (buf.endsWith(w)) { buf = ''; WORDS[w](); break; }
    }
  });

  /* Clics en elementos especiales */
  document.addEventListener('click', (e) => {
    const t = e.target.closest ? e.target : null; if (!t) return;
    const logo = t.closest('#brandLogo'); if (logo) { logoClick(logo); return; }
    const m = t.closest('.mascot-card .mascot'); if (m) { mascotClick(m); return; }
    const d = t.closest('#drop3d'); if (d) dropClick(d);
  });

  /* Mensaje para curiosos que abren la consola */
  try {
    console.log('%c💧 Gota Cero', 'font: 800 28px Sora, sans-serif; color: #22d3ee; text-shadow: 0 0 12px #22d3ee;');
    console.log('%c¿Buscando secretos en la consola? Hay ' + TOTAL + ' escondidos en la interfaz. Pista: los clásicos nunca mueren (↑ ↑ ↓ ↓ …).', 'color:#8eb2c2; font-size:12px');
  } catch (e) { /* sin consola */ }

  AC.eggs = {
    unlock, onLogin, found: () => found.slice(), total: TOTAL,
    /** Bloque para el menú del usuario. */
    menuHtml() {
      const n = found.length;
      const slots = Object.keys(EGGS).map((k) => (found.includes(k)
        ? `<span class="egg-slot on" title="${EGGS[k].name}">${EGGS[k].icon}</span>`
        : '<span class="egg-slot" title="Secreto sin descubrir">?</span>')).join('');
      const hint = n === 0 ? 'Hay secretos escondidos en Gota Cero… ¿los encontrarás?'
        : n === TOTAL ? '¡Eres Maestro del Agua! 🏆' : `Te faltan ${TOTAL - n}. Sigue explorando…`;
      return `<div class="egg-meter ${n === TOTAL ? 'done' : ''}" title="Secretos encontrados"><div class="em-head">🥚 Gotas doradas <b>${n}/${TOTAL}</b></div>
        <div class="bar"><i style="width:${Math.round(n / TOTAL * 100)}%"></i></div><div class="egg-slots">${slots}</div><small>${hint}</small></div>`;
    }
  };
})(window.AC);
