// Limphoria: Vuelo de Origen — mundo abierto en el navegador sobre el relieve real de Lalaquiz (Huancabamba, Piura).
// Three.js puro, sin paso de compilación. 1 unidad = 1 metro.
import * as THREE from 'three';
import { crearAtmosfera, ATM } from './graficos/atmosfera.js'; // va primero: cambia la niebla de todos los materiales
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PaseTono } from './graficos/tono.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { crearPBR, MOJADO } from './graficos/pbr.js';
import { crearNubes, hornearImpostores } from './graficos/nubes.js';
import { esculpir, pano, hueso, articular, matTela, PIELES, nivelar } from './graficos/escultura.js';
import { BORDE } from './graficos/borde.js';
import { sombrasSuaves, abrirSombra, crearTinta, crearReflejo } from './graficos/acabado.js';
import { crearMonte } from './graficos/geometria.js';
import { hornearRelieve, crearRelieve, REL } from './graficos/relieve.js';
import { sombrearTerreno } from './graficos/terreno.js';
import { NIEVE, nevar, crearNevada } from './graficos/nieve.js';
import { crearParticulas, TIPO } from './graficos/particulas.js';
import { PaseMovimiento } from './graficos/movimiento.js';
import { TABLA, NIVELES, forzada, guardada, guardar as guardarCalidad, perfilDispositivo, ajustarPorPrueba } from './core/calidad.js';
import { crearVegetacion, VIENTO, NIEBLA, GLSL_NIEBLA_PARS, GLSL_NIEBLA, LUZ } from './mundo/vegetacion.js';
import { crearBioma } from './mundo/bioma.js';
import { crearAgua } from './mundo/agua.js';
import { crearCaminos, mascaraCaminos } from './mundo/caminos.js';
import { crearRiberas } from './mundo/riberas.js';
import { crearPeces } from './fauna/peces.js';
import { crearMoto, motorMoto, DATOS_MOTO } from './mundo/motos.js';
import { crearAvioneta, repintar, INCLINA, EJE_RUEDAS } from './mundo/avioneta3d.js';
import { cargarDuende, crearDuende, animarDuende } from './mundo/duende.js';
const DUENDE = cargarDuende(); DUENDE.catch(() => {}); // se descarga mientras carga lo demás
import { ronronear } from './fauna/tigre.js';
import { crearTigreCachorro } from './fauna/tigreCachorro.js';
import { crearRaptor, motorRaptor } from './mundo/camioneta.js';
import { cargarPartida, guardarPartida, borrarPartida, leerNombre, guardarNombre, mundoActivo, territorioActual, cruzarTerritorio, codigoMundo, leerCodigoMundo, haciendasGuardadas } from './core/guardado.js';
import { generar, nombreTerritorio, PERFIL_PUEBLO } from './mundo/generador.js';
import { buscarPistas, nivelarPistas, enPista as puntoPista } from './mundo/pistas.js';
import { dialogo } from './core/app.js';
import { crearEconomia } from './mundo/economia.js';
import { crearTycoon } from './mundo/tycoon.js';
import { crearHaciendas3d } from './mundo/haciendas3d.js';
import { crearFisica } from './mundo/fisica.js';
import { crearHud } from './core/hud.js';
let MP = null, HUD = null; // multijugador (multiplayer.js); null mientras no se cargue

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TACTIL = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const MOVIL = TACTIL && Math.min(screen.width, screen.height) < 900;
const DISP = perfilDispositivo();
let NIVEL = forzada() || (guardada() !== 'auto' ? guardada() : DISP.nivel), Q = TABLA[NIVEL];
let BAJA = NIVEL === 'baja';
let semilla = 20260512; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);

/* ───────────── el mundo abierto: la sierra real de Lalaquiz o uno generado con su semilla (mundo/generador.js) ───────────── */
const MUNDO = mundoActivo(), [RX, RZ] = territorioActual(), GENERADO = MUNDO.original ? null : generar({ semilla: MUNDO.semilla, paisaje: MUNDO.paisaje, rx: RX, rz: RZ });
const TERRITORIO = GENERADO ? GENERADO.territorio : 'Lalaquiz', PAISAJE = GENERADO?.paisaje;
if (GENERADO) semilla = GENERADO.semilla % 2147483645 + 1;
const META = GENERADO ? GENERADO.META : await (await fetch('terreno/heightmap.json')).json();
let N = META.celdas, CELDA = META.metro_por_celda; const MITAD = META.tamano_m / 2;
let ALT = new Float32Array(N * N), RIO = new Float32Array(N * N);
if (GENERADO) { ALT.set(GENERADO.ALT); RIO.set(GENERADO.RIO); }
else {
  const img = new Image(); img.src = 'terreno/heightmap.png'; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, N, N).data;
  for (let i = 0; i < N * N; i++) { ALT[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10; RIO[i] = d[i * 4 + 2] / 255; }
}
const muestra = (arr, x, z) => {
  const fx = clamp((x + MITAD) / CELDA, 0, N - 1.001), fz = clamp((z + MITAD) / CELDA, 0, N - 1.001);
  const c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r, i = r * N + c;
  // igual que la triangulación de PlaneGeometry (diagonal de a→d)
  return arr[i] * (1 - u) * (1 - v) + arr[i + 1] * u * (1 - v) + arr[i + N] * (1 - u) * v + arr[i + N + 1] * u * v;
};
const altura = (x, z) => { // altura exacta de la malla: mismos triángulos que PlaneGeometry (diagonal de (c, r+1) a (c+1, r))
  const fx = clamp((x + MITAD) / CELDA, 0, N - 1.001), fz = clamp((z + MITAD) / CELDA, 0, N - 1.001), c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r, i = r * N + c;
  const a = ALT[i], d = ALT[i + 1], b = ALT[i + N], cc = ALT[i + N + 1];
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : cc + (b - cc) * (1 - u) + (d - cc) * (1 - v);
};
const pendiente = (x, z) => { const e = 6; return Math.atan(Math.hypot(altura(x + e, z) - altura(x - e, z), altura(x, z + e) - altura(x, z - e)) / (2 * e)); };
const PUEBLO = new THREE.Vector3(META.pueblo.xz[0], META.pueblo.alt, META.pueblo.xz[1]);
/* tu finca y su pista: una franja de tierra angosta abierta en el bosque, en una ladera pareja de cafetal (1250–2100 m),
   lejos del pueblo y los caseríos, sin ríos ni caminos encima y con salida libre por los dos extremos */
const CAMINOS_OSM = GENERADO ? { caminos: GENERADO.caminos } : await fetch('terreno/caminos.json').then(r => r.json()).catch(() => ({ caminos: [] })); // OpenStreetMap
const CASERIOS_OSM = GENERADO ? GENERADO.lugares.map(l => [l.nombre, l.tipo, l.x, l.z / 1.0068]) : [['Tunal', 'village', -3867, -1317], ['La Laguna', 'village', -189, -3368], ['Los Ranchos', 'village', 1, 0], ['San Martín de Pajonal', 'village', -3265, 4960],
  ['Papayal Bajo', 'hamlet', 120, 650], ['Sapse', 'hamlet', 1247, -2083], ['Chacchacal', 'hamlet', 3948, -2051], ['Shuturume', 'hamlet', 1164, -4888], ['La Santísima Cruz', 'hamlet', -1118, -5582],
  ['Maray', 'hamlet', -4246, -4532], ['Maray Chico', 'hamlet', -4764, -4197], ['San Juan de los Guayaquiles', 'hamlet', -5446, 853]];
const LARGO_PISTA = 320, ANCHO_PISTA = 13.5, FINCA_V = 74; // la avioneta mide 12,1 m de punta a punta: la pista le queda justa
const PISTA = (() => {
  const celG = 40, nG = Math.ceil(MITAD * 2 / celG), via = new Uint8Array(nG * nG);
  for (const c of CAMINOS_OSM.caminos) for (let i = 0; i < c.p.length - 2; i += 2) { const ax = c.p[i], az = c.p[i + 1], bx = c.p[i + 2], bz = c.p[i + 3], L = Math.hypot(bx - ax, bz - az) || 1;
    for (let t = 0; t <= L; t += 8) { const gc = Math.floor((ax + (bx - ax) * t / L + MITAD) / celG), gr = Math.floor((az + (bz - az) * t / L + MITAD) / celG); if (gc >= 0 && gr >= 0 && gc < nG && gr < nG) via[gr * nG + gc] = 1; } }
  const malo = (x, z) => { const gc = Math.floor((x + MITAD) / celG), gr = Math.floor((z + MITAD) / celG); return (gc >= 0 && gr >= 0 && gc < nG && gr < nG && via[gr * nG + gc]) || muestra(RIO, x, z) > .2; };
  let mejor = null; const [hA, hB] = GENERADO ? [1000, 2350] : [1250, 2100];
  for (let x = -MITAD + 1500; x <= MITAD - 1500; x += 90) for (let z = -MITAD + 1500; z <= MITAD - 1500; z += 90) {
    const h = altura(x, z); if (h < hA || h > hB || Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 1200 || CASERIOS_OSM.some(c => Math.hypot(x - c[2], z - c[3] * 1.0068) < 520)) continue;
    for (let k = 0; k < 16; k++) {
      const ang = k / 16 * 6.283, c = Math.cos(ang), s = Math.sin(ang), P = (u, v) => [x + c * u - s * v, z + s * u + c * v]; // u: a lo largo de la pista, v: hacia la finca
      let mn = 1e9, mx = -1e9, suma = 0, n = 0, no = false;
      for (let u = -LARGO_PISTA / 2; u <= LARGO_PISTA / 2 && !no; u += 32) for (const v of [-12, 0, 12]) { const [px, pz] = P(u, v), y = altura(px, pz); mn = Math.min(mn, y); mx = Math.max(mx, y); suma += y; n++; if (malo(px, pz)) { no = true; break; } }
      if (no || mx - mn > 24) continue;
      const yP = suma / n; let nota = mx - mn;
      for (const u of [-60, -30, 0, 30, 60]) for (const v of [45, 75, 105]) { const [px, pz] = P(u, v); nota += Math.abs(altura(px, pz) - yP) * .3; if (malo(px, pz)) no = true; }
      if (no) continue;
      for (const su of [-1, 1]) for (const d of [40, 90, 140]) { const [px, pz] = P(su * (LARGO_PISTA / 2 + d), 0); nota += Math.max(0, altura(px, pz) - yP - d * .1) * .5; } // salida libre
      if (!mejor || nota < mejor.nota) mejor = { x, z, y: yP, ang, nota };
    }
  }
  if (!mejor) mejor = { x: PUEBLO.x + 1400, z: PUEBLO.z, y: altura(PUEBLO.x + 1400, PUEBLO.z), ang: 0 };
  return { x: mejor.x, z: mejor.z, y: mejor.y, ang: mejor.ang, largo: LARGO_PISTA, ancho: ANCHO_PISTA };
})();
/* la finca Limphoria: al costado de la pista, a la misma altura (el terreno se empareja para los dos) */
const FINCA = { x: PISTA.x - Math.sin(PISTA.ang) * FINCA_V, z: PISTA.z + Math.cos(PISTA.ang) * FINCA_V, y: PISTA.y, k: 1, rot: -PISTA.ang };
// ejes de la finca: u a lo largo de la pista, v alejándose de ella (hacia el fondo de la finca)
// parcelas de la finca (u, v, largo, ancho): cafetal con guabas de sombra, platanal y frutales
const PARCELAS = { cafes: [[-70, 125, 80, 60], [40, 140, 70, 70], [150, 110, 70, 55]], platanal: [-165, 30, 60, 50], naranjos: [-100, -12, 44, 20], mangos: [-100, 38, 44, 26] };
const enFinca = (u, v) => [FINCA.x + Math.cos(PISTA.ang) * u - Math.sin(PISTA.ang) * v, FINCA.z + Math.sin(PISTA.ang) * u + Math.cos(PISTA.ang) * v];
const mascaraFinca = (x, z) => clamp(1 - (Math.hypot(x - FINCA.x, z - FINCA.z) - 95) / 90, 0, 1); // explanada de la finca
/* ruido de valor (para microrelieve y texturas) */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v); };
const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.07, y * 2.07) * .28 + vnoise(x * 4.3, y * 4.3) * .17 - .5;
const mascaraPista = (x, z) => { const dx = x - PISTA.x, dz = z - PISTA.z, c = Math.cos(PISTA.ang), s = Math.sin(PISTA.ang), u = dx * c + dz * s, v = -dx * s + dz * c; return clamp(1 - (Math.abs(u) - PISTA.largo / 2 - 30) / 80, 0, 1) * clamp(1 - (Math.abs(v) - 24) / 40, 0, 1); };
const RIO_ORIG = { RIO, ALT, N, CELDA }; // red de drenaje original (D8), para trazar los ríos
/* más detalle: remuestreo bicúbico del relieve real y microrelieve fractal (sin tocar el pueblo ni la pista) */
{
  const N2 = Q.terrenoCeldas, C2 = META.tamano_m / (N2 - 1), A2 = new Float32Array(N2 * N2), R2 = new Float32Array(N2 * N2);
  const cr = (p0, p1, p2, p3, t) => p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const at = (a, r, c) => a[clamp(r, 0, N - 1) * N + clamp(c, 0, N - 1)];
  const bic = (a, fr, fc) => { const r = Math.floor(fr), c = Math.floor(fc), u = fc - c, v = fr - r, fila = k => cr(at(a, r + k, c - 1), at(a, r + k, c), at(a, r + k, c + 1), at(a, r + k, c + 2), u); return cr(fila(-1), fila(0), fila(1), fila(2), v); };
  for (let r = 0; r < N2; r++) for (let c = 0; c < N2; c++) {
    const x = c * C2 - MITAD, z = r * C2 - MITAD, fr = r * C2 / CELDA, fc = c * C2 / CELDA, i = r * N2 + c;
    const plano = Math.max(clamp(1 - (Math.hypot(x - PUEBLO.x, z - PUEBLO.z) - 300) / 200, 0, 1), mascaraPista(x, z));
    R2[i] = clamp(bic(RIO, fr, fc), 0, 1);
    const mf = mascaraFinca(x, z), mf2 = mf * mf * (3 - 2 * mf);
    const orla = GENERADO ? clamp((MITAD - Math.max(Math.abs(x), Math.abs(z))) / 260, 0, 1) : 1; // en el borde, el relieve calza con el territorio vecino
    A2[i] = lerp(bic(ALT, fr, fc) + fbm(x / 80, z / 80) * 12 * (1 - Math.max(plano, mf)) * (1 - R2[i] * .8) * orla, FINCA.y, mf2); if (mf > .9) R2[i] = 0;
    { const mp = mascaraPista(x, z), mp2 = mp * mp * (3 - 2 * mp); A2[i] = lerp(A2[i], PISTA.y, mp2); if (mp > .5) R2[i] = 0; } // el claro de partida queda parejo
  }
  ALT = A2; RIO = R2; N = N2; CELDA = C2;
}
/* agua nadable: cauce en los ríos (más hondo en las pozas) y tres lagunas */
const NIVEL_AGUA = new Float32Array(N * N).fill(-1e4), LAGO = new Float32Array(N * N), LAGUNAS = [], RIOS = [], LECHO = new Float32Array(N * N); let DIST_RIO = null;
{
  const xy = i => [(i % N) * CELDA - MITAD, Math.floor(i / N) * CELDA - MITAD];
  /* ríos: cauces continuos trazados aguas abajo sobre la red de drenaje real, con ancho y hondura según el caudal.
     El agua siempre baja (nunca sube), el lecho se talla en el relieve y las orillas suben suaves hasta el valle. */
  {
    const { RIO: R0, ALT: H0, N: M, CELDA: C0 } = RIO_ORIG, UMB = .3;
    const excl = (x, z) => mascaraFinca(x, z) > .25 || mascaraPista(x, z) > .15 || Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 330;
    const pc = i => [(i % M) * C0 - MITAD, Math.floor(i / M) * C0 - MITAD];
    const visto = new Int32Array(M * M).fill(-1), orden = []; for (let i = 0; i < M * M; i++) if (R0[i] >= UMB) orden.push(i);
    orden.sort((a, b) => R0[a] - R0[b] || H0[b] - H0[a]); // de las nacientes hacia abajo
    const trazos = [];
    for (const i0 of orden) {
      if (visto[i0] >= 0) continue; const cam = [], id = trazos.length; let i = i0, union = -1;
      for (let k = 0; k < 6000; k++) {
        if (visto[i] >= 0) { union = visto[i] === id ? -1 : i; break; }
        visto[i] = id; cam.push(i);
        const r = Math.floor(i / M), c = i % M; let sig = -1, mr = -1, mh = 1e9;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= M || cc >= M) continue; const j = rr * M + cc;
          if (R0[j] < UMB || visto[j] === id) continue; const mas = R0[j] > R0[i] + 1e-4, igual = Math.abs(R0[j] - R0[i]) <= 1e-4 && H0[j] < H0[i] - .05;
          if (!(mas || igual)) continue; if (R0[j] > mr + 1e-4 || (Math.abs(R0[j] - mr) <= 1e-4 && H0[j] < mh)) { mr = R0[j]; mh = H0[j]; sig = j; } }
        if (sig < 0) break; i = sig;
      }
      trazos.push({ cam, union });
    }
    // cada trazo: tramos fuera de la finca, el claro y el pueblo; suavizado (Chaikin) y remuestreo cada 8 m
    const chaikin = P => { for (let it = 0; it < 3; it++) { const Q2 = [P[0]]; for (let k = 0; k < P.length - 1; k++) { const a = P[k], b = P[k + 1]; Q2.push(a.map((v, j) => v * .75 + b[j] * .25), a.map((v, j) => v * .25 + b[j] * .75)); } Q2.push(P[P.length - 1]); P = Q2; } return P; };
    const remuestrear = (P, paso) => { const out = [P[0]]; let resto = 0; for (let k = 0; k < P.length - 1; k++) { const a = P[k], b = P[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = paso - resto; while (t <= L) { const f = t / L; out.push(a.map((v, j) => v + (b[j] - v) * f)); t += paso; } resto = L - (t - paso); } const u = P[P.length - 1], w = out[out.length - 1]; if (Math.hypot(u[0] - w[0], u[1] - w[1]) > paso * .3) out.push(u); return out; };
    const crudos = [];
    for (const T of trazos) {
      const pts = T.cam.map(i => [...pc(i), R0[i]]); if (T.union >= 0) pts.push([...pc(T.union), R0[T.union]]);
      if (pts.length < (T.union >= 0 ? 4 : 3)) continue;
      let tramo = [];
      const cerrar = (fin) => { if (tramo.length >= 3) crudos.push({ P: tramo, union: fin ? T.union : -1 }); tramo = []; };
      pts.forEach((p, k) => { if (excl(p[0], p[1])) cerrar(false); else tramo.push(p); }); cerrar(true);
    }
    for (const C of crudos) {
      const P = remuestrear(chaikin(C.P), 8), n = P.length, D = new Float32Array(n * 5);
      let prev = 1e9;
      for (let k = 0; k < n; k++) { const [x, z, r] = P[k], t = clamp((r - UMB) / (1 - UMB), 0, 1), half = (3 + 25 * Math.pow(t, 1.5)) / 2, dep = .5 + 2.3 * t;
        const a = k < n - 1 ? P[k + 1] : P[k], b = k > 0 ? P[k - 1] : P[k], tx = a[0] - b[0], tz = a[1] - b[1], m = Math.hypot(tx, tz) || 1, nx = -tz / m, nz = tx / m;
        const g = Math.min(altura(x, z), altura(x + nx * half, z + nz * half), altura(x - nx * half, z - nz * half)) - .25;
        prev = Math.min(prev, g); D.set([x, prev, z, half, dep], k * 5); }
      // pozas: remansos más hondos y anchos para nadar, al pie de cada caída fuerte y cada cierto trecho en los ríos con caudal
      { let ultima = -1e9; for (let k = 3; k < n - 3; k++) { const recorrido = k * 8, caida = D[(k - 3) * 5 + 1] - D[k * 5 + 1], pie = caida > 2.2, tramo = D[k * 5 + 4] > 1.1 && recorrido - ultima > 260 && hash(k * 1.7, n) < .5;
        if ((pie || tramo) && recorrido - ultima > 120) { ultima = recorrido; const extra = pie ? 1.6 : 1.3;
          for (let j = -3; j <= 3; j++) { const w = Math.cos(j / 4 * Math.PI / 2) ** 2, o = (k + j) * 5; D[o + 4] += extra * w; D[o + 3] *= 1 + .45 * w; } } } }
      RIOS.push({ D, n, union: C.union });
    }
    // confluencias: el afluente termina exactamente en el río que lo recibe, a su mismo nivel
    for (const Rv of RIOS) { if (Rv.union < 0) continue; const [ux, uz] = pc(Rv.union); let best = null, bd = 90;
      for (const O of RIOS) { if (O === Rv) continue; for (let k = 0; k < O.n; k++) { const d = Math.hypot(O.D[k * 5] - ux, O.D[k * 5 + 2] - uz); if (d < bd) { bd = d; best = [O.D[k * 5], O.D[k * 5 + 1], O.D[k * 5 + 2]]; } } }
      if (!best) continue; const j = (Rv.n - 1) * 5; Rv.D[j] = best[0]; Rv.D[j + 2] = best[2]; for (let k = 0; k < Rv.n; k++) Rv.D[k * 5 + 1] = Math.max(Rv.D[k * 5 + 1], best[1]); Rv.D[j + 1] = best[1]; }
    // tallar el lecho y las orillas en el relieve (vértice por vértice, con el tramo de río más cercano)
    const DIST = new Float32Array(N * N).fill(1e9), NY = new Float32Array(N * N), NH = new Float32Array(N * N), ND = new Float32Array(N * N);
    for (const Rv of RIOS) for (let k = 0; k < Rv.n - 1; k++) {
      const a = k * 5, b = a + 5, ax = Rv.D[a], az = Rv.D[a + 2], bx = Rv.D[b], bz = Rv.D[b + 2], half = Math.max(Rv.D[a + 3], Rv.D[b + 3]), R = half + CELDA * 2.7 + half * 1.2 + 20;
      const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + MITAD) / CELDA)), c1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + R + MITAD) / CELDA)), r0 = Math.max(0, Math.floor((Math.min(az, bz) - R + MITAD) / CELDA)), r1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + R + MITAD) / CELDA));
      const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const i = r * N + c, x = c * CELDA - MITAD, z = r * CELDA - MITAD, t = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1), d = Math.hypot(x - ax - vx * t, z - az - vz * t);
        if (d < DIST[i]) { DIST[i] = d; NY[i] = lerp(Rv.D[a + 1], Rv.D[b + 1], t); NH[i] = lerp(Rv.D[a + 3], Rv.D[b + 3], t); ND[i] = lerp(Rv.D[a + 4], Rv.D[b + 4], t); } }
    }
    const ruidoOrilla = (x, z) => .5 + .25 * Math.sin(x * .013 + z * .007) + .25 * Math.sin(z * .019 - x * .011); // orillas más anchas o más cerradas, como en un valle real
    for (let i = 0; i < N * N; i++) { const d = DIST[i]; if (d > 1e8) continue; const ro = ruidoOrilla((i % N) * CELDA - MITAD, Math.floor(i / N) * CELDA - MITAD), y = NY[i], half = NH[i], dep = ND[i] * (.85 + .3 * ro), nucleo = half + CELDA * .7, orilla = (CELDA * 1.3 + half * .9 + 10) * (.7 + .6 * ro);
      if (d <= nucleo) { const tt = d / Math.max(half, CELDA * .5); ALT[i] = Math.min(ALT[i], y - .35 - dep * Math.max(0, 1 - tt * tt)); LECHO[i] = Math.max(LECHO[i], d < half + CELDA * .35 ? 1 : .55); if (d < half + CELDA * .5) NIVEL_AGUA[i] = Math.max(NIVEL_AGUA[i], y); }
      else if (d < nucleo + orilla) { const s2 = (d - nucleo) / orilla, s = s2 * s2 * (3 - 2 * s2); ALT[i] = Math.min(ALT[i], lerp(y + .1 + (d - nucleo) * .35, ALT[i], s)); LECHO[i] = Math.max(LECHO[i], Math.max(0, .45 - s * 1.5)); } }
    DIST_RIO = DIST;
  }
  // lagunas: busca una hondonada suave (pendiente baja) en cada rango de altura
  const enCasas = (x, z) => GENERADO && (CASERIOS_OSM.some(c => Math.hypot(x - c[2], z - c[3] * 1.0068) < 330) || LAGUNAS.some(l => Math.hypot(x - l.x, z - l.z) < l.r + 260) || CAMINOS_OSM.caminos.some(c => { for (let i = 0; i < c.p.length; i += 2) if (Math.abs(c.p[i] - x) < 190 && Math.abs(c.p[i + 1] - z) < 190) return true; return false; }));
  const buscar = (hMin, hMax, cx, cz, rMax, veces = 4000) => { let best = null; for (let k = 0; k < veces; k++) { const a = hash(k, 3) * 6.283, r = Math.sqrt(hash(k, 7)) * rMax, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Math.abs(x) > MITAD - 600 || Math.abs(z) > MITAD - 600) continue; const h = altura(x, z); if (h < hMin || h > hMax || (DIST_RIO && DIST_RIO[clamp(Math.round((z + MITAD) / CELDA), 0, N - 1) * N + clamp(Math.round((x + MITAD) / CELDA), 0, N - 1)] < 260) || mascaraFinca(x, z) > .05 || mascaraPista(x, z) > 0 || Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 420 || enCasas(x, z)) continue; let v = 0; for (let j = 0; j < 8; j++) { const b = j / 8 * 6.283; v += Math.abs(altura(x + Math.cos(b) * 60, z + Math.sin(b) * 60) - h); } if (!best || v < best.v) best = { x, z, h, v }; } return best; };
  const defs = [['Laguna de la Finca', buscar(FINCA.y - 480, FINCA.y - 60, FINCA.x, FINCA.z, 1300), 55, 6], ['La Laguna', buscar(1850, 2500, 0, 0, 5200), 75, 9], ['Poza del río', buscar(600, 1300, PUEBLO.x, PUEBLO.z, 2500), 30, 4]];
  if (GENERADO) { defs[1][0] = 'Laguna Grande'; for (let k = 0; k < PAISAJE.lagunas - 1; k++) { const a = k * 2.39996 + semilla % 7, d = Math.sqrt((k + .6) / PAISAJE.lagunas) * 5200; defs.push(['Laguna ' + (k + 2), () => buscar(400, 2420, Math.cos(a) * d, Math.sin(a) * d, 1500, 900), 38 + hash(k, semilla % 991) * 62, 4 + hash(semilla % 997, k) * 5]); } }
  for (const [nombre, c0_, R, D] of defs) { const c = typeof c0_ === 'function' ? c0_() : c0_; if (!c || (GENERADO && enCasas(c.x, c.z))) continue; const nivel = c.h + 1.2; LAGUNAS.push({ nombre, x: c.x, z: c.z, y: nivel, r: R });
    const r0 = Math.floor((c.z - R * 2.5 + MITAD) / CELDA), r1 = Math.ceil((c.z + R * 2.5 + MITAD) / CELDA), c0 = Math.floor((c.x - R * 2.5 + MITAD) / CELDA), c1 = Math.ceil((c.x + R * 2.5 + MITAD) / CELDA);
    for (let r = Math.max(0, r0); r <= Math.min(N - 1, r1); r++) for (let cc = Math.max(0, c0); cc <= Math.min(N - 1, c1); cc++) {
      const i = r * N + cc, [x, z] = xy(i), t = Math.hypot(x - c.x, z - c.z) / R;
      if (t < 1) { ALT[i] = Math.min(ALT[i], nivel - .3 - D * (1 - t * t)); NIVEL_AGUA[i] = Math.max(NIVEL_AGUA[i], nivel); LAGO[i] = 1; }
      else if (t < 2.4) { const k = clamp((t - 1) / 1.4, 0, 1); ALT[i] = Math.max(ALT[i], lerp(nivel + .5, ALT[i], k * k * (3 - 2 * k))); } // orilla (dique suave) que contiene el agua
    } }
}
const PROF = new Float32Array(N * N); for (let i = 0; i < N * N; i++) PROF[i] = NIVEL_AGUA[i] - ALT[i];
// cauces limpios: 2 = agua (ahí no crece nada), 1 = orilla o cauce seco (solo helechos y matorral de río)
const ORILLA = new Uint8Array(N * N);
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const i = r * N + c;
  if (PROF[i] > 0) { ORILLA[i] = 2; for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue; const j = rr * N + cc; if (ORILLA[j] < 1) ORILLA[j] = 1; } }
  else if ((RIO[i] > .16 || LECHO[i] > .25) && ORILLA[i] < 1) ORILLA[i] = 1;
  if (LECHO[i] > .85) ORILLA[i] = 2; }
/* reglas de biomas (las mismas que usa el worker de vegetación) */
const NOMBRE_PUEBLO = GENERADO ? GENERADO.nombrePueblo : 'El Papayo'; // el pueblo con tiendas está donde queda el caserío real El Papayo
// caseríos reales alrededor de Lalaquiz (OpenStreetMap; posición convertida a metros desde el centro del mapa)
const CASERIOS = CASERIOS_OSM
  .map(([nombre, tipo, x, z]) => ({ nombre, tipo, x, z: z * 1.0068, r: tipo === 'village' ? 80 : 50 })) // z en la misma proyección Mercator del relieve
  .filter(c => Math.hypot(c.x - FINCA.x, c.z - FINCA.z) > 420 && Math.hypot(c.x - PUEBLO.x, c.z - PUEBLO.z) > 380 && Math.hypot(c.x - PISTA.x, c.z - PISTA.z) > 320);
const EXC = { circulos: [{ x: FINCA.x, z: FINCA.z, r: 92 }, { x: PUEBLO.x, z: PUEBLO.z, r: 235 }, ...CASERIOS.map(c => ({ x: c.x, z: c.z, r: c.r + 15 }))], rects: [{ x: PISTA.x, z: PISTA.z, w: PISTA.largo / 2 + 140, d: 9.5, c: Math.cos(PISTA.ang), s: Math.sin(PISTA.ang) }, // la pista: el bosque llega hasta el borde
  ...[...PARCELAS.cafes, PARCELAS.platanal, PARCELAS.naranjos, PARCELAS.mangos].map(([u, v, lu, lv]) => { const [x, z] = enFinca(u, v); return { x, z, w: lu / 2 + 3, d: lv / 2 + 3, c: Math.cos(PISTA.ang), s: Math.sin(PISTA.ang) }; })] };
{ // trocha propia: de la finca al camino real más cercano (por ahí salen las motos)
  let best = null; for (const c of CAMINOS_OSM.caminos) for (let i = 0; i < c.p.length; i += 2) { const d = Math.hypot(c.p[i] - FINCA.x, c.p[i + 1] - FINCA.z); if (!best || d < best.d) best = { d, x: c.p[i], z: c.p[i + 1] }; }
  const cruzaPista = (ax, az, bx, bz) => { for (let t = 0; t <= 1; t += .02) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t, dx = x - PISTA.x, dz = z - PISTA.z, u = dx * Math.cos(PISTA.ang) + dz * Math.sin(PISTA.ang), v = -dx * Math.sin(PISTA.ang) + dz * Math.cos(PISTA.ang); if (Math.abs(u) < PISTA.largo / 2 + 25 && Math.abs(v) < 14) return true; } return false; };
  if (best && best.d < 1400) {
    let ini = null; for (const [u, v] of [[0, 62], [62, 10], [-62, 10]]) { const [x, z] = enFinca(u, v); if (cruzaPista(x, z, best.x, best.z)) continue; const d = Math.hypot(x - best.x, z - best.z); if (!ini || d < ini.d) ini = { x, z, d }; }
    if (ini) { const mx = (ini.x + best.x) / 2 + (hash(ini.x, best.z) - .5) * ini.d * .25, mz = (ini.z + best.z) / 2 + (hash(best.x, ini.z) - .5) * ini.d * .25;
      const pts = [ini.x, ini.z, mx, mz, best.x, best.z]; FINCA.portada = [ini.x, ini.z];
      CAMINOS_OSM.caminos.push({ t: 5, a: 0, p: pts, finca: true }); }
  }
}
EXC.masc = mascaraCaminos(CAMINOS_OSM.caminos, MITAD, 2048);
const VIA = EXC.masc.d.slice(); // solo caminos (la máscara de vegetación luego suma casas, pista y patios)
const enCamino = (x, z) => { const M = EXC.masc, c = Math.floor((x + MITAD) / M.cel), r = Math.floor((z + MITAD) / M.cel); return c >= 0 && r >= 0 && c < M.n && r < M.n ? VIA[r * M.n + c] / 255 : 0; };
// ¿el rectángulo (con margen) queda fuera de todo camino? (por los caminos pasan vehículos: nada encima)
const libreDeVia = (x, z, w, d, rot = 0, margen = 1.5) => { const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2 + margen, hd = d / 2 + margen, nu = Math.max(1, Math.ceil(hw / 2.5)), nv = Math.max(1, Math.ceil(hd / 2.5));
  for (let i = -nu; i <= nu; i++) for (let j = -nv; j <= nv; j++) { const u = i / nu * hw, v = j / nv * hd; if (enCamino(x + u * c + v * s, z - u * s + v * c) > .04) return false; } return true; };
const marcarMascara = (x, z, w, d, rot, borde = 2, tope = 255) => { const M = EXC.masc, cs = Math.cos(rot), sn = Math.sin(rot), R = Math.hypot(w, d) / 2 + borde; // casas: sin pasto adentro
  for (let r = Math.floor((z - R + MITAD) / M.cel); r <= Math.ceil((z + R + MITAD) / M.cel); r++) for (let c = Math.floor((x - R + MITAD) / M.cel); c <= Math.ceil((x + R + MITAD) / M.cel); c++) {
    if (r < 0 || c < 0 || r >= M.n || c >= M.n) continue; const px = c * M.cel - MITAD + M.cel / 2 - x, pz = r * M.cel - MITAD + M.cel / 2 - z, u = px * cs - pz * sn, v = px * sn + pz * cs;
    const k = clamp(1 - Math.max(Math.abs(u) - w / 2, Math.abs(v) - d / 2) / borde, 0, 1) * tope; if (k > M.d[r * M.n + c]) M.d[r * M.n + c] = k; } };
/* pistas de las haciendas: se buscan con el relieve de siempre (así cada hacienda queda donde estaba) y luego se empareja la tierra */
const distAgua = (x, z) => DIST_RIO ? DIST_RIO[clamp(Math.round((z + MITAD) / CELDA), 0, N - 1) * N + clamp(Math.round((x + MITAD) / CELDA), 0, N - 1)] : 1e9;
const LUGARES = [{ nombre: NOMBRE_PUEBLO, x: PUEBLO.x, z: PUEBLO.z, tipo: 'pueblo', perfil: GENERADO && PERFIL_PUEBLO }, ...CASERIOS.map(c => ({ nombre: c.nombre, x: c.x, z: c.z, tipo: c.tipo, perfil: GENERADO?.lugares.find(l => l.nombre === c.nombre)?.perfil }))];
// en los mundos generados se eligen con el relieve de origen, no con el de la calidad gráfica: son las mismas en todo celular (y con amigos)
const FIJO = GENERADO && (() => { const { ALT: H, RIO: R, N: M, CELDA: C } = RIO_ORIG, D = new Float32Array(M * M).fill(1e9), ij = v => clamp(Math.round((v + MITAD) / C), 0, M - 1);
  const altura = (x, z) => { const fx = clamp((x + MITAD) / C, 0, M - 1.001), fz = clamp((z + MITAD) / C, 0, M - 1.001), c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r, i = r * M + c; return H[i] * (1 - u) * (1 - v) + H[i + 1] * u * (1 - v) + H[i + M] * (1 - u) * v + H[i + M + 1] * u * v; };
  for (let i = 0; i < M * M; i++) if (R[i] >= .3) D[i] = 0;
  const baja = (i, j, d) => { if (D[j] + d < D[i]) D[i] = D[j] + d; }; // distancia al agua en dos pasadas
  for (let r = 1; r < M; r++) for (let c = 0; c < M; c++) { const i = r * M + c; if (c) { baja(i, i - 1, C); baja(i, i - M - 1, C * 1.414); } baja(i, i - M, C); if (c < M - 1) baja(i, i - M + 1, C * 1.414); }
  for (let r = M - 2; r >= 0; r--) for (let c = M - 1; c >= 0; c--) { const i = r * M + c; if (c < M - 1) { baja(i, i + 1, C); baja(i, i + M + 1, C * 1.414); } baja(i, i + M, C); if (c) baja(i, i + M - 1, C * 1.414); }
  return { altura, distAgua: (x, z) => D[ij(z) * M + ij(x)], pendiente: (x, z) => { const e = 6; return Math.atan(Math.hypot(altura(x + e, z) - altura(x - e, z), altura(x, z + e) - altura(x, z - e)) / (2 * e)); } }; })();
const HACIENDAS = crearTycoon({ altura, pendiente, distAgua, ...FIJO, enCamino, lugares: LUGARES, FINCA, PISTA, PUEBLO, MITAD, propias: haciendasGuardadas() }).HACIENDAS; // propias: las que ya compraste están siempre, aunque cambies la calidad gráfica
const PISTAS = buscarPistas({ haciendas: HACIENDAS, altura: FIJO ? FIJO.altura : altura, MITAD, CELDA: FIJO ? 37.5 : CELDA, lugares: [{ x: PUEBLO.x, z: PUEBLO.z, r: 330 }, { x: FINCA.x, z: FINCA.z, r: 330 }, { x: PISTA.x, z: PISTA.z, r: 330 }, ...CASERIOS.map(c => ({ x: c.x, z: c.z, r: c.r + 190 })), ...LAGUNAS.map(l => ({ x: l.x, z: l.z, r: l.r * 2.5 }))],
  libre: (x, z) => FIJO ? FIJO.distAgua(x, z) > 90 && enCamino(x, z) < .02 : distAgua(x, z) > 75 && enCamino(x, z) < .02 && RIO[clamp(Math.round((z + MITAD) / CELDA), 0, N - 1) * N + clamp(Math.round((x + MITAD) / CELDA), 0, N - 1)] < .3 });
const ALT_ANTES = ALT.slice(); nivelarPistas(PISTAS, { ALT, N, CELDA, MITAD }); // ALT_ANTES: para lo que se siembra con azar() mirando la altura
for (let i = 0; i < N * N; i++) if (ALT[i] !== ALT_ANTES[i]) PROF[i] = NIVEL_AGUA[i] - ALT[i];
for (const p of PISTAS) EXC.rects.push({ x: p.x, z: p.z, w: p.largo / 2 + 90, d: 11.5, c: Math.cos(p.ang), s: Math.sin(p.ang) }); // el bosque llega hasta el borde de la pista
const DATOS_MUNDO = { N, CELDA, MITAD, ALT, PROF, ORILLA, EXC, CLIMA_V: GENERADO ? { verde: PAISAJE.verde, ox: (semilla % 1009) * .37, oz: (semilla % 1013) * .53 } : null };
const BIOMA = crearBioma(DATOS_MUNDO);
let CUMBRE = new THREE.Vector3(); { let m = -1; for (let i = 0; i < N * N; i++) if (ALT[i] > m) { m = ALT[i]; CUMBRE.set((i % N) * CELDA - MITAD, m, Math.floor(i / N) * CELDA - MITAD); } }
const enPista = (x, z) => { const dx = x - PISTA.x, dz = z - PISTA.z, c = Math.cos(PISTA.ang), s = Math.sin(PISTA.ang); const u = dx * c + dz * s, v = -dx * s + dz * c; return Math.abs(u) < PISTA.largo / 2 && Math.abs(v) < PISTA.ancho; };

/* ───────────── render ───────────── */
// sin 3D (navegador viejo o aceleración gráfica apagada) el inicio se quedaba en «Cargando…» para siempre: ahora lo explica
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas: $('#lienzo'), antialias: false, powerPreference: 'high-performance' }); } catch (e) {
  $('#despegar').textContent = 'No se puede abrir'; const i = $('#continuar-info'); i.textContent = 'Este navegador no tiene el 3D activo. Prueba con Chrome actualizado o en otro equipo.'; i.hidden = false; throw e; } })();
let ratio = Math.min(devicePixelRatio, Q.pixelMax); renderer.setPixelRatio(ratio);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = .95; // la curva la pone graficos/tono.js al final
renderer.shadowMap.enabled = NIVEL !== 'baja'; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sombrasSuaves(NIVEL);
const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .3, 16000);
escena.fog = new THREE.FogExp2(0xa9c3d6, .00011);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix(); });

// desenfoque de movimiento: completo en todo vehículo (avioneta, moto, camioneta, burro); a pie, mínimo (lo pidió el dueño). Se apaga en Ajustes; empieza apagado si el equipo pide menos movimiento
const OPC_DESENFOQUE = () => { try { const v = localStorage.getItem('limphoria-desenfoque'); return v === null ? !matchMedia('(prefers-reduced-motion: reduce)').matches : v === '1'; } catch { return true; } };
let BARRIDO = .22; const A_PIE = .22; // qué parte del desenfoque queda a pie
/* filtro cinematográfico: bloom, gradación de color cálida, destello del sol y viñeta */
let POST = null;
{
  const comp = new EffectComposer(renderer), render = new RenderPass(escena, camara);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .35, .6, .82), tono = new PaseTono();
  const fxaa = new ShaderPass(FXAAShader); let smaa = null;
  const grado = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uSol: { value: new THREE.Vector2(-9, -9) }, uSolI: { value: 0 }, uAsp: { value: 1 }, uNoche: { value: 0 }, uTexel: { value: new THREE.Vector2(1 / innerWidth, 1 / innerHeight) }, uNitidez: { value: .25 }, uRayos: { value: 0 }, uVel: { value: 0 }, uFoco: { value: new THREE.Vector2(.5, .5) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSol, uTexel, uFoco; uniform float uSolI, uAsp, uNoche, uNitidez, uRayos, uVel; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
        // nitidez: recupera el detalle que quitan el antialiasing y la resolución dinámica
        // (se adapta: más fuerte donde hay poco contraste y sin pasarse del claro y el oscuro de al lado, así no deja halos)
        vec3 v1 = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.)).rgb, v2 = texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.)).rgb, v3 = texture2D(tDiffuse, vUv + vec2(0., uTexel.y)).rgb, v4 = texture2D(tDiffuse, vUv - vec2(0., uTexel.y)).rgb;
        vec3 mi = min(c, min(min(v1, v2), min(v3, v4))), ma = max(c, max(max(v1, v2), max(v3, v4))); vec3 am = (ma - mi) * .22 + .008;
        c = clamp(c + (c * 4. - v1 - v2 - v3 - v4) * uNitidez * .25 * (1.6 - smoothstep(.1, .6, ma - mi)), max(mi - am, 0.), ma + am);
        // desenfoque de movimiento liviano (Baja): barrido desde el punto hacia donde avanzas, solo hacia los bordes
        if (uVel > .01) { vec2 dm = vUv - uFoco; float k = smoothstep(.16, .75, length(dm * vec2(uAsp * .7, 1.))) * uVel; if (k > .02) { float jv = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 s = c; for (int i = 1; i <= 4; i++) s += texture2D(tDiffuse, vUv - dm * k * .011 * (float(i) - jv)).rgb; c = s / 5.; } }
        // rayos de sol (Ultra): las zonas brillantes se estiran hacia el sol
        if (uRayos > .5 && uSolI > .01) { vec2 dv = (uSol - vUv) / 24.; vec2 q = vUv; float acc = 0., w = 1.; for (int i = 0; i < 24; i++) { q += dv; vec3 m = texture2D(tDiffuse, q).rgb; acc += smoothstep(.72, .95, dot(m, vec3(.33))) * w; w *= .94; } c += vec3(1., .86, .62) * acc * .035 * uSolI; }
        float l = dot(c, vec3(.2126,.7152,.0722));
        c = mix(c, c * vec3(.9, .97, 1.08), (1. - l) * .18);          // sombras apenas frías (el color y el contraste ya los pone el mapeo tonal)
        c = mix(c, c * vec3(1.08, 1.01, .88), l * .22);               // luces apenas cálidas
        vec2 d = (vUv - uSol) * vec2(uAsp, 1.); float r = length(d);
        c += vec3(1., .82, .55) * (pow(max(0., 1. - r * 1.2), 5.) * .45 + pow(max(0., 1. - r * 4.), 3.) * .35) * uSolI; // destello del sol
        c = mix(c, c * vec3(.75, .82, 1.1), uNoche * .3);
        float v = smoothstep(1.05, .38, length((vUv - .5) * vec2(uAsp * .8, 1.))); c *= mix(.86, 1., v);
        c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; // sin franjas en cielos y noches
        gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }` });
  let ao = null, aoCargando = false;
  const mov = new PaseMovimiento(camara, null); const conAO = q => q.post.ao === true || (q.post.ao === 'pc' && !TACTIL);
  mov.profundidad = () => conAO(TABLA[NIVEL]) && ao ? ao.beautyRenderTarget.depthTexture : null;
  const conProfundidad = si => { for (const rt of [comp.renderTarget1, comp.renderTarget2]) if (!!rt.depthTexture !== si) { rt.dispose(); rt.depthTexture = si ? new THREE.DepthTexture(rt.width, rt.height) : null; } }; // solo si el nivel usa nubes volumétricas o desenfoque
  // orden: escena (con AO en Alta/Ultra) → bloom → tono → antialiasing → gradación y nitidez
  function armar(q) {
    while (comp.passes.length) comp.removePass(comp.passes[0]);
    const usa = !!q.graf.nubes || q.graf.desenfoque > 0; conProfundidad(usa);
    comp.addPass(conAO(q) && ao ? ao : render);
    if (usa) { mov.muestras = OPC_DESENFOQUE() ? q.graf.desenfoque : 0; comp.addPass(mov); } // nubes volumétricas y desenfoque de movimiento
    if (q.post.bloom) comp.addPass(bloom);
    tono.cada = NIVEL === 'baja' ? 4 : 3; comp.addPass(tono); // de luz real a colores de pantalla
    if (q.post.aa === 'smaa') { if (!smaa) smaa = new SMAAPass(innerWidth * ratio, innerHeight * ratio); comp.addPass(smaa); } else comp.addPass(fxaa);
    comp.addPass(grado); grado.uniforms.uRayos.value = q.post.rayos ? 1 : 0; grado.uniforms.uNitidez.value = (q.post.aa === 'fxaa' ? .5 : .36) * (TACTIL ? 1.3 : 1);
    tamPost();
    if (conAO(q) && !ao && !aoCargando) { aoCargando = true; // N8AO solo se descarga si el nivel lo usa
      import('n8ao').then(({ N8AOPass }) => { ao = new N8AOPass(escena, camara, innerWidth, innerHeight); ao.setQualityMode({ media: 'Performance', alta: 'Low', ultra: 'Medium' }[NIVEL] || 'Low'); Object.assign(ao.configuration, { aoRadius: 1.8, distanceFalloff: .8, intensity: 2.8, halfRes: true, depthAwareUpsampling: true, denoiseRadius: 10, denoiseSamples: NIVEL === 'media' ? 6 : 8, gammaCorrection: false }); ao.configuration.color.setRGB(.045, .04, .06); if (conAO(TABLA[NIVEL])) armar(TABLA[NIVEL]); }).catch(() => {});
    }
  }
  function tamPost() { const w = innerWidth * renderer.getPixelRatio(), h = innerHeight * renderer.getPixelRatio(); comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(innerWidth, innerHeight); fxaa.material.uniforms.resolution.value.set(1 / w, 1 / h); smaa?.setSize(w, h); grado.uniforms.uTexel.value.set(1 / w, 1 / h); }
  POST = { comp, bloom, grado, tono, armar, tamPost, mov };
  addEventListener('resize', tamPost);
}
// cielo y perspectiva aérea con dispersión atmosférica (graficos/atmosfera.js)
const ATMOS = crearAtmosfera({ renderer, escena, nivel: NIVEL });
const sol = new THREE.DirectionalLight(0xfff1dc, 2.4); sol.castShadow = NIVEL !== 'baja';
sol.shadow.mapSize.set(Q.sombra.mapa, Q.sombra.mapa); { const e = Q.sombra.extension; Object.assign(sol.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 10, far: 800 }); } sol.shadow.bias = -.0004; abrirSombra(sol, Q.sombra.extension);
escena.add(sol, sol.target);
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a5a2c, .9); escena.add(hemi);
const luzCasa = new THREE.PointLight(0xffc68a, 0, 11, 2); luzCasa.position.set(0, -1e4, 0); escena.add(luzCasa); // foco cálido dentro de la casa donde estás

/* texturas procedurales */
function ruidoPeriodico(L, oct) { // ruido de valor que se repite sin costura
  const out = new Float32Array(L * L); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const P = 4 << o, g = Array.from({ length: P * P }, () => azar());
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const fx = x / L * P, fy = y / L * P, xi = Math.floor(fx), yi = Math.floor(fy), u = fx - xi, v = fy - yi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      const q = (a, b) => g[(b % P) * P + (a % P)];
      out[y * L + x] += amp * lerp(lerp(q(xi, yi), q(xi + 1, yi), su), lerp(q(xi, yi + 1), q(xi + 1, yi + 1), su), sv);
    }
    tot += amp; amp *= .55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
const texDetalle = (() => {
  const L = 256, a = ruidoPeriodico(L, 6), b = ruidoPeriodico(L, 5), c = ruidoPeriodico(L, 4), d = new Uint8Array(L * L * 4);
  const ex = v => clamp((v - .5) * 2.2 + .5, 0, 1) * 255;
  for (let i = 0; i < L * L; i++) d.set([ex(a[i]), ex(b[i]), ex(c[i]), 255], i * 4);
  const t = new THREE.DataTexture(d, L, L); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
})();
const texturasListas = new Promise(ok => { THREE.DefaultLoadingManager.onLoad = ok; setTimeout(ok, 20000); });
const cargador = new THREE.TextureLoader();
const foto = (n, color = true) => { const t = cargador.load('texturas/' + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const PBR = crearPBR({ renderer, escena, activo: Q.graf.pbr, liviano: BAJA }); // materiales físicos (graficos/pbr.js)
const hojaTex = n => { const t = cargador.load('texturas/' + n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const F = { pasto: foto('pasto.jpg'), pastoA: foto('pasto_aereo.jpg'), roca: foto('roca.jpg'), tierra: foto('tierra.jpg'), camino: foto('camino.jpg'), corteza: foto('corteza.jpg'), cortezaE: foto('corteza_eucalipto.jpg'),
  adobe: foto('adobe.jpg'), adobeN: foto('adobe_n.jpg', false), cal: foto('cal.jpg'), teja: foto('teja.jpg'), tejaN: foto('teja_n.jpg', false), empedrado: foto('empedrado.jpg'), deck: foto('deck.jpg'),
  tablas: foto('tablas.jpg'), piedra: foto('piedra.jpg'), piedraN: foto('piedra_n.jpg', false), marmol: foto('marmol.jpg') };
const H = { follaje: hojaTex('follaje.webp'), eucalipto: hojaTex('eucalipto.webp'), mango: hojaTex('mango.webp'), naranjo: hojaTex('naranjo.webp'), cafe: hojaTex('cafe.webp'), platano: hojaTex('platano.webp'), helecho: hojaTex('helecho.webp'), mata: hojaTex('pasto_mata.webp') };
// relieve, rugosidad y grietas de cada foto (los calcula la GPU al cargar)
const NR = { pasto: PBR.mapa(F.pasto, { fuerza: 1.5, rug: [.78, 1] }), roca: PBR.mapa(F.roca, { fuerza: 1.8, rug: [.55, .95] }), det: PBR.mapa(texDetalle, { fuerza: 1.3, rug: [.8, 1] }), tierra: PBR.mapa(F.tierra, { fuerza: 1.2, rug: [.75, 1] }), corteza: PBR.mapa(F.corteza, { fuerza: 1.9, rug: [.75, 1] }), cortezaE: PBR.mapa(F.cortezaE, { fuerza: 1.1, rug: [.6, .95] }),
  adobe: PBR.mapa(F.adobe, { normal: F.adobeN, rug: [.8, 1] }), cal: PBR.mapa(F.cal, { fuerza: .9, rug: [.7, .95] }), teja: PBR.mapa(F.teja, { normal: F.tejaN, rug: [.55, .9] }), empedrado: PBR.mapa(F.empedrado, { fuerza: 2, rug: [.4, .9] }), deck: PBR.mapa(F.deck, { fuerza: 1, rug: [.45, .85] }), tablas: PBR.mapa(F.tablas, { fuerza: 1.2, rug: [.5, .9] }), piedra: PBR.mapa(F.piedra, { normal: F.piedraN, rug: [.6, .95] }), marmol: PBR.mapa(F.marmol, { fuerza: .25, rug: [.12, .3] }) };
const TERRENO_U = { uPastoN: { value: NR.pasto }, uRocaN: { value: NR.roca }, uDetN: { value: NR.det }, uMojado: MOJADO, uDet: { value: texDetalle }, uT: { value: 0 }, uPasto: { value: F.pasto }, uPastoA: { value: F.pastoA }, uRoca: { value: F.roca }, uTierra: { value: F.tierra } };
function lienzo(w, h, dibujar, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const TX = {
  adobe: lienzo(256, 256, (g, w, h) => { g.fillStyle = '#d9c6a6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${90 + azar() * 60},${60 + azar() * 40},${30 + azar() * 30},${azar() * .16})`; g.fillRect(azar() * w, azar() * h, 1 + azar() * 4, 1 + azar() * 3); }
    g.strokeStyle = 'rgba(90,60,30,.18)'; g.lineWidth = 2; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 32) % 2 * 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(245,238,225,.35)'; g.beginPath(); g.ellipse(azar() * w, azar() * h, 20 + azar() * 40, 10 + azar() * 25, 0, 0, 7); g.fill(); } }),
  cal: lienzo(256, 256, (g, w, h) => { g.fillStyle = '#f2eee6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(120,110,95,${azar() * .08})`; g.fillRect(azar() * w, azar() * h, 2 + azar() * 6, 1 + azar() * 3); } const gr = g.createLinearGradient(0, h * .75, 0, h); gr.addColorStop(0, 'rgba(120,90,60,0)'); gr.addColorStop(1, 'rgba(120,90,60,.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }),
  calamina: lienzo(256, 256, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + Math.sin(x / w * Math.PI * 16) * 45; g.fillStyle = `rgb(${v},${v + 4},${v + 8})`; g.fillRect(x, 0, 1, h); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(140,70,30,${.1 + azar() * .3})`; g.beginPath(); g.ellipse(azar() * w, azar() * h, 4 + azar() * 22, 2 + azar() * 14, 0, 0, 7); g.fill(); } }),
  teja: lienzo(256, 256, (g, w, h) => { g.fillStyle = '#7a2f20'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 22) for (let x = (y / 22) % 2 * 16; x < w + 32; x += 32) { const gr = g.createLinearGradient(x - 16, 0, x + 16, 0); const c = 150 + azar() * 40; gr.addColorStop(0, `rgb(${c * .6},${c * .25},${c * .15})`); gr.addColorStop(.5, `rgb(${c},${c * .45},${c * .28})`); gr.addColorStop(1, `rgb(${c * .55},${c * .22},${c * .14})`); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y + 11, 15, 13, 0, 0, Math.PI); g.fill(); } }),
  madera: lienzo(128, 256, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = `rgb(${88 + azar() * 20},${58 + azar() * 12},${34 + azar() * 8})`; g.fillRect(x, 0, 31, h); for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(40,24,12,.3)'; g.beginPath(); const xx = x + azar() * 30; g.moveTo(xx, 0); g.bezierCurveTo(xx + 3, h * .3, xx - 3, h * .6, xx + 1, h); g.stroke(); } g.fillStyle = 'rgba(20,10,5,.6)'; g.fillRect(x + 31, 0, 1, h); } }),
  empedrado: lienzo(256, 256, (g, w, h) => { g.fillStyle = '#6f675c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 18) for (let x = (y / 18) % 2 * 12; x < w; x += 24) { const c = 150 + azar() * 50; g.fillStyle = `rgb(${c},${c * .95},${c * .86})`; g.beginPath(); g.roundRect(x + 1, y + 1, 21, 15, 5); g.fill(); } }),
  tierra: lienzo(256, 256, (g, w, h) => { g.fillStyle = '#9a7a55'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const c = 100 + azar() * 80; g.fillStyle = `rgba(${c},${c * .78},${c * .55},${.3 + azar() * .4})`; g.fillRect(azar() * w, azar() * h, 1 + azar() * 3, 1 + azar() * 3); } for (let i = 0; i < 2; i++) { g.fillStyle = 'rgba(70,50,30,.22)'; g.fillRect(w * (.3 + i * .35), 0, 10, h); } }),
};
Object.assign(TX, { adobe: F.adobe, cal: F.cal, teja: F.teja, madera: F.tablas, empedrado: F.empedrado, tierra: F.tierra });
const NORMAL = new Map(Object.entries(NR).filter(([k]) => F[k]).map(([k, t]) => [F[k], t]));
NORMAL.set(TX.calamina, PBR.mapa(TX.calamina, { fuerza: 1.5, rug: [.32, .62] })); // la calamina tiene canales de verdad y brilla como metal
const TECHOS = new Set([TX.calamina, F.teja]), OPC_TECHO = { obc: sh => nevar(sh), clave: 'techo', desgaste: true };
const matT = {}; const matTex = (tex, color = 0xffffff) => matT[tex.uuid + color] ??= PBR.par({ map: tex, color, normalMap: NORMAL.get(tex) || null }, tex === F.marmol ? { roughness: 1, envMapIntensity: .9 } : tex === TX.calamina ? { roughness: 1, metalness: .55, envMapIntensity: .8 } : {}, TECHOS.has(tex) ? OPC_TECHO : {});
// caja con UV en metros (la textura no se estira)
function cajaT(w, h, d, tex, color, escala = 3) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / escala, uv.getY(i) * dims[f][1] / escala); }
  return new THREE.Mesh(g, matTex(tex, color));
}
// techo a dos aguas
function techo2(w, d, tex, color = 0xffffff, alto = 1.3) {
  const g = new THREE.Group(), lado = Math.hypot(d / 2 + .5, alto);
  for (const s of [-1, 1]) { const p = cajaT(w + 1, .18, lado, tex, color, 2.5); p.rotation.x = s * Math.atan2(alto, d / 2 + .5); p.position.set(0, alto / 2, s * (d / 4 + .25)); g.add(p); }
  const cu = cajaT(w + 1.06, .13, .42, tex, color, 2.5); cu.position.set(0, alto + .1, 0); g.add(cu); // cumbrera
  for (const s of [-1, 1]) { const ta = cajaT(w + 1, .2, .05, TX.madera, 0xa88a68, 1.5); ta.position.set(0, -.03, s * (d / 2 + .53)); g.add(ta); } // tapacanes
  const fr = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, alto)]);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(fr), matTex(TX.adobe, 0xcfb08a)); m.rotation.y = Math.PI / 2; m.position.x = s * w / 2; m.scale.z = s; g.add(m); }
  return g;
}
let VIDRIO_V = null; function ventana() { if (!VIDRIO_V) { VIDRIO_V = PBR.par({ color: 0x1c2730, shininess: 90, specular: 0x667788, emissive: 0x000000 }, { roughness: .08, metalness: .1, envMapIntensity: 1.3 }, { simple: 'MeshPhongMaterial' }); LUZ_CASA.push(VIDRIO_V, VIDRIO_V.userData.par); } const g = new THREE.Group(), v = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1, .12), VIDRIO_V); const m = cajaT(1.4, 1.3, .1, TX.madera, 0xffffff, 1); m.position.z = -.03; const al = cajaT(1.56, .08, .26, TX.madera, 0xe0d0b8, 1); al.position.set(0, -.68, .06); g.add(m, v, al);
  const t1 = cajaT(1.1, .05, .16, TX.madera, 0xffffff, 1), t2 = cajaT(.05, 1, .16, TX.madera, 0xffffff, 1); g.add(t1, t2); return g; }

// sombra que dejan las nubes sobre el relieve (de lejos: cerca del jugador no se aplica, para que pasto y suelo combinen)
const SOMBRA_NUBE = { uSolT: ATM.uAtSol, uMapaN: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, uOffN: { value: new THREE.Vector2() }, uDomN: { value: MITAD * 1.3 }, uAltN: { value: FINCA.y + 160 } }; SOMBRA_NUBE.uMapaN.value.needsUpdate = true;
const GLSL_SOMBRA_NUBE = `float sombraNube(vec3 p, vec3 s, float d){ if (p.y > uAltN || s.y < .05) return 1.; vec2 q = p.xz + s.xz / max(s.y, .25) * (uAltN - p.y) - uOffN; return 1. - .55 * smoothstep(.12, .6, texture2D(uMapaN, q / (2. * uDomN) + .5).r) * smoothstep(90., 420., d); }`;
var TERRENO_COL, TERRENO = null;
/* malla del terreno: colores por piso ecológico (altitud), pendiente, ríos y caminos */
{
  const geo = new THREE.PlaneGeometry(META.tamano_m, META.tamano_m, N - 1, N - 1); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), aRio = new Float32Array(pos.count), aPend = new Float32Array(pos.count), aProf = new Float32Array(pos.count), aBos = new Float32Array(pos.count);
  const C = h => new THREE.Color(h);
  const pisos = [[300, C(0x9a8a55)], [700, C(0x7d8a43)], [950, C(0x3f6b2a)], [1900, C(0x2d5a22)], [2300, C(0x244a26)], [2750, C(0x6f7a45)], [3400, C(0x8a8a6a)]], seco = !!PAISAJE?.pisos; if (seco) pisos.forEach((p, i) => p[1].setHex(PAISAJE.pisos[i]));
  const roca = C(0x6d6458), agua = C(0x3f6f86), camino = C(0x8a6a48), cafetal = C(0x1f4a1c), pasto = C(0x6a8a3a), tmp = new THREE.Color();
  const caminoSeg = [];
  for (let i = 0; i < pos.count; i++) {
    const h = ALT[i]; pos.setY(i, h);
    let k = 0; while (k < pisos.length - 2 && h > pisos[k + 1][0]) k++;
    tmp.copy(pisos[k][1]).lerp(pisos[k + 1][1], clamp((h - pisos[k][0]) / (pisos[k + 1][0] - pisos[k][0]), 0, 1));
    const x = pos.getX(i), z = pos.getZ(i);
    const r = i % N, f = Math.floor(i / N), dh = Math.hypot(ALT[f * N + Math.min(r + 1, N - 1)] - h, ALT[Math.min(f + 1, N - 1) * N + r] - h) / CELDA;
    if (h > 900 && h < 1900 && !seco) tmp.lerp(cafetal, clamp(fbm(x / 260, z / 260) * 2.2 + .25, 0, .7)); // parcelas de café
    tmp.lerp(pasto, clamp(fbm(x / 140 + 9, z / 140) * 2 - .1, 0, .35) * (h < 2300 ? seco ? .4 : 1 : 0));
    aRio[i] = LECHO[i]; aPend[i] = clamp(dh / 1.2, 0, 1); aProf[i] = PROF[i]; aBos[i] = BIOMA.bosque(x, z);
    for (const [ax, az, bx, bz] of caminoSeg) { const vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1); if (Math.hypot(x - ax - vx * t, z - az - vz * t) < 40) tmp.lerp(camino, .7); }
    const ruido = .92 + azar() * .16; col.set([tmp.r * ruido, tmp.g * ruido, tmp.b * ruido], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aRio', new THREE.BufferAttribute(aRio, 1)); geo.setAttribute('aPend', new THREE.BufferAttribute(aPend, 1)); geo.setAttribute('aProf', new THREE.BufferAttribute(aProf, 1)); geo.setAttribute('aBos', new THREE.BufferAttribute(aBos, 1)); geo.computeVertexNormals();
  TERRENO_COL = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const L = v => Math.round(clamp(v * 1.05, 0, 1) * 255); TERRENO_COL.set([L(col[i * 3]), L(col[i * 3 + 1]), L(col[i * 3 + 2]), 255], i * 4); }
  const obc = fina => { const f = sh => sombrearTerreno(sh, { detalle: Q.graf.detalle, uniformes: TERRENO_U, sombra: SOMBRA_NUBE, glslSombra: GLSL_SOMBRA_NUBE, fina: fina?.() }); return f; };
  const hacer = (clave, fina) => { const m = PBR.par({ vertexColors: true }, { roughness: 1, envMapIntensity: .35 }, { obc: obc(fina) }); for (const q of [m, m.userData.par]) q.customProgramCacheKey = () => clave + (Q.graf.detalle > 0 ? 1 : 0); return m; };
  const t = new THREE.Mesh(geo, hacer('terreno')); t.receiveShadow = true; escena.add(t);
  /* alrededores: lo que se ve más allá del borde de un mundo generado (el relieve de los territorios vecinos, sin detalle) */
  if (GENERADO) {
    const banda = (R0, R1, cel, hunde) => { const n = Math.round(2 * R1 / cel) + 1, id = new Int32Array(n * n).fill(-1), P = [], idx = [], K = [], pe = [], bo = [], al = new Float32Array(n * n).fill(NaN), Y = (r, c) => { const i = r * n + c; if (Number.isNaN(al[i])) al[i] = GENERADO.cruda(c * cel - R1, r * cel - R1); return al[i]; };
      const vert = (r, c) => { const i = r * n + c; if (id[i] >= 0) return id[i]; const x = c * cel - R1, z = r * cel - R1, h = Y(r, c), dentro = Math.max(Math.abs(x), Math.abs(z)) < R0 - 1, dh = Math.hypot(Y(r, Math.min(n - 1, c + 1)) - h, Y(Math.min(n - 1, r + 1), c) - h) / cel; let k = 0; while (k < pisos.length - 2 && h > pisos[k + 1][0]) k++;
        tmp.copy(pisos[k][1]).lerp(pisos[k + 1][1], clamp((h - pisos[k][0]) / (pisos[k + 1][0] - pisos[k][0]), 0, 1)); P.push(x, h - (dentro ? hunde : 0), z); K.push(tmp.r, tmp.g, tmp.b); pe.push(clamp(dh / 1.2, 0, 1)); bo.push(h > 700 && h < 2600 && dh < 1.1 ? (.55 + fbm(x / 420, z / 420) * .6) * PAISAJE.verde : 0); return id[i] = P.length / 3 - 1; };
      for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { if (Math.max(Math.abs((c + .5) * cel - R1), Math.abs((r + .5) * cel - R1)) < R0 - cel) continue; const a = vert(r, c), b = vert(r + 1, c), d = vert(r, c + 1), e = vert(r + 1, c + 1); idx.push(a, b, d, b, e, d); }
      const g = new THREE.BufferGeometry(), F32 = (a, k) => new THREE.Float32BufferAttribute(a, k), cero = new Float32Array(P.length / 3); g.setAttribute('position', F32(P, 3)); g.setAttribute('color', F32(K, 3)); g.setAttribute('aRio', F32(cero, 1)); g.setAttribute('aPend', F32(pe, 1)); g.setAttribute('aProf', F32(cero.map(() => -1e4), 1)); g.setAttribute('aBos', F32(bo, 1)); g.setAttribute('uv', F32(new Float32Array(cero.length * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); escena.add(new THREE.Mesh(g, t.material)); };
    banda(MITAD, 7500, MOVIL || BAJA ? 93.75 : 46.875, 16); banda(7500, 18000, 375, 60);
  }
  TERRENO = { geo, malla: t, fino: () => hacer('terrenoF', () => RELIEVE.vertice) }; // la malla fina con desplazamiento se arma después de sembrar
}

const AGUA = crearAgua({ escena, datos: { N, CELDA, MITAD, ALT, NIVEL: NIVEL_AGUA, PROF, LAGO, RIOS }, texDetalle });
const PECES = crearPeces({ escena, aguaEn: AGUA.aguaEn, altura });
const CAMINOS = crearCaminos({ escena, caminos: CAMINOS_OSM.caminos, alturaMalla: altura, aguaEn: AGUA.aguaEn, tex: F.camino, texMadera: TX.madera, texPiedra: F.piedra, normales: { camino: PBR.mapa(F.camino, { fuerza: 1.6, rug: [.7, 1] }), madera: NR.tablas, piedra: NR.piedra }, paso: BAJA ? 7 : MOVIL ? 5 : 4, mitad: MITAD });
// riberas y cuencas (mundo/riberas.js): piedras, totora, espuma de las caídas, sonido del río y cuencas con nombre
const RIBERAS = crearRiberas({ escena, RIOS, LAGUNAS, altura, aguaEn: AGUA.aguaEn, enCamino, sueloPuente: CAMINOS.sueloPuente, texRoca: F.roca, rioOrig: RIO_ORIG, MITAD,
  lugares: [{ nombre: NOMBRE_PUEBLO, x: PUEBLO.x, z: PUEBLO.z }, ...CASERIOS_OSM.map(c => ({ nombre: c[0], x: c[2], z: c[3] * 1.0068 }))], nivel: NIVEL, movil: MOVIL });
// distancia exacta al borde del camino más cercano (negativa = encima del camino); rejilla de 40 m con los tramos que la tocan
const distVia = (() => { const C = 40, R = new Map(), S = [];
  for (const L of CAMINOS.LINEAS) { const h = CAMINOS.ANCHO[L.t] / 2; for (let i = 0; i < L.p.length - 2; i += 2) { const k = S.length; S.push([L.p[i], L.p[i + 1], L.p[i + 2], L.p[i + 3], h]);
    for (let gx = Math.floor((Math.min(L.p[i], L.p[i + 2]) - 12) / C); gx <= Math.floor((Math.max(L.p[i], L.p[i + 2]) + 12) / C); gx++) for (let gz = Math.floor((Math.min(L.p[i + 1], L.p[i + 3]) - 12) / C); gz <= Math.floor((Math.max(L.p[i + 1], L.p[i + 3]) + 12) / C); gz++) { const key = gx * 100003 + gz; let a = R.get(key); if (!a) R.set(key, a = []); a.push(k); } } }
  return (x, z) => { const a = R.get(Math.floor(x / C) * 100003 + Math.floor(z / C)); if (!a) return 12; let m = 12;
    for (const k of a) { const [ax, az, bx, bz, h] = S[k], vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1e-6), 0, 1), d = Math.hypot(x - ax - vx * t, z - az - vz * t) - h; if (d < m) m = d; } return m; }; })();

/* ───────────── utilidades de modelado low‑poly ───────────── */
const matCache = {}; const mat = (c, o = {}) => matCache[c + JSON.stringify(o)] ??= new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const caja = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
const cil = (rt, rb, h, c, s = 8) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), mat(c));
const cartel = (texto, w = 512, h = 128, fondo = '#1a1a1a', tinta = '#f4f4f2') => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = fondo; g.fillRect(0, 0, w, h); g.fillStyle = tinta; g.font = `700 ${h * .46}px Overlock, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const ponerEn = (o, x, z, dy = 0) => { o.position.set(x, altura(x, z) + dy, z); escena.add(o); return o; };
const COLISION = []; // cajas del pueblo para el jugador
const solido = (x, z, w, d, rot = 0) => COLISION.push({ x, z, w: w / 2 + .4, d: d / 2 + .4, c: Math.cos(rot), s: Math.sin(rot) });

/* ───────────── vegetación con instancing ───────────── */
const cerca = (x, z) => Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 230 || Math.hypot(x - FINCA.x, z - FINCA.z) < 95 || (Math.abs((x - PISTA.x) * Math.cos(PISTA.ang) + (z - PISTA.z) * Math.sin(PISTA.ang)) < PISTA.largo / 2 + 40 && Math.abs(-(x - PISTA.x) * Math.sin(PISTA.ang) + (z - PISTA.z) * Math.cos(PISTA.ang)) < 70) || Math.abs(x) > MITAD - 60 || Math.abs(z) > MITAD - 60;
function sembrar(geoCopa, matCopa, geoTronco, matTronco, total, acepta, escalaF, tono = [.27, .06, .45, .2, .1], extras = []) {
  const copa = new THREE.InstancedMesh(geoCopa, matCopa, total), tronco = geoTronco ? new THREE.InstancedMesh(geoTronco, matTronco, total) : null, ex = extras.map(([g, m]) => new THREE.InstancedMesh(g, m, total));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let n = 0, intentos = 0;
  while (n < total && intentos++ < total * 40) {
    const x = (azar() * 2 - 1) * MITAD, z = (azar() * 2 - 1) * MITAD; if (cerca(x, z)) continue;
    const h = altura(x, z), sl = pendiente(x, z); if (!acepta(h, sl, x, z)) continue;
    const e = escalaF(); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), azar() * 6.28); s.set(e, e * (.85 + azar() * .3), e); p.set(x, h - .3, z); m.compose(p, q, s);
    copa.setMatrixAt(n, m); tronco?.setMatrixAt(n, m); ex.forEach(e => e.setMatrixAt(n, m)); c.setHSL(tono[0] + azar() * tono[1], tono[2], tono[3] + azar() * tono[4]); copa.setColorAt?.(n, c); n++;
  }
  copa.count = n; if (tronco) tronco.count = n; // sin sombras proyectadas: la sombra solo cubre ±45 m y así el bosque no pesa ex.forEach(e => { e.count = n; escena.add(e); });
  escena.add(copa); tronco && escena.add(tronco); return copa;
}
const DENS = BAJA ? .25 : MOVIL ? .35 : 1;
const RIOJS = (x, z) => muestra(RIO, x, z);
/* vegetación con tarjetas de hojas (imágenes de texturas/): copa hecha de planos cruzados con normales esféricas */
const dosCaras = m => { const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); nevar(sh, .55); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'dosCaras' + (m.userData.k || ''); return m; }; // las hojas se iluminan igual por ambos lados
const matHoja = {}; const mHoja = (tex, o = {}) => matHoja[tex.uuid] ??= dosCaras(new THREE.MeshLambertMaterial({ map: tex, alphaTest: .42, side: THREE.DoubleSide, emissive: 0x0c1606, ...o }));
function copaCards(n, rx, ry, cy, tam, seed = 1) {
  const geos = [];
  for (let k = 0; k < n; k++) {
    const g = new THREE.PlaneGeometry(tam, tam), u = azar() * 6.28, v = Math.acos(2 * azar() - 1), rr = Math.cbrt(azar()) * .65;
    g.rotateX((azar() - .5) * 1.6); g.rotateY(azar() * 6.28); g.translate(Math.sin(v) * Math.cos(u) * rx * rr, cy + Math.cos(v) * ry * rr, Math.sin(v) * Math.sin(u) * rx * rr);
    geos.push(g);
  }
  const m = mergeGeometries(geos), p = m.attributes.position, nr = m.attributes.normal, t = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { t.set(p.getX(i) / rx, (p.getY(i) - cy) / ry + .35, p.getZ(i) / rx).normalize(); nr.setXYZ(i, t.x, t.y, t.z); } // luz de copa redonda
  return m;
}
const tronco = (h, r1, r2, curva = 0) => { const g = new THREE.CylinderGeometry(r2, r1, h, 7, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + .5; p.setX(i, p.getX(i) + Math.sin(y * 3) * curva * y); } g.translate(0, h / 2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h / 2); return g; };
const matCorteza = PBR.par({ map: F.corteza, normalMap: NR.corteza }), matCortezaE = PBR.par({ map: F.cortezaE, normalMap: NR.cortezaE });
const CLARO = [.22, .08, .3, .72, .25];
const dentroFinca = (x, z, m = 0) => Math.hypot(x - FINCA.x, z - FINCA.z) < 110 + m;
// la vegetación silvestre ahora se genera por celdas y niveles de detalle (mundo/vegetacion.js)
const geoCafe = copaCards(6, .95, .95, 1.05, 1.5);
const geoPlatano = mergeGeometries(Array.from({ length: 6 }, (_, k) => { const h = new THREE.PlaneGeometry(1.3, 3.6, 1, 4), p = h.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.pow((p.getY(i) + 1.8) / 3.6, 2) * 1.5); return h.translate(0, 1.8, 0).rotateX(-.55 - azar() * .35).rotateY(k / 8 * 6.28 + azar() * .3).translate(0, 4.3, 0); }));
const matPlatanoT = new THREE.MeshLambertMaterial({ color: 0x7d8b4a, map: F.corteza });
/* siembras de la finca: cafetal en surcos, platanal y huerto de naranjos y mangos */
function plantar(geo, mt, puntos, tg, mt2) {
  const a = new THREE.InstancedMesh(geo, mt, puntos.length), b = tg ? new THREE.InstancedMesh(tg, mt2, puntos.length) : null, m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  puntos.forEach(([x, z, e], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), azar() * 6.28); s.setScalar(e); p.set(x, altura(x, z) - .15, z); m.compose(p, q, s); a.setMatrixAt(i, m); b?.setMatrixAt(i, m); c.setHSL(.25, .25, .8 + azar() * .2); a.setColorAt(i, c); });
  escena.add(a); b && escena.add(b); return a;
}
const SIEMBRAS = [];
{
  const c = Math.cos(PISTA.ang), s = Math.sin(PISTA.ang), k = FINCA.k, ux = c, uz = s, vx = -s * k, vz = c * k; // u: a lo largo de la pista, v: alejándose de ella
  const parcela = (u0, v0, lu, lv) => ({ x: FINCA.x + ux * u0 + vx * v0, z: FINCA.z + uz * u0 + vz * v0, lu, lv });
  const libre = (x, z) => pendiente(x, z) < .62 && !enPista(x, z) && enCamino(x, z) < .05 && Math.hypot(x - FINCA.x, z - FINCA.z) > 62 && Math.hypot(x - PUEBLO.x, z - PUEBLO.z) > 240 && RIOJS(x, z) < .3;
  const grilla = (pc, du, dv, f) => { const out = []; for (let a = -pc.lu / 2; a <= pc.lu / 2; a += du) for (let b = -pc.lv / 2; b <= pc.lv / 2; b += dv) { const x = pc.x + ux * a + vx * b + (azar() - .5) * .3, z = pc.z + uz * a + vz * b + (azar() - .5) * .3; if (libre(x, z)) out.push([x, z, f()]); } return out; };
  const cafes = PARCELAS.cafes.map(q => parcela(...q));
  const pts = cafes.flatMap(pc => grilla(pc, MOVIL ? 2.4 : 1.7, 2.4, () => .9 + azar() * .3));
  plantar(geoCafe, mHoja(H.cafe), pts); cafes.forEach(pc => SIEMBRAS.push({ ...pc, n: 'Cafetal de la finca' }));
  plantar(copaCards(8, 4.6, 3.4, 8.3, 5.2), mHoja(H.follaje), cafes.flatMap(pc => grilla(pc, 14, 14, () => .7 + azar() * .3)), tronco(7.5, .45, .28, .3), matCorteza); // guabas de sombra
  const pl = parcela(...PARCELAS.platanal); plantar(geoPlatano, mHoja(H.platano), grilla(pl, 4, 4, () => .8 + azar() * .4), tronco(4.6, .3, .22), matPlatanoT); SIEMBRAS.push({ ...pl, n: 'Platanal' });
  const hn = parcela(...PARCELAS.naranjos), hm = parcela(...PARCELAS.mangos);
  plantar(copaCards(7, 2.8, 2.2, 3.8, 3.2), mHoja(H.naranjo), grilla(hn, 7, 7, () => .9 + azar() * .3), tronco(3, .2, .15, .2), matCorteza); SIEMBRAS.push({ ...hn, n: 'Naranjos' });
  plantar(copaCards(8, 4.2, 3.4, 6.2, 4.6), mHoja(H.mango), grilla(hm, 9, 9, () => .9 + azar() * .3), tronco(4.5, .38, .25, .25), matCorteza); SIEMBRAS.push({ ...hm, n: 'Mangos' });
}

var CESPED_EXCLUIR = [];

/* ───────────── nubes: mar de nubes en los valles y nubes en las cumbres ───────────── */
const IMPOSTOR = hornearImpostores(renderer); // Baja: la misma nube volumétrica calculada una vez, con luz de seis lados
const texNube = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  c.width = c.height = 256; for (let i = 0; i < 26; i++) { const x = 70 + azar() * 116, y = 95 + azar() * 80, r = 42 + azar() * 46, sombra = clamp((y - 80) / 110, 0, 1), v = Math.round(255 - sombra * 58), gr = g.createRadialGradient(x, y - r * .25, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,.58)`); gr.addColorStop(.5, `rgba(${v},${v + 2},${v + 8},.32)`); gr.addColorStop(1, `rgba(${v},${v + 2},${v + 8},0)`); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  const t = new THREE.CanvasTexture(c); return t;
})();
// viento de las nubes: avanzan despacio (unos 4 m/s) y el rumbo gira poco a poco, como en la sierra
const NUBE = { off: new THREE.Vector2(), dom: MITAD * 1.3, t: 0 }, tmp2 = new THREE.Vector3();
const posNube = (n, v = new THREE.Vector3()) => { const D = NUBE.dom, w = a => ((a + D) % (2 * D) + 2 * D) % (2 * D) - D; return v.set(w(n[0] + NUBE.off.x), n[1], w(n[2] + NUBE.off.y)); };
function capaNubes(puntos, mueve = true) {
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(puntos.flatMap(p => [p[0], p[1], p[2]])), 3));
  geo.setAttribute('iTam', new THREE.InstancedBufferAttribute(new Float32Array(puntos.map(p => p[3])), 1));
  geo.instanceCount = puntos.length;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
    uniforms: { mapaA: { value: IMPOSTOR[0] }, mapaB: { value: IMPOSTOR[1] }, uOpac: { value: 1 }, uSolN: { value: new THREE.Color(1, 1, 1) }, uAmbN: { value: new THREE.Color(1, 1, 1) }, uOff: { value: mueve ? NUBE.off : new THREE.Vector2() }, uDom: { value: mueve ? NUBE.dom : 1e7 }, uT: { value: 0 }, uSolDir: ATM.uAtSol, ...THREE.UniformsLib.fog },
    vertexShader: `attribute vec3 iPos; attribute float iTam; uniform vec2 uOff; uniform vec3 uSolDir; uniform float uDom, uT; varying vec2 vUv; varying float vA; varying vec3 vS;
#include <fog_pars_vertex>
      void main(){ float az = fract(sin(iPos.x * 12.9898 + iPos.z * 78.233) * 43758.5453), esp = fract(az * 7.) < .5 ? -1. : 1.; vec2 celda = vec2(floor(fract(az * 13.) * 2.), floor(fract(az * 29.) * 2.));
        vUv = (vec2(uv.x * .98 + .01, uv.y * .98 + .01) + celda) * .5; vS = mat3(viewMatrix) * uSolDir; vS.x *= esp;
        vec3 p = iPos; p.xz = mod(p.xz + uOff + uDom, 2. * uDom) - uDom;
        float resp = 1. + .14 * sin(uT * .05 + iPos.x * .013 + iPos.z * .007); // crecen y se deshacen despacio
        vec4 mvPosition=modelViewMatrix*vec4(p,1.); float tam = iTam * resp; mvPosition.xy+=vec2(position.x*esp,position.y)*vec2(tam,tam*.62); gl_Position=projectionMatrix*mvPosition; vA=smoothstep(tam*.15,tam*.7,-mvPosition.z);
#include <fog_vertex>
}`,
    side: THREE.DoubleSide,
    fragmentShader: `uniform sampler2D mapaA, mapaB; uniform float uOpac; uniform vec3 uSolN, uAmbN; varying vec2 vUv; varying float vA; varying vec3 vS;
#include <fog_pars_fragment>
      void main(){ vec4 a=texture2D(mapaA,vUv); if (a.a < .01) discard; vec4 b=texture2D(mapaB,vUv); vec3 s2=vS*vS;
        float l = s2.x*(vS.x>0.?a.r:a.g) + s2.y*(vS.y>0.?a.b:b.b*.3) + s2.z*(vS.z>0.?b.r:b.g*1.25);
        gl_FragColor=vec4(uSolN*l + uAmbN*(.45+.55*b.b), a.a*uOpac*vA);
#include <fog_fragment>
}` });
  const malla = new THREE.Mesh(geo, m); malla.frustumCulled = false; escena.add(malla); return { malla, puntos };
}
// nubes de altura: grandes y densas, en racimos (como cúmulos), a la altura de la cumbre de la finca
const nubesAltas = capaNubes((() => { const r = []; while (r.length < 380) { const x = (azar() * 2 - 1) * NUBE.dom, z = (azar() * 2 - 1) * NUBE.dom, y = FINCA.y + 40 + azar() * 520, t = 760 + azar() * 820, n = 1 + Math.floor(azar() * 3);
  for (let k = 0; k < n && r.length < 380; k++) r.push([x + (azar() - .5) * t * .9, y + (azar() - .5) * 60, z + (azar() - .5) * t * .6, t * (.75 + azar() * .4)]); } return r; })());
const marNubes = capaNubes((() => { const r = []; let k = 0; while (r.length < (MOVIL ? 220 : 420) && k++ < 30000) { const x = (azar() * 2 - 1) * MITAD, z = (azar() * 2 - 1) * MITAD, h = muestra(ALT_ANTES, x, z); if (h < 980) r.push([x, 900 + azar() * 110, z, 320 + azar() * 360]); } return r; })());
// la cumbre de la finca toca las nubes: un anillo que abraza la montaña (no tapa la casa)
const nubesFinca = capaNubes(Array.from({ length: MOVIL ? 26 : 44 }, () => { const a = azar() * 6.283, d = 300 + azar() * 900; return [FINCA.x + Math.cos(a) * d, FINCA.y - 140 + azar() * 190, FINCA.z + Math.sin(a) * d, 300 + azar() * 380]; }), false);

// Media, Alta y Ultra: nubes volumétricas en los mismos lugares (graficos/nubes.js)
const CAPAS_NUBE = [nubesAltas, marNubes, nubesFinca], NUBES3D = crearNubes({ renderer, FINCA, dom: NUBE.dom, off: NUBE.off, puntos: { altas: nubesAltas.puntos, mar: marNubes.puntos, finca: nubesFinca.puntos } }); POST.mov.nubes = NUBES3D; SOMBRA_NUBE.uOffN.value = NUBE.off;
const LUZ_CASA = []; // materiales que se encienden de noche (ventanas, faroles)

/* ───────────── casas por dentro: puerta abierta, piso, cielo raso, muebles, gradas y patio ───────────── */
const CASAS = [], SUELOS = [], CORRALES = [], EJE_Y0 = new THREE.Vector3(0, 1, 0);
const solidoM = (x, z, w, d, rot, m = .25) => COLISION.push({ x, z, w: w / 2 + m, d: d / 2 + m, c: Math.cos(rot), s: Math.sin(rot) }); // muebles: margen menor
const aMundo = (x, z, rot, lx, lz) => [x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot)];
const sueloEn = (x, z, y = 1e9) => { // terreno, puentes y pisos de casas (con sus gradas)
  let g = altura(x, z);
  const p = CAMINOS.sueloPuente(x, z); if (p !== null && y > p - 1.2) g = Math.max(g, p);
  for (const s of SUELOS) {
    if (Math.abs(x - s.x) > s.r || Math.abs(z - s.z) > s.r) continue;
    const dx = x - s.x, dz = z - s.z, u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c;
    if (Math.abs(u) > s.w || Math.abs(v) > s.d) continue;
    const h = s.y0 + (s.y1 - s.y0) * clamp((v + s.d) / (2 * s.d), 0, 1); if (y > h - .7) g = Math.max(g, h);
  }
  return g;
};
const matCama = [0xb0302a, 0x2a5aa0, 0xd08a2a, 0x2f7a4a, 0x7a2a6a];
function casaHabitable({ x, z, w, d, h, rot, texMuro, color = 0xffffff, texTecho, alto = 1.2, pueblo = false, dw = 1.3, dh = 2.3, amueblar = null, conPatio = true, hoja: conHoja = true, pisoTex = null }) {
  const c = Math.cos(rot), s = Math.sin(rot), t = .3;
  const esq = [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]].map(([lx, lz]) => altura(...aMundo(x, z, rot, lx, lz)));
  const piso = Math.max(...esq) + .15, bajo = Math.min(...esq) - .4, g = new THREE.Group();
  const M = (o, lx, y, lz, ry = 0) => { o.position.set(lx, y, lz); o.rotation.y = ry; g.add(o); return o; };
  // zócalo de piedra hasta el suelo y piso interior
  M(cajaT(w + .12, piso - bajo, d + .12, F.piedra, 0xb8b0a0, 2), 0, -(piso - bajo) / 2, 0);
  M(cajaT(w - 2 * t + .02, .06, d - 2 * t + .02, pisoTex || (pueblo ? TX.madera : F.tierra), pisoTex ? 0xffffff : pueblo ? 0xc8a880 : 0xb09070, 2), 0, .03, 0);
  // paredes con vano de puerta al frente (+z)
  const lado = (w - dw) / 2;
  M(cajaT(w, h, t, texMuro, color), 0, h / 2, -d / 2 + t / 2);
  for (const sx of [-1, 1]) { M(cajaT(t, h, d - 2 * t, texMuro, color), sx * (w / 2 - t / 2), h / 2, 0); M(cajaT(lado, h, t, texMuro, color), sx * (dw / 2 + lado / 2), h / 2, d / 2 - t / 2); }
  M(cajaT(dw, h - dh, t, texMuro, color), 0, dh + (h - dh) / 2, d / 2 - t / 2);
  M(cajaT(dw + .2, .14, t + .1, TX.madera, 0xffffff, 1), 0, dh + .07, d / 2 - t / 2); // dintel
  // techo y cielo raso de carrizo
  const te = techo2(w, d, texTecho, 0xffffff, alto); M(te, 0, h, 0);
  M(cajaT(w - 2 * t, .05, d - 2 * t, TX.madera, 0xd8c098, 1.2), 0, h - .03, 0);
  for (let k = 0, n = Math.max(3, Math.round(w / 1.5)); k <= n; k++) for (const sz of [-1, 1]) { const vg = cajaT(.12, .13, .62, TX.madera, 0x9a7a58, 1); M(vg, (k / n - .5) * (w - .4), h - .2, sz * (d / 2 + .22)); } // vigas que asoman bajo el alero
  // puerta abierta hacia adentro
  if (conHoja) { const hoja = cajaT(dw - .05, dh - .05, .07, TX.madera, 0xffffff, 1.5); hoja.geometry.translate((dw - .05) / 2, 0, 0); M(hoja, -dw / 2, dh / 2, d / 2 - t - .05, 1.75); }
  // ventanas (por fuera y por dentro)
  for (const sx of [-1, 1]) { const v = ventana(); M(v, sx * (dw / 2 + lado / 2), h * .55, d / 2 + .04); const vi = ventana(); M(vi, sx * (dw / 2 + lado / 2), h * .55, d / 2 - t - .04, Math.PI); }
  for (const sx of [-1, 1]) { const v = ventana(); M(v, sx * (w / 2 + .04), h * .55, -d / 6, sx * Math.PI / 2); const vi = ventana(); M(vi, sx * (w / 2 - t - .04), h * .55, -d / 6, -sx * Math.PI / 2); }
  // muebles
  const xi = w / 2 - t, zi = d / 2 - t, madera = TX.madera, muebles = [];
  const mueble = (o, lx, y, lz, mw, md, ry = 0) => { M(o, lx, y, lz, ry); muebles.push([lx, lz, mw, md]); return o; };
  if (amueblar) amueblar({ M, mueble, xi, zi, w, d, h, g }); else {
  // cama al fondo a la izquierda
  { const b = new THREE.Group(); const marco = cajaT(1.05, .4, 1.95, madera, 0xffffff, 1); marco.position.y = .2; const col = cajaT(.98, .16, 1.85, TX.cal, matCama[CASAS.length % matCama.length], 1); col.position.y = .48; const alm = caja(.7, .12, .32, 0xf2eee6); alm.position.set(0, .6, -.7); const cab = cajaT(1.05, .9, .08, madera, 0xffffff, 1); cab.position.set(0, .45, -.95); b.add(marco, col, alm, cab); mueble(b, -xi + .6, 0, -zi + 1.05, 1.05, 1.95); }
  // mesa con bancas al fondo a la derecha
  { const b = new THREE.Group(), tb = cajaT(1.3, .07, .8, madera, 0xe0c8a0, 1); tb.position.y = .76; b.add(tb); for (const [px, pz] of [[-.58, -.33], [.58, -.33], [-.58, .33], [.58, .33]]) { const p = caja(.07, .74, .07, 0x6a4a30); p.position.set(px, .37, pz); b.add(p); }
    for (const sz of [-1, 1]) { const bn = cajaT(1.2, .06, .28, madera, 0xffffff, 1); bn.position.set(0, .45, sz * .62); const p1 = caja(.06, .44, .24, 0x6a4a30), p2 = p1.clone(); p1.position.set(-.5, .22, sz * .62); p2.position.set(.5, .22, sz * .62); b.add(bn, p1, p2); }
    const olla = cil(.16, .13, .22, 0x8a4a2a, 10); olla.position.set(.25, .9, 0); const taza = cil(.05, .04, .09, 0xf2eee6, 8); taza.position.set(-.2, .84, .1); b.add(olla, taza); mueble(b, xi - 1.05, 0, -zi + .95, 1.4, 1.6); }
  // fogón de barro con olla y leña, junto a la pared derecha
  if (d > 5.2) { const b = new THREE.Group(), fg = cajaT(.7, .65, 1.1, TX.adobe, 0x9a7a5a, 1); fg.position.y = .33; const ol = cil(.22, .18, .28, 0x1e1e1e, 10); ol.position.set(0, .8, -.2); const ol2 = cil(.16, .14, .2, 0x5a3a2a, 10); ol2.position.set(0, .76, .25); b.add(fg, ol, ol2);
    for (let k = 0; k < 4; k++) { const l = cil(.05, .05, .7, 0x6a4a30, 6); l.rotation.z = Math.PI / 2; l.position.set(0, .08 + (k % 2) * .1, .75 + k * .02); b.add(l); } mueble(b, xi - .4, 0, zi - 1.6, .7, 1.4); }
  // repisa con cántaros y costales de café
  { const b = new THREE.Group(), rp = cajaT(1.2, .05, .3, madera, 0xffffff, 1); rp.position.y = 1.4; b.add(rp); for (let k = 0; k < 3; k++) { const v = cil(.1, .08, .22 + k * .04, [0x8a4a2a, 0xa86a3a, 0x6a6a5a][k], 8); v.position.set(-.4 + k * .4, 1.54 + k * .02, 0); b.add(v); } M(b, -xi + .17, 0, .2, Math.PI / 2); }
  { const b = new THREE.Group(); for (let k = 0; k < 2 + (CASAS.length % 2); k++) { const sc = new THREE.Mesh(new THREE.SphereGeometry(.32, 8, 6), mat(0xc8b48a)); sc.scale.set(1, 1.3, .85); sc.position.set(k * .55, .4, 0); b.add(sc); } mueble(b, -xi + .55, 0, zi - .55, 1.4, .6); }
  // cuadro y cruz en la pared del fondo
  { const cu = caja(.6, .45, .03, 0x2a4a6a); M(cu, -.3, 1.8, -zi + .03); const cr1 = caja(.06, .5, .04, 0x4a2a1a), cr2 = caja(.3, .06, .04, 0x4a2a1a); M(cr1, .6, 1.85, -zi + .03); M(cr2, .6, 1.95, -zi + .03); }
  }
  // gradas de piedra si el piso queda alto respecto al suelo de la puerta
  const [px, pz] = aMundo(x, z, rot, 0, d / 2 + .9), sueloPuerta = altura(px, pz), salto = piso - sueloPuerta; let largo = 0;
  if (salto > .2) { const n = Math.min(8, Math.ceil(salto / .2)); largo = n * .32;
    for (let k = 0; k < n; k++) { const top = -(k + 1) * salto / (n + 1), hb = top + salto + .2; M(cajaT(dw + .6, hb, .32, F.piedra, 0xb8b0a0, 2), 0, top - hb / 2, d / 2 + .16 + k * .32); } }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, piso, z); g.rotation.y = rot; escena.add(g);
  // colisiones: paredes (el vano de la puerta queda libre) y muebles
  const pared = (lx, lz, pw, pd, m = .3) => { const [wx, wz] = aMundo(x, z, rot, lx, lz); COLISION.push({ x: wx, z: wz, w: pw / 2 + m, d: pd / 2 + m, c, s, casa: true, m, top: piso + h + alto }); };
  pared(0, -d / 2 + t / 2, w, t); for (const sx of [-1, 1]) { pared(sx * (w / 2 - t / 2), 0, t, d); pared(sx * (dw / 2 + .25 + (lado - .25) / 2), d / 2 - t / 2, lado - .25, t); }
  for (const [lx, lz, mw, md] of muebles) { const [wx, wz] = aMundo(x, z, rot, lx, lz); solidoM(wx, wz, mw, md, rot, .15); }
  // pisos: interior y rampa de gradas
  SUELOS.push({ x, z, c, s, w: w / 2, d: d / 2, y0: piso, y1: piso, r: Math.hypot(w, d) / 2 + 1 });
  if (largo) { const [rx, rz] = aMundo(x, z, rot, 0, d / 2 + largo / 2); SUELOS.push({ x: rx, z: rz, c, s, w: dw / 2 + .3, d: largo / 2 + .05, y0: piso, y1: piso - salto + .05, r: largo + 2 }); }
  marcarMascara(x, z, w + 1, d + 1 + largo * 2, rot, 2.5);
  const casa = { x, z, w, d, c, s, piso, h, rot, puerta: aMundo(x, z, rot, 0, d / 2 + largo + 1.2) }; CASAS.push(casa);
  // patio: banca junto a la puerta, leña, tinajas
  if (conPatio) {
  const patio = new THREE.Group(), r = CASAS.length;
  const banca = cajaT(1.4, .08, .32, TX.madera, 0xffffff, 1); banca.position.set(w / 2 - 1.1, .45, d / 2 + .5); const p1 = caja(.08, .45, .28, 0x6a4a30), p2 = p1.clone(); p1.position.set(w / 2 - 1.7, .22, d / 2 + .5); p2.position.set(w / 2 - .5, .22, d / 2 + .5); patio.add(banca, p1, p2);
  if (r % 2) { for (let k = 0; k < 9; k++) { const l = cil(.07, .07, 1.1, 0x7a5a3a, 6); l.rotation.x = Math.PI / 2; l.position.set(-w / 2 - .6 + (k % 3) * .16, .08 + Math.floor(k / 3) * .14, -d / 4); patio.add(l); } }
  if (r % 3 === 0) { for (let k = 0; k < 2; k++) { const tj = cil(.25, .18, .6, 0x9a5a3a, 10); tj.position.set(-w / 2 + .3 + k * .6, .3, d / 2 + .45); patio.add(tj); } }
  patio.traverse(o => { if (o.isMesh) o.castShadow = true; }); patio.position.set(x, 0, z); patio.position.y = altura(...aMundo(x, z, rot, w / 2 - 1.1, d / 2 + .5)); patio.rotation.y = rot; escena.add(patio);
  }
  casa.g = g; return casa;
}
// cerco de palos y alambre (o tablas) alrededor de un rectángulo; deja una tranquera abierta
function cerco(x, z, w, d, rot, abierto = 2.4) {
  const g = new THREE.Group(), pasos = [], c = Math.cos(rot), s = Math.sin(rot);
  const lados = [[[-w / 2, -d / 2], [w / 2, -d / 2]], [[w / 2, -d / 2], [w / 2, d / 2]], [[w / 2, d / 2], [-w / 2, d / 2]], [[-w / 2, d / 2], [-w / 2, -d / 2]]];
  lados.forEach(([[ax, az], [bx, bz]], li) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 2.2));
    for (let k = 0; k <= n; k++) { const t = k / n, lx = ax + (bx - ax) * t, lz = az + (bz - az) * t; if (li === 2 && Math.abs(lx) < abierto / 2 && k > 0 && k < n) continue;
      const [wx, wz] = aMundo(x, z, rot, lx, lz), y = altura(wx, wz), p = cil(.06, .08, 1.3, 0x6a4a30, 5); p.position.set(wx, y + .6, wz); p.rotation.z = (hash(wx, wz) - .5) * .12; g.add(p); pasos.push([wx, y, wz]); }
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, l0 = [ax + (bx - ax) * t0, az + (bz - az) * t0], l1 = [ax + (bx - ax) * t1, az + (bz - az) * t1]; if (li === 2 && (Math.abs(l0[0]) < abierto / 2 || Math.abs(l1[0]) < abierto / 2)) continue;
      const [x0, z0] = aMundo(x, z, rot, ...l0), [x1, z1] = aMundo(x, z, rot, ...l1), y0 = altura(x0, z0), y1 = altura(x1, z1), Lk = Math.hypot(x1 - x0, z1 - z0);
      const dir = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), L3 = dir.length(); dir.normalize();
      for (const hy of [.55, 1.05]) { const tr = cil(.035, .035, L3, 0x7a5a3a, 4); tr.quaternion.setFromUnitVectors(EJE_Y0, dir); tr.position.set((x0 + x1) / 2, (y0 + y1) / 2 + hy, (z0 + z1) / 2); g.add(tr); } }
    // colisión de cada lado (menos el hueco de la tranquera)
    if (li === 2) { for (const sx of [-1, 1]) { const lw = (w - abierto) / 2, [wx, wz] = aMundo(x, z, rot, sx * (abierto / 2 + lw / 2), d / 2); COLISION.push({ x: wx, z: wz, w: lw / 2 + .25, d: .3, c, s }); } }
    else { const [wx, wz] = aMundo(x, z, rot, (ax + bx) / 2, (az + bz) / 2), hz = li % 2 === 0; COLISION.push({ x: wx, z: wz, w: hz ? w / 2 + .25 : .3, d: hz ? .3 : d / 2 + .25, c, s }); }
  });
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); escena.add(g); return g;
}
const sitioCasa = (x, z, w, d, rot, sep = 11) => {
  for (const [lx, lz] of [[0, 0], [-w / 2 - 1, -d / 2 - 1], [w / 2 + 1, -d / 2 - 1], [-w / 2 - 1, d / 2 + 3], [w / 2 + 1, d / 2 + 3], [0, d / 2 + 3]]) { const [wx, wz] = aMundo(x, z, rot, lx, lz); if (enCamino(wx, wz) > .02 || PROF[Math.round((wz + MITAD) / CELDA) * N + Math.round((wx + MITAD) / CELDA)] > -1.2) return false; }
  if (!libreDeVia(x, z, w + 2, d + 5, rot, 1)) return false;
  return !COLISION.some(q => Math.hypot(q.x - x, q.z - z) < sep) && !CASAS.some(q => Math.hypot(q.x - x, q.z - z) < sep + 2);
};
/* ───────────── el pueblo ───────────── */
const TIENDAS = [];
{
  const P = PUEBLO, y0 = P.y;
  // plaza y pileta
  const plg = new THREE.CircleGeometry(30, 40), pluv = plg.attributes.uv; for (let i = 0; i < pluv.count; i++) pluv.setXY(i, pluv.getX(i) * 12, pluv.getY(i) * 12); const plaza = new THREE.Mesh(plg, matTex(TX.empedrado)); plaza.rotation.x = -Math.PI / 2; plaza.position.set(P.x, y0 + .06, P.z); plaza.receiveShadow = true; escena.add(plaza);
  const pil = new THREE.Group(), col = cil(.5, .7, 2.6, 0xd8d2c4, 8), aguaP = cil(2.6, 2.6, .1, 0x5d8fa6, 16); col.position.y = 1.3; aguaP.position.y = .45; pil.add(cil(3, 3.2, .8, 0xd8d2c4, 16), col, aguaP);
  pil.position.set(P.x, y0, P.z); escena.add(pil); solido(P.x, P.z, 6.4, 6.4);
  // iglesia
  const ig = new THREE.Group(), nave = cajaT(14, 9, 22, TX.cal); nave.position.y = 4.5; const techo = techo2(22, 14, TX.teja, 0xffffff, 4); techo.rotation.y = Math.PI / 2; techo.position.y = 9;
  const torre = cajaT(5, 17, 5, TX.cal); torre.position.set(0, 8.5, 12); const cup = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4, 4), mat(0x8a3b2a)); cup.position.set(0, 19, 12); cup.rotation.y = Math.PI / 4;
  const cruz = caja(.3, 2, .3, 0x333333); cruz.position.set(0, 22, 12); const cruz2 = caja(1.2, .3, .3, 0x333333); cruz2.position.set(0, 22.5, 12);
  const puerta = cajaT(3, 5, .3, TX.madera, 0xffffff, 1.5); puerta.position.set(0, 2.5, 14.6); for (const s of [-1, 1]) for (const z of [-5, 3]) { const v = ventana(); v.scale.set(.9, 1.8, 1); v.rotation.y = s * Math.PI / 2; v.position.set(s * 7.02, 5, z); ig.add(v); }
  ig.add(nave, techo, torre, cup, cruz, cruz2, puerta); ig.traverse(o => o.castShadow = true); ig.position.set(P.x, y0, P.z - 58); escena.add(ig); solido(P.x, P.z - 58, 15, 24); solido(P.x, P.z - 46, 5, 5);
  // tiendas alrededor de la plaza
  const DEF = [
    { id: 'queseria', nombre: GENERADO ? 'Quesería La Loma' : 'Quesería La Laguna', ang: -.9, color: 0xe9dfc7 },
    { id: 'panaderia', nombre: 'Panadería San Lorenzo', ang: -.3, color: 0xe7c99b },
    { id: 'cafeteria', nombre: 'Cafetería Limphoria', ang: .35, color: 0x1a1a1a, marca: true },
    { id: 'bodega', nombre: 'Bodega Tambo Chico', ang: 2.2, color: 0xd9c3a0 },
    { id: 'frutas', nombre: 'Frutas de Ullma', ang: 2.85, color: 0xe2b679 },
    { id: 'panela', nombre: 'Panela Caracucho', ang: 3.6, color: 0xc89b6a },
  ];
  for (const d of DEF) {
    let r = 44; busca: for (const rr of [44, 50, 57, 64, 72]) for (const k of [0, .07, -.07, .14, -.14, .21, -.21, .28, -.28, .36, -.36, .5, -.5, .7, -.7, .9, -.9, 1.2, -1.2, 1.5, -1.5]) { const an = d.ang + k, x = P.x + Math.sin(an) * rr, z = P.z + Math.cos(an) * rr; if (libreDeVia(x + Math.sin(an) * 1.2, z + Math.cos(an) * 1.2, 12, 11.5, an + Math.PI, 1) && !COLISION.some(q => Math.hypot(q.x - x, q.z - z) < 11)) { d.ang = an; r = rr; break busca; } }
    const x = P.x + Math.sin(d.ang) * r, z = P.z + Math.cos(d.ang) * r, rot = d.ang + Math.PI;
    const g = new THREE.Group(), cuerpo = d.marca ? cajaT(12, 5, 9, TX.madera, 0x4a423c, 3) : cajaT(12, 5, 9, d.ang > 2 ? TX.adobe : TX.cal, d.color); cuerpo.position.y = 2.5;
    const techo = techo2(12, 9, d.marca ? TX.calamina : (d.ang > 2 ? TX.teja : TX.calamina), d.marca ? 0x3a3a3a : 0xffffff); techo.position.y = 5;
    for (const s of [-1, 1]) { const v = ventana(); v.position.set(s * 3.6, 2.4, 4.52); g.add(v); }
    const alero = cajaT(12, .2, 2.4, TX.madera, 0xffffff, 1.5); alero.position.set(0, 4, 5.4); for (const s of [-1, 1]) { const po = cil(.1, .1, 4, 0x6a4a30, 6); po.position.set(s * 5.6, 2, 6.4); g.add(po); }
    const puerta = d.marca ? cajaT(2.4, 3.4, .2, TX.madera, 0xe8bc68, 1.5) : cajaT(2.4, 3.4, .2, TX.madera, 0xffffff, 1.5); puerta.position.set(0, 1.7, 4.55);
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: cartel(d.nombre, 768, 136, d.marca ? '#0d0d0d' : '#2c4a2a', d.marca ? '#d9b46a' : '#f4f4f2') })); letrero.position.set(0, 4.82, 6.63); // sobre el filo del alero, a la vista desde la plaza
    if (d.marca) { for (const y of [.12, 4.86]) { const f = cajaT(12.08, .1, 9.08, TX.madera, 0xd9b46a, 3); f.position.y = y; g.add(f); } for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = cajaT(.2, 5, .2, TX.madera, 0x2e2824, 1); f.position.set(sx * 6, 2.5, sz * 4.5); g.add(f); } for (const s of [-1, 1]) { const v = ventana(); v.scale.set(1.5, 1.5, 1); v.rotation.y = s * Math.PI / 2; v.position.set(s * 6.02, 2.5, 0); g.add(v); } }
    else { const zo = cajaT(12.16, .7, 9.16, F.piedra, 0xb8b0a0, 2); zo.position.y = .34; g.add(zo); for (const s of [-1, 1]) { const v = ventana(); v.rotation.y = s * Math.PI / 2; v.position.set(s * 6.02, 2.4, .5); g.add(v); } }
    g.add(cuerpo, techo, alero, puerta, letrero); g.traverse(o => o.castShadow = true);
    g.position.set(x, y0, z); g.rotation.y = rot; escena.add(g); solido(x, z, 12, 9, rot);
    TIENDAS.push({ ...d, pos: new THREE.Vector3(x + Math.sin(rot) * 6.5, y0, z + Math.cos(rot) * 6.5) });
  }
  // casas de adobe con calamina o teja (se puede entrar a todas)
  for (let i = 0, k = 0; i < 26 && k < 600; k++) {
    const a = azar() * 6.28, r = 85 + azar() * 125, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (Math.hypot(x - P.x, z - (P.z - 58)) < 25) continue;
    const w = 7 + azar() * 3, d = 6 + azar() * 2.5, h = 3.1 + azar() * .9, rot = Math.atan2(P.x - x, P.z - z) + (azar() - .5) * .3;
    if (pendiente(x, z) > .45 || !sitioCasa(x, z, w, d, rot)) continue;
    casaHabitable({ x, z, w, d, h, rot, texMuro: i % 4 === 3 ? TX.cal : TX.adobe, color: [0xffffff, 0xe8d8c0, 0xf2e2c8, 0xffffff][i % 4], texTecho: azar() < .5 ? TX.calamina : TX.teja, alto: 1 + azar() * .6, pueblo: true }); i++;
  }
  // secadero de café (tendal con granos al sol)
  let sx = P.x + 95, sz = P.z + 30; for (let k = 0; k < 24 && !libreDeVia(sx, sz, 24, 14, 0, 1); k++) { const an = .3 + k * .26; sx = P.x + Math.cos(an) * (95 + k * 3); sz = P.z + Math.sin(an) * (95 + k * 3); }
  const sec = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), mat(0x8d8a84)); sec.rotation.x = -Math.PI / 2; ponerEn(sec, sx, sz, .1);
  const granos = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 4, 3), mat(0x7a2a1c), 1400), m4 = new THREE.Matrix4();
  for (let i = 0; i < 1400; i++) { m4.makeTranslation(sx - 11 + azar() * 22, altura(sx, sz) + .16, sz - 6 + azar() * 12); granos.setMatrixAt(i, m4); } escena.add(granos);
  // postes de luz amarilla
  window.LUCES = [];
  for (let k = 0; k < 8; k++) { let a = k / 8 * 6.28; for (const d of [0, .06, -.06, .12, -.12, .2, -.2]) if (libreDeVia(P.x + Math.sin(a + d) * 33, P.z + Math.cos(a + d) * 33, .5, .5, 0, 1)) { a += d; break; } if (!libreDeVia(P.x + Math.sin(a) * 33, P.z + Math.cos(a) * 33, .5, .5, 0, 1)) continue; const x = P.x + Math.sin(a) * 33, z = P.z + Math.cos(a) * 33, g = new THREE.Group(), po = cil(.1, .12, 5, 0x333333); po.position.y = 2.5; const fo = new THREE.Mesh(new THREE.SphereGeometry(.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0x332a10 })); fo.position.y = 5.1; g.add(po, fo); ponerEn(g, x, z); LUCES.push(fo); }
  // cruz en la cumbre (mirador)
  const cz = new THREE.Group(), c1 = caja(.5, 6, .5, 0xeeeeee); c1.position.y = 3; const c2 = caja(3, .5, .5, 0xeeeeee); c2.position.y = 4.5; cz.add(c1, c2); ponerEn(cz, CUMBRE.x, CUMBRE.z);
}

/* ───────────── caseríos reales: casas de adobe, capilla, postes de luz y letrero ───────────── */
const HALOS = []; // puntos de luz cálida que se ven de lejos por la noche
for (const c of CASERIOS) {
  const n = c.tipo === 'village' ? 14 : 7; let hechas = 0;
  if (c.tipo === 'village') { // capilla en el centro
    const g = new THREE.Group(), nave = cajaT(8, 6, 13, TX.cal, 0xffffff); nave.position.y = 3; const te = techo2(8, 13, TX.teja, 0xffffff, 2.2); te.rotation.y = Math.PI / 2; te.position.y = 6;
    const to = cajaT(3, 10, 3, TX.cal, 0xffffff); to.position.set(0, 5, 7); const cu = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 4), mat(0x8a3b2a)); cu.position.set(0, 11.3, 7); cu.rotation.y = Math.PI / 4;
    const cr = caja(.2, 1.4, .2, 0x333333); cr.position.set(0, 13.2, 7); const pu = cajaT(2, 3.4, .2, TX.madera, 0xffffff, 1.5); pu.position.set(0, 1.7, 6.6);
    g.add(nave, te, to, cu, cr, pu); g.traverse(o => o.castShadow = true); ponerEn(g, c.x, c.z, -.3); solido(c.x, c.z, 8, 13); HALOS.push([c.x, altura(c.x, c.z) + 9, c.z + 7]); }
  for (let k = 0; k < 160 && hechas < n; k++) {
    const a = azar() * 6.28, r = 14 + azar() * c.r, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
    const w = 6 + azar() * 3, d = 5 + azar() * 2.5, h = 2.9 + azar() * .8, rot = Math.atan2(c.x - x, c.z - z) + (azar() - .5) * .6;
    if (pendiente(x, z) > .42 || !sitioCasa(x, z, w, d, rot)) continue;
    const i = hechas++, casa = casaHabitable({ x, z, w, d, h, rot, texMuro: i % 3 === 2 ? TX.cal : TX.adobe, color: [0xffffff, 0xe8d8c0, 0xf2e2c8][i % 3], texTecho: azar() < .55 ? TX.calamina : TX.teja, alto: 1 + azar() * .5 });
    if (i % 2 === 0) HALOS.push([x + Math.sin(rot) * (d / 2 + .6), casa.piso + h * .55, z + Math.cos(rot) * (d / 2 + .6)]);
  }
  for (let k = 0; k < (c.tipo === 'village' ? 5 : 2); k++) { // postes de luz
    let a = k / 5 * 6.28 + .4; for (const d of [0, .1, -.1, .2, -.2, .3, -.3, .45, -.45]) if (libreDeVia(c.x + Math.sin(a + d) * 22, c.z + Math.cos(a + d) * 22, .5, .5, 0, 1)) { a += d; break; } if (!libreDeVia(c.x + Math.sin(a) * 22, c.z + Math.cos(a) * 22, .5, .5, 0, 1)) continue; const x = c.x + Math.sin(a) * 22, z = c.z + Math.cos(a) * 22, g = new THREE.Group(), po = cil(.08, .1, 4.5, 0x333333); po.position.y = 2.25;
    const fo = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0x332a10 })); fo.position.y = 4.6; g.add(po, fo); ponerEn(g, x, z); LUCES.push(fo); HALOS.push([x, altura(x, z) + 4.6, z]); }
}
{ // el pueblo principal también brilla de noche
  for (const l of LUCES) { l.updateMatrixWorld(true); const p = new THREE.Vector3(); l.getWorldPosition(p); if (Math.hypot(p.x - PUEBLO.x, p.z - PUEBLO.z) < 300) HALOS.push([p.x, p.y, p.z]); }
  for (const t of TIENDAS) HALOS.push([t.pos.x, t.pos.y + 3, t.pos.z]);
}
// halos: una sola llamada de dibujo; de noche cada casa y poste se ve como una luz cálida, también desde la avioneta
const HALO = (() => {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(HALOS.flat(), 3));
  const U = { uNoche: { value: 0 }, uEsc: { value: innerHeight } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `uniform float uEsc, uNoche; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z;
      gl_PointSize = clamp(uEsc * 14. / d, 6., 180.); vA = uNoche * (1. - smoothstep(4500., 7000., d)); }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = (exp(-r * r * 5.) * .9 + exp(-r * 18.) * .6) * vA; if (a < .01) discard; gl_FragColor = vec4(vec3(1., .74, .38) * a * 1.6, a); }` });
  const p = new THREE.Points(geo, m); p.frustumCulled = false; p.renderOrder = 5; escena.add(p); return { p, U };
})();
addEventListener('resize', () => HALO.U.uEsc.value = innerHeight);

/* ───────────── personas (vestimenta de la sierra de Huancabamba) ─────────────
   Proporciones reales (1,55 a 1,70 m), formas redondeadas y tejidos andinos hechos a mano en el lienzo:
   poncho con listas de colores, pollera con cintas y grecas, manta (lliclla) con rombos, sombrero de paja de ala ancha y trenzas.
   Sin azar() extra: cada persona sigue usando un solo número de la semilla, así el mundo no se mueve. */
const PIEL = [0xa8714c, 0x96613e, 0xb67d56, 0x8a5a3a];
const matS = (c, o = {}) => mat(c, { flatShading: false, ...o }); // superficie suave (no se ve en cuadritos)
const mallaDe = (geo, m) => new THREE.Mesh(geo, typeof m === 'number' ? matS(m) : m);
const capsula = (r, l, m, s = 10) => mallaDe(new THREE.CapsuleGeometry(r, Math.max(.001, l), 4, s), m);
const bola = (r, m, s = 12) => mallaDe(new THREE.SphereGeometry(r, s, Math.max(6, Math.round(s * .7))), m);
const tubo = (r1, r2, h, m, s = 10) => mallaDe(new THREE.CylinderGeometry(r1, r2, h, s), m);
const torno = (pts, m, s = 18) => mallaDe(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s), m);
const hexCol = c => '#' + new THREE.Color(c).getHexString();
const TELAS = {};
function tela(tipo, base, adorno = 0xd9b46a) { // textura de tejido andino (dibujada sin azar)
  const k = tipo + '_' + base + '_' + adorno; if (TELAS[k]) return TELAS[k];
  const B = hexCol(base), A = hexCol(adorno), CL = ['#f2efe8', A, '#b3262a', '#2a7a4a', '#1f4f9a', '#e8a52a'];
  const t = lienzo(128, 128, (g, w, h) => {
    g.fillStyle = B; g.fillRect(0, 0, w, h);
    if (tipo === 'poncho') { // listas verticales: el poncho cae con ellas de los hombros al ruedo
      for (const x0 of [6, 49, 92]) for (const [dx, an, c] of [[0, 3, 1], [5, 2, 0], [9, 4, 2], [15, 2, 0], [19, 3, 1], [24, 2, 3]]) { g.fillStyle = CL[c]; g.fillRect(x0 + dx, 0, an, h); }
      g.fillStyle = 'rgba(0,0,0,.1)'; for (let y = 0; y < h; y += 2) g.fillRect(0, y, w, 1);
      g.fillStyle = CL[1]; g.fillRect(0, h - 6, w, 3); // ribete del ruedo
    } else if (tipo === 'pollera') { // pliegues y cintas cerca del ruedo
      g.fillStyle = 'rgba(0,0,0,.09)'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 3, h);
      const y0 = h * .7; g.fillStyle = A; g.fillRect(0, y0, w, 9); g.fillStyle = '#f2efe8'; g.fillRect(0, y0 + 12, w, 3); g.fillStyle = CL[2]; g.fillRect(0, y0 + 18, w, 5);
      g.fillStyle = A; for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, y0 + 32); g.lineTo(x + 4, y0 + 26); g.lineTo(x + 8, y0 + 32); g.fill(); }
    } else if (tipo === 'manta') { // franjas con rombos (lliclla, chullo, alforja)
      for (let y = 0; y < h; y += 32) { g.fillStyle = A; g.fillRect(0, y + 10, w, 12); g.fillStyle = B; for (let x = 0; x < w; x += 12) { g.beginPath(); g.moveTo(x + 6, y + 11); g.lineTo(x + 11, y + 16); g.lineTo(x + 6, y + 21); g.lineTo(x + 1, y + 16); g.fill(); }
        g.fillStyle = '#f2efe8'; g.fillRect(0, y + 6, w, 2); g.fillRect(0, y + 24, w, 2); g.fillStyle = CL[2]; g.fillRect(0, y + 28, w, 2); }
    } else if (tipo === 'paja') { // paja toquilla tejida
      g.fillStyle = 'rgba(110,80,35,.22)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 5) g.fillRect(x, 0, 1, h);
    } else if (tipo === 'lana') { // vellón de oveja
      g.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * 4; x < w; x += 8) { g.beginPath(); g.arc(x, y, 3.5, 0, 6.3); g.fill(); }
    }
  });
  const m = matTela({ map: t, side: THREE.DoubleSide }); m.userData.tinte = new THREE.Color(base); if (m.userData.par) m.userData.par.userData.tinte = m.userData.tinte; return TELAS[k] = m;
}
// Escultura: `esculpir` funde estas piezas de arcilla en una sola piel con huesos (graficos/escultura.js).
const DET = Q.graf.detalle; // detalle de los modelos según la calidad con que se cargó
const en = (o, x, y, z, sx = 1, sy = sx, sz = sx, u) => { o.position.set(x, y, z); o.scale.set(sx, sy, sz); if (u) Object.assign(o.userData, u); return o; };
let personaN = 0;
function persona({ mujer = false, poncho = 0x8a2a24, falda = 0x3a6aa8, saco = false, sombrero = true, adorno, pielFija, pantalon, mangaFija, peloFijo, crudo = false } = {}) {
  const g = new THREE.Group(), pielAzar = PIEL[Math.floor(azar() * PIEL.length)], piel = pielFija ?? pielAzar, n = personaN++; // azar() se llama siempre: el mundo no se mueve
  const pelo = peloFijo ?? 0x17110d, cad = mujer ? .76 : .82, hom = mujer ? 1.3 : 1.38, cab = mujer ? 1.46 : 1.55, a = mujer ? .9 : 1; // a: grosor del cuerpo
  const orn = adorno ?? [0xd9b46a, 0xf2efe8, 0xe8a52a, 0x2a7a4a, 0xd84a7a][n % 5], colP = pantalon ?? (mujer ? 0x2a2522 : [0x2b2b33, 0x3a3328, 0x24262e][n % 3]), cuero = 0x3a2a1e, P = { pelo: .5 };
  const pecho = hueso('pecho', 0, cad + .12, 0), cabeza = hueso('cabeza', 0, hom + .05 - cad - .12, 0); pecho.add(cabeza); g.add(pecho); cabeza.userData.k = .03; pecho.userData.k = .12; pecho.userData.alcance = .4;
  // piernas: giran desde la cadera y se doblan en la rodilla
  const piernas = [-1, 1].map(s => { const L = cad - .05, p = hueso(s < 0 ? 'piernaI' : 'piernaD', s * (mujer ? .075 : .09), cad, 0), ro = hueso('rodilla', 0, -L * .5, 0); p.add(ro);
    p.add(en(tubo(.078 * a, .056 * a, L * .5, colP), 0, -L * .25, 0), en(bola(.056 * a, colP), 0, -L * .5, .008)); // muslo y rodilla
    ro.add(en(tubo(.054 * a, .038 * a, L * .42, colP), 0, -L * .22, 0), en(bola(.05 * a, colP), 0, -L * .15, -.018, .9, 1.7, .9), // canilla y pantorrilla
      en(bola(.045, cuero), 0, -L * .5 + .035, .05, .92, .62, 2.1, P), en(bola(.036, cuero), 0, -L * .5 + .05, -.012, 1, 1, 1, P), en(tubo(.036 * a, .034, .05, piel), 0, -L * .5 + .08, 0, 1, 1, 1, P));
    if (DET) for (let k = 0; k < 4; k++) ro.add(en(bola(.013, piel, 6), (k - 1.5) * .019, -L * .5 + .036, .132 - Math.abs(k - 1.2) * .007, 1, .8, 1.2, { dura: true, fino: true }));
    p.userData.base = p.position.clone(); p.userData.k = .07; p.userData.alcance = .2; articular(p, ro, 'x', { sentado: 1.3 }); g.add(p); return p; });
  // brazos: giran desde el hombro y se doblan en el codo
  const manga = mangaFija ?? mujer ? [0xf2efe8, 0xd84a7a, 0x4a9ad8, 0xe8c23a, 0x7ac25a][n % 5] : 0xefe9dc, colM = mangaFija ?? manga;
  const brazos = [-1, 1].map(s => { const b = hueso(s < 0 ? 'brazoI' : 'brazoD', s * (mujer ? .145 : .165), hom - .05 - cad - .12, 0), co = hueso('codo', 0, -.28, 0); b.add(co);
    b.add(en(bola(.062 * a, colM), 0, -.02, 0), en(tubo(.052 * a, .042 * a, .28, colM), 0, -.14, 0), en(bola(.043 * a, colM), 0, -.27, 0));
    co.add(en(tubo(.044 * a, .032 * a, .24, colM), 0, -.12, 0), en(tubo(.028, .026, .05, piel), 0, -.25, 0, 1, 1, 1, P), en(bola(.034, piel), 0, -.295, .004, .62, 1.15, 1.05, P));
    if (DET) { for (let k = 0; k < 4; k++) { const d = en(capsula(.0088, .036, piel, 5), -s * .002, -.345 + Math.abs(k - 1.4) * .006, (k - 1.5) * .0185, 1, 1, 1, { dura: true, fino: true }); d.rotation.z = -s * .22; co.add(d); } const pu = en(capsula(.0098, .03, piel, 5), -s * .012, -.3, .042, 1, 1, 1, { dura: true, fino: true }); pu.rotation.set(-.6, 0, 0); co.add(pu); }
    else co.add(en(bola(.026, piel), 0, -.335, .004, .5, 1.1, 1.1, P));
    pecho.add(b); b.userData.k = .05; b.userData.alcance = .17; articular(b, co, 'x', { reposo: -.16, sigue: .55, umbral: .7 }); return b; });
  const enP = (o, x, y, z, ...e) => { pecho.add(en(o, x, y - cad - .12, z, ...e)); return o; }, enC = (o, x, y, z, ...e) => { cabeza.add(en(o, x, y + cab - hom - .05, z, ...e)); return o; };
  // cadera y torso
  g.add(en(bola(.135 * a, colP), 0, cad + .02, 0, mujer ? 1.12 : 1, .8, .78)); enP(en(capsula(.12 * a, .14, colM), 0, 0, 0), 0, cad + .24, 0, 1, 1, .74); enP(bola(.155 * a, colM), 0, hom - .13, .004, 1.08, 1, .74); for (const s of [-1, 1]) enP(bola(.07 * a, colM), s * .1, hom - .05, 0, 1.2, .9, .9);
  // cuello, cabeza y cara
  { const cu = en(tubo(.044 * a, .054 * a, .14, piel), 0, hom + .045 - cad - .12, -.006, 1, 1, 1, P); cu.rotation.x = .08; pecho.add(cu); }
  if (!crudo) {
    enC(bola(.1, piel, 16), 0, .022, 0, .98, 1.06, 1.1, P); enC(bola(.074, piel), 0, -.045, .026, .98, 1, 1, P); enC(bola(.03, piel), 0, -.1, .068, 1.15, .85, 1, P); // cráneo, mandíbula y mentón
    for (const s of [-1, 1]) { enC(bola(.034, piel), s * .05, -.018, .068, 1, .85, .9, P); enC(bola(.02, piel), s * .04, .021, .118, 1.25, .85, .7, { ...P, resta: true }); // pómulos y cuencas de los ojos
      enC(bola(.026, piel, 8), s * .1, .0, -.004, .42, 1.15, .8, { ...P, k: .4 }); const ce = enC(capsula(.0062, .036, pelo, 6), s * .04, .05, .104, 1, 1, .8, { pelo: 1, k: .3 }); ce.rotation.set(0, s * .35, Math.PI / 2 - s * .12);
      enC(bola(.0185, 0xf3efe6, 12), s * .038, .02, .0915, 1.05, .8, .8, { dura: true, brillo: true }); enC(bola(.0092, 0x1c0f08, 10), s * .0365, .0195, .1025, 1, 1, .6, { dura: true, brillo: true }); enC(bola(.0022, 0xffffff, 5), s * .034 + .003, .0235, .1085, 1, 1, 1, { dura: true, brillo: true });
      const pa = enC(new THREE.Mesh(new THREE.SphereGeometry(.0192, 12, 5, 0, Math.PI * 2, 0, Math.PI * .5), matS(piel)), s * .038, .021, .0905, 1.05, .86, .84, { dura: true }); pa.rotation.x = -.28; } // párpado
    { const pu = enC(capsula(.0115, .03, piel, 8), 0, .012, .108, .9, 1, 1, { ...P, k: 1.2 }); pu.rotation.x = -.42; } enC(bola(.0165, piel), 0, -.018, .124, 1.05, .8, .95, { ...P, k: .9 }); for (const s of [-1, 1]) enC(bola(.0095, piel), s * .0125, -.021, .114, 1, .85, 1.1, { ...P, k: .9 });
    const labio = new THREE.Color(piel).multiply(new THREE.Color(.74, .4, .38)).getHex(); for (const [y, r] of [[-.05, .0072], [-.0605, .0085]]) { const l = enC(capsula(r, .034, labio, 6), 0, y, DET ? .1035 : .098, 1, 1, .9, { ...P, k: .3 }); l.rotation.z = Math.PI / 2; }
    enC(bola(.112, pelo, 16), 0, .04, -.024, 1.02, 1.08, 1.08, { pelo: 1, k: .1 }); enC(bola(.05, pelo), 0, .092, .066, 1.75, .56, .72, { pelo: 1, k: .2 }); for (const s of [-1, 1]) enC(bola(.024, pelo), s * .093, mujer ? .02 : .008, .022, .5, 1.7, .9, { pelo: 1, k: .3 }); // cabello, flequillo y patillas
  }
  if (mujer) { // blusa, pollera con cintas, manta prendida con tupu y dos trenzas con cintas
    const pollera = pano([[.41, 0], [.395, .06], [.34, .24], [.26, .44], [.175, .58], [.14, .63]], tela('pollera', falda, orn), { pliegues: 13, hondo: .085, detalle: DET, pesos: (x, y, z, h) => { const l = suave01(h) * .5, d = clamp(x * 5 + .5, 0, 1); return { raiz: 1 - l, piernaI: l * (1 - d), piernaD: l * d }; } }); pollera.scale.z = .88; pollera.position.y = cad - .5;
    const manta = pano([[.275, -.33], [.268, -.27], [.24, -.1], [.2, -.005], [.12, .062], [.066, .094]], tela('manta', poncho, orn), { pliegues: 7, hondo: .07, detalle: DET, picos: .05, pesos: pesosHombro }); manta.scale.z = .8; manta.position.y = hom; g.add(pollera, manta);
    enP(bola(.02, 0xd9b46a, 8), 0, hom - .07, .19, 1, 1, .5, { dura: true, brillo: true });
    for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) enC(bola(.024 - k * .0016, pelo, 8), s * (.068 + k * .003), -.07 - k * .062, -.055 + k * .012 + k * k * .0016, 1, 1.5, 1, { pelo: 1, k: .3 }); enC(bola(.024, orn, 8), s * .084, -.455, .048, 1, 1, 1, { pelo: 1, k: 0 }); }
    if (saco) { const q = bola(.2, tela('manta', [0x8a2a24, 0x2a4a7a, 0x6a1a3a][n % 3], 0xe8a52a), 18); enP(q, 0, hom - .2, -.22, 1.05, .9, .6); } // q'epi a la espalda
  } else { // poncho de lana con listas
    const pon = pano([[.365, -.5], [.358, -.44], [.315, -.27], [.262, -.1], [.222, -.005], [.13, .064], [.066, .096]], tela('poncho', poncho, orn), { pliegues: 8, hondo: .095, detalle: DET, picos: .07, pesos: pesosHombro }); pon.scale.z = .76; pon.position.y = hom; g.add(pon);
    if (saco) { enP(bola(.17, 0xb59a6a), 0, hom - .27, -.28, 1, 1.35, .7, { suelta: true }); const am = enP(tubo(.012, .012, .5, 0x6a5030, 5), .1, hom - .05, -.1, 1, 1, 1, { suelta: true }); am.rotation.x = .5; } // costal de café
    else if (n % 3 === 1 && !crudo) enP(bola(.12, tela('manta', 0x8a2a24, orn), 16), .29, cad + .12, .05, .9, 1.1, .45); // alforja tejida al costado
  }
  if (sombrero) { // sombrero de paja de ala ancha (el de las mujeres, de copa más alta y con cinta de color)
    const s = enC(torno([[.3, -.016], [.292, .002], [.25, -.004], [.2, .004], [.13, .016], [.112, .03], [.106, .06], [.102, .1], [.094, .124], [.07, .13], [.03, .118], [0, .115]], tela('paja', mujer ? 0xece2c4 : 0xd8c08a), 28), 0, .085, 0, mujer ? .88 : 1, mujer ? 1.3 : 1, mujer ? .88 : 1); s.rotation.x = -.06;
    enC(tubo(.111, .115, .03, mujer ? orn : 0x1a1a1a, 20), 0, .085 + (mujer ? .058 : .042), 0, mujer ? .88 : 1, 1, mujer ? .88 : 1, { suelta: true }).material = mat(mujer ? orn : 0x1a1a1a, { flatShading: false });
  }
  g.userData.piernas = piernas; g.userData.brazos = brazos; g.userData.cab = cab; g.userData.cabeza = cabeza; g.userData.pecho = pecho;
  const terminar = (clave, op = {}) => { esculpir(g, { clave, celda: [.034, .027, .023][DET], zonas: [['y', hom + .05, 1, [.5, .46, .44][DET]]], pelo: 1, contra: .04, vetas: .07, ...op }); const paja = TELAS['paja_' + (mujer ? 0xece2c4 : 0xd8c08a) + '_' + 0xd9b46a]; g.traverse(o => { if (o.isMesh) o.castShadow = o.material !== paja && o.material !== paja?.userData.par; }); return g; }; // el ala no oscurece la cara
  if (crudo) { g.userData.terminar = terminar; g.userData.enC = enC; g.userData.enP = enP; return g; }
  return terminar('persona' + (mujer ? 'M' : 'H'), { lejos: .058 });
}
function suave01(t) { return t * t * (3 - 2 * t); }
function pesosHombro(x, y, z, h) { const b = .42 * clamp((Math.abs(x) - .1) * 6, 0, 1) * suave01(h); return { pecho: 1 - b, [x < 0 ? 'brazoI' : 'brazoD']: b }; }
const animarPasos = (o, t, vel) => { const [a, b] = o.userData.piernas, [c, d] = o.userData.brazos, s = Math.sin(t * 9) * Math.min(vel, 1) * .5; a.rotation.x = s; b.rotation.x = -s; c.rotation.x = -s * .8; d.rotation.x = s * .8;
  const p = o.userData.pecho, q = o.userData.cabeza, re = Math.sin(t * 1.7 + o.id) * .012; if (p) { p.rotation.set(re + Math.min(vel, 1) * .05, s * .22, Math.sin(t * 9) * Math.min(vel, 1) * .02); q.rotation.set(-re - Math.min(vel, 1) * .04, -s * .2 + Math.sin(t * .37 + o.id) * .16 * (1 - Math.min(vel, 1)), 0); } }; // el pecho gira contra las piernas, respira y la cabeza mira alrededor

/* ───────────── economía ───────────── */
const ITEMS = {
  cafe: { n: 'Café Limphoria', u: 'kg', i: '☕', p: 22, kg: 1 }, queso_f: { n: 'Queso fresco', u: 'u', i: '🧀', p: 8, kg: .5 }, queso_m: { n: 'Queso mantecoso', u: 'u', i: '🧈', p: 12, kg: .5 },
  quesillo: { n: 'Quesillo', u: 'u', i: '🥛', p: 6, kg: .4 }, pan: { n: 'Pan de piso (6)', u: 'bolsa', i: '🍞', p: 3, kg: .4 }, bizcocho: { n: 'Bizcochos', u: 'bolsa', i: '🥐', p: 4, kg: .3 },
  gaseosa: { n: 'Gaseosa', u: 'u', i: '🥤', p: 3, kg: .6 }, velas: { n: 'Velas', u: 'paq', i: '🕯️', p: 2, kg: .2 }, arroz: { n: 'Arroz', u: 'kg', i: '🍚', p: 4, kg: 1 },
  platano: { n: 'Plátano', u: 'mano', i: '🍌', p: 2, kg: 1 }, naranja: { n: 'Naranjas', u: 'docena', i: '🍊', p: 4, kg: 2 }, chirimoya: { n: 'Chirimoya', u: 'u', i: '🍈', p: 4, kg: .6 },
  panela: { n: 'Panela', u: 'atado', i: '🟫', p: 5, kg: 1 }, rompope: { n: 'Rompope de Canchaque', u: 'botella', i: '🍶', p: 15, kg: 1 }, taza: { n: 'Taza de café Limphoria', u: 'u', i: '☕', p: 4, kg: 0 },
};
const LUGAR_TIENDA = {
  queseria: { oficio: 'Quesería', vende: ['queso_f', 'queso_m', 'quesillo'], compra: ['cafe', 'panela'], trueque: [['cafe', 1, 'queso_m', 2]], dialogo: ['Buenos días, joven. El mantecoso está recién hechito.', '¿Va a llevar quesito? De aquí no hay otro igual.'], humor: .7 },
  panaderia: { oficio: 'Panadería', vende: ['pan', 'bizcocho'], compra: ['panela'], trueque: [['panela', 1, 'pan', 2]], dialogo: ['El pan de piso sale calientito a las seis, ¿ya probó?', 'Pase nomás, con confianza.'], humor: .8 },
  cafeteria: { oficio: 'Cafetería Limphoria', vende: ['taza', 'cafe'], compra: ['cafe'], trueque: [], dialogo: ['Bienvenido a Limphoria. Del descanso profundo a la energía que transforma la rutina.', 'Este café nace aquicito, en las laderas de ' + TERRITORIO + '.'], humor: .9 },
  bodega: { oficio: 'Bodega', vende: ['gaseosa', 'velas', 'arroz'], compra: ['cafe', 'naranja'], trueque: [['cafe', 1, 'arroz', 5]], dialogo: ['¿Qué le falta, caserito?', 'Hay velas pa la fiesta del Carmen, no se olvide.'], humor: .5 },
  frutas: { oficio: 'Puesto de frutas', vende: ['platano', 'naranja', 'chirimoya'], compra: ['cafe', 'pan'], trueque: [['pan', 4, 'naranja', 3]], dialogo: ['Chirimoya bien dulcecita, de la bajada del río.', 'Las naranjas de Ullma son las mejores, oiga.'], humor: .6 },
  panela: { oficio: 'Puesto de panela', vende: ['panela', 'rompope'], compra: ['cafe', 'queso_f'], trueque: [['cafe', 1, 'panela', 3], ['queso_f', 1, 'panela', 1]], dialogo: ['La panela es del trapiche de mi compadre, puro jugo de caña.', '¿Me cambia su cafecito por panela? Le hago buen trato.'], humor: .6 },
};
const NOMBRES = [['Don Eusebio', 'Arriero', 0], ['Doña Rosa', 'Quesera', 1], ['Don Faustino', 'Caficultor', 0], ['Doña Celinda', 'Vendedora de panela', 1], ['Don Aurelio', 'Caficultor', 0], ['Doña Herminia', 'Tejedora de ponchos', 1], ['Juanito', 'Escolar', 0], ['Don Teodoro', 'Trapichero', 0], ['Doña Nelly', 'Frutera', 1], ['Don Wilmer', 'Mototaxista', 0], ['Doña Fidelia', 'Caficultora', 1], ['Don Segundo', 'Rezador', 0], ['Doña Maruja', 'Comerciante', 1], ['Don Policarpo', 'Ganadero', 0]];
const LINEAS = ['Buenas, buenas. ¿De dónde nos visita?', 'Arriba en la cumbre las nubes se tocan con la mano, dicen.', 'Este año la cosecha ha venido buena, gracias a Dios.', 'En septiembre es la fiesta de la Virgen del Carmen, venga nomás.', 'Cuidado en la bajada al río, que resbala.', 'El café se seca tres días en el tendal, si el sol acompaña.', 'Usted vino en esa avioneta, ¿no? Qué bonito se ha de ver todo de arriba.'];
const COMERCIA = [['cafe', 'panela'], ['queso_f', 'chirimoya'], ['panela', 'platano'], ['cafe', 'queso_f']];

const estadoInicial = () => ({ dinero: 50, inv: { cafe: 2 }, rep: 50, hora: 7.2, modo: 'avion', pos: null, encargos: {}, logros: {}, ganancia: 0, costo: {}, comprado: {}, tycoon: null });
// partida guardada (core/guardado.js): null si es la primera vez que se juega en este celular
const GUARDADO = cargarPartida(estadoInicial);
const E = GUARDADO ? GUARDADO.partida : estadoInicial();
// dónde quedó la avioneta y en qué ibas, para seguir igual al volver (también si cierras el juego volando)
function anotarViaje() { try { if (!jugando) return; const r = q => Math.round(q * 100) / 100, p = avion.position; if (A.rota > 0 && E.modo !== 'avion') { E.viaje = null; return; }
  E.viaje = { av: [r(p.x), r(p.y), r(p.z), r(new THREE.Euler().setFromQuaternion(avion.quaternion, 'YXZ').y)], aire: E.modo === 'avion' && !A.enSuelo, vel: r(A.vel), acel: r(A.acel), en: E.modo === 'avion' ? 'avion' : J.moto ? 'moto' : J.carro ? 'raptor' : 'pie', moto: J.moto ? Math.max(0, MIAS().indexOf(J.moto)) : 0, n: N }; } catch {} }
const viajeSano = v => v && Array.isArray(v.av) && v.av.length === 4 && v.av.every(Number.isFinite) && Math.max(Math.abs(v.av[0]), Math.abs(v.av[2])) < MITAD - 60 ? v : null;
const guardar = () => { anotarViaje(); try { guardarPartida({ partida: E, lugar: lugarActual() }); } catch {} };
// el lugar con nombre más cercano (para "Continuar partida · cerca de …")
function lugarActual() {
  const va = E.modo === 'avion' && viajeSano(E.viaje); if (!va && (E.modo === 'avion' || !E.pos)) return 'tu finca';
  const p = va ? { x: va.av[0], z: va.av[2] } : { x: E.pos[0], z: E.pos[2] };
  const sitios = [['tu finca', FINCA, 300], ['la pista', PISTA, 250], [NOMBRE_PUEBLO, PUEBLO, 450], ['la cumbre', CUMBRE, 350], ...CASERIOS.map(c => [c.nombre, c, 600])];
  let mejor = null, dm = 1e9; for (const [n, q, r] of sitios) { const d = Math.hypot(q.x - p.x, q.z - p.z) / r; if (d < dm) { dm = d; mejor = n; } }
  return dm < 4 ? mejor : TERRITORIO;
}
const agregar = (id, q) => { E.inv[id] = (E.inv[id] || 0) + q; if (E.inv[id] <= 0) delete E.inv[id]; };
const fmt = n => 'S/ ' + n.toFixed(2);
// economía de los pueblos (mundo/economia.js): cada pueblo produce, consume, comercia y acumula riqueza
const ECO = crearEconomia({ ITEMS, lugares: LUGARES });
ECO.usar(E);
// tycoon de haciendas (mundo/tycoon.js): semilla propia, nunca azar(); las haciendas no salen en el mapa hasta descubrirlas
const TY = crearTycoon({ altura, pendiente, distAgua, enCamino, lugares: ECO.lugares, FINCA, PISTA, PUEBLO, ITEMS, MITAD, haciendas: HACIENDAS, gran: GENERADO && 'Gran Hacendado de la sierra' });
let H3D = null, TY_OFF = TY.usar(E, { fechaGuardado: GUARDADO?.fecha });
const MERCADOS = []; // puestos de mercado: { nombre, pos }
const factorPrecio = () => (E.hora >= 6 && E.hora < 10 ? .88 : 1) * (E.rep >= 70 ? .9 : E.rep < 30 ? 1.15 : 1);

const ENCARGOS = [
  { id: 'aterriza', t: 'Aterriza junto al pueblo de ' + NOMBRE_PUEBLO },
  { id: 'finca', t: 'Vuela a tu finca en la cumbre de las nubes y aterriza' },
  { id: 'queso', t: 'Compra queso mantecoso en la quesería' },
  { id: 'trueque', t: 'Cambia café por panela con alguien del pueblo' },
  { id: 'cumbre', t: 'Sube a pie hasta la cruz de la cumbre' },
  { id: 'nubes', t: 'Vuela a través de las nubes de las cumbres' },
  { id: 'flete', t: 'Entrega a tiempo un flete en otro pueblo' },
  { id: 'mercader', t: 'Gana S/ 50 comprando barato en un pueblo y vendiendo caro en otro' },
];
const cumplir = id => { if (E.encargos[id]) return; E.encargos[id] = true; E.rep = clamp(E.rep + 4, 0, 100); toast('Encargo cumplido', ENCARGOS.find(e => e.id === id).t); pintarEncargos(); guardar(); };
const logro = (id, t) => { if (E.logros[id]) return; E.logros[id] = true; setTimeout(() => toast('Logro', t), 1200); guardar(); };
function pintarEncargos() { $('#encargos').innerHTML = '<li class="t">Encargos</li>' + ENCARGOS.map(e => `<li class="${E.encargos[e.id] ? 'hecho' : ''}">${e.t}</li>`).join(''); }
let toastT; function toast(a, b) { const t = $('#toast'); t.innerHTML = `<small>${a}</small><b>${b}</b>`; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200); }

/* NPC del pueblo */
// versión simple de una persona: todo el cuerpo en una sola malla con colores por vértice (1 llamada en vez de ~8)
const MAT_SIMPLE = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
function simplificar(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), geos = [];
  g.traverse(o => { if (!o.isMesh) return; const G = o.userData.lejos || o.geometry, q = (G.index ? G.toNonIndexed() : G.clone()); q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal' && !(o.userData.lejos && n === 'color')) q.deleteAttribute(n);
    if (o.userData.lejos) { const a = q.attributes.color, k = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { k[i * 3] = a.getX(i); k[i * 3 + 1] = a.getY(i); k[i * 3 + 2] = a.getZ(i); } q.setAttribute('color', new THREE.BufferAttribute(k, 3)); geos.push(q); return; }
    const c = o.material.userData?.tinte || o.material.color || new THREE.Color(1, 1, 1), col = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; } q.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(q); });
  const m = new THREE.Mesh(mergeGeometries(geos), MAT_SIMPLE); geos.forEach(q => q.dispose()); m.visible = false; m.castShadow = true; g.add(m); g.userData.simple = m;
}
const NPCS = NOMBRES.map(([nombre, oficio, mujer], i) => {
  const o = persona({ mujer: !!mujer, poncho: [0x8a2a24, 0x5a2a1a, 0x7a3a2a, 0x3a3a5a, 0x6a1a1a][i % 5], falda: [0x2f6db0, 0xb02f5a, 0x2fa06a, 0xd08a2a][i % 4], saco: oficio.startsWith('Caficult') });
  const a = azar() * 6.28, r = 10 + azar() * 70, casa = new THREE.Vector3(PUEBLO.x + Math.sin(a) * r, 0, PUEBLO.z + Math.cos(a) * r);
  ponerEn(o, casa.x, casa.z); simplificar(o);
  const etiqueta = new THREE.Sprite(new THREE.SpriteMaterial({ map: cartel(nombre, 512, 96, 'rgba(10,10,10,0.6)'), depthTest: false })); etiqueta.scale.set(3.2, .6, 1); etiqueta.position.y = 2.15; etiqueta.visible = false; o.add(etiqueta);
  const com = i % 3 === 0 ? COMERCIA[(i / 3) % COMERCIA.length] : null;
  return { o, nombre, oficio, casa, dest: casa.clone(), etiqueta, comercio: com, humor: .4 + azar() * .5, espera: azar() * 5 };
});
// arriero con burro hacia la pista y niños en la plaza ya están en la lista; fauna:
const FAUNA = [];
let animalN = 0;
const TAM_PIEL = { vaca: .056, caballo: .056, burro: .046, oveja: .036, cerdo: .036, perro: .027, gallina: .019, garza: .021, cuy: .014, venado: .042, oso: .05, tapir: .048, zorro: .026 };
function animal(tipo) { let xCue = null, var2 = ''; // los animales miran hacia +x; las patas giran desde la cadera (rotation.z); el cuello baja para pastar
  const g = new THREE.Group(); let alto = 1; const v = animalN++;
  const PEZ = 0x1e1915;
  const pata = (x, z, largo, g1, g2, color, pezuna = PEZ) => { const tr = x < 0, dx = (tr ? -.075 : .012) * largo, p = hueso('pata', x, largo, z), ro = hueso('rodilla', dx, -largo * .5, 0); p.add(ro); // atrás el corvejón apunta hacia atrás
    p.add(en(bola(g1 * 1.55, color), tr ? -g1 * .2 : 0, largo * .05, -Math.sign(z) * g1 * .45, tr ? 1.25 : 1, tr ? 1.75 : 1.5, .7)); // músculo del hombro o del muslo
    const mu = en(tubo(g1 * 1.02, g1 * .62, largo * .5, color, 8), dx * .5, -largo * .25, 0); mu.rotation.z = Math.atan2(dx, largo * .5); p.add(mu);
    const ca = en(tubo(g1 * .58, g2, largo * .44, color, 8), -dx * .5, -largo * .22, 0); ca.rotation.z = Math.atan2(-dx, largo * .44); ro.add(en(bola(g1 * .66, color), 0, 0, 0, 1, 1.15, .95), ca, en(bola(g2 * 1.2, color), -dx, -largo * .42, 0));
    ro.add(en(tubo(g2 * 1.05, g2 * 1.4, largo * .075, pezuna, 9), -dx + g2 * .15, -largo * .4625, 0, 1.15, 1, 1, { dura: true }));
    p.userData.k = g1 * 1.1; p.userData.alcance = g1 * 4.6; articular(p, ro, 'z', { doblez: -1 }); g.add(p); return p; };
  const tronco = (r, l, color, sy = 1, sz = 1) => { const m = capsula(r, l, color, 14); m.rotation.z = Math.PI / 2; m.scale.set(sy, 1, sz); return m; }; // cápsula acostada a lo largo de x
  const eje = (m, ang) => { m.rotation.z = ang; return m; }; // inclina una cápsula (0 = vertical, + = punta hacia atrás)
  const ojos = (cu, x, y, z, r = .018) => { for (const s of [-1, 1]) { cu.add(en(bola(r, 0x0d0a08, 10), x, y, s * z, 1, 1, 1, { dura: true, brillo: true, aflora: true }), en(bola(r * .3, 0xffffff, 5), x + r * .45, y + r * .5, s * (z + r * .7), 1, 1, 1, { dura: true, brillo: true, conOjo: true }), en(bola(r * 1.7, cu.children[0]?.material.color.getHex() ?? 0x3a2a22, 8), x - r * .6, y + r * .75, s * (z - r * .9), 1, 1, 1, { k: .4 })); } }; // ojo con brillo y arco de la ceja
  const cuelloDe = (x, y, baja) => { const c = hueso('cuello', x, y, 0); c.userData.baja = baja; xCue = x; g.add(c); g.userData.cuello = c; return c; };
  if (tipo === 'vaca') { // vaca criolla de la sierra: marrón, overa (blanca y negra), bayo o negra, con cachos
    const pel = [[0x7a4a2a, 0x5a341c], [0xf2efe8, 0x1e1e1e], [0xc8a878, 0x9a7a52], [0x3a2a22, 0x2a1e18]][Math.floor(azar() * 4)], R = Array.from({ length: 12 }, () => azar()), c0 = pel[0];
    const cu = tronco(.34, .95, c0, 1.12, .84); cu.position.y = 1.0; const anca = bola(.33, c0, 14); anca.scale.set(1, 1.02, .86); anca.position.set(-.55, 1.04, 0);
    const pecho = bola(.31, c0, 14); pecho.scale.set(1, 1.05, .82); pecho.position.set(.55, .98, 0); g.add(cu, anca, pecho);
    if (pel[0] !== pel[1]) for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const mn = bola(.2 + R[4 * k] * .12, pel[1], 10); mn.scale.set(1.2, .55 + R[4 * k + 3] * .45, .32); mn.position.set(-.6 + k * .55 + R[4 * k + 1] * .1, 1.02 + (R[4 * k + 2] - .5) * .2, s * .245); mn.userData.mancha = true; g.add(mn); }
    const ubre = bola(.12, 0xe8b0a8, 10); ubre.scale.set(1.2, .8, 1); ubre.position.set(-.42, .68, 0);
    const cola = tubo(.022, .018, .72, c0, 5); cola.position.set(-1.0, .86, 0); cola.rotation.z = -.12; const borla = capsula(.045, .1, pel[1] === 0x1e1e1e ? 0x1e1e1e : 0x2a1e18, 6); borla.position.set(-1.05, .46, 0);
    g.add(ubre, cola, borla);
    const cv = cuelloDe(.78, 1.12, -.85);
    cv.add(eje(capsula(.17, .28, c0), -1.05)); cv.children[0].position.set(.17, .0, 0);
    const cab = eje(capsula(.125, .3, c0), .9); cab.position.set(.42, -.04, 0); const hocico = bola(.1, 0x6a4a44, 10); hocico.scale.set(.9, .8, 1.1); hocico.position.set(.58, -.2, 0);
    const cachos = [-1, 1].map(s => { const c = new THREE.Mesh(new THREE.TorusGeometry(.1, .022, 5, 10, 2), matS(0xe8e0c8)); c.position.set(.33, .14, s * .11); c.rotation.set(s * 1.4, 0, .5); return c; });
    const or = [-1, 1].map(s => { const o = bola(.07, c0, 8); o.userData.k = .22; o.scale.set(.6, .42, 1.45); o.position.set(.3, .07, s * .19); return o; });
    cv.add(cab, hocico, ...cachos, ...or); ojos(cv, .46, .03, .1, .02);
    g.userData.patas = [pata(.55, .17, .74, .075, .042, c0), pata(.55, -.17, .74, .075, .042, c0), pata(-.6, .17, .74, .08, .042, c0), pata(-.6, -.17, .74, .08, .042, c0)]; alto = 1.5; }
  if (tipo === 'cerdo') { // chancho criollo: rosado, negro o manchado
    const col = [0xe9b0a6, 0x2a2424, 0xd89a88][Math.floor(azar() * 3)];
    const cu = tronco(.27, .48, col, 1, .86); cu.position.y = .55; const anca = bola(.27, col, 12); anca.position.set(-.3, .56, 0); g.add(cu, anca);
    const co = new THREE.Mesh(new THREE.TorusGeometry(.05, .014, 5, 10, 5), matS(col)); co.position.set(-.55, .66, 0); co.rotation.y = Math.PI / 2; g.add(co);
    const cv = cuelloDe(.4, .58, -.35); const cab = bola(.19, col, 12); cab.scale.set(1.1, .95, .92); cab.position.set(.1, 0, 0);
    const jeta = tubo(.075, .085, .12, col === 0x2a2424 ? 0x4a3a3a : 0xd88a80, 12); jeta.rotation.z = Math.PI / 2; jeta.position.set(.3, -.05, 0);
    const or = [-1, 1].map(s => { const o = new THREE.Mesh(new THREE.ConeGeometry(.08, .16, 6), matS(col)); o.position.set(.12, .16, s * .11); o.rotation.set(s * .5, 0, -.9); return o; });
    cv.add(cab, jeta, ...or); ojos(cv, .2, .06, .09, .016);
    g.userData.patas = [pata(.27, .14, .32, .07, .045, col), pata(.27, -.14, .32, .07, .045, col), pata(-.3, .14, .32, .07, .045, col), pata(-.3, -.14, .32, .07, .045, col)]; alto = .9; }
  if (tipo === 'caballo') { // caballo de la sierra: castaño, alazán, tordillo o moro
    const col = [[0x6a3a1e, 0x1e1410], [0xa0522d, 0x6a3418], [0xb8b4ac, 0x5a5650], [0x2a2420, 0x141010]][Math.floor(azar() * 4)], c0 = col[0];
    const cu = tronco(.3, .95, c0, 1.12, .82); cu.position.y = 1.2; const anca = bola(.33, c0, 14); anca.scale.set(1, 1, .8); anca.position.set(-.55, 1.24, 0); const pecho = bola(.31, c0, 14); pecho.scale.set(1, 1.05, .78); pecho.position.set(.58, 1.2, 0);
    const cola = eje(capsula(.07, .55, col[1], 8), -.35); cola.position.set(-.98, .98, 0); g.add(cu, anca, pecho, cola);
    const cv = cuelloDe(.7, 1.38, -1.0);
    const cue = eje(capsula(.14, .42, c0), -.5); cue.position.set(.15, .22, 0); const crin = eje(capsula(.045, .48, col[1], 6), -.5); crin.position.set(.055, .335, 0); crin.scale.z = .8; crin.userData.k = .3;
    const cab = eje(capsula(.1, .4, c0), .68); cab.position.set(.4, .46, 0); const boca = bola(.085, col[1], 10); boca.scale.set(1.1, .9, .95); boca.position.set(.58, .27, 0);
    const or = [-1, 1].map(s => { const o = new THREE.Mesh(new THREE.ConeGeometry(.035, .14, 5), matS(c0)); o.position.set(.3, .72, s * .055); return o; });
    cv.add(cue, crin, cab, boca, ...or); ojos(cv, .42, .55, .075, .02);
    g.userData.patas = [pata(.6, .15, .86, .065, .035, c0), pata(.6, -.15, .86, .065, .035, c0), pata(-.62, .15, .86, .072, .035, c0), pata(-.62, -.15, .86, .072, .035, c0)]; alto = 2.1; }
  if (tipo === 'burro') { // burro cargador con su alforja tejida
    const c0 = 0x8a8478, cla = 0xd8d0c4;
    const cu = tronco(.24, .6, c0, 1.1, .84); cu.position.y = .92; const panza = bola(.21, cla, 10); panza.scale.set(1.6, .6, .9); panza.position.y = .76;
    const anca = bola(.25, c0, 12); anca.scale.set(1, 1, .82); anca.position.set(-.38, .95, 0); const cola = eje(capsula(.025, .42, 0x4a4640, 5), -.2); cola.position.set(-.68, .72, 0);
    const alf = tela('manta', 0x8a2a24, 0xe8a52a), bolsas = [-1, 1].map(s => { const b = bola(.2, alf, 10); b.scale.set(1, 1.1, .45); b.position.set(0, .9, s * .28); return b; });
    const manta = tubo(.27, .27, .5, alf, 14); manta.rotation.x = Math.PI / 2; manta.scale.set(1, 1, .25); manta.position.set(0, 1.14, 0); // pellón sobre el lomo
    g.add(cu, panza, anca, cola, ...bolsas, manta);
    const cv = cuelloDe(.42, 1.0, -.7);
    const cue = eje(capsula(.1, .26, c0), -.65); cue.position.set(.1, .14, 0); const cab = eje(capsula(.095, .3, c0), .75); cab.position.set(.3, .23, 0); const boca = bola(.08, cla, 10); boca.position.set(.42, .1, 0);
    const or = [-1, 1].map(s => { const o = capsula(.03, .22, c0, 6); o.userData.k = .22; o.scale.z = .5; o.position.set(.2, .5, s * .07); o.rotation.x = s * .25; return o; });
    cv.add(cue, cab, boca, ...or); ojos(cv, .33, .3, .07, .017);
    g.userData.patas = [pata(.36, .12, .62, .055, .03, c0), pata(.36, -.12, .62, .055, .03, c0), pata(-.38, .12, .62, .06, .03, c0), pata(-.38, -.12, .62, .06, .03, c0)]; alto = 1.3; }
  if (tipo === 'garza') { const bl = 0xf4f2ec;
    const c = bola(.22, bl, 12); c.scale.set(1.5, .85, .8); c.position.y = .92; const cola = new THREE.Mesh(new THREE.ConeGeometry(.12, .3, 8), matS(bl)); cola.rotation.z = Math.PI / 2; cola.position.set(-.36, .9, 0);
    const cu = eje(capsula(.04, .5, bl, 6), -.35); cu.position.set(.28, 1.25, 0); const ca = bola(.07, bl, 10); ca.position.set(.38, 1.52, 0);
    const pico = new THREE.Mesh(new THREE.ConeGeometry(.025, .26, 6), matS(0xe0a020)); pico.rotation.z = -Math.PI / 2; pico.position.set(.55, 1.5, 0);
    g.add(c, cola, cu, ca, pico); for (const z of [-.06, .06]) { const p = tubo(.012, .012, .74, 0x2a2a2a, 5); p.position.set(0, .37, z); g.add(p); } ojos(g, .42, 1.54, .04, .012); alto = 1.6; }
  if (tipo === 'perro') { // perro chusco del pueblo
    const col = [0xc8a070, 0x3a2e26, 0xe8e2d6, 0x8a5a30][v % 4];
    const cu = tronco(.13, .36, col, 1, .85); cu.position.y = .46; const cola = eje(capsula(.03, .22, col, 6), .9); cola.position.set(-.34, .6, 0); g.add(cu, cola);
    const cv = cuelloDe(.26, .55, -.4); const cab = bola(.11, col, 12); cab.position.set(.06, .07, 0); const hoc = eje(capsula(.05, .1, col, 8), -Math.PI / 2); hoc.position.set(.18, .03, 0);
    const nar = bola(.025, 0x111111, 6); nar.position.set(.28, .04, 0); const or = [-1, 1].map(s => { const o = new THREE.Mesh(new THREE.ConeGeometry(.04, .1, 5), matS(col)); o.position.set(.03, .18, s * .06); o.rotation.x = s * .3; return o; });
    cv.add(cab, hoc, nar, ...or); ojos(cv, .14, .1, .05, .014);
    g.userData.patas = [pata(.2, .08, .36, .035, .025, col, col), pata(.2, -.08, .36, .035, .025, col, col), pata(-.2, .08, .36, .035, .025, col, col), pata(-.2, -.08, .36, .035, .025, col, col)]; alto = .6; }
  if (tipo === 'gallina') { // gallina de corral
    const col = azar() < .5 ? 0xf2efe8 : 0x8a4a2a, c = bola(.14, col, 10); c.scale.set(1.3, 1, .9); c.position.y = .3;
    const cola = new THREE.Mesh(new THREE.ConeGeometry(.08, .2, 6), matS(col === 0xf2efe8 ? 0xe8e2d6 : 0x2a2a22)); cola.position.set(-.16, .42, 0); cola.rotation.z = .6;
    const ca = bola(.065, col, 10); ca.position.set(.14, .46, 0); const cr = bola(.03, 0xc02a2a, 6); cr.scale.set(1.5, 1.2, .5); cr.position.set(.15, .545, 0); cr.userData.dura = true;
    const pico = new THREE.Mesh(new THREE.ConeGeometry(.018, .05, 5), matS(0xe0a020)); pico.rotation.z = -Math.PI / 2; pico.position.set(.21, .45, 0);
    g.add(c, cola, ca, cr, pico); for (const z of [-.04, .04]) { const p = tubo(.01, .01, .18, 0xe0a020, 4); p.position.set(0, .09, z); g.add(p); } ojos(g, .18, .48, .035, .009); alto = .5; }
  if (tipo === 'oveja') { // oveja criolla de las lomas (alguna negra)
    const lana = v % 6 === 0 ? 0x3a3430 : 0xe9e2d0, cara = v % 6 === 0 ? 0x2a2420 : [0xe8e0cc, 0x2a2420][v % 2];
    for (const [x, y, z, r] of [[0, .62, 0, .26], [.2, .64, 0, .22], [-.2, .62, 0, .24], [0, .7, .1, .2], [0, .7, -.1, .2], [-.12, .74, 0, .2]]) { const b = bola(r, lana, 10); b.position.set(x, y, z); g.add(b); }
    const cv = cuelloDe(.33, .72, -.6); const cab = eje(capsula(.075, .14, cara, 8), .9); cab.position.set(.1, -.02, 0); const top = bola(.085, lana, 8); top.position.set(.04, .06, 0);
    const or = [-1, 1].map(s => { const o = bola(.04, cara, 6); o.userData.k = .22; o.scale.set(.5, .35, 1.5); o.position.set(.06, .02, s * .1); return o; });
    cv.add(cab, top, ...or); ojos(cv, .15, .02, .055, .012);
    g.userData.patas = [pata(.16, .09, .45, .03, .022, cara), pata(.16, -.09, .45, .03, .022, cara), pata(-.18, .09, .45, .03, .022, cara), pata(-.18, -.09, .45, .03, .022, cara)]; alto = .9; }
  if (tipo === 'cuy') { // cuy criollo
    const col = [[0x8a5a30, 0xf2efe8], [0xf2efe8, 0xc8a070], [0x2a2420, 0xe8e2d6]][v % 3];
    const c = bola(.1, col[0], 10); c.scale.set(1.5, .85, 1); c.position.y = .085; const m = bola(.07, col[1], 8); m.scale.set(1, .8, 1); m.position.set(-.05, .11, .03); m.userData.mancha = true;
    const ca = bola(.065, col[0], 8); ca.position.set(.13, .1, 0); const or = [-1, 1].map(s => { const o = bola(.025, 0xd89a88, 6); o.userData.k = .22; o.scale.set(.4, 1, 1); o.position.set(.12, .16, s * .04); return o; });
    g.add(c, m, ca, ...or); ojos(g, .17, .12, .035, .008); alto = .2; }
  if (tipo === 'venado') { // venado de cola blanca (los machos con cuernos)
    const c0 = 0x8a6a48, bl = 0xe8e2d6;
    const cu = tronco(.2, .55, c0, 1.12, .8); cu.position.y = .98; const panza = bola(.17, bl, 10); panza.scale.set(1.9, .5, .85); panza.position.y = .82;
    const cola = bola(.07, bl, 8); cola.scale.set(.6, 1.2, .8); cola.position.set(-.5, 1.06, 0); g.add(cu, panza, cola);
    const cv = cuelloDe(.4, 1.1, -1.0); const cue = eje(capsula(.08, .34, c0), -.45); cue.position.set(.1, .2, 0); const cab = eje(capsula(.075, .2, c0), .8); cab.position.set(.28, .4, 0);
    const hoc = bola(.04, 0x1a1410, 6); hoc.position.set(.4, .31, 0); const or = [-1, 1].map(s => { const o = bola(.06, c0, 8); o.userData.k = .22; o.scale.set(.4, 1.1, .7); o.position.set(.18, .53, s * .09); o.rotation.x = s * .6; return o; });
    cv.add(cue, cab, hoc, ...or); ojos(cv, .3, .45, .06, .016);
    if (v % 2 === 0) var2 = 'c'; if (v % 2 === 0) for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.14, .014, 4, 10, 2.2), matS(0xd8c8a8)); a.position.set(.18, .62, s * .06); a.rotation.set(s * 1.2, 0, 1.1); const p = tubo(.008, .012, .12, 0xd8c8a8, 4); p.position.set(.2, .74, s * .12); cv.add(a, p); }
   
    g.userData.patas = [pata(.32, .1, .8, .045, .022, c0), pata(.32, -.1, .8, .045, .022, c0), pata(-.34, .1, .8, .05, .022, c0), pata(-.34, -.1, .8, .05, .022, c0)]; alto = 1.6; }
  if (tipo === 'oso') { // oso de anteojos: negro con la cara crema
    const c0 = 0x1a1714, cr = 0xe0c890;
    const cu = tronco(.36, .5, c0, 1.05, .95); cu.position.y = .72; const anca = bola(.36, c0, 14); anca.position.set(-.32, .74, 0); const lomo = bola(.34, c0, 14); lomo.position.set(.25, .82, 0); g.add(cu, anca, lomo);
    const pechera = bola(.14, cr, 8); pechera.scale.set(.9, 1, 1.4); pechera.position.set(.57, .68, 0); pechera.userData.mancha = true; g.add(pechera);
    const cv = cuelloDe(.58, .86, -.3); const cab = bola(.2, c0, 14); cab.scale.set(1.05, .95, 1); cab.position.set(.12, .05, 0);
    const hoc = eje(capsula(.08, .08, cr, 10), -Math.PI / 2); hoc.position.set(.3, -.02, 0); const nar = bola(.035, 0x0d0a08, 8); nar.position.set(.4, .0, 0);
    const lentes = [-1, 1].map(s => { const l = bola(.06, cr, 10); l.scale.set(.9, 1, .95); l.position.set(.3, .085, s * .085); l.userData.mancha = true; return l; });
    const or = [-1, 1].map(s => { const o = bola(.06, c0, 8); o.userData.k = .22; o.scale.set(.6, 1, 1); o.position.set(.05, .22, s * .13); return o; });
    cv.add(cab, hoc, nar, ...lentes, ...or); ojos(cv, .31, .1, .07, .016);
    g.userData.patas = [pata(.36, .2, .5, .12, .1, c0, c0), pata(.36, -.2, .5, .12, .1, c0, c0), pata(-.36, .2, .5, .13, .1, c0, c0), pata(-.36, -.2, .5, .13, .1, c0, c0)]; alto = 1.2; }
  if (tipo === 'tapir') { // tapir de montaña (pinchaque): lanudo, oscuro, labios y orejas con borde blanco
    const c0 = 0x2a2420, bl = 0xe8e2d8;
    const cu = tronco(.34, .7, c0, 1.05, .82); cu.position.y = .78; const anca = bola(.34, c0, 14); anca.scale.set(1, 1.05, .82); anca.position.set(-.45, .82, 0); g.add(cu, anca);
    const cv = cuelloDe(.55, .86, -.4); const cab = eje(capsula(.16, .28, c0), -1.2); cab.position.set(.2, -.02, 0); const trompa = eje(capsula(.06, .14, c0, 8), -1.9); trompa.position.set(.44, -.14, 0);
    const labio = bola(.06, bl, 8); labio.scale.set(1, .5, 1.2); labio.position.set(.44, -.22, 0);
    const or = [-1, 1].map(s => { const o = bola(.06, bl, 8); o.userData.k = .22; o.scale.set(.4, 1, .8); o.position.set(.08, .2, s * .11); return o; });
    cv.add(cab, trompa, labio, ...or); ojos(cv, .26, .07, .11, .014);
    g.userData.patas = [pata(.45, .17, .52, .08, .06, c0), pata(.45, -.17, .52, .08, .06, c0), pata(-.48, .17, .52, .09, .06, c0), pata(-.48, -.17, .52, .09, .06, c0)]; alto = 1.2; }
  if (tipo === 'zorro') { // zorro andino (atoq)
    const c0 = 0x9a7a5a, gr = 0x6a6258, bl = 0xe8e2d6;
    const cu = tronco(.12, .38, c0, 1, .85); cu.position.y = .46; const cola = eje(capsula(.075, .32, gr, 8), 1.25); cola.position.set(-.45, .4, 0); const punta = bola(.07, 0x1a1714, 8); punta.position.set(-.63, .33, 0); g.add(cu, cola, punta);
    const cv = cuelloDe(.26, .54, -.4); const cab = bola(.1, c0, 12); cab.position.set(.05, .06, 0); const hoc = new THREE.Mesh(new THREE.ConeGeometry(.055, .2, 8), matS(bl)); hoc.rotation.z = -Math.PI / 2; hoc.position.set(.2, .02, 0);
    const nar = bola(.018, 0x111111, 6); nar.position.set(.3, .02, 0); const or = [-1, 1].map(s => { const o = new THREE.Mesh(new THREE.ConeGeometry(.045, .14, 5), matS(c0)); o.position.set(.0, .2, s * .06); o.rotation.x = s * .25; return o; });
    cv.add(cab, hoc, nar, ...or); ojos(cv, .12, .1, .05, .013);
    g.userData.patas = [pata(.2, .08, .36, .03, .02, 0x3a3028, 0x1a1714), pata(.2, -.08, .36, .03, .02, 0x3a3028, 0x1a1714), pata(-.22, .08, .36, .033, .02, 0x3a3028, 0x1a1714), pata(-.22, -.08, .36, .033, .02, 0x3a3028, 0x1a1714)]; alto = .7; }
  const pl = g.userData.patas?.[0].position.y, cel = TAM_PIEL[tipo] * [1.4, 1, .8][DET];
  const zonas = f => [...(pl ? [['y', pl * .78, -1, f]] : []), ...(xCue !== null ? [['x', xCue + (tipo === 'vaca' ? .2 : .08), 1, f - .04]] : [])];
  esculpir(g, { clave: tipo + var2, celda: cel, lejos: TAM_PIEL[tipo] * 1.9, zonasLejos: zonas(.72), zonas: zonas(.62), ruga: tipo === 'oveja' ? [17, .045, .4, .3] : null, contra: tipo === 'oveja' ? .05 : .13, vetas: tipo === 'oveja' ? .1 : .17 });
  g.traverse(o => o.castShadow = true); return { g, tipo, alto };
}
for (const [tipo, n, rmin, rmax] of [['vaca', 8, 120, 320], ['burro', 4, 60, 260], ['perro', 4, 10, 80], ['gallina', 14, 15, 90], ['cerdo', 3, 60, 160]]) for (let i = 0; i < n; i++) {
  const a = animal(tipo), ang = azar() * 6.28, r = rmin + azar() * (rmax - rmin), x = PUEBLO.x + Math.sin(ang) * r, z = PUEBLO.z + Math.cos(ang) * r;
  ponerEn(a.g, x, z); FAUNA.push({ ...a, base: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(x, 0, z), vel: tipo === 'gallina' ? 1.2 : tipo === 'perro' ? 2.5 : .8, espera: azar() * 6 });
}
{ // garzas en las orillas de los ríos (fauna del cauce)
  let n = 0; for (let k = 0; k < 40000 && n < (MOVIL ? 10 : 18); k++) { const x = (azar() * 2 - 1) * (MITAD - 300), z = (azar() * 2 - 1) * (MITAD - 300), r = Math.round((z + MITAD) / CELDA), c = Math.round((x + MITAD) / CELDA), i = r * N + c;
    if (ORILLA[i] !== 1 || PROF[i] > 0 || altura(x, z) > 2100 || pendiente(x, z) > .35) continue; let junto = false; for (const j of [i + 1, i - 1, i + N, i - N]) if (ORILLA[j] === 2) junto = true; if (!junto) continue;
    const a = animal('garza'); ponerEn(a.g, x, z); a.g.rotation.y = azar() * 6.28; FAUNA.push({ ...a, base: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(x, 0, z), vel: .35, espera: 4 + azar() * 10 }); n++; } }
// potreros con cerco y vacas junto a cada caserío y al pueblo; corrales de chanchos al costado de algunas casas
{
  const potrero = (cx, cz, rmin, rmax) => {
    for (let k = 0; k < 80; k++) {
      const a = azar() * 6.28, r = rmin + azar() * (rmax - rmin), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, w = 22 + azar() * 14, d = 16 + azar() * 10, rot = azar() * 3.14;
      if (pendiente(x, z) > .32) continue; let ok = true;
      for (const [lx, lz] of [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, d / 2], [0, -d / 2], [w / 2, 0], [-w / 2, 0]]) { const [wx, wz] = aMundo(x, z, rot, lx, lz); if (enCamino(wx, wz) > .02 || PROF[Math.round((wz + MITAD) / CELDA) * N + Math.round((wx + MITAD) / CELDA)] > -1.5) { ok = false; break; } }
      if (!ok || !libreDeVia(x, z, w, d, rot, 2) || COLISION.some(q => Math.hypot(q.x - x, q.z - z) < Math.hypot(w, d) / 2 + 6) || CORRALES.some(q => Math.hypot(q.x - x, q.z - z) < 50)) continue;
      cerco(x, z, w, d, rot); const corral = { x, z, w, d, rot }; CORRALES.push(corral); marcarMascara(x, z, w + 6, d + 6, rot, 4, 95); // potrero despejado: sin árboles, con pasto
      const n = 3 + Math.floor(azar() * 3); for (let i = 0; i < n; i++) { const an = animal('vaca'), [px, pz] = aMundo(x, z, rot, (azar() - .5) * (w - 4), (azar() - .5) * (d - 4)); ponerEn(an.g, px, pz); an.g.rotation.y = azar() * 6.28; FAUNA.push({ ...an, corral, base: new THREE.Vector3(px, 0, pz), dest: new THREE.Vector3(px, 0, pz), vel: .7, espera: azar() * 8 }); }
      return;
    }
  };
  potrero(PUEBLO.x, PUEBLO.z, 240, 380); potrero(PUEBLO.x, PUEBLO.z, 240, 420);
  for (const c of CASERIOS) potrero(c.x, c.z, c.r + 30, c.r + 140);
  CASAS.forEach((h, i) => { if (i % 3 !== 1) return;
    for (const sx of [1, -1]) { const cw = 5, cd = 4.2, [x, z] = aMundo(h.x, h.z, h.rot, sx * (h.w / 2 + cw / 2 + 1.4), -h.d / 2 + cd / 2);
      if (pendiente(x, z) > .45 || !libreDeVia(x, z, cw, cd, h.rot, 1) || CASAS.some(o => o !== h && Math.hypot(o.x - x, o.z - z) < 9) || COLISION.some(q => !q.casa && Math.hypot(q.x - x, q.z - z) < 5)) continue;
      cerco(x, z, cw, cd, h.rot + Math.PI, 1.2); const corral = { x, z, w: cw, d: cd, rot: h.rot + Math.PI }; CORRALES.push(corral);
      for (let k = 0; k < 1 + (i % 2); k++) { const an = animal('cerdo'), [px, pz] = aMundo(x, z, corral.rot, (azar() - .5) * 2, (azar() - .5) * 1.6); ponerEn(an.g, px, pz); FAUNA.push({ ...an, corral, base: new THREE.Vector3(px, 0, pz), dest: new THREE.Vector3(px, 0, pz), vel: .6, espera: azar() * 6 }); }
      break; } });
}
{ // rebaños de ovejas con su pastora en las lomas de los caseríos, y cuyes en el patio de algunas casas (semilla propia: no mueve el mundo)
  const s0 = semilla; semilla = 70707;
  const agua = (x, z) => PROF[Math.round((z + MITAD) / CELDA) * N + Math.round((x + MITAD) / CELDA)] > -1.5;
  for (const c of [{ x: PUEBLO.x, z: PUEBLO.z, r: 120 }, ...CASERIOS].slice(0, MOVIL ? 7 : 14)) for (let k = 0; k < 30; k++) {
    const a = azar() * 6.28, r = (c.r || 60) + 50 + azar() * 110, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
    if (pendiente(x, z) > .4 || enCamino(x, z) > .02 || agua(x, z) || CASAS.some(h => Math.hypot(h.x - x, h.z - z) < 14)) continue;
    const n = 4 + Math.floor(azar() * 4);
    for (let i = 0; i < n; i++) { const an = animal('oveja'), px = x + (azar() - .5) * 12, pz = z + (azar() - .5) * 12; ponerEn(an.g, px, pz); an.g.rotation.y = azar() * 6.28; FAUNA.push({ ...an, base: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(px, 0, pz), vel: .55, espera: azar() * 6 }); }
    const g = new THREE.Group(), p = persona({ mujer: true, poncho: [0x8a2a24, 0x2a4a7a, 0x6a1a3a, 0x3a5a3a][k % 4], falda: [0x3a6aa8, 0x8a2a50, 0x2a6a4a, 0xd08a2a][k % 4], saco: k % 2 === 0 });
    p.rotation.y = Math.PI / 2; g.add(p); g.userData.persona = p; ponerEn(g, x + 6, z); FAUNA.push({ g, tipo: 'pastora', alto: 1.6, base: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(x + 6, 0, z), vel: .7, espera: 2 });
    break;
  }
  CASAS.forEach((h, i) => { if (i % 9 !== 4) return; const [x, z] = aMundo(h.x, h.z, h.rot, 0, -h.d / 2 - 1.6); if (pendiente(x, z) > .45) return;
    const corral = { x, z, w: 4.4, d: 3.4, rot: h.rot };
    for (let k = 0; k < 3; k++) { const an = animal('cuy'), [px, pz] = aMundo(x, z, h.rot, (azar() - .5) * 2, (azar() - .5) * 1); ponerEn(an.g, px, pz); FAUNA.push({ ...an, corral, base: new THREE.Vector3(px, 0, pz), dest: new THREE.Vector3(px, 0, pz), vel: .9, espera: azar() * 4 }); } });
  semilla = s0;
}
/* ───────────── Finca Limphoria: casona rústica, establo, piscina con palmeras, rodeada de árboles y con su pista ───────────── */
let PISCINA = null; const MOTOS_FINCA = [];
{
  const a = PISTA.ang, rotF = Math.PI - a, rotL = -a; // rotF: las fachadas miran a la pista · rotL: ejes de la finca (x = u, z = v)
  const P = (u, v) => { const [x, z] = enFinca(u, v); return { x, z }; };
  const grupoL = (u, v, y) => { const g = new THREE.Group(), [x, z] = enFinca(u, v); g.position.set(x, y, z); g.rotation.y = rotL; escena.add(g); return g; };
  const sombra = g => g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const madera = TX.madera, cal = 0xf4ecdc;
  const silla = (ry = 0) => { const b = new THREE.Group(), as = cajaT(.46, .05, .44, madera, 0xffffff, 1); as.position.y = .46; const re = cajaT(.46, .5, .05, madera, 0xffffff, 1); re.position.set(0, .72, -.2); b.add(as, re); for (const [px, pz] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) { const p = caja(.05, .46, .05, 0x5a3a22); p.position.set(px, .23, pz); b.add(p); } b.rotation.y = ry; return b; };
  // ── casona de dos pisos estilo hacienda: paredes claras, base de piedra, balcones de madera que la rodean,
  //    techos rojos a cuatro aguas con un mirador arriba. Todo por dentro amoblado (cocina, sala, oficina de café, baños y dormitorios).
  //    No usa azar(): al final se consume lo mismo que la casona de antes para que el resto del mundo no se mueva.
  const TECHO = {};
  const casona = (() => {
    const pc = P(0, 20), rot = rotF, cR = Math.cos(rot), sR = Math.sin(rot);
    const X1 = 12.2, CX = 9.5, ZB = -6, ZF = 4.6, ZV = 7.6, ZA = ZB - 2.7, H1 = 3.4, P2 = 3.7, H2 = 3.1, ALERO = P2 + H2, T = .25, TI = .15;
    const HX0 = 2.15, HX1 = 3.45, HZ0 = -5.7, HZ1 = .9; // hueco de la escalera · ZB y ZF: paredes de atrás y de adelante · ZA y ZV: borde del balcón, que da toda la vuelta
    const W = (lx, lz) => aMundo(pc.x, pc.z, rot, lx, lz);
    // plano de la casa (medidas desde el piso): con él se levanta la misma casona en las haciendas (mundo/haciendas3d.js)
    const PLANO = FINCA.plano = { g: null, cols: [], suelos: [], propias: new Set(), muebles: 0, X1, CX, ZA, ZB, ZF, ZV, H1, H2, P2 }; let anotar = true;
    const esq = []; for (const lx of [-X1, 0, X1]) for (const lz of [ZA, (ZA + ZV) / 2, ZV]) esq.push(altura(...W(lx, lz)));
    const piso = Math.max(...esq) + .15, bajo = Math.min(...esq) - .4, g = new THREE.Group();
    const M = (o, lx, y, lz, ry = 0) => { o.position.set(lx, y, lz); o.rotation.y = ry; g.add(o); return o; };
    const crema = 0xf4ecdc, oscura = 0x4a2e1c;
    // colisiones con altura: así lo de arriba no estorba abajo y al revés
    const yr = n => n ? [piso + P2 - .6, piso + ALERO] : [bajo - 1.5, piso + H1 - .3];
    const col = (lx, lz, w, d, n, { m = .3, casa = false, top } = {}) => { const [wx, wz] = W(lx, lz), [y0, y1] = yr(n); COLISION.push({ x: wx, z: wz, w: w / 2 + m, d: d / 2 + m, c: cR, s: sR, m, y0, y1, ...(casa ? { casa: true, top } : {}) });
      PLANO.cols.push({ lx, lz, w: w / 2 + m, d: d / 2 + m, m, n, ...(casa ? { top: top - piso } : {}) }); };
    const mueble = (o, lx, lz, mw, md, n = 0, ry = 0, y = 0) => { M(o, lx, (n ? P2 : 0) + y, lz, ry); if (mw) col(lx, lz, ry % Math.PI ? md : mw, ry % Math.PI ? mw : md, n, { m: .18 }); return o; };
    const suelo = (x0, x1, z0, z1, y0, y1 = y0) => { const [wx, wz] = W((x0 + x1) / 2, (z0 + z1) / 2); SUELOS.push({ x: wx, z: wz, c: cR, s: sR, w: (x1 - x0) / 2, d: (z1 - z0) / 2, y0, y1, r: Math.hypot(x1 - x0, z1 - z0) / 2 + 1 });
      if (anotar) PLANO.suelos.push([x0, x1, z0, z1, y0 - piso, y1 - piso]); };
    // texturas propias (sin azar)
    const estuco = lienzo(128, 128, (c, w, h) => { c.fillStyle = '#f6f1e8'; c.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { const x = (i * 37) % w, y = (i * 61 + (i >> 3) * 17) % h; c.fillStyle = `rgba(150,130,100,${.03 + (i % 5) * .012})`; c.fillRect(x, y, 2 + i % 4, 1 + i % 2); } });
    const baldosa = lienzo(128, 128, (c, w, h) => { for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { const k = ((x * 7 + y * 13) / 32) % 5; c.fillStyle = `rgb(${176 + k * 6},${96 + k * 4},${58 + k * 3})`; c.fillRect(x, y, 32, 32); c.fillStyle = 'rgba(80,40,20,.55)'; c.fillRect(x, y, 32, 2); c.fillRect(x, y, 2, 32); } });
    const rojo = lienzo(256, 256, (c, w, h) => { c.fillStyle = '#b8261f'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { const gr = c.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.2)'); gr.addColorStop(.5, 'rgba(255,200,190,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = gr; c.fillRect(x, 0, 16, h); } for (let y = 0; y < h; y += 32) { c.fillStyle = 'rgba(70,0,0,.35)'; c.fillRect(0, y, w, 3); } });
    // techo a cuatro aguas (rojo por fuera, madera por debajo), con UV en metros
    const matRojo = PBR.par({ map: rojo, color: 0xe2b9b2, normalMap: PBR.mapa(rojo, { fuerza: 1.1, rug: [.6, .95] }) }, { envMapIntensity: .25 }, OPC_TECHO); // tejas con relieve, donde también se posa la nieve
    const techoHip = (Wd, Dd, alto) => {
      const r = Math.max(0, (Wd - Dd) / 2), hw = Wd / 2, hd = Dd / 2, pos = [], uv = [];
      const A = [-hw, 0, hd], B = [hw, 0, hd], C = [hw, 0, -hd], D = [-hw, 0, -hd], R1 = [-r, alto, 0], R2 = [r, alto, 0];
      const cara = (pts, eje) => { for (const p of pts) { pos.push(...p); const lado = eje === 'z' ? hd - Math.abs(p[2]) : hw - Math.abs(p[0]); uv.push((eje === 'z' ? p[0] : p[2]) / 2.5, Math.hypot(lado, p[1]) / 2.5); } };
      cara([A, B, R2, A, R2, R1], 'z'); cara([C, D, R1, C, R1, R2], 'z'); cara([B, C, R2], 'x'); cara([D, A, R1], 'x');
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
      const t = new THREE.Group(), arriba = new THREE.Mesh(geo, matRojo), abajo = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: TX.madera, color: 0xc89a6a, side: THREE.BackSide }));
      abajo.position.y = -.12; t.add(arriba, abajo);
      for (const [w2, d2, x, z] of [[Wd, .1, 0, hd], [Wd, .1, 0, -hd], [.1, Dd, hw, 0], [.1, Dd, -hw, 0]]) { const f = caja(w2 + .1, .26, d2 + .1, 0xf2ece0); f.position.set(x, -.08, z); t.add(f); }
      return t;
    };
    TECHO.hip = techoHip;
    // paredes con puertas (p), ventanas (v) y arcos (a). eje 'x': corre a lo largo de x en z = fijo; 'z': a lo largo de z en x = fijo
    const muro = (eje, fijo, a0, a1, n, huecos = [], t = T, tex = estuco, color = 0xffffff) => {
      const y0 = n ? P2 : 0, h = n ? H2 : H1, top = piso + (n ? ALERO + .4 : P2);
      const pieza = (b0, b1, ya, yb) => { if (b1 - b0 < .01 || yb - ya < .01) return; const L = b1 - b0, mid = (b0 + b1) / 2; const o = eje === 'x' ? cajaT(L, yb - ya, t, tex, color, 2.5) : cajaT(t, yb - ya, L, tex, color, 2.5); eje === 'x' ? M(o, mid, y0 + (ya + yb) / 2, fijo) : M(o, fijo, y0 + (ya + yb) / 2, mid); };
      const solido = (b0, b1) => { if (b1 - b0 < .05) return; const mid = (b0 + b1) / 2; eje === 'x' ? col(mid, fijo, b1 - b0, t, n, { casa: true, top }) : col(fijo, mid, t, b1 - b0, n, { casa: true, top }); };
      const hs = huecos.map(([cc, an, tipo]) => [cc - an / 2, cc + an / 2, tipo, cc]).sort((p, q) => p[0] - q[0]);
      let b = a0, bs = a0;
      for (const [h0, h1, tipo, cc] of hs) {
        pieza(b, h0, 0, h);
        const alto = tipo === 'v' ? 2.25 : tipo === 'a' ? 2.6 : 2.4;
        pieza(h0, h1, alto, h); if (tipo === 'v') pieza(h0, h1, 0, .95);
        if (tipo === 'v') { const v = ventana(); eje === 'x' ? M(v, cc, y0 + 1.6, fijo) : M(v, fijo, y0 + 1.6, cc, Math.PI / 2); }
        else { solido(bs, h0); bs = h1; const di = eje === 'x' ? cajaT(h1 - h0 + .16, .12, t + .06, TX.madera, 0xffffff, 1) : cajaT(t + .06, .12, h1 - h0 + .16, TX.madera, 0xffffff, 1); eje === 'x' ? M(di, cc, y0 + alto + .06, fijo) : M(di, fijo, y0 + alto + .06, cc); }
        b = h1;
      }
      pieza(b, a1, 0, h); solido(bs, a1);
    };
    // ── estructura
    PLANO.propias.add(M(cajaT(2 * X1 + .1, piso - bajo, ZV - ZA + .1, F.piedra, 0xb8b0a0, 2), 0, -(piso - bajo) / 2, (ZA + ZV) / 2)); // base de piedra
    M(cajaT(2 * CX - .3, .06, ZF - ZB - .3, baldosa, 0xffffff, 1.6), 0, .03, (ZB + ZF) / 2);                         // piso de baldosa
    for (const [x0, x1, z0, z1] of [[-X1, X1, ZF, ZV], [-X1, X1, ZA, ZB], [-X1, -CX, ZB, ZF], [CX, X1, ZB, ZF]]) M(cajaT(x1 - x0, .06, z1 - z0, TX.empedrado, 0xe0d4c0, 1.4), (x0 + x1) / 2, .03, (z0 + z1) / 2); // corredor de piedra
    suelo(-X1, X1, ZA, ZV, piso);
    // losa del segundo piso (también es el balcón que rodea la casa) con el hueco de la escalera
    const losas = [[-X1, HX0, ZA, ZV], [HX1, X1, ZA, ZV], [HX0, HX1, HZ1, ZV], [HX0, HX1, ZA, HZ0]];
    for (const [x0, x1, z0, z1] of losas) { M(cajaT(x1 - x0, P2 - H1, z1 - z0, F.deck, 0xffffff, 2), (x0 + x1) / 2, (H1 + P2) / 2, (z0 + z1) / 2); suelo(x0, x1, z0, z1, piso + P2); }
    for (const lz of [ZA, ZV]) M(cajaT(2 * X1 + .2, .3, .2, TX.madera, 0x8a5a36, 1), 0, H1 + .1, lz); for (const sx of [-1, 1]) M(cajaT(.2, .3, ZV - ZA, TX.madera, 0x8a5a36, 1), sx * X1, H1 + .1, (ZA + ZV) / 2); // viga de borde
    // pilares: de piedra abajo y de madera arriba (mismo lugar, una sola colisión)
    const pilares = [], ladoP = k => ZA + .25 + k * (ZV - ZA - .5) / 6; // sin pilar al medio: ahí llegan las gradas
    for (const lz of [ZV - .25, ZA + .25]) for (let k = 0; k <= 9; k++) pilares.push([-X1 + .25 + k * (2 * X1 - .5) / 9, lz]);
    for (const sx of [-1, 1]) for (let k = 1; k < 6; k++) pilares.push([sx * (X1 - .25), ladoP(k)]);
    for (const [lx, lz] of pilares) { M(cajaT(.45, H1, .45, F.piedra, 0xd8d0c0, 1.2), lx, H1 / 2, lz); M(cajaT(.24, H2, .24, TX.madera, 0x6a4024, 1), lx, P2 + H2 / 2, lz); const [wx, wz] = W(lx, lz); solidoM(wx, wz, .45, .45, rot, .12); PLANO.cols.push({ lx, lz, w: .45 / 2 + .12, d: .45 / 2 + .12 }); }
    // baranda del balcón: pasamanos y balaustres oscuros
    { const geos = [], tramo = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .24), ang = Math.atan2(x1 - x0, z1 - z0);
        for (let k = 1; k < n; k++) { const t = k / n; geos.push(new THREE.BoxGeometry(.05, .85, .05).translate(x0 + (x1 - x0) * t, P2 + .45, z0 + (z1 - z0) * t)); }
        for (const yy of [P2 + .08, P2 + .93]) geos.push(new THREE.BoxGeometry(.1, yy > P2 + .5 ? .09 : .06, L).rotateY(ang).translate((x0 + x1) / 2, yy, (z0 + z1) / 2));
        const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; col(mx, mz, Math.abs(x1 - x0) + .1, Math.abs(z1 - z0) + .1, 1, { m: .2 }); };
      for (const lz of [ZV - .12, ZA + .12]) tramo(-X1 + .12, lz, X1 - .12, lz); for (const sx of [-1, 1]) tramo(sx * (X1 - .12), ZA + .12, sx * (X1 - .12), ZV - .12);
      tramo(HX0 - .06, HZ0 + 1.6, HX0 - .06, HZ1 + .06); tramo(HX0 - .06, HZ1 + .06, HX1 + .1, HZ1 + .06); // alrededor del hueco de la escalera
      M(new THREE.Mesh(mergeGeometries(geos), mat(oscura)), 0, 0, 0); }
    // ── primer piso: paredes (cocina-comedor | sala | oficina del café y baño)
    muro('x', ZB + T / 2, -CX, CX, 0, [[-6.5, 1.3, 'v'], [5.1, 1.3, 'v'], [8.4, .9, 'v']]);
    muro('x', ZF - T / 2, -CX, CX, 0, [[-6.6, 1.3, 'v'], [-2.6, 1.3, 'v'], [0, 2, 'p'], [2.6, 1.3, 'v'], [6.6, 1.3, 'v']]);
    muro('z', -CX + T / 2, ZB + T, ZF - T, 0, [[-3, 1.4, 'p'], [1.5, 1.3, 'v']]);
    muro('z', CX - T / 2, ZB + T, ZF - T, 0, [[-2.3, 1.1, 'v'], [2, 1.4, 'p']]);
    muro('z', -3.6, ZB + T, ZF - T, 0, [[0, 2.4, 'a']], TI);
    muro('z', 3.6, ZB + T, ZF - T, 0, [[2.4, 1.2, 'p']], TI);
    muro('x', -3, 6.6, CX - T, 0, [[7.6, 1.1, 'p']], TI); muro('z', 6.6, ZB + T, -3, 0, [], TI); // baño
    // ── segundo piso: dormitorio principal | sala alta | dormitorio de visitas, vestidor y baño
    muro('x', ZB + T / 2, -CX, CX, 1, [[-8.4, 1.3, 'v'], [1, 1.3, 'v'], [8, 1.3, 'v']]);
    muro('x', ZF - T / 2, -CX, CX, 1, [[-6.5, 1.4, 'p'], [-2.4, 1.3, 'v'], [0, 1.6, 'p'], [6.5, 1.4, 'p']]);
    muro('z', -CX + T / 2, ZB + T, ZF - T, 1, [[-3, 1.3, 'v'], [1.5, 1.4, 'p']]);
    muro('z', CX - T / 2, ZB + T, ZF - T, 1, [[-4.3, 1.3, 'v'], [1.6, 1.4, 'p']]);
    muro('z', -3.6, ZB + T, ZF - T, 1, [[-1.2, 1.2, 'p']], TI);
    muro('z', 3.6, ZB + T, ZF - T, 1, [[2.2, 1.2, 'p']], TI);
    muro('x', -2.6, 6, CX - T, 1, [[7.2, 1.1, 'p']], TI); muro('z', 6, ZB + T, -2.6, 1, [], TI);
    M(cajaT(2 * CX - .3, .05, ZF - ZB - .3, TX.madera, 0xd8c098, 1.2), 0, ALERO - .03, (ZB + ZF) / 2); // cielo raso del segundo piso
    // puerta principal de dos hojas, abiertas hacia adentro
    for (const sx of [-1, 1]) { const ho = cajaT(.97, 2.35, .07, TX.madera, 0x9a6a40, 1.2); ho.geometry.translate(sx * -.48, 0, 0); M(ho, sx * 1, 1.18, ZF - T - .05, sx * -1.2); }
    // ── escalera de madera junto a la oficina
    { const n = 18, run = (HZ1 - HZ0) / n; for (let k = 0; k < n; k++) { const hT = (k + 1) * P2 / n; M(cajaT(HX1 - HX0, hT, run + .01, TX.madera, 0xb07a4a, 1), (HX0 + HX1) / 2, hT / 2, HZ1 - (k + .5) * run); }
      suelo(HX0, HX1, HZ0, HZ1, piso + P2, piso + .05); col(HX0 - .05, (HZ0 + HZ1) / 2 - .8, .1, HZ1 - HZ0 - 1.6, 0, { m: .2 }); }
    // ── techo rojo, viga y mirador con su propio techo
    M(techoHip(2 * X1 + 1.8, ZV - ZA + 1.8, 3.4), 0, ALERO, (ZA + ZV) / 2);
    { const mw = 5.6, md = 4.6, y0 = ALERO + 1.2, mh = 3.2; M(cajaT(mw, mh, md, estuco, 0xffffff, 2.5), 0, y0 + mh / 2, -1.2);
      for (const [lx, lz, ry] of [[-1.3, -1.2 + md / 2 + .03, 0], [1.3, -1.2 + md / 2 + .03, 0], [-1.3, -1.2 - md / 2 - .03, 0], [1.3, -1.2 - md / 2 - .03, 0], [mw / 2 + .03, -1.2, Math.PI / 2], [-mw / 2 - .03, -1.2, Math.PI / 2]]) M(ventana(), lx, y0 + mh - 1.05, lz, ry);
      M(techoHip(mw + 1.2, md + 1.2, 1.7), 0, y0 + mh, -1.2); }
    // gradas de piedra al frente, hasta el camino
    const [px, pz] = W(0, ZV + .9), salto = piso - altura(px, pz); let largo = 0; anotar = false; // las gradas dependen del terreno de cada casa
    if (salto > .2) { const n = Math.min(9, Math.ceil(salto / .2)); largo = n * .32;
      for (let k = 0; k < n; k++) { const top = -(k + 1) * salto / (n + 1), hb = top + salto + .2; PLANO.propias.add(M(cajaT(4.2, hb, .32, F.piedra, 0xb8b0a0, 2), 0, top - hb / 2, ZV + .16 + k * .32)); }
      suelo(-2.1, 2.1, ZV, ZV + largo + .05, piso, piso - salto + .05); }

    // ── muebles ─────────────────────────────
    PLANO.muebles = g.children.length; PLANO.g = g;
    const mesa = (w, d, alto = .78, color = 0xd8b890) => { const b = new THREE.Group(), tb = cajaT(w, .07, d, madera, color, 1); tb.position.y = alto; b.add(tb); for (const [px2, pz2] of [[-w / 2 + .08, -d / 2 + .08], [w / 2 - .08, -d / 2 + .08], [-w / 2 + .08, d / 2 - .08], [w / 2 - .08, d / 2 - .08]]) { const p = caja(.07, alto, .07, 0x5a3a22); p.position.set(px2, alto / 2, pz2); b.add(p); } return b; };
    const sofa = (w, color) => { const b = new THREE.Group(), ba = caja(w, .42, .85, color); ba.position.y = .21; const re = caja(w, .5, .2, color); re.position.set(0, .62, -.33); b.add(ba, re); for (const sx of [-1, 1]) { const br = caja(.18, .55, .85, color); br.position.set(sx * (w / 2 - .09), .3, 0); b.add(br); } for (let k = 0; k < Math.round(w / .7); k++) { const co = caja(.55, .14, .6, 0xf2ece0); co.position.set(-w / 2 + .45 + k * .7, .49, .02); if (Math.abs(co.position.x) < w / 2 - .3) b.add(co); } return b; };
    const cama = (w, colcha) => { const b = new THREE.Group(), ma = cajaT(w, .4, 2.1, madera, 0xffffff, 1); ma.position.y = .2; const co = caja(w - .08, .2, 2, 0xf2efe8); co.position.y = .5; const fz = caja(w - .06, .06, 1.3, colcha); fz.position.set(0, .62, .35); const ca = cajaT(w, 1.2, .1, madera, 0xffffff, 1); ca.position.set(0, .6, -1.02); b.add(ma, co, fz, ca); for (const sx of (w > 1.4 ? [-1, 1] : [0])) { const al = caja(.55, .14, .35, 0xffffff); al.position.set(sx * w / 4, .67, -.75); b.add(al); } return b; };
    const velador = () => { const b = new THREE.Group(), v = cajaT(.5, .55, .42, madera, 0xffffff, 1); v.position.y = .28; const pie = cil(.05, .08, .3, 0xd9b46a, 8); pie.position.y = .7; const pan = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, .22, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0xf2e6cc, emissive: 0x000000, side: THREE.DoubleSide })); LUZ_CASA.push(pan.material); pan.position.y = .92; b.add(v, pie, pan); return b; };
    const planta = (al = .9) => { const b = new THREE.Group(), m = cil(.26, .19, .45, 0x9a5a3a, 10); m.position.y = .22; b.add(m); for (let k = 0; k < 3; k++) { const h2 = new THREE.Mesh(new THREE.IcosahedronGeometry(.32 - k * .05, 0), mat(k % 2 ? 0x3f7a2a : 0x5a9a38)); h2.position.set(Math.sin(k * 2.1) * .12, .55 + k * al * .28, Math.cos(k * 2.1) * .12); b.add(h2); } return b; };
    const mecedora = (ry) => { const b = new THREE.Group(), as = cajaT(.55, .06, .55, madera, 0xffffff, 1); as.position.y = .42; const re = cajaT(.55, .75, .06, madera, 0xffffff, 1); re.position.set(0, .82, -.28); re.rotation.x = -.15; b.add(as, re); for (const sx of [-1, 1]) { const pa = new THREE.Mesh(new THREE.TorusGeometry(.6, .025, 4, 16, 1.4), mat(0x5a3a22)); pa.rotation.set(0, Math.PI / 2, Math.PI * 1.5 - .7); pa.position.set(sx * .25, .62, 0); const br = caja(.06, .06, .5, 0x5a3a22); br.position.set(sx * .3, .68, 0); b.add(pa, br); for (const pz of [-.2, .2]) { const p = caja(.04, .42, .04, 0x5a3a22); p.position.set(sx * .25, .25, pz); b.add(p); } } b.rotation.y = ry; return b; };
    const alfombra = (w, d, c1, c2) => { const a2 = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: lienzo(256, 160, (c, ww, hh) => { c.fillStyle = c1; c.fillRect(0, 0, ww, hh); c.strokeStyle = c2; c.lineWidth = 8; c.strokeRect(12, 12, ww - 24, hh - 24); for (let i = 0; i < 5; i++) { c.fillStyle = [c2, '#f2efe8', '#2f6b3a'][i % 3]; c.beginPath(); c.moveTo(ww / 2, 30 + i * 16); c.lineTo(ww / 2 + 60 - i * 10, hh / 2); c.lineTo(ww / 2, hh - 30 - i * 16); c.lineTo(ww / 2 - 60 + i * 10, hh / 2); c.closePath(); c.fill(); } }, false) })); a2.rotation.x = -Math.PI / 2; return a2; };
    const bolsa = () => { const b = new THREE.Group(), bo = caja(.18, .27, .09, 0x151515); bo.position.y = .135; const et = caja(.1, .06, .005, 0xd9b46a); et.position.set(0, .16, .047); b.add(bo, et); return b; };
    const saco = () => { const s2 = new THREE.Mesh(new THREE.SphereGeometry(.32, 8, 6), mat(0xc8b48a)); s2.scale.set(1, 1.3, .85); s2.position.y = .4; return s2; };
    const hamaca = (largo, ejeZ = false) => { const ha = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, largo, 12, 1, true, ejeZ ? Math.PI * .65 : Math.PI * 1.15, Math.PI * .7), new THREE.MeshLambertMaterial({ map: lienzo(128, 64, (c, w2, h2) => { for (let y = 0; y < h2; y += 8) { c.fillStyle = ['#b3262a', '#d9b46a', '#2f6b3a', '#f2efe8'][y / 8 % 4]; c.fillRect(0, y, w2, 8); } }, false), side: THREE.DoubleSide })); if (ejeZ) ha.rotation.x = -Math.PI / 2; else ha.rotation.z = Math.PI / 2; return ha; };

    // COCINA Y COMEDOR (primer piso, izquierda)
    { const b = new THREE.Group(), ba = cajaT(4.4, .88, .62, madera, 0xf2ece0, 1); ba.position.y = .44; const cu = caja(4.5, .05, .68, 0x2e2e30); cu.position.y = .9; const la = caja(.6, .04, .42, 0x9aa6aa); la.position.set(1.2, .93, 0); const gr = cil(.02, .02, .35, 0xb8c0c4, 6); gr.position.set(1.2, 1.1, -.2);
      const co = caja(.75, .03, .6, 0x111111); co.position.set(-1.3, .93, 0); b.add(ba, cu, la, gr, co); for (const [hx, hz] of [[-.18, -.14], [.18, -.14], [-.18, .14], [.18, .14]]) { const ho = cil(.09, .09, .02, 0x333333, 10); ho.position.set(-1.3 + hx, .96, hz); b.add(ho); }
      const cf = cil(.08, .1, .28, 0x222222, 10); cf.position.set(.3, 1.06, -.1); const mo = cil(.07, .09, .22, 0x6a4024, 8); mo.position.set(-.2, 1.03, -.12); const ja = cil(.12, .12, .2, 0xf2eee6, 10); ja.position.set(1.85, 1.02, -.1); b.add(cf, mo, ja);
      mueble(b, -6.4, ZB + T + .33, 4.4, .62); }
    for (const [ax, aw] of [[-7.92, 1.35], [-4.97, 1.55]]) M(cajaT(aw, .75, .36, madera, 0xf2ece0, 1), ax, 2.15, ZB + T + .19);
    { const re = caja(.8, 1.85, .7, 0xe8ebee); mueble(re, -9.0 + .05, ZB + T + .4, .8, .7, 0, 0, .93); }
    { const b = mesa(2.2, 1); for (const k of [-1, 0, 1]) for (const sz of [-1, 1]) { const si = silla(sz > 0 ? Math.PI : 0); si.position.set(k * .72, 0, sz * .72); b.add(si); } const fr = cil(.18, .14, .14, 0xa86a3a, 10); fr.position.set(0, .88, 0); b.add(fr); for (let k = 0; k < 3; k++) { const f2 = new THREE.Mesh(new THREE.IcosahedronGeometry(.07, 0), mat([0xe08a20, 0xd8c040, 0x7aa030][k])); f2.position.set(-.06 + k * .06, .98, 0); b.add(f2); } mueble(b, -6.5, 2, 2.4, 2.2); }
    { const ap = cajaT(1.6, .9, .45, madera, 0xffffff, 1); mueble(ap, -CX + T + .25, -.8, 1.6, .45, 0, Math.PI / 2, .45); for (let k = 0; k < 3; k++) { const v = cil(.08, .07, .2, [0xf2eee6, 0x2a4a6a, 0xd9b46a][k], 8); M(v, -CX + T + .25, 1.0, -1.3 + k * .45); } }
    // SALA: chimenea de piedra, sofás, mesa de centro, librero y alfombra
    { const b = new THREE.Group(), ch = cajaT(2, 1.3, .8, F.piedra, 0xc8c0b0, 1.5); ch.position.y = .65; const ti = cajaT(1.1, H1 - 1.3, .55, F.piedra, 0xc8c0b0, 1.5); ti.position.set(0, 1.3 + (H1 - 1.3) / 2, -.12); const bo = caja(1.1, .7, .2, 0x1a1210); bo.position.set(0, .6, .33);
      const fu = new THREE.Mesh(new THREE.BoxGeometry(.7, .35, .1), new THREE.MeshBasicMaterial({ color: 0xff8a2a })); fu.position.set(0, .45, .4); const le = cil(.07, .07, .8, 0x5a3a22, 6); le.rotation.z = Math.PI / 2; le.position.set(0, .32, .36); b.add(ch, ti, bo, fu, le); mueble(b, -.6, ZB + T + .4, 2, .8); }
    M(alfombra(3.4, 2.4, '#8a2a24', '#d9b46a'), -.6, .07, -3.2);
    mueble(sofa(2.6, 0x7a5a3a), -.6, -1.5, 2.6, .9, 0, Math.PI);
    for (const sx of [-1, 1]) mueble(sofa(.95, 0x2f5a3a), -.6 + sx * 1.9, -3.3, .95, .9, 0, -sx * Math.PI / 2);
    { const b = mesa(1.2, .65, .42, 0x9a6a40), li = caja(.3, .05, .22, 0xb3262a); li.position.set(.2, .48, 0); const ta = cil(.05, .04, .09, 0xf2eee6, 8); ta.position.set(-.25, .5, 0); b.add(li, ta); mueble(b, -.6, -3.2, 1.2, .65); }
    { const b = new THREE.Group(), es = cajaT(1.8, 2.2, .4, madera, 0xb08050, 1); es.position.y = 1.1; b.add(es); for (let f = 0; f < 4; f++) for (let k = 0; k < 6; k++) { const lb = caja(.07, .3, .26, [0xb3262a, 0x2a4a6a, 0xd9b46a, 0x2f6b3a, 0x6a2a6a][(f + k) % 5]); lb.position.set(-.7 + k * .26, .4 + f * .5, .1); b.add(lb); } mueble(b, -3.6 + TI / 2 + .22, -4.4, 1.8, .4, 0, Math.PI / 2); }
    { const co = cajaT(1.2, .8, .35, madera, 0xffffff, 1); mueble(co, -1.9, ZF - T - .2, 1.2, .35, 0, 0, .4); M(planta(), -3.1, 0, ZF - T - .4); M(planta(), 1.4, 0, ZF - T - .4); }
    // OFICINA DEL CAFÉ: escritorio, mesa de catación, estante con bolsas Limphoria y sacos
    { const b = mesa(1.6, .75, .76, 0x9a6a40), lp = caja(.4, .02, .28, 0x333333); lp.position.set(0, .81, 0); const pa = caja(.4, .27, .02, 0x222222); pa.position.set(0, .94, -.13); pa.rotation.x = -.2; const ta = cil(.05, .04, .09, 0xf2eee6, 8); ta.position.set(.55, .84, .1); b.add(lp, pa, ta); const si = silla(Math.PI); si.position.set(0, 0, .65); b.add(si); mueble(b, 6.8, 3.2, 1.6, 1.4, 0, Math.PI); }
    { const b = new THREE.Group(), me = cil(.75, .75, .06, 0xb08050, 20); me.position.y = .78; const pi = cil(.12, .2, .75, 0x5a3a22, 8); pi.position.y = .38; b.add(me, pi); for (let k = 0; k < 6; k++) { const a2 = k / 6 * 6.283, ta = cil(.06, .045, .07, 0xf2eee6, 8); ta.position.set(Math.cos(a2) * .5, .85, Math.sin(a2) * .5); b.add(ta); } const ce = cil(.1, .08, .3, 0x9aa6aa, 10); ce.position.set(0, .96, 0); b.add(ce); mueble(b, 6, -.3, 1.5, 1.5); }
    { const b = new THREE.Group(), es = cajaT(2.6, 1.9, .4, madera, 0xb08050, 1); es.position.y = .95; b.add(es); for (let f = 0; f < 3; f++) for (let k = 0; k < 9; k++) { const bo = bolsa(); bo.position.set(-1.12 + k * .28, .2 + f * .6, .08); b.add(bo); } mueble(b, CX - T - .22, -.2, 2.6, .4, 0, -Math.PI / 2); }
    for (let k = 0; k < 4; k++) { const sa = saco(); sa.position.set(4.3 + (k % 2) * .62, k > 1 ? .55 : 0, -5.3 + (k > 1 ? .1 : 0)); M(sa, sa.position.x, sa.position.y, sa.position.z); } col(4.6, -5.3, 1.3, .7, 0, { m: .15 });
    // BAÑO DE ABAJO
    { const b = new THREE.Group(), ba = caja(.4, .4, .55, 0xf4f4f2); ba.position.y = .2; const ta = caja(.42, .45, .18, 0xf4f4f2); ta.position.set(0, .55, -.22); b.add(ba, ta); mueble(b, 9.0, -4.9, .45, .6, 0, -Math.PI / 2); }
    { const b = new THREE.Group(), pe = cil(.1, .14, .8, 0xf4f4f2, 10); pe.position.y = .4; const la = cil(.28, .2, .14, 0xf4f4f2, 14); la.position.y = .87; const es = caja(.6, .8, .03, 0x9ab8c8); es.position.set(0, 1.6, -.25); b.add(pe, la, es); mueble(b, 7.6, ZB + T + .3, .6, .5); }
    // CORREDOR: mecedoras, mesitas, macetas, hamaca y sacos de café
    for (const lx of [-8.7, -6.5, 5.5, 7.7]) mueble(mecedora(0), lx, ZF + .95, .7, .9); // pegadas a la pared: el corredor queda libre
    for (const lx of [-7.6, 6.6]) mueble(mesa(.6, .6, .5, 0x9a6a40), lx, ZF + .95, .6, .6);
    for (const lx of [-11.7, -4, 4, 11.7]) M(planta(), lx, 0, ZV - .55);
    for (const sx of [-1, 1]) for (const k of [1.5, 2.5]) M(planta(), sx * 11.7, 0, ladoP(k));
    { const x0 = -X1 + .25 + (2 * X1 - .5) / 9, x1 = -X1 + .25 + 2 * (2 * X1 - .5) / 9; const ha = hamaca(x1 - x0 - .4); g.add(ha); ha.position.set((x0 + x1) / 2, 1.5, ZV - .25); }
    for (let k = 0; k < 3; k++) M(saco(), 9.8 + k * .6, 0, ZF + .45);
    // SALA ALTA: rincón de lectura, mesa de juego y librero
    mueble(sofa(2.2, 0xb3262a), -1, -3.6, 2.2, .9, 1, 0);
    { const b = mesa(1, .6, .42, 0x9a6a40); mueble(b, -1, -2.4, 1, .6, 1); }
    M(alfombra(3, 2.2, '#2f5a3a', '#d9b46a'), -1, P2 + .02, -2.6);
    { const b = new THREE.Group(), es = cajaT(2.4, 2.2, .4, madera, 0xb08050, 1); es.position.y = 1.1; b.add(es); for (let f = 0; f < 4; f++) for (let k = 0; k < 8; k++) { const lb = caja(.07, .3, .26, [0xb3262a, 0x2a4a6a, 0xd9b46a, 0x2f6b3a, 0x6a2a6a][(f * 2 + k) % 5]); lb.position.set(-1 + k * .28, .4 + f * .5, .1); b.add(lb); } mueble(b, -1, ZB + T + .22, 2.4, .4, 1); }
    { const b = mesa(.9, .9, .74, 0x9a6a40); for (const sz of [-1, 1]) { const si = silla(sz > 0 ? Math.PI : 0); si.position.set(0, 0, sz * .62); b.add(si); } const ta = caja(.5, .02, .5, 0xf2efe8); ta.position.y = .79; b.add(ta); mueble(b, -1.2, 2.6, .9, 1.9, 1); }
    { const lp = new THREE.Group(), pie = cil(.03, .12, 1.5, 0x333333, 8); pie.position.y = .75; const pan = new THREE.Mesh(new THREE.CylinderGeometry(.16, .26, .3, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0xf2e6cc, emissive: 0x000000, side: THREE.DoubleSide })); LUZ_CASA.push(pan.material); pan.position.y = 1.6; lp.add(pie, pan); M(lp, -2.6, P2, -4.4); }
    // DORMITORIO PRINCIPAL
    mueble(cama(2, 0xb3262a), -6.5, ZB + T + 1.1, 2, 2.1, 1);
    for (const sx of [-1, 1]) mueble(velador(), -6.5 + sx * 1.35, ZB + T + .3, .5, .42, 1);
    { const ro = cajaT(1.8, 2.2, .6, madera, 0xc8a070, 1); mueble(ro, -CX + T + .32, -1, 1.8, .6, 1, Math.PI / 2, 1.1); }
    { const b = new THREE.Group(), to = cajaT(1.1, .75, .45, madera, 0xffffff, 1); to.position.y = .38; const es = caja(.7, .9, .03, 0x9ab8c8); es.position.set(0, 1.3, -.2); b.add(to, es); mueble(b, -4.6, ZF - T - .25, 1.1, .45, 1, Math.PI); }
    M(alfombra(2.2, 1.4, '#d9b46a', '#8a2a24'), -6.5, P2 + .02, -2.4);
    mueble(mecedora(Math.PI * .8), -8.6, 3.2, .7, .9, 1);
    // DORMITORIO DE VISITAS, VESTIDOR Y BAÑO DE ARRIBA
    mueble(cama(1.05, 0x2a5aa0), CX - T - 1.05, -1.4, 2.1, 1.05, 1, -Math.PI / 2);
    mueble(cama(1.05, 0x2f7a4a), CX - T - 1.05, 3.6, 2.1, 1.05, 1, -Math.PI / 2);
    mueble(velador(), CX - T - .3, .1, .42, .5, 1, -Math.PI / 2);
    { const ro = cajaT(1.6, 2.1, .6, madera, 0xc8a070, 1); mueble(ro, 3.6 + TI / 2 + .32, -.6, 1.6, .6, 1, Math.PI / 2, 1.05); }
    { const co = cajaT(1.2, .85, .5, madera, 0xffffff, 1); mueble(co, 4.8, ZB + T + .27, 1.2, .5, 1, 0, .43); const es = caja(.8, 1, .03, 0x9ab8c8); M(es, 4.8, P2 + 1.5, ZB + T + .03); }
    { const b = new THREE.Group(), ti = caja(1.7, .55, .8, 0xf4f4f2); ti.position.y = .28; const ag = caja(1.5, .02, .6, 0x7ac0d8); ag.position.y = .5; b.add(ti, ag); mueble(b, 8.3, ZB + T + .42, 1.7, .8, 1); }
    { const b = new THREE.Group(), ba = caja(.4, .4, .55, 0xf4f4f2); ba.position.y = .2; const ta = caja(.42, .45, .18, 0xf4f4f2); ta.position.set(0, .55, -.22); b.add(ba, ta); mueble(b, 6.5, -3.4, .45, .6, 1, Math.PI / 2); }
    { const b = new THREE.Group(), pe = cil(.1, .14, .8, 0xf4f4f2, 10); pe.position.y = .4; const la = cil(.28, .2, .14, 0xf4f4f2, 14); la.position.y = .87; b.add(pe, la); mueble(b, CX - T - .3, -3.5, .5, .5, 1); }
    // BALCÓN: mecedoras mirando al paisaje, mesitas, macetas y otra hamaca
    for (const lx of [-9.8, -8.2, -2.6, 2.6, 8.2, 9.8]) mueble(mecedora(0), lx, ZF + .95, .7, .9, 1);
    for (const lx of [-9, 9]) mueble(mesa(.55, .55, .5, 0x9a6a40), lx, ZF + .95, .55, .55, 1);
    for (const lx of [-4.5, 4.5]) M(planta(.7), lx, P2, ZV - .6);
    { const z0 = ladoP(2), z1 = ladoP(3), ha = hamaca(z1 - z0 - .4, true); g.add(ha); ha.position.set(X1 - .25, P2 + 1.4, (z0 + z1) / 2); }

    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(pc.x, piso, pc.z); g.rotation.y = rot; escena.add(g);
    { const [mx, mz] = W(0, (ZA + ZV) / 2 + largo / 2); marcarMascara(mx, mz, 2 * X1 + 2, ZV - ZA + largo + 2, rot, 2.5); }
    const [cx, cz] = W(0, (ZB + ZF) / 2), puerta = W(0, ZV + largo + 1.2);
    const abajo = { x: cx, z: cz, w: 2 * CX, d: ZF - ZB, c: cR, s: sR, piso, h: H1, rot, puerta, g, nombre: 'Casona de la finca' };
    CASAS.push(abajo, { ...abajo, piso: piso + P2, h: H2, nombre: 'Casona de la finca · segundo piso' });
    return abajo;
  })();
  for (let k = 0; k < 120; k++) azar(); // lo mismo que gastaba la casona de antes (sus macetas)
  // ── establo de tablas con calamina: tres pesebreras, caballos, heno y monturas
  const pe = P(-42, 22), dE = 10, wE = 16;
  const establo = casaHabitable({ x: pe.x, z: pe.z, w: wE, d: dE, h: 3.4, rot: rotF, texMuro: madera, color: 0xffffff, texTecho: TX.calamina, alto: 1.6, dw: 3.2, dh: 2.9, hoja: false, conPatio: false, pisoTex: F.tierra,
    amueblar: ({ M, mueble, xi, zi }) => {
      for (const lx of [-2.6, 2.6]) mueble(cajaT(.12, 1.5, 3.4, madera, 0xffffff, 1), lx, .75, -zi + 1.7, .12, 3.4); // divisiones de las pesebreras
      for (const lx of [-5.1, 0, 5.1]) { const pb = cajaT(1.8, .45, .5, madera, 0x9a7a5a, 1); mueble(pb, lx, .5, -zi + .3, 1.8, .5); const he = caja(1.6, .12, .4, 0xd8c070); M(he, lx, .76, -zi + .3); const pa = caja(1, .1, .5, 0x9a8a50); M(pa, lx + (lx ? .3 : -.4), .05, -zi + 1.8); }
      for (let k = 0; k < 7; k++) { const fa = caja(1.1, .48, .55, [0xd8c070, 0xc8b060, 0xe0cc80][k % 3]); mueble(fa, xi - .65 - (k % 2) * .6, .25 + Math.floor(k / 2) * .5 - (k > 5 ? .5 : 0), zi - 1.3 - Math.floor(k / 2) * .02 - (k % 2) * .6, 1.1, 1.2); }
      { const ri = cajaT(2.4, .1, .1, madera, 0xffffff, 1); M(ri, -xi + .15, 1.2, 1.2, Math.PI / 2); for (const z of [.4, 1.9]) { const mo = new THREE.Mesh(new THREE.SphereGeometry(.32, 8, 6, 0, 6.28, 0, 1.6), mat(0x5a2e18)); mo.scale.set(1, .6, 1.3); mo.position.set(-xi + .35, 1.2, z); M(mo, -xi + .35, 1.2, z); } }
      { const fa = new THREE.Mesh(new THREE.BoxGeometry(.2, .3, .2), new THREE.MeshLambertMaterial({ color: 0x332a10, emissive: 0x000000 })); M(fa, 0, 2.9, 0); LUZ_CASA.push(fa.material); }
      for (let k = 0; k < 2; k++) { const ba = cil(.28, .25, .7, 0x6a4a30, 10); mueble(ba, -xi + .5 + k * .65, .35, zi - .5, .55, .55); }
    } });
  establo.nombre = 'Establo';
  const ponerEstablo = (tipo, lx) => { const zi = dE / 2 - .3, [x, z] = aMundo(establo.x, establo.z, rotF, lx, -zi + 1.9), corral = { x, z, w: 4.2, d: 3, rot: rotF, piso: establo.piso + .06 };
    const an = animal(tipo); an.g.position.set(x, corral.piso, z); an.g.rotation.y = rotF + Math.PI / 2 + (azar() - .5) * .3; escena.add(an.g); FAUNA.push({ ...an, corral, base: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(x, 0, z), vel: .5, espera: azar() * 8 }); };
  ponerEstablo('caballo', -5.1); ponerEstablo('vaca', 0); ponerEstablo('caballo', 5.1);
  { const [x, z] = enFinca(-42, 2); const an = animal('caballo'); ponerEn(an.g, x, z); FAUNA.push({ ...an, base: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(x, 0, z), vel: .7, espera: 3 }); }
  { const [x, z] = enFinca(-22, 4); const an = animal('burro'); ponerEn(an.g, x, z); FAUNA.push({ ...an, base: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(x, 0, z), vel: .8, espera: 3 }); }
  // ── piscina en una terraza de piedra con borde de mármol, escaleras y tumbonas
  {
    const U0 = 22, U1 = 46, V0 = 2, V1 = 18, B = { u0: 28, u1: 41, v0: 8, v1: 14 }; // terraza y poza (en ejes de la finca)
    let yT = -1e9, yB = 1e9; for (const u of [U0, (U0 + U1) / 2, U1]) for (const v of [V0, (V0 + V1) / 2, V1]) { const y = altura(...enFinca(u, v)); yT = Math.max(yT, y); yB = Math.min(yB, y); }
    const top = yT + .9, fondo = top - 1.85, sup = top - .15, base = yB - .4, g = grupoL(0, 0, 0), alto = top - base;
    const caj = (u0, u1, v0, v1, y0, y1, tex, col, esc = 2) => { const o = cajaT(u1 - u0, y1 - y0, v1 - v0, tex, col, esc); o.position.set((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2); g.add(o); return o; };
    // terraza (cuatro bloques alrededor de la poza) con piso de madera
    for (const [u0, u1, v0, v1] of [[U0, U1, V0, B.v0], [U0, U1, B.v1, V1], [U0, B.u0, B.v0, B.v1], [B.u1, U1, B.v0, B.v1]]) { caj(u0, u1, v0, v1, base, top - .06, F.piedra, 0xffffff); caj(u0, u1, v0, v1, top - .06, top, F.marmol, 0xe6dccb, 1.6); }
    const azulejo = lienzo(128, 128, (c, w, h) => { c.fillStyle = '#3aa8c8'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { c.fillStyle = `rgb(${50 + azar() * 20},${170 + azar() * 25},${205 + azar() * 20})`; c.fillRect(x + 1, y + 1, 14, 14); } });
    caj(B.u0, B.u1, B.v0, B.v1, fondo - .3, fondo, azulejo, 0xffffff, 1.5);
    for (const [u0, u1, v0, v1] of [[B.u0, B.u1, B.v0, B.v0 + .05], [B.u0, B.u1, B.v1 - .05, B.v1], [B.u0, B.u0 + .05, B.v0, B.v1], [B.u1 - .05, B.u1, B.v0, B.v1]]) caj(u0, u1, v0, v1, fondo, top - .1, azulejo, 0xffffff, 1.5);
    const marmol = (u0, u1, v0, v1) => caj(u0, u1, v0, v1, top, top + .05, F.marmol, 0xf2eee6, 2);
    marmol(B.u0 - .4, B.u1 + .4, B.v0 - .4, B.v0); marmol(B.u0 - .4, B.u1 + .4, B.v1, B.v1 + .4); marmol(B.u0 - .4, B.u0, B.v0, B.v1); marmol(B.u1, B.u1 + .4, B.v0, B.v1);
    // escalera dentro de la poza (baja hacia el fondo) y escalera de la terraza
    const nE = 6; for (let k = 0; k < nE; k++) { const y1 = top - .25 - (k + 1) * (top - .25 - fondo) / (nE + 1); caj(B.u0 + .05, B.u0 + 2.4, B.v0 + .05, B.v0 + .45 * (k + 1), fondo, y1, azulejo, 0xe8f6ff, 1.5); }
    const nT = 5, salto = top - yB; for (let k = 0; k < nT; k++) caj(24, 27.4, V0 - (k + 1) * .5, V0 - k * .5, base, top - (k + 1) * salto / (nT + 1), F.piedra, 0xffffff);
    // parapeto bajo en el borde (menos en la escalera)
    for (const [u0, u1, v0, v1] of [[U0, 24, V0, V0 + .3], [27.4, U1, V0, V0 + .3], [U0, U1, V1 - .3, V1], [U0, U0 + .3, V0, V1], [U1 - .3, U1, V0, V1]]) caj(u0, u1, v0, v1, top, top + .45, F.piedra, 0xd8d0c0, 1.5);
    // agua
    const agua = new THREE.Mesh(new THREE.PlaneGeometry(B.u1 - B.u0, B.v1 - B.v0), AGUA.quieta(0x2fb4cc, 0x0c5f78)); agua.rotation.x = -Math.PI / 2; agua.position.set((B.u0 + B.u1) / 2, sup, (B.v0 + B.v1) / 2); agua.renderOrder = 2; g.add(agua); window.AGUA_PISCINA = agua;
    // tumbonas, sombrilla y mesita
    for (let k = 0; k < 4; k++) { const t = new THREE.Group(), cu = cajaT(.75, .12, 1.9, madera, 0xffffff, 1); cu.position.y = .35; const re = cajaT(.75, .1, .8, madera, 0xffffff, 1); re.rotation.x = .9; re.position.set(0, .6, -1.05); const co = caja(.7, .08, 1.8, [0xf2efe8, 0x2f6b3a][k % 2]); co.position.y = .45; t.add(cu, re, co); for (const [px, pz] of [[-.3, -.8], [.3, -.8], [-.3, .8], [.3, .8]]) { const p = caja(.06, .3, .06, 0x5a3a22); p.position.set(px, .15, pz); t.add(p); } t.position.set(B.u0 + 1 + k * 2.6, top, V0 + 2.6); t.rotation.y = Math.PI; g.add(t); }
    { const su = B.u0 - 3, sv = B.v1 + 2; const pa = cil(.05, .05, 2.8, 0xdddddd, 6); pa.position.set(su, top + 1.4, sv); const so = new THREE.Mesh(new THREE.ConeGeometry(1.9, .6, 12), new THREE.MeshLambertMaterial({ color: 0xe9dfc9 })); so.position.set(su, top + 2.8, sv); const me = cil(.4, .4, .05, 0xffffff, 12); me.position.set(su, top + .7, sv); g.add(pa, so, me); }
    // casita de la piscina: paredes claras y techo rojo a cuatro aguas, abierta hacia el agua, con barra, taburetes y toallas
    { const u0 = 41.9, u1 = 45.6, v0 = 6.6, v1 = 17.2, hC = 2.8, t = .2, uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, cL2 = Math.cos(rotL), sL2 = Math.sin(rotL);
      const pared = (a0, a1, b0, b1) => { caj(a0, a1, b0, b1, top, top + hC, TX.cal, 0xf4ecdc, 2.5); const [x, z] = enFinca((a0 + a1) / 2, (b0 + b1) / 2); COLISION.push({ x, z, w: (a1 - a0) / 2 + .3, d: (b1 - b0) / 2 + .3, c: cL2, s: sL2, casa: true, m: .3, top: top + hC + 1 }); };
      pared(u1 - t, u1, v0, v1); pared(u0, u1 - t, v0, v0 + t); pared(u0, u1 - t, v1 - t, v1);
      caj(u0 + .2, u1 - t, v0 + t, v1 - t, top, top + .04, TX.madera, 0xc8a070, 1.4); caj(u0, u1, v0, v1, top + hC - .05, top + hC, TX.madera, 0xd8c098, 1.2);
      for (const v of [v0 + .15, v1 - .15]) caj(u0, u0 + .3, v - .15, v + .15, top, top + hC, TX.madera, 0x6a4024, 1);
      caj(u0 - .1, u0 + .1, v0, v1, top + hC - .3, top + hC, TX.madera, 0x6a4024, 1); // viga del frente
      const te = TECHO.hip(v1 - v0 + 1.4, u1 - u0 + 1.6, 1.5); te.rotation.y = Math.PI / 2; te.position.set(uc - .1, top + hC, vc); g.add(te);
      // barra con taburetes
      caj(43.1, 43.65, 8.4, 14.6, top, top + 1.05, TX.madera, 0x8a5a36, 1); caj(42.95, 43.75, 8.3, 14.7, top + 1.05, top + 1.1, F.marmol, 0xf2eee6, 1.5);
      { const [x, z] = enFinca(43.375, 11.5); COLISION.push({ x, z, w: .45, d: 3.3, c: cL2, s: sL2 }); }
      for (let k = 0; k < 5; k++) { const ta = cil(.2, .2, .07, 0xb3262a, 12); ta.position.set(42.5, top + .75, 9 + k * 1.3); const pa2 = cil(.04, .05, .72, 0x333333, 6); pa2.position.set(42.5, top + .36, 9 + k * 1.3); g.add(ta, pa2); }
      for (let k = 0; k < 4; k++) { const va = cil(.04, .03, .18, [0xf2eee6, 0x2a4a6a, 0xd9b46a, 0x2f6b3a][k], 8); va.position.set(43.4, top + 1.2, 9.5 + k * 1.4); g.add(va); }
      // repisas con botellas y frascos de café, refrigeradora chica y toallas
      for (const y of [1.3, 1.9]) { caj(45.05, 45.4, 8.5, 14.5, top + y, top + y + .05, TX.madera, 0xffffff, 1); for (let k = 0; k < 9; k++) { const bo = cil(.05, .06, .26, [0x2a5a2a, 0x6a2a1a, 0x151515, 0xd9b46a][(k + y * 10 | 0) % 4], 8); bo.position.set(45.22, top + y + .18, 8.8 + k * .68); g.add(bo); } }
      caj(44.75, 45.4, 15.6, 16.6, top, top + 1.2, TX.cal, 0xe8ebee, 1); { const [x, z] = enFinca(45.07, 16.1); COLISION.push({ x, z, w: .55, d: .7, c: cL2, s: sL2 }); }
      for (let k = 0; k < 3; k++) caj(45.2, 45.38, 7.2 + k * .45, 7.55 + k * .45, top + .9, top + 1.6, TX.cal, [0xf2efe8, 0x2a8ab8, 0xd9b46a][k], 1);
      { const le = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .5), new THREE.MeshBasicMaterial({ map: cartel('LIMPHORIA', 1024, 200, '#2b1a10', '#d9b46a') })); le.rotation.y = -Math.PI / 2; le.position.set(u1 - t - .02, top + 2.35, vc); g.add(le); }
      { const fo = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf2e6cc, emissive: 0x000000 })); LUZ_CASA.push(fo.material); fo.position.set(uc, top + hC - .35, vc); g.add(fo); }
      const [cx, cz] = enFinca(uc, vc); CASAS.push({ x: cx, z: cz, w: u1 - u0, d: v1 - v0, c: cL2, s: sL2, piso: top, h: hC, rot: rotL, puerta: enFinca(u0 - 1.5, vc), nombre: 'Casita de la piscina' }); }
    sombra(g); agua.castShadow = agua.receiveShadow = false;
    // pisos (terraza, fondo, escaleras) y bordes que no se atraviesan
    const cL = Math.cos(rotL), sL = Math.sin(rotL), suelo = (u0, u1, v0, v1, y0, y1) => { const [x, z] = enFinca((u0 + u1) / 2, (v0 + v1) / 2); SUELOS.push({ x, z, c: cL, s: sL, w: (u1 - u0) / 2, d: (v1 - v0) / 2, y0, y1, r: Math.hypot(u1 - u0, v1 - v0) / 2 + 1 }); };
    suelo(U0, U1, V0, B.v0, top, top); suelo(U0, U1, B.v1, V1, top, top); suelo(U0, B.u0, B.v0, B.v1, top, top); suelo(B.u1, U1, B.v0, B.v1, top, top);
    suelo(B.u0, B.u1, B.v0, B.v1, fondo, fondo); suelo(B.u0, B.u0 + 2.4, B.v0, B.v0 + .45 * nE, top - .2, fondo + .25); suelo(24, 27.4, V0 - nT * .5, V0, yB + .05, top);
    const borde = (u0, u1, v0, v1) => { const [x, z] = enFinca((u0 + u1) / 2, (v0 + v1) / 2); COLISION.push({ x, z, w: (u1 - u0) / 2, d: (v1 - v0) / 2, c: cL, s: sL, top: top + .45 }); };
    borde(U0, 24, V0 - .1, V0 + .3); borde(27.4, U1, V0 - .1, V0 + .3); borde(U0, U1, V1 - .3, V1 + .1); borde(U0 - .1, U0 + .3, V0, V1); borde(U1 - .3, U1 + .1, V0, V1);
    for (const [u0, u1] of [[23.7, 24.1], [27.3, 27.7]]) borde(u0, u1, V0 - nT * .5, V0); // costados de la escalera
    { const [x, z] = enFinca((U0 + U1) / 2, (V0 + V1) / 2); marcarMascara(x, z, U1 - U0 + 2, V1 - V0 + 5, rotL, 2); CESPED_EXCLUIR.push({ x, z, w: (U1 - U0) / 2 + 1, d: (V1 - V0) / 2 + 3, c: cL, s: sL }); }
    const cA = Math.cos(a), sA = Math.sin(a);
    PISCINA = { top, sup, fondo, dentro(x, z, m = 0) { const dx = x - FINCA.x, dz = z - FINCA.z, u = dx * cA + dz * sA, v = -dx * sA + dz * cA; return u > B.u0 + m && u < B.u1 - m && v > B.v0 + m && v < B.v1 - m; },
      limitar(p) { const dx = p.x - FINCA.x, dz = p.z - FINCA.z; let u = dx * cA + dz * sA, v = -dx * sA + dz * cA; u = clamp(u, B.u0 + .35, B.u1 - .35); v = clamp(v, B.v0 + .35, B.v1 - .35); p.x = FINCA.x + u * cA - v * sA; p.z = FINCA.z + u * sA + v * cA; } };
  }
  // ── palmeras: tronco anillado y curvo, penachos de hojas largas
  {
    const hojaPalma = lienzo(128, 512, (c, w, h) => { c.strokeStyle = '#6a7a2a'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, 0); c.stroke();
      for (let y = 8; y < h - 10; y += 7) { const L = Math.sin(y / h * Math.PI) * (w / 2 - 6) + 6, g2 = 90 + azar() * 60; c.strokeStyle = `rgb(${40 + azar() * 30},${g2},${30 + azar() * 20})`; c.lineWidth = 3.5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w / 2 + s * L * .6, y + 6, w / 2 + s * L, y + 18); c.stroke(); } } }, false);
    const geoP = mergeGeometries(Array.from({ length: 11 }, (_, k) => { const f = new THREE.PlaneGeometry(1.5, 5.2, 1, 6), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 2.6) / 5.2; p.setZ(i, -t * t * 2.6); } return f.translate(0, 2.6, 0).rotateX(-1.05 - (k % 3) * .18).rotateY(k / 11 * 6.283 + azar() * .3).translate(0, 8.4, 0); }));
    const gt = (() => { // tronco con los anillos que deja cada hoja al caer: se ensancha de a poco y se corta de golpe
      const n = BAJA ? 26 : 56, g = new THREE.CylinderGeometry(1, 1, 8.6, BAJA ? 7 : 11, n), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), base = tronco(8.6, .3, .2, .55), q = base.attributes.position; base.dispose();
      for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 8.6 + .5, a = (t * (BAJA ? 13 : 28)) % 1, r = (.3 - .1 * t) * (1 + .5 * Math.exp(-t * 16)) * (.95 + .13 * a), k = Math.pow(t, 2) * .55; p.setXYZ(i, p.getX(i) * r + k, t * 8.6, p.getZ(i) * r); uv.setXY(i, uv.getX(i) * 2, t * 4.3); const c = .78 + .4 * a; col.set([c, c, c], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; })(), ga = mergeGeometries([[.3, 0], [.28, 1.3], [.31, 2.5], [.27, 3.8], [.3, 5.1]].map(([r, a], k) => new THREE.SphereGeometry(.17 + (k % 2) * .03, 8, 6).scale(1, 1.2, 1).translate(Math.cos(a) * r + .55, 8.22 - (k % 3) * .14, Math.sin(a) * r)));
    const sitios = [[20, 0], [48, 0], [20, 20], [48, 20], [36, 21], [-15.5, 8.5], [15.5, 8.5], [-15.5, 30], [15.5, 30]];
    for (let v = -60; v <= 0; v += 10) sitios.push([-3.6, v], [3.6, v]);
    plantar(geoP, mHoja(hojaPalma, { emissive: 0x0a1405 }), sitios.map(([u, v]) => [...enFinca(u + (azar() - .5) * .6, v), .85 + azar() * .35]), gt, new THREE.MeshLambertMaterial({ map: F.cortezaE, color: 0xfff0dc, emissive: 0x241e16, vertexColors: true }));
    plantar(ga, mat(0x6a5a2a), sitios.map(([u, v]) => [...enFinca(u, v), .85]));
    for (const [u, v] of sitios) { const [x, z] = enFinca(u, v); COLISION.push({ x, z, w: .35, d: .35, c: 1, s: 0 }); }
  }
  // ── caminos de piedra: de la pista a la casona y de la casona a la portada
  {
    const tramo = (pts, ancho = 3.2) => { const pos = [], uv = [], idx = []; let acc = 0, n = 0;
      for (let i = 0; i < pts.length - 1; i++) { const [u0, v0] = pts[i], [u1, v1] = pts[i + 1], L = Math.hypot(u1 - u0, v1 - v0), m = Math.max(1, Math.ceil(L / 3)), nu = -(v1 - v0) / L, nv = (u1 - u0) / L;
        for (let k = i ? 1 : 0; k <= m; k++) { const t = k / m, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t; for (const sd of [-1, 1]) { const [x, z] = enFinca(u + nu * sd * ancho / 2, v + nv * sd * ancho / 2); pos.push(x, altura(x, z) + .07, z); uv.push(sd > 0 ? ancho / 2 : 0, (acc + L * t) / 2); }
          if (n) idx.push((n - 1) * 2, (n - 1) * 2 + 1, n * 2, (n - 1) * 2 + 1, n * 2 + 1, n * 2); n++; marcarMascara(...enFinca(u, v), ancho + .6, ancho + .6, rotL, 1.2); }
        acc += L; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const me = new THREE.MeshLambertMaterial({ map: TX.empedrado, color: 0xd8d0c0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }); me.onBeforeCompile = sh => nevar(sh, .6); me.customProgramCacheKey = () => 'sendero'; const m = new THREE.Mesh(geo, me); m.receiveShadow = true; escena.add(m); };
    tramo([[0, -FINCA_V + 7.2], [0, 10.6]]);
    tramo([[12.4, 12], [17.5, 12], [17.5, -1.6], [25.7, -1.6]], 2.2); // a la terraza de la piscina
    tramo([[-12.4, 12], [-42, 12], [-42, 16.4]], 2.6); // al establo
    if (FINCA.portada) { const dx = FINCA.portada[0] - FINCA.x, dz = FINCA.portada[1] - FINCA.z, pu = dx * Math.cos(a) + dz * Math.sin(a), pv = -dx * Math.sin(a) + dz * Math.cos(a), sg = pu >= 0 ? 1 : -1;
      tramo([[sg * 12.4, 12], [sg * 17.5, 12], [sg * 17.5, Math.min(pv, 34)], [pu, pv]], 2.6);
      // portada de troncos con el letrero de la finca
      const ang2 = Math.atan2(pu, pv), g = new THREE.Group(); for (const s of [-1, 1]) { const po = cil(.22, .26, 5.2, 0x5a3a22, 8); po.position.set(s * 2.6, 2.6, 0); g.add(po); }
      const tr = cil(.2, .2, 6.2, 0x5a3a22, 8); tr.rotation.z = Math.PI / 2; tr.position.y = 4.9; const le = new THREE.Mesh(new THREE.PlaneGeometry(4.4, .8), new THREE.MeshBasicMaterial({ map: cartel('FINCA LIMPHORIA', 1024, 190, '#2b1a10', '#d9b46a'), side: THREE.DoubleSide })); le.position.set(0, 4.3, .1);
      g.add(tr, le); sombra(g); ponerEn(g, ...FINCA.portada); g.rotation.y = rotL + ang2; }
  }
  // ── la pista: franja angosta de pasto cortado con huellas de tierra, llantas blancas en el borde y manga de viento
  {
    const texPista = lienzo(256, 512, (c, w, h) => { c.fillStyle = '#6f8a3a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { const g2 = 100 + azar() * 70; c.fillStyle = `rgba(${60 + azar() * 40},${g2},${30 + azar() * 25},.5)`; c.fillRect(azar() * w, azar() * h, 1 + azar() * 2, 2 + azar() * 4); }
      for (const x of [.3, .7]) { const gr = c.createLinearGradient(w * x - 30, 0, w * x + 30, 0); gr.addColorStop(0, 'rgba(140,105,65,0)'); gr.addColorStop(.5, 'rgba(140,105,65,.85)'); gr.addColorStop(1, 'rgba(140,105,65,0)'); c.fillStyle = gr; c.fillRect(w * x - 30, 0, 60, h); } });
    const nU = Math.ceil(PISTA.largo / 6), pos = [], uv = [], idx = [], W2 = PISTA.ancho / 2;
    for (let i = 0; i <= nU; i++) { const u = -PISTA.largo / 2 + i * PISTA.largo / nU; for (let j = 0; j <= 4; j++) { const v = -W2 + j * W2 / 2, x = PISTA.x + Math.cos(a) * u - Math.sin(a) * v, z = PISTA.z + Math.sin(a) * u + Math.cos(a) * v; pos.push(x, altura(x, z) + .05, z); uv.push(j / 4, u / 24); } }
    for (let i = 0; i < nU; i++) for (let j = 0; j < 4; j++) { const k = i * 5 + j; idx.push(k, k + 1, k + 5, k + 1, k + 6, k + 5); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const matP = new THREE.MeshLambertMaterial({ map: texPista, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    // de cerca el dibujo de la pista se veía borroso: se le suma el grano de la foto del pasto (una repetición cada 2,2 m)
    matP.onBeforeCompile = s => { s.uniforms.uPastoP = TERRENO_U.uPasto; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D uPastoP;\nvoid main() {').replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= clamp(dot(texture2D(uPastoP, vMapUv * vec2(6., 11.)).rgb, vec3(.2126, .7152, .0722)) / 0.242, .35, 1.9);'); };
    const m = new THREE.Mesh(geo, matP); m.receiveShadow = true; escena.add(m);
    const llanta = new THREE.InstancedMesh(new THREE.TorusGeometry(.38, .14, 6, 12).rotateX(Math.PI / 2), mat(0xf2f2ee), 64), m4 = new THREE.Matrix4(); let n = 0;
    for (let u = -PISTA.largo / 2; u <= PISTA.largo / 2 && n < 62; u += 20) for (const s of [-1, 1]) { const v = s * (W2 + .5), x = PISTA.x + Math.cos(a) * u - Math.sin(a) * v, z = PISTA.z + Math.sin(a) * u + Math.cos(a) * v; m4.makeTranslation(x, altura(x, z) + .12, z); llanta.setMatrixAt(n++, m4); }
    llanta.count = n; escena.add(llanta); marcarMascara(PISTA.x, PISTA.z, PISTA.largo + 4, PISTA.ancho - 1, rotL, 2.5); // pasto cortado: sin matas sobre la pista
    for (const su of [-1, 1]) for (let k = -2; k <= 2; k++) { const fr = new THREE.Mesh(new THREE.PlaneGeometry(.7, 7), mat(0xf2f2ee)); fr.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - a); const u = su * (PISTA.largo / 2 - 8), v = k * 2.2, x = PISTA.x + Math.cos(a) * u - Math.sin(a) * v, z = PISTA.z + Math.sin(a) * u + Math.cos(a) * v; fr.position.set(x, altura(x, z) + .09, z); escena.add(fr); }
    { const g = new THREE.Group(), po = cil(.06, .08, 6, 0xdddddd, 6); po.position.y = 3; const ma = new THREE.Mesh(new THREE.CylinderGeometry(.35, .14, 2, 10, 4, true), new THREE.MeshLambertMaterial({ map: lienzo(64, 64, (c, w, h) => { for (let x = 0; x < w; x += 16) { c.fillStyle = (x / 16) % 2 ? '#f2f2ee' : '#ff6a1a'; c.fillRect(0, x, w, 16); } }, false), side: THREE.DoubleSide }));
      ma.rotation.z = Math.PI / 2; ma.position.set(1, 5.8, 0); g.add(po, ma); g.userData.manga = ma; const u = PISTA.largo / 2 + 4, v = -(W2 + 1.6), x = PISTA.x + Math.cos(a) * u - Math.sin(a) * v, z = PISTA.z + Math.sin(a) * u + Math.cos(a) * v; ponerEn(g, x, z); window.MANGA = g; }
    // las pistas de las haciendas: el mismo pasto cortado, llantas y manga, todas juntas en pocas llamadas de dibujo (sin azar())
    if (PISTAS.length) {
      const pos = [], uv = [], idx = [], ray = [], ll = [], mangas = [], palos = [], h2 = ANCHO_PISTA / 2, m4 = new THREE.Matrix4();
      for (const p of PISTAS) { const nU = Math.ceil(p.largo / 6), k0 = pos.length / 3, giro = new THREE.Matrix4().makeRotationY(-p.ang), punto = (u, v, dy) => { const [x, z] = puntoPista(p, u, v); return [x, altura(x, z) + dy, z]; };
        for (let i = 0; i <= nU; i++) { const u = -p.largo / 2 + i * p.largo / nU; for (let j = 0; j <= 4; j++) { pos.push(...punto(u, -h2 + j * h2 / 2, .05)); uv.push(j / 4, u / 24); } }
        for (let i = 0; i < nU; i++) for (let j = 0; j < 4; j++) { const k = k0 + i * 5 + j; idx.push(k, k + 1, k + 5, k + 1, k + 6, k + 5); }
        for (let u = -p.largo / 2; u <= p.largo / 2 + .1; u += p.largo / 10) for (const q of [-1, 1]) ll.push(punto(u, q * (h2 + .5), .12));
        for (const su of [-1, 1]) for (let k = -2; k <= 2; k++) { const f = new THREE.PlaneGeometry(7, .7).rotateX(-Math.PI / 2).applyMatrix4(giro); f.translate(...punto(su * (p.largo / 2 - 8), k * 2.2, .1)); ray.push(f); }
        { const [x, y, z] = punto(-p.sal * (p.largo / 2 - 14), h2 + 3.4, 0), po = new THREE.CylinderGeometry(.06, .08, 6, 6); po.translate(x, y + 3, z); palos.push(po); const mg = new THREE.CylinderGeometry(.35, .14, 2, 10, 4, true).rotateZ(Math.PI / 2); mg.translate(x + 1, y + 5.8, z); mangas.push(mg); }
        marcarMascara(p.x, p.z, p.largo + 4, ANCHO_PISTA - 1, -p.ang, 2.5); }
      const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gp.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gp.setIndex(idx); gp.computeVertexNormals(); const mp = new THREE.Mesh(gp, matP); mp.receiveShadow = true; escena.add(mp);
      const lls = new THREE.InstancedMesh(llanta.geometry, llanta.material, ll.length); ll.forEach((q, i) => lls.setMatrixAt(i, m4.makeTranslation(...q))); lls.frustumCulled = false; escena.add(lls);
      escena.add(new THREE.Mesh(mergeGeometries(ray), mat(0xf2f2ee)), new THREE.Mesh(mergeGeometries(palos), mat(0xdddddd)), new THREE.Mesh(mergeGeometries(mangas), window.MANGA.userData.manga.material));
    }
  }
  // ── árboles: hileras pegadas a la pista (se siente justa) y un cinturón de bosque alrededor de la finca
  {
    const guaba = [copaCards(8, 4.2, 3.4, 8.3, 5.2), tronco(7.5, .45, .28, .3)], euca = [copaCards(7, 2.6, 4.2, 13, 4.4), tronco(13, .4, .2, .15)];
    const ptsG = [], ptsE = [], ocupado = (x, z) => enCamino(x, z) > .05 || COLISION.some(q => Math.abs(q.x - x) < q.w + 4 && Math.abs(q.z - z) < q.w + 4 && Math.hypot(q.x - x, q.z - z) < Math.max(q.w, q.d) + 4) || (PISCINA && PISCINA.dentro(x, z, -8));
    const enParcela = (x, z) => [...PARCELAS.cafes, PARCELAS.platanal, PARCELAS.naranjos, PARCELAS.mangos].some(([u, v, lu, lv]) => { const dx = x - FINCA.x, dz = z - FINCA.z, uu = dx * Math.cos(a) + dz * Math.sin(a), vv = -dx * Math.sin(a) + dz * Math.cos(a); return Math.abs(uu - u) < lu / 2 + 3 && Math.abs(vv - v) < lv / 2 + 3; });
    for (let u = -PISTA.largo / 2 - 70; u <= PISTA.largo / 2 + 70; u += 6.5) for (const s of [-1, 1]) for (const [vb, alea] of [[12, 1.5], [17.5, 3.5]]) {
      if (s > 0 && Math.abs(u) < 7) continue; // el paso de la pista a la casona
      const v = s * (vb + azar() * alea), uu = u + (azar() - .5) * 2.5, x = PISTA.x + Math.cos(a) * uu - Math.sin(a) * v, z = PISTA.z + Math.sin(a) * uu + Math.cos(a) * v; if (ocupado(x, z) || muestra(RIO, x, z) > .25) continue;
      (azar() < .3 ? ptsE : ptsG).push([x, z, (vb > 12 ? .9 : .78) + azar() * .3]); }
    for (let k = 0; k < (MOVIL ? 160 : 260); k++) { const an = azar() * 6.283, r = 66 + azar() * 80, u = Math.cos(an) * r, v = Math.sin(an) * r, [x, z] = enFinca(u, v); if (v < -FINCA_V + 22 || enParcela(x, z) || ocupado(x, z) || pendiente(x, z) > .8) continue; (azar() < .35 ? ptsE : ptsG).push([x, z, .8 + azar() * .45]); }
    plantar(guaba[0], mHoja(H.follaje), ptsG, guaba[1], matCorteza); plantar(euca[0], mHoja(H.eucalipto), ptsE, euca[1], matCortezaE);
  }
  // las motos de la casa, estacionadas frente al corredor
  for (const [tipo, u] of [['kayo', -4.2], ['yz', 4.2]]) { const [x, z] = enFinca(u, 7.6); MOTOS_FINCA.push({ tipo, x, z, rot: rotF + (u > 0 ? .35 : -.35) }); }
  FINCA.casona = casona; FINCA.establo = establo;
}
/* cercas a la orilla de los caminos, por tramos: palos con alambre de púas o con travesaños de madera.
   Nunca sobre el camino (los vehículos pasan libres) ni en cruces, puentes, pueblos o junto a las casas */
{
  const TILE = 1200, tiles = new Map(), tileDe = (x, z) => { const k = Math.floor((x + MITAD) / TILE) + ',' + Math.floor((z + MITAD) / TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = { postes: [], alambre: [], tablas: [] }); return t; };
  const prob = BAJA ? .025 : MOVIL ? .035 : .045, cercaDe = (x, z) => Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 260 || Math.hypot(x - FINCA.x, z - FINCA.z) < 120 || CASERIOS.some(c => Math.hypot(x - c.x, z - c.z) < c.r + 45) || enPista(x, z) || Math.abs(x) > MITAD - 80 || Math.abs(z) > MITAD - 80;
  const estorba = (x, z) => distVia(x, z) < 1.2 || AGUA.aguaEn(x, z).profundidad > -.4 || CAMINOS.sueloPuente(x, z) !== null || CASAS.some(c => Math.abs(c.x - x) < 14 && Math.abs(c.z - z) < 14) || CORRALES.some(c => Math.hypot(c.x - x, c.z - z) < Math.hypot(c.w, c.d) / 2 + 2) || COLISION.some(q => !q.cerca && Math.abs(q.x - x) < q.w + 2.5 && Math.abs(q.z - z) < Math.max(q.w, q.d) + 2.5 && Math.hypot(q.x - x, q.z - z) < Math.max(q.w, q.d) + 2.5);
  let tramos = 0, metros = 0;
  for (const L of CAMINOS.LINEAS) {
    const P = L.p, n = P.length / 2, off = CAMINOS.ANCHO[L.t] / 2 + 1.6; if (n < 4) continue;
    let run = 0, lados = [], estilo = 0, previo = { '-1': null, '1': null }, acumulado = 0, colIni = { '-1': null, '1': null };
    const cerrar = sd => { const a = colIni[sd], b = previo[sd]; if (a && b && Math.hypot(b[0] - a[0], b[2] - a[2]) > 1) { const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, L2 = Math.hypot(b[0] - a[0], b[2] - a[2]), rot = Math.atan2(b[0] - a[0], b[2] - a[2]) - Math.PI / 2; COLISION.push({ x: mx, z: mz, w: L2 / 2 + .1, d: .28, c: Math.cos(rot), s: Math.sin(rot), cerca: true }); } colIni[sd] = null; };
    for (let i = 0; i < n; i++) {
      const x = P[i * 2], z = P[i * 2 + 1], i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), tx = P[i1 * 2] - P[i0 * 2], tz = P[i1 * 2 + 1] - P[i0 * 2 + 1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
      if (i > 0) acumulado += Math.hypot(x - P[i * 2 - 2], z - P[i * 2 - 1]);
      if (run <= 0) { for (const sd of [-1, 1]) { cerrar(sd); previo[sd] = null; } if (acumulado > 18) { acumulado = 0; if (azar() < prob && !cercaDe(x, z)) { run = 40 + azar() * 110; const r = azar(); lados = r < .4 ? [-1] : r < .8 ? [1] : [-1, 1]; estilo = azar() < .62 ? 0 : 1; tramos++; } } continue; }
      run -= Math.hypot(tx, tz) / 2;
      if (cercaDe(x, z)) { run = 0; continue; }
      for (const sd of lados) {
        const px = x + nx * off * sd, pz = z + nz * off * sd;
        if (estorba(px, pz)) { cerrar(sd); previo[sd] = null; continue; }
        const y = altura(px, pz), p = [px, y, pz], t = tileDe(px, pz); t.postes.push(px, y, pz, hash(px, pz));
        const a = previo[sd];
        if (a && Math.hypot(a[0] - px, a[2] - pz) < 9) { (estilo ? t.tablas : t.alambre).push([a, p]); metros += Math.hypot(a[0] - px, a[2] - pz); if (!colIni[sd]) colIni[sd] = a; if (Math.hypot(colIni[sd][0] - px, colIni[sd][2] - pz) > 10) { cerrar(sd); colIni[sd] = p; } }
        else { cerrar(sd); }
        previo[sd] = p;
      }
    }
    for (const sd of [-1, 1]) cerrar(sd);
  }
  const geoPoste = new THREE.CylinderGeometry(.06, .08, 1.45, 5).translate(0, .62, 0), matPoste = mat(0x6a4a30), matTabla = matTex(TX.madera, 0xd8c0a0), geoTabla = new THREE.BoxGeometry(1, .1, .05);
  const matAlambre = new THREE.LineBasicMaterial({ color: 0x4a4640, transparent: true, opacity: .8 }), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const t of tiles.values()) {
    const np = t.postes.length / 4; if (!np) continue;
    const ip = new THREE.InstancedMesh(geoPoste, matPoste, np);
    for (let k = 0; k < np; k++) { e.set((t.postes[k * 4 + 3] - .5) * .12, t.postes[k * 4 + 3] * 6, (hash(k, np) - .5) * .1); q.setFromEuler(e); m4.compose(v.set(t.postes[k * 4], t.postes[k * 4 + 1] - .05, t.postes[k * 4 + 2]), q, sc.set(1, .9 + t.postes[k * 4 + 3] * .25, 1)); ip.setMatrixAt(k, m4); }
    ip.computeBoundingSphere(); ip.castShadow = true; escena.add(ip);
    if (t.alambre.length) { const pos = []; for (const [a, b] of t.alambre) for (const hy of [.42, .78, 1.12]) { pos.push(a[0], a[1] + hy, a[2], b[0], b[1] + hy - .03, b[2]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); escena.add(new THREE.LineSegments(g, matAlambre)); }
    if (t.tablas.length) { const it = new THREE.InstancedMesh(geoTabla, matTabla, t.tablas.length * 2); let k = 0;
      for (const [a, b] of t.tablas) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], Lh = Math.hypot(dx, dz), L3 = Math.hypot(Lh, dy); for (const hy of [.5, 1.0]) { e.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Lh), 'YXZ'); q.setFromEuler(new THREE.Euler(0, Math.atan2(-dz, dx), Math.atan2(dy, Lh), 'YZX')); m4.compose(v.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + hy, (a[2] + b[2]) / 2), q, sc.set(L3 + .12, 1, 1)); it.setMatrixAt(k++, m4); } }
      it.computeBoundingSphere(); it.castShadow = true; escena.add(it); }
  }
  window.CERCAS = { tramos, metros: Math.round(metros) };
}
// motos de cross estacionadas: dos en la finca, algunas en el pueblo y en los caseríos (fuera de la pista, sobre tierra firme)
const MOTOS = [];
{
  const libreMoto = (x, z) => distVia(x, z) > .5 && AGUA.aguaEn(x, z).profundidad < -.6 && CAMINOS.sueloPuente(x, z) === null && pendiente(x, z) < .35
    && !COLISION.some(q => Math.abs(q.x - x) < q.w + 1.4 && Math.abs(q.z - z) < Math.max(q.w, q.d) + 1.4 && (() => { const dx = x - q.x, dz = z - q.z, u = dx * q.c - dz * q.s, w = dx * q.s + dz * q.c; return Math.abs(u) < q.w + 1 && Math.abs(w) < q.d + 1; })())
    && !MOTOS.some(m => Math.hypot(m.g.position.x - x, m.g.position.z - z) < 2.4);
  const poner = (tipo, x, z, rot) => { const g = crearMoto(tipo); g.position.set(x, sueloEn(x, z, altura(x, z) + 1), z); g.rotation.y = rot; g.rotation.z = -.16; escena.add(g); MOTOS.push({ g, tipo, ...g.userData, v: 0, vy: 0, lean: -.16, pitch: 0 }); };
  for (const m of MOTOS_FINCA) poner(m.tipo, m.x, m.z, m.rot);
  // pueblo: al costado de las tiendas
  let n = 0; for (const t of TIENDAS) { if (n >= 4) break; const rot = Math.atan2(t.pos.x - PUEBLO.x, t.pos.z - PUEBLO.z), lx = Math.cos(rot), lz = -Math.sin(rot);
    for (const s of [1, -1, 1.6, -1.6]) { const x = t.pos.x + lx * 4.2 * s, z = t.pos.z + lz * 4.2 * s; if (libreMoto(x, z)) { poner(n % 2 ? 'yz' : 'kayo', x, z, rot + Math.PI / 2 * Math.sign(s) + (azar() - .5) * .5); n++; break; } } }
  // caseríos: junto a la puerta de alguna casa
  CASERIOS.forEach((c, i) => { const casas = CASAS.filter(k => Math.hypot(k.x - c.x, k.z - c.z) < c.r + 25); const cuantas = c.tipo === 'village' ? 2 : i % 2 ? 1 : 0;
    for (let j = 0, hechas = 0; j < casas.length && hechas < cuantas; j++) { const k = casas[(j * 3 + i) % casas.length], [px, pz] = k.puerta, lx = Math.cos(k.rot), lz = -Math.sin(k.rot);
      for (const s of [2.6, -2.6, 3.6]) { const x = px + lx * s, z = pz + lz * s; if (libreMoto(x, z)) { poner((i + hechas) % 2 ? 'kayo' : 'yz', x, z, k.rot + (azar() - .5) * 1.2); hechas++; break; } } } });
}

// la mascota de la finca: Socio, un tigrecito que nunca crece. Pasea cerca de la casona y, si estás cerca, te sigue.
// el cuerpo de Socio es el cachorro de fauna/tigreCachorro.js (lo eligió el dueño, 4.20). Es el único tigre del juego.
function crearSocio() {
  const t = crearTigreCachorro(THREE, { calidad: NIVEL === 'baja' || MOVIL ? 'baja' : 'alta', sombras: NIVEL !== 'baja' });
  const raiz = new THREE.Group(), talla = new THREE.Group(); talla.scale.setScalar(.8); talla.add(t.grupo); raiz.add(talla); // a la talla de Socio (~0,5 m a la cruz)
  const P = t.partes, nodos = []; P.cola.rotation.x = 0; // la cola la mueve Socio
  for (let n = P.cola.children.find(o => o.isGroup); n; n = n.children.find(o => o.isGroup)) nodos.push(n);
  let parpadeo = 3; const anim = dt => { parpadeo -= dt; P.ojos.forEach(o => o.scale.y = parpadeo < 0 ? .1 : 1); if (parpadeo < -.15) parpadeo = 2 + Math.random() * 4; };
  // mismas piezas que usaban las poses de Socio: patas [izq-del, der-del, izq-tras, der-tras] y 4 tramos de cola
  raiz.userData = { cuerpoG: t.grupo.children[0], cabeza: P.cabeza, patas: [1, 0, 3, 2].map(i => P.patas[i].cadera), cola: [0, 2, 4, 6].map(i => nodos[i]).filter(Boolean), anim };
  return raiz;
}
const TIGRE = (() => { const g = crearSocio(), [x, z] = enFinca(2.5, 3); g.position.set(x, sueloEn(x, z, altura(x, z) + 2), z); g.rotation.y = -PISTA.ang; escena.add(g);
  const etiqueta = new THREE.Sprite(new THREE.SpriteMaterial({ map: cartel('Socio', 512, 96, 'rgba(10,10,10,0.6)'), depthTest: false })); etiqueta.scale.set(1.7, .32, 1); etiqueta.position.y = 1.25; etiqueta.visible = false; g.add(etiqueta);
  return { g, ...g.userData, etiqueta, nombre: 'Socio', casa: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(x, 0, z), espera: 3, fase: 0, sentado: 0, juega: 0, v: 0 }; })();

// la Ford Raptor de la finca, estacionada al costado del patio. Su caja de choque vive en COLISION y se mueve con ella
const enCaja = (c, x, z, m = 0) => { const dx = x - c.x, dz = z - c.z, u = dx * c.c - dz * c.s, w = dx * c.s + dz * c.c; return Math.abs(u) < c.w + m && Math.abs(w) < c.d + m; };
const RAP = (() => {
  const g = crearRaptor(); escena.add(g);
  const col = { x: 0, z: 0, w: 1.22, d: 3.35, c: 1, s: 0, carro: true }; COLISION.push(col);
  const r = { g, ...g.userData, col, v: 0, vy: 0, y: 0, yaw: 0, dir: 0, pitch: 0, roll: 0, suelo: true, montada: false };
  r.actualizarCol = () => { col.x = g.position.x; col.z = g.position.z; col.c = Math.cos(r.yaw); col.s = Math.sin(r.yaw); };
  // ¿cabe aquí? (sin paredes, agua, piscina ni motos bajo la carrocería)
  r.cabe = (x, z, yaw, yRef, holg = .35, cuesta = .42) => { const fx = Math.sin(yaw), fz = Math.cos(yaw), lx = Math.cos(yaw), lz = -Math.sin(yaw);
    if (pendiente(x, z) > cuesta) return false;
    for (const s of [-3.1, -1.55, 0, 1.55, 3.1]) for (const l of [-1.1, 0, 1.1]) { const px = x + fx * s + lx * l, pz = z + fz * s + lz * l;
      if (PISCINA?.dentro(px, pz, 1) || AGUA.aguaEn(px, pz).superficieY - sueloEn(px, pz, yRef) > .3) return false;
      if (COLISION.some(c => c !== col && enCaja(c, px, pz, holg) && !(c.top !== undefined && yRef - 1.5 > c.top - .2))) return false;
      if (MOTOS.some(m => !m.montada && Math.hypot(m.g.position.x - px, m.g.position.z - pz) < 1.3)) return false; }
    return true; };
  r.aparcar = (x, z, yaw, yRef) => { r.yaw = yaw; r.y = sueloEn(x, z, yRef); r.v = r.vy = 0; r.dir = 0; g.position.set(x, r.y, z); r.posar(1); r.actualizarCol(); g.visible = true; };
  // apoya las cuatro ruedas en el terreno: cabeceo y alabeo
  r.posar = k => { const x = g.position.x, z = g.position.z, fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), lx = Math.cos(r.yaw), lz = -Math.sin(r.yaw), yR = r.y + 1.5;
    const h = (a, b) => sueloEn(x + lx * a + fx * b, z + lz * a + fz * b, yR), fl = h(1.08, 2.05), fr = h(-1.08, 2.05), bl = h(1.08, -2.05), br = h(-1.08, -2.05);
    r.hRuedas = (fl + fr + bl + br) / 4; r.pitch = lerp(r.pitch, Math.atan2((fl + fr - bl - br) / 2, 4.1), k); r.roll = lerp(r.roll, Math.atan2((fl + bl - fr - br) / 2, 2.16), k);
    if (k === 1) { r.y = r.hRuedas; g.position.y = r.y; } g.rotation.set(-r.pitch, r.yaw, r.roll); };
  const a = PISTA.ang, rotF = Math.PI - a;
  const sitios = [[-14, 7, rotF], [-14, 12, rotF], [14, 6, rotF], [-20, 2, rotF], [-9, -4, rotF], [9, -6, rotF], [-28, 10, rotF + Math.PI / 2]];
  let ok = null; for (const [u, v, rot] of sitios) { const [x, z] = enFinca(u, v); if (r.cabe(x, z, rot, altura(x, z) + 3, .6)) { ok = [x, z, rot]; break; } }
  ok ??= (() => { const [x, z] = enFinca(-14, 7); return [x, z, rotF]; })();
  r.aparcar(ok[0], ok[1], ok[2], altura(ok[0], ok[1]) + 3); r.casa = ok;
  return r; })();

// cóndores y gavilanes planeando sobre las crestas: cuerpo, cola y alas con plumas en la punta
const AVES = [];
const alaGeo = (env, cuerda) => { const f = new THREE.Shape(); f.moveTo(0, cuerda * .5); f.lineTo(env * .55, cuerda * .45); for (let k = 0; k <= 5; k++) { const x = env * (.6 + k * .08), y = cuerda * (.4 - k * .05); f.lineTo(x, y); f.lineTo(x + env * .03, y - cuerda * .35); } f.lineTo(env * .5, -cuerda * .45); f.lineTo(0, -cuerda * .5);
  const q = new THREE.ShapeGeometry(f); q.rotateX(Math.PI / 2); return q; }; // borde de ataque hacia +z (adelante)
for (let i = 0; i < 10; i++) {
  const condor = i < 3, col = condor ? 0x141210 : 0x4a3424, env = condor ? 1.55 : .75, g = new THREE.Group(), mA = mat(col, { side: THREE.DoubleSide, flatShading: false }), geo = alaGeo(env, condor ? .55 : .3);
  const a1 = new THREE.Mesh(geo, mA), a2 = new THREE.Mesh(geo, mA); a2.scale.x = -1; const cu = capsula(condor ? .13 : .07, condor ? .6 : .3, col, 8); cu.rotation.x = Math.PI / 2;
  const cola = new THREE.Mesh(new THREE.ConeGeometry(condor ? .18 : .1, condor ? .4 : .25, 6), matS(col)); cola.rotation.x = -Math.PI / 2; cola.position.z = condor ? -.5 : -.28; cola.scale.y = .3;
  const ca = bola(condor ? .08 : .05, condor ? 0x8a5a4a : 0x6a5040, 8); ca.position.z = condor ? .48 : .24; g.add(a1, a2, cu, cola, ca);
  if (condor) { const collar = new THREE.Mesh(new THREE.TorusGeometry(.1, .04, 6, 12), matS(0xf2efe8)); collar.position.z = .38; g.add(collar); for (const a of [a1, a2]) { const blanco = new THREE.Mesh(alaGeo(env * .55, .2), mat(0xe8e2d6, { side: THREE.DoubleSide })); blanco.position.set(0, .01, -.12); a.add(blanco); } }
  const cx = (azar() * 2 - 1) * 4000, cz = (azar() * 2 - 1) * 4000; escena.add(g); AVES.push({ g, a1, a2, cx, cz, r: 60 + azar() * 140, h: altura(cx, cz) + 120 + azar() * 200, f: azar() * 6.28, v: .15 + azar() * .15 });
}

/* ───────────── jugador ───────────── */
// protagonista propio de Limphoria: el duende del café (mundo/duende.js): bajito y robusto, de piel tostada, barba de hojas de cafeto,
// poncho añil tejido, sombrero de paja piurano, ojotas y su taza blanca colgada a la cintura
const DUENDE_MALLAS = await DUENDE;
function protagonista() {
  azar(); personaN++; // el protagonista anterior gastaba un número de la semilla: se gasta igual para que el mundo no se mueva
  const g = crearDuende(DUENDE_MALLAS, { detalle: DET > 1 ? 2 : 1, baja: BAJA }); g.userData.anim = animarDuende(g); PIELES.add(g);
  // su entorno: motitas doradas, como el aroma del café (una sola llamada de dibujo)
  const n = 12, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const brillo = lienzo(32, 32, (c, w) => { const r = c.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,244,205,1)'); r.addColorStop(.4, 'rgba(255,200,90,.55)'); r.addColorStop(1, 'rgba(230,150,40,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); }, false);
  const chispas = new THREE.Points(geo, new THREE.PointsMaterial({ map: brillo, size: .02, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd98a }));
  chispas.frustumCulled = false; chispas.userData.fase = Array.from({ length: n }, (_, i) => [i / n * 6.28, .42 + (i % 4) * .08, .1 + (i % 7) * .18, .5 + (i % 5) * .12]); g.add(chispas); g.userData.chispas = chispas;
  return g;
}
function moverChispas(t) { const c = jugador.userData.chispas, p = c.geometry.attributes.position; c.userData.fase.forEach(([a, r, y, v], i) => { const an = a + t * v; p.setXYZ(i, Math.cos(an) * r, y + ((t * .25 * v + a) % 1.7), Math.sin(an) * r); }); p.needsUpdate = true; }
const jugador = protagonista(); escena.add(jugador);
const J = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, suelo: true, agachado: false, aliento: 1, primera: false, agua: 'tierra', aire: 40, tSalp: 0 };
const AIRE_MAX = 40; jugador.rotation.order = 'YXZ';
const camAng = { yaw: Math.PI, pitch: .25, dist: 5.6 }; let camManual = 0;

/* ───────────── avioneta ───────────── */
const avion = new THREE.Group();
{ // el modelo (rojo, ala baja, ruedas fijas) está en mundo/avioneta3d.js
  const m = crearAvioneta({ fino: !BAJA }), ojo = new THREE.Object3D(); ojo.position.set(0, 2.76, -EJE_RUEDAS + .2); m.cuerpo.add(ojo); // desde dónde mira el piloto
  avion.add(m.g); Object.assign(avion.userData, m, { ojo }); escena.add(avion); document.fonts?.load?.('700 34px Overlock').then(repintar, () => {});
}
const A = { vel: 0, acel: 0, enSuelo: true, caida: 0, cam: 0, oy: 0, op: 0, rota: 0 }; // rota: segundos que faltan para que el mecánico la repare
const EJE_Y = new THREE.Vector3(0, 1, 0);
const fwd = new THREE.Vector3(), arriba = new THREE.Vector3(), derecha = new THREE.Vector3();
const pistaDe = id => id ? PISTAS.find(p => p.id === id) || null : null;
function avionEnPista(id = null) { // en la cabecera de tu finca o en la de una hacienda, mirando hacia donde se despega
  const p = pistaDe(id), P = p || PISTA, sal = p ? p.sal : 1, [x, z] = puntoPista(P, -sal * (P.largo / 2 - (p ? 14 : 30)), 0);
  avion.position.set(x, altura(x, z), z); avion.quaternion.setFromEuler(new THREE.Euler(0, Math.PI / 2 - P.ang + (sal < 0 ? Math.PI : 0), 0)); A.vel = 0; A.acel = 0; A.enSuelo = true; A.caida = 0;
}

// solo a la vista (el manejo no cambia): en tierra se sienta sobre la rueda de cola y levanta la cola al tomar velocidad; el duende pilota de verdad y se ve al volar
function posarAvion(dt) { const u = avion.userData; jugador.userData.chispas.visible = E.modo === 'pie' && !J.moto && !J.carro; const meta = A.enSuelo && !(A.rota > 0) ? -INCLINA * (1 - clamp((A.vel - 9) / 13, 0, 1)) : 0;
  u.cuerpo.rotation.x = lerp(u.cuerpo.rotation.x, meta, 1 - Math.exp(-dt * 5)); const va = E.modo === 'avion', p = va ? u.asiento : null; if (va && jugador.parent !== p) { p.add(jugador); jugador.position.set(0, 0, 0); jugador.rotation.set(0, 0, 0); jugador.scale.setScalar(ASIENTO_AVION); jugador.userData.anim.fijar('avion'); } else if (!va && jugador.parent === u.asiento) { escena.add(jugador); jugador.scale.setScalar(1); jugador.rotation.set(0, J.yaw, 0); jugador.userData.anim.fijar('quieto'); }
  if (va) { jugador.visible = A.cam === 0; if (jugador.visible) jugador.userData.anim.paso(dt, { modo: 'avion', v: 0, vy: fwd.y * 20, timon: clamp(derecha.y * 1.4, -1, 1) }); } }
const ASIENTO_AVION = .94;

/* ───────────── entrada (teclado, mouse, táctil, gamepad) ───────────── */
const T = {}; const pulsado = k => !!T[k];
addEventListener('keydown', e => { if (e.repeat) return; T[e.code] = true; tecla(e.code); }); addEventListener('keyup', e => T[e.code] = false);
// ── vista con mouse o lápiz (PC): puntero bloqueado o arrastre ──
let arrastre = null;
const lienzoEl = $('#lienzo');
function bloquearPuntero() { if (E.modo !== 'pie' || document.pointerLockElement || panelAbierto()) return; try { const r = lienzoEl.requestPointerLock?.(); r?.catch?.(() => {}); } catch {} }
lienzoEl.addEventListener('pointerdown', e => { if (!jugando || e.pointerType === 'touch') return; arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY }; bloquearPuntero(); });
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  if (document.pointerLockElement === lienzoEl) { const mx = e.movementX || 0, my = e.movementY || 0; if (Math.abs(mx) < 300 && Math.abs(my) < 300) mirar(mx, my); return; } // descarta saltos espurios del navegador
  if (!arrastre || e.pointerId !== arrastre.id) return;
  if (!(e.buttons & 1)) { arrastre = null; return; } // se soltó fuera de la ventana
  mirar(e.clientX - arrastre.x, e.clientY - arrastre.y); arrastre.x = e.clientX; arrastre.y = e.clientY;
});
const soltarArrastre = e => { if (arrastre && e.pointerId === arrastre.id) arrastre = null; };
addEventListener('pointerup', soltarArrastre); addEventListener('pointercancel', soltarArrastre);
addEventListener('wheel', e => { camAng.dist = clamp(camAng.dist + e.deltaY * .01, 3, 14); }, { passive: true });
function mirar(dx, dy) {
  const k = OPC.sens || 1; dx *= k; dy *= k; // sensibilidad elegida en Ajustes
  if (E.modo === 'avion') { A.oy = clamp(A.oy - dx * .006, -Math.PI, Math.PI); A.op = clamp(A.op + dy * .004, -.25, .9); return; } // mirar alrededor de la avioneta
  camManual = performance.now(); camAng.yaw -= dx * .0045; camAng.pitch = clamp(camAng.pitch + dy * .0035, -.6, 1.2);
}
// ── táctil: eventos de toque con identificador propio por dedo ──
// dedo en la mitad izquierda = joystick donde toque; cualquier otro dedo libre = mover la vista.
// Cada evento verifica la lista real de dedos en pantalla, así ningún estado queda trabado.
const JOY = { x: 0, y: 0, id: null, cx: 0, cy: 0 };
const VISTA = { id: null, x: 0, y: 0 };
const joyEl = $('#joy'), joyP = joyEl.querySelector('i');
function joyInicio(id, x, y) { JOY.id = id; JOY.cx = x; JOY.cy = y; const r = joyEl.offsetWidth / 2 || 60; joyEl.style.left = (x - r) + 'px'; joyEl.style.top = (y - r) + 'px'; joyEl.style.bottom = 'auto'; joyEl.classList.add('activo'); joyMover(x, y); }
function joyMover(x, y) { const R = 60, dx = (x - JOY.cx) / R, dy = (y - JOY.cy) / R, m = Math.min(1, Math.hypot(dx, dy)), a = Math.atan2(dy, dx); JOY.x = Math.cos(a) * m; JOY.y = Math.sin(a) * m; joyP.style.transform = `translate(${JOY.x * 44}px,${JOY.y * 44}px)`; }
function joySoltar() { if (JOY.id === null && !JOY.x && !JOY.y) return; JOY.id = null; JOY.x = JOY.y = 0; joyP.style.transform = ''; joyEl.classList.remove('activo'); joyEl.style.left = joyEl.style.top = joyEl.style.bottom = ''; }
function soltarTodo() { joySoltar(); VISTA.id = null; arrastre = null; for (const k in BOT) BOT[k] = false; T.Space = false; }
const INTERACTIVO = 'button, a, input, select, label, textarea, .palanca, #minimapa, .panel, .inicio';
const toqueLibre = t => !(t.target instanceof Element && t.target.closest(INTERACTIVO));
function sanear(lista) { // suelta dedos que el navegador ya no reporta (avisos del sistema, gestos, cambio de app)
  const vivos = new Set(Array.from(lista, t => t.identifier));
  if (JOY.id !== null && !vivos.has(JOY.id)) joySoltar();
  if (VISTA.id !== null && !vivos.has(VISTA.id)) VISTA.id = null;
}
document.addEventListener('touchstart', e => {
  sanear(e.touches); if (!jugando || panelAbierto()) return;
  let usado = false;
  for (const t of e.changedTouches) {
    if (!toqueLibre(t)) continue; usado = true;
    const puedeJoy = !(INCL.on && E.modo !== 'pie');
    if (t.clientX < innerWidth * .5 && JOY.id === null && puedeJoy) joyInicio(t.identifier, t.clientX, t.clientY);
    else if (VISTA.id === null) { VISTA.id = t.identifier; VISTA.x = t.clientX; VISTA.y = t.clientY; }
  }
  if (usado && e.cancelable) e.preventDefault(); // sin zoom, sin desplazamiento, sin clic fantasma
}, { passive: false });
document.addEventListener('touchmove', e => {
  let usado = false;
  for (const t of e.changedTouches) {
    if (t.identifier === JOY.id) { joyMover(t.clientX, t.clientY); usado = true; }
    else if (t.identifier === VISTA.id) { mirar((t.clientX - VISTA.x) * 1.15, (t.clientY - VISTA.y) * 1.15); VISTA.x = t.clientX; VISTA.y = t.clientY; usado = true; }
  }
  if (usado && e.cancelable) e.preventDefault();
}, { passive: false });
const finToque = e => { for (const t of e.changedTouches) { if (t.identifier === JOY.id) joySoltar(); if (t.identifier === VISTA.id) VISTA.id = null; } sanear(e.touches); };
document.addEventListener('touchend', finToque); document.addEventListener('touchcancel', finToque);
addEventListener('gesturestart', e => e.preventDefault()); // Safari: sin pellizco para hacer zoom
addEventListener('blur', () => { soltarTodo(); for (const k in T) T[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { soltarTodo(); for (const k in T) T[k] = false; } });
// opciones de manejo (se guardan en el navegador)
const OPC = (() => { try { return Object.assign({ vuelo: 'real', mando: 'botones', invertir: false, sens: 1 }, JSON.parse(localStorage.getItem('limphoria-opc')) || {}); } catch { return { vuelo: 'real', mando: 'botones', invertir: false, sens: 1 }; } })();
const guardarOpc = () => { try { localStorage.setItem('limphoria-opc', JSON.stringify(OPC)); } catch {} };
// inclinar el celular: la gravedad, pasada a coordenadas de pantalla, da el giro (como un volante) y la nariz (hacia ti = subir)
const INCL = { on: false, x: 0, y: 0, p0: 0, s: 1, g: null, pend: false };
addEventListener('devicemotion', e => {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  const th = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
  INCL.g = [a.x * Math.cos(th) - a.y * Math.sin(th), a.x * Math.sin(th) + a.y * Math.cos(th), a.z];
  if (INCL.pend) calibrar();
});
function calibrar() { if (!INCL.g) { INCL.pend = true; return; } const [, sy, sz] = INCL.g; INCL.s = sy < 0 ? -1 : 1; INCL.p0 = Math.atan2(sz * INCL.s, sy * INCL.s); INCL.pend = false; }
function leerInclinacion() {
  if (!INCL.on || !INCL.g) { INCL.x = INCL.y = 0; return; }
  const [sx, sy, sz] = INCL.g.map(v => v * INCL.s), dz = (v, d, m) => Math.sign(v) * clamp((Math.abs(v) - d) / (m - d), 0, 1);
  INCL.x = dz(Math.atan2(sx, sy), .05, .6); INCL.y = -dz(Math.atan2(sz, sy) - INCL.p0, .06, .5);
}
async function pedirInclinacion() {
  const DM = window.DeviceMotionEvent; if (!DM) return false;
  if (typeof DM.requestPermission === 'function') { try { return (await DM.requestPermission()) === 'granted'; } catch { return false; } }
  return true;
}
function aplicarOpc() {
  INCL.on = TACTIL && OPC.mando === 'inclinar';
  const t = $('#tactil'); t.classList.toggle('real', OPC.vuelo === 'real'); t.classList.toggle('inclinar', INCL.on);
  $('#teclas').classList.toggle('real', OPC.vuelo === 'real'); $('#centrar').hidden = !INCL.on;
}
const BOT = {};
// el botón principal es solo un símbolo; cuando sirve para algo, muestra la palabra (Subir, Hablar, Mercado, Bajar…)
const ROTULOS = { pie: $('#tactil .a-pie [data-k=usar]'), aire: $('#tactil .en-vuelo [data-k=usar]') };
function rotuloUsar(t, donde = 'pie') { const b = ROTULOS[donde], sp = b.querySelector('span'); if (sp.textContent !== t) sp.textContent = t; const si = t !== 'Usar' && t !== ''; if (b.classList.contains('con-accion') !== si) b.classList.toggle('con-accion', si); }
document.querySelectorAll('#tactil button').forEach(b => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} BOT[b.dataset.k] = true; navigator.vibrate?.(12); ({ salto: () => T.Space = true, turbo: () => {}, agachar: () => tecla('KeyC'), usar: () => tecla('usar'), vista: () => tecla('KeyV'), inv: () => tecla('KeyI'), mapa: () => tecla('KeyM'), camara: () => tecla('KeyC') })[b.dataset.k]?.(); });
  const suelta = () => { BOT[b.dataset.k] = false; if (b.dataset.k === 'salto') T.Space = false; };
  b.addEventListener('pointerup', suelta); b.addEventListener('pointercancel', suelta); b.addEventListener('lostpointercapture', suelta);
});
{ // acelerador táctil vertical
  const t = $('#acel-t'); let id = null;
  const riel = t.querySelector('.pal-riel');
  const mover = e => { const r = riel.getBoundingClientRect(); let v = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); if (v < .04) v = 0; if (Math.abs(v - A.acel) > .1) navigator.vibrate?.(6); A.acel = v; };
  t.addEventListener('pointerdown', e => { id = e.pointerId; t.setPointerCapture(id); mover(e); navigator.vibrate?.(10); });
  t.addEventListener('pointermove', e => e.pointerId === id && mover(e));
  t.addEventListener('pointerup', () => id = null); t.addEventListener('pointercancel', () => id = null); t.addEventListener('lostpointercapture', () => id = null);
}

let tTeclas = 0;
function tecla(k) {
  if (!jugando) return;
  if (k === 'Escape' && HUD?.editando) return HUD.cerrar();
  if (k === 'Escape') return panelAbierto() ? cerrarPaneles() : abrir('#ajustes', pintarAjustes); // en PC no hay botón de ajustes: Esc lo abre
  if (k === 'KeyH') { clearTimeout(tTeclas); return $('#teclas').hidden = !$('#teclas').hidden; }
  if (k === 'KeyI') return abrir('#inventario', pintarInventario);
  if (k === 'KeyK') return abrir('#inventario', () => { pintarInventario(); pestanaInv('catastro'); });
  if (k === 'KeyG') return abrir('#garaje', pintarGaraje);
  if (k === 'KeyM') return abrir('#mapa', pintarMapaGrande);
  if (panelAbierto()) return;
  if (E.modo === 'pie') {
    if (k === 'KeyV') { J.primera = !J.primera; }
    if (k === 'KeyC' && J.agua !== 'nado' && J.agua !== 'buceo') { J.agachado = !J.agachado; }
    if (k === 'KeyE' || k === 'KeyF' || k === 'Enter' || k === 'usar') { // una sola tecla de acción para todo
      if (J.carro) return bajarCarro();
      if (J.moto) return bajarMoto();
      if (J.burro) return desmontar();
      const c = cercano(); if (!c) return TIGRE.llevado ? soltarTigre() : undefined; if (c.tipo === 'avion') return subir(); if (c.tipo === 'burro') return montar(c.a); if (c.tipo === 'moto') return montarMoto(c.m); if (c.tipo === 'raptor') return montarCarro(RAP); if (c.tipo === 'tigre') return llevarTigre(); return conversar(c); }
    if (k === 'KeyP') modoFoto = !modoFoto;
  } else {
    if (k === 'KeyC' || k === 'KeyV') A.cam = (A.cam + 1) % 2;
    if ((k === 'KeyE' && OPC.vuelo !== 'real') || k === 'KeyF' || k === 'Enter' || k === 'usar') { if (A.enSuelo && A.vel < 3) bajar(); else aviso('Aterriza y frena para bajar', 1600); }
  }
}
let modoFoto = false;
function montar(a) { J.burro = a; a.montado = true; J.agachado = false; aviso(TACTIL ? 'Montado en el burro · toca «Bajar» para bajarte' : 'Montado en el burro · E para bajar', 2400); }
function desmontar() { const a = J.burro; if (!a) return; a.montado = false; a.dest.copy(a.g.position); a.base.copy(a.g.position); J.burro = null; J.pos.x += Math.cos(J.yaw) * 1.4; J.pos.z -= Math.sin(J.yaw) * 1.4; jugador.position.y = J.pos.y; }

/* ───────────── motos: subir, manejar y bajar ───────────── */
let motorSon = null;
const angDif = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// el duende va sentado (la pose la da mundo/duende.js): sus manos y sus pies buscan estos agarres, así giran con el manubrio o el timón
const agarre = (o, x, y, z) => ({ o, v: new THREE.Vector3(x, y, z) });
const ASIENTO = { burro: .77, moto: [0, .80, .02], carro: [.5, 1.36, -.30], escala: .80 }; // a qué altura va para que la cadera quede en el asiento
const ICO_MOTO = { salto: '<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>', agachar: '<path d="M5 17l7-7 7 7M5 11l7-7 7 7"/>' }, ICO_PIE = {};
function etiquetasMoto(on) { if (!TACTIL) return; // en la moto: «Frenar» con señal de alto y «Turbo» con doble flecha
  for (const [k, pie, moto] of [['salto', 'Saltar', 'Frenar'], ['agachar', 'Agachar', 'Turbo']]) { const b = $(`#tactil .a-pie [data-k=${k}]`), svg = b.querySelector('svg'); ICO_PIE[k] ??= svg.innerHTML; svg.innerHTML = on ? ICO_MOTO[k] : ICO_PIE[k]; b.querySelector('span').textContent = on ? moto : pie; } }
function montarMoto(m) {
  J.moto = m; m.montada = true; J.agachado = false; m.yaw = m.g.rotation.y; m.y = m.g.position.y; m.v = 0; m.vy = 0; m.pitch = 0; m.caballito = 0; m.suelo = true; m.pata.visible = false;
  m.g.add(jugador); jugador.position.set(...ASIENTO.moto); jugador.rotation.set(0, 0, 0); m.agarres ??= [[-1, 1].map(s => agarre(m.giro, s * .30, .13, -.06)), [-1, 1].map(s => agarre(m.g, s * .20, .60, -.10))]; jugador.userData.anim.fijar('moto'); jugador.visible = !J.primera;
  camAng.yaw = m.yaw + Math.PI; camManual = 0;
  try { audio(); AU.ac.resume?.(); motorSon = motorMoto(AU.ac, AU.maestro, m.tipo); } catch { motorSon = null; }
  $('#moto-nom').textContent = m.M.nombre; $('#moto-hud').hidden = false; etiquetasMoto(true);
  aviso(TACTIL ? `${m.M.nombre} · joystick arriba acelera, abajo frena · «Turbo» para correr` : `${m.M.nombre} · W acelera · S o Espacio frena · A/D gira · Shift turbo · E bajar`, 4200);
}
function bajarMoto(forzar = false) {
  const m = J.moto; if (!m) return;
  if (!forzar && Math.abs(m.v) > 7) return aviso('Frena un poco para bajar', 1400);
  escena.add(jugador); jugador.userData.anim.fijar('quieto'); jugador.rotation.set(0, m.yaw, 0); jugador.visible = !J.primera;
  m.montada = false; J.moto = null; J.agachado = false; m.v = m.vy = 0; m.pata.visible = true;
  const gx = m.g.position.x, gz = m.g.position.z; m.g.position.y = sueloEn(gx, gz, m.y + 1); m.g.rotation.set(0, m.yaw, -.16); m.giro.rotation.y = .35;
  let x = gx, z = gz; for (const sx of [1.15, -1.15]) { x = gx + Math.cos(m.yaw) * sx; z = gz - Math.sin(m.yaw) * sx; if (!COLISION.some(c => { const dx = x - c.x, dz = z - c.z, u = dx * c.c - dz * c.s, w = dx * c.s + dz * c.c; return Math.abs(u) < c.w && Math.abs(w) < c.d; })) break; }
  J.pos.set(x, sueloEn(x, z, m.y + 1.5), z); J.vel.set(0, 0, 0); J.yaw = m.yaw;
  motorSon?.parar(); motorSon = null; $('#moto-hud').hidden = true; etiquetasMoto(false); $('#aviso').hidden = true;
}
let velMotoTxt = -1;
function pasoMoto(dt) {
  const m = J.moto, g = m.g, D = m.M;
  const giroIn = clamp((pulsado('KeyD') || pulsado('ArrowRight') ? 1 : 0) - (pulsado('KeyA') || pulsado('ArrowLeft') ? 1 : 0) + JOY.x * 1.1, -1, 1);
  const ac = clamp((pulsado('KeyW') || pulsado('ArrowUp') ? 1 : 0) + Math.max(0, -JOY.y) * 1.2, 0, 1);
  const fr = clamp((pulsado('KeyS') || pulsado('ArrowDown') ? 1 : 0) + Math.max(0, JOY.y) * 1.2 + (pulsado('Space') || BOT.salto ? 1 : 0), 0, 1);
  const turbo = pulsado('ShiftLeft') || pulsado('ShiftRight') || BOT.agachar || Math.hypot(JOY.x, JOY.y) > .96;
  let x = g.position.x, z = g.position.z; const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
  const fuera = distVia(x, z) > .3, hF = sueloEn(x + fx * .8, z + fz * .8, m.y + 1.2), hB = sueloEn(x - fx * .8, z - fz * .8, m.y + 1.2), pend = (hF - hB) / 1.6;
  const vmax = D.vmax * (turbo ? 1 : .74) * (fuera ? .62 : 1);
  if (m.suelo) {
    if (fr > .05) { if (m.v > .3) m.v = Math.max(0, m.v - 15 * fr * dt); else if (ac < .05) m.v = Math.max(-3.2, m.v - 3 * fr * dt); }
    if (ac > .05 && m.v > -.4) m.v += ac * (turbo ? 9.5 : 7.5) * clamp(1 - m.v / vmax, -1.5, 1) * dt;
    else if (m.v < -.4 && ac > .05) m.v = Math.min(0, m.v + 8 * dt);
    if (ac < .05 && fr < .05) m.v -= Math.sign(m.v) * Math.min(Math.abs(m.v), 1.4 * dt); // freno de motor
    m.v -= m.v * (.05 + (fuera ? .14 : 0)) * dt;
    m.v -= 9.8 * pend / Math.hypot(1, pend) * .75 * dt;
    if (m.v > vmax * 1.04) m.v -= (m.v - vmax) * 1.6 * dt;
    m.yaw -= giroIn * clamp(Math.abs(m.v) / 2.2, 0, 1) * (2.2 - Math.min(1.35, Math.abs(m.v) / 16)) * Math.sign(m.v || 1) * dt;
  } else m.yaw -= giroIn * .5 * dt;
  // moverse y chocar
  const px = x, pz = z; x += Math.sin(m.yaw) * m.v * dt; z += Math.cos(m.yaw) * m.v * dt;
  let choque = false;
  for (const c of COLISION) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > c.w + c.d + 1 || Math.abs(dz) > c.w + c.d + 1) continue; const u = dx * c.c - dz * c.s, w = dx * c.s + dz * c.c, W = c.w + .5, Dd = c.d + .5;
    if (Math.abs(u) < W && Math.abs(w) < Dd && !(c.top !== undefined && m.y > c.top - .2) && !(c.y0 !== undefined && (m.y < c.y0 || m.y > c.y1))) { const pu = W - Math.abs(u), pw = Dd - Math.abs(w); let nu = u, nw = w; if (pu < pw) nu = Math.sign(u) * W; else nw = Math.sign(w) * Dd; x = c.x + nu * c.c + nw * c.s; z = c.z - nu * c.s + nw * c.c; choque = true; } }
  for (const o of MOTOS) { if (o === m || !o.g.visible) continue; const dx = x - o.g.position.x, dz = z - o.g.position.z, d = Math.hypot(dx, dz); if (d < 1.3) { x = o.g.position.x + dx / (d || 1) * 1.3; z = o.g.position.z + dz / (d || 1) * 1.3; choque = true; } }
  if (Math.hypot(x - avion.position.x, z - avion.position.z) < 6.5) { tmp.set(x - avion.position.x, 0, z - avion.position.z).setLength(6.5); x = avion.position.x + tmp.x; z = avion.position.z + tmp.z; choque = true; }
  if (choque) { if (Math.abs(m.v) > 9) { navigator.vibrate?.(30); aviso('¡Cuidado!', 900); } m.v *= Math.pow(.02, dt * 4); }
  x = clamp(x, -MITAD + 70, MITAD - 70); z = clamp(z, -MITAD + 70, MITAD - 70);
  { const Wa = AGUA.aguaEn(x, z), suelo0 = sueloEn(x, z, m.y + 1.2); if (Wa.superficieY - suelo0 > .7 || PISCINA?.dentro(x, z, -.3)) { x = px; z = pz; m.v = 0; aviso('La moto no entra al agua honda', 1500); } }
  // altura: sigue el terreno y salta en las lomas
  const suelo = sueloEn(x, z, m.y + 1.2), y0 = m.y; m.vy -= 20 * dt; m.y += m.vy * dt;
  if (m.y <= suelo) { if (!m.suelo && m.vy < -8) { navigator.vibrate?.(25); m.v *= .9; } m.vy = m.suelo ? clamp((suelo - y0) / Math.max(dt, 1e-3), -14, 7) : 0; m.y = suelo; m.suelo = true; }
  else m.suelo = m.y - suelo < .06;
  // inclinación visual
  const cab = turbo && ac > .8 && m.suelo && m.v > 2 && m.v < 11 ? .38 : 0; m.caballito = lerp(m.caballito, cab, 1 - Math.exp(-dt * (cab ? 3 : 6)));
  m.pitch = lerp(m.pitch, m.suelo ? Math.atan(pend) : clamp(m.vy * .04, -.45, .35), 1 - Math.exp(-dt * (m.suelo ? 12 : 3)));
  m.lean = lerp(m.lean, giroIn * clamp(Math.abs(m.v) / 9, 0, 1) * .5, 1 - Math.exp(-dt * 6));
  const salto = fuera && m.suelo ? Math.sin(tiempo * 21) * .012 * Math.min(1, Math.abs(m.v) / 6) : 0;
  g.position.set(x, m.y + Math.sin(m.caballito) * .88 + salto, z); g.rotation.set(-(m.pitch + m.caballito), m.yaw, m.lean);
  m.trasera.rotation.x += m.v * dt / (.35 * m.escala); m.delantera.rotation.x += m.v * dt / (.37 * m.escala); m.giro.rotation.y = lerp(m.giro.rotation.y, -giroIn * .42 * (1 - Math.min(.75, Math.abs(m.v) / 18)), 1 - Math.exp(-dt * 10));
  J.pos.set(x, m.y, z); J.yaw = m.yaw; J.vel.set(Math.sin(m.yaw) * m.v, m.vy, Math.cos(m.yaw) * m.v); J.agua = 'tierra'; CASA_ACTUAL = null; luzCasa.intensity = Math.max(0, luzCasa.intensity - dt * 30);
  if (!J.primera) jugador.userData.anim.paso(dt, { modo: 'moto', v: Math.abs(m.v), vy: m.vy, timon: -m.giro.rotation.y / .42, manos: m.agarres[0], pies: m.agarres[1] });
  // sonido: cinco cambios, las revoluciones caen al pasar de marcha
  if (motorSon) { const av = Math.abs(m.v), tramo = D.vmax / 5, mar = Math.min(4, Math.floor(av / tramo)), fr2 = clamp((av - mar * tramo) / tramo, 0, 1.2);
    const rpm = av < 1 ? .1 + ac * .55 : clamp(.22 + fr2 * .66 + ac * .1 + (m.suelo ? 0 : ac * .25), 0, 1); motorSon.poner(rpm, ac, AGUA_EST.bajo ? .15 : 1); }
  const kmh = Math.round(Math.abs(m.v) * 3.6); if (kmh !== velMotoTxt) { velMotoTxt = kmh; $('#moto-vel').textContent = kmh; }
  // cámara: detrás de la moto; se alinea sola si no la mueves
  if (performance.now() - camManual > 1400 && Math.abs(m.v) > 1.5) camAng.yaw += angDif(m.yaw + Math.PI, camAng.yaw) * (1 - Math.exp(-dt * 2.6));
  if (J.primera) { jugador.visible = false; g.updateMatrixWorld(); tmp.set(0, 2.25, -.1).applyMatrix4(g.matrixWorld); camara.position.copy(tmp); camara.up.set(0, 1, 0); camara.quaternion.setFromEuler(new THREE.Euler(-camAng.pitch * .8 + .1, camAng.yaw, m.lean * .4, 'YXZ')); }
  else { jugador.visible = true; camara.up.set(0, 1, 0); const d = Math.max(camAng.dist, 6), cy = Math.cos(camAng.pitch);
    objetivoCam.set(x + Math.sin(camAng.yaw) * d * cy, m.y + 1.9 + Math.sin(camAng.pitch) * d, z + Math.cos(camAng.yaw) * d * cy);
    objetivoCam.y = Math.max(objetivoCam.y, sueloEn(objetivoCam.x, objetivoCam.z, objetivoCam.y) + .6);
    const t = camLibre(x, m.y + 1.6, z, objetivoCam.x, objetivoCam.y, objetivoCam.z); if (t < 1) objetivoCam.set(x + (objetivoCam.x - x) * t, m.y + 1.6 + (objetivoCam.y - m.y - 1.6) * t, z + (objetivoCam.z - z) * t);
    camara.position.lerp(objetivoCam, 1 - Math.exp(-dt * 14)); camara.lookAt(x, m.y + 1.35, z); }
  if (TACTIL) { rotuloUsar('Bajar'); }
}
function motosLOD() { const cx = camara.position.x, cz = camara.position.z; for (const m of MOTOS) if (!m.montada) m.g.visible = (m.g.position.x - cx) ** 2 + (m.g.position.z - cz) ** 2 < 330 * 330;
  if (!RAP.montada) RAP.g.visible = (RAP.g.position.x - cx) ** 2 + (RAP.g.position.z - cz) ** 2 < 420 * 420; }

/* ───────────── la Ford Raptor: subir, manejar y bajar (adentro se ve la cabina) ───────────── */
let motorCam = null, velCarroTxt = -1;
const qLocal = new THREE.Quaternion(), eLocal = new THREE.Euler();
function montarCarro(r) {
  if (J.moto) bajarMoto(true); if (J.burro) desmontar();
  J.carro = r; r.montada = true; J.agachado = false; r.v = r.vy = 0; r.suelo = true; r.g.visible = true;
  r.cuerpo.add(jugador); jugador.position.set(...ASIENTO.carro); jugador.rotation.set(0, 0, 0); jugador.scale.setScalar(ASIENTO.escala); r.agarres ??= [-1, 1].map(s => agarre(r.giroT, s * .19, .05, -.02)); jugador.userData.anim.fijar('carro'); jugador.visible = !J.primera;
  camAng.yaw = r.yaw + Math.PI; camManual = 0;
  try { audio(); AU.ac.resume?.(); motorCam = motorRaptor(AU.ac, AU.maestro); } catch { motorCam = null; }
  $('#moto-nom').textContent = r.M.nombre; $('#moto-hud').hidden = false; etiquetasMoto(true); velCarroTxt = -1;
  aviso(TACTIL ? 'Ford Raptor · joystick arriba acelera, abajo frena y retrocede · «Turbo» para correr · el ojo cambia a la vista de adentro' : 'Ford Raptor · W acelera · S frena y retrocede · A/D gira · Shift turbo · V vista de adentro · E bajar', 4800);
}
function bajarCarro(forzar = false) {
  const r = J.carro; if (!r) return;
  if (!forzar && Math.abs(r.v) > 4) return aviso('Frena la camioneta para bajar', 1400);
  escena.add(jugador); jugador.userData.anim.fijar('quieto'); jugador.scale.setScalar(1); jugador.rotation.set(0, r.yaw, 0);
  r.montada = false; J.carro = null; r.v = r.vy = 0; r.manos.forEach(m => m.visible = false); r.cuerpo.rotation.set(0, 0, 0);
  const gx = r.g.position.x, gz = r.g.position.z, fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), lx = Math.cos(r.yaw), lz = -Math.sin(r.yaw);
  let x = gx, z = gz; for (const [a, b] of [[2.1, .2], [-2.1, .2], [0, -4.3], [0, 4.4], [2.6, -2.5]]) { x = gx + lx * a + fx * b; z = gz + lz * a + fz * b; if (!COLISION.some(c => enCaja(c, x, z, .15))) break; }
  J.pos.set(x, sueloEn(x, z, r.y + 1.5), z); J.vel.set(0, 0, 0); J.yaw = r.yaw;
  if (camara.near !== .3) { camara.near = .3; camara.fov = 62; camara.updateProjectionMatrix(); }
  motorCam?.parar(); motorCam = null; $('#moto-hud').hidden = true; etiquetasMoto(false); $('#aviso').hidden = true; jugador.visible = !J.primera; r.actualizarCol();
}
function pasoCarro(dt) {
  const r = J.carro, g = r.g, D = r.M;
  const giroIn = clamp((pulsado('KeyD') || pulsado('ArrowRight') ? 1 : 0) - (pulsado('KeyA') || pulsado('ArrowLeft') ? 1 : 0) + JOY.x * 1.1, -1, 1);
  const ac = clamp((pulsado('KeyW') || pulsado('ArrowUp') ? 1 : 0) + Math.max(0, -JOY.y) * 1.2, 0, 1);
  const fr = clamp((pulsado('KeyS') || pulsado('ArrowDown') ? 1 : 0) + Math.max(0, JOY.y) * 1.2 + (pulsado('Space') || BOT.salto ? 1 : 0), 0, 1);
  const turbo = pulsado('ShiftLeft') || pulsado('ShiftRight') || BOT.agachar || Math.hypot(JOY.x, JOY.y) > .96;
  let x = g.position.x, z = g.position.z;
  const fuera = distVia(x, z) > .8, vmax = D.vmax * (turbo ? 1 : .72) * (fuera ? .8 : 1);
  if (r.suelo) {
    if (fr > .05) { if (r.v > .4) r.v = Math.max(0, r.v - 16 * fr * dt); else if (ac < .05) r.v = Math.max(-8, r.v - 5 * fr * dt); }
    if (ac > .05) { if (r.v < -.4) r.v = Math.min(0, r.v + 14 * ac * dt); else r.v += ac * (turbo ? 8.5 : 6.2) * clamp(1 - r.v / vmax, -1.5, 1) * dt; }
    if (ac < .05 && fr < .05) r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), 1.1 * dt); // freno de motor
    r.v -= r.v * (.03 + (fuera ? .05 : 0)) * dt;
    r.v -= 9.8 * Math.sin(r.pitch) * .8 * dt;
    if (r.v > vmax * 1.04) r.v -= (r.v - vmax) * 1.4 * dt;
  }
  r.dir = lerp(r.dir, giroIn * .58 * (1 - Math.min(.68, Math.abs(r.v) / 40)), 1 - Math.exp(-dt * 7));
  if (r.suelo) r.yaw -= r.v * Math.tan(r.dir) / 4.1 * dt;
  // moverse y chocar: tres círculos a lo largo de la carrocería contra las cajas del mundo
  const px = x, pz = z; x += Math.sin(r.yaw) * r.v * dt; z += Math.cos(r.yaw) * r.v * dt;
  let choque = false; const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), lx = Math.cos(r.yaw), lz = -Math.sin(r.yaw);
  for (const s of [-2.3, 0, 2.3]) { let cx = x + fx * s, cz = z + fz * s;
    for (const c of COLISION) { if (c === r.col) continue; const dx = cx - c.x, dz = cz - c.z; if (Math.abs(dx) > c.w + c.d + 2 || Math.abs(dz) > c.w + c.d + 2) continue;
      const u = dx * c.c - dz * c.s, w = dx * c.s + dz * c.c, W = c.w + 1.2, Dd = c.d + 1.2;
      if (Math.abs(u) < W && Math.abs(w) < Dd && !(c.top !== undefined && r.y > c.top - .3) && !(c.y0 !== undefined && (r.y < c.y0 || r.y > c.y1))) { const pu = W - Math.abs(u), pw = Dd - Math.abs(w); let nu = u, nw = w; if (pu < pw) nu = Math.sign(u) * W; else nw = Math.sign(w) * Dd;
        const nx = c.x + nu * c.c + nw * c.s, nz = c.z - nu * c.s + nw * c.c; x += nx - cx; z += nz - cz; cx = nx; cz = nz; choque = true; } } }
  for (const o of MOTOS) { if (o.montada || !o.g.visible) continue; const dx = o.g.position.x - x, dz = o.g.position.z - z, u = dx * lx + dz * lz, w = dx * fx + dz * fz;
    if (Math.abs(u) < 1.65 && Math.abs(w) < 3.75) { if (1.65 - Math.abs(u) < 3.75 - Math.abs(w)) { const k = Math.sign(u) * 1.65 - u; x -= lx * k; z -= lz * k; } else { const k = Math.sign(w) * 3.75 - w; x -= fx * k; z -= fz * k; } choque = true; } }
  if (Math.hypot(x - avion.position.x, z - avion.position.z) < 8) { tmp.set(x - avion.position.x, 0, z - avion.position.z).setLength(8); x = avion.position.x + tmp.x; z = avion.position.z + tmp.z; choque = true; }
  if (choque) { if (Math.abs(r.v) > 8) { navigator.vibrate?.(40); aviso('¡Pum! Cuidado con la Raptor', 1000); } r.v *= Math.pow(.02, dt * 4); }
  x = clamp(x, -MITAD + 70, MITAD - 70); z = clamp(z, -MITAD + 70, MITAD - 70);
  const Wa = AGUA.aguaEn(x, z), fondo = sueloEn(x, z, r.y + 1.5), hondo = Wa.superficieY - fondo;
  if (hondo > 1.15 || PISCINA?.dentro(x, z, -.5)) { x = px; z = pz; r.v = 0; aviso('Muy hondo: la Raptor cruza ríos hasta un metro', 1600); }
  else if (hondo > .15 && Math.abs(r.v) > 2.5) { r.v -= r.v * .5 * dt; if (Math.random() < dt * 12) AGUA.salpicar(x + fx * 3, Wa.superficieY - .1, z + fz * 3, 5); }
  // altura: las cuatro ruedas siguen el terreno; en las lomas vuela
  g.position.x = x; g.position.z = z; r.posar(0);
  const suelo = r.hRuedas, y0 = r.y; r.vy -= 20 * dt; r.y += r.vy * dt;
  if (r.y <= suelo) { if (!r.suelo && r.vy < -9) { navigator.vibrate?.(30); r.v *= .93; } r.vy = r.suelo ? clamp((suelo - y0) / Math.max(dt, 1e-3), -12, 6) : 0; r.y = suelo; r.suelo = true; }
  else r.suelo = r.y - suelo < .08;
  r.posar(1 - Math.exp(-dt * (r.suelo ? 10 : 1.5))); g.position.y = r.y;
  // la carrocería se mece sobre la suspensión: se inclina hacia afuera en las curvas y se sienta al acelerar
  r.cuerpo.rotation.z = lerp(r.cuerpo.rotation.z, -r.dir * clamp(r.v / 22, -1, 1) * .1, 1 - Math.exp(-dt * 5));
  r.cuerpo.rotation.x = lerp(r.cuerpo.rotation.x, (fr > .05 && r.v > 1 ? .025 : 0) - (ac > .05 && r.v < vmax * .7 ? .02 : 0), 1 - Math.exp(-dt * 5));
  for (const w of r.ruedas) { w.l.rotation.x += r.v * dt / r.radio; if (w.adelante) w.piv.rotation.y = -r.dir; }
  r.giroT.rotation.y = -r.dir * 4.2;
  J.pos.set(x, r.y, z); J.yaw = r.yaw; J.vel.set(fx * r.v, r.vy, fz * r.v); J.agua = 'tierra'; CASA_ACTUAL = null; luzCasa.intensity = Math.max(0, luzCasa.intensity - dt * 30); r.actualizarCol();
  if (!J.primera) jugador.userData.anim.paso(dt, { modo: 'carro', v: Math.abs(r.v), timon: r.dir * 1.6, manos: r.agarres });
  // sonido: caja automática de seis cambios
  if (motorCam) { const av = Math.abs(r.v), tramo = D.vmax / 6, mar = Math.min(5, Math.floor(av / tramo)), fr2 = clamp((av - mar * tramo) / tramo, 0, 1.2);
    const rpm = av < 1 ? .08 + ac * .4 : clamp(.2 + fr2 * .6 + ac * .12, 0, 1); motorCam.poner(rpm, ac, AGUA_EST.bajo ? .15 : 1); }
  const kmh = Math.round(Math.abs(r.v) * 3.6); if (kmh !== velCarroTxt) { velCarroTxt = kmh; $('#moto-vel').textContent = kmh; r.velo(kmh); }
  // cámara: se alinea sola detrás si no la mueves; en primera persona vas sentado al volante
  if (performance.now() - camManual > 1400 && Math.abs(r.v) > 1.5) camAng.yaw += angDif(r.yaw + Math.PI, camAng.yaw) * (1 - Math.exp(-dt * 2.6));
  r.manos.forEach(m => m.visible = J.primera);
  if (J.primera) { jugador.visible = false; if (camara.near !== .05) { camara.near = .05; camara.fov = 74; camara.updateProjectionMatrix(); }
    r.cuerpo.updateWorldMatrix(true, false); tmp.set(.5, 2.28, -.24).applyMatrix4(r.cuerpo.matrixWorld); camara.position.copy(tmp); camara.up.set(0, 1, 0);
    const rel = clamp(angDif(camAng.yaw, r.yaw + Math.PI), -2.4, 2.4); r.cuerpo.getWorldQuaternion(tmpQ);
    camara.quaternion.copy(tmpQ).multiply(qLocal.setFromEuler(eLocal.set(clamp(-camAng.pitch * .8 - .02, -.9, .7), Math.PI + rel, 0, 'YXZ'))); }
  else { jugador.visible = true; if (camara.near !== .3) { camara.near = .3; camara.fov = 62; camara.updateProjectionMatrix(); }
    camara.up.set(0, 1, 0); const d = Math.max(camAng.dist, 9.5), cy = Math.cos(camAng.pitch);
    objetivoCam.set(x + Math.sin(camAng.yaw) * d * cy, r.y + 3.4 + Math.sin(camAng.pitch) * d, z + Math.cos(camAng.yaw) * d * cy);
    objetivoCam.y = Math.max(objetivoCam.y, sueloEn(objetivoCam.x, objetivoCam.z, objetivoCam.y) + .8);
    const t = camLibre(x, r.y + 2.4, z, objetivoCam.x, objetivoCam.y, objetivoCam.z); if (t < 1) objetivoCam.set(x + (objetivoCam.x - x) * t, r.y + 2.4 + (objetivoCam.y - r.y - 2.4) * t, z + (objetivoCam.z - z) * t);
    camara.position.lerp(objetivoCam, 1 - Math.exp(-dt * 14)); camara.lookAt(x, r.y + 2, z); }
  if (TACTIL) { rotuloUsar('Bajar'); }
}

/* ───────────── el tigrecito ───────────── */
// Socio de paseo: va echado sobre tu hombro derecho, en la moto detrás tuyo, en la Raptor de copiloto y en la avioneta adentro, sin verse
const POSE_TIGRE = { // dónde va según quién lo lleva: [x, y, z, giro, escala]
  espalda: [.228, .848, -.055, -.05, .48], // en el hombro: la panza sobre el hombro, la cabeza junto a tu cara
  moto: [0, 1.04, -.86, Math.PI / 2, .85], carro: [-.35, 1.44, -.74, 0, 1.1], avion: [0, 1.4, -.3, 0, 1] };
function llevarTigre() { const T = TIGRE, g = T.g; if (T.llevado || T.bajada) return;
  const desde = g.parent === escena ? g.position.clone() : null, giro = g.rotation.y; // de dónde salta
  T.llevado = true; T.paseo = true; T.juega = 0; T.v = 0; T.sentado = 0; anclarTigre(); navigator.vibrate?.([20, 40, 20]);
  if (desde && T.ancla === 'espalda') { jugador.updateMatrixWorld(true); T.ini = jugador.worldToLocal(desde); T.iniGiro = giro - jugador.rotation.y; T.subida = 0; } // trepa de un salto
  aviso(TACTIL ? 'Socio se subió a tu hombro · súbete a cualquier vehículo y va contigo · «Bajar a Socio» para bajarlo' : 'Socio se subió a tu hombro · va contigo en cualquier vehículo · E para bajarlo', 3600);
  try { audio(); ronronear(AU.ac, AU.maestro, .3); } catch {} }
function soltarTigre() { const T = TIGRE, g = T.g; if (!T.llevado) return; const desde = g.getWorldPosition(new THREE.Vector3()), sc = g.scale.x;
  T.llevado = false; T.ancla = null; T.subida = 1; escena.add(g); g.scale.setScalar(sc); g.rotation.set(0, J.yaw, 0);
  const x = J.pos.x + Math.sin(J.yaw) * 1.2, z = J.pos.z + Math.cos(J.yaw) * 1.2, fin = new THREE.Vector3(x, sueloEn(x, z, J.pos.y + .8), z);
  g.position.copy(desde); T.dest.copy(fin); T.bajada = { ini: desde, fin, sc, s: 0 }; } // salta del hombro al suelo y luego juega
function anclarTigre() { // se cambia de asiento solo cuando cambias de vehículo
  const T = TIGRE, g = T.g, p = E.modo === 'avion' ? avion : J.carro ? J.carro.cuerpo : J.moto ? J.moto.g : jugador, k = p === avion ? 'avion' : p === jugador ? 'espalda' : J.moto && p === J.moto.g ? 'moto' : 'carro';
  if (T.ancla === k && g.parent === p) return; T.ancla = k; p.add(g); const [x, y, z, ry, sc] = POSE_TIGRE[k]; g.position.set(x, y, z); g.rotation.set(0, ry, 0); g.scale.setScalar(sc); g.visible = k !== 'avion'; T.etiqueta.visible = false; } // en la avioneta va adentro, sin verse
function poseLlevado(dt) { // de paseo: patitas colgando, mira el paisaje y mueve la cola feliz
  const T = TIGRE, B = T.cuerpoG, espalda = T.ancla === 'espalda', ventana = T.ancla === 'avion', cerca = !ventana;
  T.sentado = lerp(T.sentado, espalda || ventana ? 0 : 1, 1 - Math.exp(-dt * 6)); B.rotation.z = 0;
  B.rotation.x = espalda ? -.5 : ventana ? -.15 : -T.sentado * .42; B.position.y = espalda || ventana ? 0 : -T.sentado * .09;
  const vai = Math.sin(tiempo * 3) * .12;
  if (T.ancla === 'moto') { // atravesado sobre la parrilla, como en una montura: patas colgando a cada lado y la cabeza mirando el camino
    const m = J.moto, v = Math.min(1, Math.abs(m?.v || 0) / 15), tumbo = Math.sin(tiempo * 11) * .05 * v;
    T.sentado = 0; B.rotation.set(0, 0, tumbo * .3); B.position.y = Math.sin(tiempo * 2.2) * .005 + Math.abs(tumbo) * .04; // respira y salta con los baches
    T.patas.forEach((p, i) => { p.rotation.x = (i < 2 ? -.18 : .2) + (i % 2 ? vai : -vai) * .15 + tumbo * (i < 2 ? 1 : -1); p.rotation.z = (p.position.x > 0 ? -1 : 1) * .12; });
    T.cabeza.rotation.set(.1 + Math.sin(tiempo * 1.1) * .05, -.95 + Math.sin(tiempo * .5) * .25, 0); // voltea a ver hacia adelante
    T.cola.forEach((c, i) => { c.rotation.x = i ? -.15 : -1.2; c.rotation.y = Math.sin(tiempo * (3 + v * 4) + i * .7) * (.1 + i * .05 + v * .1); }); return; }
  T.patas.forEach(p => p.rotation.z = 0); T.cabeza.rotation.z = 0;
  if (espalda) { hombroTigre(dt); return; }
  if (espalda || ventana) { T.patas[0].rotation.x = -1.3 + vai; T.patas[1].rotation.x = -1.3 - vai; T.patas[2].rotation.x = .3 - vai; T.patas[3].rotation.x = .3 + vai; } // abrazado a tus hombros
  else { T.patas[0].rotation.x = .42; T.patas[1].rotation.x = .42; T.patas[2].rotation.x = -1.1; T.patas[3].rotation.x = -1.1; }
  T.cabeza.rotation.y = Math.sin(tiempo * .7) * (cerca ? .7 : .35) + Math.sin(tiempo * 1.9) * .12; T.cabeza.rotation.x = (espalda ? .45 : T.sentado * .2) + Math.sin(tiempo * 1.3) * .06;
  T.cola.forEach((c, i) => { c.rotation.y = Math.sin(tiempo * 7 + i * .7) * (.2 + i * .09); c.rotation.x = espalda ? .5 : -.4; });
}
const suave = t => t * t * (3 - 2 * t);
function hombroTigre(dt) { // echado sobre tu hombro: respira, se balancea con tus pasos, mira el camino y a ratos te frota la cara
  const T = TIGRE, g = T.g, B = T.cuerpoG, [x, y, z, ry, sc] = POSE_TIGRE.espalda, sy = jugador.scale.y || 1;
  const v = Math.min(1, Math.hypot(J.vel.x, J.vel.z) / 5), paso = Math.sin(tiempo * 9), resp = Math.sin(tiempo * 2.1);
  g.scale.set(sc, sc / sy, sc); g.position.set(x, y, z); g.rotation.set(0, ry, 0); // si te agachas no se aplasta
  B.position.set(0, resp * .004 + Math.abs(paso) * .012 * v, 0); B.rotation.set(.16 + paso * .03 * v, 0, .1 + Math.sin(tiempo * 4.5) * .02 * v);
  const col = Math.sin(tiempo * 1.6) * .06 + paso * .22 * v; // las patitas cuelgan sueltas y se mecen al caminar
  T.patas[0].rotation.x = -.3 + col; T.patas[1].rotation.x = -.22 - col * .8; T.patas[2].rotation.x = .38 - col * .7; T.patas[3].rotation.x = .3 + col;
  T.patas[0].rotation.z = .12; T.patas[2].rotation.z = .1; // las del lado de tu cuello se apoyan en ti
  const ciclo = (tiempo % 9) / 9, frota = ciclo > .7 ? Math.sin((ciclo - .7) / .3 * Math.PI) : 0; // cada 9 s te frota la cara un ratito
  T.cabeza.rotation.set(.12 + Math.sin(tiempo * 1.3) * .05 - frota * .1, Math.sin(tiempo * .45) * .45 * (1 - frota) - frota * .75, -frota * .35);
  T.cola.forEach((c, i) => { c.rotation.x = i ? -.12 : -1.15; c.rotation.y = Math.sin(tiempo * (1.6 + v * 3) + i * .8) * (.12 + i * .06 + v * .08); }); // la cola cuelga por tu espalda
  if (T.subida < 1) { // el salto para subir: se impulsa, vuela en arco y se acomoda
    T.subida = Math.min(1, T.subida + dt / .55); const s = T.subida, e = 1 - (1 - s) ** 3, k = 1 + (sc - 1) * e;
    g.position.lerpVectors(T.ini, g.position, e); g.position.y += Math.sin(Math.PI * s) * .5; g.rotation.y = T.iniGiro + angDif(ry, T.iniGiro) * e; g.scale.set(k, k / sy, k);
    B.rotation.x = -.55 * Math.sin(Math.PI * Math.min(1, s * 1.4)) + .16 * e; T.patas[0].rotation.x = T.patas[1].rotation.x = -1.1 * (1 - e); T.patas[2].rotation.x = T.patas[3].rotation.x = .9 * (1 - e); }
}
function pasoTigre(dt) {
  const T = TIGRE, g = T.g, cp = camara.position; T.anim(dt);
  if (T.llevado) { anclarTigre(); poseLlevado(dt); return; }
  if (T.bajada) { const b = T.bajada; b.s = Math.min(1, b.s + dt / .45); const e = suave(b.s), k = b.sc + (1 - b.sc) * e; // salto del hombro al suelo
    g.position.lerpVectors(b.ini, b.fin, e); g.position.y += Math.sin(Math.PI * b.s) * .35; g.scale.setScalar(k);
    T.cuerpoG.rotation.set(.45 * Math.sin(Math.PI * b.s), 0, 0); T.cuerpoG.position.y = 0; T.patas.forEach((p, i) => { p.rotation.x = (i < 2 ? -.9 : .7) * Math.sin(Math.PI * b.s); p.rotation.z = 0; }); T.cabeza.rotation.set(0, 0, 0);
    if (b.s >= 1) { T.bajada = null; g.scale.setScalar(1); g.position.copy(b.fin); acariciarTigre(); } return; }
  // si lo dejaste lejos de la finca y ya no lo ves, vuelve solito a la casona
  if (T.paseo && Math.hypot(g.position.x - J.pos.x, g.position.z - J.pos.z) > 160 && Math.hypot(g.position.x - T.casa.x, g.position.z - T.casa.z) > 40) { g.position.set(T.casa.x, sueloEn(T.casa.x, T.casa.z, altura(T.casa.x, T.casa.z) + 2), T.casa.z); T.dest.copy(g.position); T.paseo = false; }
  g.visible = (g.position.x - cp.x) ** 2 + (g.position.z - cp.z) ** 2 < 300 * 300; if (!g.visible) return;
  const yo = E.modo === 'pie' ? J.pos : null, dYo = yo ? Math.hypot(yo.x - g.position.x, yo.z - g.position.z) : 1e9, yoEnFinca = yo && Math.hypot(yo.x - T.casa.x, yo.z - T.casa.z) < 230;
  let vObj = 0; T.etiqueta.visible = dYo < 14;
  if (T.juega > 0) T.juega -= dt;
  else if (yo && (yoEnFinca || T.paseo) && dYo < 45) { // te sigue: trota a tu lado y se sienta cuando llegas
    if (dYo > 2.6) { T.dest.set(yo.x - Math.sin(J.yaw) * 1.6 + Math.cos(J.yaw) * 1.2, 0, yo.z - Math.cos(J.yaw) * 1.6 - Math.sin(J.yaw) * 1.2); vObj = clamp(dYo * 1.1, 1.4, J.moto || J.carro ? 9 : 6.5); } }
  else { const dd = Math.hypot(T.dest.x - g.position.x, T.dest.z - g.position.z); // pasea por el patio de la casona
    if (dd < .5) { T.espera -= dt; if (T.espera < 0) { const a = azar() * 6.28, r = 3 + azar() * 16; T.dest.set(T.casa.x + Math.sin(a) * r, 0, T.casa.z + Math.cos(a) * r); T.espera = 3 + azar() * 7; } }
    else vObj = Math.hypot(T.dest.x - T.casa.x, T.dest.z - T.casa.z) > 40 ? 3.2 : 1.1; }
  const dx = T.dest.x - g.position.x, dz = T.dest.z - g.position.z, d = Math.hypot(dx, dz); if (d < .4) vObj = 0;
  T.v = lerp(T.v, vObj, 1 - Math.exp(-dt * 5));
  if (T.v > .05 && d > .01) { let nx = g.position.x + dx / d * T.v * dt, nz = g.position.z + dz / d * T.v * dt;
    for (const c of COLISION) { const ex = nx - c.x, ez = nz - c.z; if (Math.abs(ex) > c.w + c.d + 1 || Math.abs(ez) > c.w + c.d + 1) continue; const u = ex * c.c - ez * c.s, w = ex * c.s + ez * c.c, W = c.w + .3, D2 = c.d + .3; if (Math.abs(u) < W && Math.abs(w) < D2 && !(c.top !== undefined && g.position.y > c.top - .2) && !(c.y0 !== undefined && (g.position.y < c.y0 || g.position.y > c.y1))) { const pu = W - Math.abs(u), pw = D2 - Math.abs(w); let nu = u, nw = w; if (pu < pw) nu = Math.sign(u) * W; else nw = Math.sign(w) * D2; nx = c.x + nu * c.c + nw * c.s; nz = c.z - nu * c.s + nw * c.c; } }
    const agua = AGUA.aguaEn(nx, nz), su = sueloEn(nx, nz, g.position.y + .8);
    if (agua.superficieY - su < .25 && !PISCINA?.dentro(nx, nz)) { g.position.x = nx; g.position.z = nz; } else T.dest.copy(g.position);
    const ry = Math.atan2(dx, dz); g.rotation.y += angDif(ry, g.rotation.y) * Math.min(1, dt * 8); }
  g.position.y = lerp(g.position.y, sueloEn(g.position.x, g.position.z, g.position.y + .8), 1 - Math.exp(-dt * 20));
  // animación: trote, sentado y juego (salta y se revuelca)
  const anda = T.v > .15; T.fase += dt * (anda ? 4 + T.v * 2.2 : 0); const sw = anda ? Math.sin(T.fase) * Math.min(.7, .3 + T.v * .08) : 0;
  T.patas[0].rotation.x = sw; T.patas[3].rotation.x = sw; T.patas[1].rotation.x = -sw; T.patas[2].rotation.x = -sw;
  T.sentado = lerp(T.sentado, !anda && T.juega <= 0 ? 1 : 0, 1 - Math.exp(-dt * 4));
  const B = T.cuerpoG; B.rotation.x = -T.sentado * .42; B.position.y = -T.sentado * .09 + (anda ? Math.abs(Math.sin(T.fase)) * .04 : 0);
  T.patas[2].rotation.x -= T.sentado * 1.1; T.patas[3].rotation.x -= T.sentado * 1.1; T.patas[0].rotation.x += T.sentado * .42; T.patas[1].rotation.x += T.sentado * .42;
  if (T.juega > 0) { const k = T.juega; B.position.y += Math.abs(Math.sin(k * 7)) * .22; B.rotation.z = Math.sin(k * 3.2) * .9; T.patas.forEach((p, i) => p.rotation.x = Math.sin(k * 14 + i) * .9); } else B.rotation.z = lerp(B.rotation.z, 0, 1 - Math.exp(-dt * 8));
  T.cabeza.rotation.y = !anda && yo && dYo < 8 ? clamp(angDif(Math.atan2(yo.x - g.position.x, yo.z - g.position.z), g.rotation.y), -.8, .8) : lerp(T.cabeza.rotation.y, 0, 1 - Math.exp(-dt * 4));
  T.cabeza.rotation.x = T.sentado * .32 + Math.sin(tiempo * 1.7) * .04;
  T.cola.forEach((c, i) => { c.rotation.y = Math.sin(tiempo * (anda ? 9 : 2.4) + i * .7) * (.18 + i * .08); c.rotation.x = -.35 + (anda ? .15 : -.05) - T.sentado * .1; });
}
function acariciarTigre() { const T = TIGRE; T.juega = 2.2; T.dest.copy(T.g.position); navigator.vibrate?.([20, 40, 20]); aviso(['A Socio le encanta que lo acaricies', 'Socio ronronea y se revuelca de felicidad', 'Socio te mira con sus ojitos y juega contigo'][Math.floor(Math.random() * 3)], 2200);
  try { audio(); ronronear(AU.ac, AU.maestro, .35); } catch {} }

/* ───────────── garaje: sacar tus vehículos donde estés ───────────── */
const MIAS = () => MOTOS.slice(0, MOTOS_FINCA.length); // las de la finca son tuyas
const COLOR_AVION = 0xc8141c;
function pintarGaraje(msg = '') {
  const lejos = o => { const d = Math.round(Math.hypot(o.position.x - J.pos.x, o.position.z - J.pos.z)); return d < 1000 ? d + ' m' : (d / 1000).toFixed(1) + ' km'; };
  const lista = [
    { id: 'raptor', nombre: 'Ford Raptor', det: 'Pickup 4×4 · V6 biturbo', color: RAP.M.cuerpo, o: RAP.g, usa: RAP.montada, txt: 'Sacar' },
    ...MIAS().map((m, i) => ({ id: i, nombre: m.M.nombre, det: m.tipo === 'yz' ? '2 tiempos · 125 cc' : '4 tiempos · 250 cc', color: m.M.cuerpo, o: m.g, usa: m.montada, txt: 'Sacar' })),
    { id: 'avion', nombre: 'Avioneta', det: 'Despegas de la pista más cercana', color: COLOR_AVION, o: avion, usa: E.modo === 'avion', txt: 'Volar' }];
  $('#garaje-lista').innerHTML = lista.map(v => `<li><i class="moto-color" style="--c:#${v.color.toString(16).padStart(6, '0')}"></i><b>${v.nombre}</b><span>${v.det}${v.usa ? ' · la estás usando' : ` · a ${lejos(v.o)}`}</span><button class="boton-oro" data-sacar="${v.id}" ${v.usa ? 'disabled' : ''}>${v.txt}</button></li>`).join('');
  $('#garaje-msg').textContent = msg;
}
// antes de sacar otro vehículo: baja del que manejas (si va despacio)
function soltarVehiculo() {
  if (J.carro) { if (Math.abs(J.carro.v) > 4) return 'Frena la camioneta primero.'; bajarCarro(); }
  if (J.moto) { if (Math.abs(J.moto.v) > 7) return 'Frena la moto que manejas primero.'; bajarMoto(); }
  if (J.burro) desmontar(); return '';
}
function puedeSacar() {
  if (E.modo !== 'pie') return 'Primero aterriza y baja de la avioneta.';
  if (J.agua === 'nado' || J.agua === 'buceo') return 'Sal del agua primero.';
  if (CASA_ACTUAL || dentroDeCasa(J.pos.x, J.pos.z, J.pos.y)) return 'Sal de la casa primero.';
  return '';
}
function sacarVehiculo(id) { if (id === 'raptor') return sacarRaptor(); if (id === 'avion') return sacarAvion(); return sacarMoto(+id); }
function sacarAvion() {
  if (E.modo === 'avion') return pintarGaraje('Ya estás en la avioneta.');
  if (A.rota > 0) return pintarGaraje('Tu avioneta está en el taller: el mecánico la deja lista en unos segundos.');
  const no = (J.agua === 'nado' || J.agua === 'buceo') ? 'Sal del agua primero.' : soltarVehiculo(); if (no) return pintarGaraje(no);
  E.pista = pistaCerca(J.pos)?.id ?? null; avionEnPista(E.pista); cerrarPaneles(); subir();
}
// la pista de hacienda más cercana, o null si la de tu finca queda más cerca
function pistaCerca(p) { let m = null, d = Math.hypot(PISTA.x - p.x, PISTA.z - p.z); for (const q of PISTAS) { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d) { d = e; m = q; } } return m; }
function sacarRaptor(vuelve = false) { // vuelve: ya ibas en ella (retomas la partida o cruzas a otro territorio), así que se busca sitio más lejos
  if (RAP.montada) return; let no = puedeSacar() || soltarVehiculo(); if (no) return pintarGaraje(no);
  let sitio = null; for (const d of [4.2, 5.6, 7.5, 10]) { for (const a of [Math.PI / 2, -Math.PI / 2, 0, Math.PI, .8, -.8, 2.4, -2.4]) { const x = J.pos.x + Math.sin(J.yaw + a) * d, z = J.pos.z + Math.cos(J.yaw + a) * d; if (RAP.cabe(x, z, J.yaw, J.pos.y + 1.5)) { sitio = [x, z]; break; } } if (sitio) break; }
  let rumbo = J.yaw, ref = J.pos.y + 1.5;
  if (!sitio && vuelve) busca: for (const cuesta of [.42, .8, 1.3]) for (let d = 0; d <= 120; d += 6) for (let k = 0; k < (d ? 16 : 1); k++) for (const g of [0, Math.PI / 2, .8, -.8]) { const x = J.pos.x + Math.sin(J.yaw + k * Math.PI / 8) * d, z = J.pos.z + Math.cos(J.yaw + k * Math.PI / 8) * d;
    if (Math.max(Math.abs(x), Math.abs(z)) > MITAD - 100) continue; const y = altura(x, z) + 1.5; if (RAP.cabe(x, z, J.yaw + g, y, .35, cuesta)) { sitio = [x, z]; rumbo = J.yaw + g; ref = y; break busca; } }
  if (!sitio) return pintarGaraje('Aquí no entra la camioneta. Busca un lugar más abierto, como un camino.');
  RAP.aparcar(sitio[0], sitio[1], rumbo, ref); cerrarPaneles(); montarCarro(RAP);
}
function sacarMoto(i) {
  const m = MIAS()[i]; if (!m || m.montada) return;
  const no = puedeSacar() || soltarVehiculo(); if (no) return pintarGaraje(no);
  // busca un sitio libre a tu lado (sin paredes, agua ni otra moto)
  const libre = (x, z) => AGUA.aguaEn(x, z).superficieY - sueloEn(x, z, J.pos.y + 1.5) < .3 && !PISCINA?.dentro(x, z, 1) && !COLISION.some(c => enCaja(c, x, z, .9) && !(c.top !== undefined && J.pos.y > c.top - .2)) && !MOTOS.some(o => o !== m && Math.hypot(o.g.position.x - x, o.g.position.z - z) < 1.6);
  let sitio = null; for (const r of [1.6, 2.4, 3.4]) { for (const a of [Math.PI / 2, -Math.PI / 2, 0, Math.PI, .8, -.8, 2.4, -2.4]) { const x = J.pos.x + Math.sin(J.yaw + a) * r, z = J.pos.z + Math.cos(J.yaw + a) * r; if (libre(x, z)) { sitio = [x, z]; break; } } if (sitio) break; }
  if (!sitio) return pintarGaraje('Aquí no hay espacio. Busca un lugar más abierto.');
  m.g.position.set(sitio[0], sueloEn(sitio[0], sitio[1], J.pos.y + 1.5), sitio[1]); m.g.rotation.set(0, J.yaw, 0); m.g.visible = true; m.giro.rotation.y = 0;
  J.pos.set(sitio[0], m.g.position.y, sitio[1]); cerrarPaneles(); montarMoto(m);
}
$('#garaje').addEventListener('click', e => { const b = e.target.closest('[data-sacar]'); if (b) sacarVehiculo(b.dataset.sacar); });
$('#hud-camara').addEventListener('click', () => tecla('KeyV')); // cambia la vista (a pie: primera/tercera persona; en la avioneta: afuera/adentro)
// atajos del menú (el botón del engranaje)
for (const [b, sel, pintar] of [['#aj-vehiculos', '#garaje', () => pintarGaraje()], ['#mn-mapa', '#mapa', () => pintarMapaGrande()], ['#mn-alforja', '#inventario', () => pintarInventario()]]) $(b).addEventListener('click', () => { cerrarPaneles(); abrir(sel, pintar); });
$('#mn-amigos').addEventListener('click', () => { cerrarPaneles(); if (MP?.enSala) return document.querySelector('.mp-hud')?.click();
  dialogo({ etiqueta: 'Multijugador', titulo: 'Jugar con amigos', texto: 'Crea una sala y comparte el link, o entra a la de un amigo con su código.', botones: [{ txt: 'Crear sala', clase: 'boton-oro', fn: () => MP?.crear() }, { txt: 'Unirme con código', fn: () => MP?.unirseConCodigo() }, { txt: 'Cancelar' }] }); });
$('#mn-inicio').addEventListener('click', () => { guardarAhora(); if (MP?.enSala) return dialogo({ etiqueta: 'Estás en una sala', titulo: '¿Salir al inicio?', texto: 'Tu partida ya quedó guardada. También sales de la sala.', botones: [{ txt: 'Seguir jugando', clase: 'boton-oro' }, { txt: 'Salir', fn: () => location.replace(location.pathname) }] }); location.reload(); });

/* ───────────── subir y bajar ───────────── */
function subir() { if (A.rota > 0) return aviso('La avioneta está dañada: el mecánico ya la está arreglando', 1800); E.modo = 'avion'; soltarTodo(); A.oy = A.op = 0; jugador.visible = false; $('#vuelo').hidden = false; $('#tactil').classList.add('en-aire'); $('#teclas').classList.add('en-aire'); document.exitPointerLock?.(); aplicarOpc(); if (INCL.on) calibrar();
  aviso(OPC.vuelo === 'real' ? (TACTIL ? (INCL.on ? 'Sube la palanca del motor y, pasando 100 km/h, inclina el celular hacia ti para despegar' : 'Sube la palanca del motor y, pasando 100 km/h, joystick arriba para despegar') : 'Shift sube el motor · pasando 100 km/h sube la nariz con ' + (OPC.invertir ? 'S' : 'W') + ' · B frenos') : (TACTIL ? 'Joystick arriba: despegar y subir · a los lados: girar' : 'W o ↑ despega y sube · S baja · A/D gira · Shift turbo · E bajar'), 4800); }
// ¿estás junto a la avioneta? (dentro de su silueta: alas, morro y cola, más 2,5 m alrededor)
const qInv = new THREE.Quaternion(), pLocal = new THREE.Vector3();
function junto_avion() { pLocal.copy(J.pos).sub(avion.position).applyQuaternion(qInv.copy(avion.quaternion).invert());
  return Math.abs(pLocal.y) < 4 && Math.abs(pLocal.x) < 8.2 && pLocal.z > -8.6 && pLocal.z < 6.9; }
/* choque: desde 150 km/h la avioneta se rompe (humo, te bajas y el mecánico la repara en la pista de tu finca); más despacio solo rebota */
const VEL_DANO = 150 / 3.6, COSTO_REPARAR = 30;
const HUMO_AV = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(60,58,55,.85)'); gr.addColorStop(1, 'rgba(60,58,55,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c), lista = [];
  for (let i = 0; i < 14; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; escena.add(sp); lista.push({ sp, f: i / 14 }); }
  return lista; })();
function estrellarAvion(kmh) {
  navigator.vibrate?.([200, 80, 300]); A.choque = Math.round(kmh); A.vel = 0; A.acel = 0; A.caida = 0; A.rota = 12;
  const e = new THREE.Euler().setFromQuaternion(avion.quaternion, 'YXZ'); e.x = .18; e.z = .38; avion.quaternion.setFromEuler(e); // queda ladeada, con la nariz clavada
  avion.position.y = altura(avion.position.x, avion.position.z) - .25;
  bajar(); aviso(`¡Te estrellaste a ${Math.round(kmh)} km/h! La avioneta quedó dañada: el mecánico la lleva a la pista de tu finca`, 4200);
}
function pasoAveria(dt) {
  const on = A.rota > 0;
  HUMO_AV.forEach(h => { h.sp.visible = on; if (!on) return; h.f = (h.f + dt * .35) % 1; const k = h.f;
    h.sp.position.set(avion.position.x + Math.sin(k * 9 + h.f * 30) * .6 * k, avion.position.y + 1.6 + k * 9, avion.position.z + Math.cos(k * 7) * .6 * k);
    h.sp.scale.setScalar(1.2 + k * 5); h.sp.material.opacity = Math.min(1, A.rota / 2) * (1 - k) * .8; });
  if (!on) return; A.rota -= dt; if (A.rota > 0) return;
  A.rota = 0; E.pista = null; avionEnPista(); const pago = Math.min(COSTO_REPARAR, Math.max(0, E.dinero)); E.dinero -= pago; actualizarHUD(); guardar();
  aviso(`El mecánico reparó tu avioneta y la dejó en la pista de tu finca${pago ? ` (te cobró S/ ${pago.toFixed(2)})` : ''}`, 3800);
}
function bajar() {
  { // bajas por el costado izquierdo, lejos del ala, y la cámara mira desde afuera
    const lado = new THREE.Vector3(1, 0, 0).applyQuaternion(avion.quaternion).setY(0).normalize(); J.pos.copy(avion.position).addScaledVector(lado, 8.5); J.pos.y = altura(J.pos.x, J.pos.z); J.vel.set(0, 0, 0);
    camAng.yaw = Math.atan2(lado.x, lado.z); camAng.pitch = .2; camara.position.set(J.pos.x + lado.x * 6, J.pos.y + 3, J.pos.z + lado.z * 6); }
  E.modo = 'pie'; jugador.visible = true; $('#vuelo').hidden = true; $('#tactil').classList.remove('en-aire'); $('#teclas').classList.remove('en-aire'); A.acel = 0;
  if (Math.hypot(avion.position.x - PUEBLO.x, avion.position.z - PUEBLO.z) < 500) cumplir('aterriza');
}

/* ───────────── comercio ───────────── */
let socio = null;
const tmpArr = new THREE.Vector3();
function arrieroComo(v) { // el arriero vende lo que lleva su caravana y compra lo que falta en el pueblo adonde va
  const c = v.c, clave = c.de + '>' + c.a + '>' + c.item; if (v.trato?.id !== clave) { const nec = (ECO.ficha(c.a).nec || []).filter(id => id !== c.item && ITEMS[id]); v.trato = { id: clave, compra: nec[0] || (c.item === 'cafe' ? 'panela' : 'cafe') }; }
  return { tipo: 'arriero', nombre: v.nombre, vende: c.item, compra: v.trato.compra, a: c.a };
}
function cercano() {
  let best = null, bd = 4.2;
  if (TIGRE.g.visible && !TIGRE.llevado && !TIGRE.bajada && TIGRE.juega <= 0 && Math.hypot(TIGRE.g.position.x - J.pos.x, TIGRE.g.position.z - J.pos.z) < 1.9) return { tipo: 'tigre' };
  if (E.modo === 'pie' && !J.moto && !J.carro && !J.burro && junto_avion()) return { tipo: 'avion' }; // desde cualquier lado de la avioneta
  if (!J.burro && !RAP.montada && RAP.g.visible && enCaja(RAP.col, J.pos.x, J.pos.z, 1.7) && Math.abs(J.pos.y - RAP.y) < 2.5) return { tipo: 'raptor' };
  if (!J.burro) { let dm = 2.1; for (const m of MOTOS) { if (m.montada || !m.g.visible) continue; const d = Math.hypot(m.g.position.x - J.pos.x, m.g.position.z - J.pos.z); if (d < dm) { dm = d; best = { tipo: 'moto', m }; } } if (best) return best; }
  for (const t of TIENDAS) { const d = Math.hypot(t.pos.x - J.pos.x, t.pos.z - J.pos.z); if (d < bd) { bd = d; best = { tipo: 'tienda', t }; } }
  for (const m of MERCADOS) { const d = Math.hypot(m.pos.x - J.pos.x, m.pos.z - J.pos.z); if (d < bd) { bd = d; best = { tipo: 'mercado', m }; } }
  for (const h of H3D?.puertas || []) { const d = Math.hypot(h.pos.x - J.pos.x, h.pos.z - J.pos.z); if (d < Math.max(bd, 6)) { bd = d; best = { tipo: 'hacienda', h }; } }
  if (best) return best; // la tienda tiene prioridad si estás en su puerta
  for (const n of NPCS) { const d = Math.hypot(n.o.position.x - J.pos.x, n.o.position.z - J.pos.z); if (d < bd) { bd = d; best = { tipo: 'npc', n }; } }
  if (!best) { let dc = 2.6; for (const a of CAMINANTES) { if (!a.activo || a.pausa > 0) continue; const d = Math.hypot(a.o.position.x - J.pos.x, a.o.position.z - J.pos.z); if (d < dc) { dc = d; best = { tipo: 'caminante', a }; } } }
  if (!best && !J.burro) { let dv = 3.4; for (const v of VIAJEROS) { if (!v.activo || !v.g.visible) continue; const d = Math.hypot(v.g.position.x - J.pos.x, v.g.position.z - J.pos.z); if (d < dv) { dv = d; best = { tipo: 'viajero', v }; } } // comerciantes en moto o burro
    for (const v of CARAVANAS_G) { if (!v.g.visible || !v.c) continue; v.arriero.getWorldPosition(tmpArr); const d = Math.hypot(tmpArr.x - J.pos.x, tmpArr.z - J.pos.z); if (d < dv) { dv = d; best = { tipo: 'viajero', v: arrieroComo(v) }; } } }
  if (!best && avion.position.distanceTo(J.pos) < 9.5) best = { tipo: 'avion' };
  if (!best && !J.burro) for (const a of FAUNA) if (a.tipo === 'burro' && a.g.position.distanceTo(J.pos) < 3.2) { best = { tipo: 'burro', a }; break; }
  return best;
}
// trueque justo entre dos bienes cualquiera: las cantidades más chicas en que recibes entre el 80 % y el 100 % de lo que vale lo que das
function tratoParejo(a, b) {
  let mejor = null; for (let qa = 1; qa <= 12; qa++) for (let qb = 1; qb <= 12; qb++) { const v = qb * ITEMS[b].p / (qa * ITEMS[a].p); if (v < .8 || v > 1) continue; const suma = qa + qb; if (!mejor || suma < mejor.suma || (suma === mejor.suma && v > mejor.v)) mejor = { qa, qb, suma, v }; }
  return [a, mejor?.qa ?? 1, b, mejor?.qb ?? 1];
}
// lo que impide un trueque ('' si se puede): que no te alcance lo que das o que lo que recibes no entre en tu carga
function faltaTrueque([a, qa, b, qb]) {
  if ((E.inv[a] || 0) < qa) return 'Te falta'; const mas = qb * ITEMS[b].kg - qa * ITEMS[a].kg; return entraEnCarga(mas) ? '' : 'No entra';
}
// lo que compras en las tiendas del pueblo y vuelves a vender ahí mismo se paga al 90 % de lo que te costó: para ganar hay que llevarlo a otro lado
function compradoAqui(id) { const c = (E.comprado ||= {})[id], q = Math.min(c?.q || 0, E.inv[id] || 0); if (!q) { delete E.comprado[id]; return null; } c.q = q; return c; }
function anotarComprado(id, q, total) { const c = compradoAqui(id); E.comprado[id] = { q: (c?.q || 0) + q, p: ((c ? c.q * c.p : 0) + total) / ((c?.q || 0) + q) }; } // va antes de agregar lo nuevo a la alforja
function gastarComprado(id, q) { const c = compradoAqui(id); if (!c) return 0; const n = Math.min(q, c.q), pagado = n * c.p; c.q -= n; if (!c.q) delete E.comprado[id]; return pagado; }
function pagoTienda(id) { const p = ITEMS[id].p * .8 / factorPrecio(), c = socio.local && compradoAqui(id); return c ? Math.min(p, c.p * .9) : p; }
const entraEnCarga = kg => kg <= 0 || pesoCarga() + kg <= capacidad().kg + 1e-6;
function hacerTrueque(t) {
  const [a, qa, b, qb] = t, no = faltaTrueque(t); if (no) return pintarTienda(no === 'No entra' ? 'Eso ya no te entra. Trae un vehículo o vende algo primero.' : `Te falta ${ITEMS[a].n[0].toLowerCase() + ITEMS[a].n.slice(1)} para ese trueque.`);
  // lo recibido cuesta lo que te costó lo que diste: así el mercado calcula bien tu ganancia al venderlo
  const dado = (E.costo[a] ?? ITEMS[a].p * .8) * qa, antes = E.inv[b] || 0; E.costo[b] = ((antes ? E.costo[b] ?? ITEMS[b].p * .8 : 0) * antes + dado) / (antes + qb);
  const pagado = gastarComprado(a, qa); if (pagado) anotarComprado(b, qb, pagado); // lo comprado aquí sigue contando después del cambio
  agregar(a, -qa); agregar(b, qb); if (!E.inv[a]) delete E.costo[a];
  E.rep = clamp(E.rep + 2, 0, 100); if (a === 'cafe' && b === 'panela') cumplir('trueque'); actualizarHUD(); guardar();
  pintarTienda(`Trato hecho: diste ${nombreBien(a, qa)} y recibiste ${nombreBien(b, qb)}.`);
}
function conversar(c) {
  if (c.tipo === 'caminante') return charlaCaminante(c.a);
  if (c.tipo === 'viajero') { const v = c.v, quien = v.tipo === 'moto' ? 'Comerciante en moto' : v.tipo === 'arriero' ? 'Arriero' : 'Comerciante en burro';
    socio = { nombre: v.nombre, oficio: `${quien} · va a ${v.a}`, vende: [v.vende], compra: [v.compra], trueque: [tratoParejo(v.compra, v.vende)], humor: .7, id: 'npc',
      dialogo: [`Llevo ${ITEMS[v.vende].n.toLowerCase()} para ${v.a}. Si me compra aquí, le dejo a buen precio.`, `En ${v.a} me piden ${ITEMS[v.compra].n.toLowerCase()}: si tiene, se lo compro.`, '¿Hacemos trueque, caserito? Es pa no viajar con la carga vacía.'][Math.floor(Math.random() * 3)] };
    return abrir('#tienda', pintarTienda); }
  if (c.tipo === 'mercado') return abrirMercado(c.m);
  if (c.tipo === 'hacienda') return abrirHacienda(c.h.id);
  if (c.tipo === 'tienda') { const L = LUGAR_TIENDA[c.t.id]; socio = { nombre: c.t.nombre, oficio: L.oficio, vende: L.vende, compra: L.compra, trueque: L.trueque, dialogo: L.dialogo[Math.floor(azar() * L.dialogo.length)], humor: L.humor, id: c.t.id, local: true }; }
  else { const n = c.n; n.o.lookAt(J.pos.x, n.o.position.y, J.pos.z);
    socio = n.comercio ? { nombre: n.nombre, oficio: n.oficio + ' · comercia', vende: [n.comercio[1]], compra: [n.comercio[0]], trueque: [[n.comercio[0], 1, n.comercio[1], n.comercio[1] === 'panela' ? 3 : 2]], dialogo: LINEAS[Math.floor(azar() * LINEAS.length)] + ' ¿Hacemos un trato?', humor: n.humor, id: 'npc', local: true }
      : { nombre: n.nombre, oficio: n.oficio, vende: [], compra: [], trueque: [], dialogo: LINEAS[Math.floor(azar() * LINEAS.length)], humor: n.humor, id: 'npc' }; }
  abrir('#tienda', pintarTienda);
}
let ofertas = {}; const OFERTAS = {}; // precio regateado con cada vendedor: no vale con otro
function pintarTienda(msg = '') {
  const s = socio, f = factorPrecio(); ofertas = OFERTAS[s.nombre] ||= {};
  $('#t-nombre').textContent = s.nombre; $('#t-oficio').textContent = s.oficio; $('#t-dialogo').textContent = '«' + s.dialogo + '»';
  $('#t-vende').innerHTML = s.vende.map(id => { const it = ITEMS[id], p = ofertas[id] ?? it.p * f; return `<li><span>${it.i} ${it.n}</span><em>${fmt(p)}</em><button data-comprar="${id}" ${entraEnCarga(it.kg) ? '' : 'disabled'}>${entraEnCarga(it.kg) ? 'Comprar' : 'No entra'}</button><button class="reg" data-regatear="${id}">Regatear</button></li>`; }).join('') || '<li><span>Hoy no vende nada.</span></li>';
  $('#t-compra').innerHTML = s.compra.map(id => { const it = ITEMS[id], p = pagoTienda(id), menos = p < it.p * .8 / f - .005; return `<li><span>${it.i} ${it.n} <small>(tienes ${E.inv[id] || 0}${menos ? ', comprado aquí: paga menos' : ''})</small></span><em>${fmt(p)}</em><button data-vender="${id}" ${E.inv[id] ? '' : 'disabled'}>Vender</button></li>`; }).join('') || '<li><span>No compra nada.</span></li>';
  $('#t-trueque-sec').hidden = !s.trueque.length;
  $('#t-trueque').innerHTML = s.trueque.map((t, i) => { const [a, qa, b, qb] = t, no = faltaTrueque(t); return `<li><span>${ITEMS[a].i} ${nombreBien(a, qa)} → ${ITEMS[b].i} ${nombreBien(b, qb)} <small>(tienes ${E.inv[a] || 0})</small></span><button data-trueque="${i}" ${no ? 'disabled' : ''}>${no || 'Cambiar'}</button></li>`; }).join('');
  $('#t-msg').textContent = msg; $('#t-rep').textContent = E.rep;
  $('#t-hora-mercado').textContent = E.hora >= 6 && E.hora < 10 ? 'Mercado de la mañana: mejores precios' : '';
}
$('#tienda').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !socio) return; const f = factorPrecio();
  if (b.dataset.comprar) { const id = b.dataset.comprar, p = ofertas[id] ?? ITEMS[id].p * f; if (E.dinero < p) return pintarTienda('No te alcanza la plata.'); if (!entraEnCarga(ITEMS[id].kg)) return pintarTienda('Ya no te entra más carga. Trae un vehículo o vende algo primero.'); E.dinero -= p; if (socio.local) anotarComprado(id, 1, p); agregar(id, 1); delete ofertas[id]; E.rep = clamp(E.rep + 1, 0, 100); if (id === 'queso_m') cumplir('queso'); actualizarHUD(); guardar(); return pintarTienda(`Compraste ${ITEMS[id].n}. ¡Gracias, vuelva pronto!`); }
  if (b.dataset.vender) { const id = b.dataset.vender; if (!E.inv[id]) return pintarTienda(`Ya no te queda ${ITEMS[id].n}.`); const p = pagoTienda(id); if (socio.local) gastarComprado(id, 1); agregar(id, -1); E.dinero += p; actualizarHUD(); guardar(); return pintarTienda(`Vendiste ${ITEMS[id].n} por ${fmt(p)}.`); }
  if (b.dataset.trueque) return hacerTrueque(socio.trueque[+b.dataset.trueque]);
  if (b.dataset.regatear) {
    const id = b.dataset.regatear, base = ITEMS[id].p * f, actual = ofertas[id] ?? base, propuesta = actual * .82, tolerancia = .1 + socio.humor * .15;
    if (propuesta >= base * (1 - tolerancia)) { ofertas[id] = propuesta; return pintarTienda(`«Ya, ya, por ser usted: ${fmt(propuesta)}.»`); }
    if (propuesta >= base * .62) { ofertas[id] = (propuesta + actual) / 2; return pintarTienda(`«Ni pa usted ni pa mí: ${fmt(ofertas[id])}, ¿le parece?»`); }
    E.rep = clamp(E.rep - 5, 0, 100); guardar(); return pintarTienda('«¡Ay, no, eso ya es abuso!» Se ofendió un poquito (−5 de reputación).');
  }
});
/* ───────────── mercados de los pueblos: comprar barato, transportar, vender caro y fletes ───────────── */
// cuánto puedes cargar: a pie, o con tu vehículo estacionado cerca del mercado
function capacidad() {
  const cerca = (p, r) => Math.hypot(p.x - J.pos.x, p.z - J.pos.z) < r; let kg = 25, como = 'a pie';
  const op = (k, t) => { if (k > kg) { kg = k; como = t; } };
  if (RAP.g.visible && cerca(RAP.g.position, 35)) op(700, 'con tu camioneta');
  if (E.modo === 'pie' && cerca(avion.position, 60)) op(250, 'con tu avioneta');
  for (const m of MIAS()) if (m.g.visible && cerca(m.g.position, 30)) op(45, 'con tu moto');
  for (const a of FAUNA) if (a.tipo === 'burro' && cerca(a.g.position, 20)) op(70, 'con el burro');
  return { kg, como };
}
const pesoCarga = () => Object.keys(E.inv).reduce((s, id) => s + (ITEMS[id]?.kg || 0) * E.inv[id], 0) + ECO.estado.carga.reduce((s, c) => s + c.kg, 0);
const UNIDADES = { u: ['unidad', 'unidades'], kg: ['kg', 'kg'], paq: ['paquete', 'paquetes'] };
const unidad = (id, q) => { const u = ITEMS[id].u, [uno, varios] = UNIDADES[u] || [u, u + 's']; return `${q} ${q === 1 ? uno : varios}`; };
const nombreBien = (id, q) => `${unidad(id, q)} de ${(ITEMS[id].n[0].toLowerCase() + ITEMS[id].n.slice(1)).replace(' (6)', '')}`;
let mercadoAqui = null;
function abrirMercado(m) { mercadoAqui = m.nombre; ECO.anotar(m.nombre); abrir('#mercado', pintarMercado); }
function pintarMercado(msg = '') {
  if (typeof msg !== 'string') msg = '';
  const nom = mercadoAqui, f = ECO.ficha(nom), S = ECO.estado, cap = capacidad(), peso = pesoCarga();
  $('#m-nombre').textContent = 'Mercado de ' + nom; $('#m-nivel').textContent = 'Pueblo ' + f.nivel.toLowerCase();
  const tend = f.tendencia > 1 ? `<i class="sube">▲ ${fmt(f.tendencia)}</i>` : f.tendencia < -1 ? `<i class="baja">▼ ${fmt(-f.tendencia)}</i>` : '<i>estable</i>';
  $('#m-resumen').innerHTML = `<span>Riqueza del pueblo <b>${fmt(f.riqueza)}</b> ${tend}</span><span>Produce ${f.prod.map(id => ITEMS[id].i + ' ' + ITEMS[id].n.toLowerCase()).join(', ')}</span><span>Necesita ${f.nec.map(id => ITEMS[id].i + ' ' + ITEMS[id].n.toLowerCase()).join(', ')}</span>`;
  $('#m-carga').innerHTML = `Carga <b>${peso.toFixed(1)} de ${cap.kg} kg</b> · ${cap.como}`; $('#m-barra').style.width = Math.min(100, peso / cap.kg * 100) + '%';
  const orden = [...f.prod, ...f.nec.filter(id => !f.prod.includes(id)), ...ECO.BIENES.filter(id => !f.prod.includes(id) && !f.nec.includes(id))];
  $('#m-lista').innerHTML = orden.map(id => {
    const it = ITEMS[id], c = ECO.cotizar(nom, id, 1, 'compra'), v = ECO.cotizar(nom, id, 1, 'venta'), tienes = E.inv[id] || 0, mejor = ECO.mejorConocido(id, nom);
    const etiqueta = f.prod.includes(id) ? ' · aquí se produce' : f.nec.includes(id) ? ' · aquí escasea' : '';
    const pista = mejor && c.q && mejor.precio > c.total * 1.05 ? `<small class="pista">En ${mejor.nombre} pagaban ${fmt(mejor.precio)}${mejor.hace > 0 ? ` (hace ${mejor.hace} h)` : ''}</small>` : '';
    return `<li class="${f.prod.includes(id) ? 'prod' : f.nec.includes(id) ? 'nec' : ''}"><span class="m-bien"><b>${it.i} ${it.n}</b><small>${unidad(id, Math.floor(f.stock[id]))} en el pueblo${etiqueta}${tienes ? ` · tienes ${tienes}` : ''}</small>${pista}</span>
      <span class="m-precio"><small>Te vende</small><em>${c.q ? fmt(c.total) : 'agotado'}</em><button data-c="${id}" data-n="1" ${c.q ? '' : 'disabled'}>+1</button><button data-c="${id}" data-n="10" ${c.q ? '' : 'disabled'}>+10</button></span>
      <span class="m-precio"><small>Te paga</small><em>${v.q ? fmt(v.total) : 'no compra'}</em><button data-v="${id}" data-n="1" ${tienes && v.q ? '' : 'disabled'}>−1</button><button data-v="${id}" data-n="all" ${tienes && v.q ? '' : 'disabled'}>Todo</button></span></li>`;
  }).join('');
  const mios = S.carga.map(c => { const queda = c.limite - S.t;
    return c.a === nom ? `<li><span>📦 Entregar ${nombreBien(c.item, c.q)} de ${c.de}<small>${queda >= 0 ? `A tiempo · te pagan ${fmt(c.pago)}` : `Llegaste tarde · te pagan la mitad: ${fmt(Math.round(c.pago * .5))}`}</small></span><button data-entregar="${c.id}">Entregar</button></li>`
      : `<li><span>🚚 Llevas ${nombreBien(c.item, c.q)} (${c.kg} kg) a ${c.a}<small>${queda >= 0 ? `Quedan ${queda} h del juego` : 'Se pasó el plazo: solo te pagarán la mitad'} · ${c.km} km</small></span><button data-dejar="${c.id}">Dejar</button></li>`; });
  const ofertas = f.fletes.map(fl => `<li><span>📦 Llevar ${nombreBien(fl.item, fl.q)} (${fl.kg} kg) a ${fl.a}<small>${fl.km} km · pago ${fmt(fl.pago)} · plazo ${fl.plazo} h del juego</small></span><button data-aceptar="${fl.id}" ${peso + fl.kg <= cap.kg ? '' : 'disabled'}>${peso + fl.kg <= cap.kg ? 'Aceptar' : 'No entra'}</button></li>`);
  $('#m-fletes').innerHTML = [...mios, ...ofertas].join('') || '<li><span>Hoy nadie busca quién le lleve carga. Vuelve más tarde.</span></li>';
  const rum = TY.rumores(nom).map(txt => ({ txt: '🏚️ ' + txt })); $('#m-noticias').innerHTML = [...rum, ...S.noticias].slice(0, 4).map(n => `<li>${n.txt}</li>`).join(''); $('#m-noticias-sec').hidden = !S.noticias.length && !rum.length;
  $('#m-plata').textContent = fmt(E.dinero); $('#m-ganancia').textContent = fmt(E.ganancia || 0); $('#m-msg').textContent = msg;
}
$('#mercado').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !mercadoAqui || b.hasAttribute('data-cerrar')) return; const nom = mercadoAqui;
  const listo = m => { actualizarHUD(); guardar(); pintarMercado(m); };
  if (b.dataset.c) {
    const id = b.dataset.c, libre = capacidad().kg - pesoCarga(), n = Math.min(+b.dataset.n, Math.floor((libre + 1e-6) / ITEMS[id].kg));
    if (n < 1) return pintarMercado('Ya no te entra más carga. Trae un vehículo, vende algo o entrega un flete.');
    let c = ECO.cotizar(nom, id, n, 'compra'); while (c.q > 0 && c.total > E.dinero) c = ECO.cotizar(nom, id, c.q - 1, 'compra');
    if (!c.q) return pintarMercado(E.dinero < 1 ? 'No te alcanza la plata.' : 'No te alcanza la plata para eso.');
    const antes = E.inv[id] || 0, prom = E.costo[id] ?? ITEMS[id].p * .8; E.costo[id] = (prom * antes + c.total) / (antes + c.q);
    ECO.comprar(nom, id, c.q, c.total); E.dinero -= c.total; agregar(id, c.q);
    return listo(`Compraste ${nombreBien(id, c.q)} por ${fmt(c.total)}.`);
  }
  if (b.dataset.v) {
    const id = b.dataset.v, tienes = E.inv[id] || 0, c = ECO.cotizar(nom, id, b.dataset.n === 'all' ? tienes : Math.min(1, tienes), 'venta');
    if (!c.q) return pintarMercado('El pueblo ya no puede comprarte más de eso.');
    const gan = c.total - (E.costo[id] ?? ITEMS[id].p * .8) * c.q;
    ECO.vender(nom, id, c.q, c.total); E.dinero += c.total; agregar(id, -c.q); if (!E.inv[id]) delete E.costo[id];
    E.ganancia = (E.ganancia || 0) + gan; if (E.ganancia >= 50) cumplir('mercader');
    return listo(`Vendiste ${nombreBien(id, c.q)} por ${fmt(c.total)}${gan > .5 ? ` · ganaste ${fmt(gan)}` : gan < -.5 ? ` · perdiste ${fmt(-gan)}` : ''}.`);
  }
  if (b.dataset.aceptar) {
    const fl = ECO.ficha(nom).fletes.find(x => x.id === +b.dataset.aceptar); if (!fl) return pintarMercado();
    if (pesoCarga() + fl.kg > capacidad().kg) return pintarMercado('Esa carga no te entra. Trae tu moto, el burro o la camioneta.');
    ECO.aceptarFlete(nom, fl.id); return listo(`Trato hecho: lleva ${nombreBien(fl.item, fl.q)} a ${fl.a} antes de ${fl.plazo} horas.`);
  }
  if (b.dataset.entregar) {
    const r = ECO.entregarFlete(+b.dataset.entregar); if (!r) return pintarMercado();
    E.dinero += r.pagado; E.rep = clamp(E.rep + (r.tarde ? -2 : 3), 0, 100); if (!r.tarde) cumplir('flete');
    return listo(r.tarde ? `Entregaste tarde: te pagaron ${fmt(r.pagado)} (la mitad).` : `¡Flete entregado! Te pagaron ${fmt(r.pagado)}.`);
  }
  if (b.dataset.dejar) { ECO.abandonarFlete(+b.dataset.dejar); E.rep = clamp(E.rep - 5, 0, 100); return listo('Dejaste el flete. La gente no lo olvida (−5 de reputación).'); }
});
function pintarInventario() {
  const ids = Object.keys(E.inv);
  $('#inv-lista').innerHTML = ids.length ? ids.map(id => `<li><i>${ITEMS[id].i}</i><b>${ITEMS[id].n}</b><span>${E.inv[id]} ${ITEMS[id].u} · ${fmt(ITEMS[id].p * E.inv[id])}</span></li>`).join('') : '<li>Tu alforja está vacía.</li>';
  const S = ECO.estado; $('#inv-fletes-sec').hidden = !S.carga.length;
  $('#inv-fletes').innerHTML = S.carga.map(c => `<li><span>📦 ${nombreBien(c.item, c.q)} (${c.kg} kg) de ${c.de} a ${c.a}<small>${c.limite - S.t >= 0 ? `Quedan ${c.limite - S.t} h · te pagan ${fmt(c.pago)}` : 'Fuera de plazo: te pagarán la mitad'}</small></span></li>`).join('');
  $('#inv-peso').textContent = `${pesoCarga().toFixed(1)} de ${capacidad().kg}`; $('#inv-valor').textContent = fmt(ids.reduce((s, id) => s + ITEMS[id].p * E.inv[id], 0));
}
/* ───────────── tycoon: hacienda, catastro y descubrimientos (lógica en mundo/tycoon.js) ───────────── */
let haciendaAqui = null, pestanaH = 'resumen';
const $$ = q => document.querySelectorAll(q);
const BIEN_TY = id => ITEMS[id] || TY.EXTRA[id];
const pueblos = () => ECO.lugares;
const masCercano = h => pueblos().reduce((a, l) => Math.hypot(l.x - h.x, l.z - h.z) < Math.hypot(a.x - h.x, a.z - h.z) ? l : a);
const ESTADO_TXT = { abandonada: 'Abandonada', venta: 'En venta', npc: 'Tiene dueño', tuya: 'Tuya' };
function abrirHacienda(id) { haciendaAqui = id; pestanaH = 'resumen'; abrir('#hacienda', () => pintarHacienda()); }
function pintarHacienda(msg = '') {
  const f = TY.ficha(haciendaAqui); if (!f) return; const m = f.m, T = TY.TIPOS[f.tipo], prod = BIEN_TY(T.prod), niv = TY.nivel(), cr = TY.credito();
  $('#h-zona').textContent = `${f.zona} · ${Math.round(f.y)} m · ${m ? m.ha : f.ha} ha · ${ESTADO_TXT[f.estado]}`; $('#h-nombre').textContent = `Hacienda ${f.nombre}`;
  for (const b of $$('#hacienda [role=tab]')) { const k = b.id.slice(3), oculto = !m && k !== 'resumen' || k === 'ganado' && !T.animal || k === 'cosecha' && !!T.animal; b.hidden = oculto; b.setAttribute('aria-selected', k === pestanaH); b.tabIndex = k === pestanaH ? 0 : -1; $('#h-' + k).hidden = k !== pestanaH; }
  const fila = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`, btn = (acc, t, ok = true, extra = '') => `<button data-h="${acc}" ${extra} ${ok ? '' : 'disabled'}>${t}</button>`;
  const cal = f.calidad !== 1 ? ` · calidad ×${f.calidad.toFixed(2)}${f.calidad > 1.15 ? ' (café de altura)' : ''}` : '';
  const sitio = `${f.temp} °C · humedad ${Math.round(f.hum * 100)} % · suelo ${f.suelo} · pendiente ${f.pend}° · agua a ${f.aguaM > 2000 ? 'más de 2 km' : f.aguaM + ' m'}`;
  if (pestanaH === 'resumen') {
    if (!m) { const puede = E.dinero >= f.precio, falta = Math.max(0, f.precio - E.dinero), prestamo = Math.min(cr.tope - cr.deuda, Math.ceil(falta));
      $('#h-resumen').innerHTML = `<ul class="lista">${fila('Tipo', `Hacienda ${f.tipoN}`)}${fila('Dueño', f.estado === 'npc' ? f.dueno : f.estado === 'abandonada' ? 'Nadie (abandonada)' : 'Se vende')}${fila('Produce', `${prod.i} ${prod.n}${cal}`)}${fila('Rinde bien llevada', `≈ S/ ${f.solesDia} por día`)}${fila('El sitio', sitio)}</ul>
        <div class="h-acciones">${btn('comprar', `Comprar · S/ ${f.precio.toLocaleString('es-PE')}`, puede)}${!puede && prestamo > 0 && prestamo >= falta ? btn('credito', `Pedir crédito · S/ ${prestamo}`, true, `data-monto="${prestamo}"`) : ''}${btn('salir', 'Salir')}</div>
        ${f.estado === 'abandonada' ? '<p class="h-nota">Abandonada: sale barata, pero hay que rehabilitarla con peones antes de que produzca.</p>' : f.estado === 'npc' ? '<p class="h-nota">Tiene dueño: te la vende, pero 30 % más cara.</p>' : ''}`;
    } else { const ph = Object.entries(f.prodHora || {}).map(([id, q]) => `${BIEN_TY(id).i} ${(q * 24).toFixed(1)} ${BIEN_TY(id).u}/día`).join(' · ') || '—';
      $('#h-resumen').innerHTML = `<ul class="lista">${fila('Estado', m.rehab > 0 ? `Rehabilitándose · faltan ${Math.ceil(m.rehab)} h` : m.plaga ? '⚠️ Roya en el cafetal' : 'Produciendo')}${fila('Produce', ph)}${fila('Ayer ganó', `S/ ${m.ayer}`)}${fila('Bodega', `${f.bodegaUsada} de ${f.bodegaMax} kg`)}${fila('Tu nivel', `${niv.k} · ${niv.nombre}${niv.sig ? ` (siguiente con S/ ${niv.sig.toLocaleString('es-PE')})` : ''}`)}${cr.deuda ? fila('Crédito', `Debes S/ ${cr.deuda.toFixed(2)} · ${cr.diasQuedan >= 0 ? `quedan ${cr.diasQuedan} días` : 'vencido'}`) : ''}</ul>
        <div class="h-acciones">${m.rehab > 0 ? btn('rehab', `Minga para terminar · S/ ${f.rehabCosto}`, E.dinero >= f.rehabCosto) : btn('ampliar', `Ampliar +1 ha · S/ ${f.ampliar}`, E.dinero >= f.ampliar)}${m.plaga ? btn('fumigar', `Fumigar · S/ ${f.fumigar}`, E.dinero >= f.fumigar) : ''}${cr.deuda ? btn('pagar', `Pagar crédito · S/ ${Math.min(cr.deuda, E.dinero).toFixed(0)}`, E.dinero >= 1) : ''}${btn('catastro', 'Ver catastro')}</div>`; }
  }
  if (m && pestanaH === 'cosecha') $('#h-cosecha').innerHTML = `<ul class="lista">${fila('Cultivo', `${prod.i} ${prod.n}${T.prod2 ? ' y ' + BIEN_TY(T.prod2).n.toLowerCase() : ''} en ${m.ha} ha${cal}`)}${fila('En bodega', Object.entries(m.bodega).map(([id, q]) => `${BIEN_TY(id).i} ${q.toFixed(1)} ${BIEN_TY(id).u}`).join(' · ') || 'Nada todavía')}${fila('El sitio', sitio)}</ul>
    <p class="h-nota">${f.mayordomo}: «${m.plaga ? 'Apareció la roya en la parte baja del cafetal. Hay que fumigar, patrón.' : m.rehab > 0 ? 'La casa necesita tejas nuevas, pero la tierra todavía tiene fuerza.' : m.peones < f.necesarios ? `Nos faltan manos: para ${m.ha} ha necesitamos ${f.necesarios} peones.` : 'Este año la cosecha viene buena, patrón.'}»</p>`;
  if (m && pestanaH === 'ganado') { const A = f.animal, sanos = m.animales - m.enfermos;
    $('#h-ganado').innerHTML = `<ul class="lista">${fila(A.n[0].toUpperCase() + A.n.slice(1), `${m.animales} (${sanos} sanas${m.enfermos ? `, ${m.enfermos} enfermas` : ''})`)}${fila('Pasto', `alcanza para ${Math.round(m.ha * T.carga)} ${A.n}`)}${fila('Edad del hato', `${Math.round(m.edad)} días${m.edad > A.vida * .7 ? ' · ya está viejo: renueva' : ''}`)}${fila('Da', `${prod.i} ${prod.n} · ${((f.prodHora?.[T.prod] || 0) * 24).toFixed(1)} ${prod.u}/día`)}</ul>
      <div class="h-acciones">${btn('animal+', `Comprar ${A.uno} · S/ ${A.precio}`, E.dinero >= A.precio)}${btn('animal-', `Vender ${A.uno}`, sanos > 0)}${m.enfermos ? btn('curar', `Llamar al curador · S/ ${m.enfermos * TY.CFG.curarAnimal}`, E.dinero >= m.enfermos * TY.CFG.curarAnimal) : ''}</div>
      <p class="h-nota">Sin pasto, sin agua o sin quien las cuide, se enferman. Nacen crías si hay pasto de sobra.</p>`; }
  if (m && pestanaH === 'peones') $('#h-peones').innerHTML = `<ul class="lista">${fila('Peones', `${m.peones} de ${f.necesarios} que hacen falta`)}${fila('Jornal', `S/ ${TY.CFG.jornal} por peón al día · hoy S/ ${m.peones * TY.CFG.jornal}`)}${fila('Rinde', `${Math.round(Math.max(TY.CFG.cuidadoSolo, Math.min(1, m.peones / f.necesarios)) * 100)} %`)}</ul>
    <div class="h-acciones">${btn('peon+', `Contratar peón · S/ ${TY.CFG.jornal}/día`)}${btn('peon-', 'Despedir uno', m.peones > 0)}</div><p class="h-nota">El jornal se paga a medianoche de tu plata. Dos días sin pago y la gente se va.</p>`;
  if (m && pestanaH === 'vender') { const dest = masCercano(f), ops = TY.opcionesVenta(f.id, dest), cap = capacidad(), libre = Math.max(0, cap.kg - pesoCarga());
    $('#h-vender').innerHTML = `<ul class="lista">${fila('En bodega', `${f.bodegaUsada} kg · valen S/ ${ops[0]?.valor.toFixed(2) || 0}${cal}`)}${fila('Pueblo más cercano', `${dest.nombre} · ${ops[0]?.km.toFixed(1)} km`)}</ul>
      <div class="h-acciones">${ops.map(o => btn('vender', `${o.n} · S/ ${o.pago.toFixed(0)}${o.horas ? ` · ${o.horas} h` : ''}`, o.kg > 0 && o.pago > 0, `data-como="${o.como}"`)).join('')}${btn('cargar', `Cargar ${cap.como} (${Math.floor(libre)} kg libres)`, f.bodegaUsada > 0)}</div>
      <p class="h-nota">Acopiador: paga al toque pero menos. Arriero con mulas: barato y lento. Avioneta: rápida y cara. O cárgalo tú y véndelo en un mercado.</p>`; }
  $('#h-msg').textContent = msg; $('#h-plata').textContent = fmt(E.dinero);
}
$('#hacienda').addEventListener('click', e => {
  const tab = e.target.closest('[role=tab]'); if (tab) { pestanaH = tab.id.slice(3); return pintarHacienda(); }
  const b = e.target.closest('[data-h]'); if (!b || b.disabled) return; const id = haciendaAqui, a = b.dataset.h; let r = { msg: '' };
  if (a === 'salir') return cerrarPaneles();
  if (a === 'catastro') { cerrarPaneles(); return abrir('#inventario', () => { pintarInventario(); pestanaInv('catastro'); }); }
  if (a === 'comprar') { r = TY.comprar(id); if (r.ok) { H3D?.actualizar(); logro('hacienda1', 'Primer surco: tu primera hacienda'); } }
  else if (a === 'credito') r = TY.pedirCredito(+b.dataset.monto);
  else if (a === 'pagar') { r = TY.pagar(Math.min(TY.credito().deuda, E.dinero)); if (r.saldado) logro('sindeudas', 'Sin deudas: pagaste tu crédito'); }
  else if (a === 'rehab') { r = TY.rehabilitar(id); H3D?.actualizar(); }
  else if (a === 'ampliar') r = TY.ampliar(id);
  else if (a === 'fumigar') { r = TY.fumigar(id); if (r.ok) logro('roya', 'Contra la roya: salvaste tu cafetal'); }
  else if (a === 'curar') r = TY.curar(id);
  else if (a === 'animal+') r = TY.comprarAnimal(id);
  else if (a === 'animal-') r = TY.venderAnimal(id);
  else if (a === 'peon+') r = TY.contratar(id, 1);
  else if (a === 'peon-') r = TY.contratar(id, -1);
  else if (a === 'vender') r = TY.vender(id, b.dataset.como, masCercano(TY.get(id)));
  else if (a === 'cargar') r = TY.cargar(id, Math.max(0, capacidad().kg - pesoCarga()));
  actualizarHUD(); guardar(); pintarHacienda(r.msg || '');
});
$('#hacienda').addEventListener('keydown', e => { const tabs = [...$$('#hacienda [role=tab]')].filter(t => !t.hidden), i = tabs.findIndex(t => t.id.slice(3) === pestanaH);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const t = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; pestanaH = t.id.slice(3); pintarHacienda(); $('#' + t.id).focus(); }
  else if (/^[1-5]$/.test(e.key) && tabs[+e.key - 1]) { pestanaH = tabs[+e.key - 1].id.slice(3); pintarHacienda(); } });
// catastro: pestaña dentro del inventario
function pestanaInv(k) { for (const [t, p] of [['ip-alforja', 'inv-alforja'], ['ip-catastro', 'inv-catastro']]) { const on = t === 'ip-' + k; $('#' + t).setAttribute('aria-selected', on); $('#' + t).tabIndex = on ? 0 : -1; $('#' + p).hidden = !on; } if (k === 'catastro') pintarCatastro(); }
$('#inventario').addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (t) return pestanaInv(t.id.slice(3));
  const b = e.target.closest('[data-marcar]'); if (b) { const h = TY.get(b.dataset.marcar); DESTINO_TY = { x: h.x, z: h.z, nombre: h.nombre }; b.textContent = 'Marcada'; aviso(`Hacienda ${h.nombre} marcada en tu mapa`, 2500); } });
let DESTINO_TY = null;
function pintarCatastro() {
  const yo = E.modo === 'avion' ? avion.position : J.pos, ids = TY.conocidas(), mias = TY.mias().length, total = TY.HACIENDAS.length;
  const lista = ids.map(id => TY.ficha(id)).map(f => ({ ...f, d: Math.hypot(f.x - yo.x, f.z - yo.z) })).sort((a, b) => (b.mia - a.mia) || a.d - b.d);
  $('#cat-cuenta').textContent = `Descubiertas ${ids.filter(id => TY.ficha(id).conocida === 'vista').length} de ${total} · De oídas ${ids.filter(id => TY.ficha(id).conocida === 'oida').length} · Tuyas ${mias}`;
  $('#cat-lista').innerHTML = lista.length ? lista.map(f => f.conocida === 'oida' ? `<li><span><b>Hacienda ${f.nombre}</b><small>de oídas · búscala en el círculo del mapa</small></span><em>¿${(f.d / 1000).toFixed(1)} km?</em></li>`
    : `<li class="${f.mia ? 'tuya' : ''}"><span><b>Hacienda ${f.nombre}</b><small>${f.tipoN} · ${Math.round(f.y)} m</small></span><em>${f.m ? f.m.ha : f.ha} ha</em><em>${(f.d / 1000).toFixed(1)} km</em><em class="cat-rinde">${f.mia ? `S/ ${f.m.ayer}/día` : '—'}</em><em>${f.mia ? 'Tuya' : f.estado === 'npc' ? 'Tiene dueño' : `${ESTADO_TXT[f.estado]} S/ ${f.precio.toLocaleString('es-PE')}`}</em><button data-marcar="${f.id}" aria-label="Marcar Hacienda ${f.nombre} en el mapa">Marcar</button></li>`).join('')
    : '<li><span>Aún no conoces ninguna hacienda. Explora a pie, vuela bajo sobre el campo o escucha lo que se cuenta en los mercados.</span></li>';
}
// cada medio segundo: ¿descubriste una hacienda? ¿pasó algo en las tuyas?
function pasoTycoon() {
  const yo = E.modo === 'avion' ? avion.position : J.pos, f = TY.revisar(yo.x, yo.z, E.modo === 'avion' ? yo.y : null);
  if (f) { const a = $('#aviso'); a.classList.add('hallazgo'); a.innerHTML = `Descubriste la Hacienda ${f.nombre}<small>${f.ha} ha · ${f.tipoN} · ${f.estado === 'npc' ? 'tiene dueño' : f.estado === 'abandonada' ? `abandonada · S/ ${f.precio.toLocaleString('es-PE')}` : `en venta S/ ${f.precio.toLocaleString('es-PE')}`}</small>`; a.hidden = false;
    clearTimeout(avisoT); avisoT = setTimeout(() => { a.hidden = true; a.classList.remove('hallazgo'); }, 4500); if (TY.estado.stats.descubiertas >= 5) logro('desdeaire', 'Explorador: descubriste 5 haciendas'); guardar(); }
  for (const [a, b] of TY.eventos()) toast(a, b);
}
const panelAbierto = () => document.body.classList.contains('editando-hud') || [...document.querySelectorAll('.panel')].some(p => !p.hidden);
function abrir(sel, pintar) { armarAtras(); if (!$(sel).hidden) return cerrarPaneles(); cerrarPaneles(); soltarTodo(); pintar(); $(sel).hidden = false; document.exitPointerLock?.(); }
function cerrarPaneles() { document.querySelectorAll('.panel').forEach(p => p.hidden = true); }
document.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', cerrarPaneles));
// tocar fuera de la ventana la cierra
document.addEventListener('click', e => { if (!panelAbierto() || HUD?.editando || !(e.target instanceof Element) || e.target.closest('.panel,button,a,input,select,label,canvas#minimapa,.dialogo,.mp-fondo,.mp-escribir,.hud-editor,.inicio-in')) return; cerrarPaneles(); });
// botón «Atrás» del celular: cierra la ventana abierta o abre el menú; ya no te saca del juego
function armarAtras() { try { if (!history.state?.juego) history.pushState({ juego: 1 }, ''); } catch {} }
addEventListener('popstate', () => {
  const dlg = $('#dialogo'), sala = document.querySelector('.mp-fondo'); if (!jugando && dlg.hidden && !sala && !panelAbierto() && $('#modo').hidden) return; // en el inicio, sin nada abierto, sí sale
  if (!dlg.hidden) dlg.hidden = true; else if (sala) { /* la sala tiene sus propios botones */ } else if (HUD?.editando) HUD.cerrar(); else if (panelAbierto()) cerrarPaneles(); else if (jugando) abrir('#ajustes', pintarAjustes); else ocultarModo();
  armarAtras(); });
$('#minimapa').addEventListener('click', () => jugando && abrir('#mapa', pintarMapaGrande));

/* ───────────── mapas ───────────── */
const NIT = Math.max(1, (BAJA ? 1280 : 1800) / N); // el mapa se dibuja a mayor tamaño para que ríos y caminos salgan con línea fina y no a cuadritos
const relieve = document.createElement('canvas'); relieve.width = relieve.height = Math.round(N * NIT);
{
  const base = document.createElement('canvas'); base.width = base.height = N; const b = base.getContext('2d'), g = relieve.getContext('2d'), d = b.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const h = ALT[i], s = clamp((ALT[i] - (ALT[i + 1] ?? h)) * .06 + .5, 0, 1), t = (h - META.min) / (META.max - META.min);
    d.data.set([40 + t * 120 * s + 30 * s, 70 + t * 90 * s + 40 * s, 40 + t * 50 * s + 10 * s, 255], i * 4); }
  b.putImageData(d, 0, 0); RIBERAS.pintarCuencas(b, N, CELDA); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(base, 0, 0, N * NIT, N * NIT); g.scale(NIT, NIT);
  RIBERAS.pintarAgua(g, CELDA); // cuencas, divisorias de aguas, ríos con su ancho real y lagunas
  // caminos reales: carreteras más claras y gruesas, trochas finas
  g.lineCap = g.lineJoin = 'round';
  for (const L of [...CAMINOS.LINEAS].sort((a, b) => b.t - a.t)) { g.strokeStyle = L.t <= 1 ? 'rgba(240,215,160,.95)' : L.t <= 2 ? 'rgba(220,195,150,.85)' : 'rgba(205,185,150,.7)'; g.lineWidth = L.t <= 1 ? 1.6 * N / 400 : N / 400;
    g.beginPath(); for (let i = 0; i < L.p.length; i += 2) { const x = (L.p[i] + MITAD) / CELDA, z = (L.p[i + 1] + MITAD) / CELDA; i ? g.lineTo(x, z) : g.moveTo(x, z); } g.stroke(); }
}
const aMapa = (x, z, W) => [(x + MITAD) / META.tamano_m * W, (z + MITAD) / META.tamano_m * W];
function dibujarMapa(cv, zoom) {
  const g = cv.getContext('2d'), W = cv.width, yo = E.modo === 'avion' ? avion.position : J.pos;
  g.save(); g.fillStyle = '#111'; g.fillRect(0, 0, W, W);
  if (zoom) { const esc = W / (2400 / CELDA); g.translate(W / 2, W / 2); g.scale(esc, esc); g.translate(-(yo.x + MITAD) / CELDA, -(yo.z + MITAD) / CELDA); g.drawImage(relieve, 0, 0, N, N); g.restore(); g.save(); }
  else g.drawImage(relieve, 0, 0, W, W);
  const k = zoom ? W / 168 : W / 600; g.imageSmoothingQuality = 'high'; // tamaño de puntos y letras según lo nítido del lienzo
  const pto = (x, z, c, r, t) => { r *= k; let [px, py] = aMapa(x, z, W); if (zoom) { px = W / 2 + (x - yo.x) / 2400 * W; py = W / 2 + (z - yo.z) / 2400 * W; } g.fillStyle = c; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); if (t) { g.fillStyle = '#f4f4f2'; g.font = `500 ${13 * k}px Jost, sans-serif`; g.lineWidth = 3 * k; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,14,10,.75)'; g.strokeText(t, px + r + 3 * k, py + 4 * k); g.fillText(t, px + r + 3 * k, py + 4 * k); } };
  const S = ECO.estado; // fletes: el pueblo de destino brilla en dorado; caravanas de arrieros en marrón
  for (const c of S.carga) { const d = ECO.lugares.find(l => l.nombre === c.a); if (d) pto(d.x, d.z, 'rgba(255,209,102,.55)', zoom ? 6 : 11); }
  for (const c of S.caravanas) { const p = ECO.posCaravana(c); pto(p.x, p.z, c.v ? '#4aa3d8' : '#c8874a', zoom ? (c.v ? 2.8 : 2.2) : (c.v ? 3.8 : 3.2)); }
  pto(PUEBLO.x, PUEBLO.z, '#d9b46a', zoom ? 4 : 6, !zoom && NOMBRE_PUEBLO); for (const c of CASERIOS) pto(c.x, c.z, '#cfe3c0', zoom ? 2.5 : 4, !zoom && c.nombre); pto(CUMBRE.x, CUMBRE.z, '#e8e0d0', zoom ? 3 : 5, !zoom && `Cumbre ${Math.round(CUMBRE.y)} m`);
  for (const id of TY.conocidas()) { const h = TY.ficha(id); if (h.conocida === 'oida') { if (!zoom) { const [cx, cy] = aMapa(h.x, h.z, W); g.strokeStyle = 'rgba(232,200,140,.7)'; g.lineWidth = 1.5 * k; g.setLineDash([4 * k, 4 * k]); g.beginPath(); g.arc(cx + 9 * k, cy - 6 * k, 400 / META.tamano_m * W, 0, 7); g.stroke(); g.setLineDash([]); } continue; }
    if (zoom && !h.mia) continue; pto(h.x, h.z, h.mia ? '#ffd166' : '#b98a5a', zoom ? 2.5 : 4, !zoom && h.nombre); } // haciendas: solo las que ya descubriste
  { g.strokeStyle = '#fffdf6'; g.lineCap = 'butt'; const esc = zoom ? W / 2400 : W / META.tamano_m; // pistas de aterrizaje: rayitas blancas con el rumbo de cada una
    for (const p of [PISTA, ...PISTAS]) { let [px, py] = aMapa(p.x, p.z, W); if (zoom) { px = W / 2 + (p.x - yo.x) / 2400 * W; py = W / 2 + (p.z - yo.z) / 2400 * W; if (px < -20 || py < -20 || px > W + 20 || py > W + 20) continue; }
      const L = Math.max(p.largo * esc, 9 * k) / 2, c = Math.cos(p.ang) * L, t = Math.sin(p.ang) * L; for (const [col, an] of [['rgba(20,14,10,.8)', 4.6], ['#fffdf6', 2.4]]) { g.strokeStyle = col; g.lineWidth = an * k; g.beginPath(); g.moveTo(px - c, py - t); g.lineTo(px + c, py + t); g.stroke(); } } }
  if (DESTINO_TY) pto(DESTINO_TY.x, DESTINO_TY.z, '#ff8a5c', zoom ? 3.5 : 6); // la hacienda que marcaste en el catastro
  MP?.mapa(pto); // amigos de la sala
  let [px, py] = zoom ? [W / 2, W / 2] : aMapa(yo.x, yo.z, W); const dir = E.modo === 'avion' ? fwd : new THREE.Vector3(Math.sin(J.yaw), 0, Math.cos(J.yaw)), a = Math.atan2(dir.x, -dir.z);
  g.translate(px, py); g.rotate(a); g.fillStyle = '#ff5a3c'; g.beginPath(); g.scale(k, k); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3.4); g.lineTo(-5.5, 6); g.closePath(); g.stroke(); g.fill(); g.restore();
}
function pintarMapaGrande() {
  dibujarMapa($('#mapa-grande'), false);
  const S = ECO.estado, rk = ECO.ranking(), max = Math.max(1, rk[0].riqueza), nCam = S.caravanas.filter(c => c.v).length, nArr = S.caravanas.length - nCam;
  $('#mapa-eco').innerHTML = `<section><h3>Riqueza de los pueblos</h3><ol>${rk.map(p => `<li><span>${p.nombre}</span><b>${fmt(p.riqueza)}</b><i><b style="width:${(p.riqueza / max * 100).toFixed(1)}%"></b></i><small>${p.nivel}${p.tendencia > 1 ? ' · creciendo' : p.tendencia < -1 ? ' · en baja' : ''}</small></li>`).join('')}</ol></section>
    <section><h3>Caminos y comercio</h3><ul class="noticias"><li>🐴 ${nArr ? `${nArr} caravana${nArr > 1 ? 's' : ''} de arrieros en camino (puntos marrones)` : 'Ninguna caravana de arrieros en camino ahora'}</li><li>🚚 ${nCam > 1 ? `${nCam} camiones y tráileres de carga en la carretera` : nCam ? 'Un camión de carga en la carretera' : 'Ningún camión de carga en la carretera ahora'}${nCam ? ' (puntos celestes)' : ''}</li>${S.carga.length ? `<li>📦 Tus fletes van a los pueblos marcados en dorado</li>` : ''}${S.noticias.slice(0, 5).map(n => `<li>${n.txt}</li>`).join('')}</ul></section>`;
}

/* ───────────── HUD ───────────── */
let avisoT;
function aviso(t, ms) { const a = $('#aviso'); a.classList.remove('hallazgo'); a.classList.toggle('fijo', !ms); a.textContent = t; a.hidden = false; clearTimeout(avisoT); if (ms) avisoT = setTimeout(() => a.hidden = true, ms); }
const nombreZona = (x, z, h) => { if (Math.hypot(x - FINCA.x, z - FINCA.z) < 130) return 'Finca Limphoria'; for (const c of CASERIOS) if (Math.hypot(x - c.x, z - c.z) < c.r + 60) return c.nombre; const sb = SIEMBRAS.find(p => Math.hypot(x - p.x, z - p.z) < Math.max(p.lu, p.lv) / 2); if (sb) return sb.n; const dp = Math.hypot(x - PUEBLO.x, z - PUEBLO.z); if (dp < 260) return NOMBRE_PUEBLO; const rc = RIBERAS.rioCercano(x, z, 35); if (rc?.cuenca) return rc.cuenca.nombre; if (h > 2450) return 'Pajonal de las cumbres'; if (h > 1900) return 'Bosque de neblina'; if (h > 900) return GENERADO ? 'Laderas de cafetal' : 'Cafetales de Lalaquiz'; return 'Valle del río'; };
// barra rápida: hasta 6 casillas con lo que llevas (se toca para abrir el inventario)
let firmaBarra = '';
function pintarBarra() {
  const b = $('#barra-rapida'), ver = false; b.hidden = true; if (!ver) return; // el dueño la quitó (4.17): la alforja se abre con su botón
  const ids = Object.keys(E.inv).filter(id => ITEMS[id]).slice(0, 6), firma = ids.map(id => id + E.inv[id]).join();
  if (firma === firmaBarra) return; firmaBarra = firma;
  b.innerHTML = Array.from({ length: 6 }, (_, k) => { const id = ids[k]; return id ? `<span title="${ITEMS[id].n}"><i>${ITEMS[id].i}</i>${E.inv[id] > 1 ? `<b>${E.inv[id] > 999 ? '999+' : E.inv[id]}</b>` : ''}</span>` : '<span class="vacia"></span>'; }).join('');
}
$('#barra-rapida').addEventListener('click', () => jugando && abrir('#inventario', pintarInventario));
function actualizarHUD() {
  pintarBarra();
  const yo = E.modo === 'avion' ? avion.position : J.pos, hh = Math.floor(E.hora), mm = Math.floor((E.hora - hh) * 60);
  $('#dinero').textContent = fmt(E.dinero);
  $('#altitud').textContent = `${Math.round(yo.y).toLocaleString('es-PE')} m`;
}

/* ───────────── día y noche ───────────── */
const solDir = new THREE.Vector3(), lunaDir = new THREE.Vector3(0, 1, 0), luzDir = new THREE.Vector3(0, 1, 0), tmpC = new THREE.Color(); // luzDir: de dónde viene la luz que hace sombra (sol de día, luna de noche)
function cielos() {
  const t = (E.hora - 6) / 12 * Math.PI, elev = Math.sin(t) * 1.2 - .05, az = -1.1 + (E.hora - 6) / 12 * 1.4;
  solDir.setFromSphericalCoords(1, Math.PI / 2 - elev, az);
  { const tl = ((E.hora - 17.4 + 24) % 24) / 13.2 * Math.PI; lunaDir.setFromSphericalCoords(1, Math.PI / 2 - (Math.sin(tl) * .95 - .06), -1 + tl / Math.PI * 1.7); }
  ATMOS.actualizar(solDir, camara.position.y, { nub: CLIMA.ahora.nub, bruma: CLIMA.ahora.niebla, oscuro: CLIMA.ahora.rayos });
  const dia = clamp(elev * 3 + .3, 0, 1), dorado = clamp(1 - Math.abs(elev - .12) * 6, 0, 1);
  sol.intensity = 3.2 * clamp(elev * 4, 0, 1); { const c = ATMOS.color.sol, m = Math.max(c.r, .02); sol.color.setRGB(1, Math.pow(clamp(c.g / m, .2, 1), .85), Math.pow(clamp(c.b / m, .08, 1), .85)); } // el sol se enrojece solo al cruzar más aire
  hemi.intensity = 1.25 + .4 * dia;
  const luna01 = clamp((-elev - .03) * 7, 0, 1) * clamp(lunaDir.y * 5, 0, 1); if (elev > -.02) luzDir.copy(solDir); else { luzDir.copy(lunaDir); sol.intensity = .85 * luna01; sol.color.setRGB(.56, .7, 1); }
  ATMOS.noche(lunaDir, clamp(-elev * 5 + .15, 0, 1) * (1 - CLIMA.ahora.nub * .92) * (1 - CLIMA.ahora.niebla * .6)); renderer.toneMappingExposure = lerp(.78, .95, dia);
  escena.fog.color.copy(ATMOS.color.espalda).lerp(ATMOS.color.horizonte, .4); if (dia < .3) hemi.color.setRGB(.6, .72, 1); else hemi.color.setHex(0xcfe3ff);
  const luz = new THREE.Color().setRGB(lerp(.25, 1, dia), lerp(.27, lerp(1, .85, dorado), dia), lerp(.35, lerp(1, .78, dorado), dia));
  marNubes.malla.material.uniforms.uOpac.value = Math.max(.5, clamp(1 - (E.hora - 8) / 2.5, 0, 1) + clamp((E.hora - 18.5) / 2, 0, .6)); // el mar de nubes nunca se va del todo
  for (const l of LUCES) l.material.color.setHex(dia < .35 ? 0xffc46a : 0x332a10); HALO.U.uNoche.value = clamp((.45 - dia) / .3, 0, 1);
  for (const m of LUZ_CASA) m.emissive?.setHex(dia < .4 ? (m.transparent ? 0x6a4a1c : 0xffc46a) : 0x000000);
  if (POST) { POST.bloom.strength = lerp(.55, .32, dia); POST.grado.uniforms.uNoche.value = POST.tono.noche = 1 - dia; }
  { const c = CLIMA.ahora;
    sol.intensity *= 1 - c.nub * .75 - c.rayos * .12; hemi.intensity *= 1 - c.nub * .25; renderer.toneMappingExposure *= 1 - c.lluvia * .18 - c.rayos * .2; CLIMA.expBase = renderer.toneMappingExposure;
    { const m = clamp(1 - Math.abs(E.hora - 6.9) / 2.3, 0, 1), alba = m * m * (3 - 2 * m) * (1 - c.nub * .5); NIEBLA.uNbF.value = .55 + c.niebla * .45 + alba * .33; NIEBLA.uNbR.value = clamp(.35 + alba * .65 - c.niebla * .5, 0, 1); } NIEBLA.uNbEsc.value = 420 + c.niebla * 500;
    CLIMA.U.uCol.value.copy(escena.fog.color).multiplyScalar(1.15);
    const luna = luz.multiplyScalar(.16 * (1 - dia)), dl = clamp(elev * 5 + .55, 0, 1) * (1 - c.nub * .45) * (1 - c.rayos * .45), solN = new THREE.Color().copy(ATMOS.color.sol).multiplyScalar(1.05 * dl).add(luna), amb = new THREE.Color().copy(ATMOS.color.cenit).lerp(ATMOS.color.espalda, .45).multiplyScalar(.62).add(luna);
    for (const n of CAPAS_NUBE) { n.malla.material.uniforms.uSolN.value.copy(solN); n.malla.material.uniforms.uAmbN.value.copy(amb); }
    if (jugando || !PBR.listo) { PBR.listo = true; PBR.entorno(ATMOS.domo, tmpC.setRGB(.16, .2, .1).multiplyScalar(.15 + .85 * dia), [Math.round(E.hora * 2), c.nub > .5, c.rayos > .5].join()); } MOJADO.value = c.lluvia * (1 - NEVADA.frio(camara.position.y));
    if (PART) { PART.LUZ.uSolP.value.copy(sol.color).multiplyScalar(sol.intensity * .32); PART.LUZ.uAmbP.value.copy(hemi.color).multiplyScalar(hemi.intensity * .3 * (.3 + .7 * dia)); PART.LUZ.uNocheP.value = clamp((.45 - dia) / .3, 0, 1); PART.LUZ.uLluviaP.value = c.lluvia; }
    NUBES3D.luz({ sol: solN, arriba: amb, abajo: tmpC.copy(ATMOS.color.espalda).multiplyScalar(.3).add(luna), mar: marNubes.malla.material.uniforms.uOpac.value, nub: c.nub }); }
}

/* ───────────── clima: despejado, nublado, llovizna, lluvia y neblina, con transiciones suaves ───────────── */
const NEVADA = crearNevada({ escena, altura }), tmpC2 = new THREE.Color(); NEVADA.preparar(Q.graf.copos); // nieve en las cumbres, o donde estés si se elige en Ajustes (graficos/nieve.js)
const CLIMA = (() => {
  const ESTADOS = { despejado: { nub: 0, lluvia: 0, niebla: 0, rayos: 0 }, nublado: { nub: .7, lluvia: 0, niebla: .15, rayos: 0 }, llovizna: { nub: .8, lluvia: .35, niebla: .35, rayos: 0 }, lluvia: { nub: 1, lluvia: 1, niebla: .5, rayos: 0 }, neblina: { nub: .5, lluvia: 0, niebla: 1, rayos: 0 }, tormenta: { nub: 1, lluvia: 1, niebla: .4, rayos: 1 } };
  const SIGUE = { despejado: ['despejado', 'nublado', 'nublado', 'neblina'], nublado: ['despejado', 'llovizna', 'lluvia', 'neblina', 'tormenta'], llovizna: ['nublado', 'lluvia', 'despejado'], lluvia: ['llovizna', 'nublado', 'tormenta'], neblina: ['despejado', 'nublado', 'llovizna'], tormenta: ['lluvia', 'llovizna'] };
  const NOMBRE = { despejado: 'Despejado', nublado: 'Nublado', llovizna: 'Llovizna', lluvia: 'Lluvia', neblina: 'Neblina', tormenta: 'Tormenta eléctrica' };
  const ahora = { nub: 0, lluvia: 0, niebla: 0, rayos: 0 }; let estado = 'despejado', resta = 90 + Math.random() * 90;
  // lluvia: gotas como líneas que caen en una caja que sigue a la cámara (una sola llamada de dibujo)
  const ND = NIVEL === 'baja' ? 1200 : NIVEL === 'media' ? 2500 : 4500, pos = new Float32Array(ND * 6);
  for (let i = 0; i < ND; i++) { const x = (Math.random() - .5) * 60, y = Math.random() * 40, z = (Math.random() - .5) * 60; pos.set([x, y, z, x, y - .7, z], i * 6); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uI: { value: 0 }, uCol: { value: new THREE.Color(.75, .8, .85) } };
  const lineas = new THREE.LineSegments(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `uniform float uT, uI; uniform vec3 uCam; varying float vA;
      void main(){ vec3 p = position; float sem = fract(sin(dot(floor(p.xz * 3.), vec2(12.9, 78.2))) * 43758.5);
        p.y = mod(p.y - uT * 22. - sem * 40. - uCam.y, 40.) - 20.; p.x = mod(p.x - uCam.x + uT * 2.5, 60.) - 30.; p.z = mod(p.z - uCam.z, 60.) - 30.;
        p.y += mod(float(gl_VertexID), 2.) > .5 ? -.7 : 0.; p.x += mod(float(gl_VertexID), 2.) > .5 ? .08 : 0.;
        vA = step(sem, uI) * (1. - smoothstep(18., 30., length(p.xz)));
        gl_Position = projectionMatrix * viewMatrix * vec4(p + uCam, 1.); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uI; varying float vA; void main(){ if (vA < .01) discard; gl_FragColor = vec4(uCol, vA * .55); }` }));
  lineas.frustumCulled = false; lineas.renderOrder = 4; escena.add(lineas);

  // relámpagos: destello que ilumina todo, rayo quebrado en el horizonte y trueno que llega con retraso según la distancia
  const luzRayo = new THREE.AmbientLight(0xd6e0ff, 0); escena.add(luzRayo);
  const matRayo = new THREE.MeshBasicMaterial({ color: 0xf2f5ff, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
  const rayo = new THREE.Mesh(new THREE.BufferGeometry(), matRayo); rayo.frustumCulled = false; rayo.renderOrder = 5; escena.add(rayo);
  let tRayo = 6 + Math.random() * 8, flash = 0, secuencia = [];
  function trazarRayo(cam) { // cinta en zigzag con ramas, mirando a la cámara
    const a = Math.random() * Math.PI * 2, d = 350 + Math.random() * 900, bx = cam.x + Math.sin(a) * d, bz = cam.z + Math.cos(a) * d, base = altura(bx, bz), techo = Math.max(cam.y, base) + 520 + Math.random() * 200;
    const lx = Math.cos(a), lz = -Math.sin(a), v = [], tramo = (puntos, ancho) => { for (let i = 0; i < puntos.length - 1; i++) { const [x1, y1, z1] = puntos[i], [x2, y2, z2] = puntos[i + 1], w1 = ancho * (1 - i / puntos.length), w2 = ancho * (1 - (i + 1) / puntos.length);
      v.push(x1 - lx * w1, y1, z1 - lz * w1, x1 + lx * w1, y1, z1 + lz * w1, x2 + lx * w2, y2, z2 + lz * w2, x1 - lx * w1, y1, z1 - lz * w1, x2 + lx * w2, y2, z2 + lz * w2, x2 - lx * w2, y2, z2 - lz * w2); } };
    const camino = (x, y, z, yFin, n, salto) => { const p = [[x, y, z]]; for (let i = 1; i <= n; i++) { x += (Math.random() - .5) * salto; z += (Math.random() - .5) * salto * .4; p.push([x, y + (yFin - y) * i / n, z]); } return p; };
    const tronco = camino(bx + (Math.random() - .5) * 120, techo, bz, base, 16, 46); tramo(tronco, 3.2);
    for (let r = 0; r < 2 + Math.floor(Math.random() * 3); r++) { const k = 2 + Math.floor(Math.random() * 9), [x, y, z] = tronco[k]; tramo(camino(x, y, z, y - 60 - Math.random() * 120, 5, 40), 1.4); }
    rayo.geometry.dispose(); rayo.geometry = new THREE.BufferGeometry(); rayo.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return d;
  }
  function trueno(dist) { if (!AU || document.hidden) return; const ac = AU.ac, dur = 4.5, n = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), b = n.getChannelData(0); let lp = 0;
    const cerca = 1 - Math.min(1, dist / 1400);
    for (let i = 0; i < b.length; i++) { const t = i / ac.sampleRate, golpe = Math.exp(-t * 9) * cerca * 1.6, ret = Math.exp(-t * .9) * (.55 + .45 * Math.sin(t * 5.3 + Math.sin(t * 1.7) * 3)), r = Math.random() * 2 - 1; lp += (r - lp) * (.05 + golpe * .3); b[i] = lp * (ret + golpe) * Math.min(1, t * 30); }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = n; f.type = 'lowpass'; f.frequency.value = 260 + cerca * 600; g.gain.value = .9 + cerca * .9; s.connect(f).connect(g).connect(AU.maestro); s.start(ac.currentTime + Math.min(3.5, dist / 340)); }
  return {
    get estado() { return estado; }, get nombre() { return NOMBRE[estado]; }, get flash() { return flash; }, ahora, U, lineas,
    cambiar(e) { estado = e; resta = 120 + Math.random() * 150; if (jugando) toast('Cambia el clima', NOMBRE[e]); },
    update(dt, cam, bajoAgua) {
      if (NEVADA.modo !== 'todo') resta -= dt; if (resta < 0) { const l = SIGUE[estado]; this.cambiar(l[Math.floor(Math.random() * l.length)]); }
      const nieva = NEVADA.modo === 'todo', o = nieva ? NEVADA.clima : ESTADOS[estado], k = 1 - Math.exp(-dt / (nieva ? 5 : 12)); for (const c in ahora) ahora[c] = lerp(ahora[c], o[c], k);
      U.uT.value += dt; U.uCam.value.copy(cam); U.uI.value = ahora.lluvia * (1 - NEVADA.frio(cam.y)) * (cam.y - altura(cam.x, cam.z) < 600 ? 1 : 0); NEVADA.paso(dt, cam, ahora.lluvia, bajoAgua || !!CASA_ACTUAL, renderer.domElement.height, camara.fov, tmpC.copy(hemi.color).multiplyScalar(hemi.intensity * .34).add(tmpC2.copy(sol.color).multiplyScalar(sol.intensity * .16)));
      lineas.visible = U.uI.value > .02 && !bajoAgua;
      if (ahora.rayos > .6 && (tRayo -= dt) < 0) { tRayo = 5 + Math.random() * 12; const d = trazarRayo(cam); secuencia = [0, .09, .2 + Math.random() * .1].map(t => ({ t, i: .7 + Math.random() * .5 })); trueno(d); navigator.vibrate?.(d < 600 ? 40 : 0); }
      for (const p of secuencia) if ((p.t -= dt) <= 0 && p.t > -dt * 1.5) flash = Math.max(flash, p.i); secuencia = secuencia.filter(p => p.t > -.5);
      flash = Math.max(0, flash - dt * 5.5); const ve = bajoAgua ? .25 : 1;
      if (this.expBase) renderer.toneMappingExposure = this.expBase * (1 + flash * .9 * ve);
      luzRayo.intensity = flash * 3.2 * ve; matRayo.opacity = Math.min(1, flash * 1.6); rayo.visible = flash > .02;
    },
  };
})();

/* ───────────── calidad en tiempo real ───────────── */
// resolución dinámica (escala del lienzo entre escalaMin y 1 para sostener el tiempo por cuadro), límite de FPS,
// prueba de 3 s en la pantalla de inicio y panel de Ajustes. El relieve se elige al cargar (cambiarlo pide recargar).
const CAL = { base: Math.min(devicePixelRatio, Q.pixelMax), escala: 1, tope: 1, tSube: 0, costo: 16, tAjuste: 0, muestras: null, prueba: null, celdasCargadas: Q.terrenoCeldas };
const blobs = (() => { // sombras de contacto baratas (Baja): un disco oscuro bajo el jugador, la avioneta y la gente
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 2 + NPCS.length); m.frustumCulled = false; escena.add(m);
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), P = new THREE.Vector3(), q = new THREE.Quaternion();
  const poner = (i, x, z, r) => { P.set(x, altura(x, z) + .05, z); S.set(r, 1, r); M.compose(P, q, S); m.setMatrixAt(i, M); };
  return { malla: m, update() { if (!m.visible) return; poner(0, J.pos.x, J.pos.z, E.modo === 'pie' ? 1.3 : 0); poner(1, avion.position.x, avion.position.z, A.enSuelo ? 9 : 0); NPCS.forEach((n, i) => poner(2 + i, n.o.position.x, n.o.position.z, n.o.visible ? 1.2 : 0)); m.instanceMatrix.needsUpdate = true; } };
})();
function aplicarCalidad(n) {
  NIVEL = n; Q = TABLA[n]; BAJA = n === 'baja';
  CAL.base = Math.min(devicePixelRatio, Q.pixelMax); CAL.escala = 1; CAL.tope = topeMovil(); CAL.tSube = 0; ratio = CAL.base; renderer.setPixelRatio(ratio);
  const sombras = n !== 'baja';
  if (renderer.shadowMap.enabled !== sombras) { renderer.shadowMap.enabled = sombras; sol.castShadow = sombras; escena.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
  if (sol.shadow.mapSize.x !== Q.sombra.mapa) { sol.shadow.mapSize.set(Q.sombra.mapa, Q.sombra.mapa); sol.shadow.map?.dispose(); sol.shadow.map = null; }
  { const e = Q.sombra.extension; Object.assign(sol.shadow.camera, { left: -e, right: e, top: e, bottom: -e }); sol.shadow.camera.updateProjectionMatrix(); abrirSombra(sol, e); }
  blobs.malla.visible = !sombras; FISICA?.sombras(!sombras);
  nubesAltas.malla.geometry.instanceCount = Math.min(Q.nubes, nubesAltas.puntos.length);
  NUBES3D.preparar(Q.graf.nubes); if (NUBES3D.mapa()) SOMBRA_NUBE.uMapaN.value = NUBES3D.mapa(); PBR.usar(Q.graf.pbr); for (const c of CAPAS_NUBE) c.malla.visible = !Q.graf.nubes;
  PART?.preparar(Q.graf.particulas, Q.graf.ambiente); REFLEJO.preparar(Q.graf.espejo); MONTE?.armar(Q.graf); RELIEVE?.armar(Q.graf.relieve, Q.graf.pbr); NEVADA.preparar(Q.graf.copos);
  VEG?.setNivel(n); AGUA.setCalidad(Q.agua); POST.armar(Q);
  pintarAjustes();
}
const fpsTope = () => (MOVIL && Q.fpsMaxMovil) || Q.fpsMax;
// celular: si dibujar cuesta poco más de la mitad del tiempo que hay, sube la nitidez por escalones; si uno no aguanta, baja y espera un minuto
function topeMovil() { return MOVIL && Q.pixelMovil ? Math.max(1, Math.min(devicePixelRatio, Q.pixelMovil) / Math.min(devicePixelRatio, Q.pixelMax)) : 1; }
function resolucionDinamica(dt) {
  CAL.tSube += dt; CAL.tAjuste += dt; if (CAL.tAjuste < .5) return; CAL.tAjuste = 0;
  const obj = Math.max(Q.msObjetivo, fpsTope() ? 1000 / fpsTope() : 0); let e = CAL.escala;
  if (e >= 1 && CAL.costo < obj * .62) { if (CAL.tSube > 1.5 && e < CAL.tope) { e = Math.min(CAL.tope, e + .15); CAL.tSube = 0; } }
  else if (e > 1) { if (CAL.costo > obj * .8) { e = Math.max(1, e - .15); CAL.tSube = -60; } }
  else if (CAL.costo > obj * 1.12) e = Math.max(Q.escalaMin, e - .05); else if (CAL.costo < obj * 1.02) e = Math.min(1, e + .025);
  if (e !== CAL.escala) { CAL.escala = e; ratio = CAL.base * e; renderer.setPixelRatio(ratio); POST.tamPost(); }
}
function pintarAjustes() {
  $('#menu-atajos').hidden = !jugando; $('#aj-titulo').textContent = jugando ? 'Menú' : 'Ajustes'; $('#ajustes').scrollTop = 0;
  const sel = $('#aj-calidad'); if (!sel) return; sel.value = forzada() || guardada();
  const pr = CAL.prueba ? ` · prueba de 3 s: ${CAL.prueba.p50.toFixed(1)} ms por cuadro` : '';
  $('#aj-info').textContent = `Nivel en uso: ${Q.nombre} · resolución ${Math.round(CAL.escala / CAL.tope * 100)} % · ${Math.round(fpsProm)} FPS${fpsTope() ? ' (tope ' + fpsTope() + ')' : ''}\nGPU: ${DISP.gpu} · ${DISP.memoria} GB · ${DISP.nucleos} núcleos${pr}`;
  $('#aj-nota').hidden = Q.terrenoCeldas === CAL.celdasCargadas;
}
{
  const sel = $('#aj-calidad');
  sel.addEventListener('change', () => { const v = sel.value; guardarCalidad(v); if (forzada()) history.replaceState(null, '', location.pathname); aplicarCalidad(v === 'auto' ? (CAL.prueba?.nivel || DISP.nivel) : v); });
  $('#aj-recargar').addEventListener('click', () => location.reload());
  const verFps = (() => { try { return localStorage.getItem('limphoria-fps') === '1'; } catch { return false; } })(); $('#aj-fps').checked = verFps; $('#fps').hidden = !verFps;
  $('#aj-fps').addEventListener('change', e => { $('#fps').hidden = !e.target.checked; try { localStorage.setItem('limphoria-fps', e.target.checked ? '1' : '0'); } catch {} });
  $('#aj-nieve').value = NEVADA.modo; $('#aj-nieve').addEventListener('change', e => { NEVADA.usar(e.target.value); if (jugando) aviso({ todo: 'Empieza a nevar', cumbres: 'La nieve queda solo en las cumbres', no: 'La nieve se derrite' }[NEVADA.modo], 2200); });
  $('#aj-tinta').value = String(leerTinta()); $('#aj-tinta').addEventListener('change', e => { try { localStorage.setItem('limphoria-tinta', e.target.value); } catch {} usarTinta(+e.target.value); });
  $('#aj-desenfoque').checked = OPC_DESENFOQUE(); $('#aj-desenfoque').addEventListener('change', e => { try { localStorage.setItem('limphoria-desenfoque', e.target.checked ? '1' : '0'); } catch {} OPC_DESENFOQUE_ON = e.target.checked; POST.armar(Q); });
  { // manejo de la avioneta
    const v = $('#aj-vuelo'), m = $('#aj-mando'), iv = $('#aj-invertir'), cal = $('#aj-calibrar');
    v.value = OPC.vuelo; m.value = OPC.mando; iv.checked = OPC.invertir; cal.hidden = OPC.mando !== 'inclinar';
    document.querySelectorAll('.aj-tactil').forEach(el => { if (!TACTIL) el.hidden = true; });
    v.addEventListener('change', () => { OPC.vuelo = v.value; guardarOpc(); aplicarOpc(); });
    iv.addEventListener('change', () => { OPC.invertir = iv.checked; guardarOpc(); });
    m.addEventListener('change', async () => {
      if (m.value === 'inclinar' && !(await pedirInclinacion())) { m.value = 'botones'; $('#aj-mando-info').textContent = 'Tu celular no dio permiso para usar la inclinación.'; }
      OPC.mando = m.value; guardarOpc(); aplicarOpc(); cal.hidden = OPC.mando !== 'inclinar'; if (INCL.on) calibrar();
    });
    cal.addEventListener('click', () => { calibrar(); cal.textContent = 'Listo · posición guardada'; setTimeout(() => cal.textContent = 'Calibrar posición', 1600); });
    $('#centrar').addEventListener('click', async () => { if (!INCL.g) await pedirInclinacion(); calibrar(); navigator.vibrate?.(15); aviso('Posición centrada', 1000); });
    aplicarOpc();
  }
  for (const b of ['#btn-ajustes', '#hud-ajustes']) $(b).addEventListener('click', () => abrir('#ajustes', pintarAjustes));
  { // sensibilidad de la cámara (dedo y mouse)
    const r = $('#aj-sens'), v = $('#aj-sens-v'), ver = () => v.textContent = (+r.value).toFixed(1) + '×'; r.value = OPC.sens || 1; ver();
    r.addEventListener('input', () => { OPC.sens = +r.value; ver(); guardarOpc(); }); }
  { // Custom HUD: mover, cambiar tamaño y quitar controles (core/hud.js)
    HUD = crearHud({ TACTIL, enJuego: () => jugando, alAbrir: () => { soltarTodo(); document.exitPointerLock?.(); } });
    const b = $('#aj-hud'); b.addEventListener('click', () => { if (HUD.editando) return; cerrarPaneles();
      if (!HUD.abrir()) { abrir('#ajustes', pintarAjustes); b.textContent = 'Primero entra a jugar y vuelve aquí'; setTimeout(() => b.textContent = 'Acomodar controles en pantalla', 2400); } }); }
  { const n = $('#aj-nombre'); n.value = leerNombre(); // tu nombre (lo ven tus amigos en el multijugador)
    n.addEventListener('change', () => { guardarNombre(n.value); n.value = leerNombre(); guardar(); });
    for (const ev of ['keydown', 'keyup']) n.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Enter') n.blur(); }); }
}

/* ───────────── bucle ───────────── */
let AGUA_EST = { bajo: false }, VEG = null, HUMO = null, FISICA = null;
let jugando = false, ultimo = performance.now(), fpsProm = 60, tAcum = 0, tGuardar = 0, tiempo = 0;
const reloj = new THREE.Vector3(), tmp = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const objetivoCam = new THREE.Vector3();

function pasoJugador(dt) {
  if (J.carro) return pasoCarro(dt);
  if (J.moto) return pasoMoto(dt);
  const kx = (pulsado('KeyD') ? 1 : 0) - (pulsado('KeyA') ? 1 : 0) + JOY.x, kz = (pulsado('KeyW') ? 1 : 0) - (pulsado('KeyS') ? 1 : 0) - JOY.y;
  const m = Math.min(1, Math.hypot(kx, kz)), corre = (pulsado('ShiftLeft') || pulsado('ShiftRight') || Math.hypot(JOY.x, JOY.y) > .92) && !J.agachado && J.aliento > .05;
  const alto = J.pos.y > 2000;
  let v = J.burro ? (corre ? 11 : 6.5) : J.agachado ? 2.2 : corre ? 8.5 : 4.4;
  if (m > .1) {
    const ang = camAng.yaw + Math.atan2(-kx, kz) + Math.PI; const dx = Math.sin(ang), dz = Math.cos(ang);
    const sube = (altura(J.pos.x + dx * 1.5, J.pos.z + dz * 1.5) - altura(J.pos.x, J.pos.z)) / 1.5; v *= clamp(1 - Math.max(0, sube) * .9, .35, 1.1);
    J.vel.x = lerp(J.vel.x, dx * v * m, 1 - Math.exp(-dt * 10)); J.vel.z = lerp(J.vel.z, dz * v * m, 1 - Math.exp(-dt * 10));
    J.yaw = Math.atan2(J.vel.x, J.vel.z);
  } else { J.vel.x *= Math.exp(-dt * 12); J.vel.z *= Math.exp(-dt * 12); }
  J.aliento = clamp(J.aliento + (corre && m > .1 ? -(alto ? .22 : .1) : .12) * dt, 0, 1); $('#aliento').classList.toggle('ver', J.aliento < .98); $('#aliento i').style.width = J.aliento * 100 + '%';
  // pendiente > 45°: se resbala
  const sl = pendiente(J.pos.x, J.pos.z); if (sl > .78 && J.suelo && J.pos.y < altura(J.pos.x, J.pos.z) + .4) { /* en un piso o puente no resbalas */ const e = 2, gx = altura(J.pos.x + e, J.pos.z) - altura(J.pos.x - e, J.pos.z), gz = altura(J.pos.x, J.pos.z + e) - altura(J.pos.x, J.pos.z - e); J.vel.x -= gx * 2 * dt * 6; J.vel.z -= gz * 2 * dt * 6; }
  let W = AGUA.aguaEn(J.pos.x, J.pos.z), fondoW = altura(J.pos.x, J.pos.z);
  if (PISCINA?.dentro(J.pos.x, J.pos.z)) { W = { ...W, superficieY: PISCINA.sup, corriente: { x: 0, z: 0 } }; fondoW = sueloEn(J.pos.x, J.pos.z, J.pos.y); } // la piscina de la finca: se nada igual que en el río
  const honda = W.superficieY - fondoW;
  const bajar = pulsado('KeyC') || pulsado('ControlLeft') || pulsado('ControlRight') || BOT.agachar, subirA = pulsado('Space');
  if (bajar && honda > 1.25) J.sumergido = true;
  if (J.burro && honda > .9) { desmontar(); aviso('El burro no entra al agua honda', 1800); }
  const antes = J.agua;
  if (honda > 1.25 && J.pos.y < W.superficieY - .4) J.agua = J.pos.y + 1.55 < W.superficieY - .05 ? 'buceo' : 'nado';
  else J.agua = honda > .25 && J.pos.y < W.superficieY ? 'vadeo' : 'tierra';
  if (J.agua === 'nado' || J.agua === 'buceo') {
    // nadar: sin gravedad, flota con la cabeza fuera; C/Ctrl bucea y Espacio sube; bajo el agua se nada hacia donde mira la cámara
    J.agachado = false; const vn = corre ? 3.6 : 2.4;
    if (J.agua === 'buceo' && J.sumergido && m > .1) { const dirC = camara.getWorldDirection(tmp); dirC.y += .12; const ang = Math.atan2(-kx, kz); const fwdN = kz / Math.max(m, .001), lado = -kx / Math.max(m, .001); J.vel.x = lerp(J.vel.x, (dirC.x * fwdN + dirC.z * lado) * vn * m, 1 - Math.exp(-dt * 4)); J.vel.z = lerp(J.vel.z, (dirC.z * fwdN - dirC.x * lado) * vn * m, 1 - Math.exp(-dt * 4)); J.vel.y = lerp(J.vel.y, dirC.y * fwdN * vn * m, 1 - Math.exp(-dt * 4)); }
    else { J.vel.x = clamp(J.vel.x, -vn, vn); J.vel.z = clamp(J.vel.z, -vn, vn); J.vel.y *= Math.exp(-dt * 3); }
    if (bajar) J.vel.y = lerp(J.vel.y, -2.4, 1 - Math.exp(-dt * 5)); else if (subirA) J.vel.y = lerp(J.vel.y, 2.6, 1 - Math.exp(-dt * 5));
    else if (J.agua === 'nado' || J.aire < 4 || !J.sumergido) J.vel.y = lerp(J.vel.y, (W.superficieY - 1.4 - J.pos.y) * 2.5, 1 - Math.exp(-dt * 3)); // flotar
    else if (m < .1) J.vel.y = lerp(J.vel.y, .7, 1 - Math.exp(-dt * 1.5)); // quieto bajo el agua: sube despacio
    J.pos.addScaledVector(J.vel, dt); J.pos.x += W.corriente.x * dt * .55; J.pos.z += W.corriente.z * dt * .55; // la corriente arrastra
    J.pos.y = Math.min(J.pos.y, W.superficieY - 1.4 + (subirA && honda < 2.2 ? .9 : 0)); J.suelo = false;
    if (J.pos.y < fondoW + .25) { J.pos.y = fondoW + .25; J.vel.y = Math.max(0, J.vel.y); }
    // trepar a la orilla: si delante hay tierra más alta que el agua, sube
    if (m > .1) { const fx = J.pos.x + Math.sin(J.yaw) * 1.2, fz = J.pos.z + Math.cos(J.yaw) * 1.2, hf = sueloEn(fx, fz, J.pos.y + 2); if (hf > W.superficieY - .6 && hf < W.superficieY + 1.3 && J.pos.y > W.superficieY - 2) { J.pos.y = lerp(J.pos.y, hf, 1 - Math.exp(-dt * 4)); } }
    if (J.agua === 'nado' && J.pos.y > W.superficieY - 1.5) J.sumergido = false;
    if (J.agua === 'nado' && Math.hypot(J.vel.x, J.vel.z) > .8 && (J.tSalp -= dt) < 0) { J.tSalp = .35; AGUA.salpicar(J.pos.x, W.superficieY - .3, J.pos.z, 4); }
  } else {
    J.sumergido = false;
    if (J.agua === 'vadeo') { const f = clamp(1 - (W.superficieY - J.pos.y) * .45, .45, 1); J.vel.x *= f ** (dt * 6); J.vel.z *= f ** (dt * 6); if (Math.hypot(J.vel.x, J.vel.z) > 1.5 && (J.tSalp -= dt) < 0) { J.tSalp = .25; AGUA.salpicar(J.pos.x, W.superficieY - .2, J.pos.z, 3); } }
    if (pulsado('Space') && J.suelo) { J.vel.y = 5.6; J.suelo = false; }
    J.vel.y -= 18 * dt; J.pos.addScaledVector(J.vel, dt);
  }
  if (antes !== J.agua && TACTIL) { const en = J.agua === 'nado' || J.agua === 'buceo'; $('#tactil [data-k=salto] span').textContent = en ? 'Subir' : 'Saltar'; $('#tactil [data-k=agachar] span').textContent = en ? 'Bucear' : 'Agachar'; }
  if (antes === 'tierra' || antes === 'vadeo') { if (J.agua === 'nado' || J.agua === 'buceo') { AGUA.salpicar(J.pos.x, W.superficieY - .2, J.pos.z, 14); aviso('Nadando · C o Ctrl para bucear · Espacio para subir', 2600); } }
  // aire: solo se gasta con la cabeza bajo el agua
  J.aire = J.agua === 'buceo' ? Math.max(0, J.aire - dt) : Math.min(AIRE_MAX, J.aire + dt * 8);
  { const e = $('#aire'); e.classList.toggle('ver', J.aire < AIRE_MAX - .1); e.firstElementChild.style.width = (J.aire / AIRE_MAX * 100) + '%'; e.classList.toggle('poco', J.aire < 10); }
  if (J.agua === 'buceo' && J.aire < 8 && Math.random() < dt * 3) AGUA.salpicar(J.pos.x, J.pos.y + 1.6, J.pos.z, 2);
  if (J.aire <= 0 || fundiendo > 0) return ahogo(dt);
  for (const c of COLISION) { if (c.y0 !== undefined && (J.pos.y < c.y0 || J.pos.y > c.y1)) continue; const dx = J.pos.x - c.x, dz = J.pos.z - c.z, u = dx * c.c - dz * c.s, w = dx * c.s + dz * c.c; if (Math.abs(u) < c.w && Math.abs(w) < c.d) { const pu = c.w - Math.abs(u), pw = c.d - Math.abs(w); let nu = u, nw = w; if (pu < pw) nu = Math.sign(u) * c.w; else nw = Math.sign(w) * c.d; J.pos.x = c.x + nu * c.c + nw * c.s; J.pos.z = c.z - nu * c.s + nw * c.c; } }
  for (const m of MOTOS) { const dx = J.pos.x - m.g.position.x, dz = J.pos.z - m.g.position.z, d = Math.hypot(dx, dz); if (d < .85 && Math.abs(J.pos.y - m.g.position.y) < 1.2) { J.pos.x = m.g.position.x + dx / (d || 1) * .85; J.pos.z = m.g.position.z + dz / (d || 1) * .85; } }
  if (avion.position.distanceTo(J.pos) < 3.5) { tmp.subVectors(J.pos, avion.position).setY(0).setLength(3.5); J.pos.x = avion.position.x + tmp.x; J.pos.z = avion.position.z + tmp.z; }
  J.pos.x = clamp(J.pos.x, -MITAD + 70, MITAD - 70); J.pos.z = clamp(J.pos.z, -MITAD + 70, MITAD - 70);
  if (PISCINA) { // salir de la piscina: nadando se sube al borde; desde el fondo hay que usar la escalera
    if (J.enPiscina && !PISCINA.dentro(J.pos.x, J.pos.z) && J.pos.y < PISCINA.top - .6) { if (J.pos.y > PISCINA.sup - 1.6) { J.pos.y = PISCINA.top + .02; J.vel.y = 0; } else PISCINA.limitar(J.pos); }
    J.enPiscina = PISCINA.dentro(J.pos.x, J.pos.z); }
  const suelo = Math.max(sueloEn(J.pos.x, J.pos.z, J.pos.y), FISICA ? FISICA.apoyo(J.pos.x, J.pos.z, J.pos.y) : -1e9); if (J.pos.y <= suelo) { // también te paras sobre cajones y barriles
    J.pos.y = suelo; J.vel.y = 0; J.suelo = true; }
  CASA_ACTUAL = dentroDeCasa(J.pos.x, J.pos.z, J.pos.y);
  if (CASA_ACTUAL) { luzCasa.position.set(CASA_ACTUAL.x, CASA_ACTUAL.piso + CASA_ACTUAL.h - .7, CASA_ACTUAL.z); luzCasa.intensity = lerp(luzCasa.intensity, 14 + 10 * HALO.U.uNoche.value, 1 - Math.exp(-dt * 4)); }
  else luzCasa.intensity = Math.max(0, luzCasa.intensity - dt * 30);
  const nada = J.agua === 'nado' || J.agua === 'buceo', vh = Math.hypot(J.vel.x, J.vel.z);
  jugador.position.copy(J.pos);
  // quieto un ratito: voltea la cara hacia la cámara para que lo veas
  J.quieto = !J.burro && !J.moto && !J.carro && !J.primera && vh < .3 && !nada ? (J.quieto || 0) + dt : 0;
  const haciaCam = Math.atan2(camara.position.x - J.pos.x, camara.position.z - J.pos.z);
  J.giro = lerp(J.giro || 0, J.quieto > 1.2 ? clamp(angDif(haciaCam, J.yaw), -2.6, 2.6) : 0, 1 - Math.exp(-dt * (J.quieto > 1.2 ? 2.5 : 10)));
  jugador.rotation.y = J.yaw + J.giro; moverChispas(tiempo);
  if (J.burro) { const b = J.burro.g; b.position.set(J.pos.x, J.pos.y, J.pos.z); b.rotation.y = J.yaw - Math.PI / 2; b.position.y += Math.abs(Math.sin(tiempo * 9)) * Math.min(1, Math.hypot(J.vel.x, J.vel.z) / 6) * .08; jugador.position.y += ASIENTO.burro; }
  jugador.rotation.x = lerp(jugador.rotation.x, nada ? (J.agua === 'buceo' ? clamp(1.25 - J.vel.y * .35, .3, 2.2) : vh > .5 ? 1.15 : .25) : 0, 1 - Math.exp(-dt * 5));
  if (J.agua === 'nado') jugador.position.y += Math.sin(jugador.rotation.x) * .55 + .42; // flota con la cabeza afuera
  { const ay = angDif(J.yaw, J.yawAnt ?? J.yaw) / Math.max(dt, .001); J.yawAnt = J.yaw; const mira = J.quieto > 1.2 ? angDif(haciaCam, J.yaw + J.giro) : 0;
    if (jugador.visible || !J.primera) jugador.userData.anim.paso(dt, { modo: J.burro ? 'burro' : nada ? J.agua : 'pie', v: vh, vy: J.vel.y, suelo: J.suelo, agachado: J.agachado, giro: ay, quieto: J.quieto, miraY: mira, miraX: J.quieto > 1.2 ? -clamp(camAng.pitch * .6, -.4, .3) : 0, carga: TIGRE.llevado }); }
  if (Math.hypot(J.pos.x - CUMBRE.x, J.pos.z - CUMBRE.z) < 25) { cumplir('cumbre'); logro('cumbre', 'Altura sin límite'); }
  // cámara
  if (J.primera) { camara.position.set(J.pos.x, J.pos.y + (J.agachado ? .82 : 1.3), J.pos.z); camara.rotation.set(0, 0, 0); camara.up.set(0, 1, 0); camara.quaternion.setFromEuler(new THREE.Euler(-camAng.pitch * .8, camAng.yaw, 0, 'YXZ')); jugador.visible = false; }
  else {
    jugador.visible = true; camara.up.set(0, 1, 0); const d = camAng.dist, cy = Math.cos(camAng.pitch);
    const ojo = J.agua === 'buceo' ? .9 : J.agua === 'nado' ? 1.4 : J.burro ? 1.6 : 1.35; objetivoCam.set(J.pos.x + Math.sin(camAng.yaw) * d * cy, J.pos.y + ojo + Math.sin(camAng.pitch) * d, J.pos.z + Math.cos(camAng.yaw) * d * cy);
    objetivoCam.y = Math.max(objetivoCam.y, sueloEn(objetivoCam.x, objetivoCam.z, objetivoCam.y) + .6);
    { // la cámara no atraviesa paredes ni el techo: se acerca al jugador si algo se interpone
      const hx = J.pos.x, hy = J.pos.y + 1.3, hz = J.pos.z, t = camLibre(hx, hy, hz, objetivoCam.x, objetivoCam.y, objetivoCam.z);
      if (t < 1) objetivoCam.set(hx + (objetivoCam.x - hx) * t, hy + (objetivoCam.y - hy) * t, hz + (objetivoCam.z - hz) * t);
      if (CASA_ACTUAL) objetivoCam.y = Math.min(objetivoCam.y, CASA_ACTUAL.piso + CASA_ACTUAL.h - .3);
    }
    camara.position.lerp(objetivoCam, 1 - Math.exp(-dt * (CASA_ACTUAL || camAcerca ? 25 : 12))); camara.lookAt(J.pos.x, J.pos.y + (J.agua === 'buceo' ? .8 : J.agua === 'nado' || J.burro ? 1.4 : 1.1), J.pos.z);
  }
  // indicaciones
  const c = J.burro ? null : cercano(); if (TACTIL) { const t = J.burro ? 'Bajar' : c?.tipo === 'avion' || c?.tipo === 'raptor' ? 'Subir' : c?.tipo === 'burro' || c?.tipo === 'moto' ? 'Montar' : c?.tipo === 'tigre' ? 'Llevar' : c?.tipo === 'mercado' ? 'Mercado' : c?.tipo === 'hacienda' ? 'Hacienda' : c?.tipo === 'viajero' ? 'Comerciar' : c ? 'Hablar' : TIGRE.llevado && !J.moto && !J.carro ? 'Bajar a Socio' : 'Usar'; rotuloUsar(t); }
  if (c?.tipo === 'raptor') aviso((TACTIL ? 'Toca «Subir»' : 'E') + ' · manejar la Ford Raptor'); else if (c?.tipo === 'viajero') aviso((TACTIL ? 'Toca «Comerciar»' : 'E') + ` · comerciar con ${c.v.nombre} (vende ${ITEMS[c.v.vende].n.toLowerCase()})`); else if (c?.tipo === 'tigre') aviso((TACTIL ? 'Toca «Llevar»' : 'E') + ' · llevar a Socio de paseo'); else if (c?.tipo === 'hacienda') { const f = TY.ficha(c.h.id); if ($('#aviso').classList.contains('hallazgo') && !$('#aviso').hidden) return; aviso((TACTIL ? 'Toca «Hacienda»' : 'E') + ` · Hacienda ${f.nombre} (${f.mia ? 'tuya' : f.estado === 'npc' ? 'tiene dueño' : f.estado === 'abandonada' ? 'abandonada' : 'en venta'})`); } else if (c?.tipo === 'moto') aviso((TACTIL ? 'Toca «Montar»' : 'E') + ' · subir a la ' + c.m.M.nombre); else if (c?.tipo === 'burro') aviso((TACTIL ? 'Toca «Montar»' : 'E') + ' · montar el burro'); else if (c?.tipo === 'avion') aviso(A.rota > 0 ? `${A.choque ? `¡Te estrellaste a ${A.choque} km/h! ` : ''}La avioneta está dañada: el mecánico la lleva a la pista de tu finca en ${Math.ceil(A.rota)} s` : TACTIL ? 'Toca «Subir» para entrar a la avioneta' : 'Presiona E para subir a la avioneta'); else if (c) aviso((TACTIL ? `Toca «${c.tipo === 'mercado' ? 'Mercado' : 'Hablar'}»` : 'E') + ' · ' + (c.tipo === 'tienda' ? c.t.nombre : c.tipo === 'mercado' ? 'Mercado de ' + c.m.nombre + ' · comprar, vender y fletes' : c.tipo === 'caminante' ? 'hablar con ' + c.a.nombre : c.n.nombre + (c.n.comercio ? ' · comercia' : ''))); else if (!$('#aviso').dataset.fijo) $('#aviso').hidden = true;
}

let fundiendo = 0;
function ahogo(dt) {
  const f = $('#fundido'); if (fundiendo <= 0) { fundiendo = 1.1; f.classList.add('ver'); aviso('Te quedaste sin aire', 2200); return; }
  fundiendo -= dt; if (fundiendo > 0) return;
  {
    // busca tierra seca en anillos alrededor
    let mejor = null; for (let r = 4; r < 300 && !mejor; r += 4) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, x = J.pos.x + Math.cos(a) * r, z = J.pos.z + Math.sin(a) * r; if (AGUA.aguaEn(x, z).profundidad < .05 && pendiente(x, z) < .6) { mejor = [x, z]; break; } }
    if (mejor) J.pos.set(mejor[0], altura(mejor[0], mejor[1]), mejor[1]); J.vel.set(0, 0, 0); J.aire = AIRE_MAX; J.agua = 'tierra';
    f.classList.remove('ver'); fundiendo = 0;
  }
}
const g9 = 9.8, PERDIDA = 22;
function pasoAvion(dt) {
  // controles
  // modo sencillo: arriba = subir, abajo = bajar, izquierda/derecha = girar. El motor se maneja solo:
  // en tierra, arriba acelera y despega; en el aire va a crucero (Shift o «Turbo» más rápido, Ctrl más lento).
  const REAL = OPC.vuelo === 'real', inv = OPC.invertir ? -1 : 1; leerInclinacion();
  const gp = navigator.getGamepads?.()[0];
  let sube = ((pulsado('KeyW') || pulsado('ArrowUp') ? 1 : 0) - (pulsado('KeyS') || pulsado('ArrowDown') ? 1 : 0) - JOY.y - (gp ? gp.axes[1] || 0 : 0)) * inv + INCL.y;
  let r = (pulsado('KeyA') || pulsado('ArrowLeft') ? 1 : 0) - (pulsado('KeyD') || pulsado('ArrowRight') ? 1 : 0) - JOY.x - (gp ? gp.axes[0] || 0 : 0) + INCL.x, y = 0;
  sube = clamp(sube, -1, 1); r = clamp(r, -1, 1);
  const turbo = pulsado('ShiftLeft') || pulsado('ShiftRight') || pulsado('Space') || BOT.turbo || (gp?.buttons[7]?.value > .5), lento = pulsado('ControlLeft') || pulsado('ControlRight') || (gp?.buttons[6]?.value > .5);
  let frenos = false;
  if (REAL) {
    // simulador: el motor es tuyo (palanca, Shift/Ctrl o gatillos); los mandos tienen inercia como una avioneta de verdad
    A.acel = clamp(A.acel + ((turbo && !pulsado('Space') ? 1 : 0) - (lento ? 1 : 0)) * dt * .7, 0, 1);
    frenos = BOT.frenos || pulsado('KeyB') || pulsado('Space') || (gp?.buttons[0]?.pressed);
    y = (pulsado('KeyQ') ? 1 : 0) - (pulsado('KeyE') ? 1 : 0);
    A.cp = lerp(A.cp || 0, sube, 1 - Math.exp(-dt * 4)); A.cr = lerp(A.cr || 0, r, 1 - Math.exp(-dt * 4));
    sube = A.cp; r = A.cr;
    if (A.enSuelo && A.vel < 1 && A.acel < .1) aviso(TACTIL ? 'Sube la palanca del motor para rodar' : 'Mantén Shift para subir el motor', 1800);
  } else {
    // modo sencillo: arriba = subir, abajo = bajar, izquierda/derecha = girar; el motor se maneja solo
    const objetivo = A.enSuelo ? (sube > .2 || turbo ? 1 : sube < -.2 ? 0 : A.vel > 3 ? A.acel : 0) : turbo ? 1 : lento ? .4 : .72;
    A.acel = lerp(A.acel, objetivo, 1 - Math.exp(-dt * (A.enSuelo && objetivo === 0 ? 4 : 1.2)));
    if (A.enSuelo && sube < -.2) frenos = true;
    if (A.enSuelo && A.vel < 1 && sube <= .2 && !turbo) aviso(TACTIL ? 'Empuja el joystick hacia arriba para despegar' : 'Mantén W o ↑ para despegar', 1800);
  }
  let p = sube;
  if (A.enSuelo) { y = clamp(y + r, -1, 1); if (frenos) A.vel = Math.max(0, A.vel - dt * (REAL ? 11 : 9)); } // en tierra: girar es la rueda de nariz
  $('#acel-t i').style.height = (A.acel * 100) + '%'; $('#acel-t em').style.bottom = (A.acel * 100) + '%'; $('#acel-t b').textContent = Math.round(A.acel * 100) + '%';
  fwd.set(0, 0, 1).applyQuaternion(avion.quaternion); arriba.set(0, 1, 0).applyQuaternion(avion.quaternion); derecha.set(1, 0, 0).applyQuaternion(avion.quaternion);
  const autoridad = clamp(A.vel / 30, 0, 1), pitchA = Math.asin(clamp(fwd.y, -1, 1));
  // velocidad: empuje − arrastre − gravedad en la trayectoria
  A.vel += (A.acel * 14 - .006 * A.vel * A.vel - g9 * Math.sin(pitchA) - (A.enSuelo ? (A.acel < .05 ? 4 : .6) : 0)) * dt; A.vel = Math.max(0, A.vel);
  if (A.enSuelo) {
    // rodaje: solo timón y levantar la nariz cuando hay velocidad
    tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), y * dt * .8 * clamp(A.vel / 8, .2, 1)); avion.quaternion.premultiply(tmpQ);
    if (REAL) { if (A.vel > 27 && p > .25 && fwd.y < .2) { tmpQ.setFromAxisAngle(derecha, -dt * .32 * p); avion.quaternion.premultiply(tmpQ); } } // rotación: tú levantas la nariz
    else if (A.vel > 30 && p >= 0 && fwd.y < .12) { tmpQ.setFromAxisAngle(derecha, -dt * .25); avion.quaternion.premultiply(tmpQ); } // rota solo al llegar a velocidad
  } else {
    const lim = REAL ? [.7, -.7, .94] : [.42, -.5, .75];
    if (p > 0 && fwd.y > lim[0]) p = 0; if (p < 0 && fwd.y < lim[1]) p = 0; // límites de cabeceo
    tmpQ.setFromAxisAngle(derecha, -p * dt * (REAL ? .75 : .6) * autoridad); avion.quaternion.premultiply(tmpQ);
    if (Math.abs(p) < .1) { tmpQ.setFromAxisAngle(derecha, (fwd.y - .04) * dt * (REAL ? .12 : .6)); avion.quaternion.premultiply(tmpQ); } // estabilidad: la nariz busca un ascenso suave
    if ((r > 0 && derecha.y < -lim[2]) || (r < 0 && derecha.y > lim[2])) r = 0; // alabeo máximo
    tmpQ.setFromAxisAngle(fwd, -r * dt * (REAL ? 1.05 : 1.2) * autoridad); avion.quaternion.premultiply(tmpQ);
    // sin mando, las alas vuelven a nivel (en realista, despacio, como el diedro de una avioneta)
    if (Math.abs(r) < .1) { tmpQ.setFromAxisAngle(fwd, -Math.asin(clamp(derecha.y, -1, 1)) * dt * (REAL ? .3 : 1.4)); avion.quaternion.premultiply(tmpQ); }
    const alabeo = Math.asin(clamp(derecha.y, -1, 1)); // viraje coordinado + timón
    tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (y * (REAL ? .3 : .5) - alabeo * 1.1) * dt * autoridad); avion.quaternion.premultiply(tmpQ);
    // en virajes cerrados se pierde altura si no tiras de la nariz
    if (REAL) avion.position.y -= Math.abs(alabeo) * Math.abs(alabeo) * 3 * dt;
    // pérdida: si va lento la nariz cae
    if (A.vel < PERDIDA) { tmpQ.setFromAxisAngle(derecha, dt * (REAL ? 1.1 : .7) * (1 - A.vel / PERDIDA)); avion.quaternion.premultiply(tmpQ); }
    // turbulencia leve sobre las crestas
    const sobre = avion.position.y - altura(avion.position.x, avion.position.z); if (sobre < 220 && A.vel > 20) { tmpQ.setFromAxisAngle(fwd, Math.sin(tiempo * 7.3) * .004); avion.quaternion.premultiply(tmpQ); }
  }
  avion.quaternion.normalize();
  const sustento = clamp((A.vel - 14) / (PERDIDA + 8 - 14), 0, 1);
  A.caida = A.enSuelo ? 0 : lerp(A.caida, (1 - sustento) * 16, 1 - Math.exp(-dt * 1.2));
  avion.position.addScaledVector(fwd, A.vel * dt); avion.position.y -= A.caida * dt;
  if (!A.enSuelo) avion.position.y += clamp((A.vel - 32) * .2, -2, 6) * dt; // exceso de sustentación
  // suelo, aterrizaje y choque
  const x = avion.position.x, z = avion.position.z, suelo = altura(x, z);
  if (avion.position.y <= suelo) {
    const vVert = -(fwd.y * A.vel - A.caida), alab = Math.abs(Math.asin(clamp(derecha.y, -1, 1))), plano = pendiente(x, z) < .15;
    // un toque brusco por debajo de 150 km/h no la daña: rebota, pierde velocidad y se endereza sola (desde 150 km/h se rompe)
    const brusco = !A.enSuelo && (vVert > 6 || alab > .4 || fwd.y < -.22 || !plano || A.vel > 58);
    if (brusco && A.vel >= VEL_DANO) { estrellarAvion(A.vel * 3.6); return; }
    if (brusco) { navigator.vibrate?.([60, 40, 60]); A.vel *= vVert > 14 || fwd.y < -.4 ? .45 : .7; A.caida = 0;
      const e = new THREE.Euler().setFromQuaternion(avion.quaternion, 'YXZ'); e.z = 0; e.x = Math.min(0, Math.max(e.x, -.15)); avion.quaternion.setFromEuler(e); fwd.set(0, 0, 1).applyQuaternion(avion.quaternion);
      aviso('¡Aterrizaje brusco! La avioneta resiste: sigue explorando', 2000); }
    if (A.enSuelo && !plano && A.vel > 6) { A.vel -= A.vel * 1.2 * dt; if (Math.random() < dt * 6) navigator.vibrate?.(15); } // terreno disparejo: se sacude y frena
    if (!A.enSuelo && !brusco) { const fi = Math.hypot(x - FINCA.x, z - FINCA.z) < 260; const pu = Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 500; aviso(fi ? 'Aterrizaste en tu finca, entre las nubes' : pu ? 'Aterrizaste junto a ' + NOMBRE_PUEBLO : 'Buen aterrizaje', 1800); logro('aterrizaje', 'Manos de piloto'); if (pu) cumplir('aterriza'); if (fi) cumplir('finca'); }
    A.enSuelo = true; avion.position.y = suelo + (fwd.y > .02 && A.vel > 28 ? .9 : 0);
    // nivelar sobre el terreno
    const e = new THREE.Euler().setFromQuaternion(avion.quaternion, 'YXZ'); e.z = lerp(e.z, 0, 1 - Math.exp(-dt * 6)); e.x = Math.min(e.x, 0); if (A.vel < 24) e.x = lerp(e.x, 0, 1 - Math.exp(-dt * 4)); avion.quaternion.setFromEuler(e);
  } else if (avion.position.y > suelo + .8) A.enSuelo = false;
  if (Math.abs(x) > MITAD - 50 || Math.abs(z) > MITAD - 50) { aviso('Fin del territorio: da la vuelta', 1500); tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), dt * 1.2); avion.quaternion.premultiply(tmpQ); }
  avion.userData.helice.rotation.z += dt * (8 + A.acel * 60); avion.userData.disco.material.opacity = clamp(A.acel * .35, 0, .3);
  $('#vel').textContent = Math.round(A.vel * 3.6); $('#acel').style.width = A.acel * 100 + '%'; $('#perdida').hidden = !(A.vel < PERDIDA && !A.enSuelo);
  if (avion.position.y > FINCA.y) for (const n of nubesAltas.puntos) if (posNube(n, tmp2), Math.hypot(tmp2.x - x, tmp2.z - z) < n[3] * .35 && Math.abs(n[1] - avion.position.y) < n[3] * .2) { cumplir('nubes'); logro('nubes', 'Tocaste las nubes'); break; }
  // cámara de persecución o cabina
  if (!arrastre && VISTA.id === null) { const k = Math.exp(-dt * 1.4); A.oy *= k; A.op *= k; } // al soltar, la vista vuelve sola detrás de la avioneta
  const giroVista = Math.min(1, Math.abs(A.oy) / 1.2 + Math.abs(A.op));
  posarAvion(dt);
  if (A.cam === 0) { tmp.copy(fwd).setY(0).normalize().applyAxisAngle(EJE_Y, A.oy); objetivoCam.copy(avion.position).addScaledVector(tmp, -16 * Math.cos(A.op)).add(new THREE.Vector3(0, 4.5 + 16 * Math.sin(A.op), 0)); objetivoCam.y = Math.max(objetivoCam.y, altura(objetivoCam.x, objetivoCam.z) + 1); camara.position.lerp(objetivoCam, 1 - Math.exp(-dt * 5)); camara.up.set(0, 1, 0).lerp(arriba, .35 * (1 - giroVista)).normalize(); tmp.copy(avion.position).addScaledVector(fwd, 12 * (1 - giroVista)); camara.lookAt(tmp); }
  else { avion.userData.ojo.getWorldPosition(camara.position); camara.quaternion.copy(avion.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-A.op * .8, Math.PI + A.oy, 0, 'YXZ'))); }
  rotuloUsar(A.enSuelo && A.vel < 3 ? 'Bajar' : '', 'aire');
  if (A.enSuelo && A.vel < 3) aviso(TACTIL ? 'Toca «Bajar» para salir de la avioneta' : 'Presiona E para bajar');
  else if (/[Bb]ajar/.test($('#aviso').textContent) && !/[Aa]teriza/.test($('#aviso').textContent)) $('#aviso').hidden = true;
}

/* audio: motor y viento sintetizados */
let AU = null;
function audio() {
  if (AU) return; const ac = new (window.AudioContext || window.webkitAudioContext)(); const motor = ac.createOscillator(), filtro = ac.createBiquadFilter(), gm = ac.createGain();
  const maestro = ac.createBiquadFilter(); maestro.type = 'lowpass'; maestro.frequency.value = 18000; maestro.connect(ac.destination);
  motor.type = 'sawtooth'; filtro.type = 'lowpass'; filtro.frequency.value = 500; gm.gain.value = 0; motor.connect(filtro).connect(gm).connect(maestro); motor.start();
  const ruido = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const fuente = ac.createBufferSource(); fuente.buffer = ruido; fuente.loop = true; const fv = ac.createBiquadFilter(); fv.type = 'bandpass'; fv.frequency.value = 600; const gv = ac.createGain(); gv.gain.value = 0; fuente.connect(fv).connect(gv).connect(maestro); fuente.start();
  const fl = ac.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 2500; const gl = ac.createGain(); gl.gain.value = 0; fuente.connect(fl).connect(gl).connect(maestro);
  AU = { ac, motor, gm, gv, fv, maestro, gl, real: null }; RIBERAS.audio(ac, maestro);
  AU.son = {}; for (const t of ['vaca', 'cerdo']) fetch(new URL(`./sonidos/${t}.mp3`, import.meta.url)).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(buf => AU.son[t] = buf).catch(() => {}); // grabaciones de Mudchute City Farm (CC BY-SA 3.0, Secretlondon / Wikimedia Commons)
  // motor real: grabación de un motor de pistones de avioneta Cessna (CC BY-SA 4.0, Cantons-de-l'Est / Wikimedia Commons), en bucle sin cortes;
  // las revoluciones suben y bajan con la palanca cambiando la velocidad de reproducción
  fetch(new URL('./sonidos/motor-avioneta.mp3', import.meta.url)).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(buf => {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; src.loop = true; src.loopStart = .1; src.loopEnd = .1 + 8; f.type = 'lowpass'; f.frequency.value = 2000; g.gain.value = 0;
    src.connect(f).connect(g).connect(maestro); src.start(0, .1); AU.real = { src, f, g };
  }).catch(() => {});
}
function pasoAudio() { if (!AU) return; const en = E.modo === 'avion', t = AU.ac.currentTime;
  if (AU.real) { const R = AU.real; AU.gm.gain.value = 0;
    R.src.playbackRate.setTargetAtTime(.72 + A.acel * .78 + Math.min(A.vel, 55) * .004, t, .35); // inercia de la hélice: las rpm no cambian de golpe
    R.g.gain.setTargetAtTime(en ? .32 + A.acel * .42 : 0, t, en ? .25 : .6); R.f.frequency.setTargetAtTime(900 + A.acel * 5200, t, .3); }
  else { AU.motor.frequency.value = 45 + A.acel * 70 + A.vel * .4; AU.gm.gain.value = en ? .05 + A.acel * .07 : 0; } AU.gv.gain.value = en ? Math.min(.12, A.vel / 600) : (J.pos.y > 2400 ? .05 : .015); AU.fv.frequency.value = 400 + A.vel * 8;
  AU.maestro.frequency.setTargetAtTime(AGUA_EST.bajo ? 800 : 18000, AU.ac.currentTime, .08); if (AGUA_EST.bajo) AU.gv.gain.value = .03; AU.gl.gain.value = CLIMA.ahora.lluvia * (1 - NEVADA.frio(camara.position.y)) * .09; }

function npcs(dt) {
  const cp = camara.position;
  for (const n of NPCS) {
    const o = n.o, d = Math.hypot(n.dest.x - o.position.x, n.dest.z - o.position.z), dc = o.position.distanceTo(cp);
    // LOD: a más de 150 m no se dibujan ni se simulan; de 60 a 150 m caminan sin animar el cuerpo
    if (!o.visible) continue; const anim = dc < 60 ? animarPasos : () => {};
    if (d < 1) { n.espera -= dt; if (n.espera < 0) { const a = azar() * 6.28, r = 6 + azar() * 70; n.dest.set(PUEBLO.x + Math.sin(a) * r, 0, PUEBLO.z + Math.cos(a) * r); n.espera = 3 + azar() * 9; } anim(o, tiempo, 0); }
    else { const v = 1.3 * dt; o.position.x += (n.dest.x - o.position.x) / d * v; o.position.z += (n.dest.z - o.position.z) / d * v; o.rotation.y = Math.atan2(n.dest.x - o.position.x, n.dest.z - o.position.z); anim(o, tiempo + n.humor * 9, 1); }
    o.position.y = altura(o.position.x, o.position.z); n.etiqueta.visible = E.modo === 'pie' && o.position.distanceTo(J.pos) < 14;
  }
  for (const a of FAUNA) {
    if (!a.g.visible || a.montado) continue;
    const g = a.g, d = Math.hypot(a.dest.x - g.position.x, a.dest.z - g.position.z);
    if (a.tipo === 'perro' && E.modo === 'pie' && g.position.distanceTo(J.pos) < 30 && g.position.distanceTo(J.pos) > 3) a.dest.set(J.pos.x + 2, 0, J.pos.z + 2);
    const anda = d >= .6;
    if (!anda) { a.espera -= dt; if (a.espera < 0) { nuevoDestino(a); a.espera = (a.tipo === 'vaca' ? 4 : 2) + azar() * 8; } }
    else { const v = a.vel * dt; g.position.x += (a.dest.x - g.position.x) / d * v; g.position.z += (a.dest.z - g.position.z) / d * v; const ry = Math.atan2(a.dest.x - g.position.x, a.dest.z - g.position.z) - Math.PI / 2; g.rotation.y += Math.atan2(Math.sin(ry - g.rotation.y), Math.cos(ry - g.rotation.y)) * Math.min(1, dt * 4); }
    g.position.y = a.corral?.piso ?? altura(g.position.x, g.position.z);
    const P4 = g.userData.patas; if (P4) { a.fase = (a.fase || 0) + (anda ? dt * a.vel * 5 : 0); const sw = anda ? Math.sin(a.fase) * .45 : 0; P4[0].rotation.z = sw; P4[3].rotation.z = sw; P4[1].rotation.z = -sw; P4[2].rotation.z = -sw;
      const pasta = !anda && Math.sin(tiempo * .3 + a.base.x) > .2, cu = g.userData.cuello; if (cu) cu.rotation.z += ((pasta ? cu.userData.baja : 0) - cu.rotation.z) * Math.min(1, dt * 2); }
    if (g.userData.persona) animarPasos(g.userData.persona, tiempo + a.base.x, anda ? 1 : 0); // pastora caminando tras sus ovejas
    if ((a.tipo === 'vaca' || a.tipo === 'cerdo') && (a.son = (a.son ?? 5 + azar() * 20) - dt) < 0) { a.son = (a.tipo === 'vaca' ? 14 : 7) + azar() * 22; sonarAnimal(a.tipo, g.position); }
  }
  for (const b of AVES) { b.f += b.v * dt; b.g.position.set(b.cx + Math.cos(b.f) * b.r, b.h + Math.sin(b.f * 2) * 6, b.cz + Math.sin(b.f) * b.r); b.g.rotation.set(0, -b.f, .35); const al = Math.sin(tiempo * 3 + b.f * 5) * .25; b.a1.rotation.z = al; b.a2.rotation.z = -al; }
}

let CASA_ACTUAL = null, camAcerca = false;
function dentroDeCasa(x, z, y) { for (const c of CASAS) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue; const u = dx * c.c - dz * c.s, v = dx * c.s + dz * c.c; if (Math.abs(u) < c.w / 2 - .1 && Math.abs(v) < c.d / 2 - .1 && y > c.piso - .6 && y < c.piso + c.h) return c; } return null; }
function camLibre(hx, hy, hz, cx, cy, cz) { // fracción libre del rayo cabeza→cámara (cajas de paredes con altura)
  let tmin = 1; const dx = cx - hx, dz = cz - hz;
  for (const q of COLISION) {
    if (!q.top || Math.abs(q.x - hx) > 22 || Math.abs(q.z - hz) > 22) continue;
    const ox = hx - q.x, oz = hz - q.z, u0 = ox * q.c - oz * q.s, v0 = ox * q.s + oz * q.c, du = dx * q.c - dz * q.s, dv = dx * q.s + dz * q.c, W = q.w - q.m + .18, D = q.d - q.m + .18;
    let t0 = 0, t1 = 1, ok = true;
    for (const [o, dd, L] of [[u0, du, W], [v0, dv, D]]) { if (Math.abs(dd) < 1e-6) { if (Math.abs(o) > L) { ok = false; break; } } else { let ta = (-L - o) / dd, tb = (L - o) / dd; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; } } }
    if (ok && t0 < tmin && hy + (cy - hy) * t0 < q.top && (q.y0 === undefined || hy + (cy - hy) * t0 > q.y0)) tmin = Math.max(0, t0 - .04);
  }
  camAcerca = tmin < 1; return tmin;
}
function nuevoDestino(a) {
  for (let k = 0; k < 8; k++) {
    let x, z; if (a.corral) { const C = a.corral; [x, z] = aMundo(C.x, C.z, C.rot, (azar() - .5) * (C.w - 2.4), (azar() - .5) * (C.d - 2.4)); }
    else { x = a.base.x + (azar() * 2 - 1) * 25; z = a.base.z + (azar() * 2 - 1) * 25; }
    if (!a.corral && CASAS.some(c => { const dx = x - c.x, dz = z - c.z, u = dx * c.c - dz * c.s, v = dx * c.s + dz * c.c; return Math.abs(u) < c.w / 2 + 1.5 && Math.abs(v) < c.d / 2 + 3; })) continue;
    a.dest.set(x, 0, z); return;
  }
}
// mugidos y gruñidos reales, más fuertes y hacia el lado de donde vienen
function sonarAnimal(tipo, p) {
  if (!AU?.son?.[tipo] || document.hidden) return; const oyente = E.modo === 'avion' ? camara.position : J.pos, dist = p.distanceTo(oyente); if (dist > 55) return;
  const ac = AU.ac, src = ac.createBufferSource(), gn = ac.createGain(), pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
  src.buffer = AU.son[tipo]; src.playbackRate.value = (tipo === 'vaca' ? .88 : .95) + Math.random() * .2; gn.gain.value = (tipo === 'vaca' ? .55 : .4) * Math.pow(1 - dist / 55, 1.6) * (E.modo === 'avion' ? .3 : 1);
  if (pan) { const der = new THREE.Vector3(1, 0, 0).applyQuaternion(camara.quaternion), dir = new THREE.Vector3().subVectors(p, camara.position).normalize(); pan.pan.value = clamp(dir.dot(der), -1, 1) * .8; src.connect(gn).connect(pan).connect(AU.maestro); } else src.connect(gn).connect(AU.maestro);
  src.start();
}
const antCam = new THREE.Vector3(), velCam = new THREE.Vector3(); let OPC_DESENFOQUE_ON = OPC_DESENFOQUE();
/* de dónde salen las partículas: llantas, hélice, agua, humo y puntas de las alas */
let PART = null, MONTE = null, RELIEVE = null; const RESTO = {}, pE = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()), vE = new THREE.Vector3();
const soltar = (clave, porSeg, dt, op) => { const k = (RESTO[clave] || 0) + porSeg * dt * (BAJA ? .45 : 1), n = Math.floor(k); RESTO[clave] = k - n; if (n > 0) PART.emitir({ ...op, n, pos: op.pos.clone(), vel: op.vel?.clone() }); };
function emitirParticulas(dt) {
  if (!PART) return; const mojado = MOJADO.value > .3;
  const rueda = (id, g, x, y, z, v, yaw, ancho) => { const p = pE[0].set(x, y, z).applyMatrix4(g.matrixWorld), a = AGUA.aguaEn(p.x, p.z), vv = Math.abs(v); if (vv < 2.5) return; vE.set(Math.sin(yaw) * v * -.12, 0, Math.cos(yaw) * v * -.12);
    if (a.profundidad > .05) { p.y = a.superficieY; soltar(id, vv * 9, dt, { tipo: TIPO.agua, pos: p, vel: vE.multiplyScalar(-2.5), radio: ancho, dispersa: 1.6, tam: .16, sube: 2 + vv * .16 }); }
    else if (mojado) soltar(id, vv * 4, dt, { tipo: TIPO.agua, pos: p, vel: vE, radio: ancho, dispersa: 1, tam: .08, sube: 1.2 + vv * .06 });
    else soltar(id, Math.min(vv, 22) * (enCamino(p.x, p.z) > .2 ? 2.6 : 1.1), dt, { tipo: TIPO.polvo, pos: p, vel: vE, radio: ancho, dispersa: .8, tam: .42 + vv * .012, sube: .5 }); };
  if (E.modo === 'avion') {
    const p = avion.position, sobre = p.y - altura(p.x, p.z); pE[1].set(0, 0, 1).applyQuaternion(avion.quaternion); vE.copy(pE[1]);
    if (A.rota > 0) soltar('rota', 26, dt, { tipo: TIPO.humo, pos: pE[2].set(0, 2, 3).applyMatrix4(avion.matrixWorld), radio: .5, dispersa: .6, tam: 1.1, sube: 1.6 });
    else if (A.enSuelo && A.vel > 4) { for (const [i, x, z] of [[0, -1.5, 1.1], [1, 1.5, 1.1]]) soltar('ll' + i, Math.min(A.vel, 30) * (mojado ? 1.6 : 1.3), dt, { tipo: mojado ? TIPO.agua : TIPO.polvo, pos: pE[2 + i].set(x, .1, z).applyMatrix4(avion.matrixWorld), vel: vE.clone().multiplyScalar(-1.5), radio: .3, dispersa: .8, tam: mojado ? .1 : .6, sube: mojado ? 1.5 : .5 }); }
    else if (sobre < 9 && A.vel > 15) { const a = AGUA.aguaEn(p.x, p.z), ag = a.profundidad > .1; pE[2].set(p.x, ag ? a.superficieY + .1 : altura(p.x, p.z) + .1, p.z); soltar('rasante', (9 - sobre) * (ag ? 16 : 6), dt, { tipo: ag ? TIPO.agua : TIPO.polvo, pos: pE[2], vel: vE.clone().multiplyScalar(-4), radio: 2.4, dispersa: 2, tam: ag ? .2 : .9, sube: ag ? 3 : 1 }); }
    if (!A.enSuelo && !(A.rota > 0)) { const der = pE[4].set(1, 0, 0).applyQuaternion(avion.quaternion), g = Math.abs(der.y) * .9 + clamp((A.vel - 58) / 20, 0, .7); // aire húmedo que se condensa en las puntas al virar fuerte
      if (g > .5) for (const x of [-6.05, 6.05]) soltar('ala' + x, 70 * g, dt, { tipo: TIPO.vapor, pos: pE[3].set(x, 1.48, .2).applyMatrix4(avion.matrixWorld), vel: vE.clone().multiplyScalar(A.vel * .06), radio: .1, dispersa: .12, tam: .34 }); }
  } else if (J.carro) { for (const x of [-.85, .85]) if (J.carro.suelo) rueda('c' + x, J.carro.g, x, .1, -1.9, J.carro.v, J.carro.yaw, .3); }
  else if (J.moto) { if (J.moto.suelo) rueda('m', J.moto.g, 0, .08, -.75, J.moto.v * 1.3, J.moto.yaw, .16); }
  else if (!J.burro) { const v = Math.hypot(J.vel.x, J.vel.z); if (J.agua === 'nado' && v > .8) { const a = AGUA.aguaEn(J.pos.x, J.pos.z); soltar('nado', v * 9, dt, { tipo: TIPO.agua, pos: pE[2].set(J.pos.x, a.superficieY, J.pos.z), radio: .4, dispersa: .7, tam: .09, sube: 1.3 }); }
    else if (v > 4.6 && J.suelo && J.agua === 'tierra' && !mojado) soltar('pies', enCamino(J.pos.x, J.pos.z) > .2 ? 9 : 4, dt, { tipo: TIPO.polvo, pos: pE[2].set(J.pos.x, J.pos.y + .06, J.pos.z), radio: .15, dispersa: .4, tam: .22, sube: .3 }); }
}
// lo que se mueve junto con la cámara, con su caja aproximada en metros
function vehiculoActual() {
  if (E.modo === 'avion') return { g: avion, caja: [6.4, 2.6, 5.6], centro: [0, 1.6, 0] };
  if (J.carro) return { g: J.carro.g, caja: [1.6, 1.7, 3.7], centro: [0, 1.35, 0] };
  if (J.moto) return { g: J.moto.g, caja: [1, 1.6, 1.7], centro: [0, 1.1, 0] };
  if (J.burro) return { g: J.burro.g, caja: [1.4, 1.7, 1.1], centro: [0, 1.2, 0] };
  if (E.modo === 'pie' && jugador.visible) return { g: jugador, caja: [.9, 1.3, .9], centro: [0, 1.05, 0] };
  return null;
}
let tRender = 0, medir = false; const SOL_VE = { v: 0, meta: 1, n: 0 };
const CIMA = GENERADO ? META.max + 80 : 2850;
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  // costo real: del inicio del cuadro dibujado al siguiente rAF (incluye la espera de la GPU)
  if (medir) { const c = ahora - tRender; CAL.costo = lerp(CAL.costo, c, .12); CAL.muestras?.push(c); medir = false; }
  const tope = fpsTope(); if (tope && ahora - ultimo < 1000 / tope - 2) return;
  tRender = ahora; medir = true;
  const dt = Math.min(.05, (ahora - ultimo) / 1000); ultimo = ahora; tiempo += dt;
  fpsProm = lerp(fpsProm, 1 / Math.max(dt, .001), .05);
  if (jugando && !panelAbierto() && !modoFoto) {
    E.hora = (E.hora + dt / 60) % 24; // 1 día = 24 minutos reales
    if (E.modo === 'pie') { pasoJugador(dt); posarAvion(dt); } else pasoAvion(dt); pasoBorde(dt);
    npcs(dt); motosLOD(); pasoTigre(dt); pasoAveria(dt); pasoAudio(); ECO.paso(dt); TY.paso(dt); caravanas(dt); trafico(dt); silvestres(dt);
    pasoFisica(dt);
    tAcum += dt; if (tAcum > .25) { tAcum = 0; actualizarHUD(); dibujarMapa($('#minimapa'), true); cielos(); }
    tGuardar += dt; if (tGuardar > 30) guardarAhora(); // autoguardado cada 30 s
  } else if (!jugando && $('#inicio').hidden === false) {
    // cámara de presentación sobre el mar de nubes
    const a = tiempo * .04; camara.position.set(FINCA.x + Math.cos(a) * 140, FINCA.y + 45, FINCA.z + Math.sin(a) * 140); camara.lookAt(FINCA.x, FINCA.y + 4, FINCA.z);
  } else if (modoFoto && E.modo === 'pie') { camAng.yaw += dt * .05; pasoJugador(0); }
  MP?.paso(); // multijugador: otros jugadores (sin sala no hace nada)
  if (window.__camFija) { const c = window.__camFija; camara.position.set(c[0], c[1], c[2]); camara.up.set(0, 1, 0); camara.lookAt(c[3], c[4], c[5]); } // solo para pruebas
  // las nubes viajan con el viento, despacio
  { const rumbo = tiempo * .0009 + .6; NUBE.off.x += Math.cos(rumbo) * 4 * dt; NUBE.off.y += Math.sin(rumbo) * 4 * dt; for (const c of [nubesAltas, marNubes, nubesFinca]) c.malla.material.uniforms.uT.value = tiempo; }
  // dentro de una nube
  let dentro = 0; const cp = camara.position;
  for (let k = 0; k < nubesAltas.malla.geometry.instanceCount; k++) { const n = posNube(nubesAltas.puntos[k], tmp2); const d = Math.hypot(n.x - cp.x, (n.y - cp.y) * 2.2, n.z - cp.z) / (nubesAltas.puntos[k][3] * .42); if (d < 1) dentro = Math.max(dentro, 1 - d); }
  $('#nube-velo').style.opacity = NUBES3D.activa ? 0 : clamp(dentro * 2.2, 0, .9).toFixed(2); // con nubes volumétricas la niebla de adentro ya es real
  TERRENO_U.uT.value = tiempo; NIEBLA.uNbT.value = tiempo * .011;
  if (VEG) renovarExclusiones(camara.position, dt);
  MONTE?.update(camara.position); RELIEVE?.update(camara.position, E.modo === 'pie' ? J.pos : avion.position, camara.position.y - altura(camara.position.x, camara.position.z));
  VEG?.update(camara.position, camara.position.y - altura(camara.position.x, camara.position.z), tiempo);
  { LUZ.uSolDir.value.copy(luzDir); LUZ.uSolCol.value.copy(sol.color).multiplyScalar(sol.intensity * .42); LUZ.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity * .55);
    { const d = .00011 * (1 + CLIMA.ahora.niebla * 9 + CLIMA.ahora.lluvia * 3); if (!AGUA_EST.bajo) escena.fog.density = d; AGUA.restaurarNiebla(escena.fog.color, d); CLIMA.update(dt, camara.position, AGUA_EST.bajo); }
    AGUA_EST = AGUA.update(camara.position, tiempo, dt, { dir: luzDir, col: sol.color, cielo: escena.fog.color, dia: clamp(solDir.y * 3 + .3, .15, 1) });
    ATM.uAtK.value.x = AGUA_EST.bajo ? 0 : 1; 
    RIBERAS.update(camara.position, tiempo, dt, AGUA_EST.bajo);
    PECES.update(E.modo === 'pie' ? J.pos : camara.position, E.modo === 'pie' ? J.vel : tmp.set(0, 0, 0), dt, E.modo === 'pie' && AGUA.aguaEn(J.pos.x, J.pos.z).profundidad > -2 && camara.position.distanceTo(J.pos) < 30); }
  sol.position.copy(cp).addScaledVector(luzDir, 400); sol.target.position.copy(cp); sol.target.updateMatrixWorld();
  { const sp = tmp.copy(camara.position).addScaledVector(solDir, 1000).project(camara), fr = camara.getWorldDirection(new THREE.Vector3()).dot(solDir);
    POST.grado.uniforms.uSol.value.set(sp.x * .5 + .5, sp.y * .5 + .5); if ((SOL_VE.n = (SOL_VE.n + 1) % 5) === 0) { SOL_VE.meta = 1 - CLIMA.ahora.nub * .92; for (let d = 25; d < 9000 && SOL_VE.meta; d *= 1.22) { const y = cp.y + solDir.y * d; if (y > CIMA) break; if (y < altura(cp.x + solDir.x * d, cp.z + solDir.z * d)) SOL_VE.meta = 0; } }
    SOL_VE.v += (SOL_VE.meta - SOL_VE.v) * Math.min(1, dt * 7); POST.grado.uniforms.uSolI.value = fr > 0 ? clamp(solDir.y * 6, 0, 1) * clamp(fr * 2, 0, 1) * SOL_VE.v : 0; POST.grado.uniforms.uAsp.value = camara.aspect; }
  if (HUMO) { HUMO.U.uT.value = tiempo; HUMO.U.uLuz.value.copy(hemi.color).lerp(sol.color, .5).multiplyScalar(clamp(solDir.y * 2 + .35, .25, 1)); HUMO.malla.visible = camara.position.distanceTo(PUEBLO) < 3500; }
  blobs.update(); if (!window.__sinDinamica) resolucionDinamica(dt);
  if ((tAcum2 += dt) > .5) { tAcum2 = 0; const cp2 = camara.position; // LOD por distancia (también fuera del juego, p. ej. en la pantalla de inicio)
    for (const o of LEJANOS) o.visible = o.getWorldPosition(tmp).distanceTo(cp2) < 350;
    H3D?.lod(cp2, J.pos); if (jugando) pasoTycoon();
    { const lim = BAJA ? 2600 : NIVEL === 'media' ? 3800 : 6000; for (const m of FUSIONADAS) m.visible = m.geometry.boundingSphere.center.distanceTo(cp2) - m.geometry.boundingSphere.radius < lim; }
    for (const g of PIELES) TINTA.agregar(g);
    for (const n of NPCS) { const d = n.o.position.distanceTo(cp2), full = d < 60; n.o.visible = d < 150; if (n.o.userData.full !== full) { n.o.userData.full = full; for (const c of n.o.children) if (c !== n.etiqueta) c.visible = c === n.o.userData.simple ? !full : full; } } for (const a of FAUNA) a.g.visible = a.g.position.distanceTo(cp2) < (a.alto < .6 ? 45 : a.alto < 1 ? 110 : 180); for (const b of AVES) b.g.visible = b.g.position.distanceTo(cp2) < 1800; nivelar(cp2, BAJA ? 13 : NIVEL === 'media' ? 24 : 40); TINTA.repasar(cp2); $('#fps').textContent = Math.round(fpsProm) + ' FPS · ' + Math.round(CAL.escala * 100) + '%'; if (!$('#ajustes').hidden) pintarAjustes(); }
  if (PART) { if (jugando && !panelAbierto()) emitirParticulas(dt); const h = cp.y - altura(cp.x, cp.z); PART.ver(h < 40 && !AGUA_EST.bajo && !CASA_ACTUAL);
    PART.paso(panelAbierto() ? 0 : dt, tiempo, cp, renderer.domElement.height, camara.fov, clamp((BIOMA.bosque(cp.x, cp.z) - .1) * 2.5, .15, 1)); }
  { // desenfoque de movimiento: quién va contigo (se ve nítido) y, en Baja, qué tan rápido avanzas
    const m = POST.mov, v = vehiculoActual(); m.dt = POST.tono.dt = dt; m.tiempo = tiempo; m.densidad = escena.fog.density; m.objeto = v;
    BARRIDO = lerp(BARRIDO, E.modo === 'avion' || J.carro || J.moto || J.burro ? 1 : A_PIE, Math.min(1, dt * 2.5)); m.fuerza = .5 * BARRIDO;
    const vel = velCam.subVectors(cp, antCam).divideScalar(Math.max(dt, 1e-3)); antCam.copy(cp); const r = vel.length(), g = POST.grado.uniforms;
    if (Q.graf.desenfoque || r > 400 || !OPC_DESENFOQUE_ON) g.uVel.value = 0; else { g.uVel.value = lerp(g.uVel.value, clamp((r - 7) / 45, 0, 1) * BARRIDO, .15); if (r > 1) { const f = tmp.copy(cp).addScaledVector(vel, 100 / r).project(camara); if (f.z < 1) g.uFoco.value.set(clamp(f.x * .5 + .5, 0, 1), clamp(f.y * .5 + .5, 0, 1)); else g.uVel.value = 0; } }
  }
  { const L = BORDE; L.uBoSol.value.copy(luzDir); L.uBoCol.value.copy(sol.color).multiplyScalar(sol.intensity * .34); L.uBoCielo.value.copy(hemi.color).multiplyScalar(hemi.intensity * .6); L.uBoF.value = AGUA_EST.bajo ? .3 : 1; }
  TINTA.paso(camara, renderer.domElement.height);
  if (REFLEJO && !CASA_ACTUAL) REFLEJO.paso(camara, dt, renderer.domElement.width, renderer.domElement.height, [AGUA.malla, window.AGUA_PISCINA, TINTA.material, jugador.userData.chispas, blobs.malla.visible ? blobs.malla : null, ...(VEG?.pastos || [])], NUBES3D.activa ? CAPAS_NUBE.map(c => c.malla) : []);
  POST.comp.render();
}
// contorno de tinta (0 apagado · 1 suave · 2 marcado) y reflejo plano del agua (graficos/acabado.js)
const TINTA = crearTinta(); function leerTinta() { try { const v = localStorage.getItem('limphoria-tinta'); return v === null ? 1 : clamp(+v || 0, 0, 2); } catch { return 1; } }
const usarTinta = v => { TINTA.usar(v); POST.mov.tinta = v === 2; for (const g of PIELES) TINTA.agregar(g); TINTA.repasar(camara.position); };
const REFLEJO = crearReflejo({ renderer, escena, buscar(cam) { // ¿a qué altura está el agua que se ve? primero la piscina, luego ríos y lagunas hacia donde miras
  if (AGUA_EST.bajo) return null; const p = cam.position, f = cam.getWorldDirection(new THREE.Vector3()), a0 = Math.atan2(f.x, f.z);
  if (PISCINA && window.AGUA_PISCINA) { const q = AGUA_PISCINA.getWorldPosition(new THREE.Vector3()), d = q.distanceTo(p); if (d < 70 && p.y > PISCINA.sup && (d < 9 || q.sub(p).normalize().dot(f) > .3)) return PISCINA.sup; }
  for (const d of [0, 5, 12, 24, 42, 70, 110, 170]) for (const a of d ? [0, .3, -.3, .6, -.6] : [0]) { const w = AGUA.aguaEn(p.x + Math.sin(a0 + a) * d, p.z + Math.cos(a0 + a) * d); if (w.profundidad > .12 && p.y > w.superficieY && p.y - w.superficieY < 60 + d) return w.superficieY; } return null; } });
REFLEJO.preparar(Q.graf.espejo); usarTinta(leerTinta());
let tAcum2 = 0;

/* ───────────── inicio ───────────── */
cielos(); avionEnPista(E.pista); pintarEncargos(); actualizarHUD();
if (E.mundo !== 4) { E.mundo = 4; E.pos = null; } // mundo nuevo (finca junto a la pista): se empieza otra vez en la finca
let VEHICULO = null; // moto o camioneta en la que ibas al cerrar el juego
let cruzando = false, LLEGADA = null; // LLEGADA: lo que traías al cruzar a este territorio; se usa al empezar a jugar
if (E.cruce) llegar(E.cruce);
else { let v = viajeSano(E.viaje), sigue = ''; const otra = v && !v.aire && v.n !== N; if (otra && v.en === 'avion') v = null; // otra: cambiaste la calidad y las pistas pueden estar en otro sitio
  if (v && !otra) { const [x, y, z, yaw] = v.av, s0 = altura(x, z); avion.quaternion.setFromEuler(new THREE.Euler(0, yaw, 0)); avion.position.set(x, s0, z); // la avioneta, donde la dejaste
    if (v.en === 'avion' && E.modo === 'avion') { sigue = 'avion'; J.pos.set(x, s0, z); if (v.aire) { avion.position.y = Math.max(y, s0 + 90); A.vel = clamp(v.vel || 40, 34, 70); A.acel = clamp(v.acel || .7, .55, 1); A.enSuelo = false; A.caida = 0; } } }
  if (sigue) jugador.visible = true;
  else if (E.modo === 'pie' && E.pos) { J.pos.fromArray(E.pos); jugador.visible = true; if (v && (v.en === 'moto' || v.en === 'raptor')) VEHICULO = v; }
  else if (!ponerEnHacienda(E.pista)) ponerEnFinca(); }
function ponerEnFinca() { // empiezas a pie en tu finca, donde el camino de piedra llega a la pista; la casona al frente y la avioneta en la cabecera
  E.modo = 'pie'; const [x, z] = enFinca(0, -FINCA_V + 9); J.pos.set(x, altura(x, z), z); J.vel.set(0, 0, 0); jugador.visible = true; camAng.yaw = Math.atan2(Math.sin(PISTA.ang), -Math.cos(PISTA.ang)); J.yaw = camAng.yaw + Math.PI; }
/* aparecer en cualquier finca igual a la tuya, con la avioneta lista en su pista */
function ponerEnHacienda(id) { // te deja detrás de la avioneta, mirando la pista por donde se despega; la casona queda cerca
  const p = pistaDe(id); if (!p) return false; E.pista = id; A.rota = 0; avionEnPista(id); E.modo = 'pie';
  const ad = new THREE.Vector3(0, 0, 1).applyQuaternion(avion.quaternion).setY(0).normalize(), x = avion.position.x - ad.x * 6.5 + ad.z * 4, z = avion.position.z - ad.z * 6.5 - ad.x * 4;
  J.pos.set(x, altura(x, z), z); J.vel.set(0, 0, 0); J.agua = 'tierra'; J.primera = false; CASA_ACTUAL = null; jugador.visible = true; camAng.yaw = Math.atan2(-ad.x, -ad.z) + .12; camAng.pitch = .22; J.yaw = camAng.yaw + Math.PI; return true;
}
function aparecerEn(id) { // id de hacienda, o null para tu finca. Devuelve '' o el motivo por el que no se puede
  if (jugando) { if (E.modo === 'avion') { if (!A.enSuelo || A.vel > 3) return 'Primero aterriza y frena la avioneta.'; bajar(); } const no = soltarVehiculo(); if (no) return no; if (J.agua === 'nado' || J.agua === 'buceo') return 'Sal del agua primero.'; }
  if (id === null) { E.pista = null; A.rota = 0; avionEnPista(); ponerEnFinca(); J.agua = 'tierra'; CASA_ACTUAL = null; } else if (!ponerEnHacienda(id)) return 'Esa finca no tiene pista.';
  camara.position.set(J.pos.x + Math.sin(camAng.yaw) * 6, J.pos.y + 3, J.pos.z + Math.cos(camAng.yaw) * 6); H3D?.cerca(J.pos, J.pos); actualizarHUD(); if (jugando) guardarAhora(); return '';
}
function pintarFincas(msg = '') {
  $('#fi-msg').textContent = msg; const ul = $('#fi-lista'); ul.textContent = ''; const mia = new Set(TY.mias());
  const fila = (id, nombre, nota, tuya) => { const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('button'), n = document.createElement('small'); if (tuya) li.className = 'tuya'; s.textContent = nombre; n.textContent = nota; s.append(n); b.type = 'button'; b.textContent = 'Salir de aquí'; b.dataset.finca = id || ''; li.append(s, b); ul.append(li); };
  fila(null, 'Finca Limphoria', 'Tu casa', true);
  const yo = E.modo === 'avion' ? avion.position : J.pos, lejos = h => Math.hypot(h.x - yo.x, h.z - yo.z); // primero las tuyas, luego las más cercanas
  for (const h of HACIENDAS.filter(h => pistaDe(h.id)).sort((a, b) => mia.has(b.id) - mia.has(a.id) || lejos(a) - lejos(b))) fila(h.id, h.nombre, `Hacienda ${TY.TIPOS[h.tipo].n} · a ${(lejos(h) / 1000).toFixed(1)} km${mia.has(h.id) ? ' · tuya' : ''}`, mia.has(h.id));
}
$('#fincas').addEventListener('click', e => { const b = e.target.closest('[data-finca]'); if (!b) return; const id = b.dataset.finca || null, no = aparecerEn(id); if (no) return pintarFincas(no); cerrarPaneles();
  const nombre = id ? 'Hacienda ' + TY.get(id).nombre : 'Finca Limphoria'; if (!jugando) empezar(); setTimeout(() => toast('Apareciste en', nombre), 700); });
for (const b of ['#aj-fincas', '#mapa-fincas', '#modo-finca']) $(b).addEventListener('click', () => { cerrarPaneles(); abrir('#fincas', pintarFincas); });

/* pasar al territorio vecino (solo en mundos generados): se guarda, se recarga la página y apareces del otro lado del borde */
let avisoBorde = 0;
const vecinoDe = (x, z) => [Math.abs(x) >= Math.abs(z) ? RX + Math.sign(x) : RX, Math.abs(x) >= Math.abs(z) ? RZ : RZ + Math.sign(z)];
function pasoBorde(dt) { // cuánto falta para el borde y si vas hacia él
  const vuela = E.modo === 'avion', p = vuela ? avion.position : J.pos, falta = MITAD - Math.max(Math.abs(p.x), Math.abs(p.z)); if (falta > 900 || cruzando) return;
  const ejeX = Math.abs(p.x) >= Math.abs(p.z), v = vuela ? tmp.copy(fwd).multiplyScalar(A.vel) : J.vel, haciaFuera = (ejeX ? v.x * Math.sign(p.x) : v.z * Math.sign(p.z)); avisoBorde -= dt;
  if (haciaFuera < .5) return; const seg = (falta - 80) / haciaFuera;
  if (!GENERADO || MP?.enSala) { if (seg < 6 && avisoBorde < 0) { avisoBorde = 4; aviso(GENERADO ? 'En una sala se quedan en este territorio: da la vuelta' : 'Fin del territorio: da la vuelta', 1800); } return; }
  const d = vecinoDe(p.x, p.z); if (falta < 82) return cruzar(d);
  if (seg < 14 && avisoBorde < 0) { avisoBorde = 6; aviso(`Más adelante: ${nombreTerritorio(MUNDO.semilla, MUNDO.paisaje, ...d)}. Sigue derecho para entrar`, 3200); }
}
function cruzar(d) {
  cruzando = true; const vuela = E.modo === 'avion', p = vuela ? avion.position : J.pos, L = MITAD - 150, ejeX = d[0] !== RX, eu = new THREE.Euler().setFromQuaternion(avion.quaternion, 'YXZ');
  const x = ejeX ? -Math.sign(p.x) * L : clamp(p.x, -L, L), z = ejeX ? clamp(p.z, -L, L) : -Math.sign(p.z) * L, r1 = q => Math.round(q * 100) / 100;
  const entrada = { modo: vuela ? 'avion' : J.moto ? 'moto' : J.carro ? 'raptor' : 'pie', x: r1(x), y: r1(p.y), z: r1(z), yaw: r1(vuela ? eu.y : J.yaw), vel: vuela ? r1(A.vel) : 0, acel: vuela ? r1(A.acel) : 0, moto: J.moto ? Math.max(0, MIAS().indexOf(J.moto)) : 0, socio: !!TIGRE.llevado };
  if (!cruzarTerritorio(E, d, entrada)) { cruzando = false; avisoBorde = 8; return aviso('No hay espacio para guardar el territorio nuevo: da la vuelta', 3000); }
  jugando = false; $('#fundido').classList.add('ver'); setTimeout(() => location.reload(), 350);
}
function llegar(c) { // del otro lado del borde, como venías
  delete E.cruce; if (!c || ![c.x, c.y, c.z, c.yaw].every(Number.isFinite)) return ponerEnFinca(); const suelo = altura(c.x, c.z);
  J.pos.set(c.x, suelo, c.z); J.vel.set(0, 0, 0); J.yaw = c.yaw; camAng.yaw = c.yaw + Math.PI; E.modo = 'pie'; jugador.visible = true;
  if (c.modo === 'avion') { E.modo = 'avion'; avion.position.set(c.x, Math.max(c.y, suelo + 90), c.z); avion.quaternion.setFromEuler(new THREE.Euler(0, c.yaw, 0)); A.vel = clamp(c.vel || 40, 34, 70); A.acel = clamp(c.acel || .7, .5, 1); A.enSuelo = false; A.caida = 0; }
  LLEGADA = c;
}
function volverAlVehiculo(en, i) { // sigues en la moto o en la camioneta en la que ibas
  if (en === 'moto') sacarMoto(+i || 0); else sacarRaptor(true);
  if (!J.moto && !J.carro) aviso(`Aquí no entra ${en === 'moto' ? 'la moto' : 'la camioneta'}: sácala en un lugar más abierto, en el menú, Vehículos`, 4200); }
function terminarLlegada() { const c = LLEGADA; LLEGADA = null; if (!c) { const v = VEHICULO; VEHICULO = null; if (v) volverAlVehiculo(v.en, v.moto); return; } if (c.socio && !TIGRE.llevado) { TIGRE.g.position.copy(J.pos); llevarTigre(); }
  if (c.modo === 'moto' || c.modo === 'raptor') volverAlVehiculo(c.modo, c.moto); setTimeout(() => toast('Llegaste a', TERRITORIO), 900); }
// guardar ya: cada 30 s, al minimizar o cerrar la app y antes de actualizar
function guardarAhora() { if (!jugando || cruzando) return; tGuardar = 0; E.pos = E.modo === 'pie' ? J.pos.toArray() : null; guardar(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) guardarAhora(); else { const r = TY.ponerAlDia(Date.now()); if (r.res?.length) toast('Mientras no estabas', r.res.map(q => `+${q.kg} kg en ${q.nombre}`).join(' · ')); } });
addEventListener('pagehide', guardarAhora); addEventListener('limphoria:guardar', guardarAhora);
requestAnimationFrame(cuadro);
await texturasListas; PBR.hornear();
{ const m = hornearRelieve(renderer, BAJA); REL.uPena.value = m.pena; REL.uCopas.value = m.copas; REL.uChacra.value = m.chacra; } // roca, copas y chacras hechas con fórmulas (graficos/relieve.js)
// haciendas en 3D antes de la vegetación (así no crece pasto ni monte dentro de la casona); los animales con semilla guardada y restaurada
try { H3D = crearHaciendas3d({ THREE, escena, TY, altura, marcarMascara, plano: FINCA.plano, cajaT, piedra: F.piedra, PBR, luces: LUZ_CASA, COLISION, SUELOS, CASAS, lejos: BAJA ? 600 : 900, detalle: BAJA ? 60 : 110, crearAnimal: t => { const s0 = semilla, n0 = animalN; try { return animal(t).g; } finally { semilla = s0; animalN = n0; } } }); } catch (e) { console.warn('haciendas 3D', e); }
VEG = crearVegetacion({ escena, renderer, H, F, datos: DATOS_MUNDO, nivel: NIVEL, terrenoColor: TERRENO_COL, tabla: n => TABLA[n], NR, ruido: texDetalle });
// malla fina con roca desplazada en los barrancos: solo a la vista, lejos de caminos, casas y agua (graficos/relieve.js)
RELIEVE = crearRelieve({ escena, material: null, datos: DATOS_MUNDO, geo: TERRENO.geo, tAlt: VEG.tAlt, tCol: VEG.tCol, tDet: texDetalle, permiso: (x, z, i) => ORILLA[i] || BIOMA.excluido(x, z) ? 0 : 1 }); RELIEVE.material = TERRENO.fino(); RELIEVE.armar(Q.graf.relieve, Q.graf.pbr);
/* puestos de mercado: uno junto a la plaza de El Papayo y otro en cada caserío.
   Usan su propia semilla para no mover nada del mundo que ya existía (casas, árboles, animales). */
{
  const s0 = semilla; semilla = 99173;
  const LONAS = [0xb8432f, 0x2f6a8a, 0xc99a2e, 0x4a7a3a, 0x8a3a6a];
  const letrero = texto => { const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d');
    g.fillStyle = '#2c4a2a'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#f4e7c8'; let fs = 74; do { g.font = `700 ${fs}px Overlock, sans-serif`; fs -= 4; } while (g.measureText(texto).width > 960 && fs > 30);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, 512, 84); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const puesto = (nombre, x, z, rot, i) => {
    const g = new THREE.Group(), lona = LONAS[i % LONAS.length];
    const mesa = cajaT(3.6, .12, 1.3, TX.madera, 0xffffff, 1.5); mesa.position.y = .95; g.add(mesa);
    const frente = cajaT(3.6, .8, .06, TX.madera, 0xd8c8a8, 1.5); frente.position.set(0, .52, .62); g.add(frente);
    for (const [px, pz] of [[-1.8, -1], [1.8, -1], [-1.8, 1], [1.8, 1]]) { const po = cil(.06, .07, 2.75, 0x6a4a30, 6); po.position.set(px, 1.37, pz); g.add(po); }
    const toldo = caja(4.3, .07, 2.7, lona); toldo.position.y = 2.78; toldo.rotation.x = .1; g.add(toldo);
    for (let k = 0; k < 7; k++) { const fr = caja(4.3 / 7 - .02, .3, .03, k % 2 ? lona : 0xf2efe8); fr.position.set(-2.15 + (k + .5) * 4.3 / 7, 2.55, 1.36); g.add(fr); }
    // mercadería sobre la mesa y sacos en el suelo
    const bienes = [[0xf0a030, 'esfera'], [0xe8d23a, 'caja'], [0xf2ecd8, 'cil'], [0x7a4a2a, 'caja'], [0x6a9a3a, 'esfera']];
    for (let k = 0; k < 5; k++) { const [col, f] = bienes[(k + i) % bienes.length], x0 = -1.45 + k * .72;
      for (let j = 0; j < 3; j++) { const o = f === 'esfera' ? new THREE.Mesh(new THREE.SphereGeometry(.11, 6, 4), mat(col)) : f === 'cil' ? cil(.13, .13, .1, col, 8) : caja(.22, .12, .14, col);
        o.position.set(x0 + (j % 2) * .16 - .08, 1.07 + Math.floor(j / 2) * .1, (j - 1) * .18); g.add(o); } }
    for (const [sx, sz] of [[-2.4, .6], [-2.6, -.2], [2.5, .5]]) { const sa = cil(.28, .34, .62, 0xb59a6a, 7); sa.position.set(sx, .31, sz); g.add(sa); }
    const vendedor = persona({ mujer: i % 2 === 0, poncho: [0x8a2a24, 0x2a4a7a, 0x6a4a2a, 0x3a5a3a][i % 4], falda: [0x3a6aa8, 0x8a2a50, 0x2a6a4a][i % 3] }); vendedor.position.z = -1.05; g.add(vendedor);
    const cartelM = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .53), new THREE.MeshBasicMaterial({ map: letrero('Mercado de ' + nombre) })); cartelM.position.set(0, 2.2, 1.04); g.add(cartelM);
    g.traverse(o => o.castShadow = true); g.rotation.y = rot; ponerEn(g, x, z); solido(x, z, 4.2, 2.6, rot);
    MERCADOS.push({ nombre, pos: new THREE.Vector3(x + Math.sin(rot) * 2.3, 0, z + Math.cos(rot) * 2.3) });
  };
  const lugares = [{ nombre: NOMBRE_PUEBLO, x: PUEBLO.x, z: PUEBLO.z, r0: 38, r1: 90 }, ...CASERIOS.map(c => ({ nombre: c.nombre, x: c.x, z: c.z, r0: 12, r1: c.r + 20 }))];
  lugares.forEach((L, i) => {
    let sitio = null;
    for (const estricto of [true, false]) { for (let r = L.r0; r <= L.r1 && !sitio; r += 5) for (let k = 0; k < 16 && !sitio; k++) {
      const a = k / 16 * 6.283 + i * .7, x = L.x + Math.sin(a) * r, z = L.z + Math.cos(a) * r, rot = Math.atan2(L.x - x, L.z - z);
      if (pendiente(x, z) > (estricto ? .28 : .45)) continue;
      if (estricto ? sitioCasa(x, z, 4.6, 3, rot, 6) : (AGUA.aguaEn(x, z).profundidad < .05 && !COLISION.some(q => enCaja(q, x, z, 2.5)))) sitio = { x, z, rot }; }
      if (sitio) break; }
    if (sitio) puesto(L.nombre, sitio.x, sitio.z, sitio.rot, i);
  });
  semilla = s0;
}
/* sin pasto dentro de casas ni bajo construcciones: la máscara de 6 m/píxel es gruesa para un cuarto,
   así que al shader le pasamos los 64 rectángulos más cercanos al jugador, renovados cada medio segundo */
const EXCL = [...(H3D?.exclusiones || []), ...COLISION.filter(c => !c.casa && !c.cerca && c.w * c.d > 1).map(c => ({ x: c.x, z: c.z, w: c.w, d: c.d, c: c.c, s: c.s })), ...CASAS.map(k => ({ x: k.x, z: k.z, w: k.w / 2 + .3, d: k.d / 2 + .3, c: k.c, s: k.s })), { x: PUEBLO.x, z: PUEBLO.z, w: 31, d: 31, c: 1, s: 0 }, ...CESPED_EXCLUIR.map(e => ({ c: 1, s: 0, ...e }))];
let exclT = 1e9, exclX = 1e9, exclZ = 1e9;
const renovarExclusiones = (p, dt) => { exclT += dt; if (exclT < .5 && Math.abs(p.x - exclX) + Math.abs(p.z - exclZ) < 25) return; exclT = 0; exclX = p.x; exclZ = p.z;
  const d2 = e => (e.x - p.x) ** 2 + (e.z - p.z) ** 2 - (e.w + e.d) ** 2; VEG.exclusiones(EXCL.length <= 64 ? EXCL : [...EXCL].sort((a, b) => d2(a) - d2(b))); };
renovarExclusiones(camara.position, 1);
/* Fase 4: todo lo estático del pueblo y la finca se funde por material y por zona de 400 m.
   Cientos de piezas (paredes, tejas, ventanas, postes) pasan a unas pocas llamadas de dibujo. */
const firma = m => [m.type, m.color?.getHex(), m.map?.uuid, m.normalMap?.uuid, m.emissive?.getHex(), m.emissiveMap?.uuid, m.emissiveIntensity, m.shininess, m.specular?.getHex(), m.side, m.flatShading, m.alphaTest, m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.uuid].join('/');
const LEJANOS = [], FUSIONADAS = []; // letreros: no se leen a lo lejos, se ocultan
function fusionarEstaticos() {
  const dinamicos = new Set([jugador, avion, TIGRE.g, RAP.g, ...MOTOS.map(m => m.g), ...NPCS.map(n => n.o), ...FAUNA.map(a => a.g), ...AVES.map(b => b.g), blobs.malla]);
  const cubos = new Map(), centro = new THREE.Vector3(); let piezas = 0;
  escena.updateMatrixWorld(true);
  const visitar = (o, dyn) => {
    if (dinamicos.has(o) || !o.visible) return;
    if (o.isMesh && o.material?.isMeshBasicMaterial && o.material.map) LEJANOS.push(o);
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.material.isShaderMaterial && !(o.material.isMeshBasicMaterial && o.material.map) && !o.material.transparent && !o.geometry.isInstancedBufferGeometry && !o.geometry.morphAttributes.position && o.geometry.attributes.normal) {
      o.geometry.computeBoundingSphere(); centro.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
      if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < 120) { // el terreno y los planos enormes quedan aparte
        const k = firma(o.material) + (o.isSkinnedMesh ? 's' : '') + '|' + Math.floor(centro.x / 400) + ',' + Math.floor(centro.z / 400) + '|' + +o.castShadow + +o.receiveShadow;
        (cubos.get(k) || cubos.set(k, []).get(k)).push(o);
      }
    }
    for (const c of o.children) visitar(c, dyn);
  };
  for (const c of escena.children) visitar(c, false);
  for (const lista of cubos.values()) {
    if (lista.length < 2) continue;
    const geos = lista.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n) && !(o.isSkinnedMesh && n === 'color')) g.deleteAttribute(n); // la gente quieta de los mercados se funde en su pose
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; });
    const geo = mergeGeometries(geos); geos.forEach(g => g.dispose()); if (!geo) continue;
    const m = new THREE.Mesh(geo, lista[0].material); m.castShadow = lista[0].castShadow; m.receiveShadow = lista[0].receiveShadow; m.matrixAutoUpdate = false; escena.add(m);
    for (const o of lista) o.parent.remove(o); piezas += lista.length; geo.computeBoundingSphere(); FUSIONADAS.push(m);
  }
  // libera en la GPU las geometrías que ya nadie usa
  const usadas = new Set(); escena.traverse(o => o.geometry && usadas.add(o.geometry));
  for (const lista of cubos.values()) if (lista.length >= 2) for (const o of lista) if (!usadas.has(o.geometry)) o.geometry.dispose();
  return piezas;
}
const FUSION = fusionarEstaticos();
H3D?.cerca(J.pos); // si guardaste dentro de una hacienda, sus pisos ya están al abrir
// gente montada: en burro (piernas abiertas), en moto (manos al manubrio) o en la cabina de un camión (manos al timón)
function poseSentado(o, modo) {
  const [a, b] = o.userData.piernas, [c, d] = o.userData.brazos;
  if (modo === 'burro') { a.rotation.set(-.2, 0, -.55); b.rotation.set(-.2, 0, .55); c.rotation.set(-.45, 0, .1); d.rotation.set(-.45, 0, -.1); return; }
  for (const [p, sx] of [[a, -1], [b, 1]]) { p.rotation.set(modo === 'cabina' ? -1.45 : -1.05, 0, sx * -.12); if (modo === 'moto') p.position.set(sx * .13, p.userData.base?.y ?? p.position.y, .04); }
  c.rotation.set(-.85, 0, .12); d.rotation.set(-.85, 0, -.12);
}
// letrero flotante que mide lo que su texto (camiones, comerciantes y arrieros)
function ponerTexto(sprite, t, alto = 1.3) {
  sprite.material.map?.dispose();
  const cv = document.createElement('canvas'), g2 = cv.getContext('2d'), fuente = '700 64px Overlock, sans-serif'; g2.font = fuente; cv.width = Math.ceil(g2.measureText(t).width) + 48; cv.height = 104;
  g2.font = fuente; g2.fillStyle = 'rgba(10,10,10,0.62)'; g2.fillRect(0, 0, cv.width, cv.height); g2.fillStyle = '#f4f4f2'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(t, cv.width / 2, cv.height / 2 + 3);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; sprite.material.map = tx; sprite.scale.set(cv.width / cv.height * alto, alto, 1); sprite.material.needsUpdate = true;
}
/* caravanas de arrieros: un arriero (a pie o montado en su burro) con dos burros cargados va de un pueblo a otro (se dibujan solo de cerca) */
const CARAVANAS_G = [];
{
  const s0 = semilla; semilla = 31337;
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(), arriero = persona({ poncho: [0x8a2a24, 0x2a4a7a, 0x6a4a2a, 0x3a5a3a][i % 4], saco: true }), montado = i % 2 === 0; let montura = null;
    if (montado) { montura = animal('burro').g; montura.rotation.y = -Math.PI / 2; montura.position.z = 2.2; g.add(montura); // el arriero va montado en su burro, delante de la carga
      montura.add(arriero); arriero.position.set(0, .42, 0); arriero.rotation.y = Math.PI / 2; poseSentado(arriero, 'burro'); }
    else { arriero.position.z = 2.2; g.add(arriero); }
    const burros = [-.6, -3.4].map(z => { const b = animal('burro').g; b.rotation.y = -Math.PI / 2; b.position.z = z; // el burro mira hacia +x: lo giramos para que camine hacia adelante
      const bulto = caja(.5, .32, 1.05, [0x8a6a3a, 0xb59a6a, 0x5a4a32][i % 3]); bulto.position.set(0, 1.32, 0); b.add(bulto); g.add(b); return b; });
    const etiqueta = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false })); etiqueta.position.set(0, 3.2, 2.2); etiqueta.visible = false; g.add(etiqueta);
    g.visible = false; escena.add(g); CARAVANAS_G.push({ g, arriero, montura, burros, etiqueta, texto: '', nombre: ['Don Anselmo', 'Don Cirilo', 'Doña Jacinta', 'Don Ezequiel', 'Don Romualdo', 'Doña Prudencia', 'Don Faustino', 'Don Gumercindo'][i], miembros: [montura || arriero, ...burros] });
  }
  semilla = s0;
}
function caravanas() {
  const lista = ECO.estado.caravanas.filter(c => !c.v), cp = camara.position;
  CARAVANAS_G.forEach((v, i) => {
    const c = lista[i]; if (!c) { v.g.visible = false; return; }
    const p = ECO.posCaravana(c), d2 = (p.x - cp.x) ** 2 + (p.z - cp.z) ** 2; if (d2 > 450 * 450) { v.g.visible = false; return; }
    const largo = Math.hypot(p.dx, p.dz) || 1, ux = p.dx / largo, uz = p.dz / largo, y0 = altura(p.x, p.z);
    v.g.visible = true; v.g.position.set(p.x, y0, p.z); v.g.rotation.y = Math.atan2(ux, uz);
    for (const m of v.miembros) { const z = m.position.z; m.position.y = altura(p.x + ux * z, p.z + uz * z) - y0; } // cada uno pisa su propio suelo
    const cerca = d2 < 90 * 90; if (cerca) { if (!v.montura) animarPasos(v.arriero, tiempo + i * 1.7, 1); [...v.burros, ...(v.montura ? [v.montura] : [])].forEach((b, k) => b.position.y += Math.abs(Math.sin(tiempo * 4.5 + k * 1.3 + i)) * .07); }
    v.c = c; const t = `${v.nombre} · ${ITEMS[c.item].i} ${ITEMS[c.item].n} → ${c.a}`; if (t !== v.texto) { v.texto = t; ponerTexto(v.etiqueta, t, .75); }
    v.etiqueta.visible = d2 > 7 * 7 && d2 < 40 * 40;
  });
}
/* ───────────── carreteras con vida: gente caminando, camiones de carga y tráileres ─────────────
   Solo existen cerca de ti: aparecen en las vías a tu alrededor y desaparecen cuando te alejas.
   Los camiones van por las carreteras de la montaña llevando la carga de los pueblos (mundo/economia.js). */
const VIAS = CAMINOS.LINEAS.map(L => { const p = L.p, n = p.length / 2, acum = [0];
  for (let k = 1; k < n; k++) acum.push(acum[k - 1] + Math.hypot(p[2 * k] - p[2 * k - 2], p[2 * k + 1] - p[2 * k - 1]));
  return { t: L.t, p, n, acum, largo: acum[n - 1], uniones: [[], []] }; }).filter(v => v.largo > 40);
for (const v of VIAS) for (const e of [0, 1]) { const ex = v.p[e ? 2 * v.n - 2 : 0], ez = v.p[e ? 2 * v.n - 1 : 1]; // qué vías se tocan en cada punta
  for (const w of VIAS) { if (w === v) continue; for (const f of [0, 1]) if (Math.hypot(w.p[f ? 2 * w.n - 2 : 0] - ex, w.p[f ? 2 * w.n - 1 : 1] - ez) < 15) v.uniones[e].push([w, f]); } }
const MUESTRAS = new Map(), CELDA_V = 250; // puntos cada 25 m para elegir dónde aparecer
for (const v of VIAS) for (let s = 10; s < v.largo - 10; s += 25) { const p = enVia(v, s), k = Math.floor(p.x / CELDA_V) + ',' + Math.floor(p.z / CELDA_V); (MUESTRAS.get(k) || MUESTRAS.set(k, []).get(k)).push([v, s, p.x, p.z]); }
function enVia(v, s) {
  s = clamp(s, 0, v.largo); let lo = 0, hi = v.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (v.acum[m] <= s) lo = m; else hi = m; }
  const p = v.p, t = (s - v.acum[lo]) / Math.max(.001, v.acum[hi] - v.acum[lo]), ax = p[2 * lo], az = p[2 * lo + 1], bx = p[2 * hi], bz = p[2 * hi + 1], L = Math.hypot(bx - ax, bz - az) || 1;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / L, dz: (bz - az) / L };
}
// punto en el carril: a la derecha según el sentido de marcha
function carril(a, ds = 0) { const p = enVia(a.v, a.s + a.dir * ds), fx = p.dx * a.dir, fz = p.dz * a.dir, x = p.x - fz * a.lado, z = p.z + fx * a.lado; return { x, z, fx, fz, y: sueloEn(x, z, altura(x, z) + 3) }; }
function avanzar(a, d) {
  a.s += a.dir * d; if (a.s >= 0 && a.s <= a.v.largo) return;
  const fin = a.s > a.v.largo ? 1 : 0, op = a.v.uniones[fin].filter(([w]) => a.tipos.includes(w.t));
  if (!op.length) { a.dir = -a.dir; a.s = clamp(a.s, 0, a.v.largo); return; } // calle sin salida: da la vuelta
  const [w, f] = op[Math.floor(Math.random() * op.length)]; a.v = w; a.dir = f ? -1 : 1; a.s = f ? w.largo : 0;
}
function aparecer(a, rmin, rmax) {
  const yo = E.modo === 'avion' ? avion.position : J.pos, c0 = Math.floor(yo.x / CELDA_V), r0 = Math.floor(yo.z / CELDA_V), R = Math.ceil(rmax / CELDA_V), op = [];
  for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const m of MUESTRAS.get((c0 + i) + ',' + (r0 + j)) || []) { const d = Math.hypot(m[2] - yo.x, m[3] - yo.z); if (d > rmin && d < rmax && a.tipos.includes(m[0].t)) op.push(m); }
  if (!op.length) return false; const m = op[Math.floor(Math.random() * op.length)];
  a.v = m[0]; a.s = m[1]; a.dir = Math.random() < .5 ? 1 : -1; a.activo = true; return true;
}
const ANCHO_VIA = v => CAMINOS.ANCHO[v.t] || 4;
const NIVEL_TRAF = BAJA ? [8, 3] : MOVIL ? [12, 4] : [18, 6];
const CAMINANTES = [], CAMIONES = [], VIDRIO_CAM = new THREE.MeshLambertMaterial({ color: 0x1c2733, transparent: true, opacity: .38, depthWrite: false });
{
  const s0 = semilla; semilla = 52021;
  const NOMBRES_C = ['Don Julio', 'Doña Petronila', 'Don Segundo', 'Doña Eulalia', 'Don Marcial', 'Doña Felícita', 'Don Abel', 'Doña Gregoria', 'Don Hipólito', 'Doña Santos', 'Don Wilmer', 'Doña Rosaura', 'Don Isidro', 'Doña Melchora', 'Don Pascual', 'Doña Sabina', 'Don Celestino', 'Doña Edelmira'];
  for (let i = 0; i < NIVEL_TRAF[0]; i++) {
    const mujer = i % 2 === 1, o = persona({ mujer, poncho: [0x8a2a24, 0x2a4a7a, 0x6a4a2a, 0x3a5a3a, 0x7a3a6a][i % 5], falda: [0x3a6aa8, 0x8a2a50, 0x2a6a4a][i % 3], saco: i % 3 === 0 });
    o.visible = false; escena.add(o); CAMINANTES.push({ o, nombre: NOMBRES_C[i % NOMBRES_C.length], mujer, tipos: [0, 1, 2, 3, 4, 5], lado: 0, vel: 1.1 + (i % 4) * .12, activo: false, pausa: 0 });
  }
  const COLORES = [0xb8432f, 0x2f6a8a, 0xe0b23a, 0x3f7a3a, 0xeeeeee, 0x8a3a6a];
  const rueda = (g, x, y, z) => { const r = cil(.5, .5, .38, 0x1b1b1b, 12); r.rotation.z = Math.PI / 2; r.position.set(x, y, z); g.add(r); const l = cil(.24, .24, .4, 0x9a9a9a, 8); l.rotation.z = Math.PI / 2; l.position.set(x, y, z); g.add(l); };
  const cabina = (g, color, z0) => { // cabina con parabrisas, faros y parachoques; mira hacia +z
    const c = caja(2.4, 1.1, 2.1, color); c.position.set(0, 1.45, z0); const tech = caja(2.3, .3, 1.7, color); tech.position.set(0, 2.95, z0 - .15);
    const tapa = caja(2.4, .16, 2.1, color); tapa.position.set(0, 2.72, z0); const fondo = caja(2.4, .66, .1, color); fondo.position.set(0, 2.32, z0 - 1);
    for (const [x, z] of [[-1.14, 1], [1.14, 1], [-1.14, -.98], [1.14, -.98]]) { const pil = caja(.12, .66, .12, color); pil.position.set(x, 2.32, z0 + z); g.add(pil); }
    const vid = new THREE.Mesh(new THREE.BoxGeometry(2.16, .66, .04), VIDRIO_CAM); vid.position.set(0, 2.32, z0 + 1.03); g.add(tapa, fondo);
    const lat = new THREE.Mesh(new THREE.BoxGeometry(2.38, .66, 1.9), VIDRIO_CAM); lat.position.set(0, 2.32, z0); lat.renderOrder = 2; vid.renderOrder = 2;
    const chofer = persona({ poncho: [0x2a4a7a, 0x6a4a2a, 0x3a5a3a, 0x8a2a24][Math.floor(azar() * 4)], sombrero: azar() < .6 }); chofer.position.set(.55, .72, z0 - .2); poseSentado(chofer, 'cabina'); g.add(chofer); // el chofer al timón
    const para = caja(2.5, .3, .25, 0x3a3a3a); para.position.set(0, .85, z0 + 1.12); g.add(c, tech, vid, lat, para);
    for (const s of [-1, 1]) { const f = caja(.35, .22, .05, 0xfff4c8); f.position.set(s * .85, 1.2, z0 + 1.08); g.add(f); }
  };
  for (let i = 0; i < NIVEL_TRAF[1]; i++) {
    const tipo = i % 3 === 2 ? 'trailer' : 'camion', color = COLORES[i % COLORES.length], g = new THREE.Group(); let remolque = null, largo;
    const chasis = caja(2.2, .35, tipo === 'trailer' ? 5.6 : 7.4, 0x2a2a2a); chasis.position.set(0, .85, tipo === 'trailer' ? -.6 : -1.4); g.add(chasis);
    cabina(g, color, 1.4);
    if (tipo === 'camion') { // carro de carga con baranda de madera y sacos
      const piso = cajaT(2.5, .15, 5.2, TX.madera, 0xffffff, 1.5); piso.position.set(0, 1.15, -2.3); g.add(piso);
      for (const [w, d, x, z] of [[.12, 5.2, -1.2, -2.3], [.12, 5.2, 1.2, -2.3], [2.5, .12, 0, -4.85], [2.5, .12, 0, .3]]) { const b = cajaT(w, 1.1, d, TX.madera, 0xd8c8a8, 1.5); b.position.set(x, 1.75, z); g.add(b); }
      for (let k = 0; k < 9; k++) { const sa = cil(.32, .36, .7, [0xb59a6a, 0xa88a5a, 0xc8b08a][k % 3], 7); sa.rotation.z = Math.PI / 2; sa.position.set(-.7 + (k % 3) * .7, 1.6 + Math.floor(k / 6) * .55, -.6 - Math.floor(k / 3) % 2 * 1.6 - (k >= 6 ? 1.6 : 0)); g.add(sa); }
      for (const z of [1.6, -2.4, -3.8]) for (const s of [-1, 1]) rueda(g, s * 1.15, .5, z);
      largo = 8.5;
    } else { // tractor + remolque (contenedor)
      for (const z of [1.6, -1.6, -2.8]) for (const s of [-1, 1]) rueda(g, s * 1.15, .5, z);
      const quinta = cil(.6, .6, .15, 0x444444, 10); quinta.position.set(0, 1.1, -2.2); g.add(quinta);
      remolque = new THREE.Group(); const cont = cajaT(2.5, 2.7, 11, TX.calamina, [0xc8c8c8, 0x8a4a2a, 0x3a6a8a][i % 3], 2); cont.position.set(0, 2.55, -5.5);
      const banda = caja(2.52, .35, 11.02, color); banda.position.set(0, 1.4, -5.5); remolque.add(cont, banda);
      for (const z of [-8.6, -9.9]) for (const s of [-1, 1]) rueda(remolque, s * 1.15, .5, z);
      const marca = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: cartel(GENERADO ? 'Transportes La Sierra' : 'Transportes Lalaquiz', 768, 136, '#1a1a1a', '#f4e7c8') }));
      for (const s of [-1, 1]) { const m = marca.clone(); m.rotation.y = s * Math.PI / 2; m.position.set(s * 1.27, 2.7, -5.5); remolque.add(m); }
      remolque.traverse(o => o.castShadow = true); remolque.visible = false; escena.add(remolque); largo = 15;
    }
    const etiqueta = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false })); etiqueta.scale.set(7, 1.05, 1); etiqueta.position.y = 4.6; etiqueta.visible = false; g.add(etiqueta);
    g.traverse(o => o.castShadow = true); g.rotation.order = 'YXZ'; g.visible = false; escena.add(g);
    CAMIONES.push({ g, remolque, tipo, largo, etiqueta, texto: '', tipos: [0, 1, 2], lado: 1.5, vel: 0, velMax: tipo === 'trailer' ? 8 : 10, activo: false, carga: null });
  }
  semilla = s0;
}
/* comerciantes viajeros: van en moto o montados en burro por los caminos, siempre con mercadería para vender.
   Si te acercas a pie se detienen y puedes comprarles, venderles o hacer trueque (E). En avión nadie comercia. */
const VIAJEROS = [];
{
  const s0 = semilla; semilla = 70707;
  const NOMBRES_V = ['Don Eusebio', 'Doña Rufina', 'Don Teófilo', 'Doña Clotilde', 'Don Alcides', 'Doña Herminia', 'Don Leoncio', 'Doña Paulina'];
  const n = BAJA ? 3 : MOVIL ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const tipo = i % 2 ? 'burro' : 'moto', mujer = i % 2 === 1, g = new THREE.Group(), o = persona({ mujer, poncho: [0x6a4a2a, 0x8a2a24, 0x2a4a7a, 0x3a5a3a][i % 4], falda: [0x8a2a50, 0x3a6aa8][i % 2], saco: !mujer });
    let veh;
    if (tipo === 'moto') { veh = crearMoto(i % 4 === 0 ? 'kayo' : 'yz'); if (veh.userData.pata) veh.userData.pata.visible = false; veh.add(o); o.position.set(0, .48, -.28); o.rotation.x = .22; poseSentado(o, 'moto');
      for (const [y, z] of [[1.22, -.82], [1.5, -.86]]) { const saco = cil(.2, .23, .56, [0xb59a6a, 0xa88a5a][Math.round(y)], 7); saco.rotation.z = Math.PI / 2; saco.position.set(0, y, z); veh.add(saco); } } // sacos amarrados en la parrilla
    else { veh = animal('burro').g; veh.rotation.y = -Math.PI / 2; veh.add(o); o.position.set(.12, .42, 0); o.rotation.y = Math.PI / 2; poseSentado(o, 'burro');
      for (const sz of [-1, 1]) { const alf = caja(.5, .36, .16, [0x8a2a24, 0x3a5a3a][i % 2 ? 0 : 1]); alf.position.set(-.42, .95, sz * .3); veh.add(alf); } } // alforjas a los lados
    g.add(veh); g.rotation.order = 'YXZ';
    const etiqueta = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false })); etiqueta.position.y = 2.9; etiqueta.visible = false; g.add(etiqueta);
    g.traverse(x => x.castShadow = true); g.visible = false; escena.add(g);
    VIAJEROS.push({ g, veh, o, tipo, nombre: NOMBRES_V[i], tipos: [0, 1, 2, 3, 4, 5], lado: 0, vel: tipo === 'moto' ? 8.5 : 2, velA: 0, activo: false, etiqueta, vende: 'cafe', compra: 'panela', a: '' });
  }
  semilla = s0;
}
// al aparecer, cada viajero lleva algo de un pueblo a otro (de las caravanas de la economía, o algo que se produce en la zona)
function cargarViajero(v) {
  const car = ECO.estado.caravanas.filter(c => !c.v && ITEMS[c.item]), c = car.length ? car[Math.floor(Math.random() * car.length)] : null, L = ECO.lugares;
  v.a = c ? c.a : L[Math.floor(Math.random() * L.length)].nombre;
  v.vende = c ? c.item : ECO.BIENES[Math.floor(Math.random() * ECO.BIENES.length)];
  const nec = (ECO.ficha(v.a).nec || []).filter(id => id !== v.vende && ITEMS[id]); v.compra = nec.length ? nec[Math.floor(Math.random() * nec.length)] : v.vende === 'cafe' ? 'panela' : 'cafe';
  ponerTexto(v.etiqueta, `${v.nombre} · vende ${ITEMS[v.vende].i} ${ITEMS[v.vende].n} · va a ${v.a}`, .75);
}
function pasoViajeros(dt, nuevo, yo, aPie) {
  const cp = camara.position;
  for (const v of VIAJEROS) {
    if (!v.activo || Math.hypot(v.g.position.x - yo.x, v.g.position.z - yo.z) > 420) { v.g.visible = false; v.activo = false;
      if (nuevo && aparecer(v, 80, 320)) { v.lado = Math.max(.6, ANCHO_VIA(v.v) / 2 - (v.tipo === 'moto' ? 1.2 : .8)); v.velA = v.vel; cargarViajero(v); } else continue; }
    const d = Math.hypot(J.pos.x - v.g.position.x, J.pos.z - v.g.position.z), para = aPie && d < 4.5; // se detiene para atenderte
    v.velA = lerp(v.velA, para ? 0 : v.vel, 1 - Math.exp(-dt * (para ? 4 : 1.2))); avanzar(v, v.velA * dt);
    const fr = carril(v, .9), at = carril(v, -.9), g = v.g;
    g.position.set((fr.x + at.x) / 2, (fr.y + at.y) / 2, (fr.z + at.z) / 2); g.rotation.y = para ? g.rotation.y : Math.atan2(fr.x - at.x, fr.z - at.z); g.rotation.x = -Math.atan2(fr.y - at.y, 1.8);
    const dc = (g.position.x - cp.x) ** 2 + (g.position.z - cp.z) ** 2; g.visible = dc < 300 * 300; v.etiqueta.visible = dc > 6 * 6 && dc < 40 * 40;
    if (v.tipo === 'burro') v.veh.position.y = Math.abs(Math.sin(tiempo * 4.5 + v.vel)) * .07 * Math.min(1, v.velA / (v.vel || 1));
    else { const u = v.veh.userData; u.trasera.rotation.x += v.velA * dt / (.35 * u.escala); u.delantera.rotation.x += v.velA * dt / (.37 * u.escala); }
    if (para && d < 4.5) v.o.rotation.y = (v.tipo === 'burro' ? Math.PI / 2 : 0) + clamp(angDif(Math.atan2(J.pos.x - g.position.x, J.pos.z - g.position.z), g.rotation.y), -.6, .6) * .5; // te mira
  }
}
// qué carga lleva cada camión que ves: los de la economía de los pueblos
function textoCarga(k, tipo) { // cada camión que ves lleva la carga de uno de la economía, del mismo tipo
  const lista = ECO.estado.caravanas.filter(c => c.v === tipo), n = CAMIONES.slice(0, k).filter(o => o.tipo === tipo).length, c = lista[n];
  if (!c) return (tipo === 'trailer' ? 'Tráiler' : 'Camión') + (k % 2 ? ' · vacío, de regreso' : ' · buscando carga');
  return `${ITEMS[c.item].i} ${nombreBien(c.item, c.q)} · ${c.de} → ${c.a}`;
}
let tTrafico = 0;
function trafico(dt) {
  const cp = camara.position, yo = E.modo === 'avion' ? avion.position : J.pos, aPie = E.modo === 'pie' && !J.moto && !J.carro;
  tTrafico += dt; const nuevo = tTrafico > .5; if (nuevo) tTrafico = 0; // aparecer cada medio segundo como mucho
  for (const a of CAMINANTES) {
    if (!a.activo || Math.hypot(a.o.position.x - yo.x, a.o.position.z - yo.z) > 380) { a.o.visible = false; a.activo = false; if (nuevo && aparecer(a, 60, 300)) { a.lado = ANCHO_VIA(a.v) / 2 - .5; } else continue; }
    const cerca = Math.hypot(J.pos.x - a.o.position.x, J.pos.z - a.o.position.z);
    if (a.pausa > 0) { a.pausa -= dt; a.o.lookAt(J.pos.x, a.o.position.y, J.pos.z); animarPasos(a.o, 0, 0); a.o.visible = true; continue; }
    if (!(aPie && cerca < 2.4)) avanzar(a, a.vel * dt);
    const p = carril(a); a.o.position.set(p.x, p.y, p.z); a.o.rotation.y = Math.atan2(p.fx, p.fz);
    const dc = (p.x - cp.x) ** 2 + (p.z - cp.z) ** 2; a.o.visible = dc < 300 * 300; if (dc < 70 * 70) animarPasos(a.o, tiempo * 1.1 + a.vel * 7, 1);
  }
  pasoViajeros(dt, nuevo, yo, aPie);
  CAMIONES.forEach((c, k) => {
    if (!c.activo || Math.hypot(c.g.position.x - yo.x, c.g.position.z - yo.z) > 750) { c.g.visible = false; if (c.remolque) c.remolque.visible = false; c.activo = false; if (nuevo && aparecer(c, 220, 600)) { c.vel = c.velMax * .7; c.texto = ''; } else return; }
    // frena si estás adelante en su carril
    const p0 = carril(c), dx = J.pos.x - p0.x, dz = J.pos.z - p0.z, adel = dx * p0.fx + dz * p0.fz, lat = Math.abs(dx * p0.fz - dz * p0.fx);
    const obst = E.modo === 'pie' && adel > 0 && adel < 16 && lat < 3.2, cuesta = clamp((carril(c, 6).y - p0.y) / 6, -.3, .3);
    c.vel = lerp(c.vel, obst ? 0 : c.velMax * (1 - Math.max(0, cuesta) * 1.6), 1 - Math.exp(-dt * (obst ? 4 : .8)));
    avanzar(c, c.vel * dt);
    const fr = carril(c, 2.2), at = carril(c, -3.2), g = c.g; // dos puntos del carril: la cabina sigue la curva y la pendiente
    g.position.set((fr.x + at.x) / 2, (fr.y + at.y) / 2, (fr.z + at.z) / 2); g.rotation.y = Math.atan2(fr.x - at.x, fr.z - at.z); g.rotation.x = -Math.atan2(fr.y - at.y, 5.4);
    const dc = (g.position.x - cp.x) ** 2 + (g.position.z - cp.z) ** 2; g.visible = dc < 550 * 550;
    if (c.remolque) { const r1 = carril(c, -2.4), r2 = carril(c, -12.4), R = c.remolque; R.position.set(r1.x, r1.y, r1.z); R.rotation.order = 'YXZ'; R.rotation.y = Math.atan2(r1.x - r2.x, r1.z - r2.z); R.rotation.x = -Math.atan2(r1.y - r2.y, 10); R.visible = g.visible; }
    // empuja al jugador si se le cruza (no lo atraviesa)
    if (aPie && Math.hypot(J.pos.x - g.position.x, J.pos.z - g.position.z) < c.largo) {
      const ux = Math.sin(g.rotation.y), uz = Math.cos(g.rotation.y), ex = J.pos.x - g.position.x, ez = J.pos.z - g.position.z, u = ex * ux + ez * uz, w = ex * uz - ez * ux, med = c.remolque ? -5 : -1.4, mitadL = c.remolque ? 9 : 4.6;
      if (Math.abs(u - med) < mitadL && Math.abs(w) < 1.6) { const sal = (w >= 0 ? 1.6 : -1.6) - w; J.pos.x += uz * sal; J.pos.z -= ux * sal; }
    }
    const t = textoCarga(k, c.tipo); if (t !== c.texto) { c.texto = t; ponerTexto(c.etiqueta, t); }
    c.etiqueta.visible = dc < 45 * 45;
  });
}
// lo que cuenta la gente que camina: chismes de precios y de la carretera
function charlaCaminante(a) {
  a.pausa = 4; const rk = ECO.ranking(), p = rk[Math.floor(Math.random() * rk.length)], id = p.nec[Math.floor(Math.random() * p.nec.length)];
  const camion = ECO.estado.caravanas.find(c => c.v);
  const frases = [
    id ? `Dicen que en ${p.nombre} anda escaso ${ITEMS[id].n.toLowerCase().replace(' (6)', '')}: ahí lo pagan bien.` : null,
    camion ? `Ahorita pasó ${camion.v === 'trailer' ? 'un tráiler' : 'un camión'} de ${camion.de} cargado con ${nombreBien(camion.item, camion.q)} rumbo a ${camion.a}.` : null,
    `${rk[0].nombre} está cada vez más ${rk[0].nivel === 'Rico' ? 'rico' : 'próspero'}, con tanto comercio.`,
    LINEAS[Math.floor(Math.random() * LINEAS.length)],
  ].filter(Boolean);
  aviso(`${a.nombre}: «${frases[Math.floor(Math.random() * frases.length)]}»`, 5200); $('#aviso').dataset.fijo = '1'; setTimeout(() => delete $('#aviso').dataset.fijo, 5200);
}
/* ───────────── fauna silvestre de Huancabamba ─────────────
   Aparecen en el monte cerca de ti (lejos de los pueblos y de los caminos) y se escapan si te acercas a pie.
   La primera vez que ves cada uno queda anotado como logro. */
const SILV_INFO = {
  venado: ['Venado de cola blanca', 'Cuando huye levanta su cola blanca como bandera.', 9, 0],
  zorro: ['Zorro andino', 'El atoq caza ratones y cuyes silvestres en las lomas.', 6.5, 0],
  oso: ['Oso de anteojos', 'El único oso de Sudamérica: vive en los bosques de neblina y come achupallas y frutos.', 3.6, 1300],
  tapir: ['Tapir de montaña', 'El pinchaque: casi solo queda en los páramos de Huancabamba y del sur de Ecuador.', 4, 1700],
};
const SILVESTRES = [];
{
  const s0 = semilla; semilla = 40404;
  for (const tipo of BAJA ? ['venado', 'zorro', 'oso', 'tapir'] : ['venado', 'venado', 'zorro', 'oso', 'tapir', 'zorro', 'venado']) {
    const a = animal(tipo), et = new THREE.Sprite(new THREE.SpriteMaterial({ map: cartel(SILV_INFO[tipo][0], 512, 96, 'rgba(10,10,10,0.6)'), depthTest: false }));
    et.scale.set(2.8, .52, 1); et.position.y = a.alto + .5; et.visible = false; a.g.add(et); a.g.visible = false; escena.add(a.g);
    SILVESTRES.push({ ...a, etiqueta: et, activo: false, dest: new THREE.Vector3(), huye: 0, espera: 0, fase: 0 });
  }
  semilla = s0;
}
const enAgua = (x, z) => PROF[Math.round((z + MITAD) / CELDA) * N + Math.round((x + MITAD) / CELDA)] > -1.5;
function ponerSilvestre(a, yo) {
  const an = Math.random() * 6.28, r = 70 + Math.random() * 110, x = yo.x + Math.sin(an) * r, z = yo.z + Math.cos(an) * r;
  if (Math.abs(x) > MITAD - 200 || Math.abs(z) > MITAD - 200 || altura(x, z) < SILV_INFO[a.tipo][3] || pendiente(x, z) > .55 || enAgua(x, z) || enCamino(x, z) > .02) return;
  if (Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 320 || CASERIOS.some(c => Math.hypot(x - c.x, z - c.z) < (c.r || 60) + 90) || Math.hypot(x - PISTA.x, z - PISTA.z) < 220) return;
  a.g.position.set(x, altura(x, z), z); a.dest.set(x, 0, z); a.g.rotation.y = an; a.activo = true; a.huye = 0; a.espera = Math.random() * 4;
}
function silvestres(dt) {
  const yo = E.modo === 'avion' ? avion.position : J.pos, aPie = E.modo === 'pie', cp = camara.position;
  for (const a of SILVESTRES) {
    const g = a.g;
    if (!a.activo || Math.hypot(g.position.x - yo.x, g.position.z - yo.z) > 340) { g.visible = false; a.activo = false; a.reintento = (a.reintento ?? Math.random()) - dt; if (a.reintento < 0) { a.reintento = 2 + Math.random() * 3; for (let k = 0; k < 4 && !a.activo; k++) ponerSilvestre(a, yo); } if (!a.activo) continue; }
    const dx = g.position.x - J.pos.x, dz = g.position.z - J.pos.z, dj = Math.hypot(dx, dz) || 1;
    if (aPie && dj < (a.tipo === 'oso' ? 12 : 22) && a.huye <= 0) { a.huye = 5; a.dest.set(g.position.x + dx / dj * 45, 0, g.position.z + dz / dj * 45); }
    a.huye -= dt;
    const d = Math.hypot(a.dest.x - g.position.x, a.dest.z - g.position.z), anda = d > .8, vel = a.huye > 0 ? SILV_INFO[a.tipo][2] : .8;
    if (!anda) { a.espera -= dt; if (a.espera < 0) { const an = Math.random() * 6.28; a.dest.set(g.position.x + Math.sin(an) * 18, 0, g.position.z + Math.cos(an) * 18); a.espera = 3 + Math.random() * 9; } }
    else { const nx = g.position.x + (a.dest.x - g.position.x) / d * vel * dt, nz = g.position.z + (a.dest.z - g.position.z) / d * vel * dt;
      if (enAgua(nx, nz) || pendiente(nx, nz) > .75) a.dest.copy(g.position); else { g.position.x = nx; g.position.z = nz; }
      const ry = Math.atan2(a.dest.x - g.position.x, a.dest.z - g.position.z) - Math.PI / 2; g.rotation.y += Math.atan2(Math.sin(ry - g.rotation.y), Math.cos(ry - g.rotation.y)) * Math.min(1, dt * 5); }
    g.position.y = altura(g.position.x, g.position.z);
    const dc = Math.hypot(g.position.x - cp.x, g.position.z - cp.z); g.visible = dc < 220; if (!g.visible) continue;
    const P4 = g.userData.patas; if (P4) { a.fase += anda ? dt * vel * 3.2 : 0; const sw = anda ? Math.sin(a.fase) * (a.huye > 0 ? .7 : .4) : 0; P4[0].rotation.z = sw; P4[3].rotation.z = sw; P4[1].rotation.z = -sw; P4[2].rotation.z = -sw; }
    const cu = g.userData.cuello; if (cu) cu.rotation.z += ((!anda && Math.sin(tiempo * .4 + g.position.x) > .3 ? cu.userData.baja : 0) - cu.rotation.z) * Math.min(1, dt * 2);
    a.etiqueta.visible = aPie && dj < 35;
    if (dj < 45 && !E.logros['fauna_' + a.tipo]) { logro('fauna_' + a.tipo, 'Avistaste un ' + SILV_INFO[a.tipo][0].toLowerCase()); aviso(SILV_INFO[a.tipo][0] + ': ' + SILV_INFO[a.tipo][1], 6000); }
  }
}
/* humo de fogones: las casas más grandes del pueblo y la finca echan humo (una sola llamada de dibujo) */
HUMO = (() => {
  const casas = CASAS.filter(c => Math.hypot(c.x - PUEBLO.x, c.z - PUEBLO.z) < 220).sort((a, b) => b.w * b.d - a.w * a.d).slice(0, 7);
  const focos = casas.map(c => { const [x, z] = aMundo(c.x, c.z, c.rot, c.w * .3, -c.d * .2); return [x, c.piso + c.h + 1.2, z]; }), POR = 14;
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
  const o = [], sd = []; focos.forEach(f => { for (let i = 0; i < POR; i++) { o.push(...f); sd.push(i / POR + azar() * .05); } });
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(o), 3)); geo.setAttribute('iSem', new THREE.InstancedBufferAttribute(new Float32Array(sd), 1)); geo.instanceCount = sd.length;
  const U = { mapa: { value: texNube }, uT: { value: 0 }, uLuz: { value: new THREE.Color(1, 1, 1) }, ...THREE.UniformsLib.fog };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: U,
    vertexShader: `attribute vec3 iPos; attribute float iSem; uniform float uT; varying vec2 vUv; varying float vA;
#include <fog_pars_vertex>
      void main(){ vUv = uv; float t = fract(uT * .045 + iSem); vec3 p = iPos + vec3(t * t * 14. + sin(iSem * 40. + uT * .3) * 1.5, t * 30., t * t * 5.);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.); float tam = 1.6 + t * 9.; mvPosition.xy += position.xy * tam; gl_Position = projectionMatrix * mvPosition;
        vA = smoothstep(0., .08, t) * (1. - t) * .42;
#include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D mapa; uniform vec3 uLuz; varying vec2 vUv; varying float vA;
#include <fog_pars_fragment>
      void main(){ vec4 t = texture2D(mapa, vUv); gl_FragColor = vec4(uLuz * vec3(.86, .85, .83), t.a * vA);
#include <fog_fragment>
      }` });
  const malla = new THREE.Mesh(geo, m); malla.frustumCulled = false; malla.renderOrder = 3; escena.add(malla);
  return { malla, U };
})();
MONTE = crearMonte({ escena, F, NR, bioma: BIOMA, enCamino, estorba: (x, z, m) => distVia(x, z) < m * .5 || CAMINOS.sueloPuente(x, z) !== null || Math.hypot(x - FINCA.x, z - FINCA.z) < 125 || enPista(x, z) || CORRALES.some(c => Math.hypot(c.x - x, c.z - z) < Math.hypot(c.w, c.d) / 2 + m) || CASAS.some(c => Math.abs(c.x - x) < 12 && Math.abs(c.z - z) < 12) }); // peñascos, cabuyas y troncos (graficos/geometria.js)
MONTE.chocar(COLISION);
PART = crearParticulas({ renderer, escena, relieve: { tex: VEG.tAlt, N, CELDA, MITAD }, viento: VIENTO }); // polvo, salpicaduras, humo, hojas, polen y luciérnagas (graficos/particulas.js)
aplicarCalidad(NIVEL);
if (!forzada() && guardada() === 'auto') { // prueba de 3 s con la escena de inicio ya cargada
  await new Promise(r => setTimeout(r, 1200)); CAL.muestras = []; await new Promise(r => setTimeout(r, 3000));
  const r = ajustarPorPrueba(NIVEL, CAL.muestras, MOVIL); CAL.muestras = null; CAL.prueba = r; if (r.nivel !== NIVEL) aplicarCalidad(r.nivel);
}
// precompila todos los shaders (también de lo que aún está oculto) para que girar la cámara no congele el juego al aparecer algo nuevo
/* ───────────── objetos sueltos con física (mundo/fisica.js): cajones, barriles, costales, pacas, zapallos y pelotas ─────────────
   Se colocan con cuentas propias, sin la semilla del mundo, y solo donde no estorban: ni en caminos, ni en puertas, ni en la pista. */
{
  FISICA = crearFisica({ escena, baja: BAJA, sombraBaja: blobs.malla, tex: { madera: TX.madera }, normales: { madera: NR.tablas }, alGolpear: golpeObjeto,
    mundo: { altura, celda: () => CELDA, mitad: MITAD, COLISION, SUELOS, CASAS, PUENTES: CAMINOS.PUENTES, aguaEn: AGUA.aguaEn, piscina: () => PISCINA, salpicar: AGUA.salpicar },
    moviles: [ // [medio ancho, medio alto, medio largo, x, y, z] en metros
      { g: RAP.g, activo: () => true, caja: [[1.05, .55, 2.95, 0, .78, 0], [.95, .4, 1.5, 0, 1.7, -.2]] },
      ...MOTOS.map(m => ({ g: m.g, activo: () => m.g.visible, caja: [[.3, .42, .98, 0, .6, 0]] })),
      { g: avion, activo: () => !(A.rota > 0), caja: [[.68, .72, 4.6, 0, 1.65, -1.15], [6, .1, .7, 0, 1.33, .5], [1.65, .3, .5, 0, .35, 1.2]] },
      ...CAMIONES.flatMap(c => [{ g: c.g, activo: () => c.g.visible, caja: c.tipo === 'trailer' ? [[1.2, 1.2, 2.9, 0, 1.55, -.4]] : [[1.2, 1.1, 4.1, 0, 1.4, -1.2]] }, ...(c.remolque ? [{ g: c.remolque, activo: () => c.remolque.visible, caja: [[1.25, 1.7, 5.5, 0, 2.05, -5.5]] }] : [])]),
      ...VIAJEROS.map(v => ({ g: v.g, activo: () => v.g.visible, caja: [[.4, .55, .95, 0, .75, 0]] }))] });
  const libre = (x, z, r, inc) => { if (pendiente(x, z) > inc || enPista(x, z) || PISCINA?.dentro(x, z, -r - 3)) return false;
    for (let k = 0; k < 9; k++) { const a = k * .785, d = k < 8 ? r : 0, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (enCamino(px, pz) > .02 || AGUA.aguaEn(px, pz).profundidad > -.2 || CAMINOS.sueloPuente(px, pz) !== null) return false; }
    return !COLISION.some(c => enCaja(c, x, z, r + .3)) && !CASAS.some(c => Math.hypot(c.puerta[0] - x, c.puerta[1] - z) < r + 2.2 || (Math.abs(c.x - x) < c.w && Math.abs(c.z - z) < c.w && dentroDeCasa(x, z, c.piso + 1)))
      && !SUELOS.some(s => { const dx = x - s.x, dz = z - s.z; return Math.abs(dx * s.c - dz * s.s) < s.w + r && Math.abs(dx * s.s + dz * s.c) < s.d + r; }) && !TIENDAS.some(t => Math.hypot(t.pos.x - x, t.pos.z - z) < r + 2.5) && !MERCADOS.some(m => Math.hypot(m.pos.x - x, m.pos.z - z) < r + 1.6)
      && !FISICA.OBJ.some(o => Math.hypot(o.x - x, o.z - z) < r + 1.2) && !MOTOS.some(m => Math.hypot(m.g.position.x - x, m.g.position.z - z) < r + 1.8); };
  const cerca = (x, z, r, inc = .1, max = 26) => { for (let d = 0; d <= max; d += 1.5) for (let k = 0, n = d ? 10 : 1; k < n; k++) { const a = k / n * 6.283 + d, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (libre(px, pz, r, inc)) return [px, pz]; } return null; };
  const piramide = (tipo, base, paso, alto, y0, tumbado) => { const l = []; for (let f = 0; f < base; f++) for (let k = 0; k < base - f; k++) l.push([tipo, (k - (base - f - 1) / 2) * paso, y0 + f * alto, 0, 0, tumbado]); return l; };
  const poner = (x, z, r, rot, piezas, inc) => { const p = cerca(x, z, r, inc) || cerca(x, z, r, inc * 1.7, 40); if (!p) return; FISICA.grupo(p[0], p[1], rot, piezas); EXCL.push({ x: p[0], z: p[1], w: r + .4, d: r + .4, c: 1, s: 0 }); };
  // en tu finca: una pelota en el camino de la entrada y pilas para derribar
  { const rot = -PISTA.ang, F = (u, v, r, piezas, inc = .1, giro = 0) => poner(...enFinca(u, v), r, rot + giro, piezas, inc), [px, pz] = enFinca(1.1, -56); FISICA.grupo(px, pz, 0, [['pelota', 0, .19, 0]]);
    F(-10, -16, 1.7, piramide('cajon', 5, .64, .605, .3));
    F(11, -15, 1.6, [0, 1, 2, 3].flatMap(f => Array.from({ length: f + 1 }, (_, k) => ['barril', (k - f / 2) * .78, .45, f * .7 - 1])));
    F(-34, 5, 1.6, [...piramide('paca', 3, 1.03, .485, .24), ['paca', .1, .24, 1.1, .4]]);
    F(-27, 7, 1.5, [['zapallo', 0, .23, 0], ['zapallo', .52, .23, .1], ['zapallo', .24, .23, .5], ['zapallo', -.3, .23, .52], ['zapallo', -.5, .23, 0], ['zapallo', .05, .6, .25]]);
    F(17, 24, 1.3, [['costal', 0, .15, 0], ['costal', 0, .15, .6], ['costal', 0, .455, .3], ['costal', 1, .15, .2, .3], ['cajon', -1, .3, .2, .2]]);
    F(24, -20, 1.6, piramide('barril', 4, .605, .525, .3, true)); }
  // junto al mercado de cada pueblo: la mercadería de los comerciantes
  MERCADOS.forEach((m, i) => { const g = i * 2.4, L = [
    [['cajon', -.35, .3, 0], ['cajon', .32, .3, .05, .1], ['cajon', 0, .905, 0, .3], ['barril', 1.05, .45, -.1], ['costal', -.2, .15, .85, .1], ['costal', -.15, .455, .82, -.1], ['zapallo', .8, .23, .8], ['zapallo', 1.25, .23, .65]],
    [['barril', -.4, .45, 0], ['barril', .3, .45, .1], ['cajon', 1.05, .3, 0, .15], ['cajon', 1.05, .905, .02, .5], ['costal', -.3, .15, .85], ['costal', .7, .15, .8, .2], ['zapallo', -1, .23, .3]],
    [['costal', -.5, .15, 0], ['costal', .5, .15, .04], ['costal', 0, .455, .02], ['cajon', -.4, .3, .8, .2], ['cajon', .35, .3, .85], ['cajon', 0, .905, .82, .1], ['paca', 1.4, .24, .4, 1.4], ['zapallo', -1.1, .23, .5]]][i % 3];
    poner(m.pos.x + Math.sin(g) * 5, m.pos.z + Math.cos(g) * 5, 1.6, g, L, .22); });
  // una pelota en la plaza de El Papayo y en los caseríos grandes
  for (const [x, z] of [[PUEBLO.x + 9, PUEBLO.z + 12], ...CASERIOS.filter(c => c.tipo === 'village').map(c => [c.x + 11, c.z + 9])]) { const p = cerca(x, z, .6, .2); if (p) FISICA.grupo(p[0], p[1], 0, [['pelota', 0, .19, 0]]); }
  renovarExclusiones(camara.position, 1); FISICA.armar(); FISICA.sombras(BAJA);
}
// golpe seco, con el timbre de cada material (sintetizado, sin archivos), y su polvito
function golpeObjeto(o, dv) {
  const f = clamp((dv - 1.2) / 9, 0, 1), d = Math.hypot(o.x - camara.position.x, o.y - camara.position.y, o.z - camara.position.z); if (d > 70) return;
  if (dv > 3.2 && PART && !o.mojado) { const costal = o.tipo === 'costal' || o.tipo === 'paca'; PART.emitir({ tipo: TIPO.polvo, n: (BAJA ? 3 : 7) + f * 8, pos: new THREE.Vector3(o.x, o.y - .1, o.z), vel: new THREE.Vector3(o.vx * .08, .2, o.vz * .08), radio: .3, dispersa: .9 + f, tam: costal ? .5 : .32, sube: .5 }); }
  if (!AU || document.hidden || AGUA_EST.bajo) return; const [hz, cae, ruido] = o.T.tono, ac = AU.ac, clave = 'gol' + o.tipo;
  if (!AU[clave]) { const n = Math.floor(ac.sampleRate * .3), b = AU[clave] = ac.createBuffer(1, n, ac.sampleRate), q = b.getChannelData(0); let lp = 0; for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * .35; q[i] = (Math.sin(6.283 * hz * t * (1 - t * .5)) * (1 - ruido) + Math.sin(6.283 * hz * 2.7 * t) * .3 * (1 - ruido) + lp * ruido * 2) * Math.exp(-t * cae) * Math.min(1, t * 900); } }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = AU[clave]; s.playbackRate.value = .88 + Math.random() * .26; g.gain.value = (.12 + f * .75) * (1 - d / 70) ** 2; s.connect(g).connect(AU.maestro); s.start();
}
const VEH = { masa: 1, v: 0, dir: [0, 0], radio: 3, x: 0, y: 0, z: 0, frenar(dv) { const o = VEH.o; if (o === A) A.vel = Math.max(0, A.vel - dv); else o.v -= Math.sign(o.v) * Math.min(Math.abs(o.v), dv); } }, YO_F = { pos: J.pos, vel: J.vel, pie: false, veh: null };
function pasoFisica(dt) { // los pesos: camioneta 2 500 kg, moto con jinete 190 kg, avioneta 1 100 kg
  if (!FISICA?.listo) return; const vuela = E.modo === 'avion', r = J.carro, m = J.moto, foco = vuela ? avion.position : J.pos; YO_F.veh = null; YO_F.pie = !vuela && !r && !m && (J.agua === 'tierra' || J.agua === 'vadeo');
  if (vuela || r || m) { const o = vuela ? A : r || m, v = vuela ? A.vel : o.v, s = Math.sign(v) || 1; if (vuela) { VEH.dir[0] = fwd.x; VEH.dir[1] = fwd.z; } else { VEH.dir[0] = Math.sin(o.yaw) * s; VEH.dir[1] = Math.cos(o.yaw) * s; }
    VEH.o = o; VEH.v = v; VEH.masa = vuela ? 1100 : r ? 2500 : 190; VEH.radio = vuela ? 7 : r ? 5 : 2.6; VEH.x = foco.x; VEH.y = foco.y; VEH.z = foco.z; YO_F.veh = VEH; }
  FISICA.paso(dt, foco, YO_F, camara.position);
}
{ const ocultos = []; escena.traverse(o => { if (!o.visible) { ocultos.push(o); o.visible = true; } });
  const ant = luzCasa.intensity; luzCasa.intensity = 1;
  try { await (renderer.compileAsync ? Promise.race([renderer.compileAsync(escena, camara), new Promise(r => setTimeout(r, 8000))]) : renderer.compile(escena, camara)); } catch {}
  for (const o of ocultos) o.visible = false; luzCasa.intensity = ant; }
// si el celular libera la memoria gráfica (otra app, poca memoria), se guarda la partida y se recarga en vez de quedar la pantalla congelada
lienzoEl.addEventListener('webglcontextlost', e => { e.preventDefault(); guardarAhora(); aviso('Recuperando gráficos…'); });
lienzoEl.addEventListener('webglcontextrestored', () => location.reload());
FISICA.cargar(); // el motor de física se descarga aparte, sin demorar la entrada
const btn = $('#despegar'); btn.disabled = false; btn.textContent = LLEGADA ? 'Seguir el viaje' : GUARDADO ? 'Continuar partida' : 'Jugar';
if (GUARDADO) { // al abrir: "Continuar partida" o "Nueva partida"
  const info = $('#continuar-info'), lugar = GUARDADO.lugar || lugarActual(); info.textContent = LLEGADA ? 'Entrando a ' + TERRITORIO : (lugar ? (lugar === 'tu finca' || lugar === 'la pista' || lugar === 'la cumbre' ? 'En ' : 'Cerca de ') + lugar + ' · ' : '') + fmt(E.dinero); info.hidden = false;
  $('#nueva-partida').hidden = false;
  $('#nueva-partida').addEventListener('click', () => dialogo({ etiqueta: 'Nueva partida', titulo: '¿Empezar de cero?', texto: 'Se borrará tu partida de este mundo: tu plata, tu alforja, los encargos cumplidos y dónde te quedaste. Tu nombre, tus ajustes y tus otros mundos se mantienen.',
    botones: [{ txt: 'Sí, empezar de nuevo', clase: 'boton-oro', fn: () => { nuevaPartida(); empezar(); } }, { txt: 'Cancelar', clase: 'boton-sec' }] }));
}
function nuevaPartida() {
  borrarPartida(); for (const k of Object.keys(E)) delete E[k]; Object.assign(E, estadoInicial(), { mundo: 4 }); LLEGADA = null; ECO.usar(E); TY.usar(E, {}); H3D?.actualizar();
  VEHICULO = null; FISICA?.alInicio(); avionEnPista(); ponerEnFinca(); pintarEncargos(); actualizarHUD(); cielos(); $('#continuar-info').hidden = true; $('#nueva-partida').hidden = true;
}
/* «Jugar con amigos»: crear sala o entrar con un código */
function mostrarModo() { // «Jugar con amigos»: crear sala o entrar con un código
  $('#inicio').classList.add('en-modo'); modoEl.hidden = false; setTimeout(() => $('#modo-crear').focus({ preventScroll: true }), 30);
}
function ocultarModo() { $('#inicio').classList.remove('en-modo'); modoEl.hidden = true; setTimeout(() => btn.focus({ preventScroll: true }), 30); }
function pintarModoRed() { // sin internet (o sin el módulo de red) no se puede jugar con amigos
  const sin = navigator.onLine === false, b = $('#btn-amigos'); b.disabled = $('#mn-amigos').disabled = sin || !MP; b.textContent = sin ? 'Amigos: sin internet' : 'Jugar con amigos';
}
pintarModoRed();
addEventListener('online', pintarModoRed); addEventListener('offline', pintarModoRed);
btn.addEventListener('click', () => empezar()); // un toque y ya estás jugando
$('#btn-amigos').addEventListener('click', mostrarModo);
$('#mapa-lugar').textContent = GENERADO ? `${MUNDO.nombre} · ${TERRITORIO}` : 'Lalaquiz · Huancabamba';
$('#modo-crear').addEventListener('click', () => MP?.crear());
$('#modo-unirse').addEventListener('click', () => MP?.unirseConCodigo());
$('#modo-volver').addEventListener('click', ocultarModo);
addEventListener('keydown', e => { if (e.key === 'Escape' && !modoEl.hidden && !document.querySelector('.mp-fondo')) ocultarModo(); });
async function empezar() {
  if (jugando) return;
  if (TACTIL && OPC.mando === 'inclinar' && !INCL.g) pedirInclinacion();
  audio(); $('#inicio').classList.add('fuera'); setTimeout(() => $('#inicio').hidden = true, 1200);
  $('#hud').hidden = false; $('#teclas').hidden = TACTIL; document.body.classList.toggle('pc', !TACTIL);
  if (!TACTIL) { clearTimeout(tTeclas); tTeclas = setTimeout(() => $('#teclas').hidden = true, 12000); } /* la ayuda de teclas se ve al empezar y luego se esconde (H la muestra) */ if (TACTIL) { $('#tactil').hidden = false; // pantalla completa y horizontal sin bloquear el arranque si el teléfono no responde
    Promise.resolve().then(() => document.documentElement.requestFullscreen?.()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }
  if (E.modo === 'avion') { const v = A.vel, ac = A.acel, aire = !A.enSuelo; subir(); if (aire) { A.vel = v; A.acel = ac; } } else bajar_sin_mover();
  jugando = true; armarAtras(); terminarLlegada(); ultimo = performance.now();
  if (!Object.keys(E.encargos).length) setTimeout(() => toast('Bienvenido a ' + TERRITORIO, 'Despega, vuela y aterriza en ' + NOMBRE_PUEBLO), 900);
  else if (TY_OFF?.res?.length) { setTimeout(() => toast('Mientras no estabas', TY_OFF.res.map(q => `+${q.kg} kg en ${q.nombre}`).join(' · ')), 1500); TY_OFF = null; }
}
/* ───────────── multijugador (todo el código de red está en multiplayer.js) ───────────── */
const eRed = new THREE.Euler();
function estadoRed() { // [x, y, z, rumbo, cabeceo, alabeo, modo]
  if (E.modo === 'avion') { eRed.setFromQuaternion(avion.quaternion, 'YXZ'); return [avion.position.x, avion.position.y, avion.position.z, eRed.y, eRed.x, eRed.z, 'avion']; }
  return [J.pos.x, J.pos.y, J.pos.z, J.yaw, 0, 0, J.agua === 'nado' || J.agua === 'buceo' ? 'nado' : 'pie'];
}
function irA(x, y, z) { // aparecer junto a un amigo
  if (E.modo !== 'pie') return 'Primero aterriza y baja de la avioneta';
  if (J.moto || J.carro || J.burro) return 'Primero bájate del vehículo';
  const nx = x + 1.5, nz = z + 1.2; J.pos.set(nx, Math.max(y, altura(nx, nz)), nz); J.vel.set(0, 0, 0); return null;
}
import('./multiplayer.js').then(m => { MP = m.iniciarMultijugador({ THREE, escena, crearAmigo: color => { const g = crearDuende(DUENDE_MALLAS, { detalle: BAJA ? 0 : 1, baja: BAJA, sombra: !BAJA, color }); return { g, anim: animarDuende(g) }; }, estado: estadoRed, irA, aviso, mundo: { codigo: codigoMundo, leer: leerCodigoMundo }, entrar: () => empezar(), enJuego: () => jugando, guardar: () => { guardarAhora(); return jugando; } }); pintarModoRed(); }).catch(e => console.warn('Multijugador no disponible', e));
function bajar_sin_mover() { E.modo = 'pie'; jugador.visible = true; $('#vuelo').hidden = true; $('#tactil').classList.remove('en-aire'); $('#teclas').classList.remove('en-aire'); }
// gancho de pruebas automáticas
window.__juego = { get FISICA() { return FISICA; }, pasoFisica, conversar, tratoParejo, arrieroComo, ITEMS, LUGAR_TIENDA, TINTA, usarTinta, REFLEJO, PIELES, TY, get H3D() { return H3D; }, abrirHacienda, pintarHacienda, pintarCatastro, renderer, RIBERAS, llevarTigre, soltarTigre, subirAvion: () => subir(), avion, jugador, montar, ponerSilvestre, SILV_INFO, SILVESTRES, FAUNA, AVES, NPCS, persona, animal, bajar, CAMINANTES, CAMIONES, VIAJEROS, cargarViajero, enVia, cercano, VIAS, ECO, MERCADOS, CARAVANAS_G, capacidad, pesoCarga, abrirMercado, THREE, jugador, RAP, pasoCarro, montarCarro, bajarCarro, sacarVehiculo, TIGRE, sacarMoto, pasoTigre, MOTOS, pasoMoto, montarMoto, bajarMoto, enCamino, distVia, get PISCINA() { return PISCINA; }, enFinca, SUELOS, MOTOS_FINCA, COLISION, CAMINOS, CASAS, CORRALES, FAUNA, sueloEn, get CASA_ACTUAL() { return CASA_ACTUAL; }, luzCasa, VISTA, JOY, OPC, INCL, cielos, HALO, CASERIOS, CLIMA, NEVADA, NIEVE, get RELIEVE() { return RELIEVE; }, TERRENO, lunaDir, ATMOS, NUBES3D, PBR, get PART() { return PART; }, get MONTE() { return MONTE; }, MOJADO, solDir, FUSION, CAL, aplicarCalidad, get NIVEL() { return NIVEL; }, GENERADO, MUNDO, TERRITORIO, PISTAS, HACIENDAS, aparecerEn, avionEnPista, cruzar, get LLEGADA() { return LLEGADA; }, empezar, guardarAhora, POST, CUMBRE, get VEG() { return VEG; }, AGUA, PECES, LAGUNAS, BIOMA, renderer, escena, camara, FINCA, SIEMBRAS, E, A, J, avion, fwd, T, pasoAvion, pasoJugador, camAng, cercano, get AGUA_EST() { return AGUA_EST; }, BOT, conversar, tecla, get jugando() { return jugando; }, set jugando(v) { jugando = v; }, altura, PUEBLO, PISTA, CUMBRE, TIENDAS, NPCS };
