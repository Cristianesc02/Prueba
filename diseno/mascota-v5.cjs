// v5: Troco protagonista (cámara de cerca / cámara abierta) y muchas acciones, con piezas articuladas.
const { chromium } = require('playwright');
const fs = require('fs');
const { DEFS, cuarto, CSS: CSS_CUARTO, cachetes, visor, CIAN } = require('./troco4.cjs');
const out = process.argv[2];

// ---------- Caras (se cambian según la acción) ----------
const ojos = (tipo) => {
  const o = (x) => {
    if (tipo === 'feliz') return `<path d="M${x - 15} 5 Q${x} -15 ${x + 15} 5" stroke="${CIAN}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    if (tipo === 'dormido') return `<path d="M${x - 15} 2 Q${x} 10 ${x + 15} 2" stroke="${CIAN}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    if (tipo === 'sorpresa') return `<circle cx="${x}" cy="-2" r="19" fill="${CIAN}"/><circle cx="${x + 6}" cy="-9" r="6" fill="#fff"/>`;
    if (tipo === 'arriba') return `<rect x="${x - 10}" y="-30" width="22" height="34" rx="11" fill="${CIAN}"/><circle cx="${x + 5}" cy="-22" r="4" fill="#fff"/>`;
    if (tipo === 'abajo') return `<rect x="${x - 12}" y="-10" width="24" height="30" rx="12" fill="${CIAN}"/>`;
    return `<g class="parpadea" style="transform-origin:${x}px 0"><rect x="${x - 12}" y="-21" width="24" height="38" rx="12" fill="${CIAN}"/><circle cx="${x + 5}" cy="-11" r="4.5" fill="#fff"/></g>`;
  };
  const boca =
    tipo === 'sorpresa' ? `<ellipse cx="0" cy="32" rx="9" ry="11" fill="${CIAN}"/>`
    : tipo === 'dormido' ? `<ellipse cx="0" cy="30" rx="6" ry="4" fill="${CIAN}"/>`
    : tipo === 'feliz' ? `<path d="M-18 22 Q0 44 18 22 Z" fill="${CIAN}"/>`
    : tipo === 'arriba' ? `<path d="M-6 30 H10" stroke="${CIAN}" stroke-width="5" stroke-linecap="round"/>`
    : `<path d="M-12 24 Q0 36 12 24" stroke="${CIAN}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  return `<g class="cara cara-${tipo}" filter="url(#glow)">${o(-34)}${o(34)}${boca}</g>`;
};

// ---------- Brazo (apunta hacia abajo; gira desde el hombro) ----------
const brazo = (lado, extra = '') => `<g class="brazo hombro-${lado === 1 ? 'd' : 'i'}" style="transform-origin:${lado * 82}px 0px">
  <path d="M${lado * 82} 0 Q${lado * 104} 40 ${lado * 104} 92" stroke="#a9b5c9" stroke-width="36" stroke-linecap="round" fill="none"/>
  <path d="M${lado * 82} 0 Q${lado * 104} 40 ${lado * 104} 92" stroke="url(#traje)" stroke-width="29" stroke-linecap="round" fill="none"/>
  <circle cx="${lado * 104}" cy="100" r="22" fill="url(#naranja)"/><circle cx="${lado * 98}" cy="93" r="6" fill="#fff" opacity=".5"/>${extra}
  <circle cx="${lado * 82}" cy="2" r="25" fill="url(#traje)"/><circle cx="${lado * 82}" cy="2" r="25" fill="none" stroke="#a9b5c9" stroke-width="3"/><circle cx="${lado * 82}" cy="2" r="9" fill="#ff8a4c"/></g>`;

// Objetos que sostiene
const taza = `<g class="obj taza" transform="translate(110 118)"><rect x="-20" y="-16" width="40" height="38" rx="8" fill="#fff"/><path d="M20 -6 q16 0 16 12 q0 12 -16 12" stroke="#fff" stroke-width="6" fill="none"/><ellipse cy="-16" rx="18" ry="5" fill="#6b3519"/>
  <path class="vapor" d="M-6 -24 q-8 -12 0 -24 q8 -12 0 -24" stroke="#fff" stroke-opacity=".7" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
const libro = `<g class="obj libro" transform="translate(0 46)"><path d="M-74 -40 L0 -30 L74 -40 L74 40 L0 50 L-74 40 Z" fill="#ff8fb1"/><path d="M-66 -34 L-4 -25 L-4 42 L-66 34 Z M66 -34 L4 -25 L4 42 L66 34 Z" fill="#fff"/>
  <g stroke="#c9d3e3" stroke-width="3">${[-14, -2, 10, 22].map((y) => `<line x1="-56" y1="${y - 6}" x2="-14" y2="${y}"/><line x1="56" y1="${y - 6}" x2="14" y2="${y}"/>`).join('')}</g><path class="pagina" d="M0 -30 L60 -38 L60 40 L0 50 Z" fill="#f4f6fb"/></g>`;
const audifonos = `<g class="obj audifonos"><path d="M-160 -10 C-176 -236 176 -236 160 -10" stroke="#222a3a" stroke-width="20" fill="none" stroke-linecap="round"/><path d="M-160 -10 C-176 -236 176 -236 160 -10" stroke="#4a5677" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="-186" y="-44" width="42" height="84" rx="19" fill="#ff8fb1"/><rect x="144" y="-44" width="42" height="84" rx="19" fill="#ff8fb1"/><rect x="-180" y="-34" width="10" height="40" rx="5" fill="#fff" opacity=".4"/></g>`;

// ---------- Astro articulado ----------
const astro = `
  <g class="sombra"><ellipse cx="0" cy="164" rx="118" ry="19" fill="#000" opacity=".5" filter="url(#sombra)"/></g>
  <g class="todo">
    <g class="pierna pierna-i" style="transform-origin:-42px 90px"><rect x="-70" y="88" width="56" height="70" rx="24" fill="url(#traje)"/><path d="M-80 160 a40 20 0 0 1 80 0 Z" fill="url(#naranja)"/></g>
    <g class="pierna pierna-d" style="transform-origin:42px 90px"><rect x="14" y="88" width="56" height="70" rx="24" fill="url(#traje)"/><path d="M0 160 a40 20 0 0 1 80 0 Z" fill="url(#naranja)"/></g>
    <rect x="-112" y="-40" width="224" height="150" rx="40" fill="#c9d3e3"/><circle cx="96" cy="-22" r="10" fill="#ff5f5f" class="titila"/>
    <g class="torso"><rect x="-86" y="-34" width="172" height="140" rx="62" fill="url(#traje)"/>
      <path d="M-86 40 H86" stroke="#ff8a4c" stroke-width="10"/><rect x="-26" y="10" width="52" height="38" rx="9" fill="#1f2b44"/>
      <circle cx="-12" cy="22" r="5" fill="#ff5f5f" class="titila"/><circle cx="4" cy="22" r="5" fill="#ffd36e"/><circle cx="-12" cy="36" r="5" fill="${CIAN}"/><circle cx="4" cy="36" r="5" fill="#6be675" class="titila"/><rect x="14" y="16" width="6" height="26" rx="3" fill="#9fb0c6"/></g>
    ${brazo(-1)}
    <g class="cabeza" style="transform-origin:0px -20px"><g transform="translate(0 -128)">
      <ellipse cx="0" cy="118" rx="104" ry="26" fill="url(#naranja)"/><circle r="132" fill="url(#traje)"/>
      ${visor(196, 140, 4)}
      <g transform="translate(0 0)">${['normal', 'feliz', 'dormido', 'sorpresa', 'arriba', 'abajo'].map(ojos).join('')}</g>${cachetes(78, 52, 0.9)}
      <circle r="150" fill="url(#burbuja)"/><circle r="150" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="4"/>
      <ellipse cx="-70" cy="-92" rx="44" ry="18" fill="#fff" opacity=".7" transform="rotate(-30 -70 -92)"/><circle cx="-112" cy="-40" r="7" fill="#fff" opacity=".8"/>
      ${audifonos}
    </g></g>
    ${libro}
    ${brazo(1, taza)}
    <!-- efectos -->
    <g class="efecto piensa-puntos" font-family="system-ui"><circle cx="150" cy="-300" r="9" fill="#fff"/><circle cx="185" cy="-335" r="13" fill="#fff"/><ellipse cx="250" cy="-385" rx="48" ry="34" fill="#fff"/><text x="250" y="-372" text-anchor="middle" font-size="40">💡</text></g>
    <g class="efecto zzz" font-family="system-ui" font-weight="800" fill="${CIAN}" filter="url(#glow)"><text x="130" y="-260" font-size="54">z</text><text x="180" y="-320" font-size="40">z</text><text x="220" y="-370" font-size="30">z</text></g>
    <g class="efecto notas" font-family="system-ui" font-size="48" fill="#ffd36e" filter="url(#glow)"><text x="-230" y="-200">♪</text><text x="200" y="-230">♫</text><text x="-180" y="-320">♫</text></g>
    <g class="efecto signo" font-family="system-ui" font-weight="900" font-size="90" fill="#ffd36e" filter="url(#glow)"><text x="150" y="-280">!</text></g>
  </g>`;

const confeti = `<g class="efecto confeti">${Array.from({ length: 36 }, (_, i) => {
  const x = 360 + ((i * 137) % 560), c = ['#ffd36e', '#ff8fb1', CIAN, '#a99cff', '#6be675'][i % 5];
  return `<rect x="${x}" y="-30" width="14" height="22" rx="3" fill="${c}" style="animation-delay:${(i % 9) * 0.08}s;--g:${(i % 7) * 40 - 120}deg"/>`;
}).join('')}</g>`;
const balon = `<g class="balon-tiro"><circle r="26" fill="#ff8a4c"/><path d="M-26 0 H26 M0 -26 V26 M-18 -18 Q-2 0 -18 18 M18 -18 Q2 0 18 18" stroke="#8a3410" stroke-width="3" fill="none"/></g>`;

// ---------- Acciones: [nombre, cámara, posición/escala de Troco] ----------
const ACCIONES = [
  ['saluda', 'Hola, parce 👋', 'cerca'],
  ['piensa', 'Pensando…', 'cerca'],
  ['trabaja', 'Trabajando en el computador', 'mesa'],
  ['tinto', 'Tomándose un tintico ☕', 'cerca'],
  ['lee', 'Leyendo', 'cerca'],
  ['baila', 'Bailando con su música 🎧', 'cerca'],
  ['tira', 'Tirando al aro 🏀', 'aro'],
  ['celebra', '¡Encestó! 🎉', 'cerca'],
  ['sorpresa', '¡Uy! Llegó un recordatorio', 'cerca'],
  ['duerme', 'Hora de dormir 😴', 'casita'],
];

const CSS = `${CSS_CUARTO}
  .cuarto-g{transition:transform 1.1s cubic-bezier(.6,0,.2,1),filter 1.1s;transform-origin:640px 420px}
  .camara-cerca .cuarto-g{transform:scale(1.18);filter:blur(5px) brightness(.55) saturate(.8)}
  .foco{opacity:0;transition:opacity 1s} .camara-cerca .foco{opacity:1}
  .troco{transition:transform 1.1s cubic-bezier(.6,0,.2,1)}
  .camara-cerca .troco{transform:translate(640px,520px) scale(1.18)}
  .camara-mesa .troco{transform:translate(760px,520px) scale(.62)}
  .camara-aro .troco{transform:translate(1080px,580px) scale(.58)}
  .camara-casita .troco{transform:translate(160px,600px) scale(.42)}
  .cara,.obj,.efecto{opacity:0;transition:opacity .25s}
  .cara-normal{opacity:1}
  .brazo,.cabeza,.pierna,.todo{transition:transform .5s cubic-bezier(.4,0,.2,1)}
  .todo{animation:respira 3s ease-in-out infinite} @keyframes respira{50%{transform:translateY(-4px) scale(1.01,.99)}}
  /* saluda */
  .a-saluda .hombro-d{animation:ola 0.9s ease-in-out infinite} @keyframes ola{0%,100%{transform:rotate(-150deg)}50%{transform:rotate(-115deg)}}
  .a-saluda .cara-normal{opacity:0}.a-saluda .cara-feliz{opacity:1}.a-saluda .cabeza{transform:rotate(-5deg)}
  /* piensa */
  .a-piensa .hombro-d{transform:rotate(-122deg) translate(18px,-6px)}.a-piensa .cabeza{transform:rotate(8deg)}
  .a-piensa .cara-normal{opacity:0}.a-piensa .cara-arriba{opacity:1}.a-piensa .piensa-puntos{opacity:1;animation:sube 1.5s ease-out}
  @keyframes sube{from{transform:translateY(20px);opacity:0}}
  /* trabaja */
  .a-trabaja .hombro-d{animation:teclea .25s ease-in-out infinite alternate}.a-trabaja .hombro-i{animation:teclea2 .25s ease-in-out infinite alternate .12s}
  @keyframes teclea{from{transform:rotate(-45deg)}to{transform:rotate(-52deg)}} @keyframes teclea2{from{transform:rotate(45deg)}to{transform:rotate(52deg)}}
  .a-trabaja .cabeza{transform:rotate(10deg)}.a-trabaja .cara-normal{opacity:0}.a-trabaja .cara-abajo{opacity:1}
  /* tinto */
  .a-tinto .taza{opacity:1}.a-tinto .hombro-d{animation:sorbo 2.4s ease-in-out infinite} @keyframes sorbo{0%,100%{transform:rotate(-40deg)}45%,70%{transform:rotate(-120deg)}}
  .a-tinto .cara-normal{opacity:0}.a-tinto .cara-feliz{opacity:1}
  /* lee */
  .a-lee .libro{opacity:1}.a-lee .hombro-d{transform:rotate(-38deg)}.a-lee .hombro-i{transform:rotate(38deg)}.a-lee .cabeza{transform:rotate(-6deg) translateY(6px)}
  .a-lee .cara-normal{opacity:0}.a-lee .cara-abajo{opacity:1}
  .a-lee .pagina{transform-origin:0 0;animation:pagina 1.6s ease-in-out infinite} @keyframes pagina{50%{transform:scaleX(-1)}}
  /* baila */
  .a-baila .audifonos,.a-baila .notas{opacity:1}.a-baila .notas{animation:flotanotas 1.2s ease-in-out infinite}
  @keyframes flotanotas{50%{transform:translateY(-14px)}}
  .a-baila .todo{animation:baila .6s ease-in-out infinite} @keyframes baila{0%,100%{transform:rotate(-7deg) translateY(0)}50%{transform:rotate(7deg) translateY(-14px)}}
  .a-baila .hombro-d{animation:brazos .6s ease-in-out infinite}.a-baila .hombro-i{animation:brazos2 .6s ease-in-out infinite}
  @keyframes brazos{0%,100%{transform:rotate(-160deg)}50%{transform:rotate(-30deg)}} @keyframes brazos2{0%,100%{transform:rotate(30deg)}50%{transform:rotate(160deg)}}
  .a-baila .cara-normal{opacity:0}.a-baila .cara-feliz{opacity:1}
  .a-baila .pierna-i{animation:patea .6s ease-in-out infinite}.a-baila .pierna-d{animation:patea .6s ease-in-out infinite reverse} @keyframes patea{50%{transform:rotate(14deg)}}
  /* tira */
  .a-tira .hombro-d{transform:rotate(-165deg)}.a-tira .hombro-i{transform:rotate(165deg)}.a-tira .cara-normal{opacity:0}.a-tira .cara-arriba{opacity:1}
  .a-tira .todo{animation:salto 1.4s ease-in-out} @keyframes salto{40%{transform:translateY(-60px)}}
  .balon-tiro{opacity:0}.a-tira .balon-tiro{opacity:1;animation:tiro 1.6s cubic-bezier(.3,.6,.5,1) forwards}
  @keyframes tiro{0%{transform:translate(1080px,330px)}45%{transform:translate(1150px,90px)}75%{transform:translate(1175px,240px)}100%{transform:translate(1175px,330px)}}
  /* celebra */
  .a-celebra .hombro-d{animation:festeja .5s ease-in-out infinite alternate}.a-celebra .hombro-i{animation:festeja2 .5s ease-in-out infinite alternate}
  @keyframes festeja{from{transform:rotate(-165deg)}to{transform:rotate(-135deg)}} @keyframes festeja2{from{transform:rotate(165deg)}to{transform:rotate(135deg)}}
  .a-celebra .todo{animation:brinca .5s ease-in-out infinite alternate} @keyframes brinca{to{transform:translateY(-34px)}}
  .a-celebra .cara-normal{opacity:0}.a-celebra .cara-feliz{opacity:1}
  .confeti{opacity:0}.a-celebra .confeti{opacity:1}.a-celebra .confeti rect{animation:cae-confeti 2.2s linear infinite;transform-box:fill-box}
  @keyframes cae-confeti{from{transform:translateY(0) rotate(0)}to{transform:translateY(860px) rotate(var(--g))}}
  /* sorpresa */
  .a-sorpresa .todo{animation:susto .45s ease-out}@keyframes susto{40%{transform:translateY(-40px) scale(.94,1.08)}}
  .a-sorpresa .hombro-d{transform:rotate(-70deg)}.a-sorpresa .hombro-i{transform:rotate(70deg)}
  .a-sorpresa .cara-normal{opacity:0}.a-sorpresa .cara-sorpresa{opacity:1}.a-sorpresa .signo{opacity:1;animation:sube .4s ease-out}
  /* duerme */
  .a-duerme .cabeza{transform:rotate(14deg) translateY(16px)}.a-duerme .cara-normal{opacity:0}.a-duerme .cara-dormido{opacity:1}
  .a-duerme .zzz{opacity:1;animation:flotanotas 2s ease-in-out infinite}.a-duerme .todo{animation:respira 4s ease-in-out infinite}
  /* letrero */
  .letrero{font:700 34px system-ui;fill:#fff;paint-order:stroke;stroke:#0008;stroke-width:8px}
`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
<svg id="esc" class="camara-cerca a-saluda" width="1280" height="800" viewBox="0 0 1280 800" xmlns="http://www.w3.org/2000/svg">${DEFS}
  <defs><radialGradient id="foco" cx=".5" cy=".62" r=".42"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".28"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></radialGradient></defs>
  <g class="cuarto-g">${cuarto('')}</g>
  <rect class="foco" width="1280" height="800" fill="url(#foco)"/>
  ${balon}
  <g class="troco">${astro}</g>
  ${confeti}
  <text id="letrero" class="letrero" x="640" y="770" text-anchor="middle"></text>
</svg>
<script>
  const ACC = ${JSON.stringify(ACCIONES)};
  const esc = document.getElementById('esc');
  window.poner = (i) => {
    const [a, t, cam] = ACC[i];
    esc.setAttribute('class', 'camara-' + cam + ' a-' + a);
    document.getElementById('letrero').textContent = t;
  };
  poner(0);
</script></body></html>`;

(async () => {
  fs.writeFileSync(`${out}/v5-acciones.html`, html);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.setContent(html);
  for (let i = 0; i < ACCIONES.length; i++) {
    await p.evaluate((i) => poner(i), i);
    await p.waitForTimeout(1400);
    await p.screenshot({ path: `${out}/v5-${String(i + 1).padStart(2, '0')}-${ACCIONES[i][0]}.png` });
  }
  await p.close();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: out, size: { width: 1280, height: 800 } } });
  const v = await ctx.newPage();
  await v.setContent(html);
  await v.waitForTimeout(500);
  for (let i = 0; i < ACCIONES.length; i++) {
    await v.evaluate((i) => poner(i), i);
    await v.waitForTimeout(3000);
  }
  const ruta = await v.video().path();
  await ctx.close();
  fs.renameSync(ruta, `${out}/v5-video.webm`);
  await b.close();
})();
