// Caché simple para jugar sin conexión después de la primera visita.
const C = 'vuelo-origen-v13', A = ['./', 'index.html', 'juego.css', 'juego.js', 'core/calidad.js', 'mundo/bioma.js', 'mundo/vegetacion.js', 'mundo/vegetacion.worker.js', 'mundo/agua.js', 'mundo/caminos.js', 'terreno/caminos.json', 'sonidos/vaca.mp3', 'sonidos/cerdo.mp3', 'fauna/peces.js', 'terreno/heightmap.png', 'terreno/heightmap.json', 'sonidos/motor-avioneta.mp3'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(A)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request))); });
