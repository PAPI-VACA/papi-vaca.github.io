// Primero la red, para que las versiones nuevas lleguen solas; si no hay
// internet, lo guardado.
const CACHE = 'neon-drift-v7';
const FILES = ['./', './index.html', './manifest.webmanifest', './ui.css', './vendor/three.module.js', './vendor/three.core.js',
  ...['ai', 'audio', 'batalla', 'bonao', 'camera', 'car', 'carfx', 'carmesh', 'city', 'ciudad', 'collide', 'copas', 'fx', 'garage', 'garaje', 'hud', 'icons', 'input', 'items', 'kit', 'landmarks', 'layout', 'luz', 'main', 'perf', 'pilot', 'pistas', 'props', 'race', 'save', 'scenery', 'score', 'screens', 'theme', 'track', 'trackmesh', 'vinyls'].map((n) => `./js/${n}.js`),
  ...['relampago', 'vortice', 'cometa', 'trueno'].flatMap((n) => [`./models/${n}.bin`, `./models/${n}-lejos.bin`]),
  ...['autopista', 'duarte', 'grande', 'hortensias', 'libertad', 'recta', 'yuna'].map((n) => `./pistas/${n}.js`),
  ...[0, 1, 2, 3, 4, 5].map((n) => `./models/kit-${n}.bin`),
  ...['estuco', 'concreto', 'cortina', 'zinc', 'persiana', 'ventana', 'loseta', 'madera', 'acera', 'tierra', 'vitrina', 'metal', 'asfalto'].flatMap((n) => [`./texturas/${n}c.webp`, `./texturas/${n}n.webp`]), './texturas/cielo.webp',
  './models/bonao.bin', './models/gente.bin', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('neon-drift-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
