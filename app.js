import { DEFAULTS, VOCES } from './config.js';
import { Cara } from './face.js';
import { Casa } from './casa.js';
import { memoria } from './memory.js';
import { crearAcciones, DECLARACIONES, accionesPara } from './tools.js';
import { SesionLive, listarModelos, elegirModeloVoz, elegirModeloTexto, resumir, traducirError } from './live.js';
import { SesionGratis, resumirGratis, vocesDelSistema, elegirModeloGroq, decirPrueba, pedirLLM, aOpenAI } from './gratis.js';
import * as w from './widgets.js';
import { Oido } from './oido.js';
import { esApp, alarmas } from './nativo.js';
import * as agenda from './agenda.js';
import * as ambiente from './ambiente.js';
import { trabajo, clave as claveTicket, corregirMaia } from './trabajo.js';
import { mac } from './mac.js';
import { telegram, notion, google, casa } from './integraciones.js';
import { MODELOS_CLAUDE, probarClaude, pedirClaude } from './claude.js';
import { spotify, REDIRECCION as SPOTIFY_REDIRECCION } from './spotify.js';
import { chat } from './chat.js';

const $ = (s) => document.querySelector(s);

// ---------- Ajustes (se guardan en la tablet) ----------
const KEY_AJUSTES = 'troco.ajustes.v1';
const KEY_CLAVE = 'troco.clave';
function leerAjustes() {
  let a = {};
  try {
    a = JSON.parse(localStorage.getItem(KEY_AJUSTES) || '{}');
  } catch {}
  // v2: voz masculina preconfigurada (pedido de Cristian).
  if (!a.v2) Object.assign(a, { v2: true, tonoVoz: DEFAULTS.tonoVoz, vozSistema: '' });
  return { ...DEFAULTS, ...a, acciones: { ...DEFAULTS.acciones, ...(a.acciones || {}) } };
}
let ajustes = leerAjustes();
const clave = () => localStorage.getItem(KEY_CLAVE) || '';

// ---------- Cara ----------
// Por defecto Troco vive en su casita (camina, juega, trabaja, duerme). En ⚙ se puede volver a "solo la cara".
const cara = ajustes.vista === 'cara' ? new Cara($('#cara')) : new Casa($('#escena'), $('#cara'));
window.trocoCara = cara;
ambiente.elegir(ajustes.vista === 'cara' ? ajustes.ambiente : 'ninguno');
if (new Date().getMonth() === 11) cara.accesorio('navidad'); // diciembre: gorro de Navidad 🎄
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
  const previo = el.textContent;
  const sep = quien === 'el' && previo && !/\s$/.test(previo) && !/^\s/.test(texto) ? ' ' : '';
  el.textContent = (previo + sep + texto).slice(-220);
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
  if (telegram.configurado() && telegram.config().alertas !== false) telegram.enviar(`${titulo}${texto ? '\n' + texto : ''}`).catch(() => {});
  cara.expresar('sorprendido', 2500);
  if (sesion) sesion.avisar(AVISO + textoParaModelo);
}

function refrescarInsignias() {
  const m = memoria.todo();
  w.insignias(
    m.notas.length,
    m.datos.length,
    (tipo) => (tipo === 'tareas' ? app.verTareas() : tipo === 'recordatorios' ? app.verRecordatorios() : app.mostrarNotas(tipo)),
    memoria.tareasPendientes().length,
    timers.lista.filter((t) => t.tipo === 'recordatorio').length,
  );
}

// Alarma del sistema para un timer/recordatorio (solo app de Android): suena aunque Troco esté cerrado.
function alarmaSistema(t) {
  if (!alarmas.disponible()) return;
  const titulo = t.tipo === 'recordatorio' ? '🔔 ' + (t.etiqueta || 'Recordatorio') : '⏰ ' + (t.etiqueta || '¡Tiempo!');
  alarmas.programar(t.id, t.fin, titulo, t.repetir ? agenda.describir(t.repetir) : 'Troco te avisa', t.repetir || null);
}

const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ---------- Atajos: órdenes simples que se hacen al instante, sin preguntarle al modelo ----------
const sinTildeA = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
// ---------- Trabajo (LLA): se atiende en la tablet (memoria) o en el Mac (Claude); NUNCA va a Groq ----------
let ultimoTicket = null;
let ultimoDelMac = null; // { decir, detalle, cuando } para "¿ya quedaron?" / "¿qué te dijo la Mac?"
let porConfirmar = null; // { texto } esperando un "sí"
let yaEnChat = { texto: '', hasta: 0 }; // lo que hablarAhora ya puso en el chat (la voz no lo repite)
function hablarAhora(texto) {
  chat.agregar('troco', texto);
  yaEnChat = { texto: sinTildeA(texto), hasta: Date.now() + 60000 };
  if (sesion?.decirYa) return sesion.decirYa(texto);
  decirPrueba(texto, { vozSistema: ajustes.vozSistema, tonoVoz: ajustes.tonoVoz, velocidadVoz: ajustes.velocidadVoz });
}
function encargarAlMac(texto) {
  w.tarjetaVuela('mac', texto.slice(0, 80), 'en el Mac · míralo en 💬');
  cara.haciendo('trabajo_mac');
  const idChat = chat.agregar('mac', texto, { tipo: 'encargo', estado: 'trabajando', pasos: [] });
  const vivo = w.estadoVivo('mac-' + idChat, '💻 La Mac', 'Recibiendo el encargo');
  return mac
    .encargar(texto, { tickets: trabajo.resumen(), hoy: new Date().toLocaleString('es-CO') }, {
      alAvance: (f) => hablarAhora(f),
      alPaso: (a, pasos) => {
        vivo.paso(a);
        chat.actualizar(idChat, { pasos });
      },
      alTerminar: (r) => {
        cara.haciendo(null);
        vivo.fin(!r.error, r.error ? 'No se pudo' : r.acciones?.length ? `Listo · ${r.acciones.length} pendientes` : 'Listo');
        chat.actualizar(idChat, { estado: r.error ? 'error' : 'listo', respuesta: r.decir || '', detalle: r.detalle || '', acciones: r.acciones || [] });
        if (r.acciones?.length) {
          // Lo que hay que hacer, por ticket: en pantalla (no se lee todo en voz alta).
          w.panelHTML('', w.htmlAcciones(r.acciones, r.guardar_tareas ? 'Guardadas en tus tareas' : 'Qué hay que hacer'));
          if (r.guardar_tareas) for (const a of r.acciones) app.agregarTarea(`${a.ticket ? a.ticket + ' · ' : ''}${a.hacer}${a.como ? ' → ' + a.como : ''}`, a.prioridad || 'media');
          if (telegram.configurado()) telegram.enviar(r.acciones.map((a) => `${a.prioridad === 'alta' ? '🔴' : '•'} ${a.ticket ? a.ticket + ' · ' : ''}${a.hacer}${a.como ? '\n   → ' + a.como : ''}`).join('\n')).catch(() => {});
        }
        ultimoDelMac = { ...r, cuando: Date.now() };
        if (r.tickets?.length) trabajo.fusionar(r.tickets);
        if (r.detalle && !r.acciones?.length) {
          // Textos para Jira y tablas: en pantalla con botón de copiar, y al Telegram para pegarlos desde el PC.
          // Tarjeta para copiar: se nota si es texto en inglés para Jira.
          const ingles = /^[\x00-\x7F’“”–—]+$/.test(r.detalle) && /\b(the|this|please|is|are|for|we)\b/i.test(r.detalle);
          w.panelHTML(
            '',
            `<div class="tarjeta-copiar" style="--i:0">
              <div class="tc-cabeza"><span class="tc-icono">💻</span><div><div class="tc-titulo">${ingles ? 'Texto para Jira' : 'Del Mac'}</div><div class="tc-sub">${ingles ? 'Listo para pegar' : 'Resultado del encargo'}</div></div>${ingles ? '<span class="tc-chip">EN</span>' : ''}</div>
              <blockquote class="tc-texto">${w.esc(r.detalle)}</blockquote>
              <div class="tc-botones"><button type="button" class="principal" data-copiar>📋 Copiar</button>${telegram.configurado() ? '<span class="tc-nota">📨 También te llegó a Telegram</span>' : ''}</div>
            </div>`,
            (e) => {
              const b = e.target.closest('[data-copiar]');
              if (!b) return;
              navigator.clipboard?.writeText(r.detalle).then(() => {
                b.textContent = '✔ Copiado';
                b.classList.add('copiado');
                cara.reaccionar('guiño');
              });
            },
          );
          if (telegram.configurado()) telegram.enviar(r.detalle).catch(() => {});
        }
        cara.reaccionar(r.error ? 'triste' : 'asentir');
        hablarAhora(r.decir || 'Listo.');
      },
    })
    .catch((e) => {
      cara.haciendo(null);
      vivo.fin(false, 'No respondió');
      chat.actualizar(idChat, { estado: 'error', respuesta: e.message });
      hablarAhora(e.message);
    });
}
function atajoTrabajo(t, texto) {
  const listo = (decir, accion) => ({ decir, accion });
  // "Olvídalo" / "mentiras": cortar de inmediato.
  if (/^(olvidalo|olvida eso|mentiras|dejalo|dejalo asi|cancela eso|para eso|ya no|no nada)( ya lo tenemos)?$/.test(t) && (mac.tareas.size || porConfirmar)) {
    porConfirmar = null;
    mac.cancelarTodo();
    return listo('Va, lo dejo.', 'trabajo');
  }
  if (porConfirmar) {
    if (/^(si|sii|dale|de una|hagale|hagamosle|revisalo|claro|ok|okey|listo|va)\b/.test(t)) {
      const p = porConfirmar;
      porConfirmar = null;
      encargarAlMac(p.texto);
      return listo('Va, lo reviso.', 'trabajo');
    }
    if (/^(no|nah|nop|tranquilo)\b/.test(t)) {
      porConfirmar = null;
      if (/(rejected|rechaz|fuera)/.test(t) && ultimoTicket) {
        trabajo.registrar({ key: ultimoTicket, estado: 'rechazado' });
        return listo('Melo, ese queda fuera. ¿Algún otro?', 'trabajo');
      }
      return listo('Va.', 'trabajo');
    }
  }
  // "¿Ya quedaron?" / "¿cómo vas?" / "¿ya terminaste?": cómo va lo que le encargó al Mac.
  if (/^(ya (quedaron|quedo|quedaste|terminaste|termino|esta|estan|acabaste)|como vas|como va (eso|la mac)|en que vas|que paso con (eso|lo de la mac)|que te dijo la mac|que dijo la mac)/.test(t)) {
    if (mac.tareas.size) {
      const min = Math.max(1, Math.round((Date.now() - Math.min(...[...mac.tareas.values()].map((x) => x.inicio))) / 60000));
      return listo(`Todavía estoy en eso, llevo ${min} ${min === 1 ? 'minuto' : 'minutos'}. Te aviso apenas termine.`, 'trabajo');
    }
    if (ultimoDelMac) return listo(`Sí: ${ultimoDelMac.decir}`, 'trabajo');
    return listo('No tengo nada pendiente en el Mac.', 'trabajo');
  }
  // "Ese quedó para John" / "el 48733 es de Sofía": se anota a quién quedó.
  const quien = t.match(/(?:quedo|queda|quedaron|es|lo tiene|asignado a|asignada a) (?:para |de |a )?([a-zñ]{3,15})$/);
  if (quien && ultimoTicket && !/(listo|hecho|creado|creados|bien|nuevo|rejected)$/.test(t)) {
    const nombre = quien[1].charAt(0).toUpperCase() + quien[1].slice(1);
    trabajo.registrar({ key: ultimoTicket, asignado: nombre });
    return listo(`Va, el ${ultimoTicket.split('-')[1]} quedó para ${nombre}.`, 'trabajo');
  }
  // "Ese ya lo pasamos a rejected"
  if (/(rejected|rechazado|rechazamos|lo pasamos a|queda fuera)/.test(t) && ultimoTicket) {
    trabajo.registrar({ key: ultimoTicket, estado: 'rechazado' });
    return listo('Melo, ese queda fuera. ¿Algún otro?', 'trabajo');
  }
  // "Es el 48733" / "hay otra que es 48728" / "¿el 26667 ya está?"
  const num = t.match(/\b(?:metac\s*)?(\d{4,6})\b/);
  if (num && !/(dolar|peso|euro|minuto|segundo|hora|volumen|por ciento)/.test(t)) {
    const k = claveTicket(num[0]);
    ultimoTicket = k;
    const f = trabajo.frase(k);
    // Lo revisado hoy se responde al instante; lo de otros días se revisa de nuevo (puede haber cambiado).
    if (f && trabajo.deHoy(k)) return listo(f, 'trabajo');
    if (f && mac.vivo) {
      encargarAlMac(`Revisa el estado ACTUAL del ticket ${k} en Jira (solo lectura) y en MAIA. Lo último que sabíamos: ${trabajo.resumen().split('\n').find((l) => l.startsWith(k)) || ''}. Dime en una frase qué cambió o si sigue igual.`);
      return listo('Ese lo vimos otro día, déjame revisar cómo está ahora.', 'trabajo');
    }
    if (f) return listo(`Según lo que revisamos el ${new Date(trabajo.ticket(k).actualizado).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric' })}: ${f}`, 'trabajo');
    if (mac.vivo) {
      porConfirmar = { texto: `Revisa el ticket ${k} en Jira (solo lectura) y en MAIA: dime en una frase de qué ticket padre es, si ya está en MAIA y a quién está asignado su tarea en Mi Semana. Registra lo que encuentres.` };
      return listo('Ese no está entre los que tengo, así que parece nuevo. ¿Lo reviso en el Mac?', 'trabajo');
    }
    return listo(`El ${num[1]} no lo tengo registrado, y el Mac no está prendido para revisarlo.`, 'trabajo');
  }
  // "Dile a la Mac que…" / "pídele a Claude que…": cualquier encargo (no solo trabajo) va al Mac.
  const general = t.match(/^(?:dile|pidele|encargale|manda)(?: a)? (?:la mac|el mac|claude|al computador|al computador|la computadora|al pc) (?:que )?(.+)$/);
  if (general) {
    if (!mac.configurado()) return listo('Para eso necesito el Mac conectado. Configúralo en ajustes, en la parte del Mac.', 'trabajo');
    if (mac.vivo === false) return listo('El Mac no está prendido ahora.', 'trabajo');
    encargarAlMac(texto);
    return listo('Va, se lo paso al Mac.', 'trabajo');
  }
  // Cualquier cosa de trabajo (Jira, MAIA, Figma, criterios, textos para Jira) va al Mac, con Claude.
  if (/\b(jira|maia|mi semana|figma|metac|ticket|tickets|datalayer|data layer|kameleoon|gtm|ga4|criterios|factory|subtarea|la mac|el mac|al mac|a la mac|computador|computadora)\b/.test(t)) {
    if (!mac.configurado()) return listo('Para eso necesito el Mac conectado. Configúralo en ajustes, en la parte del Mac.', 'trabajo');
    if (mac.vivo === false) return listo('El Mac no está prendido ahora. Te respondo de memoria lo que ya revisamos, pero eso necesita el Mac.', 'trabajo');
    encargarAlMac(texto);
    return listo('Va, lo reviso.', 'trabajo');
  }
  return null;
}

async function atajo(texto) {
  const t = sinTildeA(texto).replace(/^(oye |hola )?troco /, '');
  const num = (re, def) => +((t.match(re) || [])[1] || def);
  const listo = (decir, accion) => ({ decir, accion });
  const deTrabajo = atajoTrabajo(t, texto);
  if (deTrabajo) return deTrabajo;
  const enCasa = t.match(/^(prende|prendeme|enciende|enciendeme|apaga|apagame)( el| la| los| las)? (estudio|enchufe|luz|lampara|lamp)( del estudio)?$/);
  if (enCasa && casa.configurado()) {
    const si = /^(prend|enciend)/.test(enCasa[1]);
    const r = await app.casa({ accion: si ? 'prender' : 'apagar', dispositivo: enCasa[3] === 'estudio' || enCasa[4] ? 'estudio' : enCasa[3] }).catch((e) => ({ ok: false, error: e.message }));
    return listo(r.ok ? (si ? 'Listo, prendido.' : 'Listo, apagado.') : r.error, 'casa');
  }
  if (/^(pausa|pausala|para la musica|deten la musica|pausa la musica|quita la musica)$/.test(t)) return app.musica({ accion: 'pausar' }), listo('Listo.', 'musica');
  if (/(siguiente cancion|la siguiente|pasa la cancion|cambia la cancion|otra cancion)/.test(t)) return app.musica({ accion: 'siguiente' }), listo('Va la siguiente.', 'musica');
  if (/(cancion anterior|la anterior)$/.test(t)) return app.musica({ accion: 'anterior' }), listo('Va la anterior.', 'musica');
  if (/(sube|subele|subir) (el |la )?(volumen|musica)/.test(t)) return app.musica({ accion: 'volumen', que: 'subir' }), listo('Subido.', 'musica');
  if (/(baja|bajale|bajar) (el |la )?(volumen|musica)/.test(t)) return app.musica({ accion: 'volumen', que: 'bajar' }), listo('Bajado.', 'musica');
  if (/(modo aleatorio|ponla en aleatorio|ponlo en aleatorio|activa (el )?aleatorio)/.test(t)) return app.musica({ accion: 'aleatorio' }), listo('Listo, en aleatorio.', 'musica');
  if (/^(sigue|continua|reanuda|dale play|play)( la musica)?$/.test(t)) return app.musica({ accion: 'seguir' }), listo('Dale.', 'musica');
  if (/(para|deten|cancela|quita|termina) (el )?(pomodoro|modo enfoque|modo concentracion)/.test(t)) return app.detenerEnfoque(), listo('Pomodoro detenido.', 'modo_enfoque');
  if (/(pomodoro|modo enfoque|modo concentracion|modo de enfoque)/.test(t) && !/(como|que es|cuanto|cuantos|falta)/.test(t)) {
    const min = num(/(\d+) minutos?/, 25);
    app.iniciarEnfoque(Math.min(180, min), 5, 4);
    return listo(`Listo, pomodoro de ${min} minutos. ¿En qué vas a trabajar?`, 'modo_enfoque');
  }
  const borrar = t.match(/^(borra|borrame|elimina|eliminame|quita|quitame)( la)? nota( de| del| que dice| sobre| con)? (.+)$/);
  if (borrar) {
    const r = app.borrarNota(borrar[4]);
    return listo(r.ok ? `Listo, borré: ${r.borrada}.` : 'No encontré esa nota.', 'borrar_nota');
  }
  if (/(muestra|muestrame|ensename|ver|veo|cuales son|lee|leeme|que|mis) .*notas/.test(t) && !/(anota|guarda|agrega)/.test(t)) return app.mostrarNotas('notas'), listo('Aquí están tus notas.', 'mostrar_notas');
  if (/(muestra|muestrame|ver|cuales son|que|mis) .*(tareas|pendientes)/.test(t) && !/(agrega|anota)/.test(t)) {
    const r = app.verTareas();
    return listo(r.pendientes.length ? `Tienes ${r.pendientes.length} pendientes.` : 'No tienes pendientes.', 'ver_tareas');
  }
  if (/(muestra|muestrame|ver|cuales son|que|mis) .*recordatorios/.test(t)) {
    const r = app.verRecordatorios();
    return listo(r.recordatorios.length ? `Tienes ${r.recordatorios.length} recordatorios.` : 'No tienes recordatorios.', 'recordatorio');
  }
  if (/^(que hora es|que horas son|dime la hora|me dices la hora)$/.test(t)) {
    const r = app.mostrarHora();
    return listo(`Son las ${r.hora}.`, 'mostrar_hora');
  }
  if (/^(cancela|quita|borra|para) (el|los) (timer|timers|temporizador|temporizadores)$/.test(t)) {
    const r = app.cancelarTimer(/los/.test(t) ? 'todos' : '');
    return listo(r.ok ? 'Cancelado.' : 'No hay timers.', 'temporizador');
  }
  return null;
}

// Letrero de "estoy haciendo algo" (con la cara de pensar y los puntitos).
const HACIENDO = {
  '': 'Pensando…', recordatorio: 'Programando el recordatorio…', temporizador: 'Poniendo el timer…', modo_enfoque: 'Preparando el pomodoro…',
  guardar_nota: 'Guardando la nota…', recordar_dato: 'Guardando en mi memoria…', buscar_notas: 'Buscando en tus notas…', mostrar_notas: 'Buscando tus notas…',
  agregar_tarea: 'Agregando la tarea…', completar_tarea: 'Marcando la tarea…', ver_tareas: 'Revisando tus tareas…', clima: 'Mirando el clima…',
  festivos: 'Buscando festivos…', tasa_cambio: 'Consultando la tasa del día…', buenos_dias: 'Preparando tu día…', cierre_del_dia: 'Haciendo el resumen del día…',
  informe_tiempo: 'Sumando tu tiempo…', enviar_telegram: 'Enviando a Telegram…', notion: 'Guardando en Notion…',
  gmail: 'Revisando tu correo…', calendario: 'Revisando tu calendario…', crear_evento: 'Agendando…', respaldo_drive: 'Guardando copia en Drive…',
};
function trabajando(nombre) {
  const el = $('#pista');
  if (nombre === null) {
    w.estadoFin('troco');
    cara.haciendo(null);
    el.classList.remove('trabajando');
    pintarPista();
    if (sesion) el.hidden = true;
    return;
  }
  el.hidden = false;
  el.classList.add('trabajando');
  el.textContent = HACIENDO[nombre] || 'Trabajando en eso…';
  if (nombre !== 'encargar_al_mac') w.estadoVivo('troco', '🤖 Troco', el.textContent.replace(/…$/, ''));
  cara.haciendo(nombre || null);
}

// Lo que dice Troco también mueve la cara (risa, celebración, duda).
function reaccionarATexto(t) {
  if (/\b(ja){2,}|\bje(je)+|jaj/i.test(t)) cara.reaccionar('risa');
  else if (/¡(felicitaciones|bien hecho|excelente|genial|lo lograste|vamos)/i.test(t)) cara.reaccionar('celebrar');

}

// Las acciones de servicios que aún no están conectados no se le ofrecen al modelo.
function permisosEfectivos() {
  const p = { ...ajustes.acciones };
  if (!telegram.configurado()) p.enviar_telegram = 'off';
  if (!mac.configurado()) p.encargar_al_mac = 'off';
  if (!notion.configurado() || !esApp) p.notion = 'off';
  // Sin Google conectado, Gmail y Calendar pueden ir por el Mac (Chrome con tu sesión).
  if (!google.conectado() || !google.disponible()) {
    p.respaldo_drive = 'off';
    if (!mac.configurado()) p.gmail = p.calendario = p.crear_evento = 'off';
  }
  return p;
}

const app = {
  cara,
  // ---------- Música ----------
  musica(args) {
    // Si el Mac está, la música va por la app de Spotify del Mac: suena donde ya esté sonando (tablet, parlante, Mac),
    // sin abrir Spotify en la tablet.
    if (mac.configurado() && mac.vivo !== false) return this.musicaMac(args);
    return this.musicaTablet(args);
  },
  async musicaMac(args) {
    let { accion = 'reproducir', que = '', tipo = '' } = args;
    if (accion === 'buscar') accion = 'reproducir';
    if (accion === 'reproducir' && que && tipo !== 'aleatorio') {
      encargarAlMac(`Pon en Spotify ${tipo ? `(${tipo}) ` : ''}"${que}".`);
      cara.audifonos(12000);
      return { ok: true, nota: 'Todavía no suena: la Mac la está buscando y avisa sola cuando suene. Di solo: "Va, ya la pongo."' };
    }
    try {
      const r = await mac.musica(accion, que);
      if (!r.ok) throw new Error(r.error || 'no respondió');
      if (accion === 'reproducir' || accion === 'aleatorio' || accion === 'seguir') {
        if (r.estado !== 'playing') return { ok: false, error: 'En Spotify no había nada para seguir. Dime qué pongo.' };
        if (r.sonando) w.tarjetaVuela('musica', r.sonando, 'Spotify');
        cara.audifonos(12000);
      }
      if (accion === 'que_suena') return r.sonando ? { ok: true, sonando: r.sonando, estado: r.estado === 'playing' ? 'sonando' : 'en pausa' } : { ok: true, nota: 'No está sonando nada en Spotify.' };
      if (accion === 'volumen') return { ok: true, volumen: r.volumen + '%' };
      return { ok: true, sonando: r.sonando };
    } catch (e) {
      console.warn('Música por el Mac:', e.message);
      return this.musicaTablet(args);
    }
  },
  musicaTablet(args) {
    // Con la cuenta de Spotify conectada, Troco busca y le da play él mismo (lo más confiable).
    const porMac = false;
    if (spotify.conectado() && !porMac && args.accion !== 'volumen' && args.accion !== 'buscar') return this.musicaSpotify(args);
    // Spotify viene listo para conectar (Client ID de Troco): la primera vez pide el permiso y después pone lo que pediste.
    if (!spotify.conectado() && spotify.clientId && esApp && args.accion === 'reproducir' && !porMac) {
      const antes = +localStorage.getItem('troco.spotify.pidio') || 0;
      if (Date.now() - antes > 10 * 60000) {
        localStorage.setItem('troco.spotify.pidio', String(Date.now()));
        localStorage.setItem('troco.spotify.pendiente', JSON.stringify(args));
        spotify.conectar(spotify.clientId).catch(() => {});
        return { ok: true, nota: 'Abrí Spotify para que le des permiso a Troco UNA sola vez: toca Aceptar y luego Volver a Troco. Ahí pongo lo que pediste.' };
      }
    }
    return this.musicaApp(args);
  },
  async musicaSpotify({ accion = 'reproducir', que = '', tipo = '' }) {
    const consulta = que;
    try {
      if (accion === 'reproducir') {
        const r = await spotify.reproducir(consulta, tipo);
        if (!r.ok) return r;
        w.tarjetaVuela('musica', r.sonando, 'en Spotify · ' + r.en);
        cara.reaccionar('feliz');
        cara.audifonos(12000);
        return { ok: true, sonando: r.sonando, en: r.en };
      }
      if (accion === 'que_suena') {
        const s = await spotify.sonando();
        return s ? { ok: true, ...s } : { ok: true, nota: 'No está sonando nada en Spotify.' };
      }
      await spotify.control(accion);
      return { ok: true };
    } catch (e) {
      // Sin Premium, sin internet o Spotify desconectado: lo intenta a la manera de antes.
      console.warn('Spotify API:', e.message);
      if (e.status === 401 || /conectar otra vez/.test(e.message)) toast('Spotify pide conectar otra vez: ⚙ → Música → Conectar Spotify.', 8000);
      if (accion === 'que_suena') return { ok: false, error: e.message };
      return this.musicaApp({ accion: accion === 'aleatorio' ? 'reproducir' : accion, que, tipo });
    }
  },
  musicaApp({ accion = 'reproducir', que = '', tipo = '' }) {
    const N = window.TrocoNativo;
    if (accion === 'que_suena') return { ok: false, error: 'Para saber qué suena, conecta tu cuenta de Spotify en ⚙ → Música.' };
    if (accion === 'aleatorio') (accion = 'reproducir'), (que = '');
    const consulta = tipo === 'podcast' && que && !/podcast/i.test(que) ? `${que} podcast` : que;
    if (!N?.musica) {
      // En Chrome: abre Spotify web con la búsqueda.
      if (accion === 'reproducir' || accion === 'buscar') {
        window.open(`https://open.spotify.com/search/${encodeURIComponent(consulta || 'top colombia')}`, '_blank');
        return { ok: true, nota: 'Abrí Spotify en el navegador. Para que reproduzca solo, usa la app de Android de Troco.' };
      }
      return { ok: false, error: 'Controlar la música solo funciona en la app de Android de Troco.' };
    }
    if (accion === 'reproducir' && !consulta) {
      // Aleatoria: Spotify elige y reproduce.
      const r = N.musica('reproducir', '', '', true);
      w.tarjetaVuela('musica', 'Música aleatoria', 'Spotify');
      return { ok: r !== 'ninguna', app: r };
    }
    if (accion === 'reproducir' && N.permisoVolver && !N.permisoVolver() && !localStorage.getItem('troco.pidioVolver')) {
      // Android solo deja que Troco vuelva a la pantalla después de abrir Spotify con este permiso.
      localStorage.setItem('troco.pidioVolver', '1');
      toast('Activa «Troco» en la pantalla que se abre y regresa; así vuelvo solo después de poner música.', 9000);
      setTimeout(() => N.pedirPermisoVolver(), 2500);
    }
    const r = N.musica(accion, String(consulta), tipo === 'aleatorio' ? '' : tipo, true);
    if (r === 'ninguna') return { ok: false, error: 'No encontré Spotify ni otra app de música en la tablet.' };
    if (accion === 'reproducir') w.tarjetaVuela('musica', consulta, r === 'spotify' ? 'en Spotify' : '');
    if (accion === 'volumen') return { ok: true, volumen: r + '%' };
    if (accion === 'reproducir') {
      cara.reaccionar('feliz');
      cara.audifonos(12000);
    }
    return { ok: true, app: r, nota: accion === 'reproducir' ? 'Spotify se abre un momento y vuelvo a la pantalla.' : '' };
  },
  async buscarInfo(tema) {
    const base = 'https://es.wikipedia.org';
    const b = await fetch(`${base}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(tema)}&srlimit=1&format=json&origin=*`).then((r) => r.json());
    const titulo = b.query?.search?.[0]?.title;
    if (!titulo) return { ok: false, error: 'No encontré nada sobre eso.' };
    const r = await fetch(`${base}/api/rest_v1/page/summary/${encodeURIComponent(titulo)}`).then((x) => x.json());
    w.panelHTML(
      r.title || titulo,
      `<div class="bloque" style="--i:0">${r.thumbnail?.source ? `<img src="${w.esc(r.thumbnail.source)}" alt="" style="float:right;max-width:140px;border-radius:12px;margin-left:12px">` : ''}<p>${w.esc(r.extract || '')}</p><p class="ayuda">Fuente: Wikipedia</p></div>`,
    );
    return { ok: true, titulo: r.title, resumen: (r.extract || '').slice(0, 1200), nota: 'Ya se ve en pantalla; cuéntalo corto y natural.' };
  },

  // ---------- Internet, Sheets, app de Claude ----------
  async buscarWeb(pregunta) {
    // 1) Búsqueda en internet de Groq (si tu cuenta la tiene); 2) si no, Wikipedia.
    const claveG = localStorage.getItem('troco.clave.groq');
    if (claveG) {
      for (const modelo of ['groq/compound-mini', 'groq/compound']) {
        try {
          const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${claveG}` },
            body: JSON.stringify({ model: modelo, max_tokens: 500, messages: [{ role: 'user', content: `${pregunta}\n\nResponde en español, corto y con datos concretos. Hoy es ${new Date().toLocaleDateString('es-CO')}.` }] }),
          });
          if (!r.ok) continue;
          const j = await r.json();
          const texto = j.choices?.[0]?.message?.content?.trim();
          if (texto) {
            w.panelHTML('Busqué en internet 🌐', `<div class="bloque" style="--i:0"><p>${w.esc(texto).replace(/\n/g, '<br>')}</p></div>`);
            return { ok: true, respuesta: texto.slice(0, 1500), nota: 'Ya se ve en pantalla; resume en 1-2 frases.' };
          }
        } catch {}
      }
    }
    const r = await app.buscarInfo(pregunta);
    return r.ok ? { ...r, fuente: 'Wikipedia (la búsqueda en internet no está disponible con tu cuenta gratis)' } : r;
  },
  async sheets({ accion, hoja, rango = '', valores = [] }) {
    const r = await google.sheets(accion, hoja, rango, valores);
    if (accion === 'leer' && r.filas) {
      const html = `<div class="bloque" style="--i:0;overflow:auto"><table class="tabla">${r.filas
        .slice(0, 30)
        .map((f, i) => `<tr>${f.map((c) => (i === 0 ? `<th>${w.esc(c)}</th>` : `<td>${w.esc(c)}</td>`)).join('')}</tr>`)
        .join('')}</table></div>`;
      w.panelHTML(`📊 ${r.archivo}`, html);
    } else if (r.ok) w.tarjetaVuela('hoja', r.archivo, accion === 'agregar_fila' ? 'fila agregada' : 'actualizada');
    return { ...r, filas: r.filas?.slice(0, 40) };
  },
  encargarMac(texto) {
    if (!mac.configurado()) return { ok: false, error: 'La Mac no está conectada (⚙ → Mac → Buscar mi Mac).' };
    encargarAlMac(String(texto));
    return { ok: true, nota: 'Ya se lo pasé a la Mac. Dile a Cristian en una frase que la Mac está en eso y que le avisas (y que lo puede ver en el chat 💬). No inventes el resultado.' };
  },
  async preguntarAClaude(texto) {
    // 1) Con clave de Claude: le pregunta directo y te responde en voz.
    if (localStorage.getItem('troco.clave.claude')) {
      w.tarjetaVuela('claude', String(texto).slice(0, 80), 'preguntándole a Claude');
      const r = await pedirClaude([{ role: 'user', content: `${texto}\n\n(Responde en español, claro y corto: se va a leer en voz alta.)` }], [], ajustes.modeloClaude);
      return { ok: true, respuesta_de_claude: r.content || '' };
    }
    // 2) Con el Mac: se lo pasa a Claude Code (tu suscripción).
    if (mac.configurado()) {
      encargarAlMac(`Responde esta pregunta (sin tocar nada en el computador, solo piensa o consulta la web en Chrome si hace falta): ${texto}. Responde en español, corto, para leerlo en voz alta; si es largo pon el texto completo en el detalle.`);
      return { ok: true, nota: 'Se lo pasé a Claude en el Mac; te digo la respuesta en un momento.' };
    }
    // 3) Si no, abre la app de Claude con la pregunta lista.
    const N = window.TrocoNativo;
    if (!N?.abrirClaude) return { ok: false, error: 'Abrir la app de Claude solo funciona en la app de Android de Troco (versión 4).' };
    const r = N.abrirClaude(String(texto));
    return r === 'ok' ? { ok: true, nota: 'Abrí la app de Claude con la pregunta lista; la respuesta sale allá.' } : { ok: false, error: 'No encontré la app de Claude en la tablet.' };
  },

  // ---------- Conexiones ----------
  async enviarTelegram(texto) {
    const r = await telegram.enviar(texto);
    if (r.ok) w.tarjetaVuela('telegram', String(texto).slice(0, 80));
    return r;
  },
  async guardarEnNotion(texto, tipo = 'nota') {
    const r = await notion.guardarNota(texto, tipo);
    if (r.ok) w.tarjetaVuela('notion', String(texto).slice(0, 80));
    return r;
  },
  async gmail(cantidad = 5) {
    if (!google.conectado() && mac.configurado()) {
      encargarAlMac(`Abre Gmail en Chrome (mail.google.com) y dime en voz, corto, los ${cantidad || 5} correos sin leer más recientes: de quién y de qué. Solo lectura: no abras adjuntos, no respondas, no borres ni marques nada.`);
      return { ok: true, nota: 'Le pedí al Mac que revise tu Gmail; en un momento te digo.' };
    }
    const r = await google.correosNoLeidos(Math.max(1, Math.min(10, cantidad || 5)));
    w.panelHTML(
      `Correos sin leer (${r.total_no_leidos})`,
      r.correos.length
        ? r.correos.map((c, i) => `<div class="bloque" style="--i:${i}"><h3>${w.esc(c.de)}</h3><p><b>${w.esc(c.asunto)}</b></p><p class="ayuda">${w.esc(c.resumen)}</p></div>`).join('')
        : '<p class="p-vacio">No tienes correos sin leer. 🎉</p>',
    );
    return { ok: true, ...r, nota: 'Ya se ven en pantalla. Resume en voz lo importante; no leas todo.' };
  },
  // ---------- Casa inteligente (Tuya / Smart Life) ----------
  async casa({ accion = 'estado', dispositivo = '' } = {}) {
    if (!casa.configurado()) await traerCasa();
    if (!casa.configurado()) return { ok: false, error: 'La casa inteligente no está conectada (las llaves viven en la Mac y no respondió).' };
    const t = casa.cliente();
    if (accion === 'lista') {
      const l = await t.dispositivos(true);
      return { ok: true, aparatos: l.map((d) => `${d.nombre}: ${d.en_linea ? (d.prendido ? 'prendido' : 'apagado') : 'sin conexión'}`) };
    }
    const d = await t.buscar(dispositivo);
    if (!d) return { ok: false, error: `No encontré "${dispositivo}". Tengo: ${(await t.dispositivos()).map((x) => x.nombre).join(', ')}.` };
    if (!d.en_linea) return { ok: false, error: `${d.nombre} está sin conexión (¿desenchufado o sin Wi-Fi?).` };
    if (accion === 'estado') {
      const est = await t.estado(d.id);
      const v = (c) => est.find((s) => s.code === c)?.value;
      const w = v('cur_power');
      return { ok: true, aparato: d.nombre, prendido: !!v(d.codigo), consumo: w != null ? `${(w / 10).toFixed(1)} W` : undefined };
    }
    const si = accion === 'prender';
    await t.prender(d.id, si, d.codigo);
    w.tarjetaVuela('casa', `${dispositivo || 'Estudio'} ${si ? 'prendido' : 'apagado'}`, si ? '💡 Encendido' : '🌙 Apagado');
    cara.reaccionar('asentir');
    return { ok: true, aparato: d.nombre, prendido: si };
  },
  async vigilanteCorreo({ activo, cada_minutos, desde, hasta, revisar_ya } = {}) {
    if (!mac.configurado()) return { ok: false, error: 'El vigilante de correos corre en la Mac y no está conectada.' };
    const cambios = {};
    if (typeof activo === 'boolean') cambios.activo = activo;
    if (cada_minutos) cambios.cada_min = cada_minutos;
    const hh = (h) => agenda.leerHora(h);
    if (desde && hh(desde)) cambios.desde = hh(desde);
    if (hasta && hh(hasta)) cambios.hasta = hh(hasta);
    if (revisar_ya) cambios.ya = true;
    const v = await mac.vigilante(cambios);
    return {
      ok: true,
      activo: v.activo,
      revisa: `cada ${v.cada_min} min, de ${v.desde} a ${v.hasta}`,
      ultima_revision: v.ultimo ? agenda.cuando(v.ultimo) : 'todavía ninguna',
      nota: revisar_ya ? 'La Mac está revisando ahora; si llega algo importante, aviso solo. Si no hay nada, no digo nada más.' : '',
    };
  },
  async calendario(dias = 1) {
    if (!google.conectado() && mac.configurado()) {
      encargarAlMac(`Abre Google Calendar en Chrome (calendar.google.com) y dime en voz, corto, mis eventos de ${dias > 1 ? `los próximos ${dias} días` : 'hoy'} con la hora. Solo lectura.`);
      return { ok: true, nota: 'Le pedí al Mac que mire tu calendario; en un momento te digo.' };
    }
    const ev = await google.eventos(Math.max(1, Math.min(14, dias || 1)));
    const hora = (e) => (e.todo_el_dia ? 'Todo el día' : new Date(e.inicio).toLocaleString('es-CO', { weekday: dias > 1 ? 'short' : undefined, hour: 'numeric', minute: '2-digit' }));
    w.panelHTML(
      dias > 1 ? `Tu agenda (${dias} días)` : 'Tu agenda de hoy',
      ev.length ? ev.map((e, i) => `<div class="bloque" style="--i:${i}"><h3>${w.esc(hora(e))}</h3><p><b>${w.esc(e.titulo)}</b>${e.lugar ? ' · ' + w.esc(e.lugar) : ''}</p></div>`).join('') : '<p class="p-vacio">No tienes eventos.</p>',
    );
    return { ok: true, eventos: ev };
  },
  async crearEvento(args) {
    if (!google.conectado() && mac.configurado()) {
      encargarAlMac(`Crea en Google Calendar (calendar.google.com, en Chrome) este evento y guárdalo: "${args.titulo}", el ${args.fecha} a las ${args.hora || '(todo el día)'}, ${args.duracion_min || 60} minutos${args.descripcion ? ', descripción: ' + args.descripcion : ''}. No invites a nadie. Confirma en una frase cómo quedó.`);
      return { ok: true, nota: 'Le pedí al Mac que lo agende en tu Google Calendar.' };
    }
    const r = await google.crearEvento(args);
    w.tarjetaVuela('evento', args.titulo, r.inicio);
    cara.reaccionar('asentir');
    return r;
  },
  async respaldoDrive() {
    const r = await google.respaldar(memoria.exportar());
    w.tarjetaVuela('drive', 'Copia guardada en Drive', r.archivo);
    return r;
  },
  crearTimer(tipo, ms, etiqueta) {
    const t = { id: 't' + Date.now().toString(36), tipo, etiqueta: String(etiqueta || '').slice(0, 60), inicio: Date.now(), fin: Date.now() + ms };
    timers.lista.push(t);
    guardarTimers();
    alarmaSistema(t);
    w.pintarRelojes(timers.lista, app.cancelarTimer);
    w.tarjetaVuela(tipo, t.etiqueta || (tipo === 'timer' ? 'Temporizador' : 'Recordatorio'), `en ${minTexto(ms)}`);
    cara.expresar('feliz', 1500);
    return { ok: true, id: t.id, suena_en: minTexto(ms), nota: 'Ya se ve en pantalla.' };
  },
  crearRecordatorio(args) {
    const texto = String(args.texto || '').trim();
    if (!texto) return { ok: false, error: 'Falta qué recordar.' };
    // "a las 8 de la mañana y a las 8 de la noche" → un recordatorio por hora.
    // "cada hora de 8 am a 8 pm todos los días" → una alarma diaria por cada hora del horario (suenan aunque la app esté cerrada).
    if (args.cada_minutos && (args.desde || args.hasta)) {
      const ini = agenda.leerHora(args.desde || '08:00');
      const finH = agenda.leerHora(args.hasta || '20:00');
      const cada = Math.round(Number(args.cada_minutos));
      if (!ini || !finH) return { ok: false, error: 'No entendí el horario; usa HH:MM.' };
      if (!(cada >= 15)) return { ok: false, error: 'En un horario, repite cada 15 minutos o más.' };
      const a = ini.split(':').reduce((x, y) => x * 60 + +y);
      const b = finH.split(':').reduce((x, y) => x * 60 + +y);
      const lista = [];
      for (let m = a; m <= b && lista.length < 48; m += cada) lista.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
      if (!lista.length) return { ok: false, error: 'El horario no tiene horas: revisa desde y hasta.' };
      const hechos = lista.map((h) => app.crearRecordatorio({ texto, dias: args.dias?.length ? args.dias : ['todos'], hora: h, silencioso: true }));
      const malos = hechos.filter((r) => !r.ok);
      if (malos.length) return { ok: false, error: malos[0].error };
      const desc = `${agenda.describir({ dias: agenda.leerDias(args.dias?.length ? args.dias : ['todos']), hora: ini }).replace(/ a las .*/, '')}, cada ${cada >= 60 && cada % 60 === 0 ? (cada === 60 ? 'hora' : cada / 60 + ' horas') : cada + ' min'} de ${ini} a ${lista.at(-1)}`;
      w.tarjetaVuela('recordatorio', texto.slice(0, 80), '🔁 ' + desc);
      cara.reaccionar('asentir');
      return { ok: true, alarmas: lista.length, repite: desc, primera: hechos.map((r) => r.fin).sort((x, y) => x - y).map(agenda.cuando)[0], con_app_cerrada: alarmas.disponible() };
    }
    const horas = [].concat(args.horas || []).filter(Boolean);
    if (horas.length > 1 || (horas.length === 1 && !args.hora)) {
      const hechos = horas.slice(0, 24).map((h) => app.crearRecordatorio({ ...args, horas: undefined, hora: h }));
      const malos = hechos.filter((r) => !r.ok);
      return malos.length ? { ok: false, error: malos[0].error } : { ok: true, programados: hechos.map((r) => r.suena), repite: hechos[0].repite };
    }
    const r = agenda.calcular(args);
    if (r.error) return { ok: false, error: r.error };
    const t = { id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), tipo: 'recordatorio', etiqueta: texto.slice(0, 80), inicio: Date.now(), fin: r.fin, repetir: r.repetir || null, cuando: agenda.cuando(r.fin) };
    timers.lista.push(t);
    guardarTimers();
    alarmaSistema(t);
    w.pintarRelojes(timers.lista, app.cancelarTimer);
    if (!args.silencioso) {
      w.tarjetaVuela('recordatorio', t.etiqueta, r.repetir ? '🔁 ' + agenda.describir(r.repetir) : t.cuando);
      cara.reaccionar('asentir');
    }
    return { ok: true, id: t.id, fin: t.fin, suena: t.cuando, repite: agenda.describir(r.repetir) || 'no', con_app_cerrada: alarmas.disponible() };
  },
  cancelarTimer(etiquetaOId) {
    const antes = timers.lista.length;
    const previos = timers.lista.slice();
    if (!etiquetaOId) timers.lista.pop();
    else if (/^todos?$/i.test(etiquetaOId)) timers.lista = [];
    else {
      const q = String(etiquetaOId).toLowerCase();
      timers.lista = timers.lista.filter((t) => t.id !== etiquetaOId && !t.etiqueta.toLowerCase().includes(q));
    }
    for (const t of previos) if (!timers.lista.includes(t)) alarmas.cancelar(t.id);
    guardarTimers();
    w.pintarRelojes(timers.lista, app.cancelarTimer);
    const n = antes - timers.lista.length;
    if (n) w.tarjetaVuela('borrado', n === 1 ? 'Temporizador cancelado' : `${n} temporizadores cancelados`);
    return { ok: n > 0, cancelados: n };
  },
  verRecordatorios() {
    const lista = timers.lista.filter((t) => t.tipo === 'recordatorio').sort((a, b) => a.fin - b.fin);
    w.panelHTML(
      `Recordatorios (${lista.length})`,
      lista.length
        ? lista
            .map(
              (t, i) =>
                `<div class="tarea" style="--i:${i}"><span>⏰</span><span>${w.esc(t.etiqueta)}<br><small class="ayuda">${w.esc(agenda.cuando(t.fin))}${t.repetir ? ' · 🔁 ' + w.esc(agenda.describir(t.repetir)) : ''}</small></span><button class="prio baja" data-borrar-rec="${t.id}">Borrar</button></div>`,
            )
            .join('')
        : '<p class="p-vacio">No tienes recordatorios.</p>',
      (e) => {
        const id = e.target.dataset?.borrarRec;
        if (id) {
          app.cancelarTimer(id);
          app.verRecordatorios();
        }
      },
    );
    return { ok: true, recordatorios: lista.map((t) => `${t.etiqueta} — ${agenda.cuando(t.fin)}${t.repetir ? ' (' + agenda.describir(t.repetir) + ')' : ''}`) };
  },
  verTimers() {
    const ahora = Date.now();
    return {
      temporizadores: timers.lista.map((t) => ({ tipo: t.tipo, etiqueta: t.etiqueta, suena: agenda.cuando(t.fin), falta: minTexto(t.fin - ahora), repite: agenda.describir(t.repetir) || 'no' })),
      pomodoro: timers.enfoque ? { fase: timers.enfoque.fase, ciclo: `${timers.enfoque.ciclo} de ${timers.enfoque.ciclos}`, falta: minTexto(timers.enfoque.fin - ahora) } : null,
    };
  },
  iniciarEnfoque(trabajo, descanso, ciclos) {
    const ahora = Date.now();
    timers.enfoque = { fase: 'trabajo', inicio: ahora, fin: ahora + trabajo * 60000, ciclo: 1, ciclos, trabajo, descanso };
    guardarTimers();
    alarmas.programar('pomodoro', timers.enfoque.fin, '☕ ¡A descansar!', 'Pomodoro');
    cara.expresar('enfocado', 2500);
    w.blip();
    return { ok: true, bloques: ciclos, minutos: trabajo, descanso };
  },
  detenerEnfoque() {
    const habia = !!timers.enfoque;
    timers.enfoque = null;
    alarmas.cancelar('pomodoro');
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
    const lista = items.map((x) => ({ id: x.id, texto: x.texto, fecha: new Date(x.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) }));
    // Post-its con ✕ para borrar tocando.
    w.panelHTML(
      tipo === 'datos' ? `Lo que sé de ti (${lista.length})` : `Tus notas (${lista.length})`,
      lista.length
        ? `<div class="p-grilla">${lista
            .map((x, i) => `<div class="postit" style="--i:${i};--rot:${((i * 37) % 7) - 3}deg"><button class="borrar-postit" data-borrar-nota="${x.id}" aria-label="Borrar">✕</button><p>${w.esc(x.texto)}</p><small>${w.esc(x.fecha)}</small></div>`)
            .join('')}</div>`
        : `<p class="p-vacio">${tipo === 'datos' ? 'Todavía no sé nada de ti.' : 'No tienes notas todavía.'}</p>`,
      (e) => {
        const id = e.target.dataset?.borrarNota;
        if (!id) return;
        const nota = e.target.closest('.postit');
        nota.classList.add('se-va');
        memoria.olvidar(id);
        refrescarInsignias();
        cara.reaccionar('asentir');
        setTimeout(() => app.mostrarNotas(tipo, consulta), 450);
      },
    );
    return { ok: true, en_pantalla: lista.length, items: lista.slice(0, 15).map((x) => x.texto), nota: 'Cada post-it tiene una ✕ para borrarlo tocando.' };
  },
  borrarNota(q, tipo = 'notas') {
    const r = memoria.borrarNota(q, tipo);
    if (r.ok) {
      w.tarjetaVuela('borrado', r.borrada);
      refrescarInsignias();
    }
    return r;
  },
  mostrarHora() {
    w.mostrarReloj();
    return { ok: true, hora: new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) };
  },
  async clima(ciudad, silencioso = false) {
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
    if (!silencioso) w.mostrarClima(info);
    return { ok: true, ...info, nota: 'Ya se muestra en pantalla; resúmelo corto.' };
  },
  // ---------- Tareas ----------
  agregarTarea(texto, prioridad, para) {
    const r = memoria.agregarTarea(texto, prioridad, para);
    if (r.ok) {
      w.tarjetaVuela('tarea', texto, prioridad === 'alta' ? '🔥 prioridad alta' : para || '');
      cara.reaccionar('asentir');
    } else w.tarjetaVuela('bloqueado', r.error);
    refrescarInsignias();
    return r;
  },
  completarTarea(q) {
    const r = memoria.completarTarea(q);
    if (r.ok) {
      w.tarjetaVuela('hecha', r.texto);
      cara.reaccionar('celebrar');
    }
    refrescarInsignias();
    return { ...r, pendientes: memoria.tareasPendientes().length };
  },
  verTareas() {
    const pend = memoria.tareasPendientes();
    const hechas = memoria.tareasHechasHoy();
    const fila = (t, i, hecha) =>
      `<div class="tarea ${hecha ? 'hecha' : ''}" style="--i:${i}"><button class="check" data-tarea="${t.id}" aria-label="Marcar como hecha"></button><span>${w.esc(t.texto)}${t.para ? ` <small class="ayuda">· ${w.esc(t.para)}</small>` : ''}</span><span class="prio ${t.prioridad}">${t.prioridad}</span></div>`;
    w.panelHTML(
      `Tareas (${pend.length} pendientes)`,
      (pend.length ? pend.map((t, i) => fila(t, i, false)).join('') : '<p class="p-vacio">No tienes tareas pendientes. 🎉</p>') +
        (hechas.length ? `<h3 class="ayuda">Hechas hoy</h3>` + hechas.map((t, i) => fila(t, i, true)).join('') : ''),
      (e) => {
        const id = e.target.dataset?.tarea;
        if (id && memoria.buscarTarea(id)) {
          app.completarTarea(id);
          app.verTareas();
        }
      },
    );
    return { ok: true, pendientes: pend.map((t) => `${t.texto} (${t.prioridad})`), hechas_hoy: hechas.length };
  },

  // ---------- Tiempo por proyecto ----------
  empezarTrabajo(proyecto) {
    const r = memoria.empezarTrabajo(proyecto);
    w.tarjetaVuela('trabajo', r.proyecto, r.anterior ? `cerré ${r.anterior}` : '');
    return r;
  },
  terminarTrabajo() {
    const r = memoria.terminarTrabajo();
    if (r.ok) w.tarjetaVuela('hecha', `${r.proyecto}: ${minTexto(r.minutos * 60000)}`);
    return r;
  },
  informeTiempo(periodo = 'hoy') {
    const desde = new Date();
    desde.setHours(0, 0, 0, 0);
    if (periodo === 'semana') desde.setDate(desde.getDate() - 6);
    const filas = memoria.tiempoDesde(desde.getTime());
    const max = Math.max(1, ...filas.map((f) => f.minutos));
    const total = filas.reduce((a, f) => a + f.minutos, 0);
    const hm = (m) => `${Math.floor(m / 60)}h ${m % 60}m`;
    w.panelHTML(
      periodo === 'semana' ? 'Tiempo de la semana' : 'Tiempo de hoy',
      `<div class="bloque"><div class="grande-num">${hm(total)}</div><p class="ayuda">${memoria.pomodorosHoy()} pomodoros hoy · ${memoria.pomodorosSemana()} en la semana</p></div>` +
        `<div class="bloque">${filas.length ? filas.map((f) => `<div class="barra"><span>${w.esc(f.proyecto)}</span><i style="width:${(100 * f.minutos) / max}%"></i><span>${hm(f.minutos)}</span></div>`).join('') : '<p class="ayuda">Aún no hay tiempo registrado. Dime «empiezo con…».</p>'}</div>`,
    );
    return { ok: true, total_minutos: total, proyectos: filas, pomodoros_hoy: memoria.pomodorosHoy() };
  },

  // ---------- Rutinas ----------
  async buenosDias() {
    const hoy = new Date();
    const fin = new Date();
    fin.setHours(23, 59, 59, 999);
    const deHoy = timers.lista.filter((t) => t.fin <= fin.getTime()).sort((a, b) => a.fin - b.fin);
    const pend = memoria.tareasPendientes();
    let clima = null;
    if (ajustes.ciudad) {
      try {
        clima = await app.clima(ajustes.ciudad, true);
      } catch {}
    }
    w.panelHTML(
      'Buenos días ☀️',
      [
        `<div class="bloque" style="--i:0"><div class="grande-num">${hoy.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}</div><p>${mayus(hoy.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>${clima?.ok ? `<p>${Math.round(clima.temperatura)}° en ${w.esc(clima.ciudad)} · ${w.esc(clima.descripcion)} · lluvia ${clima.lluvia ?? 0}%</p>` : ''}</div>`,
        `<div class="bloque" style="--i:1"><h3>Recordatorios de hoy</h3>${deHoy.length ? '<ul>' + deHoy.map((t) => `<li>${agenda.cuando(t.fin).replace('hoy ', '')} · ${w.esc(t.etiqueta || 'Temporizador')}</li>`).join('') + '</ul>' : '<p class="ayuda">Nada programado.</p>'}</div>`,
        `<div class="bloque" style="--i:2"><h3>Tareas (${pend.length})</h3>${pend.length ? '<ul>' + pend.slice(0, 6).map((t) => `<li>${t.prioridad === 'alta' ? '🔥 ' : ''}${w.esc(t.texto)}</li>`).join('') + '</ul>' : '<p class="ayuda">Sin pendientes.</p>'}</div>`,
      ].join(''),
    );
    cara.reaccionar('feliz');
    return { ok: true, clima: clima?.ok ? clima : 'sin ciudad en ajustes', recordatorios_hoy: deHoy.map((t) => `${agenda.cuando(t.fin)} ${t.etiqueta}`), tareas: pend.slice(0, 8).map((t) => `${t.texto} (${t.prioridad})`), nota: 'Ya se ve en pantalla. Saluda con energía, resume en 2 frases y sugiere por cuál tarea empezar.' };
  },
  cierreDelDia() {
    const inicio = new Date();
    inicio.setHours(0, 0, 0, 0);
    const hechas = memoria.tareasHechasHoy();
    const pend = memoria.tareasPendientes();
    const tiempos = memoria.tiempoDesde(inicio.getTime());
    const total = tiempos.reduce((a, f) => a + f.minutos, 0);
    if (memoria.trabajoActual()) memoria.terminarTrabajo();
    w.panelHTML(
      'Cierre del día 🌙',
      [
        `<div class="bloque" style="--i:0"><h3>Trabajaste</h3><div class="grande-num">${Math.floor(total / 60)}h ${total % 60}m</div><p class="ayuda">${memoria.pomodorosHoy()} pomodoros${tiempos.length ? ' · ' + tiempos.map((f) => `${w.esc(f.proyecto)} ${f.minutos}m`).join(' · ') : ''}</p></div>`,
        `<div class="bloque" style="--i:1"><h3>Hiciste (${hechas.length})</h3>${hechas.length ? '<ul>' + hechas.map((t) => `<li>✅ ${w.esc(t.texto)}</li>`).join('') + '</ul>' : '<p class="ayuda">Nada marcado como hecho hoy.</p>'}</div>`,
        `<div class="bloque" style="--i:2"><h3>Queda para mañana (${pend.length})</h3>${pend.length ? '<ul>' + pend.slice(0, 8).map((t) => `<li>${w.esc(t.texto)}</li>`).join('') + '</ul>' : '<p class="ayuda">¡Todo al día!</p>'}</div>`,
      ].join(''),
    );
    cara.reaccionar(hechas.length ? 'celebrar' : 'feliz');
    return { ok: true, minutos_trabajados: total, hechas: hechas.map((t) => t.texto), pendientes: pend.map((t) => t.texto), pomodoros: memoria.pomodorosHoy(), nota: 'Felicítalo por lo hecho, y pregúntale qué hará mañana para agregarlo con agregar_tarea.' };
  },
  pausasActivas(minutos) {
    timers.lista.filter((t) => t.pausa).forEach((t) => alarmas.cancelar(t.id));
    timers.lista = timers.lista.filter((t) => !t.pausa);
    guardarTimers();
    if (!minutos) {
      w.pintarRelojes(timers.lista, app.cancelarTimer);
      return { ok: true, estado: 'apagadas' };
    }
    const r = app.crearRecordatorio({ texto: 'Pausa activa: agua, estírate y descansa la vista', cada_minutos: minutos });
    const t = timers.lista[timers.lista.length - 1];
    if (r.ok && t) {
      t.pausa = true;
      guardarTimers();
    }
    return r;
  },
  async festivos({ pais = 'CO', cantidad = 3 } = {}) {
    const P = String(pais || 'CO').toUpperCase().slice(0, 2);
    const lista = await fetch(`https://date.nager.at/api/v3/NextPublicHolidays/${P}`).then((r) => r.json());
    const prox = lista.slice(0, Math.max(1, Math.min(10, cantidad))).map((f) => {
      const d = new Date(f.date + 'T12:00:00');
      const dias = Math.round((d - new Date().setHours(12, 0, 0, 0)) / 86400000);
      return { nombre: f.localName, fecha: d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }), faltan_dias: dias, puente: [1, 5].includes(d.getDay()) };
    });
    w.panelHTML(
      'Próximos festivos 🎉',
      prox.map((f, i) => `<div class="bloque" style="--i:${i}"><h3>${f.faltan_dias === 0 ? 'Hoy' : f.faltan_dias === 1 ? 'Mañana' : `En ${f.faltan_dias} días`}${f.puente ? ' · puente 🏖️' : ''}</h3><p><b>${w.esc(mayus(f.fecha))}</b> — ${w.esc(f.nombre)}</p></div>`).join(''),
    );
    return { ok: true, festivos: prox };
  },
  async tasaCambio({ cantidad = 1, de, a }) {
    const D = String(de || '').toUpperCase().slice(0, 3);
    const A = String(a || '').toUpperCase().slice(0, 3);
    const j = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(D)}`).then((r) => r.json());
    const tasa = j?.rates?.[A];
    if (!tasa) return { ok: false, error: 'No encontré esa moneda.' };
    const total = Number(cantidad) * tasa;
    const fmt = (n, m) => n.toLocaleString('es-CO', { style: 'currency', currency: m, maximumFractionDigits: 2 });
    w.mostrarGrande?.(`<div class="g-fecha">${fmt(Number(cantidad), D)} =</div><div class="g-hora" style="font-size:clamp(40px,8vw,90px)">${fmt(total, A)}</div><div class="g-detalle">Tasa del día · ${new Date(j.time_last_update_unix * 1000).toLocaleDateString('es-CO')}</div>`);
    return { ok: true, resultado: fmt(total, A), tasa };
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
    if (e.fase === 'trabajo') memoria.sumarPomodoro();
    if (e.fase === 'trabajo' && e.ciclo < e.ciclos) {
      Object.assign(e, { fase: 'descanso', inicio: ahora, fin: ahora + e.descanso * 60000 });
      avisoDeTroco(`Terminó el bloque ${e.ciclo} de enfoque. Dile corto que descanse ${e.descanso} minutos y pregúntale cómo le fue.`, '☕ ¡A descansar!', `Bloque ${e.ciclo} de ${e.ciclos} listo · ${e.descanso} min de descanso`);
    } else if (e.fase === 'descanso') {
      Object.assign(e, { fase: 'trabajo', inicio: ahora, fin: ahora + e.trabajo * 60000, ciclo: e.ciclo + 1 });
      avisoDeTroco(`Terminó el descanso. Arranca el bloque ${e.ciclo} de ${e.ciclos}. Anímalo corto.`, '🍅 ¡De vuelta al enfoque!', `Bloque ${e.ciclo} de ${e.ciclos}`);
    } else {
      timers.enfoque = null;
      avisoDeTroco(`Terminó todo el pomodoro (${e.ciclos} bloques). Felicítalo con entusiasmo y corto.`, '🎉 ¡Pomodoro completo!', `${e.ciclos} bloques de ${e.trabajo} min`);
      setTimeout(() => cara.expresar('feliz', 5000), 2600);
    }
    guardarTimers();
    if (timers.enfoque) alarmas.programar('pomodoro', timers.enfoque.fin, timers.enfoque.fase === 'trabajo' ? '☕ ¡A descansar!' : '🍅 ¡De vuelta al enfoque!', 'Pomodoro');
  }
  w.pintarPomodoro(timers.enfoque, () => {
    app.detenerEnfoque();
    w.pintarPomodoro(null);
  });

  // Temporizadores y recordatorios.
  const vencidos = timers.lista.filter((t) => t.fin <= ahora);
  if (vencidos.length) {
    for (const t of vencidos) {
      // Si la app estaba cerrada, Android ya avisó con notificación: no se repite la alarma tarde.
      const tarde = alarmas.disponible() && ahora - t.fin > 90000;
      if (t.repetir) {
        t.inicio = ahora;
        t.fin = agenda.siguiente(t.repetir, ahora);
        t.cuando = agenda.cuando(t.fin);
        alarmaSistema(t);
      } else timers.lista = timers.lista.filter((x) => x !== t);
      if (tarde) continue;
      if (t.tipo === 'recordatorio') avisoDeTroco(`Recuérdale ahora: ${t.etiqueta}`, t.pausa ? '🧘 Pausa activa' : '🔔 Recordatorio', t.etiqueta);
      else avisoDeTroco(`Sonó el temporizador${t.etiqueta ? ' de ' + t.etiqueta : ''}. Avísale corto.`, '⏰ ¡Tiempo!', t.etiqueta);
    }
    guardarTimers();
  }
  w.pintarTrabajo(memoria.trabajoActual(), () => app.terminarTrabajo());
  w.pintarRelojes(timers.lista, app.cancelarTimer);
  const nRec = timers.lista.filter((t) => t.tipo === 'recordatorio').length;
  if (nRec !== refrescarInsignias.nRec) {
    refrescarInsignias.nRec = nRec;
    refrescarInsignias();
  }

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
      '- Para acompañar emociones fuertes puedes usar poner_cara.\n' +
      '- Trabajo o diligencias que necesiten el computador (MAIA y Mi Semana, Jira, Figma, Gmail del trabajo, investigar a fondo en internet, revisar o llenar páginas, redactar documentos, organizar o planear su trabajo) → encargar_al_mac con la instrucción completa y clara. Hazlo de una, sin preguntar.',
    'Pomodoro / modo enfoque / concentrarse: llama modo_enfoque DE UNA (25 min, 5 de descanso, 4 bloques si no dice otra cosa) y DESPUÉS pregúntale en qué va a trabajar (si responde, usa empezar_trabajo). Nunca preguntes antes de arrancarlo.',
    'Recordatorios: si dice qué y cuándo, créalo de una. Si no dijo si se repite, créalo una vez y pregunta si quiere que se repita. Si falta qué o cuándo, pregunta solo eso.',
    'Si una herramienta devuelve ok:false, dile a Cristian que NO se pudo y por qué (nunca digas que quedó listo). ' +
      'Para varias horas en un recordatorio usa "horas" (ej. pastilla 8 am y 8 pm todos los días → dias ["todos"], horas ["08:00","20:00"]).',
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
      if (texto) cara.atento();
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
  const falta = ajustes.motor === 'claude' ? !localStorage.getItem('troco.clave.claude') : gratis ? !localStorage.getItem('troco.clave.groq') : !clave();
  if (falta) {
    toast(ajustes.motor === 'claude' ? 'Primero pon tu clave de Claude en ⚙' : gratis ? 'Primero pon tu clave gratis de Groq en ⚙' : 'Primero pon tu clave de Gemini en ⚙');
    abrirAjustes();
    return;
  }
  conectando = true;
  $('#pista').hidden = true;
  cara.despertar();
  cara.setEstado('pensando');
  trabajando('');
  $('#pista').textContent = 'Despertando…';
  document.documentElement.requestFullscreen?.().catch(() => {});
  try {
    let modelo = null;
    if (!gratis) {
      const lista = await modelos();
      modelo = ajustes.modelo === 'auto' ? elegirModeloVoz(lista) : ajustes.modelo;
      if (!modelo) throw new Error('Tu clave no tiene acceso a ningún modelo de voz en vivo de Gemini.');
    }
    const acciones = crearAcciones(permisosEfectivos(), app);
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
      nuevoTurno: acciones.nuevoTurno,
      atajo,
      escucharEncima: ajustes.interrumpirConVoz !== false,
      on: {
        estado: (e) => sesion === s && cara.setEstado(e),
        tuTexto: (t) => {
          cara.atento();
          subtitulo('tu', t);
          anotar('Cristian', t);
        },
        suTexto: (t) => {
          subtitulo('el', t);
          reaccionarATexto(t);
          anotar(ajustes.nombre, t);
        },
        aviso: (m) => toast(m),
        trabajando,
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
    trabajando(null);
    $('#mic').hidden = false;
    pintarPista();
    pedirPantallaEncendida();
    if (textoInicial) {
      // "Hola Troco, pon un timer…": lo hace de una.
      subtitulo('tu', textoInicial);
      anotar('Cristian', textoInicial);
      s.ultimaActividad = Date.now();
      s.avisar(textoInicial);
    } else if (!window.__pruebas && localStorage.getItem('troco.saludoDia') !== new Date().toDateString() && new Date().getHours() < 12) {
      // Primera conversación de la mañana: saluda y ofrece el resumen del día.
      localStorage.setItem('troco.saludoDia', new Date().toDateString());
      s.ultimaActividad = Date.now();
      s.avisar(AVISO + 'Es la primera vez que hablan hoy. Salúdalo con energía en una frase y pregúntale si quiere el resumen del día.');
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
  const repetido = quien !== 'Cristian' && Date.now() < yaEnChat.hasta && t.trim() && yaEnChat.texto.includes(sinTildeA(t.trim()));
  if (!repetido) chat.anexar(quien === 'Cristian' ? 'tu' : 'troco', t);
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

// El fondo llueve si llueve en tu ciudad (se revisa cada 30 min).
async function revisarClimaFondo() {
  if (!ajustes.ciudad) return;
  try {
    const c = await app.clima(ajustes.ciudad, true);
    const llueve = c.ok && ((c.codigo >= 51 && c.codigo <= 67) || (c.codigo >= 80 && c.codigo <= 99));
    ambiente.clima(llueve);
  } catch {}
}
setTimeout(revisarClimaFondo, 4000);
setInterval(revisarClimaFondo, 30 * 60000);

// Tu dedo: si lo arrastras, Troco lo sigue con los ojos; si lo dejas presionado, cosquillas.
{
  const esc = $('#escena');
  let presionado = null;
  let cosquillas = false;
  const mirar = (e) => {
    const r = $('#cara').getBoundingClientRect();
    cara.mirarHacia((e.clientX - (r.left + r.width / 2)) / (r.width / 2), (e.clientY - (r.top + r.height * 0.45)) / (r.height / 2), 1200);
  };
  esc.addEventListener('pointerdown', (e) => {
    cara.atento();
    cosquillas = false;
    presionado = setTimeout(() => {
      cosquillas = true;
      cara.reaccionar('risa');
      w.blip();
    }, 700);
  });
  esc.addEventListener('pointermove', (e) => {
    if (e.buttons || e.pointerType === 'mouse') mirar(e);
    if (e.buttons && presionado) {
      clearTimeout(presionado);
      presionado = null;
    }
  });
  const soltar = () => {
    clearTimeout(presionado);
    presionado = null;
  };
  esc.addEventListener('pointerup', soltar);
  esc.addEventListener('pointercancel', soltar);
  // Si fueron cosquillas, el toque no despierta/duerme.
  esc.addEventListener('click', (e) => cosquillas && (e.stopImmediatePropagation(), (cosquillas = false)), true);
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
  pintarMusica();
  pintarConexiones();
  $('#macDireccion').value = mac.config().direccion || '';
  $('#macCodigo').value = mac.config().codigo || '';
  $('#macEstado').textContent = mac.vivo ? '✔ Conectado' : mac.configurado() ? 'Sin conexión ahora' : '';
  $('#vista').value = ajustes.vista === 'cara' ? 'cara' : 'casa';
  $('#ambienteSel').innerHTML = Object.entries(ambiente.AMBIENTES).map(([k, v]) => `<option value="${k}" ${k === (ajustes.ambiente || 'auto') ? 'selected' : ''}>${v}</option>`).join('');
  $('#motor').value = ajustes.motor;
  $('#claveClaude').value = localStorage.getItem('troco.clave.claude') || '';
  $('#modeloClaude').innerHTML = MODELOS_CLAUDE.map((m) => `<option value="${m.id}" ${m.id === ajustes.modeloClaude ? 'selected' : ''}>${m.nombre}</option>`).join('');
  $('#tgToken').value = telegram.config().token || '';
  $('#tgAlertas').checked = telegram.config().alertas !== false;
  $('#notionToken').value = notion.config().token || '';
  $('#notionPagina').value = notion.config().pagina || '';
  $('#respaldoDiario').checked = !!ajustes.respaldoDiario;
  $('#pedidosTelegram').checked = !!ajustes.pedidosTelegram;
  $('#interrumpirConVoz').checked = ajustes.interrumpirConVoz !== false;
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
  localStorage.setItem('troco.clave.claude', $('#claveClaude').value.trim());
  if ($('#notionToken').value.trim()) notion.guardar($('#notionToken').value, $('#notionPagina').value);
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
    ambiente: $('#ambienteSel').value,
    vista: $('#vista').value,
    modeloClaude: $('#modeloClaude').value,
    respaldoDiario: $('#respaldoDiario').checked,
    pedidosTelegram: $('#pedidosTelegram').checked,
    interrumpirConVoz: $('#interrumpirConVoz').checked,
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
  const vistaAntes = cara instanceof Casa ? 'casa' : 'cara';
  localStorage.setItem(KEY_AJUSTES, JSON.stringify(ajustes));
  if (ajustes.vista !== vistaAntes) return location.reload();
  cara.setColor(ajustes.colorOjos);
  ambiente.elegir(ajustes.vista === 'cara' ? ajustes.ambiente : 'ninguno');
  document.title = ajustes.nombre;
  toast('Guardado ✔');
  prepararOido();
  escucharSiempre();
  escucharTelegram();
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
  const m = $('#motor').value;
  document.querySelectorAll('.solo-gemini').forEach((e) => (e.hidden = m !== 'gemini'));
  document.querySelectorAll('.solo-gratis').forEach((e) => (e.hidden = m !== 'gratis'));
  document.querySelectorAll('.solo-claude').forEach((e) => (e.hidden = m !== 'claude'));
  document.querySelectorAll('.voz-sistema').forEach((e) => (e.hidden = m === 'gemini'));
}
$('#motor').addEventListener('change', mostrarMotor);

// ---------- Ajustes de conexiones ----------
// ---------- Mac (trabajo) ----------
$('#macProbar').addEventListener('click', async () => {
  const out = $('#macEstado');
  // Solo la dirección (sin código): se empareja con "Permitir" en el Mac.
  if (!$('#macCodigo').value.trim()) {
    out.textContent = 'Conectando… toca «Permitir» en el aviso del Mac.';
    const ok = await mac.autoconectar({ insistir: true, direccion: $('#macDireccion').value.trim() });
    out.textContent = ok ? '✔ Conectado' : 'No respondió el Mac en esa dirección.';
    return;
  }
  mac.guardar($('#macDireccion').value, $('#macCodigo').value);
  out.textContent = 'Buscando el Mac…';
  try {
    const r = await mac.salud();
    out.textContent = `✔ Conectado con ${r.nombre || 'el Mac'}.`;
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
});

// ---------- Música: permisos ----------
function pintarMusica() {
  pintarSpotify();
  const N = window.TrocoNativo;
  const est = $('#musicaEstado');
  if (!N?.accesoMusica) {
    est.textContent = 'Disponible en la app de Android (versión 5 o más nueva).';
    return;
  }
  est.innerHTML = `${N.permisoVolver?.() ? '✅' : '❌'} Volver a Troco después de Spotify`;
}
mac.alAviso = (t) => toast(t, 9000);
// Llaves de la casa inteligente: las trae de la Mac una sola vez.
async function traerCasa() {
  if (casa.configurado() || !mac.configurado()) return;
  try {
    casa.guardar(await mac.casa());
  } catch {}
}
setTimeout(traerCasa, 8000);
// Correo importante que vio el vigilante en la Mac: se dice tal cual, se muestra y, si trae fecha, queda de recordatorio.
mac.alCorreo = (a) => {
  w.alarma('📧 ' + a.de, a.asunto);
  cara.expresar('sorprendido', 2500);
  if (telegram.configurado()) telegram.enviar(`📧 ${a.decir}`).catch(() => {});
  let extra = '';
  if (a.recordatorio) {
    const ya = timers.lista.some((t) => t.etiqueta === a.recordatorio.texto.slice(0, 80));
    const r = ya ? { ok: false } : app.crearRecordatorio({ texto: a.recordatorio.texto, fecha: a.recordatorio.fecha, hora: a.recordatorio.hora || '09:00' });
    if (r.ok) extra = ` Te dejé un recordatorio para ${r.suena}.`;
  }
  hablarAhora(a.decir + extra);
};

// ---------- Chat (💬): historial de lo que hablan y de lo que hace la Mac; también se le puede escribir ----------
function pintarChat() {
  if ($('#chat').hidden) return;
  const hora = (t) => new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  const ESTADO = { trabajando: '⏳ La Mac está en eso…', listo: '✅ La Mac terminó', error: '❌ No se pudo' };
  const html = chat.lista
    .slice(-80)
    .map((m) =>
      m.tipo === 'encargo'
        ? `<div class="m mac"><div class="estado">💻 ${ESTADO[m.estado] || ''}</div><div>${w.esc(m.texto)}</div>${
            m.pasos?.length ? `<ol>${m.pasos.slice(-4).map((p) => `<li>${w.esc(p)}</li>`).join('')}</ol>` : ''
          }${m.respuesta ? `<div class="resp">${w.esc(m.respuesta)}</div>` : ''}${
            m.acciones?.length ? `<ol class="ac-lista">${m.acciones.map((a, i) => `<li class="ac-fila ac-${w.esc(a.prioridad || 'media')}" style="--i:${i}"><span class="ac-punto"></span><div class="ac-cuerpo"><div class="ac-linea">${a.ticket ? `<span class="ac-ticket">${w.esc(a.ticket)}</span>` : ''}<span class="ac-hacer">${w.esc(a.hacer)}</span></div>${a.como ? `<div class="ac-como">→ ${w.esc(a.como)}</div>` : ''}</div></li>`).join('')}</ol>` : ''
          }${m.detalle ? `<pre>${w.esc(m.detalle)}</pre>` : ''}<small>${hora(m.cuando)}</small></div>`
        : `<div class="m ${m.quien}">${w.esc(m.texto)}<small>${m.quien === 'tu' ? 'Tú' : ajustes.nombre} · ${hora(m.cuando)}</small></div>`,
    )
    .join('');
  const l = $('#chatLista');
  const abajo = l.scrollHeight - l.scrollTop - l.clientHeight < 80;
  l.innerHTML = html || '<p class="vacio">Aquí queda todo lo que hablas con Troco y lo que hace la Mac.</p>';
  if (abajo) l.scrollTop = l.scrollHeight;
}
chat.alCambiar = pintarChat;
$('#ins-chat').addEventListener('click', (e) => {
  e.stopPropagation();
  $('#chat').hidden = false;
  pintarChat();
  $('#chatLista').scrollTop = $('#chatLista').scrollHeight;
});
$('#chatCerrar').addEventListener('click', () => ($('#chat').hidden = true));
$('#chat').addEventListener('click', (e) => e.stopPropagation());
$('#chat').addEventListener('pointerdown', (e) => e.stopPropagation());
$('#chatForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const t = $('#chatTexto').value.trim();
  if (!t) return;
  $('#chatTexto').value = '';
  await pedidoEscrito(t);
});
$('#macBuscar').addEventListener('click', async () => {
  $('#macEstado').textContent = 'Buscando el Mac en la Wi-Fi…';
  const ok = await mac.autoconectar({ insistir: true });
  $('#macEstado').textContent = ok ? '✔ Conectado' : 'No lo encontré. ¿El Mac está prendido, en la misma Wi-Fi y con Troco instalado?';
  if (ok) {
    $('#macDireccion').value = mac.config().direccion || '';
    $('#macCodigo').value = mac.config().codigo || '';
  }
});

// ---------- Spotify (cuenta conectada) ----------
function pintarSpotify() {
  $('#spotifyRedireccion').value = SPOTIFY_REDIRECCION;
  if (!$('#spotifyId').value) $('#spotifyId').value = spotify.clientId;
  $('#spotifyEstado').textContent = spotify.conectado() ? '✅ Conectado: Troco busca la canción y le da play solo.' : '⚪ Sin conectar.';
}
$('#spotifyCopiar').addEventListener('click', async () => {
  const i = $('#spotifyRedireccion');
  i.select();
  try {
    await navigator.clipboard.writeText(i.value);
  } catch {
    document.execCommand?.('copy');
  }
  $('#spotifyCopiar').textContent = 'Copiada ✔';
});
$('#spotifyConectar').addEventListener('click', async () => {
  try {
    await spotify.conectar($('#spotifyId').value);
    $('#spotifyEstado').textContent = 'Se abrió Spotify: acepta y toca «Volver a Troco».';
  } catch (e) {
    $('#spotifyEstado').textContent = '✖ ' + e.message;
  }
});
$('#spotifyProbar').addEventListener('click', async () => {
  $('#spotifyEstado').textContent = 'Poniendo música…';
  const r = await app.musica({ accion: 'reproducir', que: '' });
  $('#spotifyEstado').textContent = r?.ok ? `✔ ${r.sonando ? 'Sonando: ' + r.sonando : 'Listo'}` : '✖ ' + (r?.error || 'No se pudo');
});
async function recibirSpotify(enlace) {
  try {
    await spotify.recibir(enlace);
    toast('🎵 Spotify conectado ✔ Ya le puedo dar play yo mismo.', 6000);
    cara.reaccionar('celebrar');
    const pend = localStorage.getItem('troco.spotify.pendiente');
    localStorage.removeItem('troco.spotify.pendiente');
    if (pend) setTimeout(() => app.musica(JSON.parse(pend)), 1500);
  } catch (e) {
    toast('Spotify: ' + e.message, 9000);
  }
  if ($('#ajustes').open) pintarMusica();
}
{
  const ant = window.__trocoNativo;
  window.__trocoNativo = (e) => (e?.tipo === 'spotify' ? recibirSpotify(e.dato) : ant?.(e));
  const pendiente = window.TrocoNativo?.spotifyPendiente?.() || localStorage.getItem('troco.spotify.enlace');
  localStorage.removeItem('troco.spotify.enlace');
  if (pendiente) recibirSpotify(pendiente);
}

// ---------- Resumen de conexiones (⚙ arriba) ----------
function pintarConexiones() {
  const g = (k) => localStorage.getItem(k);
  const filas = [
    ['🧠', 'Cerebro (Groq)', !!g('troco.clave.groq'), 'gratis', '#claveGroq'],
    ['✳️', 'Claude', !!g('troco.clave.claude'), 'opcional, de pago', '#motor'],
    ['🎵', 'Spotify', spotify.conectado(), spotify.conectado() ? 'da play solo' : 'conéctalo para que dé play', '#seccionMusica'],
    ['✉️', 'Google (Gmail, Calendar, Drive)', google.conectado(), google.disponible() ? '' : 'solo en la app', '#googleConectar'],
    ['📨', 'Telegram', telegram.configurado(), 'avisos al celular', '#tgToken'],
    ['📓', 'Notion', notion.configurado(), '', '#notionToken'],
    ['💻', 'Mac (Claude Code)', !!mac.vivo, mac.configurado() ? (mac.vivo ? 'conectado' : 'sin conexión ahora') : 'Jira, MAIA, Figma', '#macDireccion'],
  ];
  $('#conexiones').innerHTML = filas
    .map(([ic, n, ok, nota, ir]) => `<li data-ir="${ir}">${ok ? '✅' : '⚪'} ${ic} ${n}${nota ? `<small>${nota}</small>` : ''}</li>`)
    .join('');
}
$('#conexiones').addEventListener('click', (e) => {
  const li = e.target.closest('[data-ir]');
  if (li) $(li.dataset.ir)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

$('#musicaVolver').addEventListener('click', () => window.TrocoNativo?.pedirPermisoVolver?.());
document.addEventListener('visibilitychange', () => !document.hidden && $('#ajustes').open && pintarMusica());

$('#probarClaude').addEventListener('click', async () => {
  const out = $('#resultadoClaude');
  out.textContent = 'Probando…';
  try {
    await probarClaude($('#claveClaude').value.trim(), $('#modeloClaude').value);
    out.textContent = '✔ Funciona. Recuerda tocar Guardar.';
  } catch (e) {
    out.textContent = '✖ ' + (e.status === 401 ? 'Clave no válida.' : e.message);
  }
});
$('#tgConectar').addEventListener('click', async () => {
  const out = $('#tgEstado');
  const token = $('#tgToken').value.trim();
  out.textContent = 'Buscando tu chat…';
  try {
    const { chat, nombre } = await telegram.detectarChat(token);
    telegram.guardar(token, chat, $('#tgAlertas').checked);
    const r = await telegram.enviar(`👋 Hola${nombre ? ' ' + nombre : ''}, soy ${ajustes.nombre}. Desde ahora te aviso por aquí.`);
    out.textContent = r.ok ? '✔ Conectado. Te llegó un mensaje de prueba a Telegram.' : '✖ ' + r.error;
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
});
$('#tgAlertas').addEventListener('change', () => {
  const c = telegram.config();
  if (c.token) telegram.guardar(c.token, c.chat, $('#tgAlertas').checked);
});
$('#notionProbar').addEventListener('click', async () => {
  const out = $('#notionEstado');
  notion.guardar($('#notionToken').value, $('#notionPagina').value);
  out.textContent = 'Probando…';
  try {
    await notion.guardarNota(`${ajustes.nombre} ya está conectado a tu Notion 🎉`);
    out.textContent = '✔ Funciona. Mira tu página «Troco» en Notion.';
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
});
$('#googleConectar').addEventListener('click', async () => {
  const out = $('#googleEstado');
  out.textContent = 'Abriendo Google…';
  try {
    await google.token();
    out.textContent = 'Conectado. Revisando Gmail, Calendar y Drive…';
    await pintarPruebaGoogle();
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
});
$('#googleProbar').addEventListener('click', () => pintarPruebaGoogle());
async function pintarPruebaGoogle() {
  const out = $('#googleEstado');
  out.textContent = 'Revisando…';
  try {
    const r = await google.probar();
    out.innerHTML = r
      .map((x) => (x.ok ? `✅ ${x.nombre}` : `❌ ${x.nombre}: ${w.esc(x.error)}${x.activar ? ` <a class="boton" href="${w.esc(x.activar)}" target="_blank" rel="noopener">Activar</a>` : ''}`))
      .join('<br>');
    if (r.every((x) => x.ok)) out.innerHTML += '<br>Todo listo: pregúntame «¿tengo correos nuevos?».';
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
}
$('#driveRespaldar').addEventListener('click', async () => {
  const out = $('#googleEstado');
  out.textContent = 'Guardando en Drive…';
  try {
    await google.respaldar(memoria.exportar());
    out.textContent = '✔ Copia guardada en Drive: «Troco - memoria.json».';
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
});
$('#driveRestaurar').addEventListener('click', async () => {
  const out = $('#googleEstado');
  if (!confirm('¿Reemplazar la memoria de esta tablet con la copia de Drive?')) return;
  try {
    memoria.importar(await google.restaurar());
    pintarMemoria();
    out.textContent = '✔ Memoria restaurada desde Drive.';
  } catch (e) {
    out.textContent = '✖ ' + e.message;
  }
});

// Copia diaria en Drive (si está activada y conectada).
setTimeout(async () => {
  const ultimo = +localStorage.getItem('troco.drive.ultimo') || 0;
  if (ajustes.respaldoDiario && google.conectado() && google.disponible() && Date.now() - ultimo > 20 * 3600000) {
    try {
      await google.respaldar(memoria.exportar());
    } catch {}
  }
}, 15000);
// ---------- ¿Hay versión nueva de la app de Android? ----------
setTimeout(async () => {
  const N = window.TrocoNativo;
  if (!N?.version) return;
  try {
    const v = await fetch('version.json', { cache: 'no-store' }).then((r) => r.json());
    if (v.apk > N.version()) {
      const b = document.createElement('button');
      b.id = 'actualizar';
      b.textContent = '⬆️ Hay una versión nueva de Troco · Instalar';
      b.onclick = (e) => {
        e.stopPropagation();
        if (N.abrirEnNavegador) N.abrirEnNavegador(new URL(v.archivo || 'troco.apk', location.href).href);
        else toast('Abre cristianesc02.github.io/Prueba/troco.apk en Chrome para actualizar', 9000);
      };
      document.body.appendChild(b);
    }
  } catch {}
}, 5000);

// ---------- Pedidos por Telegram: Cristian le escribe al bot y Troco lo hace ----------

// Pedidos escritos (Telegram o el chat 💬): misma lógica que la voz, con las herramientas.
let historialEscrito = [];
async function resolverEscrito(texto, via) {
  texto = corregirMaia(texto);
  trabajando('');
  const acciones = crearAcciones(permisosEfectivos(), app);
  const tools = aOpenAI(accionesPara([texto, ...historialEscrito.filter((m) => m.role === 'user').slice(-1).map((m) => m.content)], acciones.declaraciones));
  const sistema =
    instrucciones() +
    (via === 'telegram'
      ? '\n\nEste mensaje llegó por Telegram (Cristian te escribe desde el celular). Haz lo que pide con tus herramientas y responde por escrito, corto, puedes usar emojis.'
      : '\n\nEste mensaje lo escribió Cristian en el chat de la tablet. Haz lo que pide con tus herramientas y responde por escrito, corto.');
  const rapido = await atajo(texto);
  if (rapido) {
    trabajando(null);
    return '✅ ' + rapido.decir;
  }
  historialEscrito.push({ role: 'user', content: texto });
  historialEscrito = historialEscrito.slice(-16);
  while (historialEscrito.length && historialEscrito[0].role !== 'user') historialEscrito.shift();
  let respuesta = '';
  try {
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      const msg = await pedirLLM([{ role: 'system', content: sistema }, ...historialEscrito], tools);
      if (msg.tool_calls?.length) {
        historialEscrito.push({ role: 'assistant', content: msg.content || null, tool_calls: msg.tool_calls, _claude: msg._claude });
        for (const tc of msg.tool_calls) {
          let args = {};
          try {
            args = JSON.parse(tc.function.arguments || '{}');
          } catch {}
          trabajando(tc.function.name);
          let r;
          try {
            r = await acciones.ejecutar(tc.function.name, args);
          } catch (e) {
            r = { ok: false, error: String(e.message || e) };
          }
          historialEscrito.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(r) });
        }
        continue;
      }
      respuesta = (msg.content || '').trim();
      historialEscrito.push({ role: 'assistant', content: respuesta, _claude: msg._claude });
      break;
    }
  } catch (e) {
    respuesta = '⚠️ ' + e.message;
  }
  trabajando(null);
  return respuesta || 'Listo ✅';
}
async function responderTelegram(texto) {
  toast('📨 Telegram: ' + texto.slice(0, 80), 5000);
  cara.reaccionar('asentir');
  chat.agregar('tu', '📨 ' + texto);
  const r = await resolverEscrito(texto, 'telegram');
  chat.agregar('troco', r);
  await telegram.enviar(r);
}
async function pedidoEscrito(texto) {
  chat.agregar('tu', texto);
  cara.reaccionar('asentir');
  chat.agregar('troco', await resolverEscrito(texto, 'chat'));
}
let telegramActivo = false;
function escucharTelegram() {
  if (telegramActivo || !telegram.configurado() || ajustes.motor === 'gemini' || !ajustes.pedidosTelegram) return;
  telegramActivo = true;
  telegram.escuchar(responderTelegram, () => telegram.configurado() && ajustes.pedidosTelegram).finally(() => (telegramActivo = false));
}
setTimeout(escucharTelegram, 3000);

// La app de Android necesita saber de Telegram para avisar con Troco cerrado.
{
  const c = telegram.config();
  if (c.token && c.chat) telegram.guardar(c.token, c.chat, c.alertas !== false);
}


// Primera vez: una pista.
if (!localStorage.getItem('troco.clave.groq') && !clave()) setTimeout(() => toast('Hola 👋 Toca ⚙ arriba a la derecha y pon tu clave gratis de Groq', 8000), 600);

// Instalable y abre sin internet (la conversación sí necesita internet).
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

prepararOido();
escucharSiempre();
