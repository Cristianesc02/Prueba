// Diseño v3: Troco robot más pulido + 4 personajes que no son robots ni animales. Todos con los ojos de Troco.
const { chromium } = require('playwright');
const out = process.argv[2];
const CIAN = '#7cf7ff';

// ---------- Comunes ----------
const comunes = `
  <linearGradient id="visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16233f"/><stop offset="1" stop-color="#050913"/></linearGradient>
  <linearGradient id="reflejo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="glowGrande" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="22"/></filter>
  <filter id="sombra" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="suave" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000" flood-opacity=".35"/></filter>`;
const grad = (id, a, b, c) => `<radialGradient id="${id}" cx=".34" cy=".28" r=".92"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;

// Los ojos y la boca de Troco (identidad de todos los personajes)
const carita = (exp = 'normal', s = 1) => {
  const ojo = (x) =>
    exp === 'feliz'
      ? `<path d="M${x - 15 * s} ${5 * s} Q${x} ${-15 * s} ${x + 15 * s} ${5 * s}" stroke="${CIAN}" stroke-width="${7 * s}" fill="none" stroke-linecap="round"/>`
      : exp === 'dormido'
        ? `<path d="M${x - 15 * s} 0 Q${x} ${9 * s} ${x + 15 * s} 0" stroke="${CIAN}" stroke-width="${6 * s}" fill="none" stroke-linecap="round"/>`
        : `<rect x="${x - 12 * s}" y="${-21 * s}" width="${24 * s}" height="${38 * s}" rx="${12 * s}" fill="${CIAN}"/><circle cx="${x + 5 * s}" cy="${-11 * s}" r="${4.5 * s}" fill="#fff"/>`;
  const boca = `<path d="M${-13 * s} ${25 * s} Q0 ${38 * s} ${13 * s} ${25 * s}" stroke="${CIAN}" stroke-width="${5 * s}" fill="none" stroke-linecap="round"/>`;
  return `<g filter="url(#glow)">${ojo(-36 * s)}${ojo(36 * s)}${boca}</g>`;
};
const cachetes = (dx, y, s = 1) => `<ellipse cx="${-dx}" cy="${y}" rx="${17 * s}" ry="${9 * s}" fill="#ff8fb1" opacity=".55"/><ellipse cx="${dx}" cy="${y}" rx="${17 * s}" ry="${9 * s}" fill="#ff8fb1" opacity=".55"/>`;
const sombraPiso = (y, rx) => `<ellipse cx="0" cy="${y}" rx="${rx}" ry="${rx * 0.16}" fill="#000" opacity=".5" filter="url(#sombra)"/><ellipse cx="0" cy="${y}" rx="${rx * 0.55}" ry="${rx * 0.07}" fill="#000" opacity=".45"/>`;

// ---------- 1 · Troco robot (pulido) ----------
function robot({ x, y, s = 1, exp = 'feliz', saluda = true }) {
  const C = 'url(#rb-cuerpo)', A = 'url(#rb-acento)';
  const brazo = (l, arriba) => {
    const [fx, fy] = arriba ? [l * 186, -118] : [l * 102, 72];
    const c = arriba ? `${l * 160},28` : `${l * 116},22`;
    return `<path d="M${l * 70} 10 Q${c} ${fx},${fy}" stroke="#9fb0c6" stroke-width="34" fill="none" stroke-linecap="round"/>
      <path d="M${l * 70} 10 Q${c} ${fx},${fy}" stroke="${C}" stroke-width="27" fill="none" stroke-linecap="round"/>
      <g transform="translate(${fx} ${fy})"><ellipse rx="22" ry="20" fill="${A}"/><ellipse cx="${-l * 18}" cy="-6" rx="9" ry="7" fill="${A}"/><ellipse cx="-6" cy="-8" rx="7" ry="4" fill="#fff" opacity=".5"/></g>`;
  };
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${sombraPiso(156, 120)}
    <rect x="-58" y="88" width="44" height="62" rx="22" fill="${C}"/><rect x="14" y="88" width="44" height="62" rx="22" fill="${C}"/>
    <path d="M-72 150 a36 18 0 0 1 72 0 Z" fill="${A}"/><path d="M0 150 a36 18 0 0 1 72 0 Z" fill="${A}"/>
    <rect x="-72" y="148" width="72" height="8" rx="4" fill="#c4563d"/><rect x="0" y="148" width="72" height="8" rx="4" fill="#c4563d"/>
    <rect x="-84" y="-30" width="168" height="144" rx="64" fill="${C}"/>
    <path d="M-60 20 Q0 34 60 20" stroke="#9fb0c6" stroke-width="3" fill="none" opacity=".6"/>
    <circle cx="0" cy="54" r="31" fill="url(#visor)"/><circle cx="0" cy="54" r="31" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
    <circle cx="0" cy="54" r="26" fill="${CIAN}" opacity=".18" filter="url(#glowGrande)"/>
    <path d="M0 70 C-22 54 -14 38 0 48 C14 38 22 54 0 70 Z" fill="${CIAN}" filter="url(#glow)"/>
    ${brazo(-1, false)}${saluda ? '' : brazo(1, false)}
    <g transform="translate(0 -122)">
      <line x1="0" y1="-118" x2="0" y2="-150" stroke="#9fb0c6" stroke-width="8" stroke-linecap="round"/><circle cx="0" cy="-122" r="10" fill="#c9d6e6"/>
      <circle cx="0" cy="-162" r="26" fill="${CIAN}" opacity=".35" filter="url(#glowGrande)"/><circle cx="0" cy="-162" r="15" fill="${CIAN}"/><circle cx="-5" cy="-167" r="5" fill="#fff"/>
      <ellipse cx="-144" cy="0" rx="32" ry="42" fill="${A}"/><ellipse cx="144" cy="0" rx="32" ry="42" fill="${A}"/>
      <ellipse cx="-144" cy="0" rx="16" ry="24" fill="#c4563d" opacity=".5"/><ellipse cx="144" cy="0" rx="16" ry="24" fill="#c4563d" opacity=".5"/>
      <rect x="-142" y="-120" width="284" height="230" rx="98" fill="${C}"/>
      <rect x="-142" y="-120" width="284" height="230" rx="98" fill="none" stroke="${CIAN}" stroke-opacity=".25" stroke-width="3"/>
      <ellipse cx="-60" cy="-86" rx="64" ry="22" fill="#fff" opacity=".6" transform="rotate(-16 -60 -86)"/>
      <rect x="-114" y="-86" width="228" height="162" rx="72" fill="#c9d6e6"/>
      <rect x="-106" y="-78" width="212" height="146" rx="64" fill="url(#visor)"/>
      <rect x="-106" y="-78" width="212" height="146" rx="64" fill="url(#reflejo)"/>
      <g transform="translate(0 -6)">${carita(exp)}</g>${cachetes(90, 52)}
    </g>
    ${saluda ? brazo(1, true) : ''}
  </g>`;
}

// ---------- 2 · Cafecito (tacita de café colombiano) ----------
function cafecito({ x, y, s = 1 }) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${sombraPiso(168, 150)}
    <!-- vapor (su "pelo") -->
    <g fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="16" stroke-linecap="round">
      <path d="M-50 -170 C-80 -210 -20 -230 -50 -280"/><path d="M10 -175 C-20 -225 50 -245 15 -300"/><path d="M65 -168 C40 -205 95 -220 70 -260"/></g>
    <ellipse cx="0" cy="-130" rx="150" ry="46" fill="#7a3f23"/>
    <!-- asa -->
    <path d="M140 -60 C230 -60 230 80 140 80" stroke="url(#cf-taza)" stroke-width="34" fill="none"/>
    <path d="M140 -60 C230 -60 230 80 140 80" stroke="#fff" stroke-opacity=".25" stroke-width="8" fill="none"/>
    <!-- taza -->
    <path d="M-150 -130 L-130 120 Q-128 165 -80 165 L80 165 Q128 165 130 120 L150 -130 Z" fill="url(#cf-taza)"/>
    <ellipse cx="0" cy="-130" rx="150" ry="46" fill="#e7d4c0"/><ellipse cx="0" cy="-126" rx="130" ry="36" fill="url(#cf-cafe)"/>
    <path d="M0 -112 C-26 -132 -14 -150 0 -138 C14 -150 26 -132 0 -112 Z" fill="#f3e2cf" opacity=".9"/>
    <ellipse cx="-90" cy="-40" rx="22" ry="90" fill="#fff" opacity=".28" transform="rotate(-6 -90 -40)"/>
    <!-- banda con la cara -->
    <rect x="-120" y="-60" width="240" height="140" rx="58" fill="url(#visor)"/><rect x="-120" y="-60" width="240" height="140" rx="58" fill="url(#reflejo)"/>
    <g transform="translate(0 6)">${carita('normal', 0.95)}</g>${cachetes(96, 58, 0.9)}
    <path d="M-60 120 Q0 132 60 120" stroke="#8a3410" stroke-opacity=".3" stroke-width="4" fill="none"/>
  </g>`;
}

// ---------- 3 · Planetica (con anillo y lunita) ----------
function planetica({ x, y, s = 1 }) {
  const anillo = (frente) =>
    `<path d="${frente ? 'M-230 10 A230 58 0 0 0 230 10' : 'M-230 10 A230 58 0 0 1 230 10'}" fill="none" stroke="url(#pl-anillo)" stroke-width="${frente ? 22 : 18}" ${frente ? '' : 'opacity=".75"'} transform="rotate(-12)"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${sombraPiso(240, 120)}
    <circle cx="0" cy="0" r="210" fill="#8f7bff" opacity=".18" filter="url(#glowGrande)"/>
    ${anillo(false)}
    <circle r="160" fill="url(#pl-cuerpo)"/>
    <path d="M-120 -70 C-80 -110 -20 -90 -40 -60 C-60 -30 -110 -40 -120 -70 Z M70 80 C110 60 140 90 110 120 C80 140 50 110 70 80 Z M90 -110 C120 -110 130 -80 110 -76 C90 -72 76 -100 90 -110 Z" fill="#6be6c7" opacity=".55"/>
    <ellipse cx="-62" cy="-96" rx="54" ry="22" fill="#fff" opacity=".35" transform="rotate(-24 -62 -96)"/>
    <rect x="-108" y="-56" width="216" height="128" rx="60" fill="url(#visor)"/><rect x="-108" y="-56" width="216" height="128" rx="60" fill="url(#reflejo)"/>
    <g transform="translate(0 4)">${carita('feliz', 0.9)}</g>${cachetes(88, 56, 0.9)}
    ${anillo(true)}
    <g transform="translate(190 -150)"><circle r="40" fill="#fff6c8" opacity=".35" filter="url(#glowGrande)"/><circle r="26" fill="url(#pl-luna)"/><circle cx="-8" cy="-6" r="5" fill="#d9cf9e"/><circle cx="8" cy="8" r="4" fill="#d9cf9e"/></g>
    <g fill="#fff">${[[-210, -120], [-170, -190], [230, 40], [150, 170], [-240, 120]].map(([a, b]) => `<path d="M${a} ${b - 9} L${a + 3} ${b - 3} L${a + 9} ${b} L${a + 3} ${b + 3} L${a} ${b + 9} L${a - 3} ${b + 3} L${a - 9} ${b} L${a - 3} ${b - 3} Z" opacity=".8"/>`).join('')}</g>
  </g>`;
}

// ---------- 4 · Lumi (espíritu de luz) ----------
function lumi({ x, y, s = 1 }) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${sombraPiso(230, 90)}
    <circle cx="0" cy="0" r="230" fill="#ffcf7a" opacity=".30" filter="url(#glowGrande)"/>
    <path d="M0 -250 C40 -170 170 -110 170 40 C170 140 95 200 0 200 C-95 200 -170 140 -170 40 C-170 -60 -90 -110 -60 -170 C-50 -120 -20 -110 -10 -150 C-10 -190 -20 -220 0 -250 Z" fill="url(#lu-cuerpo)"/>
    <path d="M0 -150 C30 -90 110 -60 110 40 C110 110 60 150 0 150 C-60 150 -110 110 -110 40 C-110 -30 -50 -60 -30 -110 C-20 -80 0 -90 0 -150 Z" fill="#fff6dc" opacity=".55"/>
    <rect x="-100" y="-20" width="200" height="120" rx="56" fill="url(#visor)"/><rect x="-100" y="-20" width="200" height="120" rx="56" fill="url(#reflejo)"/>
    <g transform="translate(0 38)">${carita('normal', 0.85)}</g>${cachetes(84, 92, 0.85)}
    <g fill="#ffe7a8">${[[-150, -120, 6], [140, -170, 5], [180, 120, 4], [-190, 80, 5], [60, -230, 4]].map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}"/>`).join('')}</g>
    <ellipse cx="-60" cy="190" rx="26" ry="12" fill="url(#lu-cuerpo)"/><ellipse cx="60" cy="190" rx="26" ry="12" fill="url(#lu-cuerpo)"/>
  </g>`;
}

// ---------- 5 · Matico (suculenta en su matera) ----------
function matico({ x, y, s = 1 }) {
  const hoja = (rot, l = 1) => `<path d="M0 0 C-30 -60 -20 -130 0 -${150 * l} C20 -130 30 -60 0 0 Z" fill="url(#mt-hoja)" transform="rotate(${rot})"/><path d="M0 -10 L0 -${130 * l}" stroke="#fff" stroke-opacity=".25" stroke-width="4" transform="rotate(${rot})"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${sombraPiso(170, 140)}
    <g transform="translate(0 -100)">${hoja(-62, 0.8)}${hoja(62, 0.8)}${hoja(-32)}${hoja(32)}${hoja(0, 1.15)}
      <g transform="translate(0 -168)"><circle r="18" fill="#ffd36e"/>${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="0" cy="-22" rx="13" ry="18" fill="#ff8fb1" transform="rotate(${r})"/>`).join('')}<circle r="12" fill="#ffd36e"/></g></g>
    <ellipse cx="0" cy="-100" rx="150" ry="36" fill="#5b3a26"/>
    <path d="M-160 -110 L-130 130 Q-126 168 -86 168 L86 168 Q126 168 130 130 L160 -110 Z" fill="url(#mt-matera)"/>
    <rect x="-170" y="-130" width="340" height="50" rx="22" fill="url(#mt-matera)"/><rect x="-170" y="-130" width="340" height="14" rx="7" fill="#fff" opacity=".22"/>
    <ellipse cx="-104" cy="20" rx="20" ry="84" fill="#fff" opacity=".2" transform="rotate(-6 -104 20)"/>
    <rect x="-118" y="-50" width="236" height="140" rx="58" fill="url(#visor)"/><rect x="-118" y="-50" width="236" height="140" rx="58" fill="url(#reflejo)"/>
    <g transform="translate(0 14)">${carita('feliz', 0.95)}</g>${cachetes(94, 66, 0.9)}
    <ellipse cx="-62" cy="168" rx="30" ry="12" fill="#b4532f"/><ellipse cx="62" cy="168" rx="30" ry="12" fill="#b4532f"/>
  </g>`;
}

// ---------- El cuarto (más pulido) ----------
function cuarto(contenido) {
  return `
  <defs>${comunes}
    ${grad('rb-cuerpo', '#ffffff', '#e7eef7', '#9fb0c6')}${grad('rb-acento', '#ffc0a8', '#ff7a59', '#d4512f')}
    ${grad('cf-taza', '#ffffff', '#f1e6da', '#c7ad93')}${grad('cf-cafe', '#a5643c', '#6b3519', '#3f1c0b')}
    ${grad('pl-cuerpo', '#d3c8ff', '#8f7bff', '#4b3aa8')}<linearGradient id="pl-anillo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd36e"/><stop offset=".5" stop-color="#ff8fb1"/><stop offset="1" stop-color="#7cf7ff"/></linearGradient>${grad('pl-luna', '#fffbe0', '#f3e6a6', '#cdbf7a')}
    ${grad('lu-cuerpo', '#fffaf0', '#ffd27a', '#ff9b3d')}
    ${grad('mt-hoja', '#b8f5a8', '#5fbf6b', '#2f7d45')}${grad('mt-matera', '#ffb28c', '#e2734a', '#a54627')}
    <linearGradient id="pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#262546"/><stop offset="1" stop-color="#3b345f"/></linearGradient>
    <pattern id="papel" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M32 22 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" fill="#ffffff09"/></pattern>
    <linearGradient id="piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6644"/><stop offset="1" stop-color="#5a3824"/></linearGradient>
    <linearGradient id="rayo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfd7ff" stop-opacity=".16"/><stop offset="1" stop-color="#bfd7ff" stop-opacity="0"/></linearGradient>
    <radialGradient id="lampara" cx=".12" cy=".42" r=".5"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".5"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
    <radialGradient id="tapete" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff8fb1" stop-opacity=".35"/><stop offset=".75" stop-color="#8f7bff" stop-opacity=".25"/><stop offset="1" stop-color="#8f7bff" stop-opacity="0"/></radialGradient>
    <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1033"/><stop offset="1" stop-color="#36286e"/></linearGradient>
    <radialGradient id="vineta" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
  </defs>
  <rect width="1280" height="600" fill="url(#pared)"/><rect width="1280" height="600" fill="url(#papel)"/>
  <rect y="568" width="1280" height="34" fill="#f1e6da" opacity=".85"/><rect y="596" width="1280" height="6" fill="#00000040"/>
  <rect y="602" width="1280" height="198" fill="url(#piso)"/>
  <g stroke="#00000033" stroke-width="2">${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${630 + i * 24 + i * i * 2}" x2="1280" y2="${630 + i * 24 + i * i * 2}"/>`).join('')}</g>
  <!-- ventana -->
  <g transform="translate(470 66)"><rect x="-12" y="-12" width="364" height="254" rx="24" fill="#6b4630"/><rect width="340" height="230" rx="16" fill="url(#cielo)"/>
    <circle cx="268" cy="58" r="30" fill="#fff4c2"/><circle cx="280" cy="50" r="26" fill="#36286e" opacity=".4"/>
    ${[[40, 40], [110, 80], [200, 30], [60, 140], [160, 120], [310, 130]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="2.4" fill="#fff"/>`).join('')}
    <g fill="#1d1838">${[[0, 170], [64, 140], [128, 178], [192, 130], [256, 160]].map(([a, h]) => `<rect x="${a}" y="${h}" width="60" height="${230 - h}"/>`).join('')}</g>
    <g fill="#ffd36e">${[[16, 190], [80, 160], [150, 200], [210, 150], [276, 180], [96, 200]].map(([a, b]) => `<rect x="${a}" y="${b}" width="7" height="9"/>`).join('')}</g>
    <rect x="166" width="8" height="230" fill="#6b4630"/>
    <path d="M-34 -24 Q24 120 -10 262 L-64 262 L-64 -24 Z" fill="#d95f6a"/><path d="M374 -24 Q316 120 350 262 L404 262 L404 -24 Z" fill="#d95f6a"/>
    <path d="M-34 -24 Q24 120 -10 262" stroke="#fff" stroke-opacity=".2" stroke-width="6" fill="none"/></g>
  <path d="M480 300 L820 300 L960 800 L380 800 Z" fill="url(#rayo)"/>
  <!-- cuadrito -->
  <g transform="translate(870 110)"><rect width="120" height="90" rx="8" fill="#f1e6da"/><rect x="10" y="10" width="100" height="70" fill="#7cf7ff33"/><path d="M14 74 L46 40 L66 60 L82 46 L106 74 Z" fill="#8f7bff"/><circle cx="88" cy="28" r="9" fill="#ffd36e"/></g>
  <!-- repisa -->
  <g transform="translate(150 150)"><rect y="80" width="220" height="14" rx="6" fill="#8a5a3c"/><rect x="0" y="92" width="220" height="6" fill="#00000030"/>
    <rect x="20" y="20" width="22" height="60" rx="3" fill="#ff8fb1"/><rect x="46" y="30" width="18" height="50" rx="3" fill="#7cf7ff"/><rect x="68" y="12" width="24" height="68" rx="3" fill="#ffd36e" transform="rotate(8 80 80)"/>
    <path d="M150 80 L140 50 L190 50 L180 80 Z" fill="#e2734a"/><path d="M165 50 Q150 10 130 0 M165 50 Q170 0 190 -10 M165 50 Q180 20 210 20" stroke="#5fbf6b" stroke-width="9" fill="none" stroke-linecap="round"/></g>
  <!-- lámpara -->
  <g transform="translate(70 300)"><rect x="34" y="40" width="8" height="262" fill="#2c2840"/><ellipse cx="38" cy="302" rx="40" ry="10" fill="#2c2840"/><path d="M0 40 L76 40 L60 -10 L16 -10 Z" fill="#ffcf7a"/><ellipse cx="38" cy="40" rx="38" ry="6" fill="#fff3c8"/></g>
  <rect width="1280" height="800" fill="url(#lampara)"/>
  <!-- aro -->
  <g transform="translate(1068 160)" filter="url(#suave)"><rect width="150" height="104" rx="14" fill="#fafafa"/><rect x="46" y="46" width="58" height="42" rx="4" fill="none" stroke="#e2611f" stroke-width="6"/>
    <rect x="66" y="104" width="18" height="14" fill="#bbb"/><ellipse cx="75" cy="122" rx="44" ry="9" fill="none" stroke="#e2611f" stroke-width="8"/>
    <path d="M35 124 L48 182 L62 126 L75 184 L88 126 L102 182 L115 124 M42 154 L108 154" fill="none" stroke="#ffffffcc" stroke-width="3"/></g>
  <!-- tapete -->
  <ellipse cx="640" cy="712" rx="400" ry="70" fill="url(#tapete)"/><ellipse cx="640" cy="712" rx="350" ry="56" fill="none" stroke="#ffffff30" stroke-width="3" stroke-dasharray="16 10"/>
  ${contenido}
  <rect width="1280" height="800" fill="url(#vineta)"/>`;
}

const escenas = {
  '1-robot': cuarto(robot({ x: 640, y: 474 })),
  '2-cafecito': cuarto(cafecito({ x: 640, y: 540, s: 0.95 })),
  '3-planetica': cuarto(planetica({ x: 640, y: 420, s: 0.95 })),
  '4-lumi': cuarto(lumi({ x: 640, y: 450, s: 0.95 })),
  '5-matico': cuarto(matico({ x: 640, y: 540, s: 0.95 })),
};
const fila = `<rect width="1280" height="800" fill="#141832"/><defs>${comunes}
  ${grad('rb-cuerpo', '#ffffff', '#e7eef7', '#9fb0c6')}${grad('rb-acento', '#ffc0a8', '#ff7a59', '#d4512f')}
  ${grad('cf-taza', '#ffffff', '#f1e6da', '#c7ad93')}${grad('cf-cafe', '#a5643c', '#6b3519', '#3f1c0b')}
  ${grad('pl-cuerpo', '#d3c8ff', '#8f7bff', '#4b3aa8')}<linearGradient id="pl-anillo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd36e"/><stop offset=".5" stop-color="#ff8fb1"/><stop offset="1" stop-color="#7cf7ff"/></linearGradient>${grad('pl-luna', '#fffbe0', '#f3e6a6', '#cdbf7a')}
  ${grad('lu-cuerpo', '#fffaf0', '#ffd27a', '#ff9b3d')}${grad('mt-hoja', '#b8f5a8', '#5fbf6b', '#2f7d45')}${grad('mt-matera', '#ffb28c', '#e2734a', '#a54627')}</defs>
  <text x="640" y="70" text-anchor="middle" font-family="system-ui" font-size="38" font-weight="800" fill="#fff">¿Quién es Troco?</text>
  ${robot({ x: 140, y: 440, s: 0.5, saluda: false, exp: 'normal' })}${cafecito({ x: 390, y: 470, s: 0.52 })}${planetica({ x: 640, y: 410, s: 0.5 })}${lumi({ x: 890, y: 430, s: 0.52 })}${matico({ x: 1140, y: 470, s: 0.52 })}
  ${['Robotín', 'Cafecito', 'Planetica', 'Lumi', 'Matico'].map((n, i) => `<text x="${140 + i * 250}" y="640" text-anchor="middle" font-family="system-ui" font-size="28" font-weight="700" fill="#cfd6ff">${n}</text>`).join('')}`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  for (const [n, svg] of Object.entries({ ...escenas, '0-todos': fila })) {
    await p.setContent(`<body style="margin:0;background:#000"><svg width="1280" height="800" viewBox="0 0 1280 800" xmlns="http://www.w3.org/2000/svg">${svg}</svg></body>`);
    await p.screenshot({ path: `${out}/v3-${n}.png` });
  }
  await b.close();
})();
