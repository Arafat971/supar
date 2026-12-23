// Keeps the till working when the internet drops. Network first, so a new version shows up as soon as there is a connection.
const CACHE = 'fast-pos-v3';
const FILES = ['./', 'manifest.json', 'css/base.css', 'css/app.css', 'vendor/qrcode.mjs', 'vendor/noble.mjs',
  ...['api', 'barcode', 'buying', 'camera', 'cloud', 'config', 'core', 'count', 'db', 'demo', 'fatoora', 'i18n', 'icons', 'labels', 'lines', 'main', 'merge', 'offers', 'people', 'pos', 'receipt', 'register', 'reports', 'sales', 'session', 'settings', 'stock', 'theme', 'ui', 'zatca'].map(f => `js/${f}.js`),
  ...['banana', 'bread', 'chips', 'dates', 'eggs', 'laban', 'oil', 'rice', 'tea', 'water'].map(f => `img/${f}.webp`), 'img/icon.svg',
  ...['barlow-latin-400-normal', 'barlow-latin-500-normal', 'barlow-latin-600-normal', 'barlow-condensed-latin-600-normal', 'barlow-condensed-latin-700-normal', 'barlow-condensed-latin-700-italic',
    'ibm-plex-sans-arabic-arabic-400-normal', 'ibm-plex-sans-arabic-arabic-500-normal', 'ibm-plex-sans-arabic-arabic-600-normal', 'hind-siliguri-bengali-400-normal', 'hind-siliguri-bengali-500-normal', 'hind-siliguri-bengali-600-normal'].map(f => `fonts/${f}.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('fast-pos-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
