// Dibujo de la casita de Troco (generado desde diseno/mascota-v7.cjs). Ver casa.js para la lógica.
const CIAN = '#7cf7ff';
export const W = 1280;
const grad = (id, a, b, c, cx = '.34', cy = '.28') => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r=".92"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
export const DEFS = `<defs>
  <linearGradient id="k-visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17243f"/><stop offset="1" stop-color="#050913"/></linearGradient>
  <linearGradient id="k-reflejo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="k-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="k-halo" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="20"/></filter>
  <filter id="k-sombra" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="k-suave" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000" flood-opacity=".35"/></filter>
  ${grad('traje', '#ffffff', '#eef2f8', '#a9b5c9')}${grad('naranja', '#ffc7a6', '#ff8a4c', '#d45a1f')}
  <radialGradient id="k-burbuja" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".5" stop-color="#bfe9ff" stop-opacity=".12"/><stop offset="1" stop-color="#7cc8ff" stop-opacity=".35"/></radialGradient>
  ${grad('pelo', '#e6c9ff', '#b48cff', '#7a52d6')}${grad('cuerno', '#fff4d6', '#ffd36e', '#e0a238')}
  ${grad('fantasma', '#ffffff', '#eaf2ff', '#b6c4ea')}
  ${grad('alien', '#d8ffcf', '#8fe38a', '#4fae5a')}${grad('platillo', '#f4f7fb', '#b9c4d6', '#6f7d96')}
  <linearGradient id="k-rayo-ovni" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9fdff" stop-opacity=".55"/><stop offset="1" stop-color="${CIAN}" stop-opacity=".05"/></linearGradient>
  <linearGradient id="k-pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#232445"/><stop offset="1" stop-color="#383262"/></linearGradient>
  <linearGradient id="k-zocalo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2952"/><stop offset="1" stop-color="#252046"/></linearGradient>
  <linearGradient id="k-piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a06a46"/><stop offset="1" stop-color="#583622"/></linearGradient>
  <linearGradient id="k-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0f33"/><stop offset="1" stop-color="#3a2a72"/></linearGradient>
  <linearGradient id="k-madera" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c58a5c"/><stop offset="1" stop-color="#8a5a3c"/></linearGradient>
  <linearGradient id="k-pantalla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10223a"/><stop offset="1" stop-color="#0a1426"/></linearGradient>
  <radialGradient id="k-luz-lampara" cx=".5" cy=".1" r=".9"><stop offset="0" stop-color="#ffd58a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient>
  <radialGradient id="k-tapete" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb3c9" stop-opacity=".45"/><stop offset=".7" stop-color="#9d86ff" stop-opacity=".3"/><stop offset="1" stop-color="#9d86ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="k-vineta" cx=".5" cy=".5" r=".78"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <linearGradient id="k-haz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9dcff" stop-opacity=".14"/><stop offset="1" stop-color="#c9dcff" stop-opacity="0"/></linearGradient>
</defs>`;

const cachetes = (dx, y, s = 1) => `<ellipse cx="${-dx}" cy="${y}" rx="${16 * s}" ry="${8 * s}" fill="#ff8fb1" opacity=".6"/><ellipse cx="${dx}" cy="${y}" rx="${16 * s}" ry="${8 * s}" fill="#ff8fb1" opacity=".6"/>`;
const visor = (w, h, y = 0) => `<rect x="${-w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h * 0.46}" fill="url(#k-visor)"/><rect x="${-w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h * 0.46}" fill="url(#k-reflejo)"/>`;
// ---------- Piezas nuevas v7 ----------
// mano tipo guante: palma redonda + pulgar, con borde suave para que se lea la forma
const mano = (l) => `<g class="mano"><ellipse cx="${-l * 17}" cy="-10" rx="8.5" ry="12" fill="url(#naranja)" stroke="#c4563d" stroke-width="2.5" transform="rotate(${l * 28} ${-l * 17} -10)"/>
  <ellipse rx="21" ry="19" fill="url(#naranja)" stroke="#c4563d" stroke-width="2.5"/><path d="M${l * -6} 8 q${l * 8} 5 ${l * 16} -1" stroke="#c4563d" stroke-width="2" fill="none" stroke-linecap="round"/>
  <ellipse cx="${-l * 5}" cy="-8" rx="7" ry="4" fill="#fff" opacity=".55"/></g>`;
// pocillo naranja con corazón, platico y humito
const pocillo = (plato, vapor) => `${plato ? '<ellipse cx="0" cy="-1" rx="32" ry="7" fill="#d9e0ec"/><ellipse cx="0" cy="-4" rx="31" ry="6" fill="#fff"/>' : ''}
  <path d="M19 -36 c19 -4 23 21 1 25" stroke="#e2611f" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M-22 -44 h44 l-3 32 q-1 9 -11 9 h-16 q-10 0 -11 -9 Z" fill="#ff8a4c"/><path d="M-22 -44 h10 l-2 41 q-6 -1 -7 -9 Z" fill="#fff" opacity=".22"/>
  <path d="M0 -15 l-7 -6 c-7 -6 0 -13 7 -6 c7 -7 14 0 7 6 Z" fill="#fff"/>
  <ellipse cx="0" cy="-44" rx="22" ry="5" fill="#ffb07a"/><ellipse cx="0" cy="-43" rx="18" ry="3.6" fill="#5a2e14"/>
  ${vapor ? '<path class="vapor" d="M-6 -52 q-9 -10 0 -20 q9 -10 0 -20" stroke="#fff" stroke-opacity=".7" stroke-width="4" fill="none" stroke-linecap="round"/><path class="vapor v2" d="M8 -54 q-9 -10 0 -20 q9 -10 0 -20" stroke="#fff" stroke-opacity=".7" stroke-width="4" fill="none" stroke-linecap="round"/>' : ''}`;
const libroCerrado = `<rect x="-17" y="-26" width="34" height="48" rx="4" fill="#ffd36e"/><rect x="-17" y="-26" width="7" height="48" rx="3" fill="#e0a92e"/><rect x="-4" y="-14" width="16" height="5" rx="2" fill="#fff" opacity=".7"/><rect x="-4" y="-5" width="12" height="4" rx="2" fill="#fff" opacity=".5"/>`;
const renglones = (x0) => [-24, -14, -4, 6, 16].map((y, i) => `<line x1="${x0}" y1="${y}" x2="${x0 + (i % 2 ? 44 : 54)}" y2="${y + 1}" stroke="#9aa6bd" stroke-width="3" stroke-linecap="round"/>`).join('');
const alcanza = `<g class="obj2 alcanza-capa"><g class="estira" style="transform-origin:-78px 14px">
    <path d="M-78 14 C-110 4 -140 -4 -170 -6" stroke="#8e9bb3" stroke-width="38" stroke-linecap="round" fill="none"/>
    <path d="M-78 14 C-110 4 -140 -4 -170 -6" stroke="url(#traje)" stroke-width="31" stroke-linecap="round" fill="none"/>
    <ellipse cx="-160" cy="-5" rx="7" ry="17" fill="#ff8a4c"/>
    <g class="obj2 libro-alcanza" transform="translate(-196 -26) rotate(8)">${libroCerrado}</g>
    <g transform="translate(-184 -6) rotate(80)">${mano(-1)}</g></g></g>`;
const frente = `${alcanza}
  <g class="obj2 lee-capa" transform="translate(0 40)">
    <path d="M-86 -44 Q-42 -56 0 -42 Q42 -56 86 -44 L86 40 Q42 28 0 42 Q-42 28 -86 40 Z" fill="#e0a92e"/>
    <path d="M-78 -42 Q-40 -52 0 -38 L0 36 Q-40 24 -78 34 Z" fill="#fffdf6"/><path d="M78 -42 Q40 -52 0 -38 L0 36 Q40 24 78 34 Z" fill="#f4efe2"/>
    ${renglones(-66)}${renglones(12)}<path d="M0 -38 V36" stroke="#d8cfb8" stroke-width="3"/>
    <path class="hoja" d="M0 -38 Q40 -52 78 -42 L78 34 Q40 24 0 36 Z" fill="#fffdf6" stroke="#e5dcc6" stroke-width="2"/>
    <g transform="translate(-90 6) rotate(-10)">${mano(-1)}</g><g transform="translate(90 6) rotate(10)">${mano(1)}</g></g>
  <g class="obj2 bebe-capa"><g class="sorbo" style="transform-origin:-80px 12px">
    <path d="M-80 12 C-112 -16 -100 -56 -62 -70" stroke="#8e9bb3" stroke-width="38" stroke-linecap="round" fill="none"/>
    <path d="M-80 12 C-112 -16 -100 -56 -62 -70" stroke="url(#traje)" stroke-width="31" stroke-linecap="round" fill="none"/>
    <g transform="translate(-22 -58) rotate(16) scale(-1.35 1.35)">${pocillo(false, true)}</g>
    <g transform="translate(-60 -82) rotate(-30)">${mano(-1)}</g></g></g>`;
const libroMano = `<g class="obj2 libro-mano" transform="translate(-96 84) rotate(-14)">${libroCerrado}</g>`;

// ---------- Troco v6: brazos que salen de adentro del cuerpo, manitos tipo guante ----------
const brazo = (l, extra = '') => `<g class="brazo b${l === 1 ? 'd' : 'i'}" style="transform-origin:${l * 66}px 8px">
  <path d="M${l * 66} 8 C${l * 92} 20 ${l * 102} 52 ${l * 100} 86" stroke="#a9b5c9" stroke-width="38" stroke-linecap="round" fill="none"/>
  <path d="M${l * 66} 8 C${l * 92} 20 ${l * 102} 52 ${l * 100} 86" stroke="url(#traje)" stroke-width="31" stroke-linecap="round" fill="none"/>
  <ellipse cx="${l * 100}" cy="84" rx="18" ry="7" fill="#ff8a4c"/>${extra}
  <g transform="translate(${l * 100} 102)">${mano(l)}</g></g>`;
export const troco = `
  <g class="sombra-t"><ellipse cx="0" cy="164" rx="112" ry="18" fill="#000" opacity=".45" filter="url(#k-sombra)"/></g>
  <g class="todo">
    <g class="pierna pi" style="transform-origin:-36px 84px"><rect x="-64" y="80" width="54" height="74" rx="24" fill="url(#traje)"/><rect x="-62" y="112" width="50" height="10" rx="5" fill="#ff8a4c" opacity=".8"/><path d="M-76 160 a40 21 0 0 1 80 0 Z" fill="url(#naranja)"/><rect x="-76" y="157" width="80" height="7" rx="3" fill="#c4563d"/></g>
    <g class="pierna pd" style="transform-origin:36px 84px"><rect x="10" y="80" width="54" height="74" rx="24" fill="url(#traje)"/><rect x="12" y="112" width="50" height="10" rx="5" fill="#ff8a4c" opacity=".8"/><path d="M-4 160 a40 21 0 0 1 80 0 Z" fill="url(#naranja)"/><rect x="-4" y="157" width="80" height="7" rx="3" fill="#c4563d"/></g>
    <rect x="-106" y="-38" width="212" height="146" rx="44" fill="#c9d3e3"/><rect x="-98" y="-30" width="196" height="126" rx="38" fill="#dde5f0"/><circle cx="90" cy="-20" r="9" fill="#ff5f5f" class="titila"/>
    ${brazo(-1, libroMano)}${brazo(1)}
    <g class="torso"><rect x="-84" y="-34" width="168" height="138" rx="62" fill="url(#traje)"/>
      <rect x="-84" y="58" width="168" height="14" fill="#ff8a4c"/><rect x="-14" y="54" width="28" height="22" rx="5" fill="#ffd36e"/>
      <rect x="-28" y="4" width="56" height="40" rx="10" fill="#1f2b44"/><circle cx="-13" cy="17" r="5.5" fill="#ff5f5f" class="titila"/><circle cx="4" cy="17" r="5.5" fill="#ffd36e"/><circle cx="-13" cy="32" r="5.5" fill="${CIAN}"/><circle cx="4" cy="32" r="5.5" fill="#6be675" class="titila"/><rect x="15" y="10" width="6" height="28" rx="3" fill="#9fb0c6"/>
      <ellipse cx="-44" cy="-6" rx="20" ry="34" fill="#fff" opacity=".35"/></g>
    <g class="cabeza" style="transform-origin:0px -18px"><g transform="translate(0 -126)">
      <ellipse cx="0" cy="116" rx="102" ry="26" fill="url(#naranja)"/><ellipse cx="0" cy="110" rx="94" ry="13" fill="#ffc7a6" opacity=".55"/>
      <circle r="130" fill="url(#traje)"/>${visor(194, 138, 4)}
      <g class="slot-cara" transform="translate(-97 -65)"></g>${cachetes(78, 52, 0.9)}
      <circle r="148" fill="url(#k-burbuja)"/><circle r="148" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4"/>
      <ellipse cx="-68" cy="-90" rx="44" ry="17" fill="#fff" opacity=".75" transform="rotate(-30 -68 -90)"/><circle cx="-110" cy="-40" r="7" fill="#fff" opacity=".8"/>
      <g class="obj2 audif"><path d="M-142 -6 C-150 -200 150 -200 142 -6" stroke="#2c2f45" stroke-width="18" fill="none" stroke-linecap="round"/><rect x="-168" y="-44" width="40" height="78" rx="18" fill="#ff8a4c"/><rect x="128" y="-44" width="40" height="78" rx="18" fill="#ff8a4c"/></g>
      <circle cx="0" cy="-148" r="10" fill="#c9d3e3"/><line x1="0" y1="-150" x2="0" y2="-186" stroke="#c9d3e3" stroke-width="6"/><circle cx="0" cy="-194" r="12" fill="#ff8a4c" class="titila"/>
      <g class="obj2 gorro" transform="translate(30 -150) rotate(16)"><path d="M-70 10 Q-10 -130 80 -40 L60 10 Z" fill="#e23b3b"/><rect x="-80" y="0" width="160" height="30" rx="15" fill="#fff"/><circle cx="84" cy="-44" r="16" fill="#fff"/></g>
    </g></g>
    ${frente}
    <g class="efecto zzz" font-family="system-ui" font-weight="800" fill="${CIAN}" filter="url(#k-glow)"><text x="120" y="-250" font-size="54">z</text><text x="170" y="-310" font-size="40">z</text><text x="210" y="-360" font-size="30">z</text></g>
    <g class="efecto signo" font-family="system-ui" font-weight="900" font-size="90" fill="#ffd36e" filter="url(#k-glow)"><text x="140" y="-270">!</text></g>
  </g>`;

// ---------- Mascotas ----------
export const perrito = `<g class="perro-dentro">
  <ellipse cx="0" cy="62" rx="70" ry="12" fill="#000" opacity=".35" filter="url(#k-sombra)"/>
  <g class="cola-perro" style="transform-origin:58px 0px"><path d="M58 0 Q96 -30 88 -60" stroke="#c98a4b" stroke-width="16" stroke-linecap="round" fill="none"/></g>
  <ellipse cx="10" cy="10" rx="62" ry="42" fill="url(#k-g-perro)"/><ellipse cx="0" cy="22" rx="34" ry="22" fill="#fff3df"/>
  <g class="patas-perro"><rect x="-40" y="36" width="20" height="28" rx="9" fill="#c98a4b"/><rect x="30" y="36" width="20" height="28" rx="9" fill="#c98a4b"/></g>
  <g transform="translate(-54 -34)"><ellipse cx="0" cy="0" rx="46" ry="42" fill="url(#k-g-perro)"/>
    <path class="oreja" d="M-34 -24 Q-62 -10 -46 30 Q-30 10 -22 -16 Z" fill="#8a5a2e"/><path class="oreja" d="M30 -26 Q58 -12 44 28 Q28 8 20 -18 Z" fill="#8a5a2e"/>
    <ellipse cx="-4" cy="14" rx="24" ry="17" fill="#fff3df"/><ellipse cx="-4" cy="6" rx="9" ry="7" fill="#3b2a1e"/><path d="M-4 13 Q-12 22 -20 18 M-4 13 Q4 22 12 18" stroke="#3b2a1e" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="-20" cy="-8" r="6" fill="#1b1b1b"/><circle cx="14" cy="-8" r="6" fill="#1b1b1b"/><circle cx="-18" cy="-10" r="2" fill="#fff"/><circle cx="16" cy="-10" r="2" fill="#fff"/>
    <path class="lengua" d="M-8 24 q4 14 10 0" fill="#ff7a9a"/></g>
  <rect x="-30" y="-6" width="30" height="8" rx="4" fill="#e23b3b" transform="rotate(-20 -54 -34)"/></g>`;
export const gatico = `<g class="gato-dentro">
  <ellipse cx="0" cy="44" rx="56" ry="10" fill="#000" opacity=".35" filter="url(#k-sombra)"/>
  <path class="cola-gato" d="M40 20 Q90 10 80 -40 Q76 -60 90 -66" stroke="url(#k-g-gato)" stroke-width="14" stroke-linecap="round" fill="none" style="transform-origin:40px 20px"/>
  <ellipse cx="0" cy="14" rx="48" ry="32" fill="url(#k-g-gato)"/><ellipse cx="-4" cy="22" rx="24" ry="16" fill="#fff1e0"/>
  <g transform="translate(-26 -24)"><path d="M-30 -10 L-26 -46 L-6 -24 Z M24 -12 L22 -48 L4 -26 Z" fill="#f08a3c"/><path d="M-24 -18 L-22 -36 L-12 -24 Z M18 -20 L16 -38 L8 -26 Z" fill="#ffb3c9"/>
    <ellipse cx="-2" cy="0" rx="38" ry="32" fill="url(#k-g-gato)"/><path d="M-14 -30 l4 10 M-2 -32 l0 10 M10 -30 l-4 10" stroke="#c9622a" stroke-width="4" stroke-linecap="round"/>
    <g class="ojos-gato"><ellipse cx="-14" cy="0" rx="5" ry="7" fill="#1b1b1b"/><ellipse cx="10" cy="0" rx="5" ry="7" fill="#1b1b1b"/></g>
    <path d="M-4 10 l-4 4 h8 Z" fill="#ff7a9a"/><path d="M-4 14 q-6 6 -12 2 M-4 14 q6 6 12 2" stroke="#3b2a1e" stroke-width="2.5" fill="none"/>
    <path d="M-26 10 h-20 M-26 14 l-18 6 M18 10 h20 M18 14 l18 6" stroke="#fff" stroke-width="2"/></g></g>`;
export const ovillo = `<g class="ovillo"><circle r="16" fill="#a99cff"/><path d="M-14 -6 q14 10 28 0 M-12 6 q12 -10 24 0 M-6 -14 q6 14 0 28" stroke="#7a6ae0" stroke-width="2.5" fill="none"/><path d="M14 8 q30 10 40 -6" stroke="#a99cff" stroke-width="3" fill="none"/></g>`;
export const balon = (cls) => `<g class="${cls}"><circle r="24" fill="#ff8a4c"/><path d="M-24 0 H24 M0 -24 V24 M-17 -17 Q-2 0 -17 17 M17 -17 Q2 0 17 17" stroke="#8a3410" stroke-width="3" fill="none"/><ellipse cx="-8" cy="-10" rx="6" ry="3" fill="#fff" opacity=".4"/></g>`;

// ---------- Casa ----------
const ventana = (x, y, w = 260, h = 190, extra = '') => `<g transform="translate(${x} ${y})"><rect x="-12" y="-12" width="${w + 24}" height="${h + 24}" rx="20" fill="#7a5236"/>
  <rect width="${w}" height="${h}" rx="12" fill="url(#k-cielo-dia)" class="cielo"/><rect width="${w}" height="${h}" rx="12" fill="url(#k-cielo)" class="cielo-noche"/>
  <g class="nubes"><ellipse cx="${w * 0.3}" cy="${h * 0.3}" rx="40" ry="16" fill="#fff" opacity=".9"/><ellipse cx="${w * 0.3 + 26}" cy="${h * 0.3 - 8}" rx="26" ry="14" fill="#fff" opacity=".9"/><ellipse cx="${w * 0.75}" cy="${h * 0.55}" rx="34" ry="12" fill="#fff" opacity=".8"/></g>
  <g class="estrellas">${[[30, 30], [90, 60], [170, 26], [220, 90], [60, 120]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="2.4" fill="#fff"/>`).join('')}<circle cx="${w - 50}" cy="44" r="20" fill="#fff4c2"/></g>
  ${extra}<rect x="${w / 2 - 4}" width="8" height="${h}" fill="#7a5236"/><rect y="${h / 2 - 4}" width="${w}" height="8" fill="#7a5236"/></g>`;
const cometa = `<g class="cometa"><path d="M0 -40 L28 0 L0 46 L-28 0 Z" fill="#ff5f7a"/><path d="M0 -40 L0 46 M-28 0 L28 0" stroke="#fff" stroke-width="3"/><path d="M0 -40 L28 0 L0 0 Z" fill="#ffd36e"/>
  <path class="cola-cometa" d="M0 46 q-16 24 0 44 q16 22 -4 44 q-18 20 0 40" stroke="#7cf7ff" stroke-width="4" fill="none"/>${[70, 112, 150].map((y, i) => `<path d="M-8 ${y} l8 -6 l8 6 l-8 6 Z" fill="${['#ffd36e', '#a99cff', '#6be675'][i]}"/>`).join('')}
  <path d="M0 0 L-200 150" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/></g>`;
const lucecitas = (x0, n, y = 46) => Array.from({ length: n }, (_, i) => `<ellipse cx="${x0 + i * 58}" cy="${y + Math.sin(i) * 8}" rx="7" ry="10" fill="${['#ffd36e', '#ff8fb1', CIAN, '#a99cff', '#6be675'][i % 5]}" class="bombillo"/>`).join('');

export const casa = `
  <!-- paredes de cada cuarto -->
  <rect x="0" width="${W}" height="600" fill="url(#k-pared-juegos)"/><rect x="${W}" width="${W}" height="600" fill="url(#k-pared)"/><rect x="${2 * W}" width="${W}" height="600" fill="url(#k-pared-cuarto)"/>
  <rect y="600" width="${3 * W}" height="200" fill="url(#k-piso)"/><rect y="596" width="${3 * W}" height="8" fill="#00000050"/>
  <g stroke="#00000030" stroke-width="2">${[626, 656, 690, 730, 774].map((y) => `<line x1="0" y1="${y}" x2="${3 * W}" y2="${y}"/>`).join('')}</g>
  <rect y="560" width="${3 * W}" height="40" fill="#f1e6da" opacity=".25"/>
  <!-- marcos de las puertas entre cuartos -->
  ${[W, 2 * W].map((x) => `<rect x="${x - 26}" width="52" height="600" fill="#2a2446"/><path d="M${x - 70} 600 L${x - 70} 250 Q${x} 180 ${x + 70} 250 L${x + 70} 600" fill="#1b1730" opacity=".5"/>`).join('')}
  <text x="${W / 2}" y="110" text-anchor="middle" class="rotulo">SALA DE JUEGOS</text><text x="${W * 1.5}" y="110" text-anchor="middle" class="rotulo">OFICINA</text><text x="${W * 2.5}" y="110" text-anchor="middle" class="rotulo">CUARTO</text>

  <!-- ===== SALA DE JUEGOS ===== -->
  ${lucecitas(40, 21)}
  ${ventana(420, 150, 320, 220, `<g transform="translate(240 70)">${cometa}</g>`)}
  <g transform="translate(70 150)" filter="url(#k-suave)"><rect width="130" height="92" rx="12" fill="#fafafa"/><rect x="40" y="40" width="50" height="38" rx="4" fill="none" stroke="#e2611f" stroke-width="5"/><ellipse cx="65" cy="108" rx="38" ry="8" fill="none" stroke="#e2611f" stroke-width="7"/><path d="M30 110 L42 160 L54 112 L65 162 L76 112 L88 160 L100 110" fill="none" stroke="#ffffffcc" stroke-width="3"/></g>
  <g transform="translate(900 360)"><rect x="-10" y="150" width="300" height="90" rx="12" fill="url(#k-madera)"/><rect width="280" height="160" rx="14" fill="#1b1d2c"/><rect x="12" y="12" width="256" height="136" rx="6" fill="#0d3b4f" class="tv"/>
    <rect x="40" y="96" width="30" height="30" rx="6" fill="#6be675" class="pj"/><rect x="0" y="0" width="256" height="10" fill="none"/><circle cx="200" cy="60" r="16" fill="#ffd36e"/><rect x="12" y="126" width="256" height="22" fill="#3a7d5a"/>
    <rect x="96" y="196" width="80" height="26" rx="12" fill="#2a2f45"/><circle cx="114" cy="209" r="6" fill="#ff5f5f"/><circle cx="158" cy="209" r="6" fill="${CIAN}"/></g>
  <g transform="translate(240 604)"><ellipse cy="0" rx="112" ry="13" fill="#000" opacity=".3"/><path d="M-104 -4 Q-118 -96 -30 -112 Q56 -122 98 -62 Q114 -22 102 -4 Q0 8 -104 -4 Z" fill="#ff8fb1"/><path d="M-80 -60 Q-10 -96 70 -60" stroke="#fff" stroke-opacity=".28" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M-30 -110 Q-10 -60 -40 -6" stroke="#e2709a" stroke-width="4" fill="none"/></g>
  <ellipse cx="640" cy="720" rx="380" ry="62" fill="url(#k-tapete)"/>

  <!-- ===== OFICINA ===== -->
  ${lucecitas(W + 40, 21, 40)}
  ${ventana(W + 120, 140, 240, 180)}
  <g transform="translate(${W + 900} 140)"><rect width="230" height="160" rx="10" fill="#c9965f"/><rect x="10" y="10" width="210" height="140" rx="6" fill="#e9c896"/>
    ${[[20, 20, '#ffd36e', 'Jira'], [90, 24, '#ff8fb1', 'MAIA'], [158, 18, CIAN, 'GA4'], [30, 84, '#a99cff', 'Mi Semana'], [120, 86, '#6be675', 'QA']].map(([x, y, c, t]) => `<g transform="translate(${x} ${y}) rotate(${(x % 7) - 3})"><rect width="${t.length > 5 ? 90 : 56}" height="46" fill="${c}"/><text x="8" y="28" font-family="system-ui" font-weight="700" font-size="15" fill="#2b2410">${t}</text></g>`).join('')}
    <circle cx="40" cy="22" r="5" fill="#e23b3b"/><circle cx="118" cy="26" r="5" fill="#e23b3b"/></g>
  <g transform="translate(${W + 120} 400)"><rect y="80" width="200" height="14" rx="6" fill="url(#k-madera)"/><rect x="16" y="22" width="22" height="58" rx="3" fill="#ff8fb1"/><rect x="42" y="32" width="18" height="48" rx="3" fill="${CIAN}"/><g class="libro-estante" transform="rotate(8 76 80)"><rect x="64" y="14" width="24" height="66" rx="3" fill="#ffd36e"/><rect x="64" y="24" width="24" height="6" fill="#e0a92e"/><rect x="64" y="62" width="24" height="6" fill="#e0a92e"/></g>
    <rect x="130" y="44" width="34" height="36" rx="6" fill="#e2734a"/><path d="M147 44 Q130 10 116 4 M147 44 Q152 0 170 -6 M147 44 Q162 18 186 18" stroke="#5fbf6b" stroke-width="8" fill="none" stroke-linecap="round"/></g>
  <!-- silla y escritorio (parte de atrás) -->
  <g transform="translate(${W + 640} 600)"><path d="M-110 -260 Q-110 -320 0 -320 Q110 -320 110 -260 L100 -120 L-100 -120 Z" fill="#6b5bd6"/><path d="M-90 -250 Q0 -300 90 -250" stroke="#fff" stroke-opacity=".2" stroke-width="10" fill="none"/></g>
  <g transform="translate(${W + 640} 600)" class="escritorio-atras"><rect x="-300" y="-150" width="600" height="26" rx="10" fill="url(#k-madera)"/><rect x="-280" y="-124" width="26" height="124" fill="#8a5a3c"/><rect x="254" y="-124" width="26" height="124" fill="#8a5a3c"/>
    <g transform="translate(220 -150)"><rect x="-4" y="-60" width="8" height="60" fill="#2c2840"/><path d="M-30 -60 L30 -60 L18 -96 L-18 -96 Z" fill="#ffcf7a"/></g>
    <g transform="translate(-170 -150)" class="taza-mesa">${pocillo(true, true)}</g></g>

  <!-- ===== CUARTO ===== -->
  ${ventana(2 * W + 860, 150, 240, 180)}
  <g class="zzz-cama" font-family="system-ui" font-weight="800" fill="${CIAN}" filter="url(#k-glow)"><text x="${2 * W + 330}" y="350" font-size="40">z</text><text x="${2 * W + 360}" y="310" font-size="30">z</text><text x="${2 * W + 384}" y="278" font-size="22">z</text></g>
  <g transform="translate(${2 * W + 150} 110)"><rect width="150" height="110" rx="8" fill="#f1e6da"/><rect x="10" y="10" width="130" height="90" fill="#1d2550"/><circle cx="104" cy="38" r="16" fill="#fff4c2"/><path d="M10 100 L50 60 L80 84 L110 56 L140 100 Z" fill="#2f3a7a"/></g>
  <!-- cama (parte de atrás) -->
  <g transform="translate(${2 * W + 520} 600)"><rect x="-260" y="-300" width="40" height="300" rx="16" fill="#8a5a3c"/><path d="M-260 -300 Q-200 -340 -140 -300 L-140 -120 L-260 -120 Z" fill="#a06a46"/>
    <rect x="-240" y="-140" width="520" height="90" rx="20" fill="#f1e6da"/><rect x="-232" y="-200" width="150" height="70" rx="30" fill="#fff"/>
    <rect x="240" y="-170" width="30" height="170" rx="12" fill="#8a5a3c"/><rect x="-250" y="-60" width="530" height="60" rx="14" fill="#7a4e33"/></g>
  <g transform="translate(${2 * W + 930} 470)"><rect x="-60" y="0" width="120" height="130" rx="12" fill="url(#k-madera)"/><rect x="-6" y="-80" width="12" height="80" fill="#2c2840"/><path d="M-40 -80 L40 -80 L26 -126 L-26 -126 Z" fill="#ffcf7a" class="lampara-noche"/>
    <circle cx="0" cy="60" r="6" fill="#5b3a26"/></g>
`;
// partes que van delante de Troco (solo se ven cuando está sentado / acostado)
export const delante = `
  <g transform="translate(${W + 640} 600)" class="escritorio-frente"><rect x="-300" y="-150" width="600" height="26" rx="10" fill="url(#k-madera)"/><rect x="-260" y="-124" width="520" height="92" rx="10" fill="#9a6644"/><rect x="-240" y="-110" width="220" height="70" rx="8" fill="#a8734f"/><rect x="20" y="-110" width="220" height="70" rx="8" fill="#a8734f"/><circle cx="-130" cy="-74" r="6" fill="#ffd36e"/><circle cx="130" cy="-74" r="6" fill="#ffd36e"/>
    <g transform="translate(0 -150)"><path d="M-100 0 L-84 -64 L84 -64 L100 0 Z" fill="#d7dde8"/><circle cx="0" cy="-32" r="11" fill="#fff" opacity=".8"/><rect x="-120" y="-4" width="240" height="10" rx="5" fill="#b9c2d0"/></g></g>
  <g transform="translate(${2 * W + 520} 600)" class="cobija"><path d="M-150 -150 Q60 -190 270 -150 L280 -50 L-160 -50 Z" fill="url(#k-cobija)"/><path d="M-150 -150 Q60 -190 270 -150" stroke="#fff" stroke-opacity=".3" stroke-width="10" fill="none"/>
    ${[-60, 40, 140, 220].map((x, i) => `<circle cx="${x}" cy="-110" r="10" fill="#fff" opacity=".35"/>`).join('')}</g>`;

export const DEFS_EXTRA = `<defs>
  <linearGradient id="k-pared-juegos" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f4a5a"/><stop offset="1" stop-color="#2d6370"/></linearGradient>
  <linearGradient id="k-pared-cuarto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2350"/><stop offset="1" stop-color="#43306b"/></linearGradient>
  <linearGradient id="k-cielo-dia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc3ff"/><stop offset="1" stop-color="#cdeeff"/></linearGradient>
  <radialGradient id="k-g-perro" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#f0c088"/><stop offset="1" stop-color="#c98a4b"/></radialGradient>
  <radialGradient id="k-g-gato" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#ffb46b"/><stop offset="1" stop-color="#e2731f"/></radialGradient>
  <linearGradient id="k-cobija" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f7bff"/><stop offset="1" stop-color="#5b48c9"/></linearGradient>
</defs>`;


export const CSS = `#casa .rotulo{font:800 22px system-ui;fill:#ffffff33;letter-spacing:.3em}
#casa .mundo{transition:transform 2.6s cubic-bezier(.55,0,.25,1)}
#casa .noche-capa{opacity:0;transition:opacity 2s;pointer-events:none}
#casa .noche .noche-capa{opacity:.45}
#casa .cielo-noche,#casa .estrellas{opacity:0;transition:opacity 2s}
#casa .noche .cielo-noche,#casa .noche .estrellas{opacity:1}
#casa .noche .nubes,#casa .noche .cometa{opacity:0}
#casa .parpadea{animation:k-parpadea 4s infinite}
@keyframes k-parpadea{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
#casa .titila{animation:k-luz .8s ease-in-out infinite alternate}
@keyframes k-luz{to{opacity:.3}}
#casa .bombillo{animation:k-luz 2s ease-in-out infinite alternate}
#casa .nubes{animation:k-nubes 18s linear infinite alternate}
@keyframes k-nubes{to{transform:translateX(40px)}}
#casa .cometa{animation:k-cometa 3s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}
@keyframes k-cometa{0%{transform:translate(0,0) rotate(-8deg)}100%{transform:translate(-30px,18px) rotate(10deg)}}
#casa .cola-cometa{animation:k-colac 1.2s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:top}
@keyframes k-colac{to{transform:skewX(12deg)}}
#casa .vapor{animation:k-vapor 2.4s ease-out infinite}
@keyframes k-vapor{0%{opacity:0;transform:translateY(8px)}30%{opacity:.8}100%{opacity:0;transform:translateY(-22px)}}
#casa .pj{animation:k-pj 1.4s ease-in-out infinite}
@keyframes k-pj{50%{transform:translate(150px,-40px)}}
#casa .troco{transition:transform var(--dur,2.6s) cubic-bezier(.55,0,.25,1)}
#casa .todo{animation:k-respira 3s ease-in-out infinite}
@keyframes k-respira{50%{transform:translateY(-4px) scale(1.01,.99)}}
#casa .cara,#casa .obj,#casa .efecto{opacity:0;transition:opacity .25s}
#casa .cara-normal{opacity:1}
#casa .brazo,#casa .cabeza,#casa .pierna{transition:transform .5s cubic-bezier(.4,0,.2,1)}
#casa .camina .pi{animation:k-pierna .5s ease-in-out infinite alternate}
#casa .camina .pd{animation:k-pierna .5s ease-in-out infinite alternate-reverse}
@keyframes k-pierna{from{transform:rotate(-16deg)}to{transform:rotate(16deg)}}
#casa .camina .bi{animation:k-braz .5s ease-in-out infinite alternate}
#casa .camina .bd{animation:k-braz .5s ease-in-out infinite alternate-reverse}
@keyframes k-braz{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
#casa .camina .todo{animation:k-paso .25s ease-in-out infinite alternate}
@keyframes k-paso{to{transform:translateY(-8px)}}
#casa .saluda .bd{animation:k-ola .9s ease-in-out infinite}
@keyframes k-ola{0%,100%{transform:rotate(-150deg)}50%{transform:rotate(-118deg)}}
#casa .saluda .cara-normal{opacity:0}
#casa .saluda .cara-feliz{opacity:1}
#casa .sorpresa .cara-normal{opacity:0}
#casa .sorpresa .cara-sorpresa{opacity:1}
#casa .sorpresa .signo{opacity:1}
#casa .sorpresa .todo{animation:k-susto .45s ease-out}
@keyframes k-susto{40%{transform:translateY(-40px)}}
#casa .lanza .bd{animation:k-lanza 1.4s ease-in-out infinite}
@keyframes k-lanza{0%,100%{transform:rotate(-20deg)}30%{transform:rotate(-160deg)}50%{transform:rotate(-60deg)}}
#casa .lanza .cara-normal{opacity:0}
#casa .lanza .cara-feliz{opacity:1}
#casa .tira .bd{transform:rotate(-165deg)}
#casa .tira .bi{transform:rotate(165deg)}
#casa .tira .todo{animation:k-salto 1.2s ease-in-out}
@keyframes k-salto{40%{transform:translateY(-60px)}}
#casa .celebra .bd{animation:k-fest .45s ease-in-out infinite alternate}
#casa .celebra .bi{animation:k-fest2 .45s ease-in-out infinite alternate}
#casa .celebra .todo{animation:k-brinca .45s ease-in-out infinite alternate}
@keyframes k-fest{from{transform:rotate(-165deg)}to{transform:rotate(-130deg)}}
@keyframes k-fest2{from{transform:rotate(165deg)}to{transform:rotate(130deg)}}
@keyframes k-brinca{to{transform:translateY(-30px)}}
#casa .celebra .cara-normal{opacity:0}
#casa .celebra .cara-feliz{opacity:1}
#casa .sentado .bd{animation:k-teclea .22s ease-in-out infinite alternate}
#casa .sentado .bi{animation:k-teclea2 .22s ease-in-out infinite alternate .1s}
@keyframes k-teclea{from{transform:rotate(38deg)}to{transform:rotate(46deg)}}
@keyframes k-teclea2{from{transform:rotate(-38deg)}to{transform:rotate(-46deg)}}
#casa .sentado .cara-normal{opacity:0}
#casa .sentado .cara-abajo{opacity:1}
#casa .escucha .bd,#casa .escucha .bi{animation:none}
#casa .escucha .cara-abajo{opacity:0}
#casa .escucha .cara-feliz{opacity:1}
#casa .escucha .cabeza{transform:rotate(-6deg)}
#casa .escritorio-frente{opacity:0;transition:opacity .4s}
#casa .sentado .escritorio-frente{opacity:1}
#casa .cobija{opacity:0;transition:opacity .6s}
#casa .acostado .cobija{opacity:1}
#casa .acostado .cara-normal{opacity:0}
#casa .acostado .cara-dormido{opacity:1}
#casa .zzz-cama{opacity:0;transition:opacity .6s}
#casa .acostado .zzz-cama{opacity:1;animation:k-flota 2s ease-in-out infinite}
#casa .acostado .todo{animation:k-respira 4s ease-in-out infinite}
@keyframes k-flota{50%{transform:translateY(-14px)}}
#casa .perro,#casa .gato,#casa .balon-p,#casa .ovillo-g{transition:transform var(--pdur,1.6s) cubic-bezier(.5,0,.3,1)}
#casa .cola-perro{animation:k-cola .35s ease-in-out infinite alternate}
@keyframes k-cola{from{transform:rotate(-18deg)}to{transform:rotate(22deg)}}
#casa .corre .perro-dentro{animation:k-galope .3s ease-in-out infinite alternate}
@keyframes k-galope{to{transform:translateY(-14px) rotate(-4deg)}}
#casa .lengua{animation:k-luz .4s ease-in-out infinite alternate}
#casa .cola-gato{animation:k-colag 1.6s ease-in-out infinite alternate}
@keyframes k-colag{to{transform:rotate(18deg)}}
#casa .gato-juega .gato-dentro{animation:k-salta-gato 1s ease-in-out infinite}
@keyframes k-salta-gato{30%{transform:translate(20px,-30px) rotate(-10deg)}60%{transform:translate(30px,0)}}
#casa .gato-duerme .ojos-gato{transform:scaleY(.15);transform-origin:-2px 0;transform-box:fill-box}
#casa .obj2{opacity:0;transition:opacity .25s}
#casa .mano{transition:transform .3s}
#casa .confeti{opacity:0}
#casa .celebra .confeti{opacity:1}
#casa .celebra .confeti rect{animation:k-cae 2s cubic-bezier(.3,.2,.6,1) both;transform-box:fill-box;transform-origin:center}
@keyframes k-cae{from{transform:translate(0,0) rotate(0)}to{transform:translate(var(--dx),880px) rotate(900deg)}}
#casa .vapor.v2{animation-delay:1.2s}
#casa .agarra .bi{opacity:0}
#casa .agarra .alcanza-capa{opacity:1}
#casa .estira{animation:k-estira 1s cubic-bezier(.4,0,.2,1) both}
@keyframes k-estira{from{transform:scaleX(.45)}to{transform:scaleX(1)}}
#casa .tiene-libro .libro-alcanza{opacity:1}
#casa .agarra .cara-normal{opacity:0}
#casa .agarra .cara-feliz{opacity:1}
#casa .agarra .cabeza{transform:rotate(-10deg)}
#casa .tiene-libro .libro-mano{opacity:1}
#casa .tiene-libro .libro-estante{opacity:0}
#casa .libro-estante{transition:opacity .2s}
#casa .lee .libro-mano{opacity:0}
#casa .lee .lee-capa{opacity:1}
#casa .lee .bi{transform:rotate(-28deg)}
#casa .lee .bd{transform:rotate(28deg)}
#casa .lee .cara-normal{opacity:0}
#casa .lee .cara-abajo{opacity:1}
#casa .lee .cabeza{animation:k-asiente 1.6s ease-in-out infinite}
@keyframes k-asiente{50%{transform:rotate(4deg) translateY(4px)}}
#casa .hoja{transform-box:view-box;transform-origin:0 0;animation:k-pasa 3s ease-in-out infinite 1s}
@keyframes k-pasa{0%,60%{transform:scaleX(1)}80%,100%{transform:scaleX(-1)}}
#casa .taza-mesa{transition:opacity .2s}
#casa .bebe .taza-mesa{opacity:0}
#casa .bebe .bebe-capa{opacity:1}
#casa .bebe .bi{opacity:0}
#casa .bebe .cara-abajo{opacity:0}
#casa .bebe .cara-dormido{opacity:1}
#casa .sorbo{animation:k-sorbo 2.2s ease-in-out infinite}
@keyframes k-sorbo{0%,100%{transform:rotate(14deg) translateY(16px)}45%,70%{transform:rotate(0) translateY(0)}}
#casa .burbuja-voz{opacity:0;transition:opacity .3s}
#casa .voz .burbuja-voz{opacity:1}`;
