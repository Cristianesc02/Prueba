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
};

const lerp = (a, b, t) => a + (b - a) * t;

export class Cara {
  constructor(svg) {
    this.svg = svg;
    this.base = 'durmiendo';
    this.temporal = null; // expresión puntual (p. ej. "feliz" por 3 s)
    this.p = { ...EXPRESIONES.durmiendo };
    this.nivelVoz = () => 0; // amplitud de la voz de Troco (0..1)
    this.nivelMic = () => 0; // amplitud de tu voz (0..1)
    this.parpadeo = 1;
    this.mirada = { x: 0, y: 0 };
    this.#construir();
    this.#programarParpadeo();
    this.#programarMirada();
    requestAnimationFrame(this.#frame);
  }

  setColor(c) {
    this.svg.style.setProperty('--ojo', c);
  }

  setEstado(nombre) {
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
    const obj = { ...EXPRESIONES[this.temporal || this.base] };
    const voz = this.nivelVoz();
    if (this.base === 'hablando') {
      obj.mo = Math.min(42, voz * 70);
      obj.mw += voz * 14;
    }
    if (this.base === 'escuchando') obj.open += this.nivelMic() * 0.25;
    if (this.base === 'durmiendo') obj.open += Math.sin(t / 900) * 0.02;
    obj.lookX += this.mirada.x;
    obj.lookY += this.mirada.y;

    const k = this.base === 'hablando' ? 0.45 : 0.16;
    for (const key in obj) this.p[key] = lerp(this.p[key], obj[key], key === 'mo' ? k : 0.16);
    this.#dibujar();
    requestAnimationFrame(this.#frame);
  };

  #dibujar() {
    const p = this.p;
    const w = 78;
    const hMax = 112;
    const h = Math.max(4, hMax * p.open * this.parpadeo);
    const cy = 130 + p.lookY * 14;
    this.ojos.forEach((o, i) => {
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
