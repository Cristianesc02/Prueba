// Conexión con el "cerebro de trabajo" en el Mac (agente con Claude Code).
// Va por la Wi-Fi de la casa a través de la app de Android (una página https no puede hablar con la red local).
// Protocolo: GET /salud · POST /tareas {texto, contexto} → {id} · GET /tareas/:id → {estado, resultado} · POST /tareas/:id/cancelar
const N = window.TrocoNativo;
const leer = () => {
  try {
    return JSON.parse(localStorage.getItem('troco.mac') || '{}');
  } catch {
    return {};
  }
};

const pendientes = new Map();
let n = 0;
const anterior = window.__trocoNativo;
window.__trocoNativo = (e) => {
  if (e.tipo === 'mac') {
    const p = pendientes.get(e.id);
    if (!p) return;
    pendientes.delete(e.id);
    e.evento === 'error' ? p.reject(new Error(e.dato || 'Sin respuesta del Mac')) : p.resolve(e.dato);
    return;
  }
  anterior?.(e);
};

async function pedir(metodo, ruta, cuerpo, ms = 15000) {
  const { direccion, codigo } = leer();
  if (!N?.mac) throw new Error('Hablar con el Mac necesita la app de Android de Troco (versión 7).');
  if (!direccion) throw new Error('Falta emparejar el Mac (⚙ → Mac).');
  const id = 'm' + ++n;
  const r = new Promise((resolve, reject) => {
    pendientes.set(id, { resolve, reject });
    setTimeout(() => pendientes.delete(id) && reject(new Error('El Mac no respondió')), ms);
  });
  N.mac(id, metodo, `http://${direccion}${ruta}`, codigo || '', cuerpo ? JSON.stringify(cuerpo) : '');
  const res = JSON.parse(await r);
  const body = res.body ? JSON.parse(res.body) : {};
  if (res.status === 401) throw new Error('El código del Mac no coincide. Vuelve a emparejar en ⚙ → Mac.');
  if (res.status >= 400) throw new Error(body.error || `El Mac respondió ${res.status}`);
  return body;
}

export const mac = {
  config: leer,
  guardar(direccion, codigo) {
    const d = String(direccion).trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
    localStorage.setItem('troco.mac', JSON.stringify({ direccion: d.includes(':') ? d : d + ':7777', codigo: String(codigo).trim() }));
    mac.vivo = null;
  },
  configurado: () => !!leer().direccion && !!N?.mac,
  vivo: null, // true/false según la última revisión
  async salud() {
    try {
      const r = await pedir('GET', '/salud', null, 5000);
      mac.vivo = !!r.ok;
      return r;
    } catch (e) {
      mac.vivo = false;
      throw e;
    }
  },
  tareas: new Map(), // id → { texto, inicio }

  // Encarga algo al Mac y avisa al terminar (alTerminar recibe { decir, detalle, tickets }).
  async encargar(texto, contexto, { alTerminar, alAvance } = {}) {
    const { id } = await pedir('POST', '/tareas', { texto, contexto });
    mac.tareas.set(id, { texto, inicio: Date.now() });
    let avisado = false;
    const revisar = async () => {
      if (!mac.tareas.has(id)) return; // cancelada
      try {
        const t = await pedir('GET', `/tareas/${id}`);
        if (t.estado === 'listo' || t.estado === 'error') {
          mac.tareas.delete(id);
          alTerminar?.(t.estado === 'listo' ? t.resultado || {} : { decir: 'No pude terminarlo en el Mac: ' + (t.error || 'error'), error: true });
          return;
        }
        if (!avisado && Date.now() - mac.tareas.get(id).inicio > 45000) {
          avisado = true;
          alAvance?.('Sigo en eso, te aviso.');
        }
      } catch {}
      setTimeout(revisar, 3000);
    };
    setTimeout(revisar, 2500);
    return id;
  },

  // "Olvídalo": corta todo lo que esté haciendo el Mac.
  async cancelarTodo() {
    const ids = [...mac.tareas.keys()];
    mac.tareas.clear();
    await Promise.all(ids.map((id) => pedir('POST', `/tareas/${id}/cancelar`).catch(() => {})));
    return ids.length;
  },
};

// Revisa cada minuto si el Mac está prendido (para saber qué decir sin él).
if (N?.mac) {
  const revisar = () => mac.configurado() && mac.salud().catch(() => {});
  setTimeout(revisar, 3000);
  setInterval(revisar, 60000);
}
