// v6: casita de 3 cuartos (juegos, oficina, cuarto), Troco camina entre ellos, perrito, gatico, cometa.
const { chromium } = require('playwright');
const fs = require('fs');
const { DEFS, cachetes, visor, CIAN } = require('./troco4.cjs');
const out = process.argv[2];
const W = 1280;

// ---------- Caras ----------
const ojos = (tipo) => {
  const o = (x) =>
    tipo === 'feliz' ? `<path d="M${x - 15} 5 Q${x} -15 ${x + 15} 5" stroke="${CIAN}" stroke-width="7" fill="none" stroke-linecap="round"/>`
    : tipo === 'dormido' ? `<path d="M${x - 15} 2 Q${x} 10 ${x + 15} 2" stroke="${CIAN}" stroke-width="6" fill="none" stroke-linecap="round"/>`
    : tipo === 'sorpresa' ? `<circle cx="${x}" cy="-2" r="19" fill="${CIAN}"/><circle cx="${x + 6}" cy="-9" r="6" fill="#fff"/>`
    : tipo === 'abajo' ? `<rect x="${x - 12}" y="-8" width="24" height="28" rx="12" fill="${CIAN}"/>`
    : `<g class="parpadea" style="transform-origin:${x}px 0"><rect x="${x - 12}" y="-21" width="24" height="38" rx="12" fill="${CIAN}"/><circle cx="${x + 5}" cy="-11" r="4.5" fill="#fff"/></g>`;
  const boca = tipo === 'sorpresa' ? `<ellipse cx="0" cy="32" rx="9" ry="11" fill="${CIAN}"/>` : tipo === 'dormido' ? `<ellipse cx="0" cy="30" rx="6" ry="4" fill="${CIAN}"/>` : tipo === 'feliz' ? `<path d="M-18 22 Q0 44 18 22 Z" fill="${CIAN}"/>` : `<path d="M-12 24 Q0 36 12 24" stroke="${CIAN}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  return `<g class="cara cara-${tipo}" filter="url(#glow)">${o(-34)}${o(34)}${boca}</g>`;
};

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
const taza = `<g class="obj taza" transform="translate(100 128)"><rect x="-20" y="-16" width="40" height="38" rx="8" fill="#fff"/><path d="M20 -6 q16 0 16 12 q0 12 -16 12" stroke="#fff" stroke-width="6" fill="none"/><ellipse cy="-16" rx="18" ry="5" fill="#6b3519"/></g>`;
const troco = `
  <g class="sombra-t"><ellipse cx="0" cy="164" rx="112" ry="18" fill="#000" opacity=".45" filter="url(#sombra)"/></g>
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
      <g>${['normal', 'feliz', 'dormido', 'sorpresa', 'abajo'].map(ojos).join('')}</g>${cachetes(78, 52, 0.9)}
      <circle r="148" fill="url(#burbuja)"/><circle r="148" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4"/>
      <ellipse cx="-68" cy="-90" rx="44" ry="17" fill="#fff" opacity=".75" transform="rotate(-30 -68 -90)"/><circle cx="-110" cy="-40" r="7" fill="#fff" opacity=".8"/>
      <circle cx="0" cy="-148" r="10" fill="#c9d3e3"/><line x1="0" y1="-150" x2="0" y2="-186" stroke="#c9d3e3" stroke-width="6"/><circle cx="0" cy="-194" r="12" fill="#ff8a4c" class="titila"/>
    </g></g>
    ${frente}
    <g class="efecto zzz" font-family="system-ui" font-weight="800" fill="${CIAN}" filter="url(#glow)"><text x="120" y="-250" font-size="54">z</text><text x="170" y="-310" font-size="40">z</text><text x="210" y="-360" font-size="30">z</text></g>
    <g class="efecto signo" font-family="system-ui" font-weight="900" font-size="90" fill="#ffd36e" filter="url(#glow)"><text x="140" y="-270">!</text></g>
  </g>`;

// ---------- Mascotas ----------
const perrito = `<g class="perro-dentro">
  <ellipse cx="0" cy="62" rx="70" ry="12" fill="#000" opacity=".35" filter="url(#sombra)"/>
  <g class="cola-perro" style="transform-origin:58px 0px"><path d="M58 0 Q96 -30 88 -60" stroke="#c98a4b" stroke-width="16" stroke-linecap="round" fill="none"/></g>
  <ellipse cx="10" cy="10" rx="62" ry="42" fill="url(#g-perro)"/><ellipse cx="0" cy="22" rx="34" ry="22" fill="#fff3df"/>
  <g class="patas-perro"><rect x="-40" y="36" width="20" height="28" rx="9" fill="#c98a4b"/><rect x="30" y="36" width="20" height="28" rx="9" fill="#c98a4b"/></g>
  <g transform="translate(-54 -34)"><ellipse cx="0" cy="0" rx="46" ry="42" fill="url(#g-perro)"/>
    <path class="oreja" d="M-34 -24 Q-62 -10 -46 30 Q-30 10 -22 -16 Z" fill="#8a5a2e"/><path class="oreja" d="M30 -26 Q58 -12 44 28 Q28 8 20 -18 Z" fill="#8a5a2e"/>
    <ellipse cx="-4" cy="14" rx="24" ry="17" fill="#fff3df"/><ellipse cx="-4" cy="6" rx="9" ry="7" fill="#3b2a1e"/><path d="M-4 13 Q-12 22 -20 18 M-4 13 Q4 22 12 18" stroke="#3b2a1e" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="-20" cy="-8" r="6" fill="#1b1b1b"/><circle cx="14" cy="-8" r="6" fill="#1b1b1b"/><circle cx="-18" cy="-10" r="2" fill="#fff"/><circle cx="16" cy="-10" r="2" fill="#fff"/>
    <path class="lengua" d="M-8 24 q4 14 10 0" fill="#ff7a9a"/></g>
  <rect x="-30" y="-6" width="30" height="8" rx="4" fill="#e23b3b" transform="rotate(-20 -54 -34)"/></g>`;
const gatico = `<g class="gato-dentro">
  <ellipse cx="0" cy="44" rx="56" ry="10" fill="#000" opacity=".35" filter="url(#sombra)"/>
  <path class="cola-gato" d="M40 20 Q90 10 80 -40 Q76 -60 90 -66" stroke="url(#g-gato)" stroke-width="14" stroke-linecap="round" fill="none" style="transform-origin:40px 20px"/>
  <ellipse cx="0" cy="14" rx="48" ry="32" fill="url(#g-gato)"/><ellipse cx="-4" cy="22" rx="24" ry="16" fill="#fff1e0"/>
  <g transform="translate(-26 -24)"><path d="M-30 -10 L-26 -46 L-6 -24 Z M24 -12 L22 -48 L4 -26 Z" fill="#f08a3c"/><path d="M-24 -18 L-22 -36 L-12 -24 Z M18 -20 L16 -38 L8 -26 Z" fill="#ffb3c9"/>
    <ellipse cx="-2" cy="0" rx="38" ry="32" fill="url(#g-gato)"/><path d="M-14 -30 l4 10 M-2 -32 l0 10 M10 -30 l-4 10" stroke="#c9622a" stroke-width="4" stroke-linecap="round"/>
    <g class="ojos-gato"><ellipse cx="-14" cy="0" rx="5" ry="7" fill="#1b1b1b"/><ellipse cx="10" cy="0" rx="5" ry="7" fill="#1b1b1b"/></g>
    <path d="M-4 10 l-4 4 h8 Z" fill="#ff7a9a"/><path d="M-4 14 q-6 6 -12 2 M-4 14 q6 6 12 2" stroke="#3b2a1e" stroke-width="2.5" fill="none"/>
    <path d="M-26 10 h-20 M-26 14 l-18 6 M18 10 h20 M18 14 l18 6" stroke="#fff" stroke-width="2"/></g></g>`;
const ovillo = `<g class="ovillo"><circle r="16" fill="#a99cff"/><path d="M-14 -6 q14 10 28 0 M-12 6 q12 -10 24 0 M-6 -14 q6 14 0 28" stroke="#7a6ae0" stroke-width="2.5" fill="none"/><path d="M14 8 q30 10 40 -6" stroke="#a99cff" stroke-width="3" fill="none"/></g>`;
const balon = (cls) => `<g class="${cls}"><circle r="24" fill="#ff8a4c"/><path d="M-24 0 H24 M0 -24 V24 M-17 -17 Q-2 0 -17 17 M17 -17 Q2 0 17 17" stroke="#8a3410" stroke-width="3" fill="none"/><ellipse cx="-8" cy="-10" rx="6" ry="3" fill="#fff" opacity=".4"/></g>`;

// ---------- Casa ----------
const ventana = (x, y, w = 260, h = 190, extra = '') => `<g transform="translate(${x} ${y})"><rect x="-12" y="-12" width="${w + 24}" height="${h + 24}" rx="20" fill="#7a5236"/>
  <rect width="${w}" height="${h}" rx="12" fill="url(#cielo-dia)" class="cielo"/><rect width="${w}" height="${h}" rx="12" fill="url(#cielo)" class="cielo-noche"/>
  <g class="nubes"><ellipse cx="${w * 0.3}" cy="${h * 0.3}" rx="40" ry="16" fill="#fff" opacity=".9"/><ellipse cx="${w * 0.3 + 26}" cy="${h * 0.3 - 8}" rx="26" ry="14" fill="#fff" opacity=".9"/><ellipse cx="${w * 0.75}" cy="${h * 0.55}" rx="34" ry="12" fill="#fff" opacity=".8"/></g>
  <g class="estrellas">${[[30, 30], [90, 60], [170, 26], [220, 90], [60, 120]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="2.4" fill="#fff"/>`).join('')}<circle cx="${w - 50}" cy="44" r="20" fill="#fff4c2"/></g>
  ${extra}<rect x="${w / 2 - 4}" width="8" height="${h}" fill="#7a5236"/><rect y="${h / 2 - 4}" width="${w}" height="8" fill="#7a5236"/></g>`;
const cometa = `<g class="cometa"><path d="M0 -40 L28 0 L0 46 L-28 0 Z" fill="#ff5f7a"/><path d="M0 -40 L0 46 M-28 0 L28 0" stroke="#fff" stroke-width="3"/><path d="M0 -40 L28 0 L0 0 Z" fill="#ffd36e"/>
  <path class="cola-cometa" d="M0 46 q-16 24 0 44 q16 22 -4 44 q-18 20 0 40" stroke="#7cf7ff" stroke-width="4" fill="none"/>${[70, 112, 150].map((y, i) => `<path d="M-8 ${y} l8 -6 l8 6 l-8 6 Z" fill="${['#ffd36e', '#a99cff', '#6be675'][i]}"/>`).join('')}
  <path d="M0 0 L-200 150" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/></g>`;
const lucecitas = (x0, n, y = 46) => Array.from({ length: n }, (_, i) => `<ellipse cx="${x0 + i * 58}" cy="${y + Math.sin(i) * 8}" rx="7" ry="10" fill="${['#ffd36e', '#ff8fb1', CIAN, '#a99cff', '#6be675'][i % 5]}" class="bombillo" style="animation-delay:${(i * 0.37) % 2}s" filter="url(#glow)"/>`).join('');

const casa = `
  <!-- paredes de cada cuarto -->
  <rect x="0" width="${W}" height="600" fill="url(#pared-juegos)"/><rect x="${W}" width="${W}" height="600" fill="url(#pared)"/><rect x="${2 * W}" width="${W}" height="600" fill="url(#pared-cuarto)"/>
  <rect y="600" width="${3 * W}" height="200" fill="url(#piso)"/><rect y="596" width="${3 * W}" height="8" fill="#00000050"/>
  <g stroke="#00000030" stroke-width="2">${[626, 656, 690, 730, 774].map((y) => `<line x1="0" y1="${y}" x2="${3 * W}" y2="${y}"/>`).join('')}</g>
  <rect y="560" width="${3 * W}" height="40" fill="#f1e6da" opacity=".25"/>
  <!-- marcos de las puertas entre cuartos -->
  ${[W, 2 * W].map((x) => `<rect x="${x - 26}" width="52" height="600" fill="#2a2446"/><path d="M${x - 70} 600 L${x - 70} 250 Q${x} 180 ${x + 70} 250 L${x + 70} 600" fill="#1b1730" opacity=".5"/>`).join('')}
  <text x="${W / 2}" y="110" text-anchor="middle" class="rotulo">SALA DE JUEGOS</text><text x="${W * 1.5}" y="110" text-anchor="middle" class="rotulo">OFICINA</text><text x="${W * 2.5}" y="110" text-anchor="middle" class="rotulo">CUARTO</text>

  <!-- ===== SALA DE JUEGOS ===== -->
  ${lucecitas(40, 21)}
  ${ventana(420, 150, 320, 220, `<g transform="translate(240 70)">${cometa}</g>`)}
  <g transform="translate(70 150)" filter="url(#suave)"><rect width="130" height="92" rx="12" fill="#fafafa"/><rect x="40" y="40" width="50" height="38" rx="4" fill="none" stroke="#e2611f" stroke-width="5"/><ellipse cx="65" cy="108" rx="38" ry="8" fill="none" stroke="#e2611f" stroke-width="7"/><path d="M30 110 L42 160 L54 112 L65 162 L76 112 L88 160 L100 110" fill="none" stroke="#ffffffcc" stroke-width="3"/></g>
  <g transform="translate(900 360)"><rect x="-10" y="150" width="300" height="90" rx="12" fill="url(#madera)"/><rect width="280" height="160" rx="14" fill="#1b1d2c"/><rect x="12" y="12" width="256" height="136" rx="6" fill="#0d3b4f" class="tv"/>
    <rect x="40" y="96" width="30" height="30" rx="6" fill="#6be675" class="pj"/><rect x="0" y="0" width="256" height="10" fill="none"/><circle cx="200" cy="60" r="16" fill="#ffd36e"/><rect x="12" y="126" width="256" height="22" fill="#3a7d5a"/>
    <rect x="96" y="196" width="80" height="26" rx="12" fill="#2a2f45"/><circle cx="114" cy="209" r="6" fill="#ff5f5f"/><circle cx="158" cy="209" r="6" fill="${CIAN}"/></g>
  <g transform="translate(240 604)"><ellipse cy="0" rx="112" ry="13" fill="#000" opacity=".3"/><path d="M-104 -4 Q-118 -96 -30 -112 Q56 -122 98 -62 Q114 -22 102 -4 Q0 8 -104 -4 Z" fill="#ff8fb1"/><path d="M-80 -60 Q-10 -96 70 -60" stroke="#fff" stroke-opacity=".28" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M-30 -110 Q-10 -60 -40 -6" stroke="#e2709a" stroke-width="4" fill="none"/></g>
  <ellipse cx="640" cy="720" rx="380" ry="62" fill="url(#tapete)"/>

  <!-- ===== OFICINA ===== -->
  ${lucecitas(W + 40, 21, 40)}
  ${ventana(W + 120, 140, 240, 180)}
  <g transform="translate(${W + 900} 140)"><rect width="230" height="160" rx="10" fill="#c9965f"/><rect x="10" y="10" width="210" height="140" rx="6" fill="#e9c896"/>
    ${[[20, 20, '#ffd36e', 'Jira'], [90, 24, '#ff8fb1', 'MAIA'], [158, 18, CIAN, 'GA4'], [30, 84, '#a99cff', 'Mi Semana'], [120, 86, '#6be675', 'QA']].map(([x, y, c, t]) => `<g transform="translate(${x} ${y}) rotate(${(x % 7) - 3})"><rect width="${t.length > 5 ? 90 : 56}" height="46" fill="${c}"/><text x="8" y="28" font-family="system-ui" font-weight="700" font-size="15" fill="#2b2410">${t}</text></g>`).join('')}
    <circle cx="40" cy="22" r="5" fill="#e23b3b"/><circle cx="118" cy="26" r="5" fill="#e23b3b"/></g>
  <g transform="translate(${W + 120} 400)"><rect y="80" width="200" height="14" rx="6" fill="url(#madera)"/><rect x="16" y="22" width="22" height="58" rx="3" fill="#ff8fb1"/><rect x="42" y="32" width="18" height="48" rx="3" fill="${CIAN}"/><g class="libro-estante" transform="rotate(8 76 80)"><rect x="64" y="14" width="24" height="66" rx="3" fill="#ffd36e"/><rect x="64" y="24" width="24" height="6" fill="#e0a92e"/><rect x="64" y="62" width="24" height="6" fill="#e0a92e"/></g>
    <rect x="130" y="44" width="34" height="36" rx="6" fill="#e2734a"/><path d="M147 44 Q130 10 116 4 M147 44 Q152 0 170 -6 M147 44 Q162 18 186 18" stroke="#5fbf6b" stroke-width="8" fill="none" stroke-linecap="round"/></g>
  <!-- silla y escritorio (parte de atrás) -->
  <g transform="translate(${W + 640} 600)"><path d="M-110 -260 Q-110 -320 0 -320 Q110 -320 110 -260 L100 -120 L-100 -120 Z" fill="#6b5bd6"/><path d="M-90 -250 Q0 -300 90 -250" stroke="#fff" stroke-opacity=".2" stroke-width="10" fill="none"/></g>
  <g transform="translate(${W + 640} 600)" class="escritorio-atras"><rect x="-300" y="-150" width="600" height="26" rx="10" fill="url(#madera)"/><rect x="-280" y="-124" width="26" height="124" fill="#8a5a3c"/><rect x="254" y="-124" width="26" height="124" fill="#8a5a3c"/>
    <g transform="translate(220 -150)"><rect x="-4" y="-60" width="8" height="60" fill="#2c2840"/><path d="M-30 -60 L30 -60 L18 -96 L-18 -96 Z" fill="#ffcf7a"/></g>
    <g transform="translate(-170 -150)" class="taza-mesa">${pocillo(true, true)}</g></g>

  <!-- ===== CUARTO ===== -->
  ${ventana(2 * W + 860, 150, 240, 180)}
  <g class="zzz-cama" font-family="system-ui" font-weight="800" fill="${CIAN}" filter="url(#glow)"><text x="${2 * W + 330}" y="350" font-size="40">z</text><text x="${2 * W + 360}" y="310" font-size="30">z</text><text x="${2 * W + 384}" y="278" font-size="22">z</text></g>
  <g transform="translate(${2 * W + 150} 110)"><rect width="150" height="110" rx="8" fill="#f1e6da"/><rect x="10" y="10" width="130" height="90" fill="#1d2550"/><circle cx="104" cy="38" r="16" fill="#fff4c2"/><path d="M10 100 L50 60 L80 84 L110 56 L140 100 Z" fill="#2f3a7a"/></g>
  <!-- cama (parte de atrás) -->
  <g transform="translate(${2 * W + 520} 600)"><rect x="-260" y="-300" width="40" height="300" rx="16" fill="#8a5a3c"/><path d="M-260 -300 Q-200 -340 -140 -300 L-140 -120 L-260 -120 Z" fill="#a06a46"/>
    <rect x="-240" y="-140" width="520" height="90" rx="20" fill="#f1e6da"/><rect x="-232" y="-200" width="150" height="70" rx="30" fill="#fff"/>
    <rect x="240" y="-170" width="30" height="170" rx="12" fill="#8a5a3c"/><rect x="-250" y="-60" width="530" height="60" rx="14" fill="#7a4e33"/></g>
  <g transform="translate(${2 * W + 930} 470)"><rect x="-60" y="0" width="120" height="130" rx="12" fill="url(#madera)"/><rect x="-6" y="-80" width="12" height="80" fill="#2c2840"/><path d="M-40 -80 L40 -80 L26 -126 L-26 -126 Z" fill="#ffcf7a" class="lampara-noche"/>
    <circle cx="0" cy="60" r="6" fill="#5b3a26"/></g>
`;
// partes que van delante de Troco (solo se ven cuando está sentado / acostado)
const delante = `
  <g transform="translate(${W + 640} 600)" class="escritorio-frente"><rect x="-300" y="-150" width="600" height="26" rx="10" fill="url(#madera)"/><rect x="-260" y="-124" width="520" height="92" rx="10" fill="#9a6644"/><rect x="-240" y="-110" width="220" height="70" rx="8" fill="#a8734f"/><rect x="20" y="-110" width="220" height="70" rx="8" fill="#a8734f"/><circle cx="-130" cy="-74" r="6" fill="#ffd36e"/><circle cx="130" cy="-74" r="6" fill="#ffd36e"/>
    <g transform="translate(0 -150)"><path d="M-100 0 L-84 -64 L84 -64 L100 0 Z" fill="#d7dde8"/><circle cx="0" cy="-32" r="11" fill="#fff" opacity=".8"/><rect x="-120" y="-4" width="240" height="10" rx="5" fill="#b9c2d0"/></g></g>
  <g transform="translate(${2 * W + 520} 600)" class="cobija"><path d="M-150 -150 Q60 -190 270 -150 L280 -50 L-160 -50 Z" fill="url(#cobija)"/><path d="M-150 -150 Q60 -190 270 -150" stroke="#fff" stroke-opacity=".3" stroke-width="10" fill="none"/>
    ${[-60, 40, 140, 220].map((x, i) => `<circle cx="${x}" cy="-110" r="10" fill="#fff" opacity=".35"/>`).join('')}</g>`;

const DEFS_EXTRA = `<defs>
  <linearGradient id="pared-juegos" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f4a5a"/><stop offset="1" stop-color="#2d6370"/></linearGradient>
  <linearGradient id="pared-cuarto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2350"/><stop offset="1" stop-color="#43306b"/></linearGradient>
  <linearGradient id="cielo-dia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc3ff"/><stop offset="1" stop-color="#cdeeff"/></linearGradient>
  <radialGradient id="g-perro" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#f0c088"/><stop offset="1" stop-color="#c98a4b"/></radialGradient>
  <radialGradient id="g-gato" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#ffb46b"/><stop offset="1" stop-color="#e2731f"/></radialGradient>
  <linearGradient id="cobija" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f7bff"/><stop offset="1" stop-color="#5b48c9"/></linearGradient>
</defs>`;

const CSS = `
  body{margin:0;background:#000;overflow:hidden} svg{display:block}
  .rotulo{font:800 22px system-ui;fill:#ffffff33;letter-spacing:.3em}
  .mundo{transition:transform 2.6s cubic-bezier(.55,0,.25,1)}
  .noche-capa{opacity:0;transition:opacity 2s;pointer-events:none} .noche .noche-capa{opacity:.45}
  .cielo-noche,.estrellas{opacity:0;transition:opacity 2s} .noche .cielo-noche,.noche .estrellas{opacity:1} .noche .nubes,.noche .cometa{opacity:0}
  .parpadea{animation:parpadea 4s infinite} @keyframes parpadea{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
  .titila{animation:luz .8s ease-in-out infinite alternate} @keyframes luz{to{opacity:.3}}
  .bombillo{animation:luz 2s ease-in-out infinite alternate}
  .nubes{animation:nubes 18s linear infinite alternate} @keyframes nubes{to{transform:translateX(40px)}}
  .cometa{animation:cometa 3s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center} @keyframes cometa{0%{transform:translate(0,0) rotate(-8deg)}100%{transform:translate(-30px,18px) rotate(10deg)}}
  .cola-cometa{animation:colac 1.2s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:top} @keyframes colac{to{transform:skewX(12deg)}}
  .vapor{animation:vapor 2.4s ease-out infinite} @keyframes vapor{0%{opacity:0;transform:translateY(8px)}30%{opacity:.8}100%{opacity:0;transform:translateY(-22px)}}
  .pj{animation:pj 1.4s ease-in-out infinite} @keyframes pj{50%{transform:translate(150px,-40px)}}
  /* Troco */
  .troco{transition:transform var(--dur,2.6s) cubic-bezier(.55,0,.25,1)}
  .todo{animation:respira 3s ease-in-out infinite} @keyframes respira{50%{transform:translateY(-4px) scale(1.01,.99)}}
  .cara,.obj,.efecto{opacity:0;transition:opacity .25s} .cara-normal{opacity:1}
  .brazo,.cabeza,.pierna{transition:transform .5s cubic-bezier(.4,0,.2,1)}
  .camina .pi{animation:pierna .5s ease-in-out infinite alternate}.camina .pd{animation:pierna .5s ease-in-out infinite alternate-reverse}
  @keyframes pierna{from{transform:rotate(-16deg)}to{transform:rotate(16deg)}}
  .camina .bi{animation:braz .5s ease-in-out infinite alternate}.camina .bd{animation:braz .5s ease-in-out infinite alternate-reverse}
  @keyframes braz{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
  .camina .todo{animation:paso .25s ease-in-out infinite alternate} @keyframes paso{to{transform:translateY(-8px)}}
  .saluda .bd{animation:ola .9s ease-in-out infinite} @keyframes ola{0%,100%{transform:rotate(-150deg)}50%{transform:rotate(-118deg)}}
  .saluda .cara-normal{opacity:0}.saluda .cara-feliz{opacity:1}
  .sorpresa .cara-normal{opacity:0}.sorpresa .cara-sorpresa{opacity:1}.sorpresa .signo{opacity:1}.sorpresa .todo{animation:susto .45s ease-out}@keyframes susto{40%{transform:translateY(-40px)}}
  .lanza .bd{animation:lanza 1.4s ease-in-out infinite} @keyframes lanza{0%,100%{transform:rotate(-20deg)}30%{transform:rotate(-160deg)}50%{transform:rotate(-60deg)}}
  .lanza .cara-normal{opacity:0}.lanza .cara-feliz{opacity:1}
  .tira .bd{transform:rotate(-165deg)}.tira .bi{transform:rotate(165deg)}.tira .todo{animation:salto 1.2s ease-in-out}@keyframes salto{40%{transform:translateY(-60px)}}
  .celebra .bd{animation:fest .45s ease-in-out infinite alternate}.celebra .bi{animation:fest2 .45s ease-in-out infinite alternate}.celebra .todo{animation:brinca .45s ease-in-out infinite alternate}
  @keyframes fest{from{transform:rotate(-165deg)}to{transform:rotate(-130deg)}} @keyframes fest2{from{transform:rotate(165deg)}to{transform:rotate(130deg)}} @keyframes brinca{to{transform:translateY(-30px)}}
  .celebra .cara-normal{opacity:0}.celebra .cara-feliz{opacity:1}
  .sentado .bd{animation:teclea .22s ease-in-out infinite alternate}.sentado .bi{animation:teclea2 .22s ease-in-out infinite alternate .1s}
  @keyframes teclea{from{transform:rotate(38deg)}to{transform:rotate(46deg)}} @keyframes teclea2{from{transform:rotate(-38deg)}to{transform:rotate(-46deg)}}
  .sentado .cara-normal{opacity:0}.sentado .cara-abajo{opacity:1}
  .escucha .bd,.escucha .bi{animation:none}.escucha .cara-abajo{opacity:0}.escucha .cara-feliz{opacity:1}.escucha .cabeza{transform:rotate(-6deg)}
  .escritorio-frente{opacity:0;transition:opacity .4s}.sentado .escritorio-frente{opacity:1}
  .cobija{opacity:0;transition:opacity .6s}.acostado .cobija{opacity:1}
  .acostado .cara-normal{opacity:0}.acostado .cara-dormido{opacity:1}.zzz-cama{opacity:0;transition:opacity .6s}.acostado .zzz-cama{opacity:1;animation:flota 2s ease-in-out infinite}.acostado .todo{animation:respira 4s ease-in-out infinite}
  @keyframes flota{50%{transform:translateY(-14px)}}
  /* mascotas */
  .perro,.gato,.balon-p,.ovillo-g{transition:transform var(--pdur,1.6s) cubic-bezier(.5,0,.3,1)}
  .cola-perro{animation:cola .35s ease-in-out infinite alternate} @keyframes cola{from{transform:rotate(-18deg)}to{transform:rotate(22deg)}}
  .corre .perro-dentro{animation:galope .3s ease-in-out infinite alternate} @keyframes galope{to{transform:translateY(-14px) rotate(-4deg)}}
  .lengua{animation:luz .4s ease-in-out infinite alternate}
  .cola-gato{animation:colag 1.6s ease-in-out infinite alternate} @keyframes colag{to{transform:rotate(18deg)}}
  .gato-juega .gato-dentro{animation:salta-gato 1s ease-in-out infinite} @keyframes salta-gato{30%{transform:translate(20px,-30px) rotate(-10deg)}60%{transform:translate(30px,0)}}
  .gato-duerme .ojos-gato{transform:scaleY(.15);transform-origin:-2px 0;transform-box:fill-box}
  .obj2{opacity:0;transition:opacity .25s}
  .mano{transition:transform .3s}
  .confeti{opacity:0}.celebra .confeti{opacity:1}
  .celebra .confeti rect{animation:cae 2s cubic-bezier(.3,.2,.6,1) both;transform-box:fill-box;transform-origin:center}
  @keyframes cae{from{transform:translate(0,0) rotate(0)}to{transform:translate(var(--dx),880px) rotate(900deg)}}
  .vapor.v2{animation-delay:1.2s}
  /* coger el libro */
  .agarra .bi{opacity:0}.agarra .alcanza-capa{opacity:1}.estira{animation:estira 1s cubic-bezier(.4,0,.2,1) both}@keyframes estira{from{transform:scaleX(.45)}to{transform:scaleX(1)}}.tiene-libro .libro-alcanza{opacity:1}.agarra .cara-normal{opacity:0}.agarra .cara-feliz{opacity:1}.agarra .cabeza{transform:rotate(-10deg)}
  .tiene-libro .libro-mano{opacity:1}.tiene-libro .libro-estante{opacity:0}
  .libro-estante{transition:opacity .2s}
  .lee .libro-mano{opacity:0}.lee .lee-capa{opacity:1}.lee .bi{transform:rotate(-28deg)}.lee .bd{transform:rotate(28deg)}
  .lee .cara-normal{opacity:0}.lee .cara-abajo{opacity:1}.lee .cabeza{animation:asiente 1.6s ease-in-out infinite}
  @keyframes asiente{50%{transform:rotate(4deg) translateY(4px)}}
  .hoja{transform-box:view-box;transform-origin:0 0;animation:pasa 3s ease-in-out infinite 1s}
  @keyframes pasa{0%,60%{transform:scaleX(1)}80%,100%{transform:scaleX(-1)}}
  /* tomar café */
  .taza-mesa{transition:opacity .2s}.bebe .taza-mesa{opacity:0}
  .bebe .bebe-capa{opacity:1}.bebe .bi{opacity:0}
  .bebe .cara-abajo{opacity:0}.bebe .cara-dormido{opacity:1}
  .sorbo{animation:sorbo 2.2s ease-in-out infinite}@keyframes sorbo{0%,100%{transform:rotate(14deg) translateY(16px)}45%,70%{transform:rotate(0) translateY(0)}}
  .letrero{font:700 34px system-ui;fill:#fff;paint-order:stroke;stroke:#0009;stroke-width:8px}
  .burbuja-voz{opacity:0;transition:opacity .3s}.voz .burbuja-voz{opacity:1}
`;

// Guion del video: [segundos, función]
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
<svg id="esc" class="" width="1280" height="800" viewBox="0 0 1280 800" xmlns="http://www.w3.org/2000/svg">${DEFS}${DEFS_EXTRA}
  <g class="mundo" id="mundo">
    ${casa}
    <g class="balon-p" id="balon">${balon('')}</g>
    <g class="ovillo-g" id="ovillo">${ovillo}</g>
    <g class="troco" id="troco">${troco}</g>
    ${delante}
    <g class="gato" id="gato">${gatico}</g>
    <g class="perro" id="perro">${perrito}</g>
  </g>
  <g class="confeti"><rect x="683" y="-30" width="10" height="8" rx="2" fill="#ff8a4c" style="animation-delay:0.04s;animation-duration:2.39s;--dx:-96px"/><rect x="768" y="-30" width="14" height="6" rx="2" fill="#6be675" style="animation-delay:0.19s;animation-duration:1.50s;--dx:-13px"/><rect x="163" y="-30" width="10" height="6" rx="2" fill="#6be675" style="animation-delay:0.38s;animation-duration:2.39s;--dx:-89px"/><rect x="477" y="-30" width="14" height="18" rx="2" fill="#6be675" style="animation-delay:0.85s;animation-duration:2.09s;--dx:-19px"/><rect x="121" y="-30" width="10" height="6" rx="2" fill="#6be675" style="animation-delay:0.77s;animation-duration:1.75s;--dx:-84px"/><rect x="1127" y="-30" width="10" height="18" rx="2" fill="#7cf7ff" style="animation-delay:0.50s;animation-duration:2.22s;--dx:-94px"/><rect x="1211" y="-30" width="14" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.34s;animation-duration:2.06s;--dx:-104px"/><rect x="1175" y="-30" width="10" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.45s;animation-duration:2.04s;--dx:78px"/><rect x="663" y="-30" width="12" height="18" rx="2" fill="#a99cff" style="animation-delay:0.33s;animation-duration:1.70s;--dx:-74px"/><rect x="519" y="-30" width="10" height="18" rx="2" fill="#7cf7ff" style="animation-delay:0.47s;animation-duration:2.45s;--dx:66px"/><rect x="939" y="-30" width="12" height="18" rx="2" fill="#ffd36e" style="animation-delay:0.11s;animation-duration:1.90s;--dx:73px"/><rect x="720" y="-30" width="10" height="8" rx="2" fill="#a99cff" style="animation-delay:0.04s;animation-duration:2.20s;--dx:75px"/><rect x="1162" y="-30" width="14" height="8" rx="2" fill="#7cf7ff" style="animation-delay:0.63s;animation-duration:2.11s;--dx:28px"/><rect x="954" y="-30" width="10" height="6" rx="2" fill="#7cf7ff" style="animation-delay:0.43s;animation-duration:2.20s;--dx:-105px"/><rect x="654" y="-30" width="14" height="18" rx="2" fill="#ff8a4c" style="animation-delay:0.74s;animation-duration:1.74s;--dx:-22px"/><rect x="730" y="-30" width="10" height="8" rx="2" fill="#7cf7ff" style="animation-delay:0.15s;animation-duration:1.54s;--dx:-105px"/><rect x="466" y="-30" width="12" height="6" rx="2" fill="#ff8a4c" style="animation-delay:0.22s;animation-duration:1.87s;--dx:103px"/><rect x="1036" y="-30" width="10" height="6" rx="2" fill="#a99cff" style="animation-delay:0.36s;animation-duration:1.73s;--dx:-85px"/><rect x="901" y="-30" width="14" height="8" rx="2" fill="#ff8a4c" style="animation-delay:0.37s;animation-duration:1.83s;--dx:106px"/><rect x="799" y="-30" width="10" height="6" rx="2" fill="#ffd36e" style="animation-delay:0.16s;animation-duration:1.68s;--dx:-61px"/><rect x="44" y="-30" width="12" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.24s;animation-duration:1.40s;--dx:-13px"/><rect x="1114" y="-30" width="12" height="18" rx="2" fill="#6be675" style="animation-delay:0.29s;animation-duration:1.55s;--dx:99px"/><rect x="1075" y="-30" width="14" height="18" rx="2" fill="#ff8a4c" style="animation-delay:0.67s;animation-duration:1.95s;--dx:102px"/><rect x="1165" y="-30" width="12" height="8" rx="2" fill="#a99cff" style="animation-delay:0.35s;animation-duration:1.98s;--dx:-18px"/><rect x="147" y="-30" width="10" height="6" rx="2" fill="#ff8fb1" style="animation-delay:0.40s;animation-duration:1.53s;--dx:33px"/><rect x="127" y="-30" width="10" height="6" rx="2" fill="#6be675" style="animation-delay:0.14s;animation-duration:1.52s;--dx:-27px"/><rect x="72" y="-30" width="10" height="6" rx="2" fill="#6be675" style="animation-delay:0.34s;animation-duration:2.16s;--dx:-32px"/><rect x="1253" y="-30" width="12" height="8" rx="2" fill="#ffd36e" style="animation-delay:0.10s;animation-duration:1.99s;--dx:-1px"/><rect x="1003" y="-30" width="12" height="8" rx="2" fill="#ffd36e" style="animation-delay:0.13s;animation-duration:2.30s;--dx:69px"/><rect x="562" y="-30" width="12" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.46s;animation-duration:1.65s;--dx:15px"/><rect x="760" y="-30" width="10" height="18" rx="2" fill="#6be675" style="animation-delay:0.82s;animation-duration:2.31s;--dx:-44px"/><rect x="206" y="-30" width="14" height="8" rx="2" fill="#6be675" style="animation-delay:0.33s;animation-duration:1.60s;--dx:77px"/><rect x="476" y="-30" width="14" height="18" rx="2" fill="#6be675" style="animation-delay:0.30s;animation-duration:1.67s;--dx:87px"/><rect x="419" y="-30" width="10" height="8" rx="2" fill="#ff8a4c" style="animation-delay:0.72s;animation-duration:1.64s;--dx:6px"/><rect x="748" y="-30" width="14" height="6" rx="2" fill="#ffd36e" style="animation-delay:0.71s;animation-duration:1.97s;--dx:-71px"/><rect x="1259" y="-30" width="12" height="8" rx="2" fill="#ff8a4c" style="animation-delay:0.89s;animation-duration:2.55s;--dx:-27px"/><rect x="184" y="-30" width="10" height="6" rx="2" fill="#ff8fb1" style="animation-delay:0.42s;animation-duration:1.81s;--dx:3px"/><rect x="23" y="-30" width="12" height="18" rx="2" fill="#7cf7ff" style="animation-delay:0.72s;animation-duration:1.50s;--dx:49px"/><rect x="265" y="-30" width="12" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.43s;animation-duration:1.61s;--dx:82px"/><rect x="700" y="-30" width="10" height="18" rx="2" fill="#a99cff" style="animation-delay:0.42s;animation-duration:2.29s;--dx:-99px"/><rect x="345" y="-30" width="10" height="6" rx="2" fill="#ffd36e" style="animation-delay:0.14s;animation-duration:2.49s;--dx:86px"/><rect x="319" y="-30" width="14" height="18" rx="2" fill="#a99cff" style="animation-delay:0.59s;animation-duration:1.82s;--dx:20px"/><rect x="1142" y="-30" width="10" height="6" rx="2" fill="#ffd36e" style="animation-delay:0.72s;animation-duration:2.27s;--dx:-94px"/><rect x="1098" y="-30" width="14" height="6" rx="2" fill="#a99cff" style="animation-delay:0.89s;animation-duration:1.63s;--dx:103px"/><rect x="452" y="-30" width="10" height="8" rx="2" fill="#ff8fb1" style="animation-delay:0.26s;animation-duration:1.69s;--dx:30px"/><rect x="687" y="-30" width="12" height="18" rx="2" fill="#a99cff" style="animation-delay:0.75s;animation-duration:1.47s;--dx:69px"/><rect x="744" y="-30" width="12" height="18" rx="2" fill="#6be675" style="animation-delay:0.73s;animation-duration:2.02s;--dx:91px"/><rect x="1047" y="-30" width="10" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.47s;animation-duration:1.42s;--dx:-8px"/><rect x="395" y="-30" width="14" height="6" rx="2" fill="#ff8fb1" style="animation-delay:0.16s;animation-duration:1.97s;--dx:65px"/><rect x="266" y="-30" width="14" height="6" rx="2" fill="#7cf7ff" style="animation-delay:0.61s;animation-duration:2.04s;--dx:3px"/><rect x="237" y="-30" width="14" height="6" rx="2" fill="#ff8fb1" style="animation-delay:0.17s;animation-duration:1.45s;--dx:-95px"/><rect x="1059" y="-30" width="12" height="18" rx="2" fill="#ffd36e" style="animation-delay:0.68s;animation-duration:2.49s;--dx:-7px"/><rect x="686" y="-30" width="14" height="18" rx="2" fill="#6be675" style="animation-delay:0.46s;animation-duration:2.23s;--dx:-5px"/><rect x="1060" y="-30" width="14" height="8" rx="2" fill="#6be675" style="animation-delay:0.85s;animation-duration:2.24s;--dx:104px"/><rect x="551" y="-30" width="14" height="6" rx="2" fill="#a99cff" style="animation-delay:0.12s;animation-duration:1.55s;--dx:-7px"/><rect x="667" y="-30" width="10" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.39s;animation-duration:1.66s;--dx:-43px"/><rect x="270" y="-30" width="10" height="18" rx="2" fill="#ff8a4c" style="animation-delay:0.59s;animation-duration:1.57s;--dx:106px"/><rect x="301" y="-30" width="12" height="6" rx="2" fill="#ff8a4c" style="animation-delay:0.86s;animation-duration:1.88s;--dx:4px"/><rect x="353" y="-30" width="14" height="6" rx="2" fill="#ff8fb1" style="animation-delay:0.64s;animation-duration:2.59s;--dx:-17px"/><rect x="714" y="-30" width="12" height="6" rx="2" fill="#7cf7ff" style="animation-delay:0.29s;animation-duration:2.27s;--dx:-116px"/><rect x="712" y="-30" width="14" height="8" rx="2" fill="#a99cff" style="animation-delay:0.63s;animation-duration:1.86s;--dx:12px"/><rect x="625" y="-30" width="14" height="6" rx="2" fill="#ffd36e" style="animation-delay:0.89s;animation-duration:2.35s;--dx:104px"/><rect x="234" y="-30" width="10" height="8" rx="2" fill="#7cf7ff" style="animation-delay:0.04s;animation-duration:2.33s;--dx:-51px"/><rect x="285" y="-30" width="12" height="18" rx="2" fill="#7cf7ff" style="animation-delay:0.37s;animation-duration:2.04s;--dx:11px"/><rect x="1188" y="-30" width="12" height="18" rx="2" fill="#7cf7ff" style="animation-delay:0.08s;animation-duration:1.47s;--dx:56px"/><rect x="395" y="-30" width="12" height="6" rx="2" fill="#7cf7ff" style="animation-delay:0.84s;animation-duration:2.16s;--dx:85px"/><rect x="553" y="-30" width="10" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.06s;animation-duration:2.44s;--dx:-4px"/><rect x="43" y="-30" width="12" height="18" rx="2" fill="#a99cff" style="animation-delay:0.83s;animation-duration:1.72s;--dx:-87px"/><rect x="108" y="-30" width="14" height="18" rx="2" fill="#ff8fb1" style="animation-delay:0.84s;animation-duration:2.56s;--dx:-53px"/><rect x="123" y="-30" width="10" height="6" rx="2" fill="#7cf7ff" style="animation-delay:0.57s;animation-duration:2.04s;--dx:-68px"/><rect x="613" y="-30" width="12" height="18" rx="2" fill="#ff8a4c" style="animation-delay:0.16s;animation-duration:1.82s;--dx:-116px"/><rect x="532" y="-30" width="10" height="6" rx="2" fill="#ffd36e" style="animation-delay:0.66s;animation-duration:2.06s;--dx:-72px"/><rect x="1073" y="-30" width="12" height="6" rx="2" fill="#a99cff" style="animation-delay:0.10s;animation-duration:2.38s;--dx:-10px"/><rect x="1033" y="-30" width="14" height="8" rx="2" fill="#6be675" style="animation-delay:0.28s;animation-duration:1.66s;--dx:-62px"/><rect x="721" y="-30" width="10" height="18" rx="2" fill="#ff8a4c" style="animation-delay:0.57s;animation-duration:1.89s;--dx:-32px"/><rect x="131" y="-30" width="10" height="6" rx="2" fill="#ffd36e" style="animation-delay:0.56s;animation-duration:2.46s;--dx:-10px"/><rect x="354" y="-30" width="10" height="6" rx="2" fill="#ff8a4c" style="animation-delay:0.76s;animation-duration:2.44s;--dx:51px"/><rect x="597" y="-30" width="14" height="6" rx="2" fill="#ff8a4c" style="animation-delay:0.26s;animation-duration:1.95s;--dx:-80px"/><rect x="570" y="-30" width="12" height="6" rx="2" fill="#7cf7ff" style="animation-delay:0.33s;animation-duration:1.79s;--dx:20px"/><rect x="682" y="-30" width="10" height="6" rx="2" fill="#7cf7ff" style="animation-delay:0.20s;animation-duration:1.62s;--dx:-35px"/><rect x="801" y="-30" width="10" height="8" rx="2" fill="#7cf7ff" style="animation-delay:0.45s;animation-duration:1.64s;--dx:9px"/><rect x="30" y="-30" width="10" height="8" rx="2" fill="#ffd36e" style="animation-delay:0.13s;animation-duration:2.10s;--dx:-20px"/><rect x="66" y="-30" width="12" height="8" rx="2" fill="#ff8a4c" style="animation-delay:0.21s;animation-duration:2.10s;--dx:15px"/><rect x="337" y="-30" width="14" height="18" rx="2" fill="#6be675" style="animation-delay:0.35s;animation-duration:1.79s;--dx:6px"/><rect x="326" y="-30" width="12" height="18" rx="2" fill="#6be675" style="animation-delay:0.58s;animation-duration:1.45s;--dx:93px"/><rect x="1070" y="-30" width="14" height="8" rx="2" fill="#ff8a4c" style="animation-delay:0.63s;animation-duration:2.01s;--dx:112px"/><rect x="1092" y="-30" width="14" height="18" rx="2" fill="#ffd36e" style="animation-delay:0.74s;animation-duration:2.10s;--dx:108px"/><rect x="490" y="-30" width="10" height="6" rx="2" fill="#ffd36e" style="animation-delay:0.12s;animation-duration:1.83s;--dx:-94px"/><rect x="791" y="-30" width="12" height="18" rx="2" fill="#ffd36e" style="animation-delay:0.56s;animation-duration:2.15s;--dx:54px"/><rect x="520" y="-30" width="12" height="8" rx="2" fill="#ffd36e" style="animation-delay:0.41s;animation-duration:1.48s;--dx:118px"/></g>
  <rect class="noche-capa" width="1280" height="800" fill="#0b0f2e" opacity=".5"/>
  <g class="burbuja-voz"><rect x="40" y="30" width="430" height="70" rx="35" fill="#fff"/><text x="80" y="76" font-family="system-ui" font-size="30" font-weight="700" fill="#1b1d2c">🎙 «Hola Troco, ¿me ayudas?»</text></g>
  <text id="letrero" class="letrero" x="640" y="770" text-anchor="middle"></text>
</svg>
<script>
  const $ = (id) => document.getElementById(id);
  const esc = $('esc');
  const estado = new Set();
  const pon = (...c) => c.forEach((x) => estado.add(x));
  const quita = (...c) => c.forEach((x) => estado.delete(x));
  const pinta = () => esc.setAttribute('class', [...estado].join(' '));
  const camara = (cuarto, zoom = 1, cx = 640, cy = 560) => ($('mundo').style.transform = 'translate(' + (640 - (cuarto * 1280 + cx) * zoom) + 'px,' + (cy - cy * zoom) + 'px) scale(' + zoom + ')');
  const mueve = (id, x, y, s = 1, dur, rot = 0) => { const el = $(id); if (dur) el.style.setProperty(id === 'troco' ? '--dur' : '--pdur', dur + 's'); el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ') rotate(' + rot + 'deg)'; };
  const letrero = (t) => ($('letrero').textContent = t);
  const T = 0.62; // tamaño de Troco en el cuarto
  const W = 1280;
  window.guion = [
    [0, () => { camara(0); mueve('troco', 520, 470, T, 0.01); mueve('perro', 860, 650, 1, 0.01); mueve('gato', 330, 660, 1, 0.01); mueve('ovillo', 400, 690, 1, 0.01); mueve('balon', 600, 560, 1, 0.01); $('gato').classList.add('gato-juega'); letrero('Sala de juegos: juega mientras no le hablas'); pon('lanza'); pinta(); }],
    [1.2, () => { mueve('balon', 1000, 690, 1, 1.2); }],
    [1.4, () => { $('perro').classList.add('corre'); mueve('perro', 1040, 680, 1, 1.2); }],
    [2.8, () => { mueve('balon', 640, 690, 1, 1.4); mueve('perro', 700, 670, 1, 1.4); }],
    [4.4, () => { $('perro').classList.remove('corre'); quita('lanza'); pon('tira'); pinta(); mueve('troco', 200, 480, T, 1.4); mueve('balon', 240, 420, 1, 1.4); }],
    [6.0, () => { mueve('balon', 135, 260, 1, 0.7); }],
    [6.8, () => { mueve('balon', 140, 690, 1, 0.8); quita('tira'); pon('celebra'); pinta(); letrero('¡Encestó! 🎉'); }],
    [9.0, () => { quita('celebra'); pon('voz', 'sorpresa'); pinta(); letrero('Le hablas…'); }],
    [10.2, () => { quita('sorpresa'); pon('saluda'); pinta(); letrero('«¡Voy, parce!»'); }],
    [11.4, () => { quita('saluda', 'voz'); pon('camina'); pinta(); letrero('Camina a su oficina'); camara(1); mueve('troco', W + 305, 470, T, 2.8); mueve('gato', W + 900, 660, 1, 3.2); $('gato').classList.remove('gato-juega'); }],
    [14.3, () => { quita('camina'); pon('agarra'); pinta(); camara(1, 1.5, 290, 430); letrero('Coge un libro para buscarte la info'); }],
    [15.3, () => { pon('tiene-libro'); pinta(); }],
    [16.2, () => { quita('agarra'); pon('lee'); pinta(); letrero('Lo lee…'); }],
    [20.0, () => { quita('lee'); pon('agarra'); pinta(); letrero('Lo vuelve a guardar'); }],
    [20.9, () => { quita('tiene-libro'); pinta(); }],
    [21.6, () => { quita('agarra'); pon('camina'); pinta(); camara(1); mueve('troco', W + 640, 470, T, 1.6); letrero('Va a su escritorio'); }],
    [23.3, () => { quita('camina'); pon('sentado'); pinta(); mueve('troco', W + 640, 372, T, 0.6); letrero('Se sienta en su escritorio'); }],
    [24.2, () => { camara(1, 1.45, 640, 440); mueve('gato', W + 900, 452, 0.8, 1.2); }],
    [25.6, () => { pon('bebe'); pinta(); letrero('Se toma su cafecito ☕'); }],
    [30.0, () => { quita('bebe'); pon('escucha'); pinta(); letrero('Te escucha y te responde'); }],
    [32.6, () => { quita('escucha', 'sentado'); camara(1); pon('noche'); pinta(); letrero('Se hizo de noche 🌙'); mueve('troco', W + 640, 470, T, 0.6); }],
    [34.2, () => { pon('camina'); pinta(); camara(2); mueve('troco', 2 * W + 430, 470, T, 2.8); mueve('gato', 2 * W + 760, 500, 0.9, 3.4); letrero('Se va a dormir'); }],
    [37.2, () => { quita('camina'); pon('acostado'); pinta(); mueve('troco', 2 * W + 430, 466, 0.5, 0.8, -90); $('gato').classList.add('gato-duerme'); letrero('Buenas noches 😴'); }],
    [38.6, () => { camara(2, 1.3, 520, 470); }],
  ];
  window.correr = () => window.guion.forEach(([t, f]) => setTimeout(f, t * 1000));
  window.guion[0][1]();
</script></body></html>`;

(async () => {
  fs.writeFileSync(`${out}/v7-casa.html`, html);
  const b = await chromium.launch();
  // fotos en momentos clave
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.setContent(html);
  await p.waitForTimeout(300);
  await p.evaluate(() => correr());
  const fotos = [[2.0, 'juega'], [7.4, 'confeti'], [15.8, 'coge-libro'], [18.6, 'lee'], [27.0, 'cafe'], [31.5, 'escucha'], [41, 'duerme']];
  let prev = 0;
  for (const [t, n] of fotos) {
    await p.waitForTimeout((t - prev) * 1000);
    prev = t;
    await p.screenshot({ path: `${out}/v7-${n}.png` });
  }
  await p.evaluate(() => { const g = window.guion; for (const [t, f] of g) if (t <= 25.6) f(); });
  await p.waitForTimeout(3500);
  await p.evaluate(() => camara(1, 3, 640, 360));
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `${out}/v7-cafe-cerca.png` });
  await p.close();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: out, size: { width: 1280, height: 800 } } });
  const v = await ctx.newPage();
  await v.setContent(html);
  await v.waitForTimeout(400);
  await v.evaluate(() => correr());
  await v.waitForTimeout(42500);
  const ruta = await v.video().path();
  await ctx.close();
  fs.renameSync(ruta, `${out}/v7-video.webm`);
  await b.close();
})();
