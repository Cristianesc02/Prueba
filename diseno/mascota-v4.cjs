// Diseño v4: 4 personajes nuevos (no robots, no animales, no objetos) + cuarto completo + animaciones.
// Genera una página animada y graba un video corto con Playwright.
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2];
const CIAN = '#7cf7ff';

const grad = (id, a, b, c, cx = '.34', cy = '.28') => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r=".92"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
const DEFS = `<defs>
  <linearGradient id="visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17243f"/><stop offset="1" stop-color="#050913"/></linearGradient>
  <linearGradient id="reflejo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="halo" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="20"/></filter>
  <filter id="sombra" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="suave" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000" flood-opacity=".35"/></filter>
  ${grad('traje', '#ffffff', '#eef2f8', '#a9b5c9')}${grad('naranja', '#ffc7a6', '#ff8a4c', '#d45a1f')}
  <radialGradient id="burbuja" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".5" stop-color="#bfe9ff" stop-opacity=".12"/><stop offset="1" stop-color="#7cc8ff" stop-opacity=".35"/></radialGradient>
  ${grad('pelo', '#e6c9ff', '#b48cff', '#7a52d6')}${grad('cuerno', '#fff4d6', '#ffd36e', '#e0a238')}
  ${grad('fantasma', '#ffffff', '#eaf2ff', '#b6c4ea')}
  ${grad('alien', '#d8ffcf', '#8fe38a', '#4fae5a')}${grad('platillo', '#f4f7fb', '#b9c4d6', '#6f7d96')}
  <linearGradient id="rayo-ovni" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9fdff" stop-opacity=".55"/><stop offset="1" stop-color="${CIAN}" stop-opacity=".05"/></linearGradient>
  <linearGradient id="pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#232445"/><stop offset="1" stop-color="#383262"/></linearGradient>
  <linearGradient id="zocalo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2952"/><stop offset="1" stop-color="#252046"/></linearGradient>
  <linearGradient id="piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a06a46"/><stop offset="1" stop-color="#583622"/></linearGradient>
  <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0f33"/><stop offset="1" stop-color="#3a2a72"/></linearGradient>
  <linearGradient id="madera" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c58a5c"/><stop offset="1" stop-color="#8a5a3c"/></linearGradient>
  <linearGradient id="pantalla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10223a"/><stop offset="1" stop-color="#0a1426"/></linearGradient>
  <radialGradient id="luz-lampara" cx=".5" cy=".1" r=".9"><stop offset="0" stop-color="#ffd58a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient>
  <radialGradient id="tapete" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb3c9" stop-opacity=".45"/><stop offset=".7" stop-color="#9d86ff" stop-opacity=".3"/><stop offset="1" stop-color="#9d86ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="vineta" cx=".5" cy=".5" r=".78"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <linearGradient id="haz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9dcff" stop-opacity=".14"/><stop offset="1" stop-color="#c9dcff" stop-opacity="0"/></linearGradient>
</defs>`;

// Carita de Troco (con parpadeo animado)
const carita = (s = 1, feliz = false) => {
  const ojo = (x) =>
    feliz
      ? `<path d="M${x - 15 * s} ${5 * s} Q${x} ${-15 * s} ${x + 15 * s} ${5 * s}" stroke="${CIAN}" stroke-width="${7 * s}" fill="none" stroke-linecap="round"/>`
      : `<g class="parpadea" style="transform-origin:${x}px 0"><rect x="${x - 12 * s}" y="${-21 * s}" width="${24 * s}" height="${38 * s}" rx="${12 * s}" fill="${CIAN}"/><circle cx="${x + 5 * s}" cy="${-11 * s}" r="${4.5 * s}" fill="#fff"/></g>`;
  return `<g filter="url(#glow)">${ojo(-34 * s)}${ojo(34 * s)}<path d="M${-12 * s} ${24 * s} Q0 ${36 * s} ${12 * s} ${24 * s}" stroke="${CIAN}" stroke-width="${5 * s}" fill="none" stroke-linecap="round"/></g>`;
};
const cachetes = (dx, y, s = 1) => `<ellipse cx="${-dx}" cy="${y}" rx="${16 * s}" ry="${8 * s}" fill="#ff8fb1" opacity=".6"/><ellipse cx="${dx}" cy="${y}" rx="${16 * s}" ry="${8 * s}" fill="#ff8fb1" opacity=".6"/>`;
const visor = (w, h, y = 0) => `<rect x="${-w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h * 0.46}" fill="url(#visor)"/><rect x="${-w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h * 0.46}" fill="url(#reflejo)"/>`;
const sombraPiso = (y, rx, cls = '') => `<g class="${cls}"><ellipse cx="0" cy="${y}" rx="${rx}" ry="${rx * 0.16}" fill="#000" opacity=".5" filter="url(#sombra)"/><ellipse cx="0" cy="${y}" rx="${rx * 0.5}" ry="${rx * 0.07}" fill="#000" opacity=".4"/></g>`;

// ---------- 1 · Astro: mini astronauta con casco de burbuja ----------
const astro = () => `
  ${sombraPiso(164, 118)}
  <g class="rebota">
    <rect x="-112" y="-40" width="224" height="150" rx="40" fill="#c9d3e3"/><rect x="-104" y="-30" width="208" height="128" rx="34" fill="url(#traje)"/>
    <circle cx="96" cy="-22" r="10" fill="#ff5f5f" class="titila"/>
    <rect x="-70" y="88" width="56" height="70" rx="24" fill="url(#traje)"/><rect x="14" y="88" width="56" height="70" rx="24" fill="url(#traje)"/>
    <path d="M-80 160 a40 20 0 0 1 80 0 Z" fill="url(#naranja)"/><path d="M0 160 a40 20 0 0 1 80 0 Z" fill="url(#naranja)"/>
    <rect x="-86" y="-34" width="172" height="140" rx="62" fill="url(#traje)"/>
    <path d="M-86 40 H86" stroke="#ff8a4c" stroke-width="10"/><rect x="-26" y="10" width="52" height="38" rx="9" fill="#1f2b44"/>
    <circle cx="-12" cy="22" r="5" fill="#ff5f5f"/><circle cx="4" cy="22" r="5" fill="#ffd36e"/><circle cx="-12" cy="36" r="5" fill="${CIAN}"/><circle cx="4" cy="36" r="5" fill="#6be675"/><rect x="14" y="16" width="6" height="26" rx="3" fill="#9fb0c6"/>
    <path d="M-82 0 Q-128 30 -120 82" stroke="#a9b5c9" stroke-width="36" stroke-linecap="round" fill="none"/><path d="M-82 0 Q-128 30 -120 82" stroke="url(#traje)" stroke-width="29" stroke-linecap="round" fill="none"/><circle cx="-120" cy="88" r="22" fill="url(#naranja)"/>
    <g transform="translate(0 -128)">
      <ellipse cx="0" cy="118" rx="104" ry="26" fill="url(#naranja)"/><ellipse cx="0" cy="112" rx="96" ry="14" fill="#ffc7a6" opacity=".6"/>
      <circle r="132" fill="url(#traje)"/>
      ${visor(196, 140, 4)}<g transform="translate(0 0)">${carita(0.95)}</g>${cachetes(78, 52, 0.9)}
      <circle r="150" fill="url(#burbuja)"/><circle r="150" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="4"/>
      <ellipse cx="-70" cy="-92" rx="44" ry="18" fill="#fff" opacity=".7" transform="rotate(-30 -70 -92)"/><circle cx="-112" cy="-40" r="7" fill="#fff" opacity=".8"/>
    </g>
    <g class="saluda"><path d="M82 0 Q170 10 196 -96" stroke="#a9b5c9" stroke-width="36" stroke-linecap="round" fill="none"/><path d="M82 0 Q170 10 196 -96" stroke="url(#traje)" stroke-width="29" stroke-linecap="round" fill="none"/><circle cx="198" cy="-106" r="23" fill="url(#naranja)"/><circle cx="191" cy="-113" r="6" fill="#fff" opacity=".5"/></g>
  </g>`;

// ---------- 2 · Peluchín: monstruito peludo ----------
const pelo = (r, n, tam) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return `<circle cx="${Math.cos(a) * r}" cy="${Math.sin(a) * r * 0.95}" r="${tam}" fill="url(#pelo)"/>`; }).join('');
const peluchin = () => `
  ${sombraPiso(178, 140, 'sombra-salto')}
  <g class="salta">
    <path d="M-70 -150 Q-96 -220 -60 -230 Q-40 -200 -42 -150 Z" fill="url(#cuerno)"/><path d="M70 -150 Q96 -220 60 -230 Q40 -200 42 -150 Z" fill="url(#cuerno)"/>
    <g class="pelaje">${pelo(150, 34, 34)}</g><circle r="156" fill="url(#pelo)"/>
    ${visor(210, 136, -8)}<g transform="translate(0 -12)">${carita(0.95)}</g>${cachetes(92, 62, 0.95)}
    <path d="M-12 74 l6 12 l6 -12 Z" fill="#fff"/>
    <ellipse cx="-74" cy="152" rx="44" ry="26" fill="url(#pelo)"/><ellipse cx="74" cy="152" rx="44" ry="26" fill="url(#pelo)"/>
    <ellipse cx="-150" cy="40" rx="30" ry="40" fill="url(#pelo)" class="brazo-i"/><ellipse cx="150" cy="40" rx="30" ry="40" fill="url(#pelo)" class="brazo-d"/>
  </g>`;

// ---------- 3 · Fantasmita ----------
const fantasmita = () => `
  ${sombraPiso(200, 90, 'sombra-flota')}
  <g class="flota">
    <circle r="190" fill="#c8d8ff" opacity=".25" filter="url(#halo)"/>
    <path class="cola" d="M-140 0 C-140 -190 140 -190 140 0 L140 140 Q115 175 90 140 Q65 105 40 140 Q15 175 -10 140 Q-35 105 -60 140 Q-85 175 -110 140 Q-130 120 -140 140 Z" fill="url(#fantasma)" opacity=".95"/>
    <ellipse cx="-60" cy="-120" rx="44" ry="16" fill="#fff" opacity=".9" transform="rotate(-24 -60 -120)"/>
    ${visor(196, 124, -26)}<g transform="translate(0 -30)">${carita(0.9)}</g>${cachetes(86, 22, 0.9)}
    <ellipse cx="-150" cy="10" rx="22" ry="30" fill="url(#fantasma)" class="brazo-i"/><ellipse cx="150" cy="10" rx="22" ry="30" fill="url(#fantasma)" class="brazo-d"/>
    <g transform="translate(40 -150) rotate(14)"><path d="M-50 20 L0 -80 L50 20 Z" fill="#6b5bd6"/><ellipse cy="20" rx="70" ry="14" fill="#5848c0"/><circle cx="-10" cy="-30" r="5" fill="#ffd36e"/><circle cx="14" cy="-6" r="4" fill="#ffd36e"/><circle cx="0" cy="-80" r="8" fill="#ffd36e" class="titila"/></g>
  </g>`;

// ---------- 4 · Aliencito en su platillito ----------
const aliencito = () => `
  ${sombraPiso(210, 150, 'sombra-flota')}
  <path class="rayo" d="M-90 90 L-150 210 L150 210 L90 90 Z" fill="url(#rayo-ovni)"/>
  <g class="flota">
    <g transform="translate(0 -60)">
      <line x1="-50" y1="-160" x2="-80" y2="-230" stroke="#4fae5a" stroke-width="8" stroke-linecap="round" class="antena"/><circle cx="-80" cy="-236" r="14" fill="#ffd36e" filter="url(#glow)" class="antena"/>
      <line x1="50" y1="-160" x2="80" y2="-230" stroke="#4fae5a" stroke-width="8" stroke-linecap="round" class="antena2"/><circle cx="80" cy="-236" r="14" fill="#ff8fb1" filter="url(#glow)" class="antena2"/>
      <ellipse cy="-60" rx="140" ry="120" fill="url(#alien)"/><ellipse cx="-60" cy="-140" rx="40" ry="14" fill="#fff" opacity=".6" transform="rotate(-20 -60 -140)"/>
      ${visor(200, 124, -54)}<g transform="translate(0 -58)">${carita(0.9)}</g>${cachetes(88, -6, 0.9)}
      <ellipse cx="-110" cy="40" rx="20" ry="16" fill="url(#alien)" class="brazo-i"/><ellipse cx="110" cy="40" rx="20" ry="16" fill="url(#alien)" class="brazo-d"/>
    </g>
    <path d="M-160 0 Q0 -80 160 0" fill="#bfe9ff" opacity=".35" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
    <ellipse cx="0" cy="20" rx="210" ry="52" fill="url(#platillo)"/><ellipse cx="0" cy="8" rx="190" ry="34" fill="#dfe6f0"/>
    <ellipse cx="0" cy="40" rx="120" ry="24" fill="#6f7d96"/>
    ${[-150, -90, -30, 30, 90, 150].map((x, i) => `<circle cx="${x}" cy="${32 - Math.abs(x) * 0.06}" r="9" fill="${['#ffd36e', CIAN, '#ff8fb1'][i % 3]}" class="luz-ovni" style="animation-delay:${i * 0.15}s" filter="url(#glow)"/>`).join('')}
  </g>`;

// ---------- El cuarto completo ----------
const bombillos = Array.from({ length: 22 }, (_, i) => {
  const x = 40 + i * 57;
  const y = 40 + Math.sin(i * 0.9) * 10 + (i % 2) * 6;
  return `<g><line x1="${x}" y1="${y - 16}" x2="${x}" y2="${y - 6}" stroke="#222" stroke-width="2"/><ellipse cx="${x}" cy="${y}" rx="7" ry="10" fill="${['#ffd36e', '#ff8fb1', CIAN, '#a99cff', '#6be675'][i % 5]}" class="bombillo" style="animation-delay:${(i * 0.37) % 2}s" filter="url(#glow)"/></g>`;
}).join('');
const cuarto = (personaje) => `
  <rect width="1280" height="800" fill="url(#pared)"/>
  <rect y="430" width="1280" height="170" fill="url(#zocalo)"/><rect y="428" width="1280" height="8" fill="#f1e6da" opacity=".7"/>
  ${Array.from({ length: 9 }, (_, i) => `<rect x="${30 + i * 140}" y="452" width="110" height="128" rx="8" fill="none" stroke="#ffffff10" stroke-width="3"/>`).join('')}
  <path d="M0 36 Q320 70 640 40 Q960 10 1280 44" stroke="#1d1a33" stroke-width="3" fill="none"/>${bombillos}
  <!-- ventana -->
  <g transform="translate(420 92)"><rect x="-12" y="-12" width="304" height="224" rx="22" fill="#6b4630"/><rect width="280" height="200" rx="14" fill="url(#cielo)"/>
    <circle cx="214" cy="54" r="26" fill="#fff4c2"/><circle cx="225" cy="47" r="22" fill="#3a2a72" opacity=".45"/>
    ${[[30, 36], [90, 70], [160, 26], [50, 120], [140, 110], [250, 120]].map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="2.4" fill="#fff" class="estrella" style="animation-delay:${i * 0.4}s"/>`).join('')}
    <line x1="40" y1="20" x2="100" y2="50" stroke="#fff" stroke-width="3" stroke-linecap="round" class="fugaz"/>
    <g fill="#1d1838">${[[0, 150], [56, 126], [112, 160], [168, 120], [224, 146]].map(([a, h]) => `<rect x="${a}" y="${h}" width="54" height="${200 - h}"/>`).join('')}</g>
    <g fill="#ffd36e">${[[14, 168], [72, 140], [130, 180], [184, 136], [240, 164]].map(([a, b], i) => `<rect x="${a}" y="${b}" width="7" height="9" class="ventanita" style="animation-delay:${i * 0.9}s"/>`).join('')}</g>
    <rect x="136" width="8" height="200" fill="#6b4630"/>
    <path d="M-30 -22 Q20 100 -8 236 L-58 236 L-58 -22 Z" fill="#d95f6a"/><path d="M310 -22 Q260 100 288 236 L338 236 L338 -22 Z" fill="#d95f6a"/></g>
  <path d="M430 300 L700 300 L820 800 L320 800 Z" fill="url(#haz)"/>
  <!-- reloj y cuadros -->
  <g transform="translate(110 130)"><circle r="44" fill="#f1e6da"/><circle r="36" fill="#fff"/><line x1="0" y1="0" x2="0" y2="-24" stroke="#333" stroke-width="5" stroke-linecap="round"/><line x1="0" y1="0" x2="18" y2="8" stroke="#e2611f" stroke-width="4" stroke-linecap="round" class="segundero"/><circle r="5" fill="#333"/></g>
  <g transform="translate(205 92)"><rect width="110" height="140" rx="8" fill="#f1e6da"/><rect x="10" y="10" width="90" height="120" fill="#ffd36e33"/><circle cx="55" cy="58" r="26" fill="#ff8fb1"/><path d="M20 120 L45 90 L65 108 L90 82 L90 120 Z" fill="#8f7bff"/></g>
  <!-- repisa -->
  <g transform="translate(780 100)"><rect y="80" width="230" height="14" rx="6" fill="url(#madera)"/>
    <rect x="16" y="22" width="22" height="58" rx="3" fill="#ff8fb1"/><rect x="42" y="32" width="18" height="48" rx="3" fill="${CIAN}"/><rect x="64" y="14" width="24" height="66" rx="3" fill="#ffd36e" transform="rotate(8 76 80)"/>
    <rect x="120" y="44" width="34" height="36" rx="6" fill="#e2734a"/><path d="M137 44 Q120 10 106 4 M137 44 Q142 0 160 -6 M137 44 Q152 18 176 18" stroke="#5fbf6b" stroke-width="8" fill="none" stroke-linecap="round" class="hojita"/>
    <circle cx="200" cy="64" r="16" fill="#ff8a4c"/><path d="M184 64 H216 M200 48 V80" stroke="#8a3410" stroke-width="2"/></g>
  <!-- aro -->
  <g transform="translate(1110 150)" filter="url(#suave)"><rect width="130" height="92" rx="12" fill="#fafafa"/><rect x="40" y="40" width="50" height="38" rx="4" fill="none" stroke="#e2611f" stroke-width="5"/>
    <ellipse cx="65" cy="108" rx="38" ry="8" fill="none" stroke="#e2611f" stroke-width="7"/><path d="M30 110 L42 160 L54 112 L65 162 L76 112 L88 160 L100 110" fill="none" stroke="#ffffffcc" stroke-width="3"/></g>
  <!-- piso -->
  <rect y="600" width="1280" height="200" fill="url(#piso)"/><rect y="596" width="1280" height="8" fill="#00000050"/>
  <g stroke="#00000030" stroke-width="2">${[624, 652, 684, 720, 762].map((y) => `<line x1="0" y1="${y}" x2="1280" y2="${y}"/>`).join('')}</g>
  <ellipse cx="560" cy="720" rx="360" ry="62" fill="url(#tapete)"/><ellipse cx="560" cy="720" rx="310" ry="48" fill="none" stroke="#ffffff30" stroke-width="3" stroke-dasharray="14 10"/>
  <!-- camita-casita -->
  <g transform="translate(150 470)" filter="url(#suave)"><path d="M-120 150 L-120 30 Q-120 -90 0 -90 Q120 -90 120 30 L120 150 Z" fill="#f2c27b"/>
    <path d="M-120 30 Q-120 -90 0 -90 Q120 -90 120 30" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="8"/>
    <path d="M-72 150 L-72 40 Q-72 -26 0 -26 Q72 -26 72 40 L72 150 Z" fill="#3a2a4d"/><ellipse cx="0" cy="140" rx="64" ry="18" fill="#ff8fb1"/>
    <rect x="-46" y="-78" width="92" height="26" rx="13" fill="#fff"/><text x="0" y="-60" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="16" fill="#e2611f">TROCO</text></g>
  <!-- matera -->
  <g transform="translate(330 560)"><path d="M-30 60 L-24 0 L24 0 L30 60 Z" fill="#e2734a"/><path d="M0 0 Q-30 -50 -50 -60 M0 0 Q0 -70 14 -90 M0 0 Q26 -40 52 -50" stroke="#5fbf6b" stroke-width="10" fill="none" stroke-linecap="round" class="hojita"/></g>
  <!-- mesita con computadorcito -->
  <g transform="translate(930 470)">
    <ellipse cx="0" cy="200" rx="200" ry="22" fill="#000" opacity=".35" filter="url(#sombra)"/>
    <rect x="-180" y="40" width="360" height="22" rx="8" fill="url(#madera)"/><rect x="-160" y="60" width="16" height="140" rx="6" fill="#8a5a3c"/><rect x="144" y="60" width="16" height="140" rx="6" fill="#8a5a3c"/>
    <rect x="-110" y="-120" width="190" height="130" rx="14" fill="#2a2f45"/><rect x="-100" y="-110" width="170" height="104" rx="8" fill="url(#pantalla)"/>
    <polyline class="grafica" points="-90,-30 -66,-44 -44,-38 -20,-66 6,-56 30,-84 56,-74" fill="none" stroke="${CIAN}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"/>
    ${[-86, -60, -34, -8, 18].map((x, i) => `<rect x="${x}" y="${-26 - (i % 3) * 8}" width="14" height="${20 + (i % 3) * 8}" fill="#8f7bff" opacity=".7" class="barra" style="animation-delay:${i * 0.2}s"/>`).join('')}
    <rect x="-86" y="-100" width="40" height="6" rx="3" fill="#ffd36e"/><rect x="52" y="-100" width="10" height="14" fill="${CIAN}" class="cursor"/>
    <rect x="-22" y="10" width="14" height="30" fill="#2a2f45"/><rect x="-60" y="34" width="90" height="8" rx="4" fill="#3a4060"/>
    <rect x="-100" y="22" width="120" height="14" rx="5" fill="#e6eaf2"/>
    <g transform="translate(120 10)"><rect x="-22" y="-10" width="44" height="40" rx="8" fill="#fff"/><path d="M22 0 q18 0 18 14 q0 14 -18 14" stroke="#fff" stroke-width="7" fill="none"/><ellipse cx="0" cy="-10" rx="20" ry="6" fill="#6b3519"/>
      <path class="vapor" d="M-8 -20 q-10 -14 0 -28 q10 -14 0 -28" stroke="#fff" stroke-opacity=".6" stroke-width="5" fill="none" stroke-linecap="round"/><path class="vapor v2" d="M8 -20 q-10 -14 0 -28 q10 -14 0 -28" stroke="#fff" stroke-opacity=".6" stroke-width="5" fill="none" stroke-linecap="round"/></g>
    <g transform="translate(-150 -10)"><rect x="-4" y="0" width="8" height="50" fill="#2c2840"/><path d="M-26 0 L26 0 L16 -34 L-16 -34 Z" fill="#ffcf7a"/><ellipse cx="0" cy="0" rx="26" ry="5" fill="#fff3c8"/><path d="M-60 0 L60 0 L140 170 L-140 170 Z" fill="url(#luz-lampara)"/></g>
  </g>
  <!-- balón -->
  <g transform="translate(760 742)" class="balon"><circle r="26" fill="#ff8a4c"/><path d="M-26 0 H26 M0 -26 V26 M-18 -18 Q-2 0 -18 18 M18 -18 Q2 0 18 18" stroke="#8a3410" stroke-width="3" fill="none"/><ellipse cx="-9" cy="-11" rx="7" ry="3.5" fill="#fff" opacity=".4"/></g>
  <g transform="translate(560 470)" class="personaje">${personaje}</g>
  <rect width="1280" height="800" fill="url(#vineta)" pointer-events="none"/>`;

const CSS = `
  body{margin:0;background:#000;overflow:hidden} svg{display:block}
  .parpadea{animation:parpadea 4s infinite} @keyframes parpadea{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
  .rebota{animation:rebota 2.4s ease-in-out infinite} @keyframes rebota{50%{transform:translateY(-8px) scale(1.01,.99)}}
  .saluda{transform-origin:82px 0;animation:saluda 1.6s ease-in-out infinite} @keyframes saluda{50%{transform:rotate(-14deg)}}
  .salta{animation:salta 1.8s cubic-bezier(.3,0,.3,1) infinite} @keyframes salta{0%,100%{transform:translateY(0) scale(1.04,.96)}40%{transform:translateY(-46px) scale(.97,1.04)}70%{transform:translateY(0) scale(1.06,.94)}}
  .sombra-salto{animation:sombra-salto 1.8s cubic-bezier(.3,0,.3,1) infinite;transform-origin:0 178px} @keyframes sombra-salto{40%{transform:scale(.7);opacity:.6}}
  .pelaje{animation:pelaje 1.8s ease-in-out infinite} @keyframes pelaje{50%{transform:rotate(4deg)}}
  .flota{animation:flota 3.2s ease-in-out infinite} @keyframes flota{50%{transform:translateY(-22px)}}
  .sombra-flota{animation:sombra-flota 3.2s ease-in-out infinite;transform-origin:0 200px} @keyframes sombra-flota{50%{transform:scale(.8);opacity:.6}}
  .brazo-i{animation:brazo 2s ease-in-out infinite;transform-box:fill-box;transform-origin:center} .brazo-d{animation:brazo 2s ease-in-out infinite reverse;transform-box:fill-box;transform-origin:center} @keyframes brazo{50%{transform:translateY(-12px) rotate(-12deg)}}
  .cola{animation:cola 2.2s ease-in-out infinite;transform-box:fill-box;transform-origin:top} @keyframes cola{50%{transform:skewX(4deg)}}
  .antena{animation:antena 1.6s ease-in-out infinite;transform-origin:-50px -160px} .antena2{animation:antena 1.6s ease-in-out infinite reverse;transform-origin:50px -160px} @keyframes antena{50%{transform:rotate(-10deg)}}
  .luz-ovni{animation:luz 1s ease-in-out infinite alternate} @keyframes luz{to{opacity:.25}}
  .rayo{animation:rayo 1.6s ease-in-out infinite alternate} @keyframes rayo{to{opacity:.35}}
  .titila{animation:luz .8s ease-in-out infinite alternate}
  .bombillo{animation:bombillo 2s ease-in-out infinite alternate} @keyframes bombillo{to{opacity:.35}}
  .estrella{animation:luz 1.4s ease-in-out infinite alternate}
  .fugaz{stroke-dasharray:80;stroke-dashoffset:80;animation:fugaz 5s linear infinite} @keyframes fugaz{0%,70%{stroke-dashoffset:80;transform:translate(0,0)}80%{stroke-dashoffset:0}90%,100%{stroke-dashoffset:-80;transform:translate(60px,30px)}}
  .ventanita{animation:ventanita 3s steps(1) infinite} @keyframes ventanita{50%{opacity:.2}}
  .segundero{transform-origin:0 0;animation:gira 6s steps(12) infinite} @keyframes gira{to{transform:rotate(360deg)}}
  .grafica{stroke-dasharray:200;animation:grafica 3s ease-in-out infinite} @keyframes grafica{0%{stroke-dashoffset:200}60%,100%{stroke-dashoffset:0}}
  .barra{transform-box:fill-box;transform-origin:bottom;animation:barra 1.6s ease-in-out infinite alternate} @keyframes barra{to{transform:scaleY(.5)}}
  .cursor{animation:luz .5s steps(1) infinite alternate}
  .vapor{animation:vapor 2.4s ease-out infinite;opacity:0} .v2{animation-delay:1.2s} @keyframes vapor{0%{opacity:0;transform:translateY(8px)}30%{opacity:.8}100%{opacity:0;transform:translateY(-22px)}}
  .hojita{transform-box:fill-box;transform-origin:bottom;animation:hojita 3s ease-in-out infinite} @keyframes hojita{50%{transform:rotate(3deg)}}
  .balon{animation:balon 2.6s ease-in-out infinite} @keyframes balon{50%{transform:translate(770px,742px) rotate(40deg)}}
`;

const PERSONAJES = { astro, peluchin, fantasmita, aliencito };
const pagina = (nombre, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${extra}</style></head><body>
<svg width="1280" height="800" viewBox="0 0 1280 800" xmlns="http://www.w3.org/2000/svg">${DEFS}${cuarto(PERSONAJES[nombre]())}</svg></body></html>`;
const fila = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
<svg width="1280" height="800" viewBox="0 0 1280 800" xmlns="http://www.w3.org/2000/svg">${DEFS}<rect width="1280" height="800" fill="#141832"/>
<text x="640" y="70" text-anchor="middle" font-family="system-ui" font-size="38" font-weight="800" fill="#fff">Nuevos candidatos</text>
${Object.entries(PERSONAJES).map(([n, f], i) => `<g transform="translate(${180 + i * 306} ${i === 3 ? 470 : 420}) scale(.62)">${f()}</g><text x="${180 + i * 306}" y="680" text-anchor="middle" font-family="system-ui" font-size="28" font-weight="700" fill="#cfd6ff">${['Astro', 'Peluchín', 'Fantasmita', 'Aliencito'][i]}</text>`).join('')}
</svg></body></html>`;

module.exports = { DEFS, cuarto, CSS, carita, cachetes, visor, sombraPiso, CIAN };
if (require.main === module) (async () => {
  const b = await chromium.launch();
  // Fotos
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  for (const n of Object.keys(PERSONAJES)) {
    await p.setContent(pagina(n));
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}/v4-${n}.png` });
  }
  await p.setContent(fila);
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/v4-0-todos.png` });
  await p.close();
  // Video: cada personaje 3.5 s en su cuarto, animado
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: out, size: { width: 1280, height: 800 } } });
  const v = await ctx.newPage();
  for (const n of Object.keys(PERSONAJES)) {
    await v.setContent(pagina(n));
    await v.waitForTimeout(3500);
  }
  await v.setContent(fila);
  await v.waitForTimeout(3000);
  const ruta = await v.video().path();
  await ctx.close();
  fs.renameSync(ruta, `${out}/v4-video.webm`);
  await b.close();
})();
