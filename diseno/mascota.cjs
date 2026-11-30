// Diseño v2 de la mascota Troco: personaje original con volumen, en su cuarto.
const { chromium } = require('playwright');
const out = process.argv[2];
const CIAN = '#7cf7ff';

// ---------- Definiciones (gradientes, sombras, brillos) ----------
const defs = (p) => `
<defs>
  <radialGradient id="cuerpo-${p.id}" cx=".35" cy=".28" r=".9"><stop offset="0" stop-color="${p.claro}"/><stop offset=".55" stop-color="${p.base}"/><stop offset="1" stop-color="${p.sombra}"/></radialGradient>
  <radialGradient id="acento-${p.id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${p.acentoClaro}"/><stop offset="1" stop-color="${p.acento}"/></radialGradient>
  <linearGradient id="visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14203a"/><stop offset="1" stop-color="#060b16"/></linearGradient>
  <linearGradient id="reflejo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="sombra" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="suave" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity=".35"/></filter>
</defs>`;

const PALETAS = {
  nieve: { id: 'nieve', claro: '#ffffff', base: '#e6eef6', sombra: '#a9b8cc', acento: '#ff7a59', acentoClaro: '#ffb199' },
  menta: { id: 'menta', claro: '#e9fff8', base: '#9fe8d4', sombra: '#4fae9a', acento: '#6b5bd6', acentoClaro: '#a99cff' },
  mango: { id: 'mango', claro: '#fff7d9', base: '#ffd36e', sombra: '#d99a2b', acento: '#2f7de1', acentoClaro: '#8cc0ff' },
  noche: { id: 'noche', claro: '#5d6aa3', base: '#323a6b', sombra: '#1a1f40', acento: '#ff5fa2', acentoClaro: '#ff9ccb' },
};

// ---------- Cara (visor con los ojos de siempre) ----------
const cara = (exp = 'feliz') => {
  const ojo = (x) =>
    exp === 'dormido'
      ? `<path d="M${x - 16} 0 Q${x} 9 ${x + 16} 0" stroke="${CIAN}" stroke-width="6" fill="none" stroke-linecap="round"/>`
      : exp === 'feliz'
        ? `<path d="M${x - 16} 6 Q${x} -16 ${x + 16} 6" stroke="${CIAN}" stroke-width="7" fill="none" stroke-linecap="round"/>`
        : `<rect x="${x - 13}" y="-22" width="26" height="40" rx="13" fill="${CIAN}"/><circle cx="${x + 5}" cy="-12" r="4.5" fill="#fff"/>`;
  const boca =
    exp === 'concentrado'
      ? `<path d="M-10 30 H10" stroke="${CIAN}" stroke-width="5" stroke-linecap="round"/>`
      : exp === 'dormido'
        ? `<ellipse cx="0" cy="30" rx="6" ry="4" fill="${CIAN}"/>`
        : `<path d="M-14 26 Q0 40 14 26" stroke="${CIAN}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  return `<g filter="url(#glow)">${ojo(-38)}${ojo(38)}${boca}</g>`;
};

// ---------- El personaje ----------
// pose: 'saluda' | 'sentado' | 'tira' | 'duerme'; acc: 'gorro' | 'audifonos' | 'bufanda' | ''
function troco({ x, y, s = 1, p = PALETAS.nieve, pose = 'saluda', exp = 'feliz', acc = '' }) {
  const C = `url(#cuerpo-${p.id})`;
  const A = `url(#acento-${p.id})`;
  const brazo = (lado, arriba) => {
    const sx = lado * 70;
    // Brazo arriba: sale por fuera de la cabeza (no se esconde detrás).
    const fin = arriba ? `${lado * 190},-120` : `${lado * 100},70`;
    const ctrl = arriba ? `${lado * 160},30` : `${lado * 115},20`;
    const [fx, fy] = fin.split(',').map(Number);
    return `<path d="M${sx} 10 Q${ctrl} ${fin}" stroke="${p.sombra}" stroke-width="34" fill="none" stroke-linecap="round"/>
      <path d="M${sx} 10 Q${ctrl} ${fin}" stroke="${C}" stroke-width="28" fill="none" stroke-linecap="round"/>
      <circle cx="${fx}" cy="${fy}" r="21" fill="${A}"/><circle cx="${fx - 6}" cy="${fy - 7}" r="6" fill="#fff" opacity=".45"/>`;
  };
  const sentado = pose === 'sentado';
  const piernas = sentado
    ? `<ellipse cx="-38" cy="118" rx="30" ry="22" fill="${C}"/><ellipse cx="38" cy="118" rx="30" ry="22" fill="${C}"/>
       <ellipse cx="-48" cy="130" rx="24" ry="14" fill="${A}"/><ellipse cx="48" cy="130" rx="24" ry="14" fill="${A}"/>`
    : `<rect x="-58" y="88" width="44" height="62" rx="22" fill="${C}"/><rect x="14" y="88" width="44" height="62" rx="22" fill="${C}"/>
       <ellipse cx="-36" cy="150" rx="34" ry="17" fill="${A}"/><ellipse cx="36" cy="150" rx="34" ry="17" fill="${A}"/>
       <ellipse cx="-44" cy="144" rx="12" ry="5" fill="#fff" opacity=".35"/><ellipse cx="28" cy="144" rx="12" ry="5" fill="#fff" opacity=".35"/>`;
  const accesorio =
    acc === 'gorro'
      ? `<g transform="translate(28 -150) rotate(14) scale(.9)"><path d="M-80 40 Q-10 -90 90 10 L70 46 Z" fill="#e23b3b"/><path d="M-80 40 Q-10 -90 90 10" fill="none" stroke="#ff6b6b" stroke-width="6" opacity=".6"/><rect x="-96" y="30" width="196" height="34" rx="17" fill="#fff"/><circle cx="94" cy="8" r="20" fill="#fff"/></g>`
      : acc === 'audifonos'
        ? `<path d="M-146 -24 C-160 -196 160 -196 146 -24" stroke="#222a3a" stroke-width="20" fill="none" stroke-linecap="round"/><path d="M-146 -24 C-160 -196 160 -196 146 -24" stroke="#4a5677" stroke-width="7" fill="none" stroke-linecap="round"/>`
        : acc === 'bufanda'
          ? `<path d="M-78 -6 Q0 30 78 -6 L80 20 Q0 54 -80 20 Z" fill="#e23b3b"/><rect x="34" y="12" width="30" height="70" rx="12" fill="#c92d2d" transform="rotate(-8 49 47)"/>`
          : '';
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cx="0" cy="${sentado ? 140 : 168}" rx="120" ry="20" fill="#000" opacity=".45" filter="url(#sombra)"/>
    ${piernas}
    <!-- cuerpo -->
    <rect x="-82" y="-28" width="164" height="140" rx="62" fill="${C}"/>
    <circle cx="0" cy="44" r="30" fill="url(#visor)"/><path d="M0 60 C-22 44 -14 28 0 38 C14 28 22 44 0 60 Z" fill="${CIAN}" filter="url(#glow)" opacity=".9"/>
    ${pose === 'tira' ? '' : brazo(-1, false)}${pose === 'saluda' || pose === 'tira' ? '' : brazo(1, false)}
    ${acc === 'bufanda' ? accesorio : ''}
    <!-- cabeza -->
    <g transform="translate(0 -120)">
      <line x1="0" y1="-118" x2="0" y2="-150" stroke="${p.sombra}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="0" cy="-160" r="15" fill="${CIAN}" filter="url(#glow)"/><circle cx="-4" cy="-164" r="5" fill="#fff"/>
      <ellipse cx="-142" cy="0" rx="30" ry="40" fill="${A}"/><ellipse cx="142" cy="0" rx="30" ry="40" fill="${A}"/>
      <ellipse cx="-150" cy="-10" rx="8" ry="14" fill="#fff" opacity=".35"/><ellipse cx="134" cy="-10" rx="8" ry="14" fill="#fff" opacity=".35"/>
      <rect x="-140" y="-118" width="280" height="226" rx="96" fill="${C}"/>
      <ellipse cx="-62" cy="-82" rx="60" ry="24" fill="#fff" opacity=".55" transform="rotate(-18 -62 -82)"/>
      <rect x="-108" y="-80" width="216" height="150" rx="66" fill="url(#visor)"/>
      <rect x="-108" y="-80" width="216" height="150" rx="66" fill="url(#reflejo)"/>
      <g transform="translate(0 -6)">${cara(exp)}</g>
      <ellipse cx="-92" cy="52" rx="18" ry="10" fill="#ff8fb1" opacity=".55"/><ellipse cx="92" cy="52" rx="18" ry="10" fill="#ff8fb1" opacity=".55"/>
      ${acc && acc !== 'bufanda' ? accesorio : ''}
    </g>
    ${pose === 'saluda' || pose === 'tira' ? brazo(1, true) : ''}${pose === 'tira' ? brazo(-1, true) : ''}
  </g>`;
}

// ---------- El cuarto ----------
function cuarto(contenido, { noche = true } = {}) {
  return `
  <defs>
    <linearGradient id="pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2a4f"/><stop offset="1" stop-color="#3d3561"/></linearGradient>
    <pattern id="papel" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="30" cy="30" r="3" fill="#ffffff0d"/><circle cx="0" cy="0" r="3" fill="#ffffff0d"/></pattern>
    <linearGradient id="piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a3c"/><stop offset="1" stop-color="#5b3a26"/></linearGradient>
    <radialGradient id="lampara" cx=".2" cy=".45" r=".55"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".45"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
    <radialGradient id="tapete" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7cf7ff" stop-opacity=".25"/><stop offset=".7" stop-color="#5b8cff" stop-opacity=".18"/><stop offset="1" stop-color="#5b8cff" stop-opacity="0"/></radialGradient>
    <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${noche ? '#0b1033' : '#7ec8ff'}"/><stop offset="1" stop-color="${noche ? '#2b2160' : '#cfeeff'}"/></linearGradient>
    <radialGradient id="domo" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffe8b0"/><stop offset="1" stop-color="#e0a85a"/></radialGradient>
    <radialGradient id="silla" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#b8a8ff"/><stop offset="1" stop-color="#6b5bd6"/></radialGradient>
    <radialGradient id="balon" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffa95e"/><stop offset="1" stop-color="#e2611f"/></radialGradient>
    <filter id="blur8"><feGaussianBlur stdDeviation="8"/></filter>
  </defs>
  <rect width="1280" height="590" fill="url(#pared)"/><rect width="1280" height="590" fill="url(#papel)"/>
  <rect y="560" width="1280" height="30" fill="#24203f"/><rect y="586" width="1280" height="214" fill="url(#piso)"/>
  <g opacity=".18" stroke="#000" stroke-width="2">${Array.from({ length: 12 }, (_, i) => `<line x1="${-200 + i * 150}" y1="590" x2="${-420 + i * 190}" y2="800"/>`).join('')}</g>
  <!-- ventana con cortinas -->
  <g transform="translate(470 70)">
    <rect x="-10" y="-10" width="360" height="250" rx="22" fill="#5b3a26"/><rect width="340" height="230" rx="16" fill="url(#cielo)"/>
    ${noche ? `<circle cx="270" cy="60" r="28" fill="#fff4c2"/><circle cx="282" cy="52" r="24" fill="#2b2160" opacity=".35"/>${[[40, 40], [110, 80], [200, 30], [60, 150], [160, 170], [300, 150]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="2.4" fill="#fff"/>`).join('')}` : '<circle cx="270" cy="60" r="32" fill="#fff2a8"/>'}
    <g fill="#1d1838" opacity=".9">${[[0, 200], [70, 160], [130, 185], [200, 140], [270, 175]].map(([a, h]) => `<rect x="${a}" y="${230 - (230 - h)}" width="64" height="${230 - h}"/>`).join('')}</g>
    <g fill="#ffd36e" opacity=".8">${[[20, 210], [90, 180], [150, 200], [220, 160], [290, 190]].map(([a, b]) => `<rect x="${a}" y="${b}" width="8" height="8"/>`).join('')}</g>
    <rect x="166" y="0" width="8" height="230" fill="#5b3a26"/>
    <path d="M-30 -20 Q20 120 -10 260 L-60 260 L-60 -20 Z" fill="#e06666"/><path d="M370 -20 Q320 120 350 260 L400 260 L400 -20 Z" fill="#e06666"/>
  </g>
  <!-- repisa con matica y libros -->
  <g transform="translate(150 150)"><rect x="0" y="80" width="220" height="14" rx="6" fill="#8a5a3c"/>
    <rect x="20" y="20" width="22" height="60" rx="3" fill="#ff8fb1"/><rect x="46" y="30" width="18" height="50" rx="3" fill="#7cf7ff"/><rect x="68" y="12" width="24" height="68" rx="3" fill="#ffd36e"/>
    <path d="M150 80 L140 50 L190 50 L180 80 Z" fill="#e2611f"/><path d="M165 50 Q150 10 130 0 M165 50 Q170 0 190 -10 M165 50 Q180 20 210 20" stroke="#5fbf6b" stroke-width="9" fill="none" stroke-linecap="round"/></g>
  <!-- lámpara de pie -->
  <g transform="translate(70 300)"><rect x="34" y="40" width="8" height="250" fill="#2c2840"/><ellipse cx="38" cy="292" rx="40" ry="10" fill="#2c2840"/>
    <path d="M0 40 L76 40 L60 -10 L16 -10 Z" fill="#ffcf7a"/></g>
  <rect width="1280" height="800" fill="url(#lampara)"/>
  <!-- aro de baloncesto -->
  <g transform="translate(1060 150)" filter="url(#suave)"><rect width="160" height="110" rx="14" fill="#fafafa"/><rect x="50" y="50" width="60" height="44" rx="4" fill="none" stroke="#e2611f" stroke-width="6"/>
    <rect x="70" y="110" width="20" height="16" fill="#bbb"/><ellipse cx="80" cy="128" rx="46" ry="9" fill="none" stroke="#e2611f" stroke-width="8"/>
    <path d="M38 130 L52 190 L66 132 L80 192 L94 132 L108 190 L122 130 M46 160 L114 160" fill="none" stroke="#ffffffcc" stroke-width="3"/></g>
  <!-- tapete -->
  <ellipse cx="640" cy="700" rx="380" ry="70" fill="url(#tapete)"/><ellipse cx="640" cy="700" rx="330" ry="56" fill="none" stroke="#7cf7ff44" stroke-width="3" stroke-dasharray="14 10"/>
  ${contenido}`;
}

// ---------- Casita (domo con puerta redonda y luz adentro) ----------
const casita = (x, y, dentro = '') => `<g transform="translate(${x} ${y})" filter="url(#suave)">
  <ellipse cx="0" cy="150" rx="190" ry="26" fill="#000" opacity=".35" filter="url(#blur8)"/>
  <path d="M-170 150 L-170 40 Q-170 -120 0 -120 Q170 -120 170 40 L170 150 Z" fill="url(#domo)"/>
  <path d="M-170 40 Q-170 -120 0 -120 Q170 -120 170 40" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="10"/>
  <path d="M-100 150 L-100 40 Q-100 -40 0 -40 Q100 -40 100 40 L100 150 Z" fill="#2a1d3d"/>
  <path d="M-100 150 L-100 40 Q-100 -40 0 -40 Q100 -40 100 40 L100 150 Z" fill="#ffcf7a" opacity=".22"/>
  ${dentro}
  <rect x="-60" y="-104" width="120" height="34" rx="17" fill="#fff"/><text x="0" y="-80" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="20" fill="#e2611f">TROCO</text></g>`;

// ---------- Sillita (puf mullido) ----------
const sillita = (x, y, encima = '') => `<g transform="translate(${x} ${y})">
  <ellipse cx="0" cy="120" rx="150" ry="22" fill="#000" opacity=".35" filter="url(#blur8)"/>
  <path d="M-130 110 Q-150 10 -110 -40 Q0 -110 110 -40 Q150 10 130 110 Z" fill="url(#silla)" filter="url(#suave)"/>
  <ellipse cx="0" cy="40" rx="110" ry="46" fill="#8f7ff0"/><ellipse cx="-50" cy="-40" rx="40" ry="14" fill="#fff" opacity=".25"/>
  ${encima}</g>`;
const balon = (x, y, r = 28) => `<g transform="translate(${x} ${y})" filter="url(#suave)"><circle r="${r}" fill="url(#balon)"/>
  <path d="M-${r} 0 H${r} M0 -${r} V${r} M-${r * 0.72} -${r * 0.7} Q-${r * 0.1} 0 -${r * 0.72} ${r * 0.7} M${r * 0.72} -${r * 0.7} Q${r * 0.1} 0 ${r * 0.72} ${r * 0.7}" stroke="#8a3410" stroke-width="3" fill="none"/>
  <ellipse cx="-${r * 0.35}" cy="-${r * 0.4}" rx="${r * 0.25}" ry="${r * 0.12}" fill="#fff" opacity=".4"/></g>`;
const zzz = (x, y) => `<g font-family="system-ui" font-weight="800" fill="${CIAN}" filter="url(#glow)"><text x="${x}" y="${y}" font-size="34">z</text><text x="${x + 30}" y="${y - 30}" font-size="26">z</text><text x="${x + 54}" y="${y - 54}" font-size="20">z</text></g>`;

const todas = Object.values(PALETAS).map(defs).join('');
const escenas = {
  '1-saluda': cuarto(todas + casita(230, 470) + sillita(1010, 560) + troco({ x: 640, y: 470, pose: 'saluda' }) + balon(820, 720)),
  '2-sentado': cuarto(todas + casita(230, 470) + sillita(900, 560, troco({ x: 0, y: -40, s: 0.8, pose: 'sentado', exp: 'normal', acc: 'audifonos', p: PALETAS.menta })) + balon(620, 720)),
  '3-tira-al-aro': cuarto(todas + casita(230, 470) + troco({ x: 860, y: 470, pose: 'tira', exp: 'concentrado' }) + balon(1110, 200) + `<path d="M960 300 Q1060 120 1110 200" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round" fill="none"/>`),
  '4-duerme': cuarto(todas + casita(560, 460, troco({ x: 0, y: 84, s: 0.56, pose: 'sentado', exp: 'dormido', p: PALETAS.mango }) + zzz(80, 0)) + sillita(1010, 560) + balon(300, 720), { noche: true }),
};
// Hoja de personalización
const hoja = `<rect width="1280" height="800" fill="#141832"/>${todas}
  <text x="640" y="70" text-anchor="middle" font-family="system-ui" font-size="40" font-weight="800" fill="#fff">Personaliza a Troco</text>
  ${[['nieve', ''], ['menta', 'audifonos'], ['mango', 'gorro'], ['noche', 'bufanda']]
    .map(([k, acc], i) => troco({ x: 190 + i * 300, y: 470, s: 0.72, p: PALETAS[k], acc, exp: i % 2 ? 'feliz' : 'normal', pose: i === 2 ? 'saluda' : 'quieto' }) + `<text x="${190 + i * 300}" y="640" text-anchor="middle" font-family="system-ui" font-size="26" fill="#cfd6ff">${k[0].toUpperCase() + k.slice(1)}${acc ? ' · ' + acc : ''}</text>`)
    .join('')}`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  for (const [n, svg] of Object.entries({ ...escenas, '5-personaliza': hoja })) {
    await p.setContent(`<body style="margin:0;background:#000"><svg width="1280" height="800" viewBox="0 0 1280 800" xmlns="http://www.w3.org/2000/svg">${svg}</svg></body>`);
    await p.screenshot({ path: `${out}/v2-${n}.png` });
  }
  await b.close();
})();
