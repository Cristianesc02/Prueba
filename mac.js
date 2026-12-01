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

// El Mac de Cristian en la Wi-Fi de la casa (lo instaló Claude en el Mac). Si el router le cambia la IP, se busca solo.
const MAC_DE_CASA = '192.168.40.42:7777';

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

async function pedir(metodo, ruta, cuerpo, ms = 15000, otra = null) {
  const { direccion: guardada, codigo } = leer();
  const direccion = otra || guardada;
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
  if (res.status === 403) throw Object.assign(new Error('En el Mac tocaron «No».'), { negado: true });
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
  alAviso: null, // la app muestra estos avisos ("Encontré tu Mac…")

  // Busca el Mac en la Wi-Fi y devuelve "ip:puerto": primero donde ya se sabe que está (o la dirección escrita),
  // luego Bonjour o barriendo la red.
  async buscar(dirs = []) {
    const fallas = [];
    for (const d of [...new Set([...dirs, leer().direccion, MAC_DE_CASA].filter(Boolean))]) {
      const dir = d.includes(':') ? d : d + ':7777';
      try {
        const r = await pedir('GET', '/hola', null, 5000, dir);
        if (r.troco) return dir;
        fallas.push(`${dir}: no es Troco`);
      } catch (e) {
        fallas.push(`${dir}: ${e.message.replace(/^No pude hablar con el Mac /, '')}`);
      }
    }
    try {
      return await mac.buscarEnRed();
    } catch (e) {
      // Que se sepa qué pasó (firewall del Mac, otra Wi-Fi, Mac apagado…).
      throw new Error(`${e.message}. Probé ${fallas.join(' · ')}`);
    }
  },
  buscarEnRed() {
    if (!N?.buscarMac) return Promise.reject(new Error('Buscar el Mac necesita la app de Troco versión 8.'));
    const id = 'b' + ++n;
    const r = new Promise((resolve, reject) => {
      pendientes.set(id, { resolve, reject });
      setTimeout(() => pendientes.delete(id) && reject(new Error('No encontré el Mac en la Wi-Fi')), 30000);
    });
    N.buscarMac(id);
    return r;
  },

  // Sin escribir nada: encuentra el Mac y, si es la primera vez, pide que toques "Permitir" en el Mac.
  async autoconectar({ insistir = false, direccion = '' } = {}) {
    if (mac.buscando) return false;
    const negado = +localStorage.getItem('troco.mac.negado') || 0;
    if (!insistir && Date.now() - negado < 24 * 3600e3) return false;
    mac.buscando = true;
    try {
      const dir = await mac.buscar(direccion ? [direccion] : []);
      const { codigo } = leer();
      if (codigo) {
        // Ya emparejados: quizá el Mac cambió de dirección (el router se la cambia).
        mac.guardar(dir, codigo);
        try {
          await mac.salud();
          mac.alAviso?.('💻 Mac conectado ✔');
          return true;
        } catch {}
      }
      mac.alAviso?.('💻 Encontré tu Mac. Toca «Permitir» en el aviso de Troco que salió en el Mac.');
      const r = await pedir('POST', '/emparejar', { dispositivo: 'La tablet de Troco' }, 100000, dir);
      mac.guardar(dir, r.codigo);
      await mac.salud();
      localStorage.removeItem('troco.mac.negado');
      mac.alAviso?.('💻 Mac conectado ✔ Ya le puedo encargar cosas.');
      return true;
    } catch (e) {
      if (e.negado) localStorage.setItem('troco.mac.negado', String(Date.now()));
      if (insistir) mac.alAviso?.('💻 ' + e.message);
      return false;
    } finally {
      mac.buscando = false;
    }
  },

  // Encarga algo al Mac y avisa al terminar (alTerminar recibe { decir, detalle, tickets }).
  async encargar(texto, contexto, { alTerminar, alAvance, alPaso } = {}) {
    const { id } = await pedir('POST', '/tareas', { texto, contexto });
    mac.tareas.set(id, { texto, inicio: Date.now() });
    let avisado = 0;
    let ultimo = '';
    let desde = Date.now();
    const revisar = async () => {
      if (!mac.tareas.has(id)) return; // cancelada
      try {
        const t = await pedir('GET', `/tareas/${id}`);
        if (t.estado === 'listo' || t.estado === 'error' || t.estado === 'cancelada') {
          mac.tareas.delete(id);
          alTerminar?.(t.estado === 'listo' ? t.resultado || {} : { decir: 'No pude terminarlo en el Mac: ' + (t.error || 'se canceló'), error: true });
          return;
        }
        if (t.avance && t.avance !== ultimo) {
          ultimo = t.avance;
          desde = Date.now();
          alPaso?.(t.avance, t.pasos || []);
        }
        const lleva = Date.now() - mac.tareas.get(id).inicio;
        if (!avisado && lleva > 45000) {
          avisado = 1;
          alAvance?.(ultimo ? `Sigo en eso: ${ultimo.toLowerCase()}.` : 'Sigo en eso, te aviso.');
        } else if (avisado === 1 && Date.now() - desde > 120000) {
          avisado = 2;
          alAvance?.('La Mac lleva rato quieta. Puede que Chrome en la Mac esté pidiendo un permiso: revisa si hay un aviso de Claude y dale Permitir.');
        }
      } catch {}
      setTimeout(revisar, 2500);
    };
    setTimeout(revisar, 2000);
    return id;
  },

  // Música por la app de Spotify del Mac: suena (o se pausa, cambia, sube…) donde ya esté sonando.
  musica: (accion, que = '') => pedir('POST', '/musica', { accion, que }, 20000),

  // Vigilante de Gmail (corre en la Mac): leer o cambiar { activo, cada_min, desde, hasta, ya }.
  vigilante: (cambios) => (cambios ? pedir('POST', '/vigilante', cambios) : pedir('POST', '/vigilante', {})),
  casa: (args) => pedir('POST', '/casa', args, 20000),
  alCorreo: null, // la app avisa con voz cada correo importante
  async revisarAvisos() {
    const guardado = localStorage.getItem('troco.mac.aviso');
    const r = await pedir('GET', `/avisos?desde=${guardado || 0}`, null, 8000);
    localStorage.setItem('troco.mac.aviso', String(r.ultimo || 0));
    // La primera vez solo se marca dónde va (no se repiten avisos viejos); y nada de avisos de hace más de 3 horas.
    if (guardado == null) return;
    for (const a of r.avisos || []) if (Date.now() - Date.parse(a.fecha) < 3 * 3600e3) mac.alCorreo?.(a);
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
// Si no está emparejado o no responde (p. ej. le cambió la dirección), lo busca solo en la Wi-Fi cada rato.
if (N?.mac) {
  let fallos = 0;
  const revisar = async () => {
    if (!mac.configurado()) return mac.autoconectar();
    try {
      await mac.salud();
      fallos = 0;
    } catch {
      if (++fallos % 5 === 1) mac.autoconectar();
    }
  };
  setTimeout(revisar, 4000);
  setInterval(revisar, 120000);
  // Avisos del vigilante de correos: cada minuto.
  setInterval(() => mac.configurado() && mac.vivo !== false && mac.revisarAvisos().catch(() => {}), 60000);
}
