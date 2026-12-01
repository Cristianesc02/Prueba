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
  // Esta parte prueba Gemini: sin reconocimiento de voz de Chrome (la escucha siempre se prueba aparte).
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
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
await ctx.addInitScript(() => (window.__pruebas = true)); // sin el saludo de la mañana (depende de la hora)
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

// ===== Modo Gemini =====
await page.click('#engranaje');
check('ajustes abren', await page.isVisible('#ajustes'));
check('por defecto es gratis (sin campo de clave)', (await page.inputValue('#motor')) === 'gratis' && !(await page.isVisible('#clave')));
await page.selectOption('#motor', 'gemini');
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
check('setup declara acciones', setup.tools[0].functionDeclarations.length >= 20);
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
  const t = Date.now();
  localStorage.setItem('troco.timers.v2', JSON.stringify({ lista: [], enfoque: { fase: 'trabajo', inicio: t, fin: t + 25 * 60000, ciclo: 2, ciclos: 4, trabajo: 25, descanso: 5 } }));
});
await page.reload();
await page.waitForTimeout(1200);
check('pomodoro muestra cuenta regresiva', /^2[45]:\d\d$/.test(await page.textContent('#pomodoro .p-tiempo')));
check('pomodoro muestra ciclos (2 de 4)', (await page.locator('#pomodoro .p-ciclos i.hecho').count()) === 1 && (await page.locator('#pomodoro .p-ciclos i.actual').count()) === 1);
check('cara enfocada', (await page.getAttribute('#cara', 'data-estado')) === 'enfocado');
if (SHOTS) await page.screenshot({ path: `${SHOTS}/5-enfoque.png` });

// Panel de memoria: borrar.
await page.click('#engranaje');
check('panel muestra la nota', (await page.textContent('#memoria')).includes('Mañana comprar café'));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/6-memoria.png` });
await page.click('#memoria [data-borrar^="n"]');
const mem2 = await page.evaluate(() => JSON.parse(localStorage.getItem('troco.memoria.v1')));
check('borrar desde el panel', mem2.notas.length === 0);


// ===== Modo gratis (sin clave) =====
await page.keyboard.press('Escape');
const p2 = await ctx.newPage();
p2.on('pageerror', (e) => errores.push('gratis: ' + e.message));
await p2.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false }));
  window.__dichos = [];
  // Reconocimiento de voz simulado: "oye" una frase distinta cada vez.
  const frases = ['Troco, anota que el lunes llevo el carro al taller', '¿qué notas tengo?'];
  let n = 0;
  window.__esperando = false; // después de hablar, Cristian espera la respuesta (silencio)
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() {
      setTimeout(() => this.onstart?.(), 10);
      if (window.__esperando) return setTimeout(() => this.onend?.(), 100);
      window.__esperando = true;
      const f = frases[n++];
      if (!f) return; // se queda escuchando en silencio
      setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: f }], { isFinal: true })] }), 300);
      setTimeout(() => this.onend?.(), 400);
    }
    abort() {}
    stop() {}
  };
  // Voz simulada.
  window.speechSynthesis.speak = (u) => {
    window.__esperando = false;
    window.__dichos.push(u.text);
    setTimeout(() => u.onend?.(), 200);
  };
});
let llamadas = 0;
await p2.route('https://api.groq.com/openai/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'whisper-large-v3' }, { id: 'llama-3.3-70b-versatile' }] } }));
await p2.route('https://api.groq.com/openai/v1/chat/completions', async (r) => {
  const body = JSON.parse(r.request().postData());
  llamadas++;
  if (llamadas === 1) check('gratis: usa el modelo elegido y la clave', body.model === 'llama-3.3-70b-versatile' && r.request().headers().authorization === 'Bearer gsk_prueba');
  const ultimo = body.messages[body.messages.length - 1];
  if (llamadas === 1) {
    check('gratis: manda acciones en formato OpenAI', body.tools?.[0]?.function?.parameters?.type === 'object');
    check('gratis: lleva personalidad', body.messages[0].content.includes('colombiano'));
    return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: null, tool_calls: [
      { id: 't1', type: 'function', function: { name: 'guardar_nota', arguments: '{"texto":"Lunes: llevar el carro al taller"}' } },
      { id: 't2', type: 'function', function: { name: 'temporizador', arguments: '{"minutos":0,"segundos":3,"etiqueta":"prueba"}' } },
    ] } }] } });
  }
  if (ultimo.role === 'tool') return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Listo parce. Anotado lo del carro.' } }] } });
  if (body.messages[0].content.startsWith('Resume')) return r.fulfill({ json: { choices: [{ message: { content: 'Cristian anotó llevar el carro al taller.' } }] } });
  if (ultimo.content?.includes('notas tengo')) return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 't3', type: 'function', function: { name: 'mostrar_notas', arguments: '{}' } }] } }] } });
  return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Tienes una: llevar el carro al taller el lunes.' } }] } });
});
await p2.goto(URL_APP);
await p2.waitForTimeout(500);
await p2.click('#escena', { position: { x: 640, y: 400 } });
check('gratis: sin clave pide la de Groq', await p2.isVisible('#claveGroq'));
await p2.fill('#claveGroq', 'gsk_prueba');
await p2.click('#probarGroq');
await p2.waitForSelector('#resultadoGroq:has-text("Funciona")');
check('gratis: probar conexión elige llama', (await p2.textContent('#resultadoGroq')).includes('llama-3.3-70b-versatile'));
await p2.click('#guardar');
await p2.click('#escena', { position: { x: 640, y: 400 } });
await p2.waitForSelector('.tarjeta-nota.entra', { timeout: 8000 });
check('animación: aparece la tarjeta de la nota', (await p2.textContent('.tarjeta-nota')).includes('carro al taller'));
await p2.waitForSelector('#relojes .reloj');
check('animación: temporizador con anillo en pantalla', (await p2.textContent('#relojes')).includes('prueba'));
if (SHOTS) await p2.screenshot({ path: `${SHOTS}/7-nota-y-timer.png` });
await p2.waitForSelector('.panel .postit', { timeout: 10000 });
check('mostrar notas: post-its en pantalla', (await p2.textContent('.panel')).includes('carro al taller'));
if (SHOTS) await p2.screenshot({ path: `${SHOTS}/8-notas.png` });
await p2.waitForSelector('.alarma', { timeout: 8000 });
check('alarma al terminar el temporizador', (await p2.textContent('.alarma')).includes('prueba'));
if (SHOTS) await p2.screenshot({ path: `${SHOTS}/9-alarma.png` });
await p2.click('.alarma');
await p2.click('.panel .p-cabeza button');
check('insignia de notas cuenta 1', (await p2.textContent('#ins-notas b')) === '1');
await p2.waitForFunction(() => window.__dichos.length >= 3, null, { timeout: 10000 });
const dichos = await p2.evaluate(() => window.__dichos);
check('gratis: habla la respuesta por frases', dichos[0] === 'Listo parce.' && dichos[1] === 'Anotado lo del carro.', JSON.stringify(dichos));
check('gratis: sigue la conversación sin tocar ("¿qué notas tengo?" al instante)', dichos.some((d) => d.includes('taller el lunes') || d.includes('Aquí están tus notas')), JSON.stringify(dichos));
const memG = await p2.evaluate(() => JSON.parse(localStorage.getItem('troco.memoria.v1')));
check('gratis: guardó la nota', memG.notas[0]?.texto === 'Lunes: llevar el carro al taller');
await p2.waitForFunction(() => document.querySelector('#cara').dataset.estado === 'escuchando');
await p2.click('#escena', { position: { x: 640, y: 400 } });
await p2.waitForTimeout(500);
check('gratis: se duerme al tocar', (await p2.getAttribute('#cara', 'data-estado')) === 'durmiendo');
const memG2 = await p2.evaluate(() => JSON.parse(localStorage.getItem('troco.memoria.v1')));
check('gratis: resumen guardado', memG2.resumenes.length === 1, JSON.stringify(memG2.resumenes));


// ===== Escucha siempre: "Hola Troco, pon un timer de 5 segundos" sin tocar =====
const p3 = await ctx.newPage();
p3.on('pageerror', (e) => errores.push('oido: ' + e.message));
await p3.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  window.__dichos = [];
  window.__recs = 0;
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() {
      const n = ++window.__recs;
      setTimeout(() => this.onstart?.(), 10);
      if (n === 1) {
        // Primero algo que NO es su nombre…
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'yo toco la guitarra' }], { isFinal: true })] }), 200);
        setTimeout(() => this.onend?.(), 1500);
      }
      if (n === 2) {
        // …y luego lo llama.
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'hola troco pon un timer' }], { isFinal: false })] }), 200);
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'hola troco pon un timer de 5 segundos' }], { isFinal: true })] }), 500);
      }
    }
    abort() {}
    stop() {}
  };
  window.speechSynthesis.speak = (u) => {
    window.__dichos.push(u.text);
    setTimeout(() => u.onend?.(), 100);
  };
});
let pedido = null;
await p3.route('https://api.groq.com/openai/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }] } }));
await p3.route('https://api.groq.com/openai/v1/chat/completions', async (r) => {
  const body = JSON.parse(r.request().postData());
  const ultimo = body.messages[body.messages.length - 1];
  if (ultimo.role === 'user' && !pedido) {
    pedido = ultimo.content;
    return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'w1', type: 'function', function: { name: 'temporizador', arguments: '{"segundos":5}' } }] } }] } });
  }
  return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Listo, cinco segundos.' } }] } });
});
await p3.goto(URL_APP);
await p3.waitForTimeout(400);
await p3.waitForSelector('#oreja:not([hidden])', { timeout: 3000 });
check('oído: empieza a escuchar SIN tocar la pantalla', true);
check('oído: la pista dice cómo llamarlo (o muestra lo que oye)', /Hola Troco|👂/.test(await p3.textContent('#pista')));
await p3.waitForSelector('#pista.oyendo');
check('oído: muestra en pantalla lo que oye', (await p3.textContent('#pista')).includes('yo toco la guitarra'));
await p3.waitForSelector('#relojes .reloj', { timeout: 10000 });
check('oído: "yo toco la guitarra" no lo despierta y "hola troco" sí', (await p3.evaluate(() => window.__recs)) >= 2);
check('oído: el resto de la frase llega como pedido', pedido === 'pon un timer de 5 segundos', pedido);
check('oído: puso el timer sin tocar la pantalla', (await p3.textContent('#relojes')).includes('00:0'));
check('oído: el indicador de micrófono de conversación se ve', await p3.isVisible('#mic'));


// Solo "Hola Troco" (sin pedido): contesta en voz alta.
const p4 = await ctx.newPage();
p4.on('pageerror', (e) => errores.push('saludo: ' + e.message));
await p4.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  window.__dichos = [];
  let n = 0;
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() {
      if (++n === 1) {
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'hola troco' }], { isFinal: true })] }), 200);
        setTimeout(() => this.onend?.(), 300);
      }
    }
    abort() {}
    stop() {}
  };
  window.speechSynthesis.speak = (u) => {
    window.__dichos.push(u.text);
    setTimeout(() => u.onend?.(), 100);
  };
});
await p4.route('https://api.groq.com/openai/v1/**', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }], choices: [{ message: { role: 'assistant', content: 'ok' } }] } }));
await p4.goto(URL_APP);
await p4.waitForFunction(() => window.__dichos.length > 0, null, { timeout: 8000 });
await p4.waitForTimeout(400);
check('oído: con solo "Hola Troco" contesta en voz alta', /Dime|Hola|Aquí estoy|Qué más/.test((await p4.evaluate(() => window.__dichos)).join(' ')));


// ===== Dentro de la app de Android (puente nativo simulado) =====
const p5 = await ctx.newPage();
p5.on('pageerror', (e) => errores.push('app: ' + e.message));
await p5.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  // Sin APIs de Chrome: todo debe pasar por el puente.
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
  window.__nativo = { escuchas: 0, dichos: [], voces: 0 };
  const emitir = (o) => setTimeout(() => window.__trocoNativo?.(o), 30);
  window.TrocoNativo = {
    escuchar(id, lang) {
      const n = ++window.__nativo.escuchas;
      emitir({ tipo: 'oido', id, evento: 'start' });
      emitir({ tipo: 'oido', id, evento: 'audiostart' });
      if (n === 1) {
        setTimeout(() => window.__trocoNativo({ tipo: 'oido', id, evento: 'parcial', dato: 'hola troco' }), 100);
        setTimeout(() => window.__trocoNativo({ tipo: 'oido', id, evento: 'final', dato: 'hola troco qué hora es' }), 200);
        setTimeout(() => window.__trocoNativo({ tipo: 'oido', id, evento: 'end' }), 250);
      }
    },
    dejarDeEscuchar() {},
    vozLista: () => true,
    voces: () => JSON.stringify([{ name: 'es-us-x-esd-local', lang: 'es-US', red: false }, { name: 'es-us-x-sfb-network', lang: 'es-US', red: true }]),
    hablar(id, texto, voz) {
      window.__nativo.dichos.push({ texto, voz });
      emitir({ tipo: 'voz', id, evento: 'start' });
      setTimeout(() => window.__trocoNativo({ tipo: 'voz', id, evento: 'end' }), 80);
    },
    callar() {},
  };
});
await p5.route('https://api.groq.com/openai/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }] } }));
await p5.route('https://api.groq.com/openai/v1/chat/completions', (r) => r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Son las tres, parce.' } }] } }));
await p5.goto(URL_APP);
await p5.waitForFunction(() => window.__nativo.dichos.length > 0, null, { timeout: 8000 });
const dn = await p5.evaluate(() => window.__nativo.dichos);
check('app: escucha con el oído de Android sin tocar y responde con su voz', dn[0].texto.includes('tres'), JSON.stringify(dn));
await p5.click('#engranaje');
const opciones = await p5.$$eval('#vozSistema option', (o) => o.map((x) => x.textContent));
check('app: lista las voces de Android con nombre legible', opciones.some((t) => t.includes('voz esd')), JSON.stringify(opciones));


// ===== Indicador de "haciendo algo" + festivos =====
const p6 = await ctx.newPage();
p6.on('pageerror', (e) => errores.push('festivos: ' + e.message));
await p6.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false }));
  let n = 0;
  window.SpeechRecognition = class {
    start() {
      if (++n === 1) {
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'cuándo es el próximo festivo' }], { isFinal: true })] }), 200);
        setTimeout(() => this.onend?.(), 300);
      }
    }
    abort() {}
  };
  window.speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), 50);
});
let vuelta = 0;
await p6.route('https://api.groq.com/openai/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }] } }));
await p6.route('https://api.groq.com/openai/v1/chat/completions', async (r) => {
  vuelta++;
  await new Promise((res) => setTimeout(res, 800)); // el modelo se demora
  if (vuelta === 1) return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'f1', type: 'function', function: { name: 'festivos', arguments: '{}' } }] } }] } });
  return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'El próximo es el 8 de diciembre.' } }] } });
});
await p6.route('https://date.nager.at/**', (r) => r.fulfill({ json: [{ date: '2026-12-08', localName: 'La Inmaculada Concepción' }, { date: '2026-12-25', localName: 'Navidad' }] }));
await p6.goto(URL_APP);
await p6.click('#escena', { position: { x: 640, y: 400 } });
await p6.waitForSelector('#pista.trabajando', { timeout: 5000 });
check('se ve que está pensando (letrero + puntitos)', (await p6.getAttribute('#cara', 'data-estado')) === 'pensando');
if (SHOTS) await p6.screenshot({ path: `${SHOTS}/10-pensando.png` });
await p6.waitForFunction(() => document.querySelector('#pista').textContent.includes('festivos'), null, { timeout: 5000 });
check('dice qué está haciendo: "Buscando festivos…"', true);
await p6.waitForSelector('.panel .bloque', { timeout: 5000 });
check('festivos en pantalla', (await p6.textContent('.panel')).includes('Navidad'));
if (SHOTS) await p6.screenshot({ path: `${SHOTS}/11-festivos.png` });


// ===== Claude como cerebro + recordatorio semanal + alarma del sistema + Telegram =====
const p7 = await ctx.newPage();
p7.on('pageerror', (e) => errores.push('claude: ' + e.message));
await p7.addInitScript(() => {
  if (!sessionStorage.getItem('iniciado')) {
    sessionStorage.setItem('iniciado', '1');
    localStorage.clear();
    localStorage.setItem('troco.clave.claude', 'sk-ant-prueba');
    localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false, motor: 'claude', v2: true }));
    localStorage.setItem('troco.telegram', JSON.stringify({ token: '1:abc', chat: '42', alertas: true }));
  }
  window.__alarmas = [];
  window.__pedidosClaude = [];
  let n = 0;
  const emitir = (o, ms = 30) => setTimeout(() => window.__trocoNativo?.(o), ms);
  // Puente nativo simulado: oído, voz y alarmas de Android.
  window.TrocoNativo = {
    escuchar(id) {
      emitir({ tipo: 'oido', id, evento: 'start' });
      if (++n === 1) {
        emitir({ tipo: 'oido', id, evento: 'final', dato: 'recuérdame todos los lunes a las 9 la reunión de equipo' }, 150);
        emitir({ tipo: 'oido', id, evento: 'end' }, 200);
      }
    },
    dejarDeEscuchar() {},
    voces: () => '[]',
    hablar(id) {
      emitir({ tipo: 'voz', id, evento: 'end' }, 50);
    },
    callar() {},
    programarAlarma: (...a) => window.__alarmas.push(a),
    cancelarAlarma() {},
    configurarTelegram() {},
  };
});
// SDK de Anthropic simulado (mismo uso: new Anthropic(...).beta.messages.create).
await p7.route('https://esm.sh/@anthropic-ai/sdk@1.11.0', (r) =>
  r.fulfill({
    contentType: 'text/javascript',
    body: `export default class Anthropic {
      constructor(o) { this.o = o; this.beta = { messages: { create: async (req) => {
        window.__pedidosClaude.push(req);
        const ultimo = req.messages[req.messages.length - 1];
        const conResultado = Array.isArray(ultimo.content) && ultimo.content.some((b) => b.type === 'tool_result');
        if (!conResultado) return { stop_reason: 'tool_use', content: [
          { type: 'thinking', thinking: '', signature: 'x' },
          { type: 'tool_use', id: 'tu1', name: 'recordatorio', input: { texto: 'Reunión de equipo', dias: ['lunes'], hora: '09:00' } } ] };
        return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Listo, todos los lunes a las 9 te aviso.' }] };
      } } };
      }
    }`,
  }),
);
const telegramas = [];
await p7.route('https://api.telegram.org/**', (r) => {
  telegramas.push(r.request().postData());
  r.fulfill({ json: { ok: true } });
});
await p7.goto(URL_APP);
await p7.click('#escena', { position: { x: 640, y: 400 } });
await p7.waitForFunction(() => window.__pedidosClaude.length >= 2, null, { timeout: 10000 });
const pc = await p7.evaluate(() => window.__pedidosClaude);
check('Claude: usa el modelo por defecto y las acciones', pc[0].model === 'claude-opus-5-5' && pc[0].tools.some((t) => t.name === 'recordatorio') && pc[0].system.includes('colombiano'));
check('Claude: devuelve su razonamiento intacto junto al resultado', pc[1].messages.some((m) => m.role === 'assistant' && m.content[0].type === 'thinking'));
const al = await p7.evaluate(() => window.__alarmas);
const dia = new Date(al[0]?.[1]);
check('recordatorio semanal programado como alarma del sistema (lunes 9:00)', al.length === 1 && dia.getDay() === 1 && dia.getHours() === 9 && JSON.parse(al[0][4]).dias[0] === 1, JSON.stringify(al));
await p7.waitForSelector('#ins-recordatorios:not([hidden])');
check('recordatorio lejano: no se queda en pantalla, va al contador ⏰', (await p7.textContent('#ins-recordatorios b')) === '1' && (await p7.$$('#relojes .reloj')).length === 0);
await p7.click('#ins-recordatorios');
check('al tocar ⏰ se ve la lista con 🔁', (await p7.textContent('.panel')).includes('🔁'));
await p7.click('.panel .p-cabeza button');
// Que suene ya (simulado) y avise por Telegram.
await p7.evaluate(() => {
  const t = JSON.parse(localStorage.getItem('troco.timers.v2'));
  t.lista[0].fin = Date.now() - 500;
  localStorage.setItem('troco.timers.v2', JSON.stringify(t));
});
await p7.reload();
await p7.waitForSelector('.alarma', { timeout: 5000 });
await p7.waitForTimeout(500);
check('al sonar avisa por Telegram', telegramas.some((b) => (new URLSearchParams(b || '').get('text') || '').includes('Reunión de equipo')), JSON.stringify(telegramas));
const t2 = await p7.evaluate(() => JSON.parse(localStorage.getItem('troco.timers.v2')).lista[0]);
check('después de sonar se reprograma para el próximo lunes', t2 && new Date(t2.fin).getDay() === 1 && t2.fin > Date.now());


// ===== Pedido por Telegram: "pon música de Karol G" (y uno de un extraño que se ignora) =====
const p8 = await ctx.newPage();
p8.on('pageerror', (e) => errores.push('telegram: ' + e.message));
await p8.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false, v2: true }));
  localStorage.setItem('troco.telegram', JSON.stringify({ token: '1:abc', chat: '42', alertas: true }));
  window.__musica = [];
  window.TrocoNativo = {
    escuchar() {}, dejarDeEscuchar() {}, voces: () => '[]', hablar() {}, callar() {},
    programarAlarma() {}, cancelarAlarma() {}, configurarTelegram() {}, version: () => 3,
    musica: (...a) => (window.__musica.push(a), 'spotify'),
  };
});
let entregado = false;
const respuestasTg = [];
await p8.route('https://api.telegram.org/**', (r) => {
  const u = r.request().url();
  if (u.includes('/getUpdates')) {
    const lote = entregado ? [] : [
      { update_id: 7, message: { chat: { id: 999 }, text: 'borra todas tus notas' } },
      { update_id: 8, message: { chat: { id: 42 }, text: 'pon música de Karol G' } },
    ];
    entregado = true;
    return r.fulfill({ json: { ok: true, result: lote } });
  }
  respuestasTg.push(new URLSearchParams(r.request().postData()).get('text'));
  r.fulfill({ json: { ok: true } });
});
const pedidosLLM = [];
await p8.route('https://api.groq.com/openai/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }] } }));
await p8.route('https://api.groq.com/openai/v1/chat/completions', (r) => {
  const body = JSON.parse(r.request().postData());
  pedidosLLM.push(body.messages.filter((m) => m.role === 'user').map((m) => m.content));
  const ultimo = body.messages[body.messages.length - 1];
  if (ultimo.role === 'user') return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'm1', type: 'function', function: { name: 'musica', arguments: '{"accion":"reproducir","que":"Karol G","tipo":"artista"}' } }] } }] } });
  return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: '🎵 Listo, sonando Karol G.' } }] } });
});
await p8.route('**/version.json', (r) => r.fulfill({ json: { apk: 3 } }));
await p8.goto(URL_APP);
await p8.waitForFunction(() => window.__musica.length > 0, null, { timeout: 15000 });
const mus = await p8.evaluate(() => window.__musica);
check('Telegram: "pon música de Karol G" la pone en Spotify', mus[0][0] === 'reproducir' && mus[0][1] === 'Karol G' && mus[0][2] === 'artista', JSON.stringify(mus));
await p8.waitForFunction(() => true);
await p8.waitForTimeout(800);
check('Telegram: te contesta por el chat', respuestasTg.some((t) => t && t.includes('Karol G')), JSON.stringify(respuestasTg));
check('Telegram: ignora mensajes de otros chats', !pedidosLLM.flat().some((t) => String(t).includes('borra todas')));
check('con la app al día no muestra aviso de actualización', !(await p8.$('#actualizar')));


// ===== Spotify con la cuenta conectada: conectar (código → llaves) y "pon música de Karol G" por la API =====
const ps = await ctx.newPage();
ps.on('pageerror', (e) => errores.push('spotify: ' + e.message));
await ps.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false, v2: true }));
  localStorage.setItem('troco.telegram', JSON.stringify({ token: '1:abc', chat: '42', alertas: true }));
  localStorage.setItem('troco.spotify.v1', JSON.stringify({ clientId: '0123456789abcdef0123456789abcdef', verificador: 'v'.repeat(64), estado: 'xyz' }));
  window.__musica = [];
  window.TrocoNativo = {
    escuchar() {}, dejarDeEscuchar() {}, voces: () => '[]', hablar() {}, callar() {},
    programarAlarma() {}, cancelarAlarma() {}, configurarTelegram() {}, version: () => 7,
    musica: (...a) => (window.__musica.push(a), a[0] === 'abrir' && (window.__abierto = true), 'spotify'),
    spotifyPendiente: () => 'troco://spotify?code=abc123&state=xyz',
  };
});
const spot = { token: [], play: [], abrioAntes: null };
await ps.route('https://accounts.spotify.com/api/token', (r) => {
  spot.token.push(Object.fromEntries(new URLSearchParams(r.request().postData())));
  r.fulfill({ json: { access_token: 'AT', refresh_token: 'RT', expires_in: 3600 } });
});
await ps.route('https://api.spotify.com/v1/**', async (r) => {
  const u = new URL(r.request().url());
  if (u.pathname.endsWith('/me/player/devices'))
    return r.fulfill({ json: { devices: (await ps.evaluate(() => !!window.__abierto)) ? [{ id: 'tab1', name: 'Lenovo Tab', type: 'Tablet', is_active: false }, { id: 'mac', name: 'MacBook', type: 'Computer', is_active: true }] : [] } });
  if (u.pathname.endsWith('/search')) return r.fulfill({ json: { artists: { items: [{ name: 'KAROL G', uri: 'spotify:artist:kg', type: 'artist' }] }, tracks: { items: [{ name: 'Provenza', uri: 'spotify:track:pv', artists: [{ name: 'KAROL G' }] }] } } });
  if (u.pathname.endsWith('/me/player/shuffle')) return r.fulfill({ status: 204 });
  if (u.pathname.endsWith('/me/player/play')) {
    spot.play.push({ device: u.searchParams.get('device_id'), cuerpo: JSON.parse(r.request().postData() || '{}'), auth: r.request().headers().authorization });
    return r.fulfill({ status: 204 });
  }
  r.fulfill({ status: 404, json: { error: { message: 'no' } } });
});
let entregadoS = false;
await ps.route('https://api.telegram.org/**', (r) => {
  if (r.request().url().includes('/getUpdates')) {
    const lote = entregadoS ? [] : [{ update_id: 9, message: { chat: { id: 42 }, text: 'pon música de Karol G' } }];
    entregadoS = true;
    return r.fulfill({ json: { ok: true, result: lote } });
  }
  r.fulfill({ json: { ok: true } });
});
await ps.route('https://api.groq.com/openai/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }] } }));
await ps.route('https://api.groq.com/openai/v1/chat/completions', (r) => {
  const body = JSON.parse(r.request().postData());
  const ultimo = body.messages[body.messages.length - 1];
  if (ultimo.role === 'user') return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'm1', type: 'function', function: { name: 'musica', arguments: '{"accion":"reproducir","que":"Karol G"}' } }] } }] } });
  return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Listo.' } }] } });
});
await ps.route('**/version.json', (r) => r.fulfill({ json: { apk: 7 } }));
await ps.goto(URL_APP);
await ps.waitForFunction(() => JSON.parse(localStorage.getItem('troco.spotify.v1') || '{}').refresh === 'RT', null, { timeout: 8000 }).catch(() => {});
const guardado = await ps.evaluate(() => JSON.parse(localStorage.getItem('troco.spotify.v1') || '{}'));
check('Spotify: al volver de Chrome cambia el código por las llaves (PKCE, sin secreto)', guardado.refresh === 'RT' && spot.token[0]?.code === 'abc123' && spot.token[0]?.code_verifier === 'v'.repeat(64) && !spot.token[0]?.client_secret, JSON.stringify(spot.token));
await ps.waitForFunction(() => true);
for (let i = 0; i < 60 && !spot.play.length; i++) await ps.waitForTimeout(250);
check('Spotify: "pon música de Karol G" busca y le da play a la artista en la tablet', spot.play[0]?.device === 'tab1' && spot.play[0]?.cuerpo?.context_uri === 'spotify:artist:kg' && spot.play[0]?.auth === 'Bearer AT', JSON.stringify(spot.play));
check('Spotify: si estaba cerrado lo abre para que aparezca y luego vuelve a Troco', (await ps.evaluate(() => window.__musica.map((m) => m[0]))).join() === 'abrir,volver', JSON.stringify(await ps.evaluate(() => window.__musica)));
await ps.close();


// ===== Mac sin escribir nada: lo encuentra en la Wi-Fi y tú tocas "Permitir" en el Mac =====
const pm = await ctx.newPage();
pm.on('pageerror', (e) => errores.push('mac-auto: ' + e.message));
await pm.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false, v2: true }));
  window.__pedidosMac = [];
  const emitir = (o, ms = 30) => setTimeout(() => window.__trocoNativo?.(o), ms);
  window.TrocoNativo = {
    escuchar() {}, dejarDeEscuchar() {}, voces: () => '[]', hablar() {}, callar() {}, version: () => 8,
    buscarMac: (id) => emitir({ tipo: 'mac', id, evento: 'encontrado', dato: '192.168.1.37:7777' }, 300),
    mac(id, metodo, url, codigo, cuerpo) {
      const ruta = new URL(url).pathname;
      window.__pedidosMac.push(ruta + ' ' + codigo);
      const res = (status, body) => emitir({ tipo: 'mac', id, evento: 'respuesta', dato: JSON.stringify({ status, body: JSON.stringify(body) }) });
      if (ruta === '/emparejar') return res(200, { codigo: '654321' });
      if (codigo !== '654321') return res(401, { error: 'Código incorrecto' });
      if (ruta === '/salud') return res(200, { ok: true });
      res(404, {});
    },
  };
});
await pm.route('https://api.groq.com/openai/v1/**', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }] } }));
await pm.goto(URL_APP);
await pm.waitForFunction(() => JSON.parse(localStorage.getItem('troco.mac') || '{}').codigo === '654321', null, { timeout: 12000 }).catch(() => {});
const macAuto = await pm.evaluate(() => JSON.parse(localStorage.getItem('troco.mac') || '{}'));
check('Mac: lo encuentra solo en la Wi-Fi y se empareja al tocar "Permitir" (sin escribir nada)', macAuto.direccion === '192.168.1.37:7777' && macAuto.codigo === '654321', JSON.stringify(macAuto) + ' ' + JSON.stringify(await pm.evaluate(() => window.__pedidosMac)));
await pm.close();


// ===== Chat 💬: le escribes "qué tareas tengo mañana en MAIA" → lo delega a la Mac → ves los pasos y la respuesta =====
const pChat = await ctx.newPage();
pChat.on('pageerror', (e) => errores.push('chat: ' + e.message));
await pChat.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false, v2: true }));
  localStorage.setItem('troco.mac', JSON.stringify({ direccion: '192.168.40.42:7777', codigo: '111111' }));
  window.__alMac = [];
  let consultas = 0;
  const emitir = (o, ms = 30) => setTimeout(() => window.__trocoNativo?.(o), ms);
  window.TrocoNativo = {
    escuchar() {}, dejarDeEscuchar() {}, voces: () => '[]', hablar() {}, callar() {}, version: () => 9,
    mac(id, metodo, url, codigo, cuerpo) {
      const ruta = new URL(url).pathname;
      const res = (status, body) => emitir({ tipo: 'mac', id, evento: 'respuesta', dato: JSON.stringify({ status, body: JSON.stringify(body) }) });
      if (ruta === '/salud') return res(200, { ok: true });
      if (ruta === '/tareas') return window.__alMac.push(JSON.parse(cuerpo).texto), res(200, { id: 'c1' });
      if (ruta === '/tareas/c1')
        return ++consultas < 2
          ? res(200, { estado: 'trabajando', avance: 'Abriendo maia-hq.web.app', pasos: ['Abriendo maia-hq.web.app'] })
          : res(200, { estado: 'listo', pasos: ['Abriendo maia-hq.web.app', 'Leyendo la página'], resultado: { decir: 'Mañana tienes 2 tareas en Mi Semana: QA del checkout y DataLayer de login.' } });
      res(404, {});
    },
  };
});
await pChat.route('https://api.groq.com/openai/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }] } }));
await pChat.route('https://api.groq.com/openai/v1/chat/completions', (r) => {
  const body = JSON.parse(r.request().postData());
  const ultimo = body.messages[body.messages.length - 1];
  if (ultimo.role === 'user' && body.tools?.some((t) => t.function.name === 'encargar_al_mac'))
    return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'e1', type: 'function', function: { name: 'encargar_al_mac', arguments: JSON.stringify({ texto: 'Abre MAIA, Mi Semana, y dime qué tareas tengo para mañana' }) } }] } }] } });
  return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Listo, la Mac está revisando MAIA; te aviso.' } }] } });
});
await pChat.goto(URL_APP);
await pChat.waitForTimeout(1500);
await pChat.click('#ins-chat');
await pChat.fill('#chatTexto', 'busca en maia qué tareas tengo para mañana');
await pChat.press('#chatTexto', 'Enter');
await pChat.waitForSelector('#chatLista .mac .resp', { timeout: 15000 }).catch(() => {});
const textoChat = await pChat.textContent('#chatLista');
check('chat: lo que escribes lo delega a la Mac sin decir "dile a la Mac"', /maia/i.test(await pChat.evaluate(() => window.__alMac[0] || '')));
check('chat: se ven los pasos de la Mac y la respuesta concreta', /Abriendo maia-hq\.web\.app/.test(textoChat) && /2 tareas en Mi Semana/.test(textoChat) && /La Mac terminó/.test(textoChat), textoChat);
await pChat.close();


// ===== Groq lleno (429) → cambia de modelo · pastilla 8 am y 8 pm · nota repetida · interrumpir con la voz =====
const p9 = await ctx.newPage();
p9.on('pageerror', (e) => errores.push('p9: ' + e.message));
await p9.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false, v2: true }));
  window.__dichos = [];
  window.__callado = 0;
  let n = 0;
  const frases = ['recuérdame tomar la pastilla a las 8 de la mañana y a las 8 de la noche', 'cuéntame algo largo'];
  window.SpeechRecognition = class {
    start() {
      setTimeout(() => this.onstart?.(), 10);
      if (window.__esperando && !window.__hablandoLargo) return setTimeout(() => this.onend?.(), 100);
      const k = ++n;
      if (k <= 2 && frases[k - 1]) {
        window.__esperando = true;
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: frases[k - 1] }], { isFinal: true })] }), 200);
        setTimeout(() => this.onend?.(), 300);
      } else if (window.__hablandoLargo && !window.__interrumpio) {
        // Le habla encima mientras Troco habla.
        window.__interrumpio = true;
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'espera mejor dime qué hora es' }], { isFinal: false })] }), 200);
      }
    }
    abort() {}
  };
  window.speechSynthesis.speak = (u) => {
    window.__esperando = false;
    window.__dichos.push(u.text);
    if (u.text.includes('Había una vez')) {
      window.__hablandoLargo = true;
      window.__uLargo = u;
    } else setTimeout(() => u.onend?.(), 50);
  };
  window.speechSynthesis.cancel = () => {
    window.__callado++;
    window.__hablandoLargo = false;
  };
});
const modelos = [];
const usuarios = [];
await p9.route('https://api.groq.com/openai/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }, { id: 'openai/gpt-oss-120b' }] } }));
await p9.route('https://api.groq.com/openai/v1/chat/completions', (r) => {
  const b = JSON.parse(r.request().postData());
  modelos.push(b.model);
  if (b.model === 'llama-3.3-70b-versatile') return r.fulfill({ status: 429, json: { error: { message: 'Rate limit reached for model on tokens per minute (TPM)' } } });
  const ultimo = b.messages[b.messages.length - 1];
  if (ultimo.role === 'user') usuarios.push({ texto: ultimo.content, herramientas: (b.tools || []).length });
  const t = String(ultimo.content || '');
  if (t.includes('pastilla'))
    return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: null, tool_calls: [
      { id: 'p1', type: 'function', function: { name: 'recordatorio', arguments: '{"texto":"Tomar la pastilla","dias":["todos"],"horas":["08:00","20:00"]}' } },
      { id: 'p2', type: 'function', function: { name: 'recordatorio', arguments: '{"texto":"Tomar la pastilla","dias":["todos"],"horas":["08:00","20:00"]}' } },
    ] } }] } });
  if (t.includes('cuéntame')) return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Había una vez un robot que vivía en una tablet y le encantaba la música.' } }] } });
  if (t.includes('hora')) return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Son las tres.' } }] } });
  return r.fulfill({ json: { choices: [{ message: { role: 'assistant', content: 'Listo, todos los días a las 8 am y 8 pm.' } }] } });
});
await p9.goto(URL_APP);
await p9.click('#escena', { position: { x: 640, y: 400 } });
await p9.waitForFunction(() => JSON.parse(localStorage.getItem('troco.timers.v2') || '{"lista":[]}').lista.length >= 2, null, { timeout: 15000 });
check('Groq lleno (429): cambia solo a otro modelo', modelos.includes('openai/gpt-oss-120b'), JSON.stringify(modelos));
const lista9 = await p9.evaluate(() => JSON.parse(localStorage.getItem('troco.timers.v2')).lista);
const hs = lista9.map((t) => new Date(t.fin).getHours()).sort((a, b) => a - b);
check('pastilla: dos recordatorios diarios (8 am y 8 pm), sin duplicados', lista9.length === 2 && hs[0] === 8 && hs[1] === 20 && lista9.every((t) => t.repetir?.dias?.length === 7), JSON.stringify(lista9));
check('a cada pedido solo van las acciones relacionadas (ahorra cupo)', usuarios[0] && usuarios[0].herramientas < 15, JSON.stringify(usuarios[0]));
await p9.waitForFunction(() => window.__callado > 0, null, { timeout: 15000 });
check('interrumpirlo con la voz: se calla', true);
await p9.waitForFunction(() => window.__dichos.some((d) => d.includes('Son las tres')), null, { timeout: 15000 });
check('…y atiende lo que le dijiste encima', true);


// ===== Trabajo (LLA): conversación real de la sesión; nada de esto va a Groq =====
const p10 = await ctx.newPage();
p10.on('pageerror', (e) => errores.push('trabajo: ' + e.message));
await p10.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('troco.clave.groq', 'gsk_prueba');
  localStorage.setItem('troco.ajustes.v1', JSON.stringify({ escuchaSiempre: false, v2: true, pedidosTelegram: false }));
  localStorage.setItem('troco.mac', JSON.stringify({ direccion: '192.168.1.20:7777', codigo: '123456' }));
  localStorage.setItem('troco.trabajo.v1', JSON.stringify({ tickets: { 'METAC-48733': { key: 'METAC-48733', padre: 'METAC-48730', tipo: 'subtarea de DataLayers', titulo: 'la validación del ZIP y la ciudad en el Billing Address', maia: true, asignado: 'John', actualizado: Date.now() } } }));
  window.__dichos = [];
  window.__alMac = [];
  const frases = ['es el 48733', 'el 26667', 'no, ese ya lo pasamos a rejected', 'dame un texto para Jira de que no necesitamos criterios de Analytics', 'ya quedaron?', 'dile a la Mac que me cree una tarea en Mi Semana para mañana'];
  let k = 0;
  let esperando = false;
  const emitir = (o, ms = 30) => setTimeout(() => window.__trocoNativo?.(o), ms);
  window.TrocoNativo = {
    version: () => 7,
    escuchar(id) {
      emitir({ tipo: 'oido', id, evento: 'start' });
      if (esperando || k >= frases.length) return emitir({ tipo: 'oido', id, evento: 'end' }, 120);
      esperando = true;
      emitir({ tipo: 'oido', id, evento: 'final', dato: frases[k++] }, 150);
      emitir({ tipo: 'oido', id, evento: 'end' }, 200);
    },
    dejarDeEscuchar() {},
    voces: () => '[]',
    hablar(id, texto) {
      esperando = false;
      window.__dichos.push(texto);
      emitir({ tipo: 'voz', id, evento: 'end' }, 40);
    },
    callar() {},
    // Mac simulado (mismo protocolo que mac-agent/servidor.mjs).
    mac(id, metodo, url, codigo, cuerpo) {
      const ruta = new URL(url).pathname;
      const res = (status, body) => emitir({ tipo: 'mac', id, evento: 'respuesta', dato: JSON.stringify({ status, body: JSON.stringify(body) }) });
      if (codigo !== '123456') return res(401, { error: 'Código incorrecto' });
      if (ruta === '/salud') return res(200, { ok: true, nombre: 'MacBook-Air-de-Cristian' });
      if (ruta === '/tareas') {
        window.__alMac.push(JSON.parse(cuerpo).texto);
        return res(200, { id: 't1' });
      }
      if (ruta === '/tareas/t1') return res(200, { estado: 'listo', resultado: { decir: 'Listo, te dejo el texto en pantalla.', detalle: 'No new Analytics criteria are required for this ticket.' } });
      res(404, {});
    },
  };
});
const aGroq = [];
await p10.route('https://api.groq.com/openai/v1/**', (r) => {
  aGroq.push(r.request().postData() || '');
  r.fulfill({ json: { data: [{ id: 'llama-3.3-70b-versatile' }], choices: [{ message: { role: 'assistant', content: 'ok' } }] } });
});
await p10.goto(URL_APP);
await p10.waitForTimeout(3500); // revisa que el Mac esté prendido
await p10.click('#escena', { position: { x: 640, y: 400 } });
await p10.waitForFunction(() => window.__dichos.some((d) => d.includes('48733')), null, { timeout: 15000 });
const d10 = () => p10.evaluate(() => window.__dichos.join(' | '));
check('"es el 48733": responde de memoria (padre, MAIA y asignado) en una frase', /48733.*METAC-48730.*MAIA.*John/.test(await d10()), await d10());
await p10.waitForFunction(() => window.__dichos.some((d) => d.includes('¿Lo reviso en el Mac?')), null, { timeout: 15000 });
check('"el 26667": no lo tiene y ofrece revisarlo en el Mac', true);
await p10.waitForFunction(() => window.__dichos.some((d) => d.includes('queda fuera')), null, { timeout: 15000 });
const t10 = await p10.evaluate(() => JSON.parse(localStorage.getItem('troco.trabajo.v1')).tickets['METAC-26667']);
check('"ya lo pasamos a rejected": lo anota y no lo revisa', t10?.estado === 'rechazado', JSON.stringify(t10));
await p10.waitForSelector('.panel .tc-texto', { timeout: 15000 });
check('texto para Jira: va al Mac y vuelve en inglés, listo para copiar', (await p10.textContent('.tc-texto')).startsWith('No new Analytics criteria') && (await p10.textContent('.tc-chip')) === 'EN' && (await p10.evaluate(() => window.__alMac.length)) >= 1);
if (SHOTS) await p10.screenshot({ path: `${SHOTS}/12-texto-jira.png` });
await p10.waitForFunction(() => window.__dichos.some((d) => d.startsWith('Sí: Listo') || d.startsWith('Todavía estoy en eso')), null, { timeout: 15000 });
check('"¿ya quedaron?": dice cómo va el encargo del Mac (o qué salió)', true);
await p10.waitForFunction(() => window.__alMac.length === 2, null, { timeout: 15000 });
check('"dile a la Mac que me cree una tarea en Mi Semana": se lo encarga al Mac', (await p10.evaluate(() => window.__alMac[1])).includes('Mi Semana'));
check('nada del trabajo de LLA le llegó a Groq', !aGroq.some((b) => /48733|26667|Jira|criterios/i.test(b)), aGroq.length + ' llamadas');

check('sin errores en la consola', errores.length === 0, errores.join(' | '));

await browser.close();
server.close();
for (const n of ok) console.log('✔', n);
for (const n of fallos) console.log('✖', n);
console.log(`\n${ok.length}/${ok.length + fallos.length} pruebas pasan`);
process.exit(fallos.length ? 1 : 0);
