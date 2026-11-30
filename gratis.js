// Modo gratis: sin pago ni tarjeta.
// Oído: reconocimiento de voz de Chrome · Cerebro: Groq (clave gratis, API compatible con OpenAI)
// · Voz: la voz del sistema de la tablet. Misma interfaz que SesionLive, así app.js no cambia.
import { Reconocimiento, sintesis, Frase } from './nativo.js';
import { pedirClaude } from './claude.js';
const GROQ = 'https://api.groq.com/openai/v1';
const PREFERIDOS = ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'moonshotai/kimi-k2-instruct', 'llama-3.1-8b-instant'];
const claveGroq = () => localStorage.getItem('troco.clave.groq') || '';
let modeloGroq = null;

export function errorGroq(status, msg = '') {
  if (status === 401 || /invalid api key/i.test(msg)) return 'La clave de Groq no es válida. Revísala en ⚙.';
  if (status === 429) return 'Groq dice que vas muy rápido o se acabó el gratis de hoy. Espera un momento.';
  return msg || `Error ${status}`;
}

// Le pregunta a Groq qué modelos tiene la clave y escoge el mejor para conversar con acciones.
export async function elegirModeloGroq(clave = claveGroq()) {
  const r = await fetch(`${GROQ}/models`, { headers: { Authorization: `Bearer ${clave}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(errorGroq(r.status, j.error?.message));
  const ids = (j.data || []).map((m) => m.id);
  modeloGroq = PREFERIDOS.find((m) => ids.includes(m)) || ids.find((m) => /llama|gpt-oss|qwen/.test(m) && !/guard|whisper|tts|prompt/.test(m)) || null;
  if (!modeloGroq) throw new Error('Tu clave de Groq no tiene modelos de chat.');
  return modeloGroq;
}

// Convierte las declaraciones estilo Gemini (tipos en mayúscula) al formato OpenAI.
export function aOpenAI(decl) {
  const conv = (s) => {
    if (!s || typeof s !== 'object') return s;
    const o = Array.isArray(s) ? s.map(conv) : { ...s };
    if (!Array.isArray(o)) {
      if (typeof o.type === 'string') o.type = o.type.toLowerCase();
      for (const k in o) if (typeof o[k] === 'object') o[k] = conv(o[k]);
    }
    return o;
  };
  return decl.map((d) => ({ type: 'function', function: { name: d.name, description: d.description, parameters: conv(d.parameters) } }));
}

export async function pedirLLM(messages, tools) {
  let aj = {};
  try {
    aj = JSON.parse(localStorage.getItem('troco.ajustes.v1') || '{}');
  } catch {}
  if (aj.motor === 'claude') return pedirClaude(messages, tools, aj.modeloClaude || 'claude-opus-5-5');
  if (!claveGroq()) throw new Error('Falta la clave gratis de Groq: ponla en ⚙.');
  if (!modeloGroq) await elegirModeloGroq();
  messages = messages.map(({ _claude, ...m }) => m); // Groq no conoce lo propio de Claude
  const body = { model: modeloGroq, messages, temperature: 0.7, max_tokens: 400 };
  if (tools?.length) body.tools = tools;
  let ultimoError;
  for (let intento = 0; intento < 3; intento++) {
    try {
      const r = await fetch(`${GROQ}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${claveGroq()}` },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) throw Object.assign(new Error(errorGroq(401)), { final: true });
      if (!r.ok) throw new Error(errorGroq(r.status, j.error?.message));
      return j.choices[0].message;
    } catch (e) {
      ultimoError = e;
      if (e.final) break;
      await new Promise((res) => setTimeout(res, 1200 * (intento + 1)));
    }
  }
  throw new Error(ultimoError.final ? ultimoError.message : 'Groq no respondió (' + ultimoError.message + '). Revisa el internet.');
}

export async function resumirGratis(transcripcion) {
  const m = await pedirLLM([
    { role: 'system', content: 'Resume en máximo 2 frases, en español, lo que vale la pena recordar (decisiones, pendientes, gustos). Nada de contraseñas ni datos sensibles. Si no hay nada útil, responde solo: NADA.' },
    { role: 'user', content: transcripcion },
  ]);
  const t = (m.content || '').trim();
  return t && !/^NADA\.?$/i.test(t) ? t : null;
}

export function vocesDelSistema() {
  return sintesis().getVoices().filter((v) => v.lang?.toLowerCase().startsWith('es'));
}

// Las voces de Google en español de EE. UU. suelen ser las más naturales en Android.
// Voces masculinas de Google en español (código interno de Android), en orden de preferencia.
const MASCULINAS = ['es-us-x-esd-network', 'es-us-x-esd-local', 'es-es-x-eed-network', 'es-es-x-eed-local', 'es-es-x-eea-network'];
export function elegirVoz(nombre) {
  const voces = vocesDelSistema();
  const buena = (v) => /google|natural|neural|online/i.test(v.name);
  return (
    voces.find((v) => v.name === nombre) ||
    MASCULINAS.map((m) => voces.find((v) => v.name === m)).find(Boolean) ||
    voces.find((v) => /es[-_]US/i.test(v.lang) && buena(v)) ||
    voces.find((v) => /es[-_]US/i.test(v.lang)) ||
    voces.find((v) => /es[-_](CO|MX|419)/i.test(v.lang)) ||
    voces[0] ||
    null
  );
}

export function decirPrueba(texto, { vozSistema, tonoVoz = 0.9, velocidadVoz = 1.05 } = {}) {
  sintesis().cancel();
  const u = new (Frase())(texto);
  const v = elegirVoz(vozSistema);
  if (v) u.voice = v;
  u.lang = v?.lang || 'es-US';
  u.pitch = tonoVoz;
  u.rate = velocidadVoz;
  sintesis().speak(u);
}

export class SesionGratis {
  constructor(o) {
    Object.assign(this, o); // instrucciones, herramientas, ejecutar, on, vozSistema
    this.tools = aOpenAI(this.herramientas);
    this.historial = [];
    this.hablando = false;
    this.oyendo = false;
    this.activa = false;
    this.ultimaActividad = Date.now();
    this.pulso = 0;
  }

  nivelVoz() {
    if (!this.hablando) return 0;
    this.pulso *= 0.9;
    return Math.min(1, 0.18 + Math.abs(Math.sin(performance.now() / 70)) * 0.32 + this.pulso);
  }
  nivelMic() {
    return this.oyendo && this.sonido ? 0.4 + Math.random() * 0.3 : 0;
  }

  async iniciar() {
    const R = Reconocimiento();
    if (!R) throw new Error('Este navegador no tiene reconocimiento de voz. Usa Chrome.');
    if (!sintesis()) throw new Error('Este navegador no puede hablar. Usa Chrome.');
    // Pide el permiso del micrófono una vez (y lo suelta enseguida: el reconocimiento usa el suyo).
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    sintesis().getVoices();
    this.activa = true;
    this.#escuchar();
  }

  #escuchar() {
    if (!this.activa || this.hablando || this.pensando) return;
    const R = Reconocimiento();
    const rec = new R();
    this.rec = rec;
    rec.lang = 'es-CO'; // así entiende mejor el acento colombiano
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let final = '';
    let mostrado = '';
    rec.onstart = () => {
      this.oyendo = true;
      this.on.estado('escuchando');
    };
    rec.onsoundstart = () => (this.sonido = true);
    rec.onsoundend = () => (this.sonido = false);
    rec.onresult = (e) => {
      this.ultimaActividad = Date.now();
      let parcial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else parcial += e.results[i][0].transcript;
      }
      const texto = (final + parcial).trim();
      if (texto.startsWith(mostrado)) this.on.tuTexto(texto.slice(mostrado.length));
      else this.on.tuTexto(' ' + texto);
      mostrado = texto;
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.activa = false;
        this.on.cerrada('Necesito permiso para usar el micrófono.');
      } else if (e.error === 'network') this.on.aviso?.('Sin internet para entender la voz.');
    };
    rec.onend = () => {
      this.oyendo = false;
      this.sonido = false;
      if (this.rec !== rec) return;
      this.rec = null;
      if (final.trim()) this.#responder(final.trim());
      else setTimeout(() => this.#escuchar(), 250);
    };
    try {
      rec.start();
    } catch {
      setTimeout(() => this.#escuchar(), 500);
    }
  }

  async #responder(texto, esAviso = false) {
    if (!this.activa) return;
    this.pensando = true;
    this.on.estado('pensando');
    this.on.trabajando?.('');
    this.historial.push({ role: 'user', content: texto });
    this.historial = this.historial.slice(-24);
    while (this.historial.length && this.historial[0].role !== 'user') this.historial.shift();
    try {
      let respuesta = '';
      for (let vuelta = 0; vuelta < 4; vuelta++) {
        const msg = await pedirLLM([{ role: 'system', content: this.instrucciones }, ...this.historial], this.tools);
        if (!this.activa) return;
        if (msg.tool_calls?.length) {
          this.historial.push({ role: 'assistant', content: msg.content || null, tool_calls: msg.tool_calls, _claude: msg._claude });
          for (const tc of msg.tool_calls) {
            let args = {};
            try {
              args = JSON.parse(tc.function.arguments || '{}');
            } catch {}
            let r;
            this.on.trabajando?.(tc.function.name);
            try {
              r = await this.ejecutar(tc.function.name, args);
            } catch (e) {
              r = { ok: false, error: String(e.message || e) };
            }
            this.historial.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(r) });
          }
          continue;
        }
        respuesta = (msg.content || '').trim();
        this.historial.push({ role: 'assistant', content: respuesta, _claude: msg._claude });
        break;
      }
      this.pensando = false;
      this.on.trabajando?.(null);
      if (respuesta) await this.#decir(respuesta);
    } catch (e) {
      this.pensando = false;
      this.on.trabajando?.(null);
      this.on.aviso?.(e.message);
      this.historial.pop();
    }
    this.ultimaActividad = Date.now();
    this.#escuchar();
  }

  #decir(texto) {
    const limpio = texto.replace(/[*_#`>]+/g, '').replace(/\[(.*?)\]\(.*?\)/g, '$1').replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trim();
    const frases = limpio.match(/[^.!?¿¡]+[.!?]*|[¿¡][^?!]+[?!]/g) || [limpio];
    const voz = elegirVoz(this.vozSistema);
    this.hablando = true;
    this.on.estado('hablando');
    this.on.suTexto(limpio);
    return new Promise((resolve) => {
      let pendientes = 0;
      const fin = () => {
        if (--pendientes <= 0) {
          this.hablando = false;
          this.ultimaActividad = Date.now();
          this.on.estado('escuchando');
          resolve();
        }
      };
      this._fin = () => {
        pendientes = 0;
        fin();
      };
      for (const f of frases.map((x) => x.trim()).filter(Boolean)) {
        const u = new (Frase())(f);
        if (voz) u.voice = voz;
        u.lang = voz?.lang || 'es-US';
        u.rate = this.velocidadVoz ?? 1.05;
        u.pitch = this.tonoVoz ?? 0.9;
        u.onboundary = () => (this.pulso = 0.35);
        u.onend = fin;
        u.onerror = (e) => {
          if (e.error === 'not-allowed') this.on.aviso?.('Toca la pantalla una vez para que pueda hablar.');
          fin();
        };
        pendientes++;
        sintesis().speak(u);
      }
      if (!pendientes) fin();
      // Seguro por si el navegador no avisa que terminó.
      setTimeout(() => this.hablando && this._fin?.(), 4000 + limpio.length * 120);
    });
  }

  saludar() {
    const frases = ['¿Sí? Dime.', '¡Hola! ¿Qué necesitas?', 'Aquí estoy, parce.', '¿Qué más? Dime.'];
    const r = this.rec;
    this.rec = null;
    try {
      r?.abort();
    } catch {}
    this.#decir(frases[Math.floor(Math.random() * frases.length)]).then(() => this.#escuchar());
  }

  estaHablando() {
    return this.hablando || this.pensando;
  }

  callar() {
    sintesis().cancel();
    this._fin?.();
  }

  avisar(texto) {
    if (this.rec) {
      const r = this.rec;
      this.rec = null;
      try {
        r.abort();
      } catch {}
    }
    this.#responder(texto, true);
  }

  cerrar() {
    this.activa = false;
    sintesis().cancel();
    if (this.rec) {
      const r = this.rec;
      this.rec = null;
      try {
        r.abort();
      } catch {}
    }
  }
}
