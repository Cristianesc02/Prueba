import { corregirMaia } from './trabajo.js';
// Modo gratis: sin pago ni tarjeta.
// Oído: reconocimiento de voz de Chrome · Cerebro: Groq (clave gratis, API compatible con OpenAI)
// · Voz: la voz del sistema de la tablet. Misma interfaz que SesionLive, así app.js no cambia.
import { Reconocimiento, sintesis, Frase } from './nativo.js';
import { pedirClaude } from './claude.js';
import { accionesPara } from './tools.js';
const GROQ = 'https://api.groq.com/openai/v1';
// Primero los rápidos; los que "razonan" (gpt-oss) después y con razonamiento bajo.
const PREFERIDOS = ['llama-3.3-70b-versatile', 'moonshotai/kimi-k2-instruct', 'meta-llama/llama-4-scout-17b-16e-instruct', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'];
const claveGroq = () => localStorage.getItem('troco.clave.groq') || '';
let modeloGroq = null;
let modelosGroq = []; // en orden de preferencia
const enPausa = new Map(); // modelo → hasta cuándo no usarlo (se llenó su cupo)

const sinTildes = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zñ0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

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
  const extra = ids.filter((m) => /llama|gpt-oss|qwen|kimi/.test(m) && !/guard|whisper|tts|prompt|compound/.test(m) && !PREFERIDOS.includes(m));
  modelosGroq = [...PREFERIDOS.filter((m) => ids.includes(m)), ...extra];
  modeloGroq = modelosGroq[0] || null;
  if (!modeloGroq) throw new Error('Tu clave de Groq no tiene modelos de chat.');
  return modeloGroq;
}

// Cada modelo de Groq tiene su propio cupo gratis: si uno se llena, se usa el siguiente.
function modeloDisponible() {
  const ahora = Date.now();
  return modelosGroq.find((m) => !(enPausa.get(m) > ahora)) || null;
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
  let ultimoError;
  for (let intento = 0; intento < 6; intento++) {
    const modelo = modeloDisponible();
    if (!modelo) {
      // Todos llenos: se espera un poco (el cupo por minuto se libera solo).
      await new Promise((res) => setTimeout(res, 8000));
      enPausa.clear();
      continue;
    }
    const body = { model: modelo, messages, temperature: 0.6, max_tokens: 400 };
    if (/gpt-oss/.test(modelo)) body.reasoning_effort = 'low'; // responde más rápido
    if (tools?.length) body.tools = tools;
    try {
      const r = await fetch(`${GROQ}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${claveGroq()}` },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) throw Object.assign(new Error(errorGroq(401)), { final: true });
      if (r.status === 429 || r.status === 413) {
        // Se llenó el cupo de este modelo: por minuto (≈1 min) o del día (varias horas).
        const delDia = /per day|TPD|RPD|daily/i.test(j.error?.message || '');
        enPausa.set(modelo, Date.now() + (delDia ? 3 * 3600000 : 65000));
        ultimoError = new Error(errorGroq(429));
        continue;
      }
      if (r.status === 400 && /tool|function/i.test(j.error?.message || '')) {
        // El modelo armó mal la acción: se reintenta (a veces con otro modelo).
        enPausa.set(modelo, Date.now() + 20000);
        ultimoError = new Error(j.error?.message);
        continue;
      }
      if (!r.ok) throw new Error(errorGroq(r.status, j.error?.message));
      modeloGroq = modelo;
      return j.choices[0].message;
    } catch (e) {
      ultimoError = e;
      if (e.final) break;
      await new Promise((res) => setTimeout(res, 1200 * (intento + 1)));
    }
  }
  throw new Error(ultimoError?.final ? ultimoError.message : 'Groq está saturado ahora mismo. Intenta en un minuto, parce.');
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

  // Escucha una frase. Al terminar no responde de una: espera un momento por si sigues hablando
  // (Android corta en el primer silencio corto) y junta todo lo que digas.
  #escuchar(acumulado = '') {
    if (!this.activa || this.hablando || this.pensando) return;
    const R = Reconocimiento();
    const rec = new R();
    this.rec = rec;
    let espera = null;
    if (acumulado) {
      // Si la frase quedó "colgando" (termina en y, que, a las, para…), espera más.
      const colgando = /\b(y|o|que|de|del|a|al|las|la|el|los|en|para|por|con|pero|porque|cuando|como|mas|tambien|entonces|luego|despues|osea|o sea|eh|este|mmm)$/.test(sinTildes(acumulado));
      espera = setTimeout(() => {
        if (this.rec !== rec) return;
        this.rec = null;
        try {
          rec.abort();
        } catch {}
        this.#responder(acumulado);
      }, colgando ? 4000 : 1600);
    }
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
      if (this.hablando) return; // es su propia voz (eco), no Cristian
      this.ultimaActividad = Date.now();
      clearTimeout(espera); // sigue hablando: no responder todavía
      let parcial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else parcial += e.results[i][0].transcript;
      }
      const texto = (final + parcial).trim();
      if (texto.startsWith(mostrado)) this.on.tuTexto((mostrado || !acumulado ? '' : ' ') + texto.slice(mostrado.length));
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
      clearTimeout(espera);
      const todo = [acumulado, final.trim()].filter(Boolean).join(' ');
      if (final.trim()) setTimeout(() => this.#escuchar(todo), 60); // ¿sigue hablando?
      else if (acumulado) this.#responder(acumulado); // ya no dijo más: ahora sí responde
      else setTimeout(() => this.#escuchar(), 250);
    };
    try {
      rec.start();
    } catch {
      setTimeout(() => this.#escuchar(acumulado), 500);
    }
  }

  async #responder(texto, esAviso = false) {
    if (!this.activa) return;
    if (!esAviso) texto = corregirMaia(texto); // "María" → MAIA cuando es de trabajo
    this.pensando = true;
    this.on.estado('pensando');
    this.on.trabajando?.('');
    // Órdenes simples ("muéstrame las notas", "pausa", "pomodoro"): al instante, sin el modelo.
    if (!esAviso && this.atajo) {
      const r = await this.atajo(texto).catch(() => null);
      if (r) {
        this.historial.push({ role: 'user', content: texto }, { role: 'assistant', content: r.decir });
        this.pensando = false;
        this.on.trabajando?.(null);
        await this.#decir(r.decir);
        this.ultimaActividad = Date.now();
        return this.#escuchar();
      }
    }
    this.historial.push({ role: 'user', content: texto });
    this.historial = this.historial.slice(-16);
    while (this.historial.length && this.historial[0].role !== 'user') this.historial.shift();
    // Solo las acciones relacionadas con lo que dijo (y con lo anterior, por si dice "sí, hazlo").
    const previos = this.historial.filter((m) => m.role === 'user').slice(-2).map((m) => m.content);
    const tools = aOpenAI(accionesPara(previos, this.herramientas));
    this.nuevoTurno?.();
    try {
      let respuesta = '';
      for (let vuelta = 0; vuelta < 4; vuelta++) {
        const msg = await pedirLLM([{ role: 'system', content: this.instrucciones }, ...this.historial], tools);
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
      // Si le hablaron encima con algo más que "para/espera", se atiende de una.
      const nuevo = this.interrupcion;
      this.interrupcion = null;
      if (nuevo && !/^(para|espera|callate|silencio|stop|basta|ya|ok|listo|troco|oye)( (para|ya|troco))?$/.test(sinTildes(nuevo))) {
        this.on.tuTexto(' ' + nuevo);
        return this.#responder(nuevo);
      }
    } catch (e) {
      this.pensando = false;
      this.on.trabajando?.(null);
      this.on.aviso?.(e.message);
      this.historial.pop();
    }
    this.ultimaActividad = Date.now();
    this.#escuchar();
  }

  // Mientras habla sigue escuchando: si le hablas encima, se calla.
  #escucharEncima(dicho) {
    const R = Reconocimiento();
    if (!R) return () => {};
    let activo = true;
    const palabrasDichas = new Set(sinTildes(dicho).split(' '));
    const arrancar = () => {
      if (!activo || !this.hablando) return;
      const rec = new R();
      this.recEncima = rec;
      rec.lang = 'es-CO';
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (e) => {
        const oido = [...e.results].map((r) => r[0].transcript).join(' ');
        const palabras = sinTildes(oido).split(' ').filter((p) => p.length > 2);
        const nuevas = palabras.filter((p) => !palabrasDichas.has(p)); // lo que no es su propia voz (eco)
        const orden = /\b(para|espera|callate|silencio|stop|basta|troco|oye)\b/.test(sinTildes(oido));
        if (orden || nuevas.length >= 3) {
          activo = false;
          this.interrupcion = oido.trim();
          try {
            rec.abort();
          } catch {}
          this.callar();
        }
      };
      rec.onend = () => activo && this.hablando && setTimeout(arrancar, 150);
      rec.onerror = () => {};
      try {
        rec.start();
      } catch {}
    };
    setTimeout(arrancar, 300);
    return () => {
      activo = false;
      try {
        this.recEncima?.abort();
      } catch {}
    };
  }

  #decir(texto) {
    // Si quedó un micrófono prendido (dos avisos seguidos), se apaga antes de hablar: así no se oye a sí mismo.
    const abierto = this.rec;
    if (abierto) {
      this.rec = null;
      try {
        abierto.abort();
      } catch {}
    }
    const limpio = texto.replace(/[*_#`>]+/g, '').replace(/\[(.*?)\]\(.*?\)/g, '$1').replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trim();
    const frases = limpio.match(/[^.!?¿¡]+[.!?]*|[¿¡][^?!]+[?!]/g) || [limpio];
    const voz = elegirVoz(this.vozSistema);
    this.hablando = true;
    this.on.estado('hablando');
    this.on.suTexto(limpio);
    const dejarDeEscucharEncima = this.escucharEncima === false ? () => {} : this.#escucharEncima(limpio);
    return new Promise((resolve) => {
      let pendientes = 0;
      const fin = () => {
        if (--pendientes <= 0) {
          dejarDeEscucharEncima();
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

  // Dice algo ya (sin preguntarle al modelo): avisos del Mac, por ejemplo.
  async decirYa(texto) {
    const r = this.rec;
    this.rec = null;
    try {
      r?.abort();
    } catch {}
    await this.#decir(texto);
    this.ultimaActividad = Date.now();
    this.#escuchar();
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
