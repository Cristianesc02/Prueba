// Memoria de Troco. Vive solo en la tablet (almacenamiento del navegador).
// Tres capas: datos sobre ti, notas, y resúmenes de conversaciones pasadas.
const KEY = 'troco.memoria.v1';

const vacia = () => ({ datos: [], notas: [], resumenes: [] });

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
    const motivo = esSensible(texto);
    if (motivo) return { ok: false, error: `No guardo ${motivo}.` };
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

  olvidar(id) {
    const antes = mem.datos.length + mem.notas.length + mem.resumenes.length;
    mem.datos = mem.datos.filter((x) => x.id !== id);
    mem.notas = mem.notas.filter((x) => x.id !== id);
    mem.resumenes = mem.resumenes.filter((x) => x.id !== id);
    guardar();
    return { ok: antes !== mem.datos.length + mem.notas.length + mem.resumenes.length };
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
