// Guarda la app para que abra aunque no haya internet. Primero intenta la red,
// así cada actualización que se publique llega sola a la tablet.
const CACHE = 'troco-v32';
const ARCHIVOS = ['./', 'index.html', 'styles.css', 'app.js', 'config.js', 'face.js', 'casa.js', 'casa-arte.js', 'spotify.js', 'spotify.html', 'chat.js', 'live.js', 'gratis.js', 'widgets.js', 'oido.js', 'nativo.js', 'memory.js', 'tools.js', 'agenda.js', 'trabajo.js', 'mac.js', 'ambiente.js', 'integraciones.js', 'claude.js', 'capture-worklet.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Gemini va directo, sin caché
  e.respondWith(
    // no-cache: siempre pregunta si hay versión nueva (si no cambió, la red responde 304 y es rapidísimo).
    fetch(e.request, { cache: 'no-cache' })
      .then((r) => {
        const copia = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
