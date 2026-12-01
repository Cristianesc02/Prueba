// Todo lo que Troco muestra en pantalla además de la cara: tarjetas animadas,
// temporizadores con anillo, pomodoro, alarmas, panel de notas, reloj y clima.
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mmss = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0');
};

// Que tocar un widget no despierte/duerma a Troco.
for (const id of ['#widgets', '#insignias', '#relojes', '#pomodoro']) $(id)?.addEventListener('click', (e) => e.stopPropagation());

// ---------- Sonido ----------
let ctxAudio;
export function campana(veces = 1) {
  ctxAudio ||= new AudioContext();
  const ctx = ctxAudio;
  for (let v = 0; v < veces; v++)
    [660, 880, 1320].forEach((f, i) => {
      const t0 = ctx.currentTime + v * 1.1 + i * 0.16;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.6);
    });
}
export function blip() {
  ctxAudio ||= new AudioContext();
  const ctx = ctxAudio;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(520, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(1040, ctx.currentTime + 0.12);
  g.gain.setValueAtTime(0.12, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + 0.26);
}

// ---------- Tarjeta que aparece y vuela a su insignia ----------
const ESTILO = {
  nota: { icono: '📝', titulo: 'Nota guardada', destino: '#ins-notas' },
  dato: { icono: '🧠', titulo: 'Lo recordaré', destino: '#ins-datos' },
  timer: { icono: '⏱', titulo: 'Temporizador', destino: '#relojes' },
  recordatorio: { icono: '🔔', titulo: 'Recordatorio', destino: '#ins-recordatorios' },
  tarea: { icono: '✅', titulo: 'Tarea agregada', destino: '#ins-tareas' },
  casa: { icono: '💡', titulo: 'Casa' },
  hecha: { icono: '🎉', titulo: 'Tarea hecha', destino: '#ins-tareas' },
  trabajo: { icono: '⏱', titulo: 'Midiendo tiempo', destino: '#trabajo' },
  telegram: { icono: '📨', titulo: 'Enviado a Telegram', destino: null },
  musica: { icono: '🎵', titulo: 'Poniendo música', destino: null },
  hoja: { icono: '📊', titulo: 'Google Sheets', destino: null },
  mac: { icono: '💻', titulo: 'Encargado al Mac', destino: null },
  claude: { icono: '✳️', titulo: 'Le pregunto a Claude', destino: null },
  notion: { icono: '📓', titulo: 'Guardado en Notion', destino: null },
  evento: { icono: '📅', titulo: 'Evento agendado', destino: null },
  drive: { icono: '☁️', titulo: 'Google Drive', destino: null },
  borrado: { icono: '🗑', titulo: 'Borrado', destino: null },
  bloqueado: { icono: '🔒', titulo: 'No lo guardo', destino: null },
};

// Si llegan varias a la vez (nota + timer), salen en fila, una tras otra.
let cola = Promise.resolve();
export function tarjetaVuela(tipo, texto, detalle = '') {
  cola = cola.then(() => new Promise((listo) => {
    mostrarTarjeta(tipo, texto, detalle);
    setTimeout(listo, 1100);
  }));
}

function mostrarTarjeta(tipo, texto, detalle) {
  const e = ESTILO[tipo];
  const el = document.createElement('div');
  el.className = `tarjeta tarjeta-${tipo}`;
  el.innerHTML = `<div class="t-icono">${e.icono}</div><div><div class="t-titulo">${e.titulo}</div><div class="t-texto">${esc(texto)}</div>${detalle ? `<div class="t-detalle">${esc(detalle)}</div>` : ''}</div>`;
  $('#widgets').appendChild(el);
  blip();
  window.trocoCara?.mirarHacia(0, 0.9, 2400); // Troco mira la tarjeta que sale
  requestAnimationFrame(() => el.classList.add('entra'));
  setTimeout(() => {
    const destino = e.destino && $(e.destino);
    if (destino && !destino.hidden) {
      const a = el.getBoundingClientRect();
      const b = destino.getBoundingClientRect();
      el.style.setProperty('--dx', `${b.left + b.width / 2 - (a.left + a.width / 2)}px`);
      el.style.setProperty('--dy', `${b.top + b.height / 2 - (a.top + a.height / 2)}px`);
      el.classList.add('vuela');
      setTimeout(() => {
        destino.classList.remove('rebota');
        void destino.offsetWidth;
        destino.classList.add('rebota');
      }, 650);
    } else el.classList.add('sale');
    setTimeout(() => el.remove(), 800);
  }, 2600);
}

// ---------- Insignias (contador de notas y datos) ----------
export function insignias(nNotas, nDatos, abrir, nTareas = 0, nRecordatorios = 0) {
  const r = $('#ins-recordatorios');
  r.querySelector('b').textContent = nRecordatorios;
  r.hidden = nRecordatorios === 0;
  r.onclick = () => abrir('recordatorios');
  const n = $('#ins-notas');
  const d = $('#ins-datos');
  const t = $('#ins-tareas');
  n.querySelector('b').textContent = nNotas;
  d.querySelector('b').textContent = nDatos;
  t.querySelector('b').textContent = nTareas;
  n.hidden = d.hidden = t.hidden = false; // siempre visibles: también son destino de las animaciones
  n.onclick = () => abrir('notas');
  d.onclick = () => abrir('datos');
  t.onclick = () => abrir('tareas');
}

// Panel genérico con HTML propio (tareas, informe de tiempo, resumen del día).
export function panelHTML(titulo, html, alClic) {
  $('#widgets .panel')?.remove();
  const el = document.createElement('div');
  el.className = 'panel';
  el.innerHTML = `<div class="p-cabeza"><h2>${esc(titulo)}</h2><button aria-label="Cerrar">✕</button></div><div class="p-cuerpo">${html}</div>`;
  $('#widgets').appendChild(el);
  const cerrar = () => {
    el.classList.add('sale');
    setTimeout(() => el.remove(), 300);
  };
  el.querySelector('.p-cabeza button').onclick = cerrar;
  el.addEventListener('click', (e) => {
    if (e.target === el) cerrar();
    else alClic?.(e);
  });
  setTimeout(() => el.isConnected && cerrar(), 30000);
  return el;
}
export { esc };

// ---------- Temporizadores con anillo ----------
const R = 26;
const C = 2 * Math.PI * R;
export function pintarRelojes(todos, cancelar) {
  const cont = $('#relojes');
  const ahora = Date.now();
  // En pantalla solo timers y recordatorios que suenan pronto; el resto vive en la insignia ⏰.
  const lista = todos.filter((t) => t.tipo === 'timer' || t.fin - ahora < 10 * 60000);
  const ids = new Set(lista.map((t) => t.id));
  for (const el of [...cont.children]) if (!ids.has(el.dataset.id)) el.remove();
  for (const t of lista) {
    let el = cont.querySelector(`[data-id="${t.id}"]`);
    if (!el) {
      el = document.createElement('div');
      el.className = 'reloj';
      el.dataset.id = t.id;
      el.innerHTML = `<svg viewBox="0 0 64 64"><circle class="pista" cx="32" cy="32" r="${R}"/><circle class="avance" cx="32" cy="32" r="${R}" stroke-dasharray="${C}"/></svg>
        <div class="r-tiempo"></div><div class="r-etiqueta">${t.repetir ? '🔁 ' : t.tipo === 'recordatorio' ? '🔔 ' : ''}${esc(t.etiqueta || 'Temporizador')}</div><button aria-label="Cancelar">✕</button>`;
      el.querySelector('button').onclick = () => cancelar(t.id);
      cont.appendChild(el);
    }
    const total = t.fin - t.inicio;
    const resta = t.fin - ahora;
    el.querySelector('.avance').style.strokeDashoffset = String(C * (1 - Math.max(0, resta) / total));
    // Lejanos o repetidos: se muestra cuándo suena en vez de la cuenta regresiva.
    const lejos = resta > 3 * 3600000 || t.repetir;
    el.querySelector('.r-tiempo').textContent = lejos && resta > 3600000 ? t.cuando || '' : mmss(resta);
    el.classList.toggle('lejos', !!(lejos && resta > 3600000));
    el.classList.toggle('urgente', resta < 10000);
  }
  cont.hidden = lista.length === 0;
}

// ---------- Pomodoro ----------
export function pintarPomodoro(enf, detener) {
  const el = $('#pomodoro');
  if (!enf) {
    el.hidden = true;
    return;
  }
  const resta = enf.fin - Date.now();
  const total = enf.fin - enf.inicio;
  el.hidden = false;
  el.className = enf.fase === 'descanso' ? 'descanso' : 'trabajo';
  el.querySelector('.p-fase').textContent = enf.fase === 'descanso' ? '☕ Descanso' : '🍅 Enfoque';
  el.querySelector('.p-tiempo').textContent = mmss(resta);
  el.querySelector('.p-ciclos').innerHTML = Array.from({ length: enf.ciclos }, (_, i) => `<i class="${i < enf.ciclo - 1 ? 'hecho' : i === enf.ciclo - 1 ? 'actual' : ''}"></i>`).join('');
  el.querySelector('.p-barra i').style.width = `${100 * (1 - Math.max(0, resta) / total)}%`;
  el.querySelector('button').onclick = detener;
}

// ---------- Alarma: suena hasta que la toques (máx. 1 min) ----------
export function alarma(titulo, texto = '') {
  const m = String(titulo).match(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u);
  const icono = m ? m[1] : '⏰';
  if (m) titulo = titulo.slice(m[0].length);
  const el = document.createElement('div');
  el.className = 'alarma';
  el.innerHTML = `<div class="a-onda"></div><div class="a-caja"><div class="a-icono">${icono}</div><div class="a-titulo">${esc(titulo)}</div>${texto ? `<div class="a-texto">${esc(texto)}</div>` : ''}<div class="a-pista">Toca para apagar</div></div>`;
  $('#widgets').appendChild(el);
  campana(2);
  const rep = setInterval(() => campana(1), 2500);
  const fin = () => {
    clearInterval(rep);
    el.classList.add('sale');
    setTimeout(() => el.remove(), 400);
  };
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    fin();
  });
  setTimeout(fin, 60000);
}

// ---------- Panel: notas / datos en tarjetas ----------
export function panel(titulo, items, vacio = 'Nada por aquí todavía.') {
  $('#widgets .panel')?.remove();
  const el = document.createElement('div');
  el.className = 'panel';
  el.innerHTML = `<div class="p-cabeza"><h2>${esc(titulo)}</h2><button aria-label="Cerrar">✕</button></div>
    <div class="p-grilla">${
      items.length
        ? items.map((x, i) => `<div class="postit" style="--i:${i};--rot:${((i * 37) % 7) - 3}deg"><p>${esc(x.texto)}</p><small>${esc(x.fecha || '')}</small></div>`).join('')
        : `<p class="p-vacio">${esc(vacio)}</p>`
    }</div>`;
  $('#widgets').appendChild(el);
  const cerrar = () => {
    el.classList.add('sale');
    setTimeout(() => el.remove(), 300);
  };
  el.querySelector('button').onclick = cerrar;
  el.addEventListener('click', (e) => e.target === el && cerrar());
  setTimeout(cerrar, 25000);
}

// ---------- Reloj grande y clima ----------
function aviso(html, ms = 9000, clase = '') {
  $('#widgets .grande')?.remove();
  const el = document.createElement('div');
  el.className = 'grande ' + clase;
  el.innerHTML = html;
  $('#widgets').appendChild(el);
  el.addEventListener('click', () => el.remove());
  setTimeout(() => {
    el.classList.add('sale');
    setTimeout(() => el.remove(), 400);
  }, ms);
  return el;
}

export function mostrarGrande(html) {
  return aviso(html, 11000, 'cambio');
}

export function mostrarReloj() {
  const pinta = (el) => {
    const d = new Date();
    el.querySelector('.g-hora').textContent = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
    el.querySelector('.g-fecha').textContent = d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  const el = aviso('<div class="g-hora"></div><div class="g-fecha"></div>', 9000, 'reloj-grande');
  pinta(el);
  const t = setInterval(() => (el.isConnected ? pinta(el) : clearInterval(t)), 1000);
}

const ICONO_CLIMA = (c) => (c === 0 ? '☀️' : c <= 2 ? '🌤' : c === 3 ? '☁️' : c <= 48 ? '🌫' : c <= 67 ? '🌧' : c <= 77 ? '❄️' : c <= 82 ? '🌦' : '⛈');
export function mostrarClima(c) {
  aviso(
    `<div class="g-clima-icono">${ICONO_CLIMA(c.codigo)}</div><div class="g-hora">${Math.round(c.temperatura)}°</div>
     <div class="g-fecha">${esc(c.ciudad)} · ${esc(c.descripcion)}</div>
     <div class="g-detalle">Máx ${Math.round(c.maxima)}° · Mín ${Math.round(c.minima)}° · Lluvia ${c.lluvia ?? 0}%</div>`,
    11000,
    'clima',
  );
}

// Chip del proyecto en curso (registro de tiempo).
export function pintarTrabajo(actual, parar) {
  const el = $('#trabajo');
  if (!actual) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.querySelector('span').textContent = `⏱ ${actual.proyecto} · ${mmss(Date.now() - actual.inicio)}`;
  el.querySelector('button').onclick = parar;
}

// ---------- Estado en vivo: tarjetita arriba que dice qué está haciendo (Troco pensando, la Mac abriendo Gmail…) ----------
const vivos = new Map();
function contenedorVivo() {
  let c = $('#estado-vivo');
  if (!c) {
    c = document.createElement('div');
    c.id = 'estado-vivo';
    c.addEventListener('click', (e) => e.stopPropagation());
    document.body.appendChild(c);
  }
  return c;
}
export function estadoVivo(id, quien, paso) {
  let v = vivos.get(id);
  if (!v) {
    const el = document.createElement('div');
    el.className = 'ev';
    el.innerHTML = `<span class="ev-anillo"><span class="ev-icono"></span></span><div class="ev-texto"><div class="ev-quien"></div><div class="ev-paso"></div></div><div class="ev-lado"><span class="ev-tiempo">0:00</span><span class="ev-puntos"></span></div>`;
    contenedorVivo().appendChild(el);
    requestAnimationFrame(() => el.classList.add('entra'));
    v = { el, inicio: Date.now(), pasos: 0 };
    v.reloj = setInterval(() => {
      const s = Math.floor((Date.now() - v.inicio) / 1000);
      el.querySelector('.ev-tiempo').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }, 1000);
    vivos.set(id, v);
  }
  const [icono, ...nombre] = String(quien).split(' ');
  v.el.querySelector('.ev-icono').textContent = icono;
  v.el.querySelector('.ev-quien').textContent = nombre.join(' ');
  estadoPaso(id, paso);
  return {
    paso: (p) => estadoPaso(id, p),
    fin: (ok = true, texto = '') => estadoFin(id, ok, texto),
  };
}
function estadoPaso(id, paso) {
  const v = vivos.get(id);
  if (!v || !paso) return;
  const p = v.el.querySelector('.ev-paso');
  if (p.textContent === paso) return;
  v.pasos++;
  p.classList.remove('cambia');
  void p.offsetWidth;
  p.textContent = paso;
  p.classList.add('cambia');
  v.el.querySelector('.ev-puntos').innerHTML = '<i></i>'.repeat(Math.min(v.pasos, 6));
}
export function estadoFin(id, ok = true, texto = "") {
  const v = vivos.get(id);
  if (!v) return;
  vivos.delete(id);
  clearInterval(v.reloj);
  if (texto) {
    v.el.classList.add(ok ? 'ok' : 'mal');
    v.el.querySelector('.ev-icono').textContent = ok ? '✓' : '!';
    v.el.querySelector('.ev-paso').textContent = texto;
  }
  setTimeout(() => {
    v.el.classList.remove('entra');
    v.el.classList.add('sale');
    setTimeout(() => v.el.remove(), 450);
  }, texto ? 3500 : 0);
}

// ---------- Acciones del Mac: qué hay que hacer, por ticket, corto ----------
export function htmlAcciones(acciones, titulo = 'Qué hay que hacer') {
  const fila = (a, i) => `<li class="ac-fila ac-${esc(a.prioridad || 'media')}" style="--i:${i}">
      <span class="ac-punto"></span>
      <div class="ac-cuerpo">
        <div class="ac-linea">${a.ticket ? `<span class="ac-ticket">${esc(a.ticket)}</span>` : ''}<span class="ac-hacer">${esc(a.hacer)}</span></div>
        ${a.como ? `<div class="ac-como">→ ${esc(a.como)}</div>` : ''}
      </div>
    </li>`;
  return `<div class="tarjeta-acciones">
    <div class="tc-cabeza"><span class="tc-icono">✅</span><div><div class="tc-titulo">${esc(titulo)}</div><div class="tc-sub">${acciones.length} ${acciones.length === 1 ? 'pendiente' : 'pendientes'} · la más urgente primero</div></div></div>
    <ol class="ac-lista">${acciones.map(fila).join('')}</ol>
  </div>`;
}
