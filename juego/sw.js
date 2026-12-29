// Service worker: el juego funciona sin conexión después de la primera visita.
// IMPORTANTE: cada vez que publiques cambios en el juego, sube el número de VERSION (limphoria-v7, v3…).
// Así los jugadores ven "Hay una actualización — Toca para recargar" y reciben la versión nueva completa.
// Si agregas un archivo nuevo (textura, sonido, módulo .js), agrégalo también a ARCHIVOS.
const VERSION = 'limphoria-v53';
const FUENTES = 'limphoria-fuentes'; // Google Fonts: se guardan aparte y sobreviven a las actualizaciones
const CSS_FUENTES = 'https://fonts.googleapis.com/css2?family=Overlock:wght@400;700;900&family=Jost:wght@300;400;500;600&family=Bodoni+Moda:ital@1&display=swap';
const ARCHIVOS = [
  './', 'index.html', 'juego.css', 'interfaz.css', 'juego.js', 'manifest.webmanifest', 'core/app.js', 'core/calidad.js', 'core/hud.js', 'core/guardado.js', 'core/mundos.js', 'mundo/generador.js', 'mundo/pistas.js', 'mundo/agua.js',
  'mundo/avioneta3d.js', 'mundo/duende.js', 'mundo/duende.bin', 'mundo/bioma.js', 'mundo/caminos.js', 'mundo/riberas.js', 'mundo/camioneta.js', 'mundo/economia.js', 'mundo/fisica.js', 'mundo/tycoon.js', 'mundo/haciendas3d.js', 'mundo/motos.js', 'mundo/vegetacion.js', 'mundo/vegetacion.worker.js', 'multiplayer.js',
  'graficos/acabado.js', 'graficos/atmosfera.js', 'graficos/borde.js', 'graficos/escultura.js', 'graficos/geometria.js', 'graficos/movimiento.js', 'graficos/nieve.js', 'graficos/nubes.js', 'graficos/particulas.js', 'graficos/pbr.js', 'graficos/relieve.js', 'graficos/terreno.js', 'graficos/tono.js',
  'fauna/peces.js', 'fauna/tigre.js', 'fauna/tigreCachorro.js', 'terreno/caminos.json', 'terreno/heightmap.json', 'terreno/heightmap.png', 'texturas/adobe.jpg',
  'texturas/adobe_n.jpg', 'texturas/cafe.webp', 'texturas/cal.jpg', 'texturas/camino.jpg', 'texturas/corteza.jpg', 'texturas/corteza_eucalipto.jpg',
  'texturas/deck.jpg', 'texturas/empedrado.jpg', 'texturas/eucalipto.webp', 'texturas/follaje.webp', 'texturas/helecho.webp', 'texturas/mango.webp',
  'texturas/marmol.jpg', 'texturas/naranjo.webp', 'texturas/pasto.jpg', 'texturas/pasto_aereo.jpg', 'texturas/pasto_mata.webp',
  'texturas/piedra.jpg', 'texturas/piedra_n.jpg', 'texturas/platano.webp', 'texturas/roca.jpg', 'texturas/tablas.jpg', 'texturas/teja.jpg',
  'texturas/teja_n.jpg', 'texturas/tierra.jpg', 'sonidos/cerdo.mp3', 'sonidos/motor-avioneta.mp3', 'sonidos/vaca.mp3', 'iconos/taza.svg', 'iconos/taza-apple-180.png',
  'iconos/taza-48.png', 'iconos/taza-192.png', 'iconos/taza-512.png', 'iconos/taza-maskable-192.png', 'iconos/taza-maskable-512.png',
  'lib/jolt/jolt-physics.wasm.js', 'lib/jolt/jolt-physics.wasm.wasm', 'lib/n8ao/dist/N8AO.js', 'lib/postprocessing/build/index.js', 'lib/three/build/three.module.js',
  'lib/three/examples/jsm/postprocessing/EffectComposer.js', 'lib/three/examples/jsm/postprocessing/MaskPass.js',
  'lib/three/examples/jsm/postprocessing/Pass.js',
  'lib/three/examples/jsm/postprocessing/RenderPass.js', 'lib/three/examples/jsm/postprocessing/SMAAPass.js',
  'lib/three/examples/jsm/postprocessing/ShaderPass.js', 'lib/three/examples/jsm/postprocessing/UnrealBloomPass.js',
  'lib/three/examples/jsm/shaders/CopyShader.js', 'lib/three/examples/jsm/shaders/FXAAShader.js',
  'lib/three/examples/jsm/shaders/LuminosityHighPassShader.js',
  'lib/three/examples/jsm/shaders/SMAAShader.js', 'lib/three/examples/jsm/utils/BufferGeometryUtils.js', 'img/logo-taza.png',
  'img/logo-nombre.png'
];
// modelos, texturas, sonidos, relieve y librerías: primero la caché y se actualizan en segundo plano
const RECURSO = /\/(texturas|sonidos|terreno|iconos|lib)\/|\/img\//;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION);
  await c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' }))); // si falta uno, no se instala (se reintenta luego)
  // fuentes: lo que se pueda, sin impedir la instalación
  try {
    const f = await caches.open(FUENTES), r = await fetch(CSS_FUENTES);
    if (r.ok) { const css = await r.clone().text(); await f.put(CSS_FUENTES, r);
      await Promise.all([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => fetch(m[1]).then(x => x.ok && f.put(m[1], x)).catch(() => {}))); }
  } catch {}
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION && k !== FUENTES) await caches.delete(k); // borra versiones viejas
  await self.clients.claim();
})()));

// la página pide activar la versión nueva cuando el jugador toca "Toca para recargar"
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(desdeCache(req, FUENTES)); return; }
  if (url.origin !== location.origin) return; // otros sitios (p. ej. PeerJS del multijugador): directo a internet
  if (req.mode === 'navigate') { // la página (también con ?sala=...)
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)).catch(() => caches.match('index.html')));
    return;
  }
  if (RECURSO.test(url.pathname)) { e.respondWith(cacheYActualizar(req, e)); return; }
  e.respondWith(desdeCache(req, VERSION));
});

async function desdeCache(req, nombre) {
  const r = await caches.match(req); if (r) return r;
  const red = await fetch(req);
  if (red.ok || red.type === 'opaque') { const c = await caches.open(nombre); c.put(req, red.clone()).catch(() => {}); }
  return red;
}

async function cacheYActualizar(req, e) {
  const c = await caches.open(VERSION), guardada = await c.match(req, { ignoreSearch: true });
  const red = fetch(req).then(r => { if (r.ok && r.status === 200) c.put(req, r.clone()).catch(() => {}); return r; });
  if (guardada) { e.waitUntil(red.catch(() => {})); return guardada; }
  return red;
}
