// Escucha siempre (mientras Troco duerme) y lo despierta cuando oye su nombre.
// Usa el reconocimiento de voz de Chrome: el audio pasa por Google mientras escucha.
const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zñ0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Variantes de cómo el reconocedor escribe "Troco".
// (Lo que el reconocedor escribe cuando dices "Troco": varía mucho.)
const VARIANTES = 'tro+c+o|tro+k+o|tro+ck+o|tro+qu?o|tro+cc+o|tro+c+os|tro+ku|droco|trocho|tro co|tro ko';
const SALUDO = '(?:hola|ola|oye|oe|ey|hey|ei|ay|buenas|buenos dias|buenas tardes|buenas noches)';
// Solo cuentan si van después de un saludo (solas son palabras normales).
const PARECIDAS = '(?:toco|tocko|toko|tokyo|roco|poco|choco|troca|trucco|truco)';

export function crearDetector(nombre = 'Troco') {
  const propio = norm(nombre);
  const nombres = `(?:${VARIANTES}${propio && propio !== 'troco' ? '|' + propio.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : ''})`;
  // "Troco" (y variantes) en cualquier parte; "toco/tocko" solo después de un saludo.
  const re = new RegExp(`(?:^|\\s)(?:${SALUDO}\\s*)?${nombres}(?:\\s|$)|(?:^|\\s)${SALUDO}\\s*${PARECIDAS}(?:\\s|$)`);
  return (texto) => {
    const t = norm(texto);
    const m = t.match(re);
    if (!m) return null;
    return { resto: t.slice(m.index + m[0].length).trim() };
  };
}

export class Oido {
  constructor({ nombre, alOir, alEstado, alEscuchar, alMic }) {
    this.alMic = alMic; // true cuando el micrófono de verdad está captando
    this.detectar = crearDetector(nombre);
    this.alOir = alOir;
    this.alEstado = alEstado || (() => {});
    this.alEscuchar = alEscuchar || (() => {}); // lo que va oyendo (para mostrarlo en pantalla)
    this.activo = false;
    this.rec = null;
    this.espera = 300;
  }

  disponible() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  async iniciar() {
    if (this.activo || !this.disponible()) return;
    this.activo = true;
    this.alEstado(true);
    // Abre y suelta el micrófono una vez (como hace la conversación, que sí funciona en Android).
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
    if (!this.activo) return;
    this.ultimaSenal = Date.now();
    // Vigilante: en Android el reconocedor a veces queda "vivo" pero sordo; si no da señales, se reinicia.
    clearInterval(this._vigia);
    this._vigia = setInterval(() => {
      if (this.activo && Date.now() - this.ultimaSenal > 12000) {
        this.reinicios = (this.reinicios || 0) + 1;
        const r = this.rec;
        this.rec = null;
        try {
          r?.abort();
        } catch {}
        this.ultimaSenal = Date.now();
        this.#ciclo();
      }
    }, 3000);
    this.#ciclo();
  }

  parar() {
    this.activo = false;
    clearInterval(this._vigia);
    clearTimeout(this._t);
    clearTimeout(this._fin);
    const r = this.rec;
    this.rec = null;
    try {
      r?.abort();
    } catch {}
    this.alEstado(false);
  }

  #ciclo() {
    if (!this.activo) return;
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new R();
    this.rec = rec;
    rec.lang = 'es-CO';
    // Frase por frase (no "continuo"): en Android el modo continuo falla; así funciona igual que la conversación.
    rec.continuous = false;
    rec.interimResults = true;
    let oido = false;
    let texto = '';
    const senal = () => (this.ultimaSenal = Date.now());
    rec.onstart = senal;
    rec.onaudiostart = () => {
      senal();
      this.alMic?.(true);
    };
    rec.onaudioend = () => this.alMic?.(false);
    const disparar = () => {
      if (!this.activo || this.rec !== rec) return;
      const m = this.detectar(texto);
      this.parar();
      this.alOir(m ? m.resto : '');
    };
    rec.onresult = (e) => {
      senal();
      texto = [...e.results].map((r) => r[0].transcript).join(' ');
      const final = e.results[e.results.length - 1].isFinal;
      this.alEscuchar(texto, final);
      if (!oido && this.detectar(texto)) {
        oido = true;
        // Lo oyó: espera un momento por si sigue la frase ("Troco, pon un timer...").
        this._fin = setTimeout(disparar, 1800);
      }
      if (oido && final) {
        clearTimeout(this._fin);
        disparar();
      }
    };
    rec.onerror = (e) => {
      senal();
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.parar();
        this.alEstado(false, 'Necesito permiso del micrófono para escucharte siempre.');
      } else if (e.error === 'network') {
        this.espera = 5000;
        this.alEscuchar('', false, 'sin internet para el reconocimiento de voz');
      } else if (e.error === 'audio-capture') {
        this.espera = 1500;
        this.alEscuchar('', false, 'el micrófono está ocupado');
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') this.alEscuchar('', false, e.error);
    };
    rec.onend = () => {
      senal();
      this.alMic?.(false);
      if (this.rec !== rec) return;
      if (oido) return disparar();
      this.rec = null;
      this._t = setTimeout(() => this.#ciclo(), this.espera);
      this.espera = 300;
    };
    try {
      rec.start();
    } catch {
      this._t = setTimeout(() => this.#ciclo(), 1000);
    }
  }
}
