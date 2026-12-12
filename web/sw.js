// FacePalm Game — service worker simples (PWA).
// Cacheia o shell do app para o jogo abrir offline. Não toca na lógica
// do jogo nem no save: o progresso continua no localStorage (ver app.js).
const CACHE_NAME = 'facepalm-v1';
const ASSETS = [
  './',
  './index.html',
  './app.js',
  './styles.css',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  '../android/app/src/main/res/drawable/androidfacepalm.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) =>
        // Um arquivo falhando (ex. mascote fora do Pages) não pode
        // derrubar o cache do resto do shell.
        Promise.all(ASSETS.map((url) => cache.add(url).catch(() => undefined)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Network-first: com rede, sempre busca a versão atual (e atualiza o
  // cache); sem rede, cai para o shell cacheado. Cache-first puro
  // prenderia o jogo instalado numa versão antiga do app.js/index.html
  // até alguém trocar o CACHE_NAME na mão.
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && new URL(event.request.url).origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
