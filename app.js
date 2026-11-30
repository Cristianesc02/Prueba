import { DEFAULTS, VOCES } from './config.js';
import { Cara } from './face.js';
import { memoria } from './memory.js';
import { crearAcciones, DECLARACIONES } from './tools.js';
import { SesionLive, listarModelos, elegirModeloVoz, elegirModeloTexto, resumir, traducirError } from './live.js';
import { SesionGratis, resumirGratis, vocesDelSistema, elegirModeloGroq, decirPrueba } from './gratis.js';
import * as w from './widgets.js';
import { Oido } from './oido.js';
import { esApp } from './nativo.js';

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

// ---------- Temporizadores y pomodoro (sobreviven a recargar la página) ----------
const KEY_TIMERS = 'troco.timers.v2';
let timers;
try {
  timers = JSON.parse(localStorage.getItem(KEY_TIMERS)) || { lista: [], enfoque: null };
} catch {
  timers = { lista: [], enfoque: null };
}
const guardarTimers = () => localStorage.setItem(KEY_TIMERS, JSON.stringify(timers));
const minTexto = (ms) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} segundos` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
};

const AVISO = '[Aviso del sistema, no lo dijo Cristian] ';
function avisoDeTroco(textoParaModelo, titulo, texto = '') {
  w.alarma(titulo, texto);
  cara.expresar('sorprendido', 2500);
  if (sesion) sesion.avisar(AVISO + textoParaModelo);
}

function refrescarInsignias() {
  const m = memoria.todo();
  w.insignias(m.notas.length, m.datos.length, (tipo) => app.mostrarNotas(tipo));
}

const app = {
  cara,
  crearTimer(tipo, ms, etiqueta) {
    const t = { id: 't' + Date.now().toString(36), tipo, etiqueta: String(etiqueta || '').slice(0, 60), inicio: Date.now(), fin: Date.now() + ms };
    timers.lista.push(t);
    guardarTimers();
    w.pintarRelojes(timers.lista, app.cancelarTimer);
    w.tarjetaVuela(tipo, t.etiqueta || (tipo === 'timer' ? 'Temporizador' : 'Recordatorio'), `en ${minTexto(ms)}`);
    cara.expresar('feliz', 1500);
    return { ok: true, id: t.id, suena_en: minTexto(ms), nota: 'Ya se ve en pantalla.' };
  },
  cancelarTimer(etiquetaOId) {
    const antes = timers.lista.length;
    if (!etiquetaOId) timers.lista.pop();
    else if (/^todos?$/i.test(etiquetaOId)) timers.lista = [];
    else {
      const q = String(etiquetaOId).toLowerCase();
      timers.lista = timers.lista.filter((t) => t.id !== etiquetaOId && !t.etiqueta.toLowerCase().includes(q));
    }
    guardarTimers();
    w.pintarRelojes(timers.lista, app.cancelarTimer);
    const n = antes - timers.lista.length;
    if (n) w.tarjetaVuela('borrado', n === 1 ? 'Temporizador cancelado' : `${n} temporizadores cancelados`);
    return { ok: n > 0, cancelados: n };
  },
  verTimers() {
    const ahora = Date.now();
    return {
      temporizadores: timers.lista.map((t) => ({ tipo: t.tipo, etiqueta: t.etiqueta, falta: minTexto(t.fin - ahora) })),
      pomodoro: timers.enfoque ? { fase: timers.enfoque.fase, ciclo: `${timers.enfoque.ciclo} de ${timers.enfoque.ciclos}`, falta: minTexto(timers.enfoque.fin - ahora) } : null,
    };
  },
  iniciarEnfoque(trabajo, descanso, ciclos) {
    const ahora = Date.now();
    timers.enfoque = { fase: 'trabajo', inicio: ahora, fin: ahora + trabajo * 60000, ciclo: 1, ciclos, trabajo, descanso };
    guardarTimers();
    cara.expresar('enfocado', 2500);
    w.blip();
    return { ok: true, bloques: ciclos, minutos: trabajo, descanso };
  },
  detenerEnfoque() {
    const habia = !!timers.enfoque;
    timers.enfoque = null;
    guardarTimers();
    return { ok: habia, estado: 'detenido' };
  },
  mostrarNotas(tipo = 'notas', consulta = '') {
    const m = memoria.todo();
    let items = (tipo === 'datos' ? m.datos : m.notas).slice().reverse();
    if (consulta) {
      const ids = new Set(memoria.buscar(consulta).map((x) => x.id));
      items = items.filter((x) => ids.has(x.id));
    }
    const lista = items.map((x) => ({ texto: x.texto, fecha: new Date(x.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) }));
    w.panel(tipo === 'datos' ? `Lo que sé de ti (${lista.length})` : `Tus notas (${lista.length})`, lista, tipo === 'datos' ? 'Todavía no sé nada de ti.' : 'No tienes notas todavía.');
    return { ok: true, en_pantalla: lista.length, items: lista.slice(0, 15).map((x) => x.texto) };
  },
  mostrarHora() {
    w.mostrarReloj();
    return { ok: true, hora: new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) };
  },
  async clima(ciudad) {
    const c = String(ciudad || ajustes.ciudad || '').trim();
    if (!c) return { ok: false, error: 'No sé la ciudad. Pregúntale a Cristian cuál.' };
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=${encodeURIComponent(c)}`).then((r) => r.json());
    const lugar = geo.results?.[0];
    if (!lugar) return { ok: false, error: `No encontré la ciudad ${c}.` };
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lugar.latitude}&longitude=${lugar.longitude}&current=temperature_2m,apparent_temperature,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=auto`;
    const d = await fetch(url).then((r) => r.json());
    const COD = { 0: 'despejado', 1: 'casi despejado', 2: 'parcialmente nublado', 3: 'nublado', 45: 'niebla', 48: 'niebla', 51: 'llovizna', 53: 'llovizna', 55: 'llovizna fuerte', 61: 'lluvia leve', 63: 'lluvia', 65: 'lluvia fuerte', 80: 'chubascos', 81: 'chubascos', 82: 'aguacero', 95: 'tormenta', 96: 'tormenta con granizo', 99: 'tormenta con granizo' };
    const info = {
      ciudad: lugar.name,
      temperatura: d.current.temperature_2m,
      sensacion: d.current.apparent_temperature,
      codigo: d.current.weather_code,
      descripcion: COD[d.current.weather_code] || 'variable',
      maxima: d.daily.temperature_2m_max[0],
      minima: d.daily.temperature_2m_min[0],
      lluvia: d.daily.precipitation_probability_max?.[0],
    };
    w.mostrarClima(info);
    return { ok: true, ...info, nota: 'Ya se muestra en pantalla; resúmelo corto.' };
  },
  alUsarAccion(nombre, args, r) {
    if (nombre === 'recordar_dato') r.ok ? w.tarjetaVuela('dato', args.dato) : w.tarjetaVuela('bloqueado', r.error);
    if (nombre === 'guardar_nota') r.ok ? w.tarjetaVuela('nota', args.texto, args.etiqueta ? '#' + args.etiqueta : '') : w.tarjetaVuela('bloqueado', r.error);
    if (nombre === 'olvidar' && r.ok) w.tarjetaVuela('borrado', 'Listo, lo olvidé');
    if (['recordar_dato', 'guardar_nota'].includes(nombre) && r.ok) cara.expresar('feliz', 2000);
    refrescarInsignias();
  },
};

setInterval(() => {
  const ahora = Date.now();

  // Pomodoro: enfoque → descanso → enfoque… y al final, celebración.
  const e = timers.enfoque;
  if (e && e.fin <= ahora) {
    if (e.fase === 'trabajo' && e.ciclo < e.ciclos) {
      Object.assign(e, { fase: 'descanso', inicio: ahora, fin: ahora + e.descanso * 60000 });
      avisoDeTroco(`Terminó el bloque ${e.ciclo} de enfoque. Dile corto que descanse ${e.descanso} minutos.`, '☕ ¡A descansar!', `Bloque ${e.ciclo} de ${e.ciclos} listo · ${e.descanso} min de descanso`);
    } else if (e.fase === 'descanso') {
      Object.assign(e, { fase: 'trabajo', inicio: ahora, fin: ahora + e.trabajo * 60000, ciclo: e.ciclo + 1 });
      avisoDeTroco(`Terminó el descanso. Arranca el bloque ${e.ciclo} de ${e.ciclos}. Anímalo corto.`, '🍅 ¡De vuelta al enfoque!', `Bloque ${e.ciclo} de ${e.ciclos}`);
    } else {
      timers.enfoque = null;
      avisoDeTroco(`Terminó todo el pomodoro (${e.ciclos} bloques). Felicítalo con entusiasmo y corto.`, '🎉 ¡Pomodoro completo!', `${e.ciclos} bloques de ${e.trabajo} min`);
      setTimeout(() => cara.expresar('feliz', 5000), 2600);
    }
    guardarTimers();
  }
  w.pintarPomodoro(timers.enfoque, () => {
    app.detenerEnfoque();
    w.pintarPomodoro(null);
  });

  // Temporizadores y recordatorios.
  const vencidos = timers.lista.filter((t) => t.fin <= ahora);
  if (vencidos.length) {
    timers.lista = timers.lista.filter((t) => t.fin > ahora);
    guardarTimers();
    for (const t of vencidos) {
      if (t.tipo === 'recordatorio') avisoDeTroco(`Recuérdale ahora: ${t.etiqueta}`, '🔔 Recordatorio', t.etiqueta);
      else avisoDeTroco(`Sonó el temporizador${t.etiqueta ? ' de ' + t.etiqueta : ''}. Avísale corto.`, '⏰ ¡Tiempo!', t.etiqueta);
    }
  }
  w.pintarRelojes(timers.lista, app.cancelarTimer);

  // Estado de reposo: cara de enfoque si hay pomodoro, dormido si no.
  if (!sesion) cara.setEstado(timers.enfoque?.fase === 'trabajo' ? 'enfocado' : 'durmiendo');

  // Se duerme solo tras un rato sin que nadie hable (ahorra cuota y no deja el mic abierto).
  if (sesion && !sesion.estaHablando() && ahora - sesion.ultimaActividad > ajustes.segundosParaDormir * 1000) dormir();
}, 500);
refrescarInsignias();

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
    'REGLA DE ORO: cuando Cristian te pida algo que tiene herramienta, LLAMA LA HERRAMIENTA de una vez, sin preguntar ni confirmar antes. ' +
      'Nunca digas "listo", "anotado" o "puse el timer" si no llamaste la herramienta en ese mismo turno: no tienes otra forma de hacerlo.',
    'Qué herramienta usar:\n' +
      '- "pon un timer / temporizador / avísame en X minutos / cuenta X segundos" → temporizador\n' +
      '- "recuérdame X en Y minutos" → recordatorio\n' +
      '- "modo enfoque / pomodoro / quiero concentrarme" → modo_enfoque (por defecto 25 min, 5 de descanso, 4 bloques)\n' +
      '- "anota / guarda / apunta / no se me olvide" → guardar_nota\n' +
      '- "recuerda que yo... / me gusta / mi hermana se llama" → recordar_dato (sin preguntar)\n' +
      '- "qué notas tengo / muéstrame las notas" → mostrar_notas · "qué sabes de mí" → mostrar_notas con tipo datos\n' +
      '- "qué hora es" → mostrar_hora · "cómo está el clima" → clima\n' +
      '- "cancela el timer" → cancelar_temporizador · "cuánto falta" → ver_temporizadores\n' +
      '- Para acompañar emociones fuertes puedes usar poner_cara.',
    'Después de usar una herramienta, confirma en una frase corta y natural (las tarjetas ya se ven en pantalla, no leas todo de nuevo). ' +
      'Nunca guardes contraseñas, claves, PIN ni números de tarjeta: dile que eso no lo guardas.',
    'Habla para ser escuchado: sin emojis, sin listas, sin markdown, frases cortas.',
    'Los mensajes que empiezan con "[Aviso del sistema" son avisos de la app, no palabras de Cristian.',
    mem ? `--- MEMORIA ---\n${mem}` : 'Todavía no tienes nada guardado sobre Cristian.',
  ].join('\n\n');
}

async function modelos() {
  if (!modelosCache) modelosCache = await listarModelos(clave());
  return modelosCache;
}

// ---------- Escucha siempre: lo despierta su nombre ----------
let oido = null;
let activado = esApp || !!navigator.userActivation?.hasBeenActive; // Chrome exige un primer toque para poder HABLAR en voz alta
let bloqueadoSinToque = false; // por si además no deja ESCUCHAR sin ese toque
function prepararOido() {
  oido?.parar();
  oido = new Oido({
    nombre: ajustes.nombre,
    alOir: (resto) => despertar(resto, true),
    alEstado: (on, msg) => {
      // Si Chrome no deja escuchar sin un toque, se espera al primer toque y se reintenta.
      if (msg && !activado) bloqueadoSinToque = true;
      else if (msg) toast(msg, 6000);
      pintarPista();
    },
    alMic: (on) => {
      const o = $('#oreja');
      o.textContent = on ? '👂 escuchando…' : '👂 esperando su nombre';
      o.classList.toggle('vivo', on);
    },
    // Muestra lo que va oyendo: así se sabe si el micrófono funciona y cómo escribe "Troco".
    alEscuchar: (texto, final, error) => {
      const el = $('#pista');
      el.classList.add('oyendo');
      el.textContent = error ? `👂 ${error}` : `👂 «${texto.slice(-70)}»`;
      clearTimeout(pintarPista._t);
      pintarPista._t = setTimeout(pintarPista, final || error ? 3500 : 6000);
    },
  });
}
function escucharSiempre() {
  pintarPista();
  if (!ajustes.escuchaSiempre || sesion || conectando || document.hidden || !oido?.disponible()) return;
  if (bloqueadoSinToque && !activado) return;
  oido.iniciar(); // se intenta aunque no lo hayas tocado
  pedirPantallaEncendida(); // si la pantalla se apaga, Android corta el micrófono
}
function pintarPista() {
  $('#pista').classList.remove('oyendo');
  const oyendo = oido?.activo;
  $('#oreja').hidden = !oyendo || !!sesion;
  $('#pista').textContent = oyendo
    ? activado
      ? `Di «Hola ${ajustes.nombre}» o toca para hablar`
      : `Di «Hola ${ajustes.nombre}» (tócame una vez para que pueda responderte en voz alta)`
    : ajustes.escuchaSiempre && bloqueadoSinToque && !activado
      ? 'Toca una vez para que siempre te escuche'
      : 'Toca para hablar';
}
for (const ev of ['pointerdown', 'keydown'])
  document.addEventListener(ev, () => {
    activado = true;
    pintarPista();
    setTimeout(escucharSiempre, 500);
  });

async function despertar(textoInicial = '', porVoz = false) {
  if (sesion || conectando) return;
  if (oido?.activo) {
    oido.parar();
    await new Promise((r) => setTimeout(r, 350)); // que suelte el micrófono
  }
  const gratis = ajustes.motor !== 'gemini';
  if (gratis ? !localStorage.getItem('troco.clave.groq') : !clave()) {
    toast(gratis ? 'Primero pon tu clave gratis de Groq en ⚙' : 'Primero pon tu clave de Gemini en ⚙');
    abrirAjustes();
    return;
  }
  conectando = true;
  $('#pista').hidden = true;
  cara.despertar();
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
      tonoVoz: ajustes.tonoVoz,
      velocidadVoz: ajustes.velocidadVoz,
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
    pintarPista();
    pedirPantallaEncendida();
    if (textoInicial) {
      // "Hola Troco, pon un timer…": lo hace de una.
      subtitulo('tu', textoInicial);
      anotar('Cristian', textoInicial);
      s.ultimaActividad = Date.now();
      s.avisar(textoInicial);
    } else if (porVoz) {
      // Lo llamaste por su nombre: contesta para que sepas que te oyó.
      w.blip();
      cara.expresar('feliz', 1500);
      s.ultimaActividad = Date.now();
      s.saludar?.();
    }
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
    if (!sesion) escucharSiempre();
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
  cara.setEstado(timers.enfoque?.fase === 'trabajo' ? 'enfocado' : 'durmiendo');
  soltarPantalla();
  // Espera a que Android suelte el micrófono de la conversación antes de volver a escuchar.
  setTimeout(escucharSiempre, 900);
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
  if (wakeLock && !wakeLock.released) return;
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
  } catch {}
}
function soltarPantalla() {
  if (ajustes.escuchaSiempre) return; // esperando su nombre: la pantalla sigue prendida
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    oido?.parar();
    dormir();
  } else escucharSiempre();
});

// ---------- Ajustes ----------
const dlg = $('#ajustes');
$('#engranaje').addEventListener('click', abrirAjustes);

function abrirAjustes() {
  $('#seccionApp').hidden = esApp;
  dormir();
  $('#clave').value = clave();
  for (const k of ['nombre', 'personalidad', 'colorOjos', 'segundosParaDormir', 'ciudad', 'tonoVoz', 'velocidadVoz']) $('#' + k).value = ajustes[k];
  $('#mostrarSubtitulos').checked = ajustes.mostrarSubtitulos;
  $('#escuchaSiempre').checked = ajustes.escuchaSiempre;
  $('#motor').value = ajustes.motor;
  $('#claveGroq').value = localStorage.getItem('troco.clave.groq') || '';
  mostrarMotor();
  const vs = vocesDelSistema();
  $('#vozSistema').innerHTML = '<option value="">Automática (español)</option>' + vs.map((v) => `<option value="${v.name}" ${v.name === ajustes.vozSistema ? 'selected' : ''}>${nombreVoz(v)}</option>`).join('');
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

// "es-us-x-esd-local" → "Español (US) · esd" para que se entienda en la lista.
function nombreVoz(v) {
  const m = v.name.match(/^([a-z]{2})-([a-z]{2,3})-x-([a-z0-9]+)-(local|network)$/i);
  return m ? `Español (${m[2].toUpperCase()}) · voz ${m[3]}${m[4] === 'network' ? ' (internet)' : ''}` : v.name;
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
  refrescarInsignias();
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

$('#probarVoz').addEventListener('click', () =>
  decirPrueba(`Hola parce, soy ${$('#nombre').value || 'Troco'}. Así sueno ahora. ¿Te gusta?`, {
    vozSistema: $('#vozSistema').value,
    tonoVoz: +$('#tonoVoz').value,
    velocidadVoz: +$('#velocidadVoz').value,
  }),
);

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
    tonoVoz: +$('#tonoVoz').value,
    velocidadVoz: +$('#velocidadVoz').value,
    ciudad: $('#ciudad').value.trim(),
    modelo: $('#modelo').value,
    colorOjos: $('#colorOjos').value,
    segundosParaDormir: Math.max(10, +$('#segundosParaDormir').value || DEFAULTS.segundosParaDormir),
    mostrarSubtitulos: $('#mostrarSubtitulos').checked,
    escuchaSiempre: $('#escuchaSiempre').checked,
    acciones: Object.fromEntries([...document.querySelectorAll('[data-accion]')].map((c) => [c.dataset.accion, c.checked ? 'on' : 'off'])),
  };
  localStorage.setItem(KEY_AJUSTES, JSON.stringify(ajustes));
  cara.setColor(ajustes.colorOjos);
  document.title = ajustes.nombre;
  toast('Guardado ✔');
  prepararOido();
  escucharSiempre();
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


// Primera vez: una pista.
if (!localStorage.getItem('troco.clave.groq') && !clave()) setTimeout(() => toast('Hola 👋 Toca ⚙ arriba a la derecha y pon tu clave gratis de Groq', 8000), 600);

// Instalable y abre sin internet (la conversación sí necesita internet).
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

prepararOido();
escucharSiempre();
