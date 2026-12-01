// La casita de Troco: cinco zonas (afuera, juegos, sala, oficina, cuarto). Troco camina entre ellas según lo que pasa:
// cuando no le hablas juega, descansa en la sala o sale al jardín; va a su escritorio cuando le hablas y se acuesta de noche.
// La cámara lo sigue al mismo ritmo que camina, y el perrito y el gatico lo acompañan (caminan, se voltean, se echan).
// La cara animada de siempre (face.js) va dentro de su casco, así conserva expresiones y boca que habla.
// Tiene la misma interfaz que Cara, así app.js no cambia.
import { Cara } from './face.js';
import { W, ANCHO, ZONAS, DEFS, DEFS_EXTRA, casa, delante, troco, perrito, gatico, ovillo, balon, CSS } from './casa-arte.js';

const T = 0.62; // tamaño de Troco en el cuarto
const PISO = 470; // y de Troco parado
const BUSCA = /buscar|gmail|notas|tareas|festivos|informe|calendario|sheets|notion|clima|tasa|buenos|cierre/;
const X = (zona, x) => ZONAS.indexOf(zona) * W + x; // x dentro de una zona → x del mundo
const CONFETI = ['#ffd36e', '#ff8fb1', '#7cf7ff', '#a99cff', '#6be675', '#ff8a4c'];

const CSS_EXTRA = `
#casa{position:fixed;inset:0;overflow:hidden;z-index:0;background:#141433}
#casa-mundo{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
#casa .confeti-capa{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#casa .noche-capa{pointer-events:none}
#casa .bombillo{opacity:.85}
#casa .slot-cara svg{overflow:visible}
#casa #cara{width:194px;height:138px;max-height:none;margin:0;animation:none!important}
#casa #cara .zzz{display:none}
#casa #cara .brillo,#casa #cara .simbolo,#casa #cara .cargando circle{filter:none}
#casa{contain:strict}
#casa .moviendo .nubes,#casa .moviendo .cometa,#casa .moviendo .cola-cometa,#casa .moviendo .pj,#casa .moviendo .vapor,#casa .moviendo .titila{animation-play-state:paused}
#casa .habla .bd{animation:k-gesto 1.6s ease-in-out infinite}
#casa .habla .bi{animation:k-gesto2 2.1s ease-in-out infinite}
@keyframes k-gesto{0%,100%{transform:rotate(30deg)}50%{transform:rotate(-30deg)}}
@keyframes k-gesto2{0%,100%{transform:rotate(-30deg)}50%{transform:rotate(10deg)}}
#casa .lee .bd,#casa .lee .bi{animation:none}
#casa .sentado .lee-capa{transform:translate(0px,-6px)}
#casa .bebe .bd{animation:none;transform:rotate(30deg)}
#casa .musica .audif{opacity:1}
#casa .musica .cabeza{animation:k-baila .5s ease-in-out infinite alternate}
@keyframes k-baila{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}
#casa .navidad .gorro{opacity:1}
#casa .brinco .todo{animation:k-brinca .3s ease-in-out 4 alternate}
#casa .asiente-c .cabeza{animation:k-asiente .45s ease-in-out 2}
#casa .acostado .bd,#casa .acostado .bi{animation:none}
#casa .troco{transition:transform var(--dur,2.4s) cubic-bezier(.45,0,.3,1)}
#casa .perro,#casa .gato,#casa .balon-p,#casa .ovillo-g{transition:transform var(--pdur,1.6s) var(--pease,cubic-bezier(.5,0,.3,1))}
body.con-casa #subtitulo{text-shadow:0 2px 6px #000,0 0 2px #000}
body.con-casa #pista{text-shadow:0 2px 6px #000}
body.con-casa #ambiente{display:none}
@media (prefers-reduced-motion: reduce){#casa *{animation:none!important;transition:none!important}}
`;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const azar = (a) => a[Math.floor(Math.random() * a.length)];

export class Casa {
  constructor(escena, svgCara) {
    const est = document.createElement('style');
    est.textContent = CSS + CSS_EXTRA;
    document.head.appendChild(est);

    const conf = Array.from({ length: 70 }, () => {
      const r = (a, b) => a + Math.random() * (b - a);
      return `<rect x="${r(20, 1260).toFixed(0)}" y="-30" width="${[10, 12, 14][Math.floor(r(0, 3))]}" height="${[6, 8, 18][Math.floor(r(0, 3))]}" rx="2" fill="${CONFETI[Math.floor(r(0, 6))]}" style="animation-delay:${r(0, 0.9).toFixed(2)}s;animation-duration:${r(1.4, 2.6).toFixed(2)}s;--dx:${r(-120, 120).toFixed(0)}px"/>`;
    }).join('');
    this.raiz = document.createElement('div');
    this.raiz.id = 'casa';
    this.raiz.setAttribute('aria-hidden', 'true');
    this.raiz.innerHTML = `<svg id="casa-mundo" xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="800" viewBox="0 0 ${ANCHO} 800">${DEFS}${DEFS_EXTRA}
      ${casa}
      <g class="balon-p" id="c-balon">${balon('')}</g>
      <g class="ovillo-g" id="c-ovillo">${ovillo}</g>
      <g class="troco" id="c-troco">${troco}</g>
      ${delante}
      <g class="gato" id="c-gato">${gatico}</g>
      <g class="perro" id="c-perro">${perrito}</g>
      <rect class="noche-capa" width="${ANCHO}" height="800" fill="#0b0f2e"/>
    </svg><svg class="confeti-capa" viewBox="0 0 1280 800" preserveAspectRatio="none"><g class="confeti">${conf}</g></svg>`;
    escena.prepend(this.raiz);
    this.svg = this.raiz.querySelector('#casa-mundo');
    this.capaConfeti = this.raiz.querySelector('.confeti-capa');
    this.el = (id) => this.svg.querySelector('#c-' + id);
    this.zonasEl = [...this.svg.querySelectorAll('.zona')];

    // La cara de siempre, dentro del casco.
    this.svgCara = svgCara;
    Object.entries({ x: 0, y: 0, width: 194, height: 138, preserveAspectRatio: 'xMidYMid meet' }).forEach(([k, v]) => svgCara.setAttribute(k, v));
    this.svg.querySelector('.slot-cara').appendChild(svgCara);
    document.body.classList.add('con-casa');
    this.cara = new Cara(svgCara, { juegos: false, fps: 30 });

    this.clases = new Set();
    this.pos = { x: X('juegos', 520), y: PISO, s: T, r: 0 };
    this.pp = {}; // dónde está cada mascota/juguete
    this.destino = 'juego';
    this.zonaJuego = 'juegos';
    this.mov = 0; // cambia cada vez que Troco tiene un nuevo destino (cancela lo anterior)
    this.estado = 'durmiendo';
    this.zoom = { cx: X('juegos', 640), cy: 400, z: 1 };

    this.#mueve('troco', X('juegos', 520), PISO, T, 0.01);
    this.#mueve('perro', X('juegos', 860), 650, 1, 0.01);
    this.#mueve('gato', X('juegos', 330), 660, 1, 0.01);
    this.#mueve('ovillo', X('juegos', 400), 690, 1, 0.01);
    this.#mueve('balon', X('juegos', 640), 690, 1, 0.01);
    this.#camara(X('juegos', 640), 400, 1, true);
    this.#noche();
    setInterval(() => this.#noche(), 60000);
    addEventListener('resize', () => this.#camara(this.zoom.cx, this.zoom.cy, this.zoom.z, true));
    document.addEventListener('visibilitychange', () => !document.hidden && this.setEstado(this.estado));
  }

  // ---------- Misma interfaz que Cara ----------
  get nivelVoz() { return this.cara.nivelVoz; }
  set nivelVoz(f) { this.cara.nivelVoz = f; }
  get nivelMic() { return this.cara.nivelMic; }
  set nivelMic(f) { this.cara.nivelMic = f; }
  get base() { return this.estado; }
  setColor(c) { this.cara.setColor(c); }
  expresar(n, ms) { return this.cara.expresar(n, ms); }
  mirarHacia(x, y, ms) { return this.cara.mirarHacia(x, y, ms); }
  atento() { this.cara.atento(); }

  accesorio(nombre) {
    this.#clase('navidad', nombre === 'navidad');
  }

  setEstado(n) {
    const antes = this.estado;
    this.estado = n;
    const dormido = n === 'durmiendo' && this.#horaDeDormir();
    this.cara.setEstado(n === 'durmiendo' && !dormido ? 'neutral' : n);
    this.svgCara.dataset.estado = n; // la app y las pruebas leen el estado aquí
    if (n === 'durmiendo') return dormido ? this.#irACama() : this.#irAJugar();
    if (antes === 'durmiendo' && this.destino === 'juego') this.#flash('sorpresa', 450);
    this.#irAOficina();
  }

  despertar() {
    this.cara.despertar();
    this.#flash('sorpresa', 500);
  }

  reaccionar(n) {
    const r = this.cara.reaccionar(n);
    if (n === 'celebrar') {
      this.#confeti();
      if (!this.clases.has('sentado') && !this.clases.has('acostado') && !this.clases.has('sofa')) this.#flash('celebra', 1800);
    } else if (n === 'risa' || n === 'feliz') this.#flash('brinco', 1200);
    else if (n === 'asentir') this.#flash('asiente-c', 900);
    return r;
  }

  haciendo(nombre) {
    this.cara.haciendo(nombre);
    this.#clase('lee', !!nombre && BUSCA.test(nombre) && this.clases.has('sentado'));
    if (nombre === 'musica') this.audifonos(12000);
  }

  audifonos(ms = 9000) {
    this.#clase('musica', true);
    clearTimeout(this._aud);
    this._aud = setTimeout(() => this.#clase('musica', false), ms);
  }

  // ---------- Destinos ----------
  #horaDeDormir() {
    const h = new Date().getHours();
    return h >= 22 || h < 6;
  }
  #esNoche() {
    const h = new Date().getHours();
    return h >= 19 || h < 6;
  }

  #noche() {
    this.#clase('noche', this.#esNoche());
    if (this.estado === 'durmiendo' && this.destino !== (this.#horaDeDormir() ? 'cama' : 'juego')) this.setEstado('durmiendo');
  }

  async #irAOficina() {
    if (this.destino === 'oficina') return this.#poseOficina();
    this.destino = 'oficina';
    const tok = ++this.mov;
    this.#mascota('perro', X('oficina', 300), 660, { echado: true });
    this.#mascota('gato', X('oficina', 900), 452, { s: 0.8, despues: 600 });
    // Le hablaste: va rápido (corre si está lejos) y la cámara lo acompaña.
    if (!(await this.#caminar(X('oficina', 640), tok, { rapido: true }))) return;
    this.#mueve('troco', X('oficina', 640), 372, T, 0.6);
    this.#clase('sentado', true);
    this.#camara(X('oficina', 640), 330, 2, false, 1.1);
    this.#poseOficina();
  }

  #poseOficina() {
    if (this.destino !== 'oficina' || !this.clases.has('sentado')) return;
    const e = this.estado;
    this.#clase('escucha', e === 'escuchando' || e === 'hablando');
    this.#clase('habla', e === 'hablando');
    if (e !== 'escuchando') this.#clase('bebe', false);
    clearTimeout(this._cafe);
    // Si te quedas callado un rato, se toma un sorbito de café.
    if (e === 'escuchando')
      this._cafe = setTimeout(() => {
        if (this.estado !== 'escuchando' || !this.clases.has('sentado')) return;
        this.#clase('bebe', true);
        this.cara.expresar('feliz', 3200);
        setTimeout(() => this.#clase('bebe', false), 3400);
      }, 7000 + Math.random() * 5000);
  }

  async #irACama() {
    if (this.destino === 'cama') return;
    this.destino = 'cama';
    const tok = ++this.mov;
    this.#mascota('gato', X('cuarto', 760), 500, { s: 0.9, duerme: true });
    this.#mascota('perro', X('cuarto', 1000), 690, { echado: true, duerme: true });
    if (!(await this.#caminar(X('cuarto', 430), tok))) return;
    this.#clase('acostado', true);
    this.#mueve('troco', X('cuarto', 430), 466, 0.5, 0.8, -90);
    this.#camara(X('cuarto', 520), 470, 1.3, false, 1.6);
  }

  async #irAJugar() {
    if (this.destino === 'juego') return;
    this.destino = 'juego';
    const tok = ++this.mov;
    this.zonaJuego = this.#esNoche() ? 'sala' : 'juegos';
    if (!(await this.#irAZona(this.zonaJuego, tok))) return;
    this.#vivir(tok);
  }

  // Va a una zona: Troco camina (la cámara lo sigue) y las mascotas lo acompañan.
  async #irAZona(zona, tok) {
    const x = { afuera: 640, juegos: 520, sala: 640 }[zona];
    this.#mascota('perro', X(zona, x + 260), 660);
    if (zona !== 'afuera' || Math.random() < 0.5) this.#mascota('gato', X(zona, x - 220), 664, { despues: 500 });
    if (zona === 'juegos') {
      this.#mueve('balon', X('juegos', 640), 690, 1, 0.01);
      this.#mueve('ovillo', X('juegos', 400), 690, 1, 0.01);
    }
    return this.#caminar(X(zona, x), tok);
  }

  // Camina hasta x (de pie). Devuelve false si a mitad de camino le cambiaron el destino.
  async #caminar(x, tok, { rapido = false } = {}) {
    ['sentado', 'acostado', 'sofa', 'columpia', 'escucha', 'habla', 'bebe', 'lee', 'lanza', 'tira', 'celebra', 'saluda', 'agarra', 'tiene-libro', 'acaricia', 'mira-arriba'].forEach((c) => this.#clase(c, false));
    clearTimeout(this._cafe);
    if (this.pos.r || this.pos.y !== PISO) {
      // Se levanta (de la cama, la silla, el sofá o el columpio).
      this.#mueve('troco', this.pos.x, PISO, T, 0.5, 0);
      if (this.zoom.z !== 1) this.#camara(this.pos.x, 400, 1, false, 0.6);
      await esperar(520);
      if (tok !== this.mov) return false;
    }
    const dx = Math.abs(x - this.pos.x);
    if (dx > 8) {
      // Velocidad constante: lejos corre (pero nunca tarda una eternidad).
      const vel = rapido ? 900 : 440;
      const dur = Math.min(rapido ? 2.4 : 5, Math.max(0.6, dx / vel));
      const corre = dx / dur > 620;
      this.#clase('camina', true);
      this.#clase('corre-t', corre);
      this.#mueve('troco', x, PISO, T, dur, 0, 'cubic-bezier(.35,.05,.35,1)');
      this.#camara(x, 400, 1, false, dur, 'cubic-bezier(.35,.05,.35,1)');
      await esperar(dur * 1000);
      this.#clase('corre-t', false);
      if (tok !== this.mov) return false;
      this.#clase('camina', false);
    }
    return true;
  }

  // ---------- La vida en la casa (cuando nadie le habla) ----------
  async #vivir(tok) {
    const sigue = () => tok === this.mov && this.destino === 'juego';
    const pausa = async (ms) => (await esperar(ms), sigue());
    const J = (x) => X('juegos', x);
    const S = (x) => X('sala', x);
    const A = (x) => X('afuera', x);
    const RUTINAS = {
      juegos: [
        async () => {
          // Le lanza el balón al perrito, que va y lo trae.
          this.#clase('lanza', true);
          this.cara.expresar('feliz', 3500);
          if (!(await pausa(600))) return;
          this.#mueve('balon', J(1000), 690, 1, 1.1);
          this.#mascota('perro', J(1040), 680, { dur: 1.1, corre: true });
          if (!(await pausa(1500))) return;
          this.#mueve('balon', this.pos.x + 120, 690, 1, 1.4);
          this.#mascota('perro', this.pos.x + 190, 670, { dur: 1.4, corre: true });
          if (!(await pausa(1600))) return;
          this.#clase('lanza', false);
          this.#mimos('perro', 2200);
          this.cara.expresar('risa', 1600);
          await pausa(2200);
        },
        async () => {
          // Tira al aro; a veces encesta y celebra con confeti.
          if (!(await this.#caminar(J(200), tok))) return;
          this.#mueve('balon', J(240), 420, 1, 1.2);
          this.#clase('tira', true);
          if (!(await pausa(1400))) return;
          const encesta = Math.random() < 0.6;
          this.#mueve('balon', J(encesta ? 135 : 220), encesta ? 260 : 240, 1, 0.7);
          if (!(await pausa(800))) return;
          this.#mueve('balon', J(140 + (encesta ? 0 : 200)), 690, 1, 0.8);
          this.#clase('tira', false);
          if (encesta) {
            this.#clase('celebra', true);
            this.#confeti();
            this.cara.expresar('risa', 1800);
            this.#mascota('perro', J(330), 670, { salta: 1600 });
          } else this.cara.expresar('confundido', 1500);
          if (!(await pausa(1900))) return;
          this.#clase('celebra', false);
          await this.#caminar(J(520), tok);
        },
        async () => {
          // Mira jugar al gatico con su ovillo y se ríe.
          this.#mascota('gato', J(330), 660, {});
          if (!(await pausa(700))) return;
          this.el('gato').classList.add('gato-juega');
          this.#mueve('ovillo', J(460), 690, 1, 1.6);
          this.cara.mirarHacia(-0.8, 0.6, 3500);
          if (!(await pausa(1800))) return;
          this.#mueve('ovillo', J(400), 690, 1, 1.6);
          this.cara.expresar('risa', 1500);
          this.#flash('brinco', 1000);
          if (!(await pausa(2000))) return;
          this.el('gato').classList.remove('gato-juega');
        },
        async () => {
          // Se pone los audífonos y baila (el perrito brinca con él).
          this.audifonos(4200);
          this.#clase('celebra', true);
          this.cara.expresar('feliz', 4000);
          this.#mascota('perro', this.pos.x + 220, 660, { salta: 3600 });
          if (!(await pausa(4000))) return;
          this.#clase('celebra', false);
        },
        async () => {
          // Te saluda.
          this.#clase('saluda', true);
          this.cara.expresar('feliz', 2200);
          if (!(await pausa(2200))) return;
          this.#clase('saluda', false);
        },
      ],
      sala: [
        async () => {
          // Se sienta en el sofá a ver tele; el gatico se le sube al lado y se duerme.
          if (!(await this.#sentarSofa(tok))) return;
          this.cara.mirarHacia(0.9, -0.1, 7000);
          this.cara.expresar('feliz', 3000);
          this.#mascota('gato', S(790), 444, { s: 0.85, duerme: true, despues: 800 });
          this.#mascota('perro', S(240), 660, { echado: true, duerme: true });
          if (!(await pausa(8000))) return;
          this.cara.expresar('risa', 1500);
          await pausa(3000);
        },
        async () => {
          // Lee un libro en el sofá.
          if (!(await this.#sentarSofa(tok))) return;
          this.#clase('lee', true);
          this.#mascota('perro', S(240), 660, { echado: true });
          if (!(await pausa(8000))) return;
          this.#clase('lee', false);
          await pausa(800);
        },
        async () => {
          // Le hace mimos al perrito.
          if (!(await this.#caminar(S(460), tok))) return;
          this.#mascota('perro', S(600), 670, {});
          if (!(await pausa(900))) return;
          this.#clase('acaricia', true);
          this.#mimos('perro', 3200);
          this.cara.expresar('feliz', 3200);
          if (!(await pausa(3200))) return;
          this.#clase('acaricia', false);
        },
      ],
      afuera: [
        async () => {
          // Se monta en el columpio.
          if (!(await this.#caminar(A(330), tok))) return;
          this.#mueve('troco', A(330), 449, T, 0.5);
          if (!(await pausa(550))) return;
          this.#clase('columpia', true);
          this.cara.expresar('feliz', 6000);
          this.#mascota('perro', A(560), 670, { salta: 2400 });
          if (!(await pausa(9000))) return;
          this.#clase('columpia', false);
          await this.#caminar(A(640), tok);
        },
        async () => {
          // Persigue mariposas con el perrito (de noche mira las estrellas).
          if (this.#esNoche()) {
            this.#clase('mira-arriba', true);
            this.cara.mirarHacia(0, -1, 7000);
            this.cara.expresar('feliz', 7000);
            this.#mascota('perro', this.pos.x + 200, 670, { echado: true });
            if (!(await pausa(7500))) return;
            this.#clase('mira-arriba', false);
            return;
          }
          this.#clase('mira-arriba', true);
          this.cara.mirarHacia(0.4, -0.8, 3000);
          this.#mascota('perro', A(880), 660, { corre: true, salta: 1500 });
          if (!(await pausa(1800))) return;
          this.#mascota('perro', A(560), 680, { corre: true, salta: 1500 });
          this.cara.expresar('risa', 2000);
          if (!(await pausa(2200))) return;
          this.#clase('mira-arriba', false);
        },
        async () => {
          // Lleva al perrito a su casita y lo despide.
          this.#mascota('perro', A(1100), 690, { echado: true, despues: 400 });
          if (!(await this.#caminar(A(880), tok))) return;
          this.#clase('saluda', true);
          this.cara.expresar('feliz', 2400);
          if (!(await pausa(2400))) return;
          this.#clase('saluda', false);
        },
      ],
    };
    let previa = null;
    let enZona = 0;
    while (sigue()) {
      if (!(await pausa(2500 + Math.random() * 3500))) break;
      if (document.hidden) continue;
      // Cada 2–4 ratos se va a otra parte de la casa (de noche no sale a jugar, pero sí a ver estrellas).
      if (++enZona > 2 + Math.floor(Math.random() * 3)) {
        enZona = 0;
        const opciones = (this.#esNoche() ? ['sala', 'sala', 'afuera'] : ['juegos', 'sala', 'afuera']).filter((z) => z !== this.zonaJuego);
        this.zonaJuego = azar(opciones);
        if (!(await this.#irAZona(this.zonaJuego, tok))) break;
        continue;
      }
      const lista = RUTINAS[this.zonaJuego];
      let r;
      do r = azar(lista);
      while (lista.length > 1 && r === previa);
      previa = r;
      await r();
    }
    ['lanza', 'tira', 'celebra', 'saluda', 'sofa', 'lee', 'columpia', 'acaricia', 'mira-arriba'].forEach((c) => this.#clase(c, false));
    for (const p of ['perro', 'gato']) this.el(p).classList.remove('corre', 'gato-juega', 'salta-p', 'mimos');
  }

  async #sentarSofa(tok) {
    if (this.clases.has('sofa')) return true;
    if (!(await this.#caminar(X('sala', 600), tok))) return false;
    this.#mueve('troco', X('sala', 600), 420, T, 0.5);
    this.#clase('sofa', true);
    this.#camara(X('sala', 640), 440, 1.25, false, 1.2);
    await esperar(550);
    return tok === this.mov;
  }

  // ---------- Mascotas: caminan (patitas), se voltean hacia donde van, se echan y duermen ----------
  #mascota(id, x, y, { s = 1, dur, corre = false, echado = false, duerme = false, salta = 0, despues = 0 } = {}) {
    const ir = () => {
      const el = this.el(id);
      const de = this.pp[id] || { x, y };
      const dx = Math.hypot(x - de.x, y - de.y);
      const t = dur ?? Math.min(4.5, Math.max(0.4, dx / (corre ? 700 : id === 'perro' ? 430 : 340)));
      el.classList.remove('echado', 'duerme-p', 'gato-duerme', 'gato-juega');
      if (Math.abs(x - de.x) > 6) el.classList.toggle('mira-der', x > de.x);
      if (dx > 6) {
        el.classList.add('camina-p');
        el.classList.toggle('corre', corre && id === 'perro');
      }
      el.style.setProperty('--pease', 'cubic-bezier(.4,.1,.5,1)');
      this.#mueve(id, x, y, s, t);
      clearTimeout(this['_p' + id]);
      this['_p' + id] = setTimeout(() => {
        el.classList.remove('camina-p', 'corre');
        if (echado) el.classList.add('echado');
        if (duerme) el.classList.add(id === 'gato' ? 'gato-duerme' : 'duerme-p');
        if (salta) {
          el.classList.add('salta-p');
          setTimeout(() => el.classList.remove('salta-p'), salta);
        }
      }, t * 1000);
    };
    clearTimeout(this['_d' + id]);
    if (despues) this['_d' + id] = setTimeout(ir, despues);
    else ir();
  }

  #mimos(id, ms) {
    const el = this.el(id);
    el.classList.add('mimos');
    clearTimeout(this['_m' + id]);
    this['_m' + id] = setTimeout(() => el.classList.remove('mimos'), ms);
  }

  // ---------- Utilidades ----------
  #clase(c, si) {
    if (si) this.clases.add(c);
    else this.clases.delete(c);
    this.svg.classList.toggle(c, si);
  }

  #flash(c, ms) {
    this.#clase(c, false);
    void this.svg.getBoundingClientRect();
    this.#clase(c, true);
    clearTimeout(this['_f' + c]);
    this['_f' + c] = setTimeout(() => this.#clase(c, false), ms);
  }

  #confeti() {
    this.capaConfeti.classList.remove('celebra');
    void this.capaConfeti.getBoundingClientRect();
    this.capaConfeti.classList.add('celebra');
    clearTimeout(this._conf);
    this._conf = setTimeout(() => this.capaConfeti.classList.remove('celebra'), 3200);
  }

  #mueve(id, x, y, s = 1, dur = 1.6, r = 0, ease = '') {
    const el = this.el(id);
    el.style.setProperty(id === 'troco' ? '--dur' : '--pdur', dur + 's');
    if (id === 'troco') el.style.transitionTimingFunction = ease || '';
    el.style.transform = `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`;
    if (id === 'troco') this.pos = { x, y, s, r };
    else this.pp[id] = { x, y };
  }

  // Pone el punto (cx, cy) del mundo en el centro de la pantalla, con zoom. dur: lo que tarda (igual que Troco al caminar).
  #camara(cx, cy, z, ya = false, dur = 1.6, ease = 'cubic-bezier(.45,0,.3,1)') {
    const antes = this.zoom.cx;
    this.zoom = { cx, cy, z };
    const vw = innerWidth || 1280;
    const vh = innerHeight || 800;
    const s = Math.max(vw / 1280, vh / 800) * z;
    let tx = vw / 2 - cx * s;
    let ty = vh / 2 - cy * s;
    tx = Math.min(0, Math.max(vw - ANCHO * s, tx));
    ty = Math.min(0, Math.max(vh - 800 * s, ty));
    // Solo se animan las zonas que se ven (o por las que pasa la cámara): menos trabajo, sin lag.
    const lo = Math.min(antes, cx) - W;
    const hi = Math.max(antes, cx) + W;
    this.zonasEl.forEach((g, i) => g.classList.toggle('activa', i * W < hi && (i + 1) * W > lo));
    clearTimeout(this._zonas);
    this._zonas = setTimeout(() => this.zonasEl.forEach((g, i) => g.classList.toggle('activa', i * W < cx + W * 0.75 && (i + 1) * W > cx - W * 0.75)), (ya ? 0 : dur * 1000) + 100);
    if (ya) this.svg.style.transition = 'none';
    else {
      this.svg.style.transition = `transform ${dur}s ${ease}`;
      this.svg.classList.add('moviendo');
      clearTimeout(this._mov);
      this._mov = setTimeout(() => this.svg.classList.remove('moviendo'), dur * 1000 + 100);
    }
    this.svg.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;
    if (ya) {
      void this.svg.getBoundingClientRect();
      this.svg.style.transition = '';
    }
  }
}
