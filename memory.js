// Memoria de Troco. Vive solo en la tablet (almacenamiento del navegador).
// Datos sobre ti, notas, resúmenes de conversaciones, tareas, tiempo por proyecto y estadísticas.
const KEY = 'troco.memoria.v1';

const vacia = () => ({ datos: [], notas: [], resumenes: [], tareas: [], tiempos: [], pomodoros: {} });
const hoyClave = (t = Date.now()) => new Date(t).toLocaleDateString('sv'); // AAAA-MM-DD

function cargar() {
  try {
    return { ...vacia(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return vacia();
  }
}

let mem = cargar();
const guardar = () => localStorage.setItem(KEY, JSON.stringify(mem));
const nuevoId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

// Pide al navegador que no borre estos datos aunque falte espacio.
navigator.storage?.persist?.().catch(() => {});

// ---- Filtro de datos sensibles (en código, no en el prompt) ----
function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = +digits[digits.length - 1 - i];
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

export function esSensible(texto) {
  const t = String(texto);
  if (/AIza[0-9A-Za-z_\-]{30,}|sk-[A-Za-z0-9_\-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abp]-/.test(t)) return 'una clave de API';
  if (/\b(contraseñ|password|passwd|pin\b|clave (del|de la|de mi|es)|c[oó]digo de seguridad|cvv)/i.test(t)) return 'una contraseña o clave';
  for (const m of t.match(/(?:\d[ -]?){13,19}/g) || []) {
    const d = m.replace(/\D/g, '');
    if (d.length >= 13 && luhn(d)) return 'un número de tarjeta';
  }
  return null;
}

// Quita los "......" y signos sueltos que a veces mete el reconocimiento de voz o el modelo.
function limpiar(t) {
  return String(t || '')
    .replace(/[.…·•]{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.;:!?¿¡-]+|[\s,;:-]+$/g, '')
    .trim();
}

// ---- API ----
export const memoria = {
  todo: () => mem,

  recordarDato(texto) {
    const motivo = esSensible(texto);
    if (motivo) return { ok: false, error: `No guardo ${motivo}.` };
    const dato = { id: nuevoId('d'), texto: String(texto).trim(), fecha: Date.now() };
    mem.datos.push(dato);
    guardar();
    return { ok: true, id: dato.id };
  },

  guardarNota(texto, etiqueta = '') {
    texto = limpiar(texto);
    if (texto.length < 2) return { ok: false, error: 'La nota quedó vacía.' };
    const motivo = esSensible(texto);
    if (motivo) return { ok: false, error: `No guardo ${motivo}.` };
    const igual = mem.notas.find((n) => n.texto.toLowerCase() === texto.toLowerCase() && Date.now() - n.fecha < 10 * 60000);
    if (igual) return { ok: true, id: igual.id, nota: 'Esa nota ya estaba guardada.' };
    const nota = { id: nuevoId('n'), texto: String(texto).trim(), etiqueta, fecha: Date.now() };
    mem.notas.push(nota);
    guardar();
    return { ok: true, id: nota.id };
  },

  buscar(consulta) {
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const palabras = norm(String(consulta)).split(/\W+/).filter((w) => w.length > 2);
    const puntaje = (x) => palabras.reduce((p, w) => p + (norm(x.texto + ' ' + (x.etiqueta || '')).includes(w) ? 1 : 0), 0);
    return [...mem.notas, ...mem.datos]
      .map((x) => ({ x, p: puntaje(x) }))
      .filter((r) => r.p > 0 || palabras.length === 0)
      .sort((a, b) => b.p - a.p || b.x.fecha - a.x.fecha)
      .slice(0, 8)
      .map(({ x }) => ({ id: x.id, texto: x.texto, fecha: new Date(x.fecha).toLocaleDateString('es-CO') }));
  },

  // ---------- Tareas ----------
  agregarTarea(texto, prioridad = 'media', para = '') {
    texto = limpiar(texto);
    if (texto.length < 2) return { ok: false, error: 'La tarea quedó vacía.' };
    const igual = mem.tareas.find((t) => !t.hecha && t.texto.toLowerCase() === texto.toLowerCase());
    if (igual) return { ok: true, id: igual.id, nota: 'Esa tarea ya estaba en la lista.' };
    const motivo = esSensible(texto);
    if (motivo) return { ok: false, error: `No guardo ${motivo}.` };
    const t = { id: nuevoId('t'), texto: String(texto).trim(), prioridad: ['alta', 'media', 'baja'].includes(prioridad) ? prioridad : 'media', para, hecha: false, fecha: Date.now() };
    mem.tareas.push(t);
    guardar();
    return { ok: true, id: t.id };
  },
  buscarTarea(q) {
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const pend = mem.tareas.filter((t) => !t.hecha);
    return pend.find((t) => t.id === q) || pend.find((t) => norm(t.texto).includes(norm(String(q)))) || null;
  },
  completarTarea(q) {
    const t = memoria.buscarTarea(q);
    if (!t) return { ok: false, error: 'No encontré esa tarea pendiente.' };
    t.hecha = true;
    t.hechaEn = Date.now();
    guardar();
    return { ok: true, id: t.id, texto: t.texto };
  },
  tareasPendientes() {
    const orden = { alta: 0, media: 1, baja: 2 };
    return mem.tareas.filter((t) => !t.hecha).sort((a, b) => orden[a.prioridad] - orden[b.prioridad] || a.fecha - b.fecha);
  },
  tareasHechasHoy() {
    return mem.tareas.filter((t) => t.hecha && hoyClave(t.hechaEn) === hoyClave());
  },

  // ---------- Tiempo por proyecto ----------
  trabajoActual: () => mem.tiempos.find((x) => !x.fin) || null,
  empezarTrabajo(proyecto) {
    const actual = memoria.trabajoActual();
    if (actual) actual.fin = Date.now();
    const x = { id: nuevoId('w'), proyecto: String(proyecto || 'General').trim(), inicio: Date.now(), fin: null };
    mem.tiempos.push(x);
    mem.tiempos = mem.tiempos.slice(-2000);
    guardar();
    return { ok: true, proyecto: x.proyecto, anterior: actual?.proyecto || null };
  },
  terminarTrabajo() {
    const x = memoria.trabajoActual();
    if (!x) return { ok: false, error: 'No estabas registrando tiempo.' };
    x.fin = Date.now();
    guardar();
    return { ok: true, proyecto: x.proyecto, minutos: Math.round((x.fin - x.inicio) / 60000) };
  },
  // Minutos por proyecto desde una fecha.
  tiempoDesde(desde) {
    const total = {};
    for (const x of mem.tiempos) {
      const ini = Math.max(x.inicio, desde);
      const fin = x.fin || Date.now();
      if (fin > ini) total[x.proyecto] = (total[x.proyecto] || 0) + (fin - ini) / 60000;
    }
    return Object.entries(total).map(([proyecto, min]) => ({ proyecto, minutos: Math.round(min) })).sort((a, b) => b.minutos - a.minutos);
  },

  // ---------- Estadísticas ----------
  sumarPomodoro() {
    const k = hoyClave();
    mem.pomodoros[k] = (mem.pomodoros[k] || 0) + 1;
    guardar();
  },
  pomodorosHoy: () => mem.pomodoros[hoyClave()] || 0,
  pomodorosSemana() {
    let n = 0;
    for (let i = 0; i < 7; i++) n += mem.pomodoros[hoyClave(Date.now() - i * 86400000)] || 0;
    return n;
  },

  // Borra una nota (o dato) buscándola por palabras: "borra la nota del pan".
  borrarNota(q, tipo = 'notas') {
    const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const lista = tipo === 'datos' ? mem.datos : mem.notas;
    const palabras = norm(q).split(/\W+/).filter((w) => w.length > 2);
    const puntaje = (x) => palabras.filter((w) => norm(x.texto).includes(w)).length;
    const mejor = lista.find((x) => x.id === q) || lista.map((x) => ({ x, p: puntaje(x) })).filter((r) => r.p > 0).sort((a, b) => b.p - a.p)[0]?.x;
    if (!mejor) return { ok: false, error: 'No encontré esa nota.' };
    memoria.olvidar(mejor.id);
    return { ok: true, borrada: mejor.texto };
  },
  olvidar(id) {
    const antes = mem.datos.length + mem.notas.length + mem.resumenes.length + mem.tareas.length;
    mem.datos = mem.datos.filter((x) => x.id !== id);
    mem.notas = mem.notas.filter((x) => x.id !== id);
    mem.resumenes = mem.resumenes.filter((x) => x.id !== id);
    mem.tareas = mem.tareas.filter((x) => x.id !== id);
    guardar();
    return { ok: antes !== mem.datos.length + mem.notas.length + mem.resumenes.length + mem.tareas.length };
  },

  agregarResumen(texto) {
    if (!texto || esSensible(texto)) return;
    mem.resumenes.push({ id: nuevoId('r'), texto, fecha: Date.now() });
    mem.resumenes = mem.resumenes.slice(-20);
    guardar();
  },

  // Lo que se le inyecta al modelo al empezar cada conversación.
  contexto() {
    const f = (x) => `- [${x.id}] ${x.texto}`;
    const partes = [];
    if (mem.datos.length) partes.push('Lo que sabes de Cristian:\n' + mem.datos.map(f).join('\n'));
    if (mem.notas.length) partes.push('Notas guardadas (las más recientes):\n' + mem.notas.slice(-15).map(f).join('\n'));
    const pend = memoria.tareasPendientes();
    if (pend.length) partes.push('Tareas pendientes:\n' + pend.slice(0, 15).map((t) => `- [${t.id}] (${t.prioridad}) ${t.texto}${t.para ? ' · para ' + t.para : ''}`).join('\n'));
    const w = memoria.trabajoActual();
    if (w) partes.push(`Ahora está trabajando en: ${w.proyecto} (desde hace ${Math.round((Date.now() - w.inicio) / 60000)} min).`);
    if (mem.resumenes.length)
      partes.push('Conversaciones anteriores:\n' + mem.resumenes.slice(-5).map((r) => `- ${new Date(r.fecha).toLocaleDateString('es-CO')}: ${r.texto}`).join('\n'));
    return partes.join('\n\n');
  },

  exportar: () => JSON.stringify(mem, null, 2),
  importar(json) {
    const data = JSON.parse(json);
    if (!Array.isArray(data.datos) || !Array.isArray(data.notas)) throw new Error('Archivo no válido');
    mem = { ...vacia(), ...data };
    guardar();
  },
  borrarTodo() {
    mem = vacia();
    guardar();
  },
};
