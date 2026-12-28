// Sistema de calidad por niveles. Todos los sistemas del juego leen sus presupuestos de esta tabla.
// Se elige automáticamente (GPU, memoria, núcleos y una prueba de 3 s en la pantalla de inicio);
// el jugador puede cambiarlo en Ajustes, y ?calidad=baja|media|alta|ultra lo fuerza.

export const NIVELES = ['baja', 'media', 'alta', 'ultra'];

// graf: efectos de la carpeta graficos/ — pbr: materiales con relieve y brillo físico; nubes: volumétricas (escala de resolución, pasos,
// muestras de luz, tamaño del ruido 3D, cantidad); desenfoque: lecturas por píxel (0 = versión liviana); particulas: simuladas en la GPU;
// espejo: reflejo plano del agua (tamaño, cada cuántos cuadros, hasta qué distancia); post.ao 'pc': oclusión ambiental solo en computadora;
// relieve: malla fina con roca desplazada (celda en m, celdas por lado, niveles); copos: cuántos caen a la vez cuando nieva
// pixelMovil: en celular la resolución arranca en pixelMax y sube hasta aquí solo si al aparato le sobra tiempo en cada cuadro
// ambiente: hojas, polen y luciérnagas; rocas: distancia a la que se dibujan (m); detalle: 0 a 2
export const TABLA = {
  baja: {
    nombre: 'Baja', terrenoCeldas: 321,
    vegMalla: 60, vegBillboard: 600, bosqueLejano: true, pastoRadio: 45,
    sombra: { mapa: 1024, extension: 40, blob: true }, agua: 'color', post: { aa: 'fxaa', bloom: false, ao: false, rayos: false },
    fpsMax: 30, msObjetivo: 33.3, escalaMin: .6, pixelMax: 1.25, pixelMovil: 2, nubes: 150,
    graf: { pbr: false, nubes: null, desenfoque: 0, particulas: 384, ambiente: 160, rocas: 90, detalle: 0, espejo: null, relieve: { celda: 1, lado: 48, niveles: 3 }, copos: 1600 },
  },
  media: {
    nombre: 'Media', terrenoCeldas: 449,
    vegMalla: 120, vegBillboard: 1200, bosqueLejano: true, pastoRadio: 70,
    sombra: { mapa: 1024, extension: 60, blob: true }, agua: 'cielo', post: { aa: 'smaa', bloom: true, ao: 'pc', rayos: false },
    fpsMax: 60, fpsMaxMovil: 30, msObjetivo: 33.3, escalaMin: .65, pixelMax: 1.3, pixelMovil: 2, nubes: 220,
    graf: { pbr: true, nubes: { escala: .3, pasos: 32, luz: 3, ruido: 48, cantidad: 150 }, desenfoque: 5, particulas: 1024, ambiente: 320, rocas: 130, detalle: 1, relieve: { celda: .6, lado: 64, niveles: 3 }, copos: 3800, espejo: { escala: .3, cada: 2, lejos: 2500 } },
  },
  alta: {
    nombre: 'Alta', terrenoCeldas: 513,
    vegMalla: 220, vegBillboard: 2500, bosqueLejano: true, pastoRadio: 110,
    sombra: { mapa: 2048, extension: 80, blob: false }, agua: 'refraccion', post: { aa: 'smaa', bloom: true, ao: true, rayos: false },
    fpsMax: 60, msObjetivo: 16.6, escalaMin: .7, pixelMax: 1.5, nubes: 300,
    graf: { pbr: true, nubes: { escala: .4, pasos: 44, luz: 4, ruido: 64, cantidad: 170 }, desenfoque: 8, particulas: 4096, ambiente: 700, rocas: 200, detalle: 2, relieve: { celda: .5, lado: 72, niveles: 4 }, copos: 7000, espejo: { escala: .5, cada: 1, lejos: 5000 } },
  },
  ultra: {
    nombre: 'Ultra', terrenoCeldas: 641,
    vegMalla: 350, vegBillboard: 4000, bosqueLejano: true, pastoRadio: 160,
    sombra: { mapa: 2048, extension: 120, blob: false }, agua: 'reflejo', post: { aa: 'smaa', bloom: true, ao: true, rayos: true },
    fpsMax: 0, msObjetivo: 16.6, escalaMin: .75, pixelMax: 1.75, nubes: 380,
    graf: { pbr: true, nubes: { escala: .5, pasos: 64, luz: 5, ruido: 64, cantidad: 190 }, desenfoque: 12, particulas: 9216, ambiente: 1200, rocas: 260, detalle: 2, relieve: { celda: .4, lado: 96, niveles: 4 }, copos: 9000, espejo: { escala: .7, cada: 1, lejos: 9000 } },
  },
};

const CLAVE = 'limphoria-calidad';
export const forzada = () => { const m = location.search.match(/calidad=(baja|media|alta|ultra)/); return m ? m[1] : null; };
export const guardada = () => { try { return localStorage.getItem(CLAVE) || 'auto'; } catch { return 'auto'; } };
export const guardar = v => { try { localStorage.setItem(CLAVE, v); } catch {} };

// Lee la GPU, la memoria y los núcleos sin dibujar nada (para elegir la resolución del terreno antes de construirlo).
export function perfilDispositivo() {
  let gpu = 'desconocida';
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl?.getParameter(gl.RENDERER) || gpu);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {}
  const memoria = navigator.deviceMemory || 4, nucleos = navigator.hardwareConcurrency || 4;
  const tactil = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window, movil = tactil && Math.min(screen.width, screen.height) < 900;
  const g = gpu.toLowerCase();
  let nivel;
  if (/swiftshader|llvmpipe|software|mali-4|mali-t|adreno \(tm\) [1-5]\d\d\b|powervr sgx|intel\(r\) hd graphics [2-5]\d\d\b/.test(g) || memoria <= 2) nivel = 'baja';
  else if (movil) nivel = /apple gpu|adreno \(tm\) (6[4-9]|7)\d\d|mali-g7|mali-g6[18]|xclipse|immortalis/.test(g) && memoria >= 6 ? 'media' : 'baja';
  else if (/rtx|radeon rx [67]\d|radeon rx [5]\d{3}|rx [67]\d{3}|apple m[2-9] (pro|max|ultra)|arc a7/.test(g)) nivel = 'ultra';
  else if (/nvidia|geforce|gtx|radeon|apple m\d|arc/.test(g)) nivel = 'alta';
  else nivel = 'media';
  if (nucleos <= 2 && nivel !== 'baja') nivel = NIVELES[NIVELES.indexOf(nivel) - 1];
  return { gpu, memoria, nucleos, movil, nivel };
}

// Prueba de 3 s: mide el tiempo por cuadro real de la escena de inicio y sube o baja un nivel si hace falta.
export function ajustarPorPrueba(nivel, tiemposMs, movil) {
  const t = [...tiemposMs].sort((a, b) => a - b), p50 = t[t.length >> 1] || 16, obj = TABLA[nivel].msObjetivo;
  let i = NIVELES.indexOf(nivel);
  if (p50 > obj * 1.6 && i > 0) i--;
  if (p50 > obj * 3 && i > 0) i--;
  if (p50 < obj * .45 && i < NIVELES.length - 1 && !movil) i++;
  return { nivel: NIVELES[i], p50 };
}
