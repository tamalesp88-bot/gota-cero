/* ==========================================================
   Íconos e ilustraciones SVG (sin dependencias externas)
   Espacio de nombres global: window.AC
   ========================================================== */
window.AC = window.AC || {};

(function (AC) {
  'use strict';

  const S = (d) => `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
  const F = (d) => `<g fill="currentColor">${d}</g>`;

  const PATHS = {
    home: F('<path d="M3 11.5 12 3.5l9 8V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
    drop: F('<path d="M12 2.5c3.5 4.4 6 7.7 6 11a6 6 0 0 1-12 0c0-3.3 2.5-6.6 6-11z"/>'),
    alert: F('<path fill-rule="evenodd" d="M12 3 2.5 20h19L12 3zm-1 6h2v6h-2zm0 8h2v2h-2z"/>'),
    bars: F('<rect x="3" y="12" width="4" height="9" rx="1"/><rect x="10" y="7" width="4" height="14" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/>'),
    gear: S('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    logout: S('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'),
    calendar: S('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    user: S('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    users: S('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'),
    clipboard: S('<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 12h6M9 16h6"/>'),
    tank: S('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M5 9h14M9 2h6M8 15c1.3-1 2.7-1 4 0s2.7 1 4 0"/>'),
    leaf: S('<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6C9.5 14.6 12 14 13 12"/>'),
    bell: S('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
    camera: S('<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>'),
    send: S('<path d="m22 2-11 11M22 2l-7 20-4-9-9-4z"/>'),
    x: S('<path d="M18 6 6 18M6 6l12 12"/>'),
    save: S('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),
    refresh: S('<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>'),
    truck: S('<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>'),
    wrench: S('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>'),
    target: S('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>'),
    plus: S('<path d="M12 5v14M5 12h14"/>'),
    edit: S('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    trash: S('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>'),
    download: S('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
    upload: S('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>'),
    print: S('<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>'),
    check: S('<path d="M20 6 9 17l-5-5"/>'),
    menu: S('<path d="M3 12h18M3 6h18M3 18h18"/>'),
    eye: S('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),
    arrow: S('<path d="M5 12h14M12 5l7 7-7 7"/>'),
    search: S('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    heart: S('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>'),
    clock: S('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
    info: S('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'),
    chevron: S('<path d="m6 9 6 6 6-6"/>'),
    shield: S('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>'),
    list: S('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    gauge: S('<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0z"/><path d="M12 6v1M6.3 8.3l.7.7M17.7 8.3l-.7.7M5 14h1M18 14h1"/>'),
    pdf: S('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h1.5a1.5 1.5 0 0 1 0 3H8v-3zm0 3v2M13 13v5h1a2.5 2.5 0 0 0 0-5zM18 13h-2v5M16 15.5h1.5"/>'),
    balance: S('<path d="M12 3v18M5 21h14M6 7h12M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/>'),
    flame: S('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.4 1.3 1.4 2.4 2.5 2.8z"/>'),
    grid: S('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    mail: S('<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>'),
    lock: S('<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4"/>'),
    eyeOff: S('<path d="M17.9 17.9A10.4 10.4 0 0 1 12 20c-7 0-11-8-11-8a19.6 19.6 0 0 1 5.1-5.9M9.9 4.2A9.4 9.4 0 0 1 12 4c7 0 11 8 11 8a19.7 19.7 0 0 1-2.2 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2"/><path d="m1 1 22 22"/>'),
    sparkle: F('<path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>'),
    toilet: S('<path d="M7 3h6v7H7z"/><path d="M4 10h14a0 0 0 0 1 0 0 6 6 0 0 1-6 6H10a6 6 0 0 1-6-6z"/><path d="M9 16l-1 5h8l-1-5"/>'),
    monitor: S('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
    flask: S('<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>'),
    book: S('<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>'),
    door: S('<path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17"/><path d="M3 21h18"/><circle cx="15" cy="12" r="1"/>'),
    building: S('<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/>'),
    pin: S('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    tree: F('<path d="M12 2 7 9h3l-4 6h4l-4 5h12l-4-5h4l-4-6h3z"/><rect x="11" y="20" width="2" height="2.5"/>'),
    swap: S('<path d="M4 8h13l-3.5-3.5"/><path d="M20 16H7l3.5 3.5"/>'),
    wave: S('<path d="M2 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>')
  };

  /** Devuelve un <svg> inline con el ícono pedido. */
  AC.icon = function (name, size) {
    const s = size || 20;
    return `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" focusable="false">${PATHS[name] || ''}</svg>`;
  };

  /* ---------- Ilustraciones ---------- */
  const art = {};

  // Logo: gota de cristal con un "cero" de luz y nivel de agua
  art.logo = (w, h) => `
  <svg class="brand-logo" viewBox="0 0 64 72" width="${w || 62}" height="${h || 70}" aria-hidden="true">
    <path d="M32 3C45 20 57 33 57 47a25 25 0 0 1-50 0C7 33 19 20 32 3z" fill="url(#gOrb)"/>
    <path d="M9.5 50c7-4 14 4 22.5 0s15.5-4 22.5 0A25 25 0 0 1 9.5 50z" fill="#0b3aa6" opacity=".45"/>
    <path d="M32 3C45 20 57 33 57 47a25 25 0 0 1-50 0C7 33 19 20 32 3z" fill="none" stroke="url(#gRim)" stroke-width="1.6"/>
    <ellipse cx="32" cy="46" rx="10.5" ry="12.5" fill="none" stroke="#fff" stroke-width="4.2"/>
    <ellipse cx="32" cy="46" rx="10.5" ry="12.5" fill="none" stroke="#a5f3fc" stroke-width="1.2" opacity=".9"/>
    <ellipse cx="21" cy="29" rx="3.6" ry="8" transform="rotate(25 21 29)" fill="#fff" opacity=".7"/>
    <circle cx="17.5" cy="44" r="2" fill="#fff" opacity=".75"/>
  </svg>`;

  // Mascota: gota sonriente con hoja
  art.mascot = () => `
  <svg class="mascot" viewBox="0 0 140 160" aria-hidden="true">
    <path d="M62 6C90 40 112 66 112 96a50 50 0 0 1-100 0C12 66 34 40 62 6z" fill="url(#gDrop)" stroke="#0a62b8" stroke-width="3"/>
    <path d="M30 88c0-14 8-30 18-44" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"/>
    <circle cx="46" cy="98" r="6.5" fill="#05202f"/><circle cx="48" cy="96" r="2" fill="#fff"/>
    <path d="M70 98c3-6 11-6 14 0" fill="none" stroke="#05202f" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="34" cy="112" rx="8" ry="5" fill="#86f1e6" opacity=".85"/>
    <ellipse cx="90" cy="112" rx="8" ry="5" fill="#86f1e6" opacity=".85"/>
    <path d="M52 114c6 10 18 10 24 0z" fill="#05202f"/>
    <path d="M57 119c3 3 9 3 12 0" fill="none" stroke="#ff8fa0" stroke-width="3" stroke-linecap="round"/>
    <g transform="translate(92 100) rotate(18)">
      <path d="M0 40C-8 18 4 2 30 -6c8 22 0 40-30 46z" fill="url(#gLeaf)" stroke="#0e7d4b" stroke-width="2.5"/>
      <path d="M2 36C10 24 18 12 26 -2" fill="none" stroke="#0e7d4b" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    </g>
  </svg>`;

  // Llave de agua con gota y hojas
  art.faucet = () => `
  <svg class="art" viewBox="0 0 240 230" aria-hidden="true">
    <path d="M10 215c40-24 70-22 120-4s90 4 110-14v32H10z" fill="url(#gWave)" opacity=".35"/>
    <rect x="96" y="12" width="12" height="38" rx="4" fill="url(#gMetal)"/>
    <rect x="70" y="8" width="64" height="12" rx="6" fill="url(#gMetal)"/>
    <rect x="80" y="48" width="44" height="26" rx="6" fill="url(#gMetal)"/>
    <path d="M122 56h74a34 34 0 0 1 34 34v18h-34V92a8 8 0 0 0-8-8h-66z" fill="url(#gMetal)"/>
    <rect x="196" y="104" width="36" height="22" rx="5" fill="#3f6178"/>
    <rect x="200" y="118" width="28" height="9" rx="3" fill="#2c4a5e"/>
    <path d="M214 140c9 11 15 20 15 28a15 15 0 0 1-30 0c0-8 6-17 15-28z" fill="url(#gDrop)" stroke="#0a62b8" stroke-width="2"/>
    <ellipse cx="208" cy="166" rx="3" ry="6" fill="#fff" opacity=".6"/>
    <g transform="translate(18 150) rotate(-18)"><path d="M0 50C-10 22 6 4 36 -6c10 26 0 46-36 56z" fill="url(#gLeaf)" stroke="#0e7d4b" stroke-width="2.5"/></g>
    <g transform="translate(70 178) rotate(20) scale(.8)"><path d="M0 50C-10 22 6 4 36 -6c10 26 0 46-36 56z" fill="url(#gLeaf)" stroke="#0e7d4b" stroke-width="2.5"/></g>
  </svg>`;

  // Gota con alerta (fugas)
  art.warnDrop = () => `
  <svg class="art" viewBox="0 0 240 230" aria-hidden="true">
    <path d="M0 200c40-14 70-10 110 6s90 8 130-12v36H0z" fill="url(#gWave)" opacity=".4"/>
    <path d="M10 214c50-18 80-8 120 4s80 2 110-12v26H10z" fill="url(#gDark)" opacity=".75"/>
    <path d="M100 18c34 42 62 76 62 112a62 62 0 0 1-124 0c0-36 28-70 62-112z" fill="url(#gDrop)" stroke="#0a62b8" stroke-width="3"/>
    <path d="M62 120c0-22 10-42 24-60" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".5"/>
    <g transform="translate(138 118)">
      <path d="M30 4 4 50h52z" fill="url(#gWarn)" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <rect x="27" y="20" width="6" height="16" rx="3" fill="#fff"/><circle cx="30" cy="42" r="3.6" fill="#fff"/>
    </g>
    <g transform="translate(176 150) rotate(30) scale(.9)"><path d="M0 50C-10 22 6 4 36 -6c10 26 0 46-36 56z" fill="url(#gLeaf)" stroke="#0e7d4b" stroke-width="2.5"/></g>
  </svg>`;

  // Salpicadura / ondas decorativas para tarjetas
  art.splash = () => `
  <svg class="splash" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 40c30-16 50-8 80 4s70 6 120-14v30H0z" fill="url(#gWave)" opacity=".55"/>
    <path d="M0 50c40-12 70-2 100 0s60 4 100-6v16H0z" fill="url(#gAqua)"/>
  </svg>`;

  AC.art = art;
})(window.AC);
