// Casa inteligente con Tuya / Smart Life (enchufes, luces…): nube oficial de Tuya con firma HMAC.
// Funciona igual en la tablet (pasa por el puente nativo, sin CORS) y en Node (pruebas en el Mac).
// Las llaves NO van en el código: llegan una vez desde el Mac y se guardan en el equipo.

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (t) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
async function hmac(secreto, t) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(t))).toUpperCase();
}
const sinTilde = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/**
 * cred: { id, secreto, url }  ·  transporte(metodo, url, encabezados, cuerpo) → { status, body }
 */
export function crearTuya(cred, transporte) {
  let token = null;
  let vence = 0;
  let cache = { lista: null, hasta: 0 };

  async function firmar(metodo, ruta, cuerpo, conToken) {
    const t = String(Date.now());
    const firmaStr = [metodo, await sha256(cuerpo || ''), '', ruta].join('\n');
    const sign = await hmac(cred.secreto, cred.id + (conToken ? token : '') + t + firmaStr);
    const h = { client_id: cred.id, sign, t, sign_method: 'HMAC-SHA256', 'Content-Type': 'application/json' };
    if (conToken) h.access_token = token;
    return h;
  }
  async function llamar(metodo, ruta, cuerpoObj, conToken = true) {
    if (conToken && (!token || Date.now() > vence)) await pedirToken();
    const cuerpo = cuerpoObj ? JSON.stringify(cuerpoObj) : '';
    const r = await transporte(metodo, cred.url + ruta, await firmar(metodo, ruta, cuerpo, conToken), cuerpo);
    const j = typeof r.body === 'string' ? JSON.parse(r.body || '{}') : r.body;
    if (!j.success) {
      if (conToken && /token/i.test(j.msg || '') && !llamar.reintento) {
        token = null;
        llamar.reintento = true;
        try {
          return await llamar(metodo, ruta, cuerpoObj, conToken);
        } finally {
          llamar.reintento = false;
        }
      }
      throw new Error(`Tuya: ${j.msg || 'error'} (${j.code || r.status})`);
    }
    return j.result;
  }
  async function pedirToken() {
    const r = await llamar('GET', '/v1.0/token?grant_type=1', null, false);
    token = r.access_token;
    vence = Date.now() + (r.expire_time - 120) * 1000;
  }

  const api = {
    // Dispositivos del proyecto (los de Smart Life vinculados): [{ id, nombre, en_linea, prendido, codigo }]
    async dispositivos(fresco = false) {
      if (!fresco && cache.lista && Date.now() < cache.hasta) return cache.lista;
      const r = await llamar('GET', '/v2.0/cloud/thing/device?page_size=20');
      const lista = await Promise.all(
        (r || []).map(async (d) => {
          const est = await api.estado(d.id).catch(() => []);
          const sw = est.find((s) => /^switch(_1)?$|^switch_led$/.test(s.code));
          return { id: d.id, nombre: d.customName || d.name, en_linea: !!(d.isOnline ?? d.online), prendido: sw ? !!sw.value : null, codigo: sw?.code || 'switch_1' };
        }),
      );
      cache = { lista, hasta: Date.now() + 60000 };
      return lista;
    },
    estado: (id) => llamar('GET', `/v1.0/iot-03/devices/${id}/status`),
    // Busca por nombre ("estudio", "enchufe del estudio", "smart plug"); con uno solo, es ese.
    async buscar(nombre) {
      const lista = await api.dispositivos();
      if (!lista.length) return null;
      const q = sinTilde(nombre).replace(/^(el|la|los|las) /, '');
      return (
        lista.find((d) => sinTilde(d.nombre) === q) ||
        lista.find((d) => q && (sinTilde(d.nombre).includes(q) || q.includes(sinTilde(d.nombre)))) ||
        (api.alias[q] && lista.find((d) => d.id === api.alias[q])) ||
        (lista.length === 1 ? lista[0] : null)
      );
    },
    alias: {}, // "estudio" → id (el cuarto donde está en Smart Life)
    async prender(id, si, codigo = 'switch_1') {
      await llamar('POST', `/v1.0/iot-03/devices/${id}/commands`, { commands: [{ code: codigo, value: !!si }] });
      cache.hasta = 0;
      return true;
    },
  };
  return api;
}
