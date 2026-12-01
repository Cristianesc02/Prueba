// La casita de Troco: tres cuartos (juegos, oficina, cuarto). Troco camina entre ellos según lo que pasa:
// juega cuando no le hablas, va a su escritorio cuando le hablas y se acuesta de noche.
// La cara animada de siempre (face.js) va dentro de su casco, así conserva expresiones y boca que habla.
// Tiene la misma interfaz que Cara, así app.js no cambia.
import { Cara } from './face.js';
import { W, DEFS, DEFS_EXTRA, casa, delante, troco, perrito, gatico, ovillo, balon, CSS } from './casa-arte.js';

const T = 0.62; // tamaño de Troco en el cuarto
const PISO = 470; // y de Troco parado
const BUSCA = /buscar|gmail|notas|tareas|festivos|informe|calendario|sheets|notion|clima|tasa|buenos|cierre/;
const CONFETI = ['#ffd36e', '#ff8fb1', '#7cf7ff', '#a99cff', '#6be675', '#ff8a4c'];

const CSS_EXTRA = `
#casa{position:fixed;inset:0;overflow:hidden;z-index:0;background:#141433}
#casa-mundo{position:absolute;left:0;top:0;transform-origin:0 0;transition:transform 2.4s cubic-bezier(.55,0,.25,1)}
#casa .confeti-capa{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#casa .noche-capa{pointer-events:none}
#casa .bombillo{opacity:.85}
#casa .slot-cara svg{overflow:visible}
#casa #cara{width:194px;height:138px;max-height:none;margin:0;animation:none!important}
#casa #cara .zzz{display:none}
#casa #cara .brillo,#casa #cara .simbolo,#casa #cara .cargando circle{filter:none}
#casa{contain:strict}
#casa-mundo.moviendo{will-change:transform}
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
#casa .perro,#casa .gato,#casa .balon-p,#casa .ovillo-g{transition:transform var(--pdur,1.6s) cubic-bezier(.5,0,.3,1)}
body.con-casa #subtitulo{text-shadow:0 2px 6px #000,0 0 2px #000}
body.con-casa #pista{text-shadow:0 2px 6px #000}
body.con-casa #ambiente{display:none}
@media (prefers-reduced-motion: reduce){#casa *{animation:none!important;transition:none!important}}
`;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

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
    this.raiz.innerHTML = `<svg id="casa-mundo" xmlns="http://www.w3.org/2000/svg" width="${3 * W}" height="800" viewBox="0 0 ${3 * W} 800">${DEFS}${DEFS_EXTRA}
      ${casa}
      <g class="balon-p" id="c-balon">${balon('')}</g>
      <g class="ovillo-g" id="c-ovillo">${ovillo}</g>
      <g class="troco" id="c-troco">${troco}</g>
      ${delante}
      <g class="gato" id="c-gato">${gatico}</g>
      <g class="perro" id="c-perro">${perrito}</g>
      <rect class="noche-capa" width="${3 * W}" height="800" fill="#0b0f2e"/>
    </svg><svg class="confeti-capa" viewBox="0 0 1280 800" preserveAspectRatio="none"><g class="confeti">${conf}</g></svg>`;
    escena.prepend(this.raiz);
    this.svg = this.raiz.querySelector('#casa-mundo');
    this.capaConfeti = this.raiz.querySelector('.confeti-capa');
    this.el = (id) => this.svg.querySelector('#c-' + id);

    // La cara de siempre, dentro del casco.
    this.svgCara = svgCara;
    Object.entries({ x: 0, y: 0, width: 194, height: 138, preserveAspectRatio: 'xMidYMid meet' }).forEach(([k, v]) => svgCara.setAttribute(k, v));
    this.svg.querySelector('.slot-cara').appendChild(svgCara);
    document.body.classList.add('con-casa');
    this.cara = new Cara(svgCara, { juegos: false, fps: 30 });

    this.clases = new Set();
    this.pos = { x: 520, y: PISO, s: T, r: 0 };
    this.destino = 'juego';
    this.mov = 0; // cambia cada vez que Troco tiene un nuevo destino (cancela lo anterior)
    this.estado = 'durmiendo';
    this.zoom = { cx: 640, cy: 400, z: 1 };

    this.#mueve('troco', 520, PISO, T, 0.01);
    this.#mueve('perro', 860, 650, 1, 0.01);
    this.#mueve('gato', 330, 660, 1, 0.01);
    this.#mueve('ovillo', 400, 690, 1, 0.01);
    this.#mueve('balon', 640, 690, 1, 0.01);
    this.#camara(640, 400, 1, true);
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
      if (!this.clases.has('sentado') && !this.clases.has('acostado')) this.#flash('celebra', 1800);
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

  #noche() {
    const h = new Date().getHours();
    this.#clase('noche', h >= 19 || h < 6);
    if (this.estado === 'durmiendo' && this.destino !== (this.#horaDeDormir() ? 'cama' : 'juego')) this.setEstado('durmiendo');
  }

  async #irAOficina() {
    if (this.destino === 'oficina') return this.#poseOficina();
    this.destino = 'oficina';
    const tok = ++this.mov;
    this.#camara(W + 640, 400, 1);
    this.#mueve('gato', W + 300, 660, 1, 2.6);
    this.el('gato').classList.remove('gato-juega', 'gato-duerme');
    if (!(await this.#caminar(W + 640, tok))) return;
    this.#mueve('troco', W + 640, 372, T, 0.6);
    this.#clase('sentado', true);
    this.#camara(W + 640, 330, 2);
    this.#mueve('gato', W + 900, 452, 0.8, 1.2);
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
    this.#camara(2 * W + 640, 400, 1);
    this.#mueve('gato', 2 * W + 760, 500, 0.9, 3.2);
    if (!(await this.#caminar(2 * W + 430, tok))) return;
    this.#clase('acostado', true);
    this.#mueve('troco', 2 * W + 430, 466, 0.5, 0.8, -90);
    this.el('gato').classList.add('gato-duerme');
    this.#camara(2 * W + 520, 470, 1.3);
  }

  async #irAJugar() {
    if (this.destino === 'juego') return;
    this.destino = 'juego';
    const tok = ++this.mov;
    this.#camara(640, 400, 1);
    this.#mueve('gato', 330, 660, 1, 3);
    this.el('gato').classList.remove('gato-duerme');
    if (!(await this.#caminar(520, tok))) return;
    this.#jugar(tok);
  }

  // Camina hasta x (de pie). Devuelve false si a mitad de camino le cambiaron el destino.
  async #caminar(x, tok) {
    ['sentado', 'acostado', 'escucha', 'habla', 'bebe', 'lee', 'lanza', 'tira', 'celebra', 'saluda', 'agarra', 'tiene-libro'].forEach((c) => this.#clase(c, false));
    clearTimeout(this._cafe);
    if (this.pos.r || this.pos.y !== PISO) {
      // Se levanta (de la cama o de la silla).
      this.#mueve('troco', this.pos.x, PISO, T, 0.6, 0);
      await esperar(650);
      if (tok !== this.mov) return false;
    }
    const dx = Math.abs(x - this.pos.x);
    if (dx > 8) {
      const dur = Math.min(4.2, Math.max(0.6, dx / 470));
      this.#clase('camina', true);
      this.#mueve('troco', x, PISO, T, dur);
      await esperar(dur * 1000);
      if (tok !== this.mov) return false;
      this.#clase('camina', false);
    }
    return true;
  }

  // ---------- Juegos (cuando nadie le habla) ----------
  async #jugar(tok) {
    const sigue = () => tok === this.mov && this.destino === 'juego';
    const pausa = async (ms) => (await esperar(ms), sigue());
    const RUTINAS = [
      async () => {
        // Le lanza el balón al perrito, que va y lo trae.
        this.#clase('lanza', true);
        this.cara.expresar('feliz', 3500);
        if (!(await pausa(600))) return;
        this.#mueve('balon', 1000, 690, 1, 1.2);
        this.el('perro').classList.add('corre');
        this.#mueve('perro', 1040, 680, 1, 1.2);
        if (!(await pausa(1500))) return;
        this.#mueve('balon', this.pos.x + 120, 690, 1, 1.4);
        this.#mueve('perro', this.pos.x + 180, 670, 1, 1.4);
        if (!(await pausa(1600))) return;
        this.el('perro').classList.remove('corre');
        this.#clase('lanza', false);
      },
      async () => {
        // Tira al aro; a veces encesta y celebra con confeti.
        if (!(await this.#caminar(200, tok))) return;
        this.#mueve('balon', 240, 420, 1, 1.2);
        this.#clase('tira', true);
        if (!(await pausa(1400))) return;
        const encesta = Math.random() < 0.6;
        this.#mueve('balon', encesta ? 135 : 220, encesta ? 260 : 240, 1, 0.7);
        if (!(await pausa(800))) return;
        this.#mueve('balon', 140 + (encesta ? 0 : 200), 690, 1, 0.8);
        this.#clase('tira', false);
        if (encesta) {
          this.#clase('celebra', true);
          this.#confeti();
          this.cara.expresar('risa', 1800);
        } else this.cara.expresar('confundido', 1500);
        if (!(await pausa(1900))) return;
        this.#clase('celebra', false);
        await this.#caminar(520, tok);
      },
      async () => {
        // Mira jugar al gatico con su ovillo y se ríe.
        this.el('gato').classList.add('gato-juega');
        this.#mueve('ovillo', 460, 690, 1, 1.6);
        this.cara.mirarHacia(-0.8, 0.6, 3500);
        if (!(await pausa(1800))) return;
        this.#mueve('ovillo', 400, 690, 1, 1.6);
        this.cara.expresar('risa', 1500);
        this.#flash('brinco', 1000);
        if (!(await pausa(2000))) return;
        this.el('gato').classList.remove('gato-juega');
      },
      async () => {
        // Se pone los audífonos y baila.
        this.audifonos(4200);
        this.#clase('celebra', true);
        this.cara.expresar('feliz', 4000);
        if (!(await pausa(4000))) return;
        this.#clase('celebra', false);
      },
      async () => {
        // Va a ver la tele un rato.
        if (!(await this.#caminar(830, tok))) return;
        this.cara.mirarHacia(0.9, -0.1, 4000);
        this.cara.expresar('feliz', 4000);
        if (!(await pausa(4500))) return;
        await this.#caminar(520, tok);
      },
      async () => {
        // Te saluda.
        this.#clase('saluda', true);
        this.cara.expresar('feliz', 2200);
        if (!(await pausa(2200))) return;
        this.#clase('saluda', false);
      },
    ];
    let previa = -1;
    while (sigue()) {
      if (!(await pausa(3000 + Math.random() * 4000))) break;
      if (document.hidden) continue;
      let i;
      do i = Math.floor(Math.random() * RUTINAS.length);
      while (i === previa);
      previa = i;
      await RUTINAS[i]();
    }
    ['lanza', 'tira', 'celebra', 'saluda'].forEach((c) => this.#clase(c, false));
    this.el('perro').classList.remove('corre');
    this.el('gato').classList.remove('gato-juega');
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

  #mueve(id, x, y, s = 1, dur = 1.6, r = 0) {
    const el = this.el(id);
    el.style.setProperty(id === 'troco' ? '--dur' : '--pdur', dur + 's');
    el.style.transform = `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`;
    if (id === 'troco') this.pos = { x, y, s, r };
  }

  // Pone el punto (cx, cy) del mundo en el centro de la pantalla, con zoom.
  #camara(cx, cy, z, ya = false) {
    this.zoom = { cx, cy, z };
    const vw = innerWidth || 1280;
    const vh = innerHeight || 800;
    const s = Math.max(vw / 1280, vh / 800) * z;
    let tx = vw / 2 - cx * s;
    let ty = vh / 2 - cy * s;
    tx = Math.min(0, Math.max(vw - 3 * W * s, tx));
    ty = Math.min(0, Math.max(vh - 800 * s, ty));
    if (ya) this.svg.style.transition = 'none';
    else {
      this.svg.classList.add('moviendo');
      clearTimeout(this._mov);
      this._mov = setTimeout(() => this.svg.classList.remove('moviendo'), 2500);
    }
    this.svg.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;
    if (ya) {
      void this.svg.getBoundingClientRect();
      this.svg.style.transition = '';
    }
  }
}
