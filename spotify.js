// Spotify de verdad: Troco se conecta a tu cuenta (Premium) y usa la API oficial para buscar y darle play
// en la tablet, sin depender de que la app de Spotify "entienda" una búsqueda.
// Conexión (una vez): app propia en developer.spotify.com → Client ID → ⚙ → Conectar Spotify.
// El inicio de sesión es con PKCE (sin secreto): se abre Chrome, aceptas, y spotify.html te devuelve a Troco.
const KEY = 'troco.spotify.v1';
// Client ID de la app "Troco" en developer.spotify.com (no es secreto: con PKCE no hay clave secreta).
// Con este valor, Spotify viene listo: la primera vez que pides música solo tocas "Aceptar".
const CLIENT_ID_TROCO = '';
const AUTH = 'https://accounts.spotify.com';
const API = 'https://api.spotify.com/v1';
const PERMISOS = 'user-read-playback-state user-modify-playback-state user-read-currently-playing user-library-read playlist-read-private';
export const REDIRECCION = new URL('spotify.html', location.href.split('?')[0].replace(/[^/]*$/, '')).href;

const leer = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
};
const guardar = (d) => localStorage.setItem(KEY, JSON.stringify(d));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const azar = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const normal = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();

export const spotify = {
  get clientId() {
    return leer().clientId || CLIENT_ID_TROCO;
  },
  conectado() {
    const d = leer();
    return !!(d.clientId && d.refresh);
  },
  desconectar() {
    const d = leer();
    guardar({ clientId: d.clientId });
  },

  // Abre el inicio de sesión de Spotify en el navegador.
  async conectar(clientId) {
    clientId = String(clientId || '').trim();
    if (!/^[0-9a-f]{32}$/i.test(clientId)) throw new Error('El Client ID son 32 letras y números (lo copias del panel de Spotify).');
    const verificador = azar(48);
    const reto = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador)));
    const estado = azar(12);
    guardar({ ...leer(), clientId, verificador, estado });
    const url = `${AUTH}/authorize?${new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: REDIRECCION, scope: PERMISOS, code_challenge_method: 'S256', code_challenge: reto, state: estado })}`;
    const N = window.TrocoNativo;
    if (N?.abrirAutorizacion) N.abrirAutorizacion(url);
    else location.href = url;
    return url;
  },

  // Llega el código (troco://spotify?code=…, o la URL de spotify.html): lo cambia por las llaves.
  async recibir(enlace) {
    const q = new URL(String(enlace).replace(/^troco:\/\//, 'https://troco/')).searchParams;
    const d = leer();
    d.clientId ||= CLIENT_ID_TROCO;
    if (q.get('error')) throw new Error(q.get('error') === 'access_denied' ? 'No aceptaste el permiso en Spotify.' : q.get('error'));
    if (!q.get('code') || !d.verificador) throw new Error('No llegó el código de Spotify. Intenta conectar otra vez.');
    if (q.get('state') !== d.estado) throw new Error('El enlace de Spotify no coincide. Intenta conectar otra vez.');
    const r = await fetch(`${AUTH}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: REDIRECCION, client_id: d.clientId, code_verifier: d.verificador }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Spotify no aceptó el código: ' + (j.error_description || j.error || r.status));
    guardar({ clientId: d.clientId, acceso: j.access_token, refresh: j.refresh_token, vence: Date.now() + (j.expires_in - 60) * 1000 });
    return true;
  },

  async token() {
    const d = leer();
    if (!d.refresh) throw new Error('Spotify no está conectado (⚙ → Música → Conectar Spotify).');
    if (d.acceso && Date.now() < d.vence) return d.acceso;
    const r = await fetch(`${AUTH}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: d.refresh, client_id: d.clientId }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (j.error === 'invalid_grant') this.desconectar();
      throw new Error('Spotify pidió conectar otra vez (⚙ → Música).');
    }
    guardar({ ...d, acceso: j.access_token, refresh: j.refresh_token || d.refresh, vence: Date.now() + (j.expires_in - 60) * 1000 });
    return j.access_token;
  },

  async api(ruta, { metodo = 'GET', cuerpo } = {}) {
    const r = await fetch(API + ruta, {
      method: metodo,
      headers: { Authorization: 'Bearer ' + (await this.token()), ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    if (r.status === 204 || r.status === 202) return {};
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(j.error?.message || 'Spotify respondió ' + r.status);
      e.status = r.status;
      e.razon = j.error?.reason;
      throw e;
    }
    return j;
  },

  // La tablet como "dispositivo" de Spotify. Si Spotify está cerrado, lo abre un momento para que aparezca.
  async dispositivo() {
    const elegir = (lista) =>
      lista.find((d) => d.is_active && d.type !== 'Computer') ||
      lista.find((d) => /tablet|smartphone/i.test(d.type) || /lenovo|tab/i.test(d.name)) ||
      lista.find((d) => d.is_active);
    let d = elegir((await this.api('/me/player/devices')).devices || []);
    if (d) return { id: d.id, nombre: d.name, abrio: false };
    const N = window.TrocoNativo;
    if (!N?.musica) return null;
    N.musica('abrir', '', '', false);
    for (let i = 0; i < 12 && !d; i++) {
      await esperar(1000);
      d = elegir((await this.api('/me/player/devices')).devices || []);
    }
    return d ? { id: d.id, nombre: d.name, abrio: true } : null;
  },

  // Qué poner: busca en Spotify y arma lo que se le pasa a "play".
  async buscar(que, tipo) {
    const q = String(que || '').trim();
    if (!q || tipo === 'aleatorio' || /^(algo|musica|lo que sea|aleatori[oa]|mis (canciones|me gusta))$/i.test(q)) {
      // Tus "Me gusta", en desorden.
      const t = await this.api('/me/tracks?limit=50');
      const uris = (t.items || []).map((x) => x.track?.uri).filter(Boolean).sort(() => Math.random() - 0.5);
      if (uris.length) return { cuerpo: { uris }, aleatorio: true, nombre: 'tus Me gusta en aleatorio' };
      return this.buscar('éxitos Colombia', 'playlist');
    }
    const TIPOS = { cancion: 'track', artista: 'artist', album: 'album', playlist: 'playlist', podcast: 'show', genero: 'playlist' };
    const t = TIPOS[tipo] || 'track,artist,playlist';
    const r = await this.api(`/search?${new URLSearchParams({ q, type: t, limit: '5', market: 'from_token' })}`);
    const primero = (k) => (r[k]?.items || []).filter(Boolean)[0];
    const artista = primero('artists');
    // "pon Karol G" → la artista (en aleatorio). "pon Provenza" → la canción.
    if (artista && (tipo === 'artista' || normal(artista.name) === normal(q) || normal(q).startsWith(normal(artista.name) + ' '))) {
      if (!tipo || tipo === 'artista') return { cuerpo: { context_uri: artista.uri }, aleatorio: true, nombre: artista.name };
    }
    const cancion = primero('tracks');
    if (cancion) return { cuerpo: { uris: [cancion.uri] }, nombre: `${cancion.name} de ${cancion.artists?.[0]?.name || ''}`.trim() };
    const otro = primero('albums') || primero('playlists') || primero('shows') || artista;
    if (otro) return { cuerpo: { context_uri: otro.uri }, aleatorio: tipo === 'playlist' || tipo === 'genero' || otro.type === 'artist', nombre: otro.name };
    return null;
  },

  async reproducir(que, tipo) {
    const elegido = await this.buscar(que, tipo);
    if (!elegido) return { ok: false, error: `No encontré «${que}» en Spotify.` };
    const disp = await this.dispositivo();
    if (!disp) return { ok: false, error: 'No encuentro Spotify en la tablet. Ábrelo una vez y vuelve a pedírmelo.' };
    const id = encodeURIComponent(disp.id);
    try {
      await this.api(`/me/player/shuffle?state=${elegido.aleatorio ? 'true' : 'false'}&device_id=${id}`, { metodo: 'PUT' });
    } catch {}
    await this.api(`/me/player/play?device_id=${id}`, { metodo: 'PUT', cuerpo: elegido.cuerpo });
    if (disp.abrio) window.TrocoNativo?.musica?.('volver', '', '', false);
    return { ok: true, sonando: elegido.nombre, en: disp.nombre };
  },

  async control(accion, valor) {
    const rutas = { pausar: ['/me/player/pause', 'PUT'], seguir: ['/me/player/play', 'PUT'], siguiente: ['/me/player/next', 'POST'], anterior: ['/me/player/previous', 'POST'] };
    if (accion === 'aleatorio') return this.api(`/me/player/shuffle?state=${valor === false ? 'false' : 'true'}`, { metodo: 'PUT' });
    const [ruta, metodo] = rutas[accion] || [];
    if (!ruta) return null;
    return this.api(ruta, { metodo });
  },

  async sonando() {
    const r = await this.api('/me/player/currently-playing');
    const it = r.item;
    return it ? { nombre: it.name, de: it.artists ? it.artists.map((a) => a.name).join(', ') : it.show?.name || '', sonando: !!r.is_playing } : null;
  },
};
