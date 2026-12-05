// Mude a versão do cache sempre que alterar qualquer arquivo.
const CACHE = 'agroperda-1.2';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'exemplo.jpg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/model.js', 'js/install.js', 'model/grao.onnx', 'vendor/ort.wasm.min.mjs', 'vendor/ort-wasm-simd-threaded.mjs', 'vendor/ort-wasm-simd-threaded.wasm',
  ...['app', 'blobs', 'calc', 'config', 'detect', 'frame', 'geometry'].map(n => `js/${n}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('agroperda-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
