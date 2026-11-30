// Fondo vivo detrás de Troco: cambia con la hora del día y el clima (o el que elijas en ⚙).
// Dibujado en un canvas, a pocos cuadros por segundo para no gastar batería.
const cv = document.getElementById('ambiente');
const ctx = cv.getContext('2d');
let modo = 'auto';
let lluvia = false;
let particulas = [];
let actual = '';
let ultimo = 0;

export const AMBIENTES = { auto: 'Automático (hora y clima)', noche: 'Noche estrellada', atardecer: 'Atardecer', dia: 'Día con luz', aurora: 'Aurora boreal', lluvia: 'Lluvia', ninguno: 'Negro (sin fondo)' };

export function elegir(m) {
  modo = m || 'auto';
  actual = '';
}
export function clima(llueve) {
  lluvia = !!llueve;
  actual = '';
}

function escena() {
  if (modo !== 'auto') return modo;
  if (lluvia) return 'lluvia';
  const h = new Date().getHours();
  if (h >= 19 || h < 5) return 'noche';
  if (h >= 17) return 'atardecer';
  return 'dia';
}

function tamano() {
  const r = Math.min(window.devicePixelRatio || 1, 1.5);
  cv.width = innerWidth * r;
  cv.height = innerHeight * r;
  actual = '';
}
addEventListener('resize', tamano);
tamano();

function preparar(e) {
  const W = cv.width;
  const H = cv.height;
  const n = { noche: 120, dia: 26, atardecer: 30, aurora: 90, lluvia: 140, ninguno: 0 }[e] || 0;
  particulas = Array.from({ length: n }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: e === 'noche' || e === 'aurora' ? Math.random() * 2 + 0.6 : Math.random() * 3 + 1.5,
    f: Math.random() * Math.PI * 2,
    v: e === 'lluvia' ? 9 + Math.random() * 8 : 0.15 + Math.random() * 0.35,
  }));
  fugaz = null;
}

const FONDO = {
  noche: ['#02030a', '#070b1f'],
  atardecer: ['#1a0a22', '#3a1430'],
  dia: ['#06202a', '#0d3440'],
  aurora: ['#010409', '#04121a'],
  lluvia: ['#0a0f16', '#141d28'],
  ninguno: ['#000', '#000'],
};
let fugaz = null;

function dibujar(t) {
  requestAnimationFrame(dibujar);
  if (document.hidden || t - ultimo < 1000 / 24) return; // ~24 cuadros por segundo
  ultimo = t;
  const e = escena();
  if (e !== actual) {
    actual = e;
    preparar(e);
  }
  const W = cv.width;
  const H = cv.height;
  const [a, b] = FONDO[e] || FONDO.ninguno;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (e === 'ninguno') return;

  if (e === 'aurora') {
    // Cortinas de luz que ondulan.
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 20) {
        const y = H * (0.25 + k * 0.08) + Math.sin(x / 180 + t / (1400 + k * 500) + k) * 40;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.lineTo(W, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      const c = ['rgba(80,255,180,', 'rgba(120,160,255,', 'rgba(200,120,255,'][k];
      const ga = ctx.createLinearGradient(0, 0, 0, H * 0.5);
      ga.addColorStop(0, c + '0)');
      ga.addColorStop(1, c + '0.10)');
      ctx.fillStyle = ga;
      ctx.fill();
    }
  }
  if (e === 'atardecer') {
    const sol = ctx.createRadialGradient(W * 0.5, H * 1.05, 0, W * 0.5, H * 1.05, H * 0.7);
    sol.addColorStop(0, 'rgba(255,140,60,.35)');
    sol.addColorStop(1, 'rgba(255,80,120,0)');
    ctx.fillStyle = sol;
    ctx.fillRect(0, 0, W, H);
  }

  for (const p of particulas) {
    if (e === 'lluvia') {
      p.y += p.v;
      p.x -= p.v * 0.15;
      if (p.y > H) {
        p.y = -20;
        p.x = Math.random() * W * 1.2;
      }
      ctx.strokeStyle = 'rgba(160,210,255,.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.v * 0.15, p.y - p.v * 1.6);
      ctx.stroke();
    } else if (e === 'noche' || e === 'aurora') {
      const brillo = 0.45 + 0.4 * Math.sin(t / 700 + p.f); // titilan
      ctx.fillStyle = `rgba(255,255,255,${brillo})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 7);
      ctx.fill();
    } else {
      // Polvo de luz que flota hacia arriba.
      p.y -= p.v;
      p.x += Math.sin(t / 2000 + p.f) * 0.3;
      if (p.y < -10) {
        p.y = H + 10;
        p.x = Math.random() * W;
      }
      const col = e === 'atardecer' ? '255,180,120' : '124,247,255';
      ctx.fillStyle = `rgba(${col},${0.14 + 0.08 * Math.sin(t / 900 + p.f)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 3, 0, 7);
      ctx.fill();
    }
  }

  // De noche, de vez en cuando, una estrella fugaz.
  if (e === 'noche') {
    if (!fugaz && Math.random() < 0.004) fugaz = { x: Math.random() * W * 0.7, y: Math.random() * H * 0.3, vida: 1 };
    if (fugaz) {
      fugaz.x += 14;
      fugaz.y += 6;
      fugaz.vida -= 0.03;
      const gr = ctx.createLinearGradient(fugaz.x - 90, fugaz.y - 38, fugaz.x, fugaz.y);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(1, `rgba(255,255,255,${Math.max(0, fugaz.vida)})`);
      ctx.strokeStyle = gr;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fugaz.x - 90, fugaz.y - 38);
      ctx.lineTo(fugaz.x, fugaz.y);
      ctx.stroke();
      if (fugaz.vida <= 0) fugaz = null;
    }
  }
}
requestAnimationFrame(dibujar);
