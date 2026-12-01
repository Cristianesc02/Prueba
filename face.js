// La cara de Troco: ojos y boca en SVG, animados con parámetros que se interpolan cada frame.
// Para cambiar cómo se ve una expresión, edita EXPRESIONES.
const NS = 'http://www.w3.org/2000/svg';

// open: apertura de ojos · sad/angry: inclinación de párpados · smile: párpado inferior (ojos ^^)
// lookX/lookY: hacia dónde mira · mw: ancho boca · mo: apertura boca · mc: curva (+ sonrisa, - tristeza)
export const EXPRESIONES = {
  neutral: { open: 1, sad: 0, angry: 0, smile: 0, lookX: 0, lookY: 0, mw: 56, mo: 0, mc: 8 },
  feliz: { open: 1, sad: 0, angry: 0, smile: 0.42, lookX: 0, lookY: 0, mw: 84, mo: 14, mc: 20 },
  escuchando: { open: 1.08, sad: 0, angry: 0, smile: 0.08, lookX: 0, lookY: -0.15, mw: 40, mo: 0, mc: 5 },
  pensando: { open: 0.78, sad: 0, angry: 0.15, smile: 0, lookX: 0.6, lookY: -0.6, mw: 28, mo: 0, mc: -3 },
  hablando: { open: 1, sad: 0, angry: 0, smile: 0.18, lookX: 0, lookY: 0, mw: 58, mo: 0, mc: 10 },
  sorprendido: { open: 1.3, sad: 0, angry: 0, smile: 0, lookX: 0, lookY: 0, mw: 30, mo: 40, mc: 0 },
  triste: { open: 0.85, sad: 0.6, angry: 0, smile: 0, lookX: 0, lookY: 0.4, mw: 50, mo: 0, mc: -16 },
  enfocado: { open: 0.5, sad: 0, angry: 0.35, smile: 0, lookX: 0, lookY: 0.1, mw: 36, mo: 0, mc: 0 },
  durmiendo: { open: 0.05, sad: 0, angry: 0, smile: 0, lookX: 0, lookY: 0.3, mw: 26, mo: 0, mc: 3 },
  bravo: { open: 0.85, sad: 0, angry: 0.75, smile: 0, lookX: 0, lookY: 0.1, mw: 40, mo: 0, mc: -8 },
  enamorado: { open: 0.9, sad: 0, angry: 0, smile: 0.45, lookX: 0, lookY: -0.1, mw: 56, mo: 6, mc: 16 },
  risa: { open: 0.9, sad: 0, angry: 0, smile: 0.55, lookX: 0, lookY: 0, mw: 84, mo: 26, mc: 22 },
  cansado: { open: 0.4, sad: 0.35, angry: 0, smile: 0, lookX: 0, lookY: 0.3, mw: 34, mo: 0, mc: -3 },
  confundido: { open: 1, sad: 0.25, angry: 0.15, smile: 0, lookX: 0.3, lookY: -0.2, mw: 30, mo: 0, mc: -4 },
};

const lerp = (a, b, t) => a + (b - a) * t;

export class Cara {
  // opciones.juegos = false: sin juegos dentro de la cara (en la casita juega todo el cuerpo).
  constructor(svg, opciones = {}) {
    this.svg = svg;
    this.base = 'durmiendo';
    this.temporal = null; // expresión puntual (p. ej. "feliz" por 3 s)
    this.p = { ...EXPRESIONES.durmiendo };
    this.nivelVoz = () => 0; // amplitud de la voz de Troco (0..1)
    this.nivelMic = () => 0; // amplitud de tu voz (0..1)
    this.parpadeo = 1;
    this.mirada = { x: 0, y: 0 };
    this.siguiendo = null; // {x,y} a donde miran los ojos durante un juego o una tarjeta
    this.leyendo = false; // mientras busca (Gmail, notas, internet) los ojos "leen" de lado a lado
    this.ultimaAtencion = Date.now(); // última vez que alguien habló o lo tocó
    this.ajuste = null; // lo que cambia una rutina de juego (sobre la expresión base)
    this.guino = [1, 1]; // apertura por ojo (para guiños / espiar con un ojo)
    this.g = [1, 1];
    this.rutinaId = 0;
    this.#construir();
    this.cada = opciones.fps === 30 ? 2 : 1; // en la casita: la cara se redibuja a 30 cuadros (la tablet va más suelta)
    this.cuadro = 0;
    if (opciones.juegos !== false) this.#programarJuegos();
    this.#programarParpadeo();
    this.#programarMirada();
    requestAnimationFrame(this.#frame);
  }

  setColor(c) {
    this.svg.style.setProperty('--ojo', c);
  }

  // Alguien le está hablando o lo tocó: deja de jugar y pone atención.
  atento() {
    this.ultimaAtencion = Date.now();
    if (this.ajuste || this.siguiendo) this.#cortarRutina();
    this.svg.querySelector('.escena')?.remove();
    this.siguiendo = null;
  }

  // Accesorios: gorro de Navidad, gorro de fiesta (o ninguno).
  accesorio(nombre) {
    this.svg.querySelector('.accesorio')?.remove();
    // Con gorro, las "z z z" se corren para que no se tapen.
    this.zzz.setAttribute('x', nombre ? 318 : 300);
    this.zzz.setAttribute('y', nombre ? 108 : 70);
    if (!nombre) return;
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'accesorio ' + nombre);
    if (nombre === 'navidad')
      // Gorrito ladeado sobre el ojo derecho (pequeño, no tapa los ojos).
      g.innerHTML = '<g transform="translate(232 6) rotate(14) scale(.62)"><path d="M10 70 Q70 -40 140 40 L120 72 Z" fill="#e23b3b"/><rect x="-2" y="62" width="150" height="22" rx="11" fill="#fff"/><circle cx="144" cy="38" r="13" fill="#fff"/></g>';
    else if (nombre === 'fiesta')
      g.innerHTML = '<path d="M180 66 L205 -6 L230 66 Z" fill="#c77dff"/><circle cx="205" cy="-6" r="9" fill="#ffd25a"/><path d="M188 50 L222 50 M194 32 L216 32" stroke="#ffd25a" stroke-width="5"/>';
    this.svg.insertBefore(g, this.svg.firstChild.nextSibling);
  }

  setEstado(nombre) {
    if (nombre !== this.base) this.#cortarRutina();
    this.base = nombre;
    this.svg.dataset.estado = nombre;
  }

  expresar(nombre, ms = 3000) {
    if (!EXPRESIONES[nombre]) return false;
    this.temporal = nombre;
    clearTimeout(this._t);
    this._t = setTimeout(() => (this.temporal = null), ms);
    return true;
  }

  // Brinco de despertar (cuando lo tocas).
  despertar() {
    this.#cortarRutina();
    this.#clase('salta', 700);
    this.expresar('sorprendido', 500);
  }

  // ---------- Juegos mientras duerme (estilo robots de escritorio) ----------
  #cortarRutina() {
    this.rutinaId++;
    this.ajuste = null;
    this.guino = [1, 1];
    this.svg.classList.remove('estira', 'cabecea', 'salta');
  }

  #clase(nombre, ms) {
    this.svg.classList.remove(nombre);
    void this.svg.getBoundingClientRect();
    this.svg.classList.add(nombre);
    setTimeout(() => this.svg.classList.remove(nombre), ms);
  }

  simbolo(texto, x, y, clase = 'flota') {
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', x);
    t.setAttribute('y', y);
    t.setAttribute('class', 'simbolo ' + clase);
    t.textContent = texto;
    this.svg.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  // Cada paso: { a: ajustes de cara, g: [ojoIzq, ojoDer], c: clase CSS, s: [símbolo, x, y], ms }
  async #jugar(pasos, despierto = false) {
    const id = ++this.rutinaId;
    const base = this.base;
    for (const p of pasos) {
      if (id !== this.rutinaId || (despierto ? this.base !== base : this.base !== 'durmiendo')) return;
      this.ajuste = p.a ? { ...EXPRESIONES[despierto ? base : 'durmiendo'], ...p.a } : null;
      this.guino = p.g || [1, 1];
      if (p.c) this.#clase(p.c, p.ms + 200);
      if (p.s) this.simbolo(...p.s);
      await new Promise((r) => setTimeout(r, p.ms));
    }
    if (id === this.rutinaId) {
      this.ajuste = null;
      this.guino = [1, 1];
    }
  }

  static RUTINAS = {
    bostezo: [
      { a: { open: 0.25, mw: 26, mo: 18, mc: 0, lookY: -0.3 }, ms: 500 },
      { a: { open: 0.15, mw: 34, mo: 38, mc: 0, lookY: -0.4 }, c: 'estira', ms: 1300 },
      { a: { open: 0.05, mw: 22, mo: 0, mc: 4 }, ms: 600 },
    ],
    espiar: [
      { a: { open: 0.7, lookX: 0 }, g: [0.08, 1], ms: 500 },
      { a: { open: 0.7, lookX: -0.9 }, g: [0.08, 1], ms: 900 },
      { a: { open: 0.7, lookX: 0.9 }, g: [0.08, 1], ms: 900 },
      { a: { open: 0.05 }, ms: 400 },
    ],
    sueno: [
      { a: { open: 0.05, mw: 46, mc: 16 }, s: ['♥', 285, 85], ms: 900 },
      { a: { open: 0.05, mw: 50, mc: 18 }, s: ['♥', 310, 95], ms: 1500 },
    ],
    silbar: [
      { a: { open: 0.45, lookY: -0.8, lookX: 0.4, mw: 14, mo: 10, mc: 0 }, s: ['♪', 228, 225], ms: 700 },
      { a: { open: 0.45, lookY: -0.8, lookX: -0.4, mw: 14, mo: 12, mc: 0 }, s: ['♫', 236, 210], ms: 700 },
      { a: { open: 0.45, lookY: -0.8, lookX: 0.2, mw: 14, mo: 10, mc: 0 }, s: ['♪', 230, 220], ms: 900 },
      { a: { open: 0.05 }, ms: 400 },
    ],
    cabeceo: [
      { a: { open: 0.05, lookY: 0.6 }, c: 'cabecea', ms: 1400 },
      { a: { open: 0.55, lookY: -0.2 }, ms: 500 },
      { a: { open: 0.05 }, ms: 500 },
    ],
    estirarse: [
      { a: { open: 0.3, mw: 30, mo: 6, mc: 6 }, ms: 400 },
      { a: { open: 1.15, smile: 0.4, mw: 70, mo: 10, mc: 18 }, c: 'estira', ms: 1200 },
      { a: { open: 0.05, mc: 6 }, ms: 500 },
    ],
    ronquido: [
      { a: { open: 0.05, mw: 18, mo: 8, mc: 0 }, s: ['○', 222, 250, 'burbuja'], ms: 2000 },
      { a: { open: 0.05 }, ms: 400 },
    ],
    curioso: [
      { a: { open: 0.4, lookX: 0.8, lookY: 0.5 }, ms: 700 },
      { a: { open: 0.6, lookX: 0.8, lookY: 0.5 }, s: ['?', 330, 80], ms: 1100 },
      { a: { open: 0.05 }, ms: 500 },
    ],
  };

  // Gestos estando despierto (escuchando): mira alrededor, tararea, guiña, ladea la cabeza.
  static DESPIERTO = {
    mirar: [
      { a: { lookX: -0.9, lookY: -0.2 }, ms: 700 },
      { a: { lookX: 0.9, lookY: -0.2 }, ms: 800 },
      { a: { lookX: 0, lookY: 0 }, ms: 300 },
    ],
    tararear: [
      { a: { open: 0.6, smile: 0.3, mw: 20, mo: 6, mc: 4 }, s: ['♪', 230, 220], ms: 700 },
      { a: { open: 0.6, smile: 0.3, mw: 20, mo: 8, mc: 4 }, s: ['♫', 240, 205], ms: 800 },
    ],
    guino: [{ a: { smile: 0.2, mc: 14, mw: 50 }, g: [1, 0.06], ms: 450 }],
    ladear: [{ a: { lookX: 0.4 }, c: 'ladea', ms: 1200 }],
    parpadeoDoble: [
      { g: [0.06, 0.06], ms: 110 },
      { g: [1, 1], ms: 150 },
      { g: [0.06, 0.06], ms: 110 },
    ],
  };

  // Reacciones que se pueden pedir (desde las acciones o "pon cara de...").
  reaccionar(nombre) {
    const n = String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const simb = (lista, ms = 260) => lista.forEach(([t, x, y], i) => setTimeout(() => this.simbolo(t, x, y), i * ms));
    switch (n) {
      case 'guino':
        return this.#jugar(Cara.DESPIERTO.guino, true), true;
      case 'asentir':
        return this.#clase('asiente', 900), true;
      case 'negar':
        return this.#clase('niega', 900), true;
      case 'celebrar':
        this.expresar('feliz', 2200);
        this.#clase('salta', 700);
        simb([['✦', 90, 70], ['★', 310, 60], ['✦', 200, 30], ['★', 60, 150], ['✦', 340, 150]], 120);
        return true;
      case 'risa':
        this.expresar('risa', 2000);
        this.#clase('rie', 1400);
        simb([['ja', 300, 80], ['ja', 330, 110]], 350);
        return true;
      case 'enamorado':
        this.expresar('enamorado', 2600);
        simb([['♥', 110, 70], ['♥', 290, 70], ['♥', 200, 40]], 300);
        return true;
      case 'confundido':
        this.expresar('confundido', 2200);
        this.#clase('ladea', 1400);
        simb([['?', 320, 70]]);
        return true;
      default:
        return this.expresar(n, 2600);
    }
  }

  // ---------- Qué está haciendo (ícono sobre la cabeza + ojos que leen) ----------
  haciendo(nombre) {
    this.svg.querySelector('.icono-trabajo')?.remove();
    this.svg.querySelectorAll('.prop').forEach((e) => e.remove());
    this.svg.classList.remove('con-icono');
    if (nombre == null) {
      this.leyendo = false;
      return;
    }
    const ICONO = {
      gmail: '✉️', calendario: '📅', crear_evento: '📅', clima: '⛅', festivos: '🎉', buscar_info: '🔍', buscar_notas: '🔍', mostrar_notas: '📝',
      guardar_nota: '📝', recordar_dato: '🧠', recordatorio: '⏰', temporizador: '⏱', modo_enfoque: '🍅', musica: '🎵', enviar_telegram: '📨',
      notion: '📓', respaldo_drive: '☁️', tasa_cambio: '💱', agregar_tarea: '✅', completar_tarea: '✅', ver_tareas: '✅', buenos_dias: '☀️',
      cierre_del_dia: '🌙', informe_tiempo: '📊', empezar_trabajo: '⏱', terminar_trabajo: '⏱', trabajo_mac: '💻', casa: '💡',
    };
    this.leyendo = /gmail|calendario|buscar|festivos|clima|notas|tareas|informe|tasa|buenos|cierre/.test(nombre);
    const ic = ICONO[nombre];
    if (!ic) return;
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', 200);
    t.setAttribute('y', 44);
    t.setAttribute('class', 'icono-trabajo');
    t.textContent = ic;
    this.svg.appendChild(t);
    this.svg.classList.add('con-icono');
    // Un objeto con el que "trabaja": lupa que pasa por los ojos, lápiz que escribe, reloj que tiembla.
    const PROP = [
      [/buscar|gmail|festivos|sheets|clima|tareas|notas|informe|calendario|tasa/, '🔍', 'prop-lupa', 200, 140],
      [/guardar_nota|agregar_tarea|recordar_dato|notion|crear_evento|completar/, '✏️', 'prop-lapiz', 300, 250],
      [/recordatorio|temporizador|modo_enfoque|pausas/, '⏰', 'prop-reloj', 320, 200],
      [/enviar_telegram|respaldo_drive/, '📤', 'prop-envio', 320, 220],
    ].find(([re]) => re.test(nombre));
    if (PROP) {
      const p = document.createElementNS(NS, 'text');
      p.setAttribute('x', PROP[3]);
      p.setAttribute('y', PROP[4]);
      p.setAttribute('class', 'prop ' + PROP[2]);
      p.textContent = PROP[1];
      this.svg.appendChild(p);
    }
  }

  // Audífonos mientras pone música.
  audifonos(ms = 9000) {
    this.svg.querySelector('.audifonos')?.remove();
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'audifonos');
    g.innerHTML = '<path d="M62 150 C62 20 338 20 338 150" /><rect x="44" y="122" width="34" height="62" rx="14" /><rect x="322" y="122" width="34" height="62" rx="14" />';
    this.svg.appendChild(g);
    this.simbolo('♪', 330, 100);
    setTimeout(() => this.simbolo('♫', 70, 100), 500);
    clearTimeout(this._aud);
    this._aud = setTimeout(() => g.remove(), ms);
  }

  // Mira hacia un punto de la pantalla (p. ej. la tarjeta que acaba de salir) por un momento.
  mirarHacia(x, y, ms = 1500) {
    if (this.base === 'durmiendo') return;
    this.siguiendo = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
    clearTimeout(this._mira);
    this._mira = setTimeout(() => (this.siguiendo = null), ms);
  }

  // ---------- Juegos cuando está aburrido: pelota, perseguir una lucecita, torre de bloques ----------
  async #escena(nombre) {
    const id = ++this.rutinaId;
    const base = this.base;
    const vigente = () => id === this.rutinaId && this.base === base && !document.hidden;
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'escena');
    this.svg.appendChild(g);
    const el = (tag, attrs) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      g.appendChild(e);
      return e;
    };
    const animar = (ms, paso) =>
      new Promise((listo) => {
        const t0 = performance.now();
        const f = (t) => {
          if (!vigente()) return listo(false);
          const p = Math.min(1, (t - t0) / ms);
          paso(p, t - t0);
          if (p < 1) requestAnimationFrame(f);
          else listo(true);
        };
        requestAnimationFrame(f);
      });
    const despierto = { ...EXPRESIONES.escuchando, open: 1.05, smile: 0.25, mw: 46, mc: 12 };
    this.ajuste = despierto;
    const mirar = (x, y) => (this.siguiendo = { x: (x - 200) / 180, y: (y - 140) / 140 });
    try {
      if (nombre === 'pelota') {
        const bola = el('circle', { r: 11, class: 'pelota' });
        let ok = await animar(3800, (p, ms) => {
          const x = -20 + p * 440;
          const y = 288 - Math.abs(Math.sin(ms / 260)) * 70;
          bola.setAttribute('cx', x);
          bola.setAttribute('cy', y);
          mirar(x, y);
        });
        if (ok) {
          this.reaccionar('risa');
          await new Promise((r) => setTimeout(r, 1200));
        }
      } else if (nombre === 'perseguir') {
        const luz = el('circle', { r: 5, class: 'lucecita' });
        let x = 60;
        let y = 60;
        let ok = await animar(4200, (p, ms) => {
          x = 200 + 160 * Math.sin(ms / 520) * (1 - p * 0.9);
          y = 70 + 45 * Math.sin(ms / 330) + p * 150;
          luz.setAttribute('cx', x);
          luz.setAttribute('cy', y);
          mirar(x, y);
          this.ajuste = { ...despierto, mo: p > 0.85 ? 26 : 0, mw: p > 0.85 ? 30 : 46 }; // abre la boca para atraparla
        });
        if (ok) {
          luz.remove();
          this.siguiendo = null;
          this.ajuste = null;
          this.reaccionar('celebrar');
          await new Promise((r) => setTimeout(r, 1500));
        }
      } else if (nombre === 'torre') {
        const colores = ['#ff5a5a', '#ffd25a', '#5ab0ff', '#6be675', '#c77dff'];
        const bloques = [];
        for (let i = 0; i < colores.length && vigente(); i++) {
          const destino = 286 - i * 18;
          const b = el('rect', { x: 330, y: -20, width: 36, height: 16, rx: 3, fill: colores[i], class: 'bloque-lego' });
          bloques.push(b);
          await animar(550, (p) => {
            const rebote = p > 0.85 ? Math.sin((p - 0.85) * 40) * 3 : 0;
            const y = -20 + (destino - -20) * Math.min(1, p / 0.85) - rebote;
            b.setAttribute('y', y);
            mirar(348, y);
          });
          await new Promise((r) => setTimeout(r, 250));
        }
        if (vigente()) {
          this.ajuste = { ...despierto, smile: 0.4, mc: 18 };
          this.simbolo('✦', 350, 170);
          await new Promise((r) => setTimeout(r, 700));
          // Se tambalea y se cae.
          await animar(900, (p) => g.setAttribute('transform', `rotate(${Math.sin(p * 18) * 6 * p} 348 290)`));
          await animar(700, (p) => bloques.forEach((b, i) => b.setAttribute('transform', `translate(${(i - 2) * 30 * p} ${p * p * 120}) rotate(${(i - 2) * 40 * p} 348 ${286 - i * 18})`)));
          this.ajuste = null;
          this.reaccionar('sorprendido');
          await new Promise((r) => setTimeout(r, 900));
          this.reaccionar('risa');
          await new Promise((r) => setTimeout(r, 1300));
        }
      }
    } finally {
      g.remove();
      if (id === this.rutinaId) {
        this.siguiendo = null;
        this.ajuste = null;
      }
    }
  }

  jugarEscena(nombre) {
    return this.#escena(nombre);
  }

  #programarJuegos() {
    const sig = () =>
      setTimeout(() => {
        const juegos = ['pelota', 'perseguir', 'torre'];
        // Juegos solo cuando está dormido/aburrido, no mientras conversan.
        if (!this.temporal && !document.hidden && this.base === 'durmiendo' && Math.random() < 0.3) {
          // Aburrido: se pone a jugar.
          this.#escena(juegos[Math.floor(Math.random() * juegos.length)]);
        } else if (!this.temporal && !document.hidden) {
          if (this.base === 'durmiendo') {
            const nombres = Object.keys(Cara.RUTINAS);
            this.#jugar(Cara.RUTINAS[nombres[Math.floor(Math.random() * nombres.length)]]);
          } else if (this.base === 'escuchando') {
            // Esperando después de responder: si nadie habla, se entretiene (y juega si pasa más rato).
            const quieto = Date.now() - this.ultimaAtencion;
            if (quieto > 15000 && Math.random() < 0.5) this.#escena(juegos[Math.floor(Math.random() * juegos.length)]);
            else if (quieto > 6000) {
              const nombres = Object.keys(Cara.DESPIERTO);
              this.#jugar(Cara.DESPIERTO[nombres[Math.floor(Math.random() * nombres.length)]], true);
            }
          }
        }
        sig();
      }, this.base === 'escuchando' ? 4000 + Math.random() * 4000 : 12000 + Math.random() * 13000);
    sig();
  }

  jugarYa(nombre) {
    return this.#jugar(Cara.RUTINAS[nombre]);
  }

  #construir() {
    const el = (tag, attrs, parent = this.svg) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      parent.appendChild(e);
      return e;
    };
    this.svg.setAttribute('viewBox', '0 0 400 300');
    // Los párpados son máscaras (no figuras negras encima), así el brillo sigue la forma real del ojo.
    const defs = el('defs', {});
    const brillo = el('g', { class: 'brillo' });
    this.ojos = [130, 270].map((cx, i) => {
      const mask = el('mask', { id: `parpados${i}`, maskUnits: 'userSpaceOnUse', x: 0, y: -100, width: 400, height: 500 }, defs);
      el('rect', { x: 0, y: -100, width: 400, height: 500, fill: '#fff' }, mask);
      const tapaArriba = el('polygon', { fill: '#000' }, mask);
      const tapaAbajo = el('ellipse', { fill: '#000' }, mask);
      const g = el('g', { class: 'ojo', mask: `url(#parpados${i})` }, brillo);
      return { cx, bola: el('rect', { class: 'bola' }, g), tapaArriba, tapaAbajo };
    });
    this.boca = el('path', { class: 'boca' }, brillo);
    // Puntitos que rebotan sobre la cabeza mientras piensa o hace algo.
    const cargando = el('g', { class: 'cargando' });
    [170, 200, 230].forEach((x, i) => el('circle', { cx: x, cy: 30, r: 7, style: `--d:${i * 0.15}s` }, cargando));
    this.zzz = el('text', { class: 'zzz', x: 300, y: 70 });
    this.zzz.textContent = 'z z z';
  }

  #programarParpadeo() {
    const sig = () => {
      setTimeout(() => {
        if (this.base !== 'durmiendo') {
          this.parpadeo = 0.06;
          setTimeout(() => (this.parpadeo = 1), 130);
        }
        sig();
      }, 2500 + Math.random() * 4000);
    };
    sig();
  }

  #programarMirada() {
    setInterval(() => {
      const quieto = this.base === 'escuchando' || this.base === 'durmiendo';
      this.mirada = quieto || Math.random() < 0.5 ? { x: 0, y: 0 } : { x: (Math.random() - 0.5) * 0.8, y: (Math.random() - 0.5) * 0.4 };
    }, 3000);
  }

  #frame = (t) => {
    if (this.cada > 1 && this.cuadro++ % this.cada) return requestAnimationFrame(this.#frame);
    const obj = { ...(this.temporal ? EXPRESIONES[this.temporal] : this.ajuste || EXPRESIONES[this.base]) };
    this.g = this.g.map((v, i) => lerp(v, this.guino[i], 0.2));
    this.svg.classList.toggle('juega', !!this.ajuste && this.ajuste.open > 0.2);
    const voz = this.nivelVoz();
    if (this.base === 'hablando') {
      obj.mo = Math.min(42, voz * 70);
      obj.mw += voz * 14;
    }
    if (this.base === 'escuchando') obj.open += this.nivelMic() * 0.25;
    if (this.base === 'durmiendo') obj.open += Math.sin(t / 900) * 0.02;
    if (this.siguiendo) {
      obj.lookX = this.siguiendo.x;
      obj.lookY = this.siguiendo.y;
    } else if (this.leyendo && this.base === 'pensando') {
      obj.lookX = Math.sin(t / 260) * 0.8;
      obj.lookY = 0.35;
    } else {
      obj.lookX += this.mirada.x;
      obj.lookY += this.mirada.y;
    }

    const k = this.base === 'hablando' ? 0.45 : 0.16;
    for (const key in obj) this.p[key] = lerp(this.p[key], obj[key], key === 'mo' ? k : 0.16);
    this.#dibujar();
    requestAnimationFrame(this.#frame);
  };

  #dibujar() {
    const p = this.p;
    const w = 78;
    const hMax = 112;
    const cy = 130 + p.lookY * 14;
    this.ojos.forEach((o, i) => {
      const h = Math.max(4, hMax * p.open * this.parpadeo * this.g[i]);
      const cx = o.cx + p.lookX * 18;
      const x = cx - w / 2;
      const y = cy - h / 2;
      Object.entries({ x, y, width: w, height: h, rx: Math.min(w / 2, h / 2) }).forEach(([k, v]) => o.bola.setAttribute(k, v.toFixed(1)));
      // Párpado superior: inclinado hacia afuera (triste) o hacia adentro (bravo/enfocado).
      const lado = i === 0 ? -1 : 1; // -1 ojo izquierdo
      const caidaTriste = p.sad * 40;
      const caidaBravo = p.angry * 40;
      const yIn = y - 2 + caidaBravo;
      const yOut = y - 2 + caidaTriste;
      const xIn = cx - lado * (w / 2 + 6);
      const xOut = cx + lado * (w / 2 + 6);
      o.tapaArriba.setAttribute('points', `${xIn},${y - 80} ${xOut},${y - 80} ${xOut},${yOut} ${xIn},${yIn}`);
      // Párpado inferior: una elipse que sube y deja los ojos en forma de ^^.
      o.tapaAbajo.setAttribute('cx', cx.toFixed(1));
      o.tapaAbajo.setAttribute('cy', (y + h + 66 - p.smile * h * 1.1).toFixed(1));
      o.tapaAbajo.setAttribute('rx', w * 0.95);
      o.tapaAbajo.setAttribute('ry', 60);
    });
    const bx = 200 + p.lookX * 10;
    const by = 238 + p.lookY * 6;
    const x1 = bx - p.mw / 2;
    const x2 = bx + p.mw / 2;
    const arriba = by + p.mc - p.mo * 0.6;
    const abajo = by + p.mc + p.mo * 0.95;
    this.boca.setAttribute('d', `M${x1.toFixed(1)},${by.toFixed(1)} Q${bx.toFixed(1)},${arriba.toFixed(1)} ${x2.toFixed(1)},${by.toFixed(1)} Q${bx.toFixed(1)},${abajo.toFixed(1)} ${x1.toFixed(1)},${by.toFixed(1)}Z`);
    this.boca.classList.toggle('abierta', p.mo > 3);
  }
}
