import { DEFAULTS, VOCES } from './config.js';
import { Cara } from './face.js';
import { memoria } from './memory.js';
import { crearAcciones, DECLARACIONES } from './tools.js';
import { SesionLive, listarModelos, elegirModeloVoz, elegirModeloTexto, resumir, traducirError } from './live.js';
import { SesionGratis, resumirGratis, vocesDelSistema, elegirModeloGroq } from './gratis.js';

const $ = (s) => document.querySelector(s);

// ---------- Ajustes (se guardan en la tablet) ----------
const KEY_AJUSTES = 'troco.ajustes.v1';
const KEY_CLAVE = 'troco.clave';
function leerAjustes() {
  let a = {};
  try {
    a = JSON.parse(localStorage.getItem(KEY_AJUSTES) || '{}');
  } catch {}
  return { ...DEFAULTS, ...a, acciones: { ...DEFAULTS.acciones, ...(a.acciones || {}) } };
}
let ajustes = leerAjustes();
const clave = () => localStorage.getItem(KEY_CLAVE) || '';

// ---------- Cara ----------
const cara = new Cara($('#cara'));
cara.setColor(ajustes.colorOjos);
cara.setEstado('durmiendo');
document.title = ajustes.nombre;

function toast(msg, ms = 4000) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), ms);
}

let subtituloDe = null;
function subtitulo(quien, texto) {
  if (!ajustes.mostrarSubtitulos) return;
  const el = $('#subtitulo');
  if (subtituloDe !== quien) el.textContent = '';
  subtituloDe = quien;
  el.className = quien;
  el.textContent = (el.textContent + texto).slice(-220);
}

// ---------- Sonidos sin archivos ----------
function campana() {
  const ctx = new AudioContext();
  [660, 880, 1320].forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.18 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + i * 0.18);
    o.stop(ctx.currentTime + i * 0.18 + 0.7);
  });
  setTimeout(() => ctx.close(), 1500);
}

// ---------- Temporizadores (sobreviven a recargar la página) ----------
const KEY_TIMERS = 'troco.timers.v1';
let timers = JSON.parse(localStorage.getItem(KEY_TIMERS) || '{"enfoque":null,"recordatorios":[]}');
const guardarTimers = () => localStorage.setItem(KEY_TIMERS, JSON.stringify(timers));

function avisoDeTroco(textoParaModelo, textoPantalla) {
  campana();
  toast(textoPantalla, 8000);
  if (sesion) sesion.avisar(textoParaModelo);
  else cara.expresar('sorprendido', 4000);
}

const app = {
  cara,
  iniciarEnfoque(min) {
    timers.enfoque = Date.now() + min * 60000;
    guardarTimers();
  },
  detenerEnfoque() {
    timers.enfoque = null;
    guardarTimers();
  },
  programarRecordatorio(min, texto) {
    timers.recordatorios.push({ en: Date.now() + min * 60000, texto });
    guardarTimers();
  },
  alUsarAccion(nombre, args, r) {
    if (nombre === 'recordar_dato' && r.ok) toast('🧠 Lo recordaré');
    if (nombre === 'guardar_nota' && r.ok) toast('📝 Nota guardada');
    if ((nombre === 'recordar_dato' || nombre === 'guardar_nota') && !r.ok) toast('🔒 ' + r.error);
    if (nombre === 'olvidar' && r.ok) toast('🗑 Borrado');
  },
};

setInterval(() => {
  const ahora = Date.now();
  const el = $('#enfoque');
  if (timers.enfoque) {
    const resta = timers.enfoque - ahora;
    if (resta <= 0) {
      timers.enfoque = null;
      guardarTimers();
      el.hidden = true;
      avisoDeTroco('[Aviso del sistema, no lo dijo Cristian] Terminó el modo enfoque. Felicítalo corto y pregúntale si toma un descanso.', '⏰ ¡Terminó el modo enfoque!');
    } else {
      const m = Math.floor(resta / 60000);
      const s = Math.floor((resta % 60000) / 1000);
      el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      el.hidden = false;
    }
  } else el.hidden = true;

  const vencidos = timers.recordatorios.filter((r) => r.en <= ahora);
  if (vencidos.length) {
    timers.recordatorios = timers.recordatorios.filter((r) => r.en > ahora);
    guardarTimers();
    for (const r of vencidos) avisoDeTroco(`[Aviso del sistema, no lo dijo Cristian] Recuérdale ahora: ${r.texto}`, '⏰ ' + r.texto);
  }

  // Estado de reposo: cara de enfoque si hay pomodoro, dormido si no.
  if (!sesion) cara.setEstado(timers.enfoque ? 'enfocado' : 'durmiendo');

  // Se duerme solo tras un rato sin que nadie hable (ahorra cuota y no deja el mic abierto).
  if (sesion && !sesion.estaHablando() && ahora - sesion.ultimaActividad > ajustes.segundosParaDormir * 1000) dormir();
}, 500);

// ---------- Conversación ----------
let sesion = null;
let conectando = false;
let transcripcion = [];
let modelosCache = null;

function instrucciones() {
  const ahora = new Date().toLocaleString('es-CO', { dateStyle: 'full', timeStyle: 'short' });
  const mem = memoria.contexto();
  return [
    ajustes.personalidad.replaceAll('Troco', ajustes.nombre),
    `Tu nombre es ${ajustes.nombre}. Vives en una tablet como una cara animada; te comunicas solo por voz.`,
    `Fecha y hora actual: ${ahora}.`,
    'Memoria: cuando Cristian te cuente algo de sí mismo que valga la pena, usa recordar_dato sin preguntar. ' +
      'Cuando te dicte algo para guardar, usa guardar_nota. Nunca guardes contraseñas, claves, PIN ni números de tarjeta: dile que eso no lo guardas.',
    'Los mensajes que empiezan con "[Aviso del sistema" son avisos de la app, no palabras de Cristian.',
    mem ? `--- MEMORIA ---\n${mem}` : 'Todavía no tienes nada guardado sobre Cristian.',
  ].join('\n\n');
}

async function modelos() {
  if (!modelosCache) modelosCache = await listarModelos(clave());
  return modelosCache;
}

async function despertar() {
  if (sesion || conectando) return;
  const gratis = ajustes.motor !== 'gemini';
  if (gratis ? !localStorage.getItem('troco.clave.groq') : !clave()) {
    toast(gratis ? 'Primero pon tu clave gratis de Groq en ⚙' : 'Primero pon tu clave de Gemini en ⚙');
    abrirAjustes();
    return;
  }
  conectando = true;
  $('#pista').hidden = true;
  cara.setEstado('pensando');
  document.documentElement.requestFullscreen?.().catch(() => {});
  try {
    let modelo = null;
    if (!gratis) {
      const lista = await modelos();
      modelo = ajustes.modelo === 'auto' ? elegirModeloVoz(lista) : ajustes.modelo;
      if (!modelo) throw new Error('Tu clave no tiene acceso a ningún modelo de voz en vivo de Gemini.');
    }
    const acciones = crearAcciones(ajustes.acciones, app);
    transcripcion = [];
    const Motor = gratis ? SesionGratis : SesionLive;
    const s = new Motor({
      clave: clave(),
      modelo,
      voz: ajustes.voz,
      vozSistema: ajustes.vozSistema,
      instrucciones: instrucciones(),
      herramientas: acciones.declaraciones,
      ejecutar: acciones.ejecutar,
      on: {
        estado: (e) => sesion === s && cara.setEstado(e),
        tuTexto: (t) => {
          subtitulo('tu', t);
          anotar('Cristian', t);
        },
        suTexto: (t) => {
          subtitulo('el', t);
          anotar(ajustes.nombre, t);
        },
        aviso: (m) => toast(m),
        cerrada: (msg) => {
          if (msg) toast(msg, 6000);
          dormir();
        },
      },
    });
    cara.nivelVoz = () => s.nivelVoz();
    cara.nivelMic = () => s.nivelMic();
    sesion = s;
    await s.iniciar();
    $('#mic').hidden = false;
    pedirPantallaEncendida();
  } catch (e) {
    console.error(e);
    sesion?.cerrar();
    sesion = null;
    cara.setEstado('durmiendo');
    cara.expresar('triste', 3000);
    const msg = e.name === 'NotAllowedError' ? 'Necesito permiso para usar el micrófono.' : traducirError(e.message);
    toast(msg, 7000);
    $('#pista').hidden = false;
  } finally {
    conectando = false;
  }
}

function anotar(quien, t) {
  const ultimo = transcripcion[transcripcion.length - 1];
  if (ultimo && ultimo.quien === quien) ultimo.texto += t;
  else transcripcion.push({ quien, texto: t });
}

async function dormir() {
  if (!sesion) return;
  const s = sesion;
  sesion = null;
  s.cerrar();
  $('#mic').hidden = true;
  $('#subtitulo').textContent = '';
  $('#pista').hidden = false;
  cara.nivelVoz = () => 0;
  cara.nivelMic = () => 0;
  cara.setEstado(timers.enfoque ? 'enfocado' : 'durmiendo');
  soltarPantalla();
  // Resumen de la conversación para la memoria (en segundo plano).
  const texto = transcripcion.map((l) => `${l.quien}: ${l.texto.trim()}`).join('\n');
  if (transcripcion.length >= 2 && texto.length > 80) {
    try {
      if (ajustes.motor !== 'gemini') memoria.agregarResumen(await resumirGratis(texto.slice(-6000)));
      else {
        const m = elegirModeloTexto(await modelos());
        if (m) memoria.agregarResumen(await resumir(clave(), m, texto.slice(-6000)));
      }
    } catch (e) {
      console.warn('No se pudo resumir', e);
    }
  }
}

// Tocar la cara: despierta / lo calla si está hablando / lo duerme si está escuchando.
$('#escena').addEventListener('click', () => {
  if (!sesion) return despertar();
  if (sesion.estaHablando()) return sesion.callar();
  dormir();
});

// ---------- Pantalla encendida mientras conversa ----------
let wakeLock = null;
async function pedirPantallaEncendida() {
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
  } catch {}
}
function soltarPantalla() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) dormir();
});

// ---------- Ajustes ----------
const dlg = $('#ajustes');
$('#engranaje').addEventListener('click', abrirAjustes);

function abrirAjustes() {
  dormir();
  $('#clave').value = clave();
  for (const k of ['nombre', 'personalidad', 'colorOjos', 'segundosParaDormir']) $('#' + k).value = ajustes[k];
  $('#mostrarSubtitulos').checked = ajustes.mostrarSubtitulos;
  $('#motor').value = ajustes.motor;
  $('#claveGroq').value = localStorage.getItem('troco.clave.groq') || '';
  mostrarMotor();
  const vs = vocesDelSistema();
  $('#vozSistema').innerHTML = '<option value="">Automática (español)</option>' + vs.map((v) => `<option ${v.name === ajustes.vozSistema ? 'selected' : ''}>${v.name}</option>`).join('');
  $('#voz').innerHTML = VOCES.map((v) => `<option ${v === ajustes.voz ? 'selected' : ''}>${v}</option>`).join('');
  const sel = $('#modelo');
  if (![...sel.options].some((o) => o.value === ajustes.modelo)) sel.add(new Option(ajustes.modelo.replace('models/', ''), ajustes.modelo));
  sel.value = ajustes.modelo;
  $('#acciones').innerHTML = Object.keys(DECLARACIONES)
    .map(
      (n) => `<label class="fila"><span>${n.replaceAll('_', ' ')}<br><small class="ayuda">${DECLARACIONES[n].description.split('.')[0]}.</small></span>
      <input type="checkbox" data-accion="${n}" ${ajustes.acciones[n] === 'on' ? 'checked' : ''}></label>`,
    )
    .join('');
  pintarMemoria();
  dlg.showModal();
}

function pintarMemoria() {
  const m = memoria.todo();
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const grupo = (titulo, items) =>
    `<div class="grupo">${titulo} (${items.length})</div>` +
    (items.length
      ? items
          .slice()
          .reverse()
          .map((x) => `<div class="item"><span>${esc(x.texto)}<small>${new Date(x.fecha).toLocaleString('es-CO')} · ${x.id}</small></span><button type="button" data-borrar="${x.id}" aria-label="Borrar">✕</button></div>`)
          .join('')
      : '<p class="ayuda">Nada todavía.</p>');
  $('#memoria').innerHTML = grupo('Datos sobre ti', m.datos) + grupo('Notas', m.notas) + grupo('Resúmenes de conversaciones', m.resumenes);
}

$('#memoria').addEventListener('click', (e) => {
  const id = e.target.dataset?.borrar;
  if (id) {
    memoria.olvidar(id);
    pintarMemoria();
  }
});

$('#probar').addEventListener('click', async () => {
  const out = $('#resultadoPrueba');
  const k = $('#clave').value.trim();
  out.textContent = 'Probando…';
  try {
    const lista = await listarModelos(k);
    const voz = lista.filter((m) => m.supportedGenerationMethods?.includes('bidiGenerateContent'));
    const elegido = elegirModeloVoz(lista);
    if (!elegido) throw new Error('La clave funciona, pero no tiene modelos de voz en vivo.');
    const sel = $('#modelo');
    sel.innerHTML = '<option value="auto">Automático (recomendado)</option>' + voz.map((m) => `<option value="${m.name}">${m.name.replace('models/', '')}</option>`).join('');
    sel.value = voz.some((m) => m.name === ajustes.modelo) ? ajustes.modelo : 'auto';
    out.textContent = `✔ Funciona. Usará ${elegido.replace('models/', '')}.`;
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
});

$('#probarGroq').addEventListener('click', async () => {
  const out = $('#resultadoGroq');
  out.textContent = 'Probando…';
  try {
    const m = await elegirModeloGroq($('#claveGroq').value.trim());
    out.textContent = `✔ Funciona. Usará ${m}.`;
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
});

$('#form').addEventListener('submit', (e) => {
  if (e.submitter?.value !== 'guardar') return;
  localStorage.setItem('troco.clave.groq', $('#claveGroq').value.trim());
  const nueva = $('#clave').value.trim();
  if (nueva !== clave()) {
    localStorage.setItem(KEY_CLAVE, nueva);
    modelosCache = null;
  }
  ajustes = {
    ...ajustes,
    nombre: $('#nombre').value.trim() || DEFAULTS.nombre,
    personalidad: $('#personalidad').value.trim() || DEFAULTS.personalidad,
    voz: $('#voz').value,
    motor: $('#motor').value,
    vozSistema: $('#vozSistema').value,
    modelo: $('#modelo').value,
    colorOjos: $('#colorOjos').value,
    segundosParaDormir: Math.max(10, +$('#segundosParaDormir').value || DEFAULTS.segundosParaDormir),
    mostrarSubtitulos: $('#mostrarSubtitulos').checked,
    acciones: Object.fromEntries([...document.querySelectorAll('[data-accion]')].map((c) => [c.dataset.accion, c.checked ? 'on' : 'off'])),
  };
  localStorage.setItem(KEY_AJUSTES, JSON.stringify(ajustes));
  cara.setColor(ajustes.colorOjos);
  document.title = ajustes.nombre;
  toast('Guardado ✔');
});

$('#exportar').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([memoria.exportar()], { type: 'application/json' }));
  a.download = `${ajustes.nombre.toLowerCase()}-memoria-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
});
$('#importar').addEventListener('change', async (e) => {
  try {
    memoria.importar(await e.target.files[0].text());
    pintarMemoria();
    toast('Memoria restaurada ✔');
  } catch (err) {
    toast('No pude leer ese archivo: ' + err.message);
  }
});
$('#borrarMemoria').addEventListener('click', () => {
  if (confirm('¿Borrar toda la memoria de ' + ajustes.nombre + '? No se puede deshacer.')) {
    memoria.borrarTodo();
    pintarMemoria();
  }
});

function mostrarMotor() {
  const g = $('#motor').value === 'gemini';
  document.querySelectorAll('.solo-gemini').forEach((e) => (e.hidden = !g));
  document.querySelectorAll('.solo-gratis').forEach((e) => (e.hidden = g));
}
$('#motor').addEventListener('change', mostrarMotor);
speechSynthesis?.addEventListener?.('voiceschanged', () => {});

// Primera vez: una pista.
if (!localStorage.getItem('troco.clave.groq') && !clave()) setTimeout(() => toast('Hola 👋 Toca ⚙ arriba a la derecha y pon tu clave gratis de Groq', 8000), 600);

// Instalable y abre sin internet (la conversación sí necesita internet).
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
