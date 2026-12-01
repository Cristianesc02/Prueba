// Conexiones con otros servicios: Telegram (avisos al celular), Notion, Google (Gmail, Calendar, Drive).
// Las claves y tokens se guardan solo en la tablet.
import { esApp } from './nativo.js';
import { crearTuya } from './tuya.js';

const N = window.TrocoNativo;
const leer = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || '{}');
  } catch {
    return {};
  }
};
const escribir = (k, v) => localStorage.setItem(k, JSON.stringify(v));

// Respuestas del puente nativo (http, google) llegan por eventos.
const pendientes = new Map();
let n = 0;
const anterior = window.__trocoNativo;
window.__trocoNativo = (e) => {
  if (e.tipo === 'http' || e.tipo === 'google') {
    const p = pendientes.get(e.id);
    if (!p) return;
    pendientes.delete(e.id);
    if (e.evento === 'error') p.reject(new Error(e.dato || 'error'));
    else p.resolve(e.dato);
    return;
  }
  anterior?.(e);
};
const esperar = (id, ms = 60000) =>
  new Promise((resolve, reject) => {
    pendientes.set(id, { resolve, reject });
    setTimeout(() => pendientes.delete(id) && reject(new Error('No respondió a tiempo')), ms);
  });

// ===================== Telegram =====================
export const telegram = {
  config: () => leer('troco.telegram'),
  configurado: () => !!(telegram.config().token && telegram.config().chat),
  guardar(token, chat, alertas = true) {
    escribir('troco.telegram', { token: token.trim(), chat: String(chat).trim(), alertas });
    N?.configurarTelegram?.(alertas ? token.trim() : '', alertas ? String(chat).trim() : '');
  },
  async enviar(texto) {
    const { token, chat } = telegram.config();
    if (!token || !chat) return { ok: false, error: 'Telegram no está configurado (⚙ → Avisos al celular).' };
    // Petición "simple" (form): Telegram la acepta desde el navegador.
    const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST',
      body: new URLSearchParams({ chat_id: chat, text: String(texto).slice(0, 4000) }),
    }).then((x) => x.json());
    return r.ok ? { ok: true } : { ok: false, error: r.description || 'Telegram no aceptó el mensaje' };
  },
  // Recibe lo que Cristian le escribe al bot (solo de SU chat) mientras Troco está abierto.
  async escuchar(alRecibir, debeSeguir) {
    let offset = +localStorage.getItem('troco.telegram.offset') || 0;
    while (debeSeguir()) {
      const { token, chat } = telegram.config();
      if (!token || !chat) return;
      try {
        const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates?timeout=25&offset=${offset}&allowed_updates=${encodeURIComponent('["message"]')}`).then((x) => x.json());
        for (const u of r.result || []) {
          offset = u.update_id + 1;
          localStorage.setItem('troco.telegram.offset', String(offset));
          const m = u.message;
          // Seguridad: solo obedece al chat de Cristian; cualquier otro se ignora.
          if (m && String(m.chat?.id) === String(chat) && m.text) await alRecibir(m.text);
        }
        await new Promise((res) => setTimeout(res, r.ok ? 700 : 15000));
      } catch {
        await new Promise((res) => setTimeout(res, 10000));
      }
    }
  },
  // Después de escribirle /start al bot, encuentra el chat de Cristian.
  async detectarChat(token) {
    const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates`).then((x) => x.json());
    if (!r.ok) throw new Error(r.description || 'Token no válido');
    const ult = [...(r.result || [])].reverse().find((u) => u.message?.chat?.id);
    if (!ult) throw new Error('Escríbele /start a tu bot en Telegram y vuelve a intentar.');
    return { chat: String(ult.message.chat.id), nombre: ult.message.chat.first_name || '' };
  },
};

// ===================== Notion (solo en la app: Notion no deja llamar desde el navegador) =====================
export const notion = {
  config: () => leer('troco.notion'),
  configurado: () => !!(notion.config().token && notion.config().pagina),
  guardar(token, pagina) {
    // Acepta el link de la página o el id.
    const m = String(pagina).replace(/-/g, '').match(/([0-9a-f]{32})(?:\?|$)/i);
    escribir('troco.notion', { token: token.trim(), pagina: m ? m[1] : String(pagina).trim() });
  },
  async http(metodo, ruta, cuerpo) {
    if (!esApp || !N?.http) throw new Error('Notion solo funciona en la app de Android de Troco.');
    const { token } = notion.config();
    const id = 'h' + ++n;
    N.http(id, metodo, 'https://api.notion.com/v1' + ruta, JSON.stringify({ Authorization: `Bearer ${token}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' }), cuerpo ? JSON.stringify(cuerpo) : '');
    const r = JSON.parse(await esperar(id));
    const body = r.body ? JSON.parse(r.body) : {};
    if (r.status >= 400) throw new Error(body.message || `Notion respondió ${r.status}`);
    return body;
  },
  // Cada nota o tarea queda como una página dentro de la página "Troco" de Cristian.
  async guardarNota(texto, tipo = 'nota') {
    if (!notion.configurado()) return { ok: false, error: 'Notion no está configurado (⚙ → Notion).' };
    const titulo = (tipo === 'tarea' ? '☐ ' : '📝 ') + String(texto).slice(0, 80);
    const bloque =
      tipo === 'tarea'
        ? { object: 'block', type: 'to_do', to_do: { rich_text: [{ type: 'text', text: { content: String(texto).slice(0, 1900) } }], checked: false } }
        : { object: 'block', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: String(texto).slice(0, 1900) } }] } };
    const r = await notion.http('POST', '/pages', {
      parent: { page_id: notion.config().pagina },
      properties: { title: { title: [{ type: 'text', text: { content: titulo } }] } },
      children: [bloque, { object: 'block', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: 'Guardado por Troco · ' + new Date().toLocaleString('es-CO') } }] } }],
    });
    return { ok: true, url: r.url };
  },
};

// ===================== Google: Gmail, Calendar, Drive =====================
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
];

// Los errores de Google, en palabras de Cristian (y con el link para arreglarlo cuando lo hay).
function errorGoogle(url, status, e) {
  const razones = [e.status, ...(e.details || []).map((d) => d.reason), ...(e.errors || []).map((x) => x.reason)].join(' ');
  const api = /gmail/.test(url) ? 'Gmail API' : /calendar/.test(url) ? 'Google Calendar API' : /sheets|spreadsheet/.test(url) ? 'Google Sheets API' : 'Google Drive API';
  const msg = String(e.message || '');
  if (/SERVICE_DISABLED|accessNotConfigured/.test(razones) || /has not been used|is disabled/.test(msg)) {
    const link = (msg.match(/https:\/\/console\.(developers|cloud)\.google\.com\/[^\s"]+/) || [])[0];
    return Object.assign(new Error(`En tu proyecto de Google falta activar «${api}». Toca «Activar» y luego el botón azul «Habilitar».`), { activar: link || 'https://console.cloud.google.com/apis/library', api });
  }
  if (status === 403 && /SCOPE_INSUFFICIENT|insufficientPermissions|PERMISSION_DENIED/.test(razones))
    return Object.assign(new Error(`Google no le dio a Troco el permiso de ${api.replace(/Google | API/g, '')}. Toca «Conectar mi cuenta de Google» otra vez y marca TODAS las casillas.`), { permisos: true });
  if (status === 401) return new Error('Google pidió conectar otra vez: ⚙ → Google → Conectar.');
  return new Error(msg || `Google respondió ${status}`);
}

export const google = {
  disponible: () => esApp && !!N?.pedirGoogle,
  conectado: () => !!localStorage.getItem('troco.google'),
  async token() {
    if (!google.disponible()) throw new Error('Google solo funciona en la app de Android de Troco.');
    const id = 'g' + ++n;
    N.pedirGoogle(id, JSON.stringify(SCOPES));
    const t = await esperar(id, 180000);
    if (!t) throw new Error('Google no dio acceso.');
    localStorage.setItem('troco.google', '1');
    return t;
  },
  async api(url, opciones = {}) {
    const t = await google.token();
    const r = await fetch(url, { ...opciones, headers: { Authorization: `Bearer ${t}`, ...(opciones.headers || {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw errorGoogle(url, r.status, j.error || {});
    return j;
  },

  // Revisa uno por uno que Gmail, Calendar, Drive y Sheets respondan (y dice qué falta en palabras simples).
  async probar() {
    const PRUEBAS = [
      ['Gmail', 'https://gmail.googleapis.com/gmail/v1/users/me/labels/INBOX'],
      ['Calendar', 'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=1'],
      ['Drive', 'https://www.googleapis.com/drive/v3/files?pageSize=1&spaces=appDataFolder'],
      ['Sheets', 'https://www.googleapis.com/drive/v3/files?pageSize=1&q=' + encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet'")],
    ];
    const out = [];
    for (const [nombre, url] of PRUEBAS) {
      try {
        await google.api(url);
        out.push({ nombre, ok: true });
      } catch (e) {
        out.push({ nombre, ok: false, error: e.message, activar: e.activar, permisos: e.permisos });
      }
    }
    return out;
  },

  async correosNoLeidos(max = 5) {
    const lista = await google.api(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${max}&q=${encodeURIComponent('is:unread in:inbox')}`);
    const correos = [];
    for (const m of lista.messages || []) {
      const d = await google.api(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`);
      const h = Object.fromEntries((d.payload?.headers || []).map((x) => [x.name, x.value]));
      correos.push({ de: (h.From || '').replace(/<.*>/, '').trim(), asunto: h.Subject || '(sin asunto)', resumen: d.snippet || '', fecha: h.Date || '' });
    }
    return { total_no_leidos: lista.resultSizeEstimate || correos.length, correos };
  },

  async eventos(dias = 1) {
    const desde = new Date();
    desde.setHours(0, 0, 0, 0);
    const hasta = new Date(desde.getTime() + dias * 86400000);
    const r = await google.api(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=20&timeMin=${desde.toISOString()}&timeMax=${hasta.toISOString()}`,
    );
    return (r.items || []).map((e) => ({
      titulo: e.summary || '(sin título)',
      inicio: e.start?.dateTime || e.start?.date,
      fin: e.end?.dateTime || e.end?.date,
      lugar: e.location || '',
      todo_el_dia: !!e.start?.date,
    }));
  },

  async crearEvento({ titulo, fecha, hora, duracion_min = 60, descripcion = '' }) {
    const [y, mo, d] = String(fecha).split('-').map(Number);
    const [h, mi] = String(hora || '09:00').split(':').map(Number);
    const inicio = new Date(y, mo - 1, d, h, mi);
    if (isNaN(inicio)) throw new Error('Fecha u hora no válida.');
    const fin = new Date(inicio.getTime() + duracion_min * 60000);
    const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const e = await google.api('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary: titulo, description: descripcion, start: { dateTime: inicio.toISOString(), timeZone: zona }, end: { dateTime: fin.toISOString(), timeZone: zona } }),
    });
    return { ok: true, link: e.htmlLink, inicio: inicio.toLocaleString('es-CO') };
  },

  // Google Sheets: busca la hoja por nombre y la lee o la edita.
  async sheets(accion, hoja, rango = '', valores = []) {
    const q = `mimeType='application/vnd.google-apps.spreadsheet' and trashed=false and name contains '${String(hoja).replace(/'/g, "\\'")}'`;
    const f = await google.api(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime desc&pageSize=1&fields=files(id,name)`);
    const archivo = f.files?.[0];
    if (!archivo) return { ok: false, error: `No encontré una hoja que se llame "${hoja}" en tu Drive.` };
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${archivo.id}`;
    let r = rango;
    if (!r || !r.includes('!') && !/^[A-Z]+\d*(:[A-Z]+\d*)?$/i.test(r)) {
      const meta = await google.api(`${base}?fields=sheets.properties.title`);
      const pestana = meta.sheets?.find((x) => rango && x.properties.title.toLowerCase().includes(rango.toLowerCase()))?.properties.title || meta.sheets?.[0]?.properties.title;
      r = `'${pestana}'!A1:Z200`;
    }
    if (accion === 'leer') {
      const d = await google.api(`${base}/values/${encodeURIComponent(r)}`);
      return { ok: true, archivo: archivo.name, rango: d.range, filas: d.values || [] };
    }
    const fila = [].concat(valores);
    if (accion === 'agregar_fila') {
      await google.api(`${base}/values/${encodeURIComponent(r)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [fila] }),
      });
      return { ok: true, archivo: archivo.name, agregado: fila };
    }
    if (accion === 'escribir') {
      if (!rango) return { ok: false, error: 'Dime qué celda o rango cambiar (ej. B5).' };
      await google.api(`${base}/values/${encodeURIComponent(r)}?valueInputOption=USER_ENTERED`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [fila] }),
      });
      return { ok: true, archivo: archivo.name, rango: r, valores: fila };
    }
    return { ok: false, error: 'Acción no válida.' };
  },

  // Copia de la memoria en Drive (un archivo "Troco - memoria.json" que se actualiza).
  async respaldar(json) {
    const t = await google.token();
    const nombre = 'Troco - memoria.json';
    const busca = await google.api(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`name='${nombre}' and trashed=false`)}&fields=files(id)`);
    const id = busca.files?.[0]?.id;
    const meta = { name: nombre, mimeType: 'application/json' };
    const cuerpo = new FormData();
    cuerpo.append('metadata', new Blob([JSON.stringify(id ? {} : meta)], { type: 'application/json' }));
    cuerpo.append('file', new Blob([json], { type: 'application/json' }));
    const url = id ? `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=multipart` : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    const r = await fetch(url, { method: id ? 'PATCH' : 'POST', headers: { Authorization: `Bearer ${t}` }, body: cuerpo });
    if (!r.ok) throw new Error(`Drive respondió ${r.status}`);
    localStorage.setItem('troco.drive.ultimo', String(Date.now()));
    return { ok: true, archivo: nombre };
  },

  async restaurar() {
    const nombre = 'Troco - memoria.json';
    const busca = await google.api(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`name='${nombre}' and trashed=false`)}&fields=files(id)`);
    const id = busca.files?.[0]?.id;
    if (!id) throw new Error('No hay copia en Drive todavía.');
    const t = await google.token();
    return fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: { Authorization: `Bearer ${t}` } }).then((r) => r.text());
  },
};

// ===================== Casa inteligente (Tuya / Smart Life) =====================
// Las llaves llegan una vez desde el Mac (⚙ no hace falta) y quedan solo en la tablet.
let tuya = null;
export const casa = {
  config: () => leer('troco.tuya'),
  configurado: () => !!(casa.config().id && casa.config().secreto),
  guardar(c) {
    escribir('troco.tuya', { id: c.id, secreto: c.secreto, url: c.url || 'https://openapi.tuyaus.com' });
    tuya = null;
  },
  cliente() {
    if (!casa.configurado()) throw new Error('La casa inteligente no está conectada todavía.');
    if (!esApp || !N?.http) throw new Error('Controlar la casa necesita la app de Android de Troco.');
    tuya ||= crearTuya(casa.config(), async (metodo, url, encabezados, cuerpo) => {
      const id = 'h' + ++n;
      N.http(id, metodo, url, JSON.stringify(encabezados), cuerpo || '');
      return JSON.parse(await esperar(id, 15000));
    });
    return tuya;
  },
};
