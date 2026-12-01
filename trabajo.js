// Memoria de trabajo de Cristian (LLA): tickets revisados, su padre, MAIA, asignado y decisiones.
// Vive en la tablet; el Mac la actualiza cuando hace trabajo. Las consultas ("¿el 48733 ya está?")
// se responden desde aquí al instante, SIN mandar datos de la empresa a ningún modelo.
const KEY = 'troco.trabajo.v1';
const cargar = () => {
  try {
    return { tickets: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { tickets: {} };
  }
};
let datos = cargar();
const guardar = () => localStorage.setItem(KEY, JSON.stringify(datos));

// "48733", "metac 48733", "METAC-48733" → "METAC-48733"
export function clave(t) {
  const m = String(t || '').match(/(?:([a-z]{2,10})[\s-]*)?(\d{3,6})/i);
  if (!m) return null;
  return `${(m[1] || 'METAC').toUpperCase()}-${m[2]}`;
}

// El reconocimiento de voz a veces oye "María", "Maya" o "Mallía" cuando Cristian dice MAIA.
// Se corrige cuando la frase es de trabajo (tareas, Mi Semana, tickets, abrir/revisar/crear…) o dice "en/a María".
const OYE_MAIA = /\b(mar[ií]a|ma[ií]a|maya|mall[ií]a|may[ií]a|mah[ií]a)\b/gi;
const DE_TRABAJO = /\b(tareas?|semana|ticket|tickets|jira|figma|crea|cr[eé]ame|crear|busca|b[uú]scame|revisa|rev[ií]same|entra|abre|mira|m[ií]rame|evento|datalayer|subtarea|factory|guarda|gu[aá]rdame|agrega|mañana|hoy)\b/i;
export function corregirMaia(texto) {
  const t = String(texto || '');
  if (!OYE_MAIA.test(t)) return t;
  OYE_MAIA.lastIndex = 0;
  const contexto = DE_TRABAJO.test(t) || /\b(en|a|de|para)\s+(mar[ií]a|maya|mall[ií]a|may[ií]a)\b/i.test(t) && !/\b(llama|dile|escr[ií]bele|mand[aá]le|cumplea)/i.test(t);
  return contexto ? t.replace(OYE_MAIA, 'MAIA') : t;
}

const ESTADOS = { rejected: 'rechazado', rechazado: 'rechazado', hecho: 'hecho', done: 'hecho', maia: 'en MAIA', pendiente: 'pendiente', revisado: 'revisado' };

export const trabajo = {
  todo: () => datos,
  ticket: (t) => datos.tickets[clave(t)] || null,

  // Guarda o actualiza lo que se sabe de un ticket (solo los campos que vengan).
  registrar(info) {
    const k = clave(info.key || info.ticket);
    if (!k) return { ok: false, error: 'No entendí el número del ticket.' };
    const previo = datos.tickets[k] || { key: k, creado: Date.now() };
    const limpio = Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined && v !== null && v !== ''));
    if (limpio.estado) limpio.estado = ESTADOS[String(limpio.estado).toLowerCase()] || limpio.estado;
    if (limpio.padre) limpio.padre = clave(limpio.padre);
    datos.tickets[k] = { ...previo, ...limpio, key: k, actualizado: Date.now() };
    guardar();
    return { ok: true, ticket: datos.tickets[k] };
  },

  // Une lo que manda el Mac (lista de tickets) con lo de la tablet.
  fusionar(lista = []) {
    for (const t of lista) trabajo.registrar(t);
  },

  // ¿Se revisó hoy? (lo de otros días se vuelve a revisar en el Mac, puede haber cambiado)
  deHoy(t) {
    const x = trabajo.ticket(t);
    return !!x && new Date(x.actualizado).toDateString() === new Date().toDateString();
  },

  // Respuesta corta, en una frase, como en la sesión real.
  frase(t) {
    const x = trabajo.ticket(t);
    const k = clave(t);
    if (!x) return null;
    const num = k.split('-')[1];
    if (x.estado === 'rechazado') return `El ${num} ya lo pasamos a rejected, queda fuera.`;
    const partes = [];
    if (x.padre) partes.push(`es ${x.tipo ? 'la ' + x.tipo : 'la subtarea'} del ${x.padre}${x.titulo ? ', el de ' + x.titulo : ''}`);
    else if (x.titulo) partes.push(`es el de ${x.titulo}`);
    if (x.maia) partes.push('ya está en MAIA');
    if (x.asignado) partes.push(`su tarea en Mi Semana es de ${x.asignado}`);
    if (x.estado && !x.maia) partes.push(`está ${x.estado}`);
    if (!partes.length) return `El ${num} ya lo revisamos.`;
    const f = `El ${num} ` + partes.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.';
    return f.charAt(0).toUpperCase() + f.slice(1);
  },

  // Contexto para el cerebro de trabajo del Mac (no para Groq).
  resumen(max = 40) {
    return Object.values(datos.tickets)
      .sort((a, b) => b.actualizado - a.actualizado)
      .slice(0, max)
      .map((t) => `${t.key}${t.padre ? ' (sub de ' + t.padre + ')' : ''}: ${t.titulo || ''} · ${t.estado || ''}${t.maia ? ' · en MAIA' : ''}${t.asignado ? ' · ' + t.asignado : ''}`)
      .join('\n');
  },

  exportar: () => JSON.stringify(datos),
  importar(json) {
    datos = { tickets: {}, ...JSON.parse(json) };
    guardar();
  },
};
