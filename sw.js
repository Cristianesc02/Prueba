// Guarda la app para que abra aunque no haya internet. Primero intenta la red,
// así cada actualización que se publique llega sola a la tablet.
const CACHE = 'troco-v30';
const ARCHIVOS = ['./', 'index.html', 'styles.css', 'app.js', 'config.js', 'face.js', 'casa.js', 'casa-arte.js', 'spotify.js', 'spotify.html', 'chat.js', 'live.js', 'gratis.js', 'widgets.js', 'oido.js', 'nativo.js', 'memory.js', 'tools.js', 'agenda.js', 'trabajo.js', 'mac.js', 'ambiente.js', 'integraciones.js', 'tuya.js', 'claude.js', 'capture-worklet.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Gemini va directo, sin caché
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copia = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
