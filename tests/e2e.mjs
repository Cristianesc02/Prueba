// Prueba de punta a punta con un Gemini simulado (mismo protocolo que el real).
// Uso: node tests/e2e.mjs   (necesita Playwright; usa un micrófono falso de Chrome)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.SHOTS || null;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = createServer(async (req, res) => {
  const p = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  try {
    res.writeHead(200, { 'Content-Type': TIPOS[extname(p)] || 'application/octet-stream' }).end(await readFile(p));
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const URL_APP = `http://localhost:${server.address().port}/`;

// Gemini falso: se inyecta en la página en lugar del WebSocket real.
const FAKE = () => {
  const RealWS = window.WebSocket;
  window.__log = [];
  window.__setup = null;
  window.__toolResponses = [];
  const tono = (ms) => {
    const n = (24000 * ms) / 1000;
    const pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) pcm[i] = Math.sin((i / 24000) * 2 * Math.PI * 220) * 12000;
    const b = new Uint8Array(pcm.buffer);
    let s = '';
    for (const x of b) s += String.fromCharCode(x);
    return btoa(s);
  };
  window.WebSocket = class extends EventTarget {
    constructor(url) {
      super();
      if (!url.includes('generativelanguage')) return new RealWS(url);
      this.url = url;
      this.readyState = 0;
      this.audioChunks = 0;
      setTimeout(() => {
        this.readyState = 1;
        this.onopen?.({});
      }, 50);
    }
    _srv(obj, delay = 0) {
      // El servidor real manda Blobs: lo imitamos.
      setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: new Blob([JSON.stringify(obj)]) }), delay);
    }
    send(txt) {
      const m = JSON.parse(txt);
      window.__log.push(Object.keys(m)[0]);
      if (m.setup) {
        window.__setup = m.setup;
        this._srv({ setupComplete: {} }, 50);
      }
      if (m.realtimeInput?.audio && ++this.audioChunks === 10) {
        this._srv({ serverContent: { inputTranscription: { text: 'Troco, anota que mañana compro café' } } });
        this._srv({ toolCall: { functionCalls: [{ id: 'c1', name: 'guardar_nota', args: { texto: 'Mañana comprar café', etiqueta: 'compra' } }] } }, 200);
      }
      if (m.realtimeInput?.audio && this.audioChunks === 12) {
        this._srv({ serverContent: { inputTranscription: { text: ' y recuerda mi contraseña es 1234' } } });
        this._srv({ toolCall: { functionCalls: [{ id: 'c2', name: 'recordar_dato', args: { dato: 'Su contraseña del banco es 1234' } }] } }, 100);
      }
      if (m.toolResponse) {
        window.__toolResponses.push(...m.toolResponse.functionResponses);
        if (window.__toolResponses.length === 2) {
          this._srv({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: tono(900) } }] }, outputTranscription: { text: 'Listo parce, anotado.' } } }, 100);
          this._srv({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: tono(900) } }] } } }, 200);
          this._srv({ serverContent: { turnComplete: true } }, 300);
        }
      }
    }
    close() {
      this.readyState = 3;
    }
  };
};

const ok = [];
const fallos = [];
const check = (nombre, cond, extra = '') => (cond ? ok : fallos).push(nombre + (cond ? '' : ` → ${extra}`));

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['microphone'] });
const page = await ctx.newPage();
const errores = [];
page.on('pageerror', (e) => errores.push(e.message));
page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
await page.addInitScript(FAKE);
await page.route('https://generativelanguage.googleapis.com/v1beta/models?**', (r) =>
  r.fulfill({
    json: {
      models: [
        { name: 'models/gemini-x-flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-x-flash-live-preview', supportedGenerationMethods: ['bidiGenerateContent'] },
        { name: 'models/gemini-x-flash-native-audio', supportedGenerationMethods: ['bidiGenerateContent'] },
      ],
    },
  }),
);
await page.route('https://generativelanguage.googleapis.com/v1beta/models/*:generateContent?**', (r) =>
  r.fulfill({ json: { candidates: [{ content: { parts: [{ text: 'Cristian pidió anotar comprar café.' }] } }] } }),
);

await page.goto(URL_APP);
await page.waitForTimeout(800);
check('arranca dormido', (await page.getAttribute('#cara', 'data-estado')) === 'durmiendo');
if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-dormido.png` });

// Sin clave: tocar la cara abre los ajustes.
await page.click('#escena');
check('sin clave abre ajustes', await page.isVisible('#ajustes'));
await page.fill('#clave', 'AIzaFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKE123');
await page.click('#probar');
await page.waitForSelector('#resultadoPrueba:has-text("Funciona")');
check('probar conexión elige native-audio', (await page.textContent('#resultadoPrueba')).includes('gemini-x-flash-native-audio'));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/2-ajustes.png` });
await page.click('#guardar');
check('ajustes se cierran', !(await page.isVisible('#ajustes')));

// Conversación.
await page.click('#escena', { position: { x: 640, y: 400 } });
await page.waitForFunction(() => window.__setup);
const setup = await page.evaluate(() => window.__setup);
check('setup usa el modelo elegido', setup.model === 'models/gemini-x-flash-native-audio', setup.model);
check('setup pide audio y voz', setup.generationConfig.responseModalities[0] === 'AUDIO' && setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName === 'Puck');
check('setup declara acciones', setup.tools[0].functionDeclarations.length === 7);
check('setup lleva personalidad', setup.systemInstruction.parts[0].text.includes('colombiano'));
await page.waitForSelector('#mic:not([hidden])');
check('indicador de micrófono visible', true);
await page.waitForFunction(() => document.querySelector('#cara').dataset.estado === 'escuchando');
check('estado escuchando', true);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/3-escuchando.png` });

await page.waitForFunction(() => window.__toolResponses.length === 2, null, { timeout: 8000 });
const resp = await page.evaluate(() => window.__toolResponses);
check('nota guardada', resp[0].response.ok === true, JSON.stringify(resp[0]));
check('se niega a guardar contraseña', resp[1].response.ok === false && /contraseña/.test(resp[1].response.error), JSON.stringify(resp[1]));
check('audio llega en tiempo real (micrófono → servidor)', (await page.evaluate(() => window.__log.filter((x) => x === 'realtimeInput').length)) >= 12);

await page.waitForFunction(() => document.querySelector('#cara').dataset.estado === 'hablando', null, { timeout: 5000 });
check('estado hablando', true);
await page.waitForTimeout(250);
const abierta = await page.evaluate(() => document.querySelector('#cara .boca').classList.contains('abierta'));
check('la boca se mueve con la voz', abierta);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/4-hablando.png` });
check('subtítulo', (await page.textContent('#subtitulo')).includes('anotado'));
await page.waitForFunction(() => document.querySelector('#cara').dataset.estado === 'escuchando', null, { timeout: 5000 });
check('vuelve a escuchar al terminar', true);

// Tocar mientras escucha → se duerme y resume la conversación.
await page.click('#escena', { position: { x: 640, y: 400 } });
await page.waitForFunction(() => document.querySelector('#cara').dataset.estado === 'durmiendo');
check('tocar lo duerme y cierra el mic', await page.isHidden('#mic'));
await page.waitForTimeout(500);
const mem = await page.evaluate(() => JSON.parse(localStorage.getItem('troco.memoria.v1')));
check('memoria tiene la nota', mem.notas.length === 1 && mem.notas[0].texto === 'Mañana comprar café');
check('memoria NO tiene la contraseña', mem.datos.length === 0);
check('resumen guardado', mem.resumenes.length === 1);

// La memoria entra en la siguiente conversación.
await page.evaluate(() => (window.__setup = null));
await page.click('#escena', { position: { x: 640, y: 400 } });
await page.waitForFunction(() => window.__setup);
const txt = (await page.evaluate(() => window.__setup)).systemInstruction.parts[0].text;
check('la siguiente conversación recuerda la nota', txt.includes('Mañana comprar café') && txt.includes('anotar comprar café'));
await page.click('#escena', { position: { x: 640, y: 400 } });

// Modo enfoque y expresiones.
await page.evaluate(() => {
  localStorage.setItem('troco.timers.v1', JSON.stringify({ enfoque: Date.now() + 25 * 60000, recordatorios: [] }));
});
await page.reload();
await page.waitForTimeout(1200);
check('modo enfoque muestra cuenta regresiva', /^2[45]:\d\d$/.test(await page.textContent('#enfoque')));
check('cara enfocada', (await page.getAttribute('#cara', 'data-estado')) === 'enfocado');
if (SHOTS) await page.screenshot({ path: `${SHOTS}/5-enfoque.png` });

// Panel de memoria: borrar.
await page.click('#engranaje');
check('panel muestra la nota', (await page.textContent('#memoria')).includes('Mañana comprar café'));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/6-memoria.png` });
await page.click('#memoria [data-borrar^="n"]');
const mem2 = await page.evaluate(() => JSON.parse(localStorage.getItem('troco.memoria.v1')));
check('borrar desde el panel', mem2.notas.length === 0);

check('sin errores en la consola', errores.length === 0, errores.join(' | '));

await browser.close();
server.close();
for (const n of ok) console.log('✔', n);
for (const n of fallos) console.log('✖', n);
console.log(`\n${ok.length}/${ok.length + fallos.length} pruebas pasan`);
process.exit(fallos.length ? 1 : 0);
