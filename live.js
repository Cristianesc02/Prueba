// Cliente de Gemini Live: voz a voz en tiempo real, directo desde la tablet (sin servidor).
// Micrófono -> PCM 16 kHz -> WebSocket -> Gemini -> PCM 24 kHz -> parlante.
const API = 'https://generativelanguage.googleapis.com/v1beta';
const WS = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

// ---------- Modelos ----------
export async function listarModelos(clave) {
  const r = await fetch(`${API}/models?pageSize=1000&key=${encodeURIComponent(clave)}`);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(traducirError(j.error?.message || `HTTP ${r.status}`));
  return j.models || [];
}

// Elige el mejor modelo de voz en vivo disponible para la clave: así no hay que adivinar nombres.
export function elegirModeloVoz(modelos) {
  const live = modelos.filter((m) => m.supportedGenerationMethods?.includes('bidiGenerateContent'));
  const puntaje = (n) => (n.includes('native-audio') ? 4 : 0) + (n.includes('preview') ? 0 : 2) + (n.includes('flash') ? 1 : 0) + (n.includes('exp') ? -3 : 0);
  live.sort((a, b) => puntaje(b.name) - puntaje(a.name) || b.name.localeCompare(a.name));
  return live[0]?.name || null;
}

export function elegirModeloTexto(modelos) {
  const ok = modelos.filter(
    (m) => m.supportedGenerationMethods?.includes('generateContent') && /flash/.test(m.name) && !/(image|tts|audio|live|exp|embedding)/.test(m.name),
  );
  ok.sort((a, b) => (a.name.includes('preview') ? 1 : 0) - (b.name.includes('preview') ? 1 : 0) || b.name.localeCompare(a.name));
  return ok[0]?.name || null;
}

export async function resumir(clave, modelo, transcripcion) {
  const r = await fetch(`${API}/${modelo}:generateContent?key=${encodeURIComponent(clave)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text:
                'Resume en máximo 2 frases, en español, lo que vale la pena recordar de esta conversación ' +
                '(decisiones, pendientes, gustos). Nada de contraseñas ni datos sensibles. Si no hay nada útil, responde solo: NADA.\n\n' +
                transcripcion,
            },
          ],
        },
      ],
    }),
  });
  const j = await r.json();
  const t = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
  return t && !/^NADA\.?$/i.test(t) ? t : null;
}

export function traducirError(msg = '') {
  if (/API key not valid|API_KEY_INVALID/i.test(msg)) return 'La clave de Gemini no es válida. Revísala en el engranaje ⚙.';
  if (/quota|RESOURCE_EXHAUSTED|429/i.test(msg)) return 'Se acabó la cuota gratis de Gemini por ahora. Intenta en un rato.';
  if (/not found|not supported/i.test(msg)) return 'Ese modelo no está disponible para tu clave. Deja el modelo en "auto".';
  if (/location|region/i.test(msg)) return 'Gemini Live no está disponible en esta región.';
  return msg || 'Se cortó la conexión con Gemini.';
}

// ---------- Utilidades de audio ----------
function b64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function deB64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
function medidor(analyser) {
  const data = new Uint8Array(analyser.fftSize);
  return () => {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / data.length) * 4);
  };
}

// ---------- Sesión ----------
export class SesionLive {
  /**
   * @param {object} o
   * @param {string} o.clave, o.modelo, o.voz, o.instrucciones
   * @param {Array} o.herramientas  declaraciones de funciones
   * @param {(nombre:string, args:object)=>Promise<object>} o.ejecutar
   * @param {object} o.on  callbacks: estado, tuTexto, suTexto, cerrada, error
   */
  constructor(o) {
    Object.assign(this, o);
    this.salida = new AudioContext({ sampleRate: 24000 });
    this.analyserSalida = this.salida.createAnalyser();
    this.analyserSalida.fftSize = 512;
    this.analyserSalida.connect(this.salida.destination);
    this.nivelVoz = medidor(this.analyserSalida);
    this.nivelMic = () => 0;
    this.fuentes = new Set();
    this.finAudio = 0;
    this.silenciado = false;
    this.ultimaActividad = Date.now();
  }

  async iniciar() {
    // 1) Micrófono con cancelación de eco (para que no se responda a sí mismo).
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    this.entrada = new AudioContext({ sampleRate: 16000 });
    this.salida.resume?.().catch(() => {}); // por si despertó por voz, sin toque
    await this.entrada.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url));
    const src = this.entrada.createMediaStreamSource(this.stream);
    const an = this.entrada.createAnalyser();
    an.fftSize = 512;
    this.nivelMic = medidor(an);
    this.worklet = new AudioWorkletNode(this.entrada, 'capture');
    src.connect(an);
    src.connect(this.worklet);

    // 2) Conexión con Gemini.
    await new Promise((resolve, reject) => {
      this.ws = new WebSocket(`${WS}?key=${encodeURIComponent(this.clave)}`);
      this.ws.onopen = () => this.#enviar({ setup: this.#setup() });
      this.ws.onerror = () => reject(new Error('No pude conectar con Gemini. ¿Hay internet?'));
      this.ws.onclose = (e) => {
        const msg = e.reason ? traducirError(e.reason) : null;
        if (!this.listo) reject(new Error(msg || 'Gemini cerró la conexión.'));
        else this.#cerrada(msg);
      };
      this.ws.onmessage = async (ev) => {
        const txt = typeof ev.data === 'string' ? ev.data : await ev.data.text();
        let m;
        try {
          m = JSON.parse(txt);
        } catch {
          return;
        }
        if (m.setupComplete && !this.listo) {
          this.listo = true;
          resolve();
        }
        this.#mensaje(m);
      };
    });

    this.worklet.port.onmessage = (e) => {
      if (this.ws?.readyState === 1) this.#enviar({ realtimeInput: { audio: { data: b64(e.data), mimeType: 'audio/pcm;rate=16000' } } });
    };
    this.on.estado('escuchando');
  }

  #setup() {
    const s = {
      model: this.modelo,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.voz } } },
      },
      systemInstruction: { parts: [{ text: this.instrucciones }] },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      contextWindowCompression: { slidingWindow: {} },
    };
    if (this.herramientas.length) s.tools = [{ functionDeclarations: this.herramientas }];
    return s;
  }

  #enviar(obj) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  async #mensaje(m) {
    const sc = m.serverContent;
    if (sc) {
      if (sc.interrupted) {
        // Le hablaste encima: se calla al instante.
        this.#pararAudio();
        this.silenciado = false;
        this.on.estado('escuchando');
      }
      if (sc.inputTranscription?.text) {
        this.ultimaActividad = Date.now();
        this.on.tuTexto(sc.inputTranscription.text);
        if (!this.#sonando()) this.on.estado('pensando');
      }
      if (sc.outputTranscription?.text && !this.silenciado) this.on.suTexto(sc.outputTranscription.text);
      for (const part of sc.modelTurn?.parts || []) {
        if (part.inlineData?.mimeType?.startsWith('audio/') && !this.silenciado) this.#reproducir(part.inlineData.data);
      }
      if (sc.turnComplete) {
        this.silenciado = false;
        this.on.finTurno?.();
        this.#cuandoTermineDeHablar(() => this.on.estado('escuchando'));
      }
    }
    if (m.toolCall) {
      this.on.estado('pensando');
      const functionResponses = [];
      for (const fc of m.toolCall.functionCalls || []) {
        let response;
        this.on.trabajando?.(fc.name);
        try {
          response = await this.ejecutar(fc.name, fc.args || {});
        } catch (e) {
          response = { ok: false, error: String(e.message || e) };
        }
        functionResponses.push({ id: fc.id, name: fc.name, response });
      }
      this.#enviar({ toolResponse: { functionResponses } });
      this.on.trabajando?.(null);
    }
    if (m.goAway) this.on.aviso?.('Gemini va a cerrar la sesión pronto; si se duerme, tócalo de nuevo.');
  }

  #reproducir(data) {
    const pcm = new Int16Array(deB64(data));
    const buf = this.salida.createBuffer(1, pcm.length, 24000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
    const src = this.salida.createBufferSource();
    src.buffer = buf;
    src.connect(this.analyserSalida);
    const ahora = this.salida.currentTime;
    this.finAudio = Math.max(this.finAudio, ahora + 0.05);
    src.start(this.finAudio);
    this.finAudio += buf.duration;
    this.fuentes.add(src);
    src.onended = () => this.fuentes.delete(src);
    this.ultimaActividad = Date.now();
    this.on.estado('hablando');
  }

  #sonando() {
    return this.finAudio > this.salida.currentTime;
  }

  #cuandoTermineDeHablar(fn) {
    const check = () => (this.#sonando() ? setTimeout(check, 100) : fn());
    check();
  }

  #pararAudio() {
    for (const s of this.fuentes) {
      try {
        s.stop();
      } catch {}
    }
    this.fuentes.clear();
    this.finAudio = 0;
  }

  // Tocar la pantalla mientras habla: lo calla hasta tu próximo turno.
  callar() {
    this.#pararAudio();
    this.silenciado = true;
    this.on.estado('escuchando');
  }

  // Para que Troco hable por iniciativa propia (p. ej. cuando termina el modo enfoque).
  avisar(texto) {
    this.#enviar({ clientContent: { turns: [{ role: 'user', parts: [{ text: texto }] }], turnComplete: true } });
  }

  saludar() {
    this.avisar('[Aviso del sistema, no lo dijo Cristian] Cristian te acaba de llamar por tu nombre. Salúdalo en pocas palabras y escucha.');
  }

    estaHablando() {
    return this.#sonando();
  }

  #cerrada(msg) {
    if (this.cerrando) return;
    this.cerrando = true;
    this.on.cerrada(msg);
    this.cerrar();
  }

  cerrar() {
    this.cerrando = true;
    this.#pararAudio();
    try {
      this.ws?.close();
    } catch {}
    this.stream?.getTracks().forEach((t) => t.stop());
    this.entrada?.close().catch(() => {});
    this.salida?.close().catch(() => {});
  }
}
