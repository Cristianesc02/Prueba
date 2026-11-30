// Si Troco corre dentro de la app de Android, usa el oído y la voz del sistema
// (escucha sin tocar, todas las voces, sin "bip"). En Chrome usa los del navegador.
const N = window.TrocoNativo;
export const esApp = !!N;

if (N) {
  const oyentes = new Map();
  const frases = new Map();
  let n = 0;
  const resultado = (texto, final) => ({ resultIndex: 0, results: [Object.assign([{ transcript: texto }], { isFinal: final })] });

  window.__trocoNativo = (e) => {
    if (e.tipo === 'oido') {
      const r = oyentes.get(e.id);
      if (!r) return;
      if (e.evento === 'start') r.onstart?.();
      else if (e.evento === 'audiostart') r.onaudiostart?.();
      else if (e.evento === 'soundstart') r.onsoundstart?.();
      else if (e.evento === 'soundend') r.onsoundend?.();
      else if (e.evento === 'parcial') r.onresult?.(resultado(e.dato, false));
      else if (e.evento === 'final') e.dato && r.onresult?.(resultado(e.dato, true));
      else if (e.evento === 'error') r.onerror?.({ error: e.dato });
      else if (e.evento === 'end') {
        oyentes.delete(e.id);
        r.onaudioend?.();
        r.onend?.();
      }
    } else if (e.tipo === 'voz') {
      const u = frases.get(e.id);
      if (e.evento === 'voces') return window.dispatchEvent(new Event('trocovoces'));
      if (!u) return;
      if (e.evento === 'start') u.onstart?.({});
      else if (e.evento === 'boundary') u.onboundary?.({});
      else if (e.evento === 'end') {
        frases.delete(e.id);
        u.onend?.({});
      } else if (e.evento === 'error') {
        frases.delete(e.id);
        u.onerror?.({ error: e.dato });
      }
    }
  };

  window.trocoReconocimiento = class {
    constructor() {
      this.lang = 'es-CO';
      this.continuous = false;
      this.interimResults = true;
    }
    start() {
      this._id = 'r' + ++n;
      oyentes.set(this._id, this);
      N.escuchar(this._id, this.lang);
    }
    stop() {
      N.dejarDeEscuchar(false);
    }
    abort() {
      const id = this._id;
      N.dejarDeEscuchar(true);
      setTimeout(() => {
        if (oyentes.delete(id)) this.onend?.();
      }, 0);
    }
  };

  window.trocoFrase = class {
    constructor(text) {
      this.text = text;
      this.voice = null;
      this.lang = 'es-US';
      this.pitch = 1;
      this.rate = 1;
    }
  };

  window.trocoSintesis = {
    speak(u) {
      const id = 'v' + ++n;
      frases.set(id, u);
      N.hablar(id, u.text, u.voice?.name || '', u.pitch, u.rate, true);
    },
    cancel() {
      N.callar();
      const pendientes = [...frases.values()];
      frases.clear();
      pendientes.forEach((u) => u.onerror?.({ error: 'canceled' }));
    },
    getVoices() {
      try {
        return JSON.parse(N.voces()).map((v) => ({ name: v.name, lang: v.lang, localService: !v.red, default: false }));
      } catch {
        return [];
      }
    },
    addEventListener(tipo, fn) {
      if (tipo === 'voiceschanged') window.addEventListener('trocovoces', fn);
    },
  };
}

export const Reconocimiento = () => window.trocoReconocimiento || window.SpeechRecognition || window.webkitSpeechRecognition;
export const sintesis = () => window.trocoSintesis || window.speechSynthesis;
export const Frase = () => window.trocoFrase || window.SpeechSynthesisUtterance;

// Alarmas del sistema (solo en la app): suenan con notificación aunque Troco esté cerrado.
export const alarmas = {
  disponible: () => !!N?.programarAlarma,
  programar(id, fin, titulo, texto, repetir) {
    try {
      N?.programarAlarma?.(id, fin, titulo, texto || '', repetir ? JSON.stringify(repetir) : '');
    } catch {}
  },
  cancelar(id) {
    try {
      N?.cancelarAlarma?.(id);
    } catch {}
  },
};
