// Recordatorios con fecha, hora y repetición ("todos los lunes a las 9", "cada 45 minutos").
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const sinTilde = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const DIA_IDX = Object.fromEntries(DIAS.map((d, i) => [sinTilde(d), i]));

export function leerDias(dias) {
  if (dias == null || dias === '') return null;
  const lista = Array.isArray(dias) ? dias : String(dias).split(/[,y]+/);
  const out = new Set();
  for (const d of lista) {
    const t = sinTilde(d);
    if (/todos|diario|cada dia|todos los dias/.test(t)) [0, 1, 2, 3, 4, 5, 6].forEach((i) => out.add(i));
    else if (/entre semana|habiles|laborales|lunes a viernes/.test(t)) [1, 2, 3, 4, 5].forEach((i) => out.add(i));
    else if (/fin(es)? de semana/.test(t)) [0, 6].forEach((i) => out.add(i));
    else {
      const k = Object.keys(DIA_IDX).find((n) => t.startsWith(n.slice(0, 3)));
      if (k != null) out.add(DIA_IDX[k]);
    }
  }
  return out.size ? [...out].sort() : null;
}

export function leerHora(hora) {
  const m = String(hora || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?$/i);
  if (!m) return null;
  let h = +m[1];
  const min = +(m[2] || 0);
  const ampm = (m[3] || '').toLowerCase().replace(/[\s.]/g, '');
  if (ampm === 'pm' && h < 12) h += 12;
  if (ampm === 'am' && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

// Próxima vez que toca una alarma que se repite.
export function siguiente(rep, desde = Date.now()) {
  if (rep.cada) return desde + rep.cada * 60000;
  const [h, m] = rep.hora.split(':').map(Number);
  for (let k = 0; k <= 7; k++) {
    const d = new Date(desde);
    d.setDate(d.getDate() + k);
    d.setHours(h, m, 0, 0);
    if (d.getTime() > desde + 1000 && rep.dias.includes(d.getDay())) return d.getTime();
  }
  return null;
}

export function describir(rep) {
  if (!rep) return '';
  if (rep.cada) return `cada ${rep.cada} min`;
  const d = rep.dias;
  const dias =
    d.length === 7 ? 'todos los días' : d.join() === '1,2,3,4,5' ? 'de lunes a viernes' : d.join() === '0,6' ? 'fines de semana' : 'los ' + d.map((i) => DIAS[i]).join(', ');
  return `${dias} a las ${rep.hora}`;
}

/**
 * Convierte lo que pide el modelo en { fin, repetir } o { error }.
 * en_minutos · fecha (AAAA-MM-DD) + hora (HH:MM) · dias + hora (se repite) · cada_minutos (se repite)
 */
export function calcular({ en_minutos, fecha, hora, dias, cada_minutos } = {}, ahora = Date.now()) {
  if (cada_minutos) {
    const cada = Math.round(Number(cada_minutos));
    if (!(cada >= 5 && cada <= 24 * 60)) return { error: 'Para repetir cada X minutos usa entre 5 y 1440.' };
    return { fin: ahora + cada * 60000, repetir: { cada } };
  }
  const listaDias = leerDias(dias);
  const h = hora != null && hora !== '' ? leerHora(hora) : null;
  if (hora && !h) return { error: `No entendí la hora "${hora}". Usa formato 24 h, por ejemplo 15:30.` };
  if (listaDias) {
    if (!h) return { error: 'Para repetir por días necesito la hora.' };
    const repetir = { dias: listaDias, hora: h };
    return { fin: siguiente(repetir, ahora), repetir };
  }
  if (fecha || h) {
    let d;
    if (fecha) {
      const m = String(fecha).match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return { error: `No entendí la fecha "${fecha}". Usa AAAA-MM-DD.` };
      d = new Date(+m[1], +m[2] - 1, +m[3], 9, 0, 0, 0);
    } else d = new Date(ahora);
    if (h) {
      const [hh, mm] = h.split(':').map(Number);
      d.setHours(hh, mm, 0, 0);
    }
    if (!fecha && d.getTime() <= ahora) d.setDate(d.getDate() + 1); // "a las 3" que ya pasó → mañana
    if (d.getTime() <= ahora) return { error: 'Esa fecha ya pasó.' };
    if (d.getTime() - ahora > 366 * 86400000) return { error: 'Máximo un año hacia adelante.' };
    return { fin: d.getTime() };
  }
  const min = Number(en_minutos);
  if (!(min > 0)) return { error: 'Dime en cuánto tiempo, a qué hora o qué días.' };
  if (min > 366 * 24 * 60) return { error: 'Máximo un año hacia adelante.' };
  return { fin: ahora + Math.round(min * 60000) };
}

export function cuando(fin) {
  const d = new Date(fin);
  const hoy = new Date();
  const manana = new Date(Date.now() + 86400000);
  const hora = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === hoy.toDateString()) return `hoy ${hora}`;
  if (d.toDateString() === manana.toDateString()) return `mañana ${hora}`;
  return d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + hora;
}
