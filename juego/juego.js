// Limphoria: Vuelo de Origen — mundo abierto en el navegador sobre el relieve real de Lalaquiz (Huancabamba, Piura).
// Three.js puro, sin paso de compilación. 1 unidad = 1 metro.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { TABLA, NIVELES, forzada, guardada, guardar as guardarCalidad, perfilDispositivo, ajustarPorPrueba } from './core/calidad.js';
import { crearVegetacion, NIEBLA, GLSL_NIEBLA_PARS, GLSL_NIEBLA, LUZ } from './mundo/vegetacion.js';
import { crearBioma } from './mundo/bioma.js';
import { crearAgua } from './mundo/agua.js';
import { crearCaminos, mascaraCaminos } from './mundo/caminos.js';
import { crearPeces } from './fauna/peces.js';

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TACTIL = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const MOVIL = TACTIL && Math.min(screen.width, screen.height) < 900;
const DISP = perfilDispositivo();
let NIVEL = forzada() || (guardada() !== 'auto' ? guardada() : DISP.nivel), Q = TABLA[NIVEL];
let BAJA = NIVEL === 'baja';
let semilla = 20260512; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);

/* ───────────── terreno real ───────────── */
const META = await (await fetch('terreno/heightmap.json')).json();
let N = META.celdas, CELDA = META.metro_por_celda; const MITAD = META.tamano_m / 2;
let ALT = new Float32Array(N * N), RIO = new Float32Array(N * N);
{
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
/* la finca Limphoria: en una cumbre que toca las nubes (el sitio alto más parejo del territorio, lejos de los bordes) */
const FINCA = (() => {
  let mejor = null;
  for (let x = -MITAD + 1400; x <= MITAD - 1400; x += 50) for (let z = -MITAD + 1400; z <= MITAD - 1400; z += 50) {
    const h = altura(x, z); if (h < 2150 || h > 2560) continue;
    let mn = h, mx = h, suma = h, n = 1;
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; for (const r of [70, 140, 210]) { const v = altura(x + Math.cos(a) * r, z + Math.sin(a) * r); mn = Math.min(mn, v); mx = Math.max(mx, v); suma += v; n++; } }
    const nota = (mx - mn) - (h - 2150) * .35; // parejo y alto
    if (!mejor || nota < mejor.nota) mejor = { x, z, y: suma / n, nota };
  }
  if (!mejor) mejor = { x: 0, z: 0, y: altura(0, 0) };
  // la casa mira hacia donde el terreno baja (la vista sobre el mar de nubes)
  let ang = 0, bajo = 1e9; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, v = altura(mejor.x + Math.cos(a) * 500, mejor.z + Math.sin(a) * 500); if (v < bajo) { bajo = v; ang = a; } }
  return { x: mejor.x, z: mejor.z, y: mejor.y + 1.5, k: 1, rot: Math.atan2(Math.cos(ang), Math.sin(ang)) - Math.PI / 2 };
})();
/* punto de partida: un claro natural en una zona montañosa (sin pista), lejos de la finca y del pueblo; la avioneta espera ahí */
const PISTA = (() => {
  let mejor = null;
  for (let x = -MITAD + 1500; x <= MITAD - 1500; x += 70) for (let z = -MITAD + 1500; z <= MITAD - 1500; z += 70) {
    const h = altura(x, z); if (h < 1600 || h > 2150 || Math.hypot(x - FINCA.x, z - FINCA.z) < 2500 || Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 1300) continue;
    for (let k = 0; k < 8; k++) { const ang = k / 8 * Math.PI, c = Math.cos(ang), s = Math.sin(ang); let mn = 1e9, mx = -1e9, suma = 0, n = 0;
      for (let u = -130; u <= 130; u += 26) for (const v of [-30, 0, 30]) { const y = altura(x + c * u - s * v, z + s * u + c * v); mn = Math.min(mn, y); mx = Math.max(mx, y); suma += y; n++; }
      const nota = (mx - mn) - (h - 1600) * .02; if (!mejor || nota < mejor.nota) mejor = { x, z, y: suma / n, ang, nota }; }
  }
  if (!mejor) mejor = { x: PUEBLO.x + 600, z: PUEBLO.z, y: altura(PUEBLO.x + 600, PUEBLO.z), ang: 0 };
  return { x: mejor.x, z: mejor.z, y: mejor.y, ang: mejor.ang, largo: 260, ancho: 26 };
})();
const mascaraFinca = (x, z) => clamp(1 - (Math.hypot(x - FINCA.x, z - FINCA.z) - 150) / 220, 0, 1); // meseta de la finca en la cumbre
/* ruido de valor (para microrelieve y texturas) */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v); };
const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.07, y * 2.07) * .28 + vnoise(x * 4.3, y * 4.3) * .17 - .5;
const mascaraPista = (x, z) => { const dx = x - PISTA.x, dz = z - PISTA.z, c = Math.cos(PISTA.ang), s = Math.sin(PISTA.ang), u = dx * c + dz * s, v = -dx * s + dz * c; return clamp(1 - (Math.abs(u) - PISTA.largo / 2 - 40) / 90, 0, 1) * clamp(1 - (Math.abs(v) - 70) / 60, 0, 1); };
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
    A2[i] = lerp(bic(ALT, fr, fc) + fbm(x / 80, z / 80) * 12 * (1 - Math.max(plano, mf)) * (1 - R2[i] * .8), FINCA.y, mf2); if (mf > .9) R2[i] = 0;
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
    for (let i = 0; i < N * N; i++) { const d = DIST[i]; if (d > 1e8) continue; const y = NY[i], half = NH[i], dep = ND[i], nucleo = half + CELDA * .7, orilla = CELDA * 1.3 + half * .9 + 10;
      if (d <= nucleo) { const tt = d / Math.max(half, CELDA * .5); ALT[i] = Math.min(ALT[i], y - .35 - dep * Math.max(0, 1 - tt * tt)); LECHO[i] = Math.max(LECHO[i], d < half + CELDA * .35 ? 1 : .55); if (d < half + CELDA * .5) NIVEL_AGUA[i] = Math.max(NIVEL_AGUA[i], y); }
      else if (d < nucleo + orilla) { const s2 = (d - nucleo) / orilla, s = s2 * s2 * (3 - 2 * s2); ALT[i] = Math.min(ALT[i], lerp(y + .1 + (d - nucleo) * .35, ALT[i], s)); LECHO[i] = Math.max(LECHO[i], Math.max(0, .45 - s * 1.5)); } }
    DIST_RIO = DIST;
  }
  // lagunas: busca una hondonada suave (pendiente baja) en cada rango de altura
  const buscar = (hMin, hMax, cx, cz, rMax) => { let best = null; for (let k = 0; k < 4000; k++) { const a = hash(k, 3) * 6.283, r = Math.sqrt(hash(k, 7)) * rMax, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Math.abs(x) > MITAD - 600 || Math.abs(z) > MITAD - 600) continue; const h = altura(x, z); if (h < hMin || h > hMax || (DIST_RIO && DIST_RIO[clamp(Math.round((z + MITAD) / CELDA), 0, N - 1) * N + clamp(Math.round((x + MITAD) / CELDA), 0, N - 1)] < 260) || mascaraFinca(x, z) > .05 || mascaraPista(x, z) > 0 || Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 420) continue; let v = 0; for (let j = 0; j < 8; j++) { const b = j / 8 * 6.283; v += Math.abs(altura(x + Math.cos(b) * 60, z + Math.sin(b) * 60) - h); } if (!best || v < best.v) best = { x, z, h, v }; } return best; };
  const defs = [['Laguna de la Finca', buscar(FINCA.y - 480, FINCA.y - 60, FINCA.x, FINCA.z, 1300), 55, 6], ['La Laguna', buscar(1850, 2500, 0, 0, 5200), 75, 9], ['Poza del río', buscar(600, 1300, PUEBLO.x, PUEBLO.z, 2500), 30, 4]];
  for (const [nombre, c, R, D] of defs) { if (!c) continue; const nivel = c.h + 1.2; LAGUNAS.push({ nombre, x: c.x, z: c.z, y: nivel, r: R });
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
const NOMBRE_PUEBLO = 'El Papayo'; // el pueblo con tiendas está donde queda el caserío real El Papayo
// caseríos reales alrededor de Lalaquiz (OpenStreetMap; posición convertida a metros desde el centro del mapa)
const CASERIOS = [['Tunal', 'village', -3867, -1317], ['La Laguna', 'village', -189, -3368], ['Los Ranchos', 'village', 1, 0], ['San Martín de Pajonal', 'village', -3265, 4960],
  ['Papayal Bajo', 'hamlet', 120, 650], ['Sapse', 'hamlet', 1247, -2083], ['Chacchacal', 'hamlet', 3948, -2051], ['Shuturume', 'hamlet', 1164, -4888], ['La Santísima Cruz', 'hamlet', -1118, -5582],
  ['Maray', 'hamlet', -4246, -4532], ['Maray Chico', 'hamlet', -4764, -4197], ['San Juan de los Guayaquiles', 'hamlet', -5446, 853]]
  .map(([nombre, tipo, x, z]) => ({ nombre, tipo, x, z: z * 1.0068, r: tipo === 'village' ? 80 : 50 })) // z en la misma proyección Mercator del relieve
  .filter(c => Math.hypot(c.x - FINCA.x, c.z - FINCA.z) > 420 && Math.hypot(c.x - PUEBLO.x, c.z - PUEBLO.z) > 380 && Math.hypot(c.x - PISTA.x, c.z - PISTA.z) > 320);
const EXC = { circulos: [{ x: FINCA.x, z: FINCA.z, r: 290 }, { x: PUEBLO.x, z: PUEBLO.z, r: 235 }, ...CASERIOS.map(c => ({ x: c.x, z: c.z, r: c.r + 15 }))], rects: [{ x: PISTA.x, z: PISTA.z, w: PISTA.largo / 2 + 45, d: 75, c: Math.cos(PISTA.ang), s: Math.sin(PISTA.ang) }] };
const CAMINOS_OSM = await fetch('terreno/caminos.json').then(r => r.json()).catch(() => ({ caminos: [] })); // OpenStreetMap
EXC.masc = mascaraCaminos(CAMINOS_OSM.caminos, MITAD, 2048);
const enCamino = (x, z) => { const M = EXC.masc, c = Math.floor((x + MITAD) / M.cel), r = Math.floor((z + MITAD) / M.cel); return c >= 0 && r >= 0 && c < M.n && r < M.n ? M.d[r * M.n + c] / 255 : 0; };
const marcarMascara = (x, z, w, d, rot, borde = 2, tope = 255) => { const M = EXC.masc, cs = Math.cos(rot), sn = Math.sin(rot), R = Math.hypot(w, d) / 2 + borde; // casas: sin pasto adentro
  for (let r = Math.floor((z - R + MITAD) / M.cel); r <= Math.ceil((z + R + MITAD) / M.cel); r++) for (let c = Math.floor((x - R + MITAD) / M.cel); c <= Math.ceil((x + R + MITAD) / M.cel); c++) {
    if (r < 0 || c < 0 || r >= M.n || c >= M.n) continue; const px = c * M.cel - MITAD + M.cel / 2 - x, pz = r * M.cel - MITAD + M.cel / 2 - z, u = px * cs - pz * sn, v = px * sn + pz * cs;
    const k = clamp(1 - Math.max(Math.abs(u) - w / 2, Math.abs(v) - d / 2) / borde, 0, 1) * tope; if (k > M.d[r * M.n + c]) M.d[r * M.n + c] = k; } };
const DATOS_MUNDO = { N, CELDA, MITAD, ALT, PROF, ORILLA, EXC };
const BIOMA = crearBioma(DATOS_MUNDO);
let CUMBRE = new THREE.Vector3(); { let m = -1; for (let i = 0; i < N * N; i++) if (ALT[i] > m) { m = ALT[i]; CUMBRE.set((i % N) * CELDA - MITAD, m, Math.floor(i / N) * CELDA - MITAD); } }
const enPista = (x, z) => { const dx = x - PISTA.x, dz = z - PISTA.z, c = Math.cos(PISTA.ang), s = Math.sin(PISTA.ang); const u = dx * c + dz * s, v = -dx * s + dz * c; return Math.abs(u) < PISTA.largo / 2 && Math.abs(v) < PISTA.ancho; };

/* ───────────── render ───────────── */
const renderer = new THREE.WebGLRenderer({ canvas: $('#lienzo'), antialias: false, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, Q.pixelMax); renderer.setPixelRatio(ratio);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .55;
renderer.shadowMap.enabled = NIVEL !== 'baja'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .3, 16000);
escena.fog = new THREE.FogExp2(0xa9c3d6, .00011);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix(); });

/* filtro cinematográfico: bloom, gradación de color cálida, destello del sol y viñeta */
let POST = null;
{
  const comp = new EffectComposer(renderer), render = new RenderPass(escena, camara);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .35, .6, .82), salida = new OutputPass();
  const fxaa = new ShaderPass(FXAAShader); let smaa = null;
  const grado = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uSol: { value: new THREE.Vector2(-9, -9) }, uSolI: { value: 0 }, uAsp: { value: 1 }, uNoche: { value: 0 }, uTexel: { value: new THREE.Vector2(1 / innerWidth, 1 / innerHeight) }, uNitidez: { value: .25 }, uRayos: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSol, uTexel; uniform float uSolI, uAsp, uNoche, uNitidez, uRayos; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
        // nitidez: recupera el detalle que quitan el antialiasing y la resolución dinámica
        vec3 vec = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.)).rgb + texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.)).rgb + texture2D(tDiffuse, vUv + vec2(0., uTexel.y)).rgb + texture2D(tDiffuse, vUv - vec2(0., uTexel.y)).rgb;
        c = max(c + (c * 4. - vec) * uNitidez * .25, 0.);
        // rayos de sol (Ultra): desenfoque radial de las zonas brillantes hacia el sol
        if (uRayos > .5 && uSolI > .01) { vec2 dv = (uSol - vUv) / 24.; vec2 q = vUv; float acc = 0., w = 1.; for (int i = 0; i < 24; i++) { q += dv; vec3 m = texture2D(tDiffuse, q).rgb; acc += smoothstep(.72, .95, dot(m, vec3(.33))) * w; w *= .94; } c += vec3(1., .86, .62) * acc * .035 * uSolI; }
        float l = dot(c, vec3(.2126,.7152,.0722));
        c = mix(vec3(l), c, 1.22);                                   // más color
        c = (c - .5) * 1.07 + .5;                                    // contraste
        c = mix(c, c * vec3(.9, .97, 1.08), (1. - l) * .35);          // sombras frías
        c = mix(c, c * vec3(1.08, 1.01, .88), l * .35);               // luces cálidas
        vec2 d = (vUv - uSol) * vec2(uAsp, 1.); float r = length(d);
        c += vec3(1., .82, .55) * (pow(max(0., 1. - r * 1.2), 5.) * .45 + pow(max(0., 1. - r * 4.), 3.) * .35) * uSolI; // destello del sol
        c = mix(c, c * vec3(.75, .82, 1.1), uNoche * .35);
        float v = smoothstep(1.05, .38, length((vUv - .5) * vec2(uAsp * .8, 1.))); c *= mix(.74, 1., v);
        gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }` });
  let ao = null, aoCargando = false;
  // orden: escena (con AO en Alta/Ultra) → bloom → tono → antialiasing → gradación y nitidez
  function armar(q) {
    while (comp.passes.length) comp.removePass(comp.passes[0]);
    comp.addPass(q.post.ao && ao ? ao : render);
    if (q.post.bloom) comp.addPass(bloom);
    comp.addPass(salida);
    if (q.post.aa === 'smaa') { if (!smaa) smaa = new SMAAPass(innerWidth * ratio, innerHeight * ratio); comp.addPass(smaa); } else comp.addPass(fxaa);
    comp.addPass(grado); grado.uniforms.uRayos.value = q.post.rayos ? 1 : 0; grado.uniforms.uNitidez.value = q.post.aa === 'fxaa' ? .35 : .22;
    tamPost();
    if (q.post.ao && !ao && !aoCargando) { aoCargando = true; // N8AO solo se descarga si el nivel lo usa
      import('n8ao').then(({ N8AOPass }) => { ao = new N8AOPass(escena, camara, innerWidth, innerHeight); Object.assign(ao.configuration, { aoRadius: 2.5, distanceFalloff: 1, intensity: 2.2, halfRes: true, gammaCorrection: false }); ao.setQualityMode(NIVEL === 'ultra' ? 'Medium' : 'Performance'); if (TABLA[NIVEL].post.ao) armar(TABLA[NIVEL]); }).catch(() => {});
    }
  }
  function tamPost() { const w = innerWidth * renderer.getPixelRatio(), h = innerHeight * renderer.getPixelRatio(); comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(innerWidth, innerHeight); fxaa.material.uniforms.resolution.value.set(1 / w, 1 / h); smaa?.setSize(w, h); grado.uniforms.uTexel.value.set(1 / w, 1 / h); }
  POST = { comp, bloom, grado, armar, tamPost };
  addEventListener('resize', tamPost);
}
const cielo = new Sky(); cielo.scale.setScalar(30000); escena.add(cielo);
const su = cielo.material.uniforms; su.turbidity.value = 6; su.rayleigh.value = 1.6; su.mieCoefficient.value = .004; su.mieDirectionalG.value = .82;
const sol = new THREE.DirectionalLight(0xfff1dc, 2.4); sol.castShadow = NIVEL !== 'baja';
sol.shadow.mapSize.set(Q.sombra.mapa, Q.sombra.mapa); { const e = Q.sombra.extension; Object.assign(sol.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 10, far: 800 }); } sol.shadow.bias = -.0005;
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
const hojaTex = n => { const t = cargador.load('texturas/' + n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const F = { pasto: foto('pasto.jpg'), pastoA: foto('pasto_aereo.jpg'), roca: foto('roca.jpg'), tierra: foto('tierra.jpg'), camino: foto('camino.jpg'), corteza: foto('corteza.jpg'), cortezaE: foto('corteza_eucalipto.jpg'),
  adobe: foto('adobe.jpg'), adobeN: foto('adobe_n.jpg', false), cal: foto('cal.jpg'), teja: foto('teja.jpg'), tejaN: foto('teja_n.jpg', false), empedrado: foto('empedrado.jpg'), deck: foto('deck.jpg'),
  tablas: foto('tablas.jpg'), piedra: foto('piedra.jpg'), piedraN: foto('piedra_n.jpg', false), marmol: foto('marmol.jpg') };
const H = { follaje: hojaTex('follaje.webp'), eucalipto: hojaTex('eucalipto.webp'), mango: hojaTex('mango.webp'), naranjo: hojaTex('naranjo.webp'), cafe: hojaTex('cafe.webp'), platano: hojaTex('platano.webp'), helecho: hojaTex('helecho.webp'), mata: hojaTex('pasto_mata.webp') };
const TERRENO_U = { uDet: { value: texDetalle }, uT: { value: 0 }, uPasto: { value: F.pasto }, uPastoA: { value: F.pastoA }, uRoca: { value: F.roca } };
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
const NORMAL = new Map([[F.adobe, F.adobeN], [F.teja, F.tejaN], [F.piedra, F.piedraN]]);
const matT = {}; const matTex = (tex, color = 0xffffff) => matT[tex.uuid + color] ??= new THREE.MeshLambertMaterial({ map: tex, color, normalMap: NORMAL.get(tex) || null });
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
  const fr = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, alto)]);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(fr), matTex(TX.adobe, 0xcfb08a)); m.rotation.y = Math.PI / 2; m.position.x = s * w / 2; m.scale.z = s; g.add(m); }
  return g;
}
let VIDRIO_V = null; function ventana() { if (!VIDRIO_V) { VIDRIO_V = new THREE.MeshPhongMaterial({ color: 0x1c2730, shininess: 90, specular: 0x667788, emissive: 0x000000 }); LUZ_CASA.push(VIDRIO_V); } const g = new THREE.Group(), v = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1, .12), VIDRIO_V); const m = cajaT(1.4, 1.3, .1, TX.madera, 0xffffff, 1); m.position.z = -.03; g.add(m, v); return g; }

var TERRENO_COL;
/* malla del terreno: colores por piso ecológico (altitud), pendiente, ríos y caminos */
{
  const geo = new THREE.PlaneGeometry(META.tamano_m, META.tamano_m, N - 1, N - 1); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), aRio = new Float32Array(pos.count), aPend = new Float32Array(pos.count), aProf = new Float32Array(pos.count), aBos = new Float32Array(pos.count);
  const C = h => new THREE.Color(h);
  const pisos = [[300, C(0x9a8a55)], [700, C(0x7d8a43)], [950, C(0x3f6b2a)], [1900, C(0x2d5a22)], [2300, C(0x244a26)], [2750, C(0x6f7a45)], [3400, C(0x8a8a6a)]];
  const roca = C(0x6d6458), agua = C(0x3f6f86), camino = C(0x8a6a48), cafetal = C(0x1f4a1c), pasto = C(0x6a8a3a), tmp = new THREE.Color();
  const caminoSeg = [];
  for (let i = 0; i < pos.count; i++) {
    const h = ALT[i]; pos.setY(i, h);
    let k = 0; while (k < pisos.length - 2 && h > pisos[k + 1][0]) k++;
    tmp.copy(pisos[k][1]).lerp(pisos[k + 1][1], clamp((h - pisos[k][0]) / (pisos[k + 1][0] - pisos[k][0]), 0, 1));
    const x = pos.getX(i), z = pos.getZ(i);
    const r = i % N, f = Math.floor(i / N), dh = Math.hypot(ALT[f * N + Math.min(r + 1, N - 1)] - h, ALT[Math.min(f + 1, N - 1) * N + r] - h) / CELDA;
    if (h > 900 && h < 1900) tmp.lerp(cafetal, clamp(fbm(x / 260, z / 260) * 2.2 + .25, 0, .7)); // parcelas de café
    tmp.lerp(pasto, clamp(fbm(x / 140 + 9, z / 140) * 2 - .1, 0, .35) * (h < 2300 ? 1 : 0));
    aRio[i] = LECHO[i]; aPend[i] = clamp(dh / 1.2, 0, 1); aProf[i] = PROF[i]; aBos[i] = BIOMA.bosque(x, z);
    for (const [ax, az, bx, bz] of caminoSeg) { const vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1); if (Math.hypot(x - ax - vx * t, z - az - vz * t) < 40) tmp.lerp(camino, .7); }
    const ruido = .92 + azar() * .16; col.set([tmp.r * ruido, tmp.g * ruido, tmp.b * ruido], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aRio', new THREE.BufferAttribute(aRio, 1)); geo.setAttribute('aPend', new THREE.BufferAttribute(aPend, 1)); geo.setAttribute('aProf', new THREE.BufferAttribute(aProf, 1)); geo.setAttribute('aBos', new THREE.BufferAttribute(aBos, 1)); geo.computeVertexNormals();
  TERRENO_COL = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const L = v => Math.round(clamp(v * 1.05, 0, 1) * 255); TERRENO_COL.set([L(col[i * 3]), L(col[i * 3 + 1]), L(col[i * 3 + 2]), 255], i * 4); }
  const mt = new THREE.MeshLambertMaterial({ vertexColors: true });
  mt.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, TERRENO_U, NIEBLA);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRio; attribute float aPend; varying float vRio; varying float vPend; varying vec3 vW; varying vec3 vNw; attribute float aProf, aBos; varying float vProf, vBos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRio = aRio; vPend = aPend; vW = position; vNw = normal; vProf = aProf; vBos = aBos;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDet, uPasto, uPastoA, uRoca; uniform float uT; varying float vRio; varying float vPend; varying vec3 vW; varying vec3 vNw; varying float vProf, vBos;\n' + GLSL_NIEBLA_PARS + '')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dc = distance(vW, cameraPosition), d3 = texture2D(uDet, vW.xz / 210.).b;
        vec3 cerca = (texture2D(uPasto, vW.xz / 3.2).rgb * .55 + texture2D(uPasto, vW.xz / 13.).rgb * .45) / vec3(.316, .233, .104);
        vec3 lejos = texture2D(uPastoA, vW.xz / 85.).rgb / vec3(.17, .122, .026);
        vec3 det = mix(cerca, mix(lejos, vec3(1.), .35), smoothstep(35., 420., dc));
        det = mix(vec3(dot(det, vec3(.33))), det, .3); // usa el detalle de la foto y el color del piso ecológico
        diffuseColor.rgb *= clamp(det, .35, 2.) * (.9 + .36 * d3) * 1.18;
        vec3 bw = pow(abs(normalize(vNw)), vec3(4.)); bw /= bw.x + bw.y + bw.z; // triplanar: la roca no se estira en los barrancos
        vec3 roca = (texture2D(uRoca, vW.zy / 9.).rgb * bw.x + texture2D(uRoca, vW.xz / 9.).rgb * bw.y + texture2D(uRoca, vW.xy / 9.).rgb * bw.z) * 1.2;
        diffuseColor.rgb = mix(diffuseColor.rgb, roca, smoothstep(.68, 1., vPend) * .8);
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))), diffuseColor.rgb, .72) * vec3(1.04, 1., .92); // verde natural, menos neón
        diffuseColor.rgb *= mix(1., .62, smoothstep(.3, .8, vBos)); // suelo de bosque, más oscuro
        if (vProf > 0.) { // fondo de río o laguna: piedras y arena con cáusticas
          vec3 lecho = mix(texture2D(uRoca, vW.xz / 4.).rgb * 1.3, vec3(.55, .48, .36), .35);
          float cau = pow(texture2D(uDet, vW.xz / 3.7 + uT * vec2(.04, .03)).r * texture2D(uDet, vW.xz / 4.9 - uT * vec2(.03, .05)).g, 2.) * 5.;
          diffuseColor.rgb = mix(lecho, vec3(.16, .34, .34), clamp(vProf / 7., 0., .75)) * (1. + cau * exp(-vProf * .35));
        }
        float w = smoothstep(.4, .9, vRio); // lecho del río: canto rodado y arena
        vec3 grava = mix(texture2D(uRoca, vW.xz / 3.).rgb * .95, vec3(.36, .34, .27), .45) * (.85 + .3 * texture2D(uDet, vW.xz / 9.).r);
        diffuseColor.rgb = mix(diffuseColor.rgb, grava, w * .8);`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + GLSL_NIEBLA('vW'))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float br = pow(texture2D(uDet, vW.xz / 5. + vec2(uT * .09, uT * .03)).r * texture2D(uDet, vW.xz / 3.1 - vec2(uT * .05, 0.)).g, 3.) * 7.;
        totalEmissiveRadiance += vec3(0.) * br;`);
  };
  const t = new THREE.Mesh(geo, mt); t.receiveShadow = true; escena.add(t);
}

const AGUA = crearAgua({ escena, datos: { N, CELDA, MITAD, ALT, NIVEL: NIVEL_AGUA, PROF, LAGO, RIOS }, texDetalle });
const PECES = crearPeces({ escena, aguaEn: AGUA.aguaEn, altura });
const CAMINOS = crearCaminos({ escena, caminos: CAMINOS_OSM.caminos, alturaMalla: altura, aguaEn: AGUA.aguaEn, tex: F.camino, texMadera: TX.madera, paso: BAJA ? 7 : MOVIL ? 5 : 4, mitad: MITAD });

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
const dosCaras = m => { const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'dosCaras' + (m.userData.k || ''); return m; }; // las hojas se iluminan igual por ambos lados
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
const matCorteza = new THREE.MeshLambertMaterial({ map: F.corteza }), matCortezaE = new THREE.MeshLambertMaterial({ map: F.cortezaE });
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
  const libre = (x, z) => pendiente(x, z) < .62 && !enPista(x, z) && Math.hypot(x - FINCA.x, z - FINCA.z) > 75 && Math.hypot(x - PUEBLO.x, z - PUEBLO.z) > 240 && RIOJS(x, z) < .3;
  const grilla = (pc, du, dv, f) => { const out = []; for (let a = -pc.lu / 2; a <= pc.lu / 2; a += du) for (let b = -pc.lv / 2; b <= pc.lv / 2; b += dv) { const x = pc.x + ux * a + vx * b + (azar() - .5) * .3, z = pc.z + uz * a + vz * b + (azar() - .5) * .3; if (libre(x, z)) out.push([x, z, f()]); } return out; };
  const cafes = [parcela(-70, 120, 80, 60), parcela(40, 140, 70, 70), parcela(150, 110, 70, 55)];
  const pts = cafes.flatMap(pc => grilla(pc, MOVIL ? 2.4 : 1.7, 2.4, () => .9 + azar() * .3));
  plantar(geoCafe, mHoja(H.cafe), pts); cafes.forEach(pc => SIEMBRAS.push({ ...pc, n: 'Cafetal de la finca' }));
  plantar(copaCards(8, 4.6, 3.4, 8.3, 5.2), mHoja(H.follaje), cafes.flatMap(pc => grilla(pc, 14, 14, () => .7 + azar() * .3)), tronco(7.5, .45, .28, .3), matCorteza); // guabas de sombra
  const pl = parcela(-150, 40, 60, 50); plantar(geoPlatano, mHoja(H.platano), grilla(pl, 4, 4, () => .8 + azar() * .4), tronco(4.6, .3, .22), matPlatanoT); SIEMBRAS.push({ ...pl, n: 'Platanal' });
  const hn = parcela(-60, -10, 40, 20), hm = parcela(-60, 40, 40, 24);
  plantar(copaCards(7, 2.8, 2.2, 3.8, 3.2), mHoja(H.naranjo), grilla(hn, 7, 7, () => .9 + azar() * .3), tronco(3, .2, .15, .2), matCorteza); SIEMBRAS.push({ ...hn, n: 'Naranjos' });
  plantar(copaCards(8, 4.2, 3.4, 6.2, 4.6), mHoja(H.mango), grilla(hm, 9, 9, () => .9 + azar() * .3), tronco(4.5, .38, .25, .25), matCorteza); SIEMBRAS.push({ ...hm, n: 'Mangos' });
}

var CESPED_EXCLUIR = [];

/* ───────────── nubes: mar de nubes en los valles y nubes en las cumbres ───────────── */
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
    uniforms: { mapa: { value: texNube }, uOpac: { value: 1 }, uLuz: { value: new THREE.Color(1, 1, 1) }, uOff: { value: mueve ? NUBE.off : new THREE.Vector2() }, uDom: { value: mueve ? NUBE.dom : 1e7 }, uT: { value: 0 }, ...THREE.UniformsLib.fog },
    vertexShader: `attribute vec3 iPos; attribute float iTam; uniform vec2 uOff; uniform float uDom, uT; varying vec2 vUv; varying float vA;
#include <fog_pars_vertex>
      void main(){ vUv=uv; vec3 p = iPos; p.xz = mod(p.xz + uOff + uDom, 2. * uDom) - uDom;
        float resp = 1. + .14 * sin(uT * .05 + iPos.x * .013 + iPos.z * .007); // crecen y se deshacen despacio
        vec4 mvPosition=modelViewMatrix*vec4(p,1.); float tam = iTam * resp; mvPosition.xy+=position.xy*vec2(tam,tam*.55); gl_Position=projectionMatrix*mvPosition; vA=smoothstep(tam*.15,tam*.7,-mvPosition.z);
#include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D mapa; uniform float uOpac; uniform vec3 uLuz; varying vec2 vUv; varying float vA;
#include <fog_pars_fragment>
      void main(){ vec4 t=texture2D(mapa,vUv); gl_FragColor=vec4(uLuz*min(t.rgb/max(t.a,.001),vec3(1.)),t.a*uOpac*vA);
#include <fog_fragment>
}` });
  const malla = new THREE.Mesh(geo, m); malla.frustumCulled = false; escena.add(malla); return { malla, puntos };
}
// nubes de altura: grandes y densas, en racimos (como cúmulos), a la altura de la cumbre de la finca
const nubesAltas = capaNubes((() => { const r = []; while (r.length < 380) { const x = (azar() * 2 - 1) * NUBE.dom, z = (azar() * 2 - 1) * NUBE.dom, y = FINCA.y + 40 + azar() * 520, t = 760 + azar() * 820, n = 1 + Math.floor(azar() * 3);
  for (let k = 0; k < n && r.length < 380; k++) r.push([x + (azar() - .5) * t * .9, y + (azar() - .5) * 60, z + (azar() - .5) * t * .6, t * (.75 + azar() * .4)]); } return r; })());
const marNubes = capaNubes((() => { const r = []; let k = 0; while (r.length < (MOVIL ? 220 : 420) && k++ < 30000) { const x = (azar() * 2 - 1) * MITAD, z = (azar() * 2 - 1) * MITAD, h = altura(x, z); if (h < 980) r.push([x, 900 + azar() * 110, z, 320 + azar() * 360]); } return r; })());
// la cumbre de la finca toca las nubes: un anillo que abraza la montaña (no tapa la casa)
const nubesFinca = capaNubes(Array.from({ length: MOVIL ? 26 : 44 }, () => { const a = azar() * 6.283, d = 300 + azar() * 900; return [FINCA.x + Math.cos(a) * d, FINCA.y - 140 + azar() * 190, FINCA.z + Math.sin(a) * d, 300 + azar() * 380]; }), false);

/* (ya no hay pista dibujada: la avioneta parte de un claro natural en la montaña) */

/* ───────────── Finca Limphoria: casa de lujo junto a la pista ───────────── */
const LUZ_CASA = [];
{
  const g = new THREE.Group(), y0 = FINCA.y;
  const blanco = new THREE.MeshLambertMaterial({ color: 0xf3f1ec }), oroM = new THREE.MeshPhongMaterial({ color: 0xd9b46a, shininess: 90, specular: 0x886633 }), piedra = matTex(F.piedra), deck = matTex(F.deck, 0xd9c4a6), marmol = matTex(F.marmol, 0xf2eee6);
  const vidrio = new THREE.MeshPhongMaterial({ color: 0x5b7c8c, shininess: 160, specular: 0xe6f2ff, transparent: true, opacity: .55, emissive: 0x000000 }); LUZ_CASA.push(vidrio);
  const interior = new THREE.MeshLambertMaterial({ color: 0x3a2c20, emissive: 0x2a1a0a }); // interior cálido detrás del vidrio
  const losa = new THREE.MeshPhongMaterial({ color: 0x242424, shininess: 30 });
  const B = (w, h, d, m, x, y, z, esc = 2.5) => { const o = m.map ? cajaT(w, h, d, m.map, m.color.getHex(), esc) : new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); if (m.map) o.material = m.normalMap ? o.material : o.material; o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // plataforma de piedra, primer piso con muros de vidrio y segundo piso en voladizo
  B(36, 1.2, 22, piedra, 0, .6, 0, 2);
  B(25.6, 3.9, 13.4, interior, -2, 3.2, -1.2); B(26, 4, 14, vidrio, -2, 3.2, -1); B(4, 4, 14, blanco, -16.5, 3.2, -1); B(1, 4, 14, blanco, 11.5, 3.2, -1);
  B(32, .45, 17, losa, -1, 5.42, -.5); // losa intermedia con alero
  B(22, 3.6, 12, blanco, 2, 7.45, -2.5); B(20, 2.6, .2, vidrio, 2, 7.45, 3.55); B(.2, 2.6, 10, vidrio, -9.05, 7.45, -2.5);
  B(26, .5, 16, losa, 2, 9.5, -2), B(26.4, .12, 16.4, matTex(F.tablas, 0x6b4a30), 2, 9.25, -2); // techo plano con plafón de madera
  B(26.2, .14, .14, oroM, 2, 9.78, 6.05); B(32.2, .14, .14, oroM, -1, 5.68, 8); // filetes dorados
  for (let k = 0; k < 14; k++) B(.12, 3.4, .3, matTex(F.tablas, 0x7a5636), -8 + k * .9, 7.45, 3.75, 1); // celosía de madera
  B(8, 3.6, 10, blanco, -20, 2.6, -3); B(9, .4, 11, losa, -20, 4.6, -3); B(7.6, 2.6, .1, vidrio, -20, 2.4, 2.06); // ala de invitados
  B(2.5, 8.4, 2.5, piedra, 13.2, 5.4, -6, 2); // muro de piedra (chimenea)
  // terraza de madera, piscina infinita con borde de mármol y agua animada
  B(36, .3, 12, deck, 0, 1.35, 13, 2);
  B(20, .5, 9, marmol, 4, 1.45, 14.5, 2);
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 7.4), new THREE.MeshPhongMaterial({ color: 0x2aa6bf, emissive: 0x0b4f60, shininess: 160, specular: 0xffffff, transparent: true, opacity: .9, map: texDetalle }));
  agua.material.map = texDetalle.clone(); agua.material.map.repeat.set(3, 1.3); agua.material.map.needsUpdate = true; agua.rotation.x = -Math.PI / 2; agua.position.set(4, 1.72, 14.5); g.add(agua); window.AGUA_PISCINA = agua;
  // tumbonas, sombrillas, macetas y faroles
  for (let k = 0; k < 4; k++) { const t = B(1, .35, 2.2, new THREE.MeshPhongMaterial({ color: 0xf4f1ea }), -12 + k * 2.2, 1.7, 15.2); t.rotation.x = -.12;
    if (k % 2) { const pa = cil(.05, .05, 2.6, 0xdddddd, 6); pa.position.set(-11 + k * 2.2, 2.8, 17.5); const so = new THREE.Mesh(new THREE.ConeGeometry(1.7, .6, 12), new THREE.MeshLambertMaterial({ color: 0xe9dfc9 })); so.position.set(-11 + k * 2.2, 4, 17.5); g.add(pa, so); } }
  for (const [x, z] of [[-17, 7], [17, 7], [-17, -11], [17, -11], [-6, 19], [14, 19]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.35, .9, .35), new THREE.MeshLambertMaterial({ color: 0x222222, emissive: 0x000000 })); f.position.set(x, 1.65, z); g.add(f); LUZ_CASA.push(f.material); }
  for (const [x, z] of [[-14, 6.5], [-8, 6.5], [10, 6.5], [16, 6.5]]) { const m = cil(.6, .45, .9, 0x3a3a3a, 10); m.position.set(x, 1.65, z); g.add(m); const pl = new THREE.Mesh(copaCards(8, .9, .9, .9, 1.2), mHoja(H.follaje)); pl.position.set(x, 1.7, z); g.add(pl); }
  // pérgola de madera con estar exterior
  for (const [x, z] of [[-17, 9], [-17, 18], [-9, 9], [-9, 18]]) B(.3, 3.2, .3, matTex(F.tablas, 0x8a6a48), x, 3.1, z, 1);
  for (let k = 0; k < 9; k++) B(8.6, .15, .25, matTex(F.tablas, 0x8a6a48), -13, 4.7, 9 + k * 1.1, 1);
  B(4, .45, 1.4, new THREE.MeshPhongMaterial({ color: 0xe8e2d6 }), -13, 1.75, 14);
  // letrero de piedra con letras doradas
  const letrero = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: cartel('FINCA LIMPHORIA', 1024, 190, '#2b2b2b', '#d9b46a') }));
  B(7, 1.8, .8, piedra, -4, .9, 32, 1.5); letrero.position.set(-4, 1.1, 32.42); g.add(letrero);
  // camino de piedra hacia la pista
  const cg = new THREE.PlaneGeometry(4, 60), cu = cg.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setXY(i, cu.getX(i) * 2, cu.getY(i) * 30); const cam = new THREE.Mesh(cg, matTex(F.empedrado)); cam.rotation.x = -Math.PI / 2; cam.position.set(-4, 1.25, 42); cam.receiveShadow = true; g.add(cam);
  g.position.set(FINCA.x, y0 - 1.2, FINCA.z); g.rotation.y = FINCA.rot + Math.PI; escena.add(g);
  g.updateMatrixWorld(true); const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
  const aMundo = (x, z) => [FINCA.x + x * c + z * s, FINCA.z - x * s + z * c];
  for (const [x, z, w, d] of [[-2, -1, 36, 16], [4, 14.5, 20, 9]]) { const [wx, wz] = aMundo(x, z); solido(wx, wz, w, d, g.rotation.y); CESPED_EXCLUIR.push({ x: wx, z: wz, w: Math.max(w, d) * .6, d: Math.max(w, d) * .6 }); }
  { const [wx, wz] = aMundo(0, 13); CESPED_EXCLUIR.push({ x: wx, z: wz, w: 20, d: 20 }); }
  FINCA.entrada = new THREE.Vector3(...(() => { const [x, z] = aMundo(-4, 36); return [x, y0, z]; })());
}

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
function casaHabitable({ x, z, w, d, h, rot, texMuro, color = 0xffffff, texTecho, alto = 1.2, pueblo = false }) {
  const c = Math.cos(rot), s = Math.sin(rot), t = .3, dw = 1.3, dh = 2.3;
  const esq = [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]].map(([lx, lz]) => altura(...aMundo(x, z, rot, lx, lz)));
  const piso = Math.max(...esq) + .15, bajo = Math.min(...esq) - .4, g = new THREE.Group();
  const M = (o, lx, y, lz, ry = 0) => { o.position.set(lx, y, lz); o.rotation.y = ry; g.add(o); return o; };
  // zócalo de piedra hasta el suelo y piso interior
  M(cajaT(w + .12, piso - bajo, d + .12, F.piedra, 0xb8b0a0, 2), 0, -(piso - bajo) / 2, 0);
  M(cajaT(w - 2 * t + .02, .06, d - 2 * t + .02, pueblo ? TX.madera : F.tierra, pueblo ? 0xc8a880 : 0xb09070, 2), 0, .03, 0);
  // paredes con vano de puerta al frente (+z)
  const lado = (w - dw) / 2;
  M(cajaT(w, h, t, texMuro, color), 0, h / 2, -d / 2 + t / 2);
  for (const sx of [-1, 1]) { M(cajaT(t, h, d - 2 * t, texMuro, color), sx * (w / 2 - t / 2), h / 2, 0); M(cajaT(lado, h, t, texMuro, color), sx * (dw / 2 + lado / 2), h / 2, d / 2 - t / 2); }
  M(cajaT(dw, h - dh, t, texMuro, color), 0, dh + (h - dh) / 2, d / 2 - t / 2);
  M(cajaT(dw + .2, .14, t + .1, TX.madera, 0xffffff, 1), 0, dh + .07, d / 2 - t / 2); // dintel
  // techo y cielo raso de carrizo
  const te = techo2(w, d, texTecho, 0xffffff, alto); M(te, 0, h, 0);
  M(cajaT(w - 2 * t, .05, d - 2 * t, TX.madera, 0xd8c098, 1.2), 0, h - .03, 0);
  // puerta abierta hacia adentro
  const hoja = cajaT(dw - .05, dh - .05, .07, TX.madera, 0xffffff, 1.5); hoja.geometry.translate((dw - .05) / 2, 0, 0); M(hoja, -dw / 2, dh / 2, d / 2 - t - .05, 1.75);
  // ventanas (por fuera y por dentro)
  for (const sx of [-1, 1]) { const v = ventana(); M(v, sx * (dw / 2 + lado / 2), h * .55, d / 2 + .04); const vi = ventana(); M(vi, sx * (dw / 2 + lado / 2), h * .55, d / 2 - t - .04, Math.PI); }
  for (const sx of [-1, 1]) { const v = ventana(); M(v, sx * (w / 2 + .04), h * .55, -d / 6, sx * Math.PI / 2); const vi = ventana(); M(vi, sx * (w / 2 - t - .04), h * .55, -d / 6, -sx * Math.PI / 2); }
  // muebles
  const xi = w / 2 - t, zi = d / 2 - t, madera = TX.madera, muebles = [];
  const mueble = (o, lx, y, lz, mw, md, ry = 0) => { M(o, lx, y, lz, ry); muebles.push([lx, lz, mw, md]); return o; };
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
  const patio = new THREE.Group(), r = CASAS.length;
  const banca = cajaT(1.4, .08, .32, TX.madera, 0xffffff, 1); banca.position.set(w / 2 - 1.1, .45, d / 2 + .5); const p1 = caja(.08, .45, .28, 0x6a4a30), p2 = p1.clone(); p1.position.set(w / 2 - 1.7, .22, d / 2 + .5); p2.position.set(w / 2 - .5, .22, d / 2 + .5); patio.add(banca, p1, p2);
  if (r % 2) { for (let k = 0; k < 9; k++) { const l = cil(.07, .07, 1.1, 0x7a5a3a, 6); l.rotation.x = Math.PI / 2; l.position.set(-w / 2 - .6 + (k % 3) * .16, .08 + Math.floor(k / 3) * .14, -d / 4); patio.add(l); } }
  if (r % 3 === 0) { for (let k = 0; k < 2; k++) { const tj = cil(.25, .18, .6, 0x9a5a3a, 10); tj.position.set(-w / 2 + .3 + k * .6, .3, d / 2 + .45); patio.add(tj); } }
  patio.traverse(o => { if (o.isMesh) o.castShadow = true; }); patio.position.set(x, 0, z); patio.position.y = altura(...aMundo(x, z, rot, w / 2 - 1.1, d / 2 + .5)); patio.rotation.y = rot; escena.add(patio);
  return casa;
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
    { id: 'queseria', nombre: 'Quesería La Laguna', ang: -.9, color: 0xe9dfc7 },
    { id: 'panaderia', nombre: 'Panadería San Lorenzo', ang: -.3, color: 0xe7c99b },
    { id: 'cafeteria', nombre: 'Cafetería Limphoria', ang: .35, color: 0x1a1a1a, marca: true },
    { id: 'bodega', nombre: 'Bodega Tambo Chico', ang: 2.2, color: 0xd9c3a0 },
    { id: 'frutas', nombre: 'Frutas de Ullma', ang: 2.85, color: 0xe2b679 },
    { id: 'panela', nombre: 'Panela Caracucho', ang: 3.6, color: 0xc89b6a },
  ];
  for (const d of DEF) {
    const r = 44, x = P.x + Math.sin(d.ang) * r, z = P.z + Math.cos(d.ang) * r, rot = d.ang + Math.PI;
    const g = new THREE.Group(), cuerpo = d.marca ? caja(12, 5, 9, 0x141414) : cajaT(12, 5, 9, d.ang > 2 ? TX.adobe : TX.cal, d.color); cuerpo.position.y = 2.5;
    const techo = techo2(12, 9, d.marca ? TX.calamina : (d.ang > 2 ? TX.teja : TX.calamina), d.marca ? 0x3a3a3a : 0xffffff); techo.position.y = 5;
    for (const s of [-1, 1]) { const v = ventana(); v.position.set(s * 3.6, 2.4, 4.52); g.add(v); }
    const alero = cajaT(12, .2, 2.4, TX.madera, 0xffffff, 1.5); alero.position.set(0, 4, 5.4); for (const s of [-1, 1]) { const po = cil(.1, .1, 4, 0x6a4a30, 6); po.position.set(s * 5.6, 2, 6.4); g.add(po); }
    const puerta = d.marca ? caja(2.4, 3.4, .2, 0xd9b46a) : cajaT(2.4, 3.4, .2, TX.madera, 0xffffff, 1.5); puerta.position.set(0, 1.7, 4.55);
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: cartel(d.nombre, 768, 136, d.marca ? '#0d0d0d' : '#2c4a2a', d.marca ? '#d9b46a' : '#f4f4f2') })); letrero.position.set(0, 4.6, 4.62);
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
  const sx = P.x + 95, sz = P.z + 30, sec = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), mat(0x8d8a84)); sec.rotation.x = -Math.PI / 2; ponerEn(sec, sx, sz, .1);
  const granos = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 4, 3), mat(0x7a2a1c), 1400), m4 = new THREE.Matrix4();
  for (let i = 0; i < 1400; i++) { m4.makeTranslation(sx - 11 + azar() * 22, altura(sx, sz) + .16, sz - 6 + azar() * 12); granos.setMatrixAt(i, m4); } escena.add(granos);
  // postes de luz amarilla
  window.LUCES = [];
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28, x = P.x + Math.sin(a) * 33, z = P.z + Math.cos(a) * 33, g = new THREE.Group(), po = cil(.1, .12, 5, 0x333333); po.position.y = 2.5; const fo = new THREE.Mesh(new THREE.SphereGeometry(.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0x332a10 })); fo.position.y = 5.1; g.add(po, fo); ponerEn(g, x, z); LUCES.push(fo); }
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
    const a = k / 5 * 6.28 + .4, x = c.x + Math.sin(a) * 22, z = c.z + Math.cos(a) * 22, g = new THREE.Group(), po = cil(.08, .1, 4.5, 0x333333); po.position.y = 2.25;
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

/* ───────────── personas (vestimenta de la sierra piurana) ───────────── */
const PIEL = [0x8d5a3b, 0x7a4b30, 0xa06a48, 0x6e4329];
function persona({ mujer = false, poncho = 0x8a2a24, falda = 0x3a6aa8, saco = false } = {}) {
  const g = new THREE.Group(), piel = PIEL[Math.floor(azar() * PIEL.length)];
  const piernaI = caja(.22, .8, .22, 0x2a2a2a), piernaD = piernaI.clone(); piernaI.position.set(-.13, .4, 0); piernaD.position.set(.13, .4, 0);
  const cuerpo = mujer ? new THREE.Mesh(new THREE.ConeGeometry(.55, .95, 8), mat(falda)) : new THREE.Mesh(new THREE.ConeGeometry(.5, .9, 6), mat(poncho));
  cuerpo.position.y = mujer ? .72 : 1.2;
  const torso = caja(.5, .55, .3, mujer ? 0xf2efe8 : 0xf2efe8); torso.position.y = mujer ? 1.35 : 1.35;
  const manta = mujer ? new THREE.Mesh(new THREE.ConeGeometry(.42, .5, 6), mat(poncho)) : null; if (manta) manta.position.y = 1.42;
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), mat(piel)); cabeza.position.y = 1.85;
  const ala = cil(.48, .48, .04, 0xe2cf98, 12); ala.position.y = 2.02; const copa = cil(.2, .24, .22, 0xe2cf98, 10); copa.position.y = 2.14; const cinta = cil(.245, .245, .05, 0x222222, 10); cinta.position.y = 2.07;
  const brazoI = new THREE.Group(), brazoD = new THREE.Group(); for (const [b, x] of [[brazoI, -.33], [brazoD, .33]]) { const m = caja(.14, .55, .14, mujer ? 0xf2efe8 : poncho); m.position.y = -.27; const mano = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 4), mat(piel)); mano.position.y = -.58; b.add(m, mano); b.position.set(x, 1.6, 0); }
  const ojos = caja(.2, .04, .02, 0x1a1a1a); ojos.position.set(0, 1.88, .19);
  g.add(piernaI, piernaD, cuerpo, torso, cabeza, ala, copa, cinta, brazoI, brazoD, ojos); manta && g.add(manta);
  if (mujer) { const t = cil(.04, .04, .7, 0x111111, 4); t.position.set(0, 1.5, -.15); t.rotation.x = .15; g.add(t); }
  if (saco) { const s = caja(.45, .6, .3, 0xb59a6a); s.position.set(0, 1.5, -.3); g.add(s); }
  g.traverse(o => o.castShadow = true); g.userData.piernas = [piernaI, piernaD]; g.userData.brazos = [brazoI, brazoD]; return g;
}
const animarPasos = (o, t, vel) => { const [a, b] = o.userData.piernas, [c, d] = o.userData.brazos, s = Math.sin(t * 9) * Math.min(vel, 1) * .5; a.rotation.x = s; b.rotation.x = -s; c.rotation.x = -s * .8; d.rotation.x = s * .8; };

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
  cafeteria: { oficio: 'Cafetería Limphoria', vende: ['taza', 'cafe'], compra: ['cafe'], trueque: [], dialogo: ['Bienvenido a Limphoria. Del descanso profundo a la energía que transforma la rutina.', 'Este café nace aquicito, en las laderas de Lalaquiz.'], humor: .9 },
  bodega: { oficio: 'Bodega', vende: ['gaseosa', 'velas', 'arroz'], compra: ['cafe', 'naranja'], trueque: [['cafe', 1, 'arroz', 5]], dialogo: ['¿Qué le falta, caserito?', 'Hay velas pa la fiesta del Carmen, no se olvide.'], humor: .5 },
  frutas: { oficio: 'Puesto de frutas', vende: ['platano', 'naranja', 'chirimoya'], compra: ['cafe', 'pan'], trueque: [['pan', 1, 'naranja', 1]], dialogo: ['Chirimoya bien dulcecita, de la bajada del río.', 'Las naranjas de Ullma son las mejores, oiga.'], humor: .6 },
  panela: { oficio: 'Puesto de panela', vende: ['panela', 'rompope'], compra: ['cafe', 'queso_f'], trueque: [['cafe', 1, 'panela', 3], ['queso_f', 1, 'panela', 1]], dialogo: ['La panela es del trapiche de mi compadre, puro jugo de caña.', '¿Me cambia su cafecito por panela? Le hago buen trato.'], humor: .6 },
};
const NOMBRES = [['Don Eusebio', 'Arriero', 0], ['Doña Rosa', 'Quesera', 1], ['Don Faustino', 'Caficultor', 0], ['Doña Celinda', 'Vendedora de panela', 1], ['Don Aurelio', 'Caficultor', 0], ['Doña Herminia', 'Tejedora de ponchos', 1], ['Juanito', 'Escolar', 0], ['Don Teodoro', 'Trapichero', 0], ['Doña Nelly', 'Frutera', 1], ['Don Wilmer', 'Mototaxista', 0], ['Doña Fidelia', 'Caficultora', 1], ['Don Segundo', 'Rezador', 0], ['Doña Maruja', 'Comerciante', 1], ['Don Policarpo', 'Ganadero', 0]];
const LINEAS = ['Buenas, buenas. ¿De dónde nos visita?', 'Arriba en la cumbre las nubes se tocan con la mano, dicen.', 'Este año la cosecha ha venido buena, gracias a Dios.', 'En septiembre es la fiesta de la Virgen del Carmen, venga nomás.', 'Cuidado en la bajada al río, que resbala.', 'El café se seca tres días en el tendal, si el sol acompaña.', 'Usted vino en esa avioneta, ¿no? Qué bonito se ha de ver todo de arriba.'];
const COMERCIA = [['cafe', 'panela'], ['queso_f', 'chirimoya'], ['panela', 'platano'], ['cafe', 'queso_f']];

const estadoInicial = () => ({ dinero: 50, inv: { cafe: 2 }, rep: 50, hora: 7.2, modo: 'avion', pos: null, encargos: {}, logros: {} });
let E; try { E = JSON.parse(localStorage.getItem('limphoria-juego')) || estadoInicial(); } catch { E = estadoInicial(); }
const guardar = () => { try { localStorage.setItem('limphoria-juego', JSON.stringify(E)); } catch {} };
const agregar = (id, q) => { E.inv[id] = (E.inv[id] || 0) + q; if (E.inv[id] <= 0) delete E.inv[id]; };
const fmt = n => 'S/ ' + n.toFixed(2);
const factorPrecio = () => (E.hora >= 6 && E.hora < 10 ? .88 : 1) * (E.rep >= 70 ? .9 : E.rep < 30 ? 1.15 : 1);

const ENCARGOS = [
  { id: 'aterriza', t: 'Aterriza junto al pueblo de El Papayo' },
  { id: 'finca', t: 'Vuela a tu finca en la cumbre de las nubes y aterriza' },
  { id: 'queso', t: 'Compra queso mantecoso en la quesería' },
  { id: 'trueque', t: 'Cambia café por panela con alguien del pueblo' },
  { id: 'cumbre', t: 'Sube a pie hasta la cruz de la cumbre' },
  { id: 'nubes', t: 'Vuela a través de las nubes de las cumbres' },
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
  g.traverse(o => { if (!o.isMesh) return; const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n);
    const c = o.material.color || new THREE.Color(1, 1, 1), col = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; } q.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(q); });
  const m = new THREE.Mesh(mergeGeometries(geos), MAT_SIMPLE); geos.forEach(q => q.dispose()); m.visible = false; m.castShadow = true; g.add(m); g.userData.simple = m;
}
const NPCS = NOMBRES.map(([nombre, oficio, mujer], i) => {
  const o = persona({ mujer: !!mujer, poncho: [0x8a2a24, 0x5a2a1a, 0x7a3a2a, 0x3a3a5a, 0x6a1a1a][i % 5], falda: [0x2f6db0, 0xb02f5a, 0x2fa06a, 0xd08a2a][i % 4], saco: oficio.startsWith('Caficult') });
  const a = azar() * 6.28, r = 10 + azar() * 70, casa = new THREE.Vector3(PUEBLO.x + Math.sin(a) * r, 0, PUEBLO.z + Math.cos(a) * r);
  ponerEn(o, casa.x, casa.z); simplificar(o);
  const etiqueta = new THREE.Sprite(new THREE.SpriteMaterial({ map: cartel(nombre, 512, 96, 'rgba(10,10,10,0.6)'), depthTest: false })); etiqueta.scale.set(3.2, .6, 1); etiqueta.position.y = 2.7; etiqueta.visible = false; o.add(etiqueta);
  const com = i % 3 === 0 ? COMERCIA[(i / 3) % COMERCIA.length] : null;
  return { o, nombre, oficio, casa, dest: casa.clone(), etiqueta, comercio: com, humor: .4 + azar() * .5, espera: azar() * 5 };
});
// arriero con burro hacia la pista y niños en la plaza ya están en la lista; fauna:
const FAUNA = [];
function animal(tipo) {
  const g = new THREE.Group(); let alto = 1;
  const pata = (x, z, alto, grosor, color) => { const p = new THREE.Group(), m = caja(grosor, alto, grosor, color); m.position.y = -alto / 2; const pz = caja(grosor * 1.05, .1, grosor * 1.05, 0x1a1a1a); pz.position.y = -alto + .05; p.add(m, pz); p.position.set(x, alto, z); g.add(p); return p; };
  if (tipo === 'vaca') { // vaca criolla: marrón, overa (blanca y negra) o bayo
    const pelaje = [[0x7a4a2a, 0x5a341c], [0xf2efe8, 0x1e1e1e], [0xc8a878, 0x9a7a52], [0x3a2a22, 0x2a1e18]][Math.floor(azar() * 4)];
    const cu = caja(1.9, .95, .85, pelaje[0]); cu.position.y = 1.32; g.add(cu);
    for (let k = 0; k < 3; k++) { const mn = caja(.5 + azar() * .4, .6, .87, pelaje[1]); mn.position.set(-.6 + k * .55 + azar() * .1, 1.3 + (azar() - .5) * .2, 0); mn.scale.y = .6 + azar() * .5; if (pelaje[0] !== pelaje[1]) g.add(mn); }
    const cue = caja(.55, .5, .5, pelaje[0]); cue.position.set(1.08, 1.55, 0); cue.rotation.z = .5; const cab = caja(.5, .5, .42, pelaje[0]); cab.position.set(1.42, 1.62, 0); const hoc = caja(.24, .3, .36, 0xd8a8a0); hoc.position.set(1.72, 1.5, 0);
    for (const sz of [-1, 1]) { const cu2 = new THREE.Mesh(new THREE.ConeGeometry(.05, .3, 5), mat(0xf0ead8)); cu2.position.set(1.4, 1.95, sz * .2); cu2.rotation.x = sz * .6; const or = caja(.08, .14, .26, pelaje[0]); or.position.set(1.32, 1.75, sz * .3); g.add(cu2, or); }
    const ub = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), mat(0xe8b0a8)); ub.position.set(-.45, .82, 0); const co = cil(.03, .03, .8, pelaje[0], 4); co.position.set(-1.0, 1.15, 0); co.rotation.z = -.25; const pom = caja(.09, .2, .09, 0x1a1a1a); pom.position.set(-1.1, .72, 0);
    g.add(cue, cab, hoc, ub, co, pom); g.userData.patas = [pata(.7, .3, .88, .17, pelaje[0]), pata(.7, -.3, .88, .17, pelaje[0]), pata(-.72, .3, .88, .17, pelaje[0]), pata(-.72, -.3, .88, .17, pelaje[0])]; g.userData.cabeza = [cab, hoc, cue]; alto = 1.9; }
  if (tipo === 'cerdo') { // chancho criollo: negro, rosado o manchado
    const col = [0xe9b0a6, 0x2a2424, 0xd89a88][Math.floor(azar() * 3)];
    const cu = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 8), mat(col)); cu.scale.set(1.45, .9, .9); cu.position.y = .62; const cab = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), mat(col)); cab.position.set(.72, .66, 0);
    const ho = cil(.13, .15, .16, col === 0x2a2424 ? 0x4a3a3a : 0xd88a80, 10); ho.rotation.z = Math.PI / 2; ho.position.set(.98, .6, 0); const na = caja(.02, .05, .12, 0x3a2020); na.position.set(1.07, .6, 0);
    for (const sz of [-1, 1]) { const or = new THREE.Mesh(new THREE.ConeGeometry(.1, .2, 4), mat(col)); or.position.set(.7, .95, sz * .16); or.rotation.set(sz * .5, 0, -.5); g.add(or); }
    const co = new THREE.Mesh(new THREE.TorusGeometry(.06, .018, 4, 8, 4.5), mat(col)); co.position.set(-.73, .75, 0); co.rotation.y = Math.PI / 2;
    g.add(cu, cab, ho, na, co); g.userData.patas = [pata(.38, .2, .34, .11, col), pata(.38, -.2, .34, .11, col), pata(-.38, .2, .34, .11, col), pata(-.38, -.2, .34, .11, col)]; g.userData.cabeza = [cab, ho, na]; alto = .9; }
  if (tipo === 'burro') { const c = caja(1.4, .8, .6, 0x8a8478); c.position.y = 1; const h = caja(.5, .5, .4, 0x8a8478); h.position.set(.9, 1.45, 0); const o1 = caja(.08, .4, .1, 0x8a8478); o1.position.set(.95, 1.85, .12); const al = caja(.8, .5, .8, 0xb59a6a); al.position.y = 1.5; g.add(c, h, o1, al); for (const [x, z] of [[.5, .2], [.5, -.2], [-.5, .2], [-.5, -.2]]) { const p = caja(.14, .6, .14, 0x4a4a4a); p.position.set(x, .3, z); g.add(p); } }
  if (tipo === 'garza') { const bl = mat(0xf4f2ec), pi = mat(0xe0a020), pa = mat(0x2a2a2a); const c = new THREE.Mesh(new THREE.SphereGeometry(.28, 8, 6), bl); c.scale.set(1.5, .8, .8); c.position.y = .95;
    const cu = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .7, 6), bl); cu.position.set(.3, 1.35, 0); cu.rotation.z = -.35; const ca = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), bl); ca.position.set(.42, 1.7, 0);
    const pico = new THREE.Mesh(new THREE.ConeGeometry(.035, .32, 6), pi); pico.rotation.z = -Math.PI / 2; pico.position.set(.62, 1.68, 0);
    g.add(c, cu, ca, pico); for (const z of [-.08, .08]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .8, 4), pa); p.position.set(-.02, .4, z); g.add(p); } alto = 1.7; }
  if (tipo === 'perro') { const c = caja(.8, .35, .3, 0xc8a070); c.position.y = .45; const h = caja(.3, .3, .3, 0xc8a070); h.position.set(.5, .65, 0); g.add(c, h); alto = .5; }
  if (tipo === 'gallina') { const c = new THREE.Mesh(new THREE.SphereGeometry(.22, 6, 5), mat(azar() < .5 ? 0xf2efe8 : 0x8a4a2a)); c.position.y = .3; const cr = caja(.06, .1, .1, 0xc02a2a); cr.position.set(.18, .5, 0); g.add(c, cr); alto = .3; }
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
      if (!ok || COLISION.some(q => Math.hypot(q.x - x, q.z - z) < Math.hypot(w, d) / 2 + 6) || CORRALES.some(q => Math.hypot(q.x - x, q.z - z) < 50)) continue;
      cerco(x, z, w, d, rot); const corral = { x, z, w, d, rot }; CORRALES.push(corral); marcarMascara(x, z, w + 6, d + 6, rot, 4, 95); // potrero despejado: sin árboles, con pasto
      const n = 3 + Math.floor(azar() * 3); for (let i = 0; i < n; i++) { const an = animal('vaca'), [px, pz] = aMundo(x, z, rot, (azar() - .5) * (w - 4), (azar() - .5) * (d - 4)); ponerEn(an.g, px, pz); an.g.rotation.y = azar() * 6.28; FAUNA.push({ ...an, corral, base: new THREE.Vector3(px, 0, pz), dest: new THREE.Vector3(px, 0, pz), vel: .7, espera: azar() * 8 }); }
      return;
    }
  };
  potrero(PUEBLO.x, PUEBLO.z, 240, 380); potrero(PUEBLO.x, PUEBLO.z, 240, 420);
  for (const c of CASERIOS) potrero(c.x, c.z, c.r + 30, c.r + 140);
  CASAS.forEach((h, i) => { if (i % 3 !== 1) return;
    for (const sx of [1, -1]) { const cw = 5, cd = 4.2, [x, z] = aMundo(h.x, h.z, h.rot, sx * (h.w / 2 + cw / 2 + 1.4), -h.d / 2 + cd / 2);
      if (pendiente(x, z) > .45 || enCamino(x, z) > .02 || CASAS.some(o => o !== h && Math.hypot(o.x - x, o.z - z) < 9) || COLISION.some(q => !q.casa && Math.hypot(q.x - x, q.z - z) < 5)) continue;
      cerco(x, z, cw, cd, h.rot + Math.PI, 1.2); const corral = { x, z, w: cw, d: cd, rot: h.rot + Math.PI }; CORRALES.push(corral);
      for (let k = 0; k < 1 + (i % 2); k++) { const an = animal('cerdo'), [px, pz] = aMundo(x, z, corral.rot, (azar() - .5) * 2, (azar() - .5) * 1.6); ponerEn(an.g, px, pz); FAUNA.push({ ...an, corral, base: new THREE.Vector3(px, 0, pz), dest: new THREE.Vector3(px, 0, pz), vel: .6, espera: azar() * 6 }); }
      break; } });
}
{ const a = animal('burro'), x = FINCA.x + 40, z = FINCA.z + 25; ponerEn(a.g, x, z); FAUNA.push({ ...a, base: new THREE.Vector3(x, 0, z), dest: new THREE.Vector3(x, 0, z), vel: .8, espera: 3 }); }
// gavilanes planeando sobre las crestas y loros
const AVES = [];
for (let i = 0; i < 10; i++) {
  const g = new THREE.Group(), a1 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .5), mat(0x3a2a1a, { side: THREE.DoubleSide })), a2 = a1.clone(); a1.position.x = -.8; a2.position.x = .8; g.add(a1, a2);
  const cx = (azar() * 2 - 1) * 4000, cz = (azar() * 2 - 1) * 4000; escena.add(g); AVES.push({ g, a1, a2, cx, cz, r: 60 + azar() * 140, h: altura(cx, cz) + 120 + azar() * 200, f: azar() * 6.28, v: .15 + azar() * .15 });
}

/* ───────────── jugador ───────────── */
// protagonista propio de Limphoria: poncho verde con franja dorada, chullo rojo con pompón y bufanda dorada
function protagonista() {
  const g = persona({ poncho: 0x2f6b3a }); const [, , , , , ala, copa, cinta] = g.children; g.remove(ala, copa, cinta);
  const chullo = new THREE.Mesh(new THREE.ConeGeometry(.23, .42, 10), mat(0xb3262a)); chullo.position.y = 2.12;
  const banda = cil(.235, .235, .09, 0xf2efe8, 10); banda.position.y = 1.96; const pompon = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), mat(0xf2efe8)); pompon.position.y = 2.36;
  const orejas = [-1, 1].map(s => { const o = caja(.07, .22, .12, 0xb3262a); o.position.set(s * .2, 1.8, 0); return o; });
  const bufanda = new THREE.Mesh(new THREE.TorusGeometry(.2, .06, 6, 14), mat(0xd9b46a)); bufanda.rotation.x = Math.PI / 2; bufanda.position.y = 1.66;
  const punta = caja(.1, .35, .05, 0xd9b46a); punta.position.set(.12, 1.48, .2);
  const franja = cil(.505, .505, .07, 0xd9b46a, 6); franja.position.y = .82; const bolsa = caja(.32, .42, .16, 0x0d0d0d); bolsa.position.set(0, 1.4, -.24); const sello = caja(.2, .06, .01, 0xd9b46a); sello.position.set(0, 1.45, -.33);
  g.add(chullo, banda, pompon, ...orejas, bufanda, punta, franja, bolsa, sello); g.traverse(o => o.castShadow = true); return g;
}
const jugador = protagonista(); escena.add(jugador);
const J = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, suelo: true, agachado: false, aliento: 1, primera: false, agua: 'tierra', aire: 40, tSalp: 0 };
const AIRE_MAX = 40; jugador.rotation.order = 'YXZ';
const camAng = { yaw: Math.PI, pitch: .25, dist: 6.5 };

/* ───────────── avioneta ───────────── */
const avion = new THREE.Group();
{
  const pintura = c => new THREE.MeshPhongMaterial({ color: c, shininess: 70, specular: 0x555555 });
  const blanco = pintura(0xf4f4f0), oro = 0xd9b46a, vidrio = new THREE.MeshPhongMaterial({ color: 0x18242c, shininess: 120, specular: 0x99aabb }), negro = pintura(0x1a1a1a);
  // fuselaje torneado con la franja dorada y la palabra LIMPHORIA pintadas
  const perfil = [[.02, -6], [.16, -5.6], [.38, -4.2], [.6, -2.4], [.72, -.6], [.76, .8], [.72, 2.2], [.62, 3.2], [.5, 3.75], [.38, 4.05], [.02, 4.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const fuseG = new THREE.LatheGeometry(perfil, 28); fuseG.rotateX(Math.PI / 2); fuseG.scale(1, 1.12, 1);
  const pint = lienzo(1024, 512, (g, w, h) => {
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9c9c4'; g.fillRect(0, 0, w * .06, h); g.fillRect(w * .94, 0, w * .06, h);
    for (const u of [.25, .75]) { g.fillStyle = '#d9b46a'; g.fillRect(u * w - 22, h * .12, 44, h * .74); g.fillStyle = '#0d0d0d'; g.fillRect(u * w - 30, h * .12, 4, h * .74); g.fillRect(u * w + 26, h * .12, 4, h * .74);
      g.save(); g.translate(u * w + 64, h * .5); g.rotate(u < .5 ? -Math.PI / 2 : Math.PI / 2); g.fillStyle = '#0d0d0d'; g.font = '700 46px Overlock, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LIMPHORIA', 0, 0); g.restore(); }
    g.fillStyle = 'rgba(0,0,0,.25)'; for (const v of [.42, .62]) g.fillRect(0, h * v, w, 2);
  }, false);
  const fus = new THREE.Mesh(fuseG, new THREE.MeshPhongMaterial({ map: pint, shininess: 70, specular: 0x555555 })); fus.position.y = 1.7;
  // cabina: parabrisas y ventanas laterales
  const parab = new THREE.Mesh(new THREE.SphereGeometry(.74, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.3), vidrio); parab.scale.set(.98, .7, 1.7); parab.position.set(0, 2.15, 1.1);
  const lat = []; for (const s of [-1, 1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(.04, .5, 1.6), vidrio); v.position.set(s * .76, 2.15, .25); lat.push(v); }
  // ala alta con perfil, puntas de color y tirantes
  const alaG = new THREE.BoxGeometry(11.4, .16, 1.7, 10, 1, 4), ap = alaG.attributes.position; for (let k = 0; k < ap.count; k++) { const z = ap.getZ(k); ap.setY(k, ap.getY(k) + (1 - Math.pow(z / .85, 2)) * .08); }
  alaG.computeVertexNormals(); const ala = new THREE.Mesh(alaG, blanco); ala.position.set(0, 2.62, .6);
  const puntaR = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })); puntaR.position.set(-5.72, 2.62, .6);
  const puntaV = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0x20ff60 })); puntaV.position.set(5.72, 2.62, .6);
  const tir = []; for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.1, 6), blanco); t.position.set(s * 1.8, 1.9, .6); t.rotation.z = s * 1.05; tir.push(t); }
  // empenaje: deriva en flecha y estabilizador
  const deriva = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.9, 0), new THREE.Vector2(1.1, 1.7), new THREE.Vector2(.25, 1.7)]), { depth: .1, bevelEnabled: false }), blanco);
  deriva.rotation.y = -Math.PI / 2; deriva.position.set(.05, 2.05, -5.9);
  const franjaD = new THREE.Mesh(new THREE.BoxGeometry(.12, .2, 1.3), new THREE.MeshPhongMaterial({ color: oro, shininess: 90 })); franjaD.position.set(0, 3.1, -5.05);
  const estab = new THREE.Mesh(new THREE.BoxGeometry(3.8, .1, 1.1), blanco); estab.position.set(0, 1.95, -5.35);
  // morro, hélice y tren de aterrizaje con carenados
  const capot = new THREE.Mesh(new THREE.CylinderGeometry(.52, .66, .9, 20), pintura(0x2b2b2b)); capot.rotation.x = Math.PI / 2; capot.position.set(0, 1.7, 3.85);
  const helice = new THREE.Group(); const cono = new THREE.Mesh(new THREE.ConeGeometry(.22, .5, 16), pintura(0xd9b46a)); cono.rotation.x = Math.PI / 2; cono.position.z = .25;
  for (const s of [-1, 1]) { const pala = new THREE.Mesh(new THREE.BoxGeometry(.16, 1.15, .05), negro); pala.position.y = s * .62; pala.rotation.y = s * .25; helice.add(pala); }
  const disco = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0, depthWrite: false })); helice.add(cono, disco); helice.position.set(0, 1.7, 4.35);
  const ruedas = []; for (const [x, z, y] of [[-1.15, .55, .32], [1.15, .55, .32], [0, 3.3, .3]]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .18, 16), negro); r.rotation.z = Math.PI / 2; r.position.set(x, y, z);
    const car = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 8), blanco); car.scale.set(.6, .75, 1.6); car.position.set(x, y + .1, z);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, 1.2, 6), pintura(0x777777)); p.position.set(x * .6, y + .55, z); p.rotation.z = x ? Math.sign(x) * -.6 : 0; ruedas.push(r, car, p);
  }
  avion.add(fus, parab, ...lat, ala, puntaR, puntaV, ...tir, deriva, franjaD, estab, capot, helice, ...ruedas); avion.traverse(o => { if (o.isMesh && o !== disco) o.castShadow = true; });
  avion.userData.helice = helice; avion.userData.disco = disco; escena.add(avion);
}
const A = { vel: 0, acel: 0, enSuelo: true, caida: 0, cam: 0, oy: 0, op: 0 };
const EJE_Y = new THREE.Vector3(0, 1, 0);
const fwd = new THREE.Vector3(), arriba = new THREE.Vector3(), derecha = new THREE.Vector3();
function avionEnPista() {
  const x = PISTA.x - Math.cos(PISTA.ang) * (PISTA.largo / 2 - 30), z = PISTA.z - Math.sin(PISTA.ang) * (PISTA.largo / 2 - 30);
  avion.position.set(x, altura(x, z), z); avion.quaternion.setFromEuler(new THREE.Euler(0, Math.PI / 2 - PISTA.ang, 0)); A.vel = 0; A.acel = 0; A.enSuelo = true; A.caida = 0;
}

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
  if (E.modo === 'avion') { A.oy = clamp(A.oy - dx * .006, -Math.PI, Math.PI); A.op = clamp(A.op + dy * .004, -.25, .9); return; } // mirar alrededor de la avioneta
  camAng.yaw -= dx * .0045; camAng.pitch = clamp(camAng.pitch + dy * .0035, -.6, 1.2);
}
// ── táctil: eventos de toque con identificador propio por dedo ──
// dedo en la mitad izquierda = joystick donde toque; cualquier otro dedo libre = mover la vista.
// Cada evento verifica la lista real de dedos en pantalla, así ningún estado queda trabado.
const JOY = { x: 0, y: 0, id: null, cx: 0, cy: 0 };
const VISTA = { id: null, x: 0, y: 0 };
const joyEl = $('#joy'), joyP = joyEl.querySelector('i');
function joyInicio(id, x, y) { JOY.id = id; JOY.cx = x; JOY.cy = y; joyEl.style.left = (x - 75) + 'px'; joyEl.style.top = (y - 75) + 'px'; joyEl.style.bottom = 'auto'; joyEl.classList.add('activo'); joyMover(x, y); }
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
const OPC = (() => { try { return Object.assign({ vuelo: 'real', mando: 'botones', invertir: false }, JSON.parse(localStorage.getItem('limphoria-opc')) || {}); } catch { return { vuelo: 'real', mando: 'botones', invertir: false }; } })();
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

function tecla(k) {
  if (!jugando) return;
  if (k === 'Escape') return cerrarPaneles();
  if (k === 'KeyI') return abrir('#inventario', pintarInventario);
  if (k === 'KeyM') return abrir('#mapa', pintarMapaGrande);
  if (panelAbierto()) return;
  if (E.modo === 'pie') {
    if (k === 'KeyV') { J.primera = !J.primera; }
    if (k === 'KeyC' && J.agua !== 'nado' && J.agua !== 'buceo') { J.agachado = !J.agachado; }
    if (k === 'KeyE' || k === 'KeyF' || k === 'Enter' || k === 'usar') { // una sola tecla de acción para todo
      if (J.burro) return desmontar();
      const c = cercano(); if (!c) return; if (c.tipo === 'avion') return subir(); if (c.tipo === 'burro') return montar(c.a); return conversar(c); }
    if (k === 'KeyP') modoFoto = !modoFoto;
  } else {
    if (k === 'KeyC' || k === 'KeyV') A.cam = (A.cam + 1) % 2;
    if ((k === 'KeyE' && OPC.vuelo !== 'real') || k === 'KeyF' || k === 'Enter' || k === 'usar') { if (A.enSuelo && A.vel < 3) bajar(); else aviso('Aterriza y frena para bajar', 1600); }
  }
}
let modoFoto = false;
function montar(a) { J.burro = a; a.montado = true; J.agachado = false; aviso('Montado en el burro · E o «Usar» para bajar', 2400); }
function desmontar() { const a = J.burro; if (!a) return; a.montado = false; a.dest.copy(a.g.position); a.base.copy(a.g.position); J.burro = null; J.pos.x += Math.cos(J.yaw) * 1.4; J.pos.z -= Math.sin(J.yaw) * 1.4; jugador.position.y = J.pos.y; }

/* ───────────── subir y bajar ───────────── */
function subir() { E.modo = 'avion'; soltarTodo(); A.oy = A.op = 0; jugador.visible = false; $('#vuelo').hidden = false; $('#tactil').classList.add('en-aire'); $('#teclas').classList.add('en-aire'); document.exitPointerLock?.(); aplicarOpc(); if (INCL.on) calibrar();
  aviso(OPC.vuelo === 'real' ? (TACTIL ? (INCL.on ? 'Sube la palanca del motor y, pasando 100 km/h, inclina el celular hacia ti para despegar' : 'Sube la palanca del motor y, pasando 100 km/h, joystick arriba para despegar') : 'Shift sube el motor · pasando 100 km/h sube la nariz con ' + (OPC.invertir ? 'S' : 'W') + ' · B frenos') : (TACTIL ? 'Joystick arriba: despegar y subir · a los lados: girar' : 'W o ↑ despega y sube · S baja · A/D gira · Shift turbo · E bajar'), 4800); }
function bajar() {
  { // bajas por el costado izquierdo, lejos del ala, y la cámara mira desde afuera
    const lado = new THREE.Vector3(1, 0, 0).applyQuaternion(avion.quaternion).setY(0).normalize(); J.pos.copy(avion.position).addScaledVector(lado, 8.5); J.pos.y = altura(J.pos.x, J.pos.z); J.vel.set(0, 0, 0);
    camAng.yaw = Math.atan2(lado.x, lado.z); camAng.pitch = .2; camara.position.set(J.pos.x + lado.x * 6, J.pos.y + 3, J.pos.z + lado.z * 6); }
  E.modo = 'pie'; jugador.visible = true; $('#vuelo').hidden = true; $('#tactil').classList.remove('en-aire'); $('#teclas').classList.remove('en-aire'); A.acel = 0;
  if (Math.hypot(avion.position.x - PUEBLO.x, avion.position.z - PUEBLO.z) < 500) cumplir('aterriza');
}

/* ───────────── comercio ───────────── */
let socio = null;
function cercano() {
  let best = null, bd = 4.2;
  for (const t of TIENDAS) { const d = Math.hypot(t.pos.x - J.pos.x, t.pos.z - J.pos.z); if (d < bd) { bd = d; best = { tipo: 'tienda', t }; } }
  if (best) return best; // la tienda tiene prioridad si estás en su puerta
  for (const n of NPCS) { const d = Math.hypot(n.o.position.x - J.pos.x, n.o.position.z - J.pos.z); if (d < bd) { bd = d; best = { tipo: 'npc', n }; } }
  if (!best && avion.position.distanceTo(J.pos) < 9.5) best = { tipo: 'avion' };
  if (!best && !J.burro) for (const a of FAUNA) if (a.tipo === 'burro' && a.g.position.distanceTo(J.pos) < 3.2) { best = { tipo: 'burro', a }; break; }
  return best;
}
function conversar(c) {
  if (c.tipo === 'tienda') { const L = LUGAR_TIENDA[c.t.id]; socio = { nombre: c.t.nombre, oficio: L.oficio, vende: L.vende, compra: L.compra, trueque: L.trueque, dialogo: L.dialogo[Math.floor(azar() * L.dialogo.length)], humor: L.humor, id: c.t.id }; }
  else { const n = c.n; n.o.lookAt(J.pos.x, n.o.position.y, J.pos.z);
    socio = n.comercio ? { nombre: n.nombre, oficio: n.oficio + ' · comercia', vende: [n.comercio[1]], compra: [n.comercio[0]], trueque: [[n.comercio[0], 1, n.comercio[1], n.comercio[1] === 'panela' ? 3 : 2]], dialogo: LINEAS[Math.floor(azar() * LINEAS.length)] + ' ¿Hacemos un trato?', humor: n.humor, id: 'npc' }
      : { nombre: n.nombre, oficio: n.oficio, vende: [], compra: [], trueque: [], dialogo: LINEAS[Math.floor(azar() * LINEAS.length)], humor: n.humor, id: 'npc' }; }
  abrir('#tienda', pintarTienda);
}
const ofertas = {};
function pintarTienda(msg = '') {
  const s = socio, f = factorPrecio();
  $('#t-nombre').textContent = s.nombre; $('#t-oficio').textContent = s.oficio; $('#t-dialogo').textContent = '«' + s.dialogo + '»';
  $('#t-vende').innerHTML = s.vende.map(id => { const it = ITEMS[id], p = ofertas[id] ?? it.p * f; return `<li><span>${it.i} ${it.n}</span><em>${fmt(p)}</em><button data-comprar="${id}">Comprar</button><button class="reg" data-regatear="${id}">Regatear</button></li>`; }).join('') || '<li><span>Hoy no vende nada.</span></li>';
  $('#t-compra').innerHTML = s.compra.map(id => { const it = ITEMS[id], p = it.p * .8 / f; return `<li><span>${it.i} ${it.n} <small>(tienes ${E.inv[id] || 0})</small></span><em>${fmt(p)}</em><button data-vender="${id}" ${E.inv[id] ? '' : 'disabled'}>Vender</button></li>`; }).join('') || '<li><span>No compra nada.</span></li>';
  $('#t-trueque-sec').hidden = !s.trueque.length;
  $('#t-trueque').innerHTML = s.trueque.map(([a, qa, b, qb], i) => `<li><span>${qa} ${ITEMS[a].u} ${ITEMS[a].i} ${ITEMS[a].n} → ${qb} ${ITEMS[b].i} ${ITEMS[b].n}</span><button data-trueque="${i}" ${(E.inv[a] || 0) >= qa ? '' : 'disabled'}>Cambiar</button></li>`).join('');
  $('#t-msg').textContent = msg; $('#t-rep').textContent = E.rep;
  $('#t-hora-mercado').textContent = E.hora >= 6 && E.hora < 10 ? 'Mercado de la mañana: mejores precios' : '';
}
$('#tienda').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !socio) return; const f = factorPrecio();
  if (b.dataset.comprar) { const id = b.dataset.comprar, p = ofertas[id] ?? ITEMS[id].p * f; if (E.dinero < p) return pintarTienda('No te alcanza la plata.'); E.dinero -= p; agregar(id, 1); delete ofertas[id]; E.rep = clamp(E.rep + 1, 0, 100); if (id === 'queso_m') cumplir('queso'); actualizarHUD(); guardar(); return pintarTienda(`Compraste ${ITEMS[id].n}. ¡Gracias, vuelva pronto!`); }
  if (b.dataset.vender) { const id = b.dataset.vender, p = ITEMS[id].p * .8 / f; agregar(id, -1); E.dinero += p; actualizarHUD(); guardar(); return pintarTienda(`Vendiste ${ITEMS[id].n} por ${fmt(p)}.`); }
  if (b.dataset.trueque) { const [a, qa, c, qc] = socio.trueque[+b.dataset.trueque]; agregar(a, -qa); agregar(c, qc); E.rep = clamp(E.rep + 2, 0, 100); if ((a === 'cafe' && c === 'panela')) cumplir('trueque'); guardar(); return pintarTienda(`Trato hecho: ${qc} ${ITEMS[c].n} por tu ${ITEMS[a].n}.`); }
  if (b.dataset.regatear) {
    const id = b.dataset.regatear, base = ITEMS[id].p * f, actual = ofertas[id] ?? base, propuesta = actual * .82, tolerancia = .1 + socio.humor * .15;
    if (propuesta >= base * (1 - tolerancia)) { ofertas[id] = propuesta; return pintarTienda(`«Ya, ya, por ser usted: ${fmt(propuesta)}.»`); }
    if (propuesta >= base * .62) { ofertas[id] = (propuesta + actual) / 2; return pintarTienda(`«Ni pa usted ni pa mí: ${fmt(ofertas[id])}, ¿le parece?»`); }
    E.rep = clamp(E.rep - 5, 0, 100); guardar(); return pintarTienda('«¡Ay, no, eso ya es abuso!» Se ofendió un poquito (−5 de reputación).');
  }
});
function pintarInventario() {
  const ids = Object.keys(E.inv);
  $('#inv-lista').innerHTML = ids.length ? ids.map(id => `<li><i>${ITEMS[id].i}</i><b>${ITEMS[id].n}</b><span>${E.inv[id]} ${ITEMS[id].u} · ${fmt(ITEMS[id].p * E.inv[id])}</span></li>`).join('') : '<li>Tu alforja está vacía.</li>';
  $('#inv-peso').textContent = ids.reduce((s, id) => s + ITEMS[id].kg * E.inv[id], 0).toFixed(1); $('#inv-valor').textContent = fmt(ids.reduce((s, id) => s + ITEMS[id].p * E.inv[id], 0));
}
const panelAbierto = () => [...document.querySelectorAll('.panel')].some(p => !p.hidden);
function abrir(sel, pintar) { if (!$(sel).hidden) return cerrarPaneles(); cerrarPaneles(); soltarTodo(); pintar(); $(sel).hidden = false; document.exitPointerLock?.(); }
function cerrarPaneles() { document.querySelectorAll('.panel').forEach(p => p.hidden = true); }
document.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', cerrarPaneles));
$('#minimapa').addEventListener('click', () => jugando && abrir('#mapa', pintarMapaGrande));

/* ───────────── mapas ───────────── */
const relieve = document.createElement('canvas'); relieve.width = relieve.height = N;
{
  const g = relieve.getContext('2d'), d = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const h = ALT[i], s = clamp((ALT[i] - (ALT[i + 1] ?? h)) * .06 + .5, 0, 1), t = (h - META.min) / (META.max - META.min);
    const r = RIO[i] > .35; d.data.set(r ? [70, 130, 170, 255] : [40 + t * 120 * s + 30 * s, 70 + t * 90 * s + 40 * s, 40 + t * 50 * s + 10 * s, 255], i * 4); }
  g.putImageData(d, 0, 0);
  // caminos reales: carreteras más claras y gruesas, trochas finas
  g.lineCap = g.lineJoin = 'round';
  for (const L of [...CAMINOS.LINEAS].sort((a, b) => b.t - a.t)) { g.strokeStyle = L.t <= 1 ? 'rgba(240,215,160,.95)' : L.t <= 2 ? 'rgba(220,195,150,.85)' : 'rgba(205,185,150,.7)'; g.lineWidth = L.t <= 1 ? 1.6 * N / 400 : N / 400;
    g.beginPath(); for (let i = 0; i < L.p.length; i += 2) { const x = (L.p[i] + MITAD) / CELDA, z = (L.p[i + 1] + MITAD) / CELDA; i ? g.lineTo(x, z) : g.moveTo(x, z); } g.stroke(); }
}
const aMapa = (x, z, W) => [(x + MITAD) / META.tamano_m * W, (z + MITAD) / META.tamano_m * W];
function dibujarMapa(cv, zoom) {
  const g = cv.getContext('2d'), W = cv.width, yo = E.modo === 'avion' ? avion.position : J.pos;
  g.save(); g.fillStyle = '#111'; g.fillRect(0, 0, W, W);
  if (zoom) { const esc = W / (2400 / CELDA); g.translate(W / 2, W / 2); g.scale(esc, esc); g.translate(-(yo.x + MITAD) / CELDA, -(yo.z + MITAD) / CELDA); g.drawImage(relieve, 0, 0); g.restore(); g.save(); }
  else g.drawImage(relieve, 0, 0, W, W);
  const pto = (x, z, c, r, t) => { let [px, py] = aMapa(x, z, W); if (zoom) { px = W / 2 + (x - yo.x) / 2400 * W; py = W / 2 + (z - yo.z) / 2400 * W; } g.fillStyle = c; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); if (t) { g.fillStyle = '#f4f4f2'; g.font = '500 13px Jost'; g.fillText(t, px + r + 3, py + 4); } };
  pto(PUEBLO.x, PUEBLO.z, '#d9b46a', zoom ? 4 : 6, !zoom && NOMBRE_PUEBLO); for (const c of CASERIOS) pto(c.x, c.z, '#cfe3c0', zoom ? 2.5 : 4, !zoom && c.nombre); pto(CUMBRE.x, CUMBRE.z, '#e8e0d0', zoom ? 3 : 5, !zoom && `Cumbre ${Math.round(CUMBRE.y)} m`);
  let [px, py] = zoom ? [W / 2, W / 2] : aMapa(yo.x, yo.z, W); const dir = E.modo === 'avion' ? fwd : new THREE.Vector3(Math.sin(J.yaw), 0, Math.cos(J.yaw)), a = Math.atan2(dir.x, -dir.z);
  g.translate(px, py); g.rotate(a); g.fillStyle = '#ff5a3c'; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(-5, 6); g.fill(); g.restore();
}
function pintarMapaGrande() { dibujarMapa($('#mapa-grande'), false); }

/* ───────────── HUD ───────────── */
let avisoT;
function aviso(t, ms) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(avisoT); if (ms) avisoT = setTimeout(() => a.hidden = true, ms); }
const nombreZona = (x, z, h) => { if (Math.hypot(x - FINCA.x, z - FINCA.z) < 130) return 'Finca Limphoria'; for (const c of CASERIOS) if (Math.hypot(x - c.x, z - c.z) < c.r + 60) return c.nombre; const sb = SIEMBRAS.find(p => Math.hypot(x - p.x, z - p.z) < Math.max(p.lu, p.lv) / 2); if (sb) return sb.n; const dp = Math.hypot(x - PUEBLO.x, z - PUEBLO.z); if (dp < 260) return NOMBRE_PUEBLO; if (h > 2450) return 'Pajonal de las cumbres'; if (h > 1900) return 'Bosque de neblina'; if (h > 900) return 'Cafetales de Lalaquiz'; return 'Valle del río'; };
function actualizarHUD() {
  const yo = E.modo === 'avion' ? avion.position : J.pos, hh = Math.floor(E.hora), mm = Math.floor((E.hora - hh) * 60);
  $('#dinero').textContent = fmt(E.dinero); $('#hora').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${CLIMA.nombre}`;
  $('#altitud').textContent = `${Math.round(yo.y).toLocaleString('es-PE')} m`; $('#zona').textContent = nombreZona(yo.x, yo.z, altura(yo.x, yo.z));
}

/* ───────────── día y noche ───────────── */
const solDir = new THREE.Vector3();
function cielos() {
  const t = (E.hora - 6) / 12 * Math.PI, elev = Math.sin(t) * 1.2 - .05, az = -1.1 + (E.hora - 6) / 12 * 1.4;
  solDir.setFromSphericalCoords(1, Math.PI / 2 - elev, az); su.sunPosition.value.copy(solDir);
  const dia = clamp(elev * 3 + .3, 0, 1), dorado = clamp(1 - Math.abs(elev - .12) * 6, 0, 1);
  sol.intensity = 3.2 * clamp(elev * 4, 0, 1); sol.color.setRGB(1, lerp(.95, .72, dorado), lerp(.86, .5, dorado));
  hemi.intensity = 1.25 + .4 * dia; renderer.toneMappingExposure = lerp(.78, .95, dia);
  escena.fog.color.setRGB(lerp(.12, .66, dia) + dorado * .1, lerp(.16, .76, dia), lerp(.28, .84, dia) - dorado * .05); if (dia < .3) hemi.color.setRGB(.6, .72, 1); else hemi.color.setHex(0xcfe3ff);
  const luz = new THREE.Color().setRGB(lerp(.25, 1, dia), lerp(.27, lerp(1, .85, dorado), dia), lerp(.35, lerp(1, .78, dorado), dia));
  nubesAltas.malla.material.uniforms.uLuz.value.copy(luz); marNubes.malla.material.uniforms.uLuz.value.copy(luz); nubesFinca.malla.material.uniforms.uLuz.value.copy(luz);
  marNubes.malla.material.uniforms.uOpac.value = Math.max(.5, clamp(1 - (E.hora - 8) / 2.5, 0, 1) + clamp((E.hora - 18.5) / 2, 0, .6)); // el mar de nubes nunca se va del todo
  for (const l of LUCES) l.material.color.setHex(dia < .35 ? 0xffc46a : 0x332a10); HALO.U.uNoche.value = clamp((.45 - dia) / .3, 0, 1);
  for (const m of LUZ_CASA) m.emissive?.setHex(dia < .4 ? (m.transparent ? 0x6a4a1c : 0xffc46a) : 0x000000);
  if (POST) { POST.bloom.strength = lerp(.55, .32, dia); POST.grado.uniforms.uNoche.value = 1 - dia; }
  { const c = CLIMA.ahora, gris = c.nub * .55 + c.niebla * .3;
    sol.intensity *= 1 - c.nub * .75; hemi.intensity *= 1 - c.nub * .25; renderer.toneMappingExposure *= 1 - c.lluvia * .18;
    const l = (escena.fog.color.r + escena.fog.color.g + escena.fog.color.b) / 3; escena.fog.color.lerp(new THREE.Color(l * .92, l * .95, l), gris);
    su.turbidity.value = 6 + c.nub * 12; su.rayleigh.value = 1.6 - c.nub; NIEBLA.uNbF.value = .55 + c.niebla * .45; NIEBLA.uNbEsc.value = 420 + c.niebla * 500;
    CLIMA.U.uCol.value.copy(escena.fog.color).multiplyScalar(1.15);
    nubesAltas.malla.material.uniforms.uLuz.value.multiplyScalar(1 - c.nub * .4); }
}

/* ───────────── clima: despejado, nublado, llovizna, lluvia y neblina, con transiciones suaves ───────────── */
const CLIMA = (() => {
  const ESTADOS = { despejado: { nub: 0, lluvia: 0, niebla: 0 }, nublado: { nub: .7, lluvia: 0, niebla: .15 }, llovizna: { nub: .8, lluvia: .35, niebla: .35 }, lluvia: { nub: 1, lluvia: 1, niebla: .5 }, neblina: { nub: .5, lluvia: 0, niebla: 1 } };
  const SIGUE = { despejado: ['despejado', 'nublado', 'nublado', 'neblina'], nublado: ['despejado', 'llovizna', 'lluvia', 'neblina'], llovizna: ['nublado', 'lluvia', 'despejado'], lluvia: ['llovizna', 'nublado'], neblina: ['despejado', 'nublado', 'llovizna'] };
  const NOMBRE = { despejado: 'Despejado', nublado: 'Nublado', llovizna: 'Llovizna', lluvia: 'Lluvia', neblina: 'Neblina' };
  const ahora = { nub: 0, lluvia: 0, niebla: 0 }; let estado = 'despejado', resta = 90 + Math.random() * 90;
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
  return {
    get estado() { return estado; }, get nombre() { return NOMBRE[estado]; }, ahora, U, lineas,
    cambiar(e) { estado = e; resta = 120 + Math.random() * 150; if (jugando) toast('Cambia el clima', NOMBRE[e]); },
    update(dt, cam, bajoAgua) {
      resta -= dt; if (resta < 0) { const l = SIGUE[estado]; this.cambiar(l[Math.floor(Math.random() * l.length)]); }
      const o = ESTADOS[estado], k = 1 - Math.exp(-dt / 12); for (const c in ahora) ahora[c] = lerp(ahora[c], o[c], k);
      U.uT.value += dt; U.uCam.value.copy(cam); U.uI.value = ahora.lluvia * (cam.y - altura(cam.x, cam.z) < 600 ? 1 : 0);
      lineas.visible = U.uI.value > .02 && !bajoAgua;
    },
  };
})();

/* ───────────── calidad en tiempo real ───────────── */
// resolución dinámica (escala del lienzo entre escalaMin y 1 para sostener el tiempo por cuadro), límite de FPS,
// prueba de 3 s en la pantalla de inicio y panel de Ajustes. El relieve se elige al cargar (cambiarlo pide recargar).
const CAL = { base: Math.min(devicePixelRatio, Q.pixelMax), escala: 1, costo: 16, tAjuste: 0, muestras: null, prueba: null, celdasCargadas: Q.terrenoCeldas };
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
  CAL.base = Math.min(devicePixelRatio, Q.pixelMax); CAL.escala = 1; ratio = CAL.base; renderer.setPixelRatio(ratio);
  const sombras = n !== 'baja';
  if (renderer.shadowMap.enabled !== sombras) { renderer.shadowMap.enabled = sombras; sol.castShadow = sombras; escena.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
  if (sol.shadow.mapSize.x !== Q.sombra.mapa) { sol.shadow.mapSize.set(Q.sombra.mapa, Q.sombra.mapa); sol.shadow.map?.dispose(); sol.shadow.map = null; }
  { const e = Q.sombra.extension; Object.assign(sol.shadow.camera, { left: -e, right: e, top: e, bottom: -e }); sol.shadow.camera.updateProjectionMatrix(); }
  blobs.malla.visible = !sombras;
  nubesAltas.malla.geometry.instanceCount = Math.min(Q.nubes, nubesAltas.puntos.length);
  VEG?.setNivel(n); AGUA.setCalidad(Q.agua); POST.armar(Q);
  pintarAjustes();
}
const fpsTope = () => (MOVIL && Q.fpsMaxMovil) || Q.fpsMax;
function resolucionDinamica(dt) {
  CAL.tAjuste += dt; if (CAL.tAjuste < .5) return; CAL.tAjuste = 0;
  const obj = Math.max(Q.msObjetivo, fpsTope() ? 1000 / fpsTope() : 0); let e = CAL.escala;
  if (CAL.costo > obj * 1.12) e = Math.max(Q.escalaMin, e - .05); else if (CAL.costo < obj * 1.02) e = Math.min(1, e + .025);
  if (e !== CAL.escala) { CAL.escala = e; ratio = CAL.base * e; renderer.setPixelRatio(ratio); POST.tamPost(); }
}
function pintarAjustes() {
  const sel = $('#aj-calidad'); if (!sel) return; sel.value = forzada() || guardada();
  const pr = CAL.prueba ? ` · prueba de 3 s: ${CAL.prueba.p50.toFixed(1)} ms por cuadro` : '';
  $('#aj-info').textContent = `Nivel en uso: ${Q.nombre} · resolución ${Math.round(CAL.escala * 100)} % · ${Math.round(fpsProm)} FPS${fpsTope() ? ' (tope ' + fpsTope() + ')' : ''}\nGPU: ${DISP.gpu} · ${DISP.memoria} GB · ${DISP.nucleos} núcleos${pr}`;
  $('#aj-nota').hidden = Q.terrenoCeldas === CAL.celdasCargadas;
}
{
  const sel = $('#aj-calidad');
  sel.addEventListener('change', () => { const v = sel.value; guardarCalidad(v); if (forzada()) history.replaceState(null, '', location.pathname); aplicarCalidad(v === 'auto' ? (CAL.prueba?.nivel || DISP.nivel) : v); });
  $('#aj-recargar').addEventListener('click', () => location.reload());
  const verFps = (() => { try { return localStorage.getItem('limphoria-fps') === '1'; } catch { return false; } })(); $('#aj-fps').checked = verFps; $('#fps').hidden = !verFps;
  $('#aj-fps').addEventListener('change', e => { $('#fps').hidden = !e.target.checked; try { localStorage.setItem('limphoria-fps', e.target.checked ? '1' : '0'); } catch {} });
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
}

/* ───────────── bucle ───────────── */
let AGUA_EST = { bajo: false }, VEG = null, HUMO = null;
let jugando = false, ultimo = performance.now(), fpsProm = 60, tAcum = 0, tGuardar = 0, tiempo = 0;
const reloj = new THREE.Vector3(), tmp = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const objetivoCam = new THREE.Vector3();

function pasoJugador(dt) {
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
  const sl = pendiente(J.pos.x, J.pos.z); if (sl > .78 && J.suelo) { const e = 2, gx = altura(J.pos.x + e, J.pos.z) - altura(J.pos.x - e, J.pos.z), gz = altura(J.pos.x, J.pos.z + e) - altura(J.pos.x, J.pos.z - e); J.vel.x -= gx * 2 * dt * 6; J.vel.z -= gz * 2 * dt * 6; }
  const W = AGUA.aguaEn(J.pos.x, J.pos.z), fondoW = altura(J.pos.x, J.pos.z), honda = W.superficieY - fondoW;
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
    if (m > .1) { const fx = J.pos.x + Math.sin(J.yaw) * 1.2, fz = J.pos.z + Math.cos(J.yaw) * 1.2, hf = altura(fx, fz); if (hf > W.superficieY - .6 && hf < W.superficieY + 1.3 && J.pos.y > W.superficieY - 2) { J.pos.y = lerp(J.pos.y, hf, 1 - Math.exp(-dt * 4)); } }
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
  for (const c of COLISION) { const dx = J.pos.x - c.x, dz = J.pos.z - c.z, u = dx * c.c - dz * c.s, w = dx * c.s + dz * c.c; if (Math.abs(u) < c.w && Math.abs(w) < c.d) { const pu = c.w - Math.abs(u), pw = c.d - Math.abs(w); let nu = u, nw = w; if (pu < pw) nu = Math.sign(u) * c.w; else nw = Math.sign(w) * c.d; J.pos.x = c.x + nu * c.c + nw * c.s; J.pos.z = c.z - nu * c.s + nw * c.c; } }
  if (avion.position.distanceTo(J.pos) < 3.5) { tmp.subVectors(J.pos, avion.position).setY(0).setLength(3.5); J.pos.x = avion.position.x + tmp.x; J.pos.z = avion.position.z + tmp.z; }
  J.pos.x = clamp(J.pos.x, -MITAD + 70, MITAD - 70); J.pos.z = clamp(J.pos.z, -MITAD + 70, MITAD - 70);
  const suelo = sueloEn(J.pos.x, J.pos.z, J.pos.y); if (J.pos.y <= suelo) { J.pos.y = suelo; J.vel.y = 0; J.suelo = true; }
  CASA_ACTUAL = dentroDeCasa(J.pos.x, J.pos.z, J.pos.y);
  if (CASA_ACTUAL) { luzCasa.position.set(CASA_ACTUAL.x, CASA_ACTUAL.piso + CASA_ACTUAL.h - .7, CASA_ACTUAL.z); luzCasa.intensity = lerp(luzCasa.intensity, 14 + 10 * HALO.U.uNoche.value, 1 - Math.exp(-dt * 4)); }
  else luzCasa.intensity = Math.max(0, luzCasa.intensity - dt * 30);
  const nada = J.agua === 'nado' || J.agua === 'buceo', vh = Math.hypot(J.vel.x, J.vel.z);
  jugador.position.copy(J.pos); jugador.rotation.y = J.yaw; jugador.scale.y = J.agachado ? .72 : 1;
  if (J.burro) { const b = J.burro.g; b.position.set(J.pos.x, J.pos.y, J.pos.z); b.rotation.y = J.yaw - Math.PI / 2; b.position.y += Math.abs(Math.sin(tiempo * 9)) * Math.min(1, Math.hypot(J.vel.x, J.vel.z) / 6) * .08; jugador.position.y += .95; }
  jugador.rotation.x = lerp(jugador.rotation.x, nada ? (J.agua === 'buceo' ? clamp(1.25 - J.vel.y * .35, .3, 2.2) : vh > .5 ? 1.15 : .25) : 0, 1 - Math.exp(-dt * 5));
  if (J.burro) animarPasos(jugador, 0, 0); else if (nada) { jugador.position.y += Math.sin(jugador.rotation.x) * .9 * (J.agua === 'nado' ? 1 : 0); animarPasos(jugador, tiempo * 1.6, Math.min(1, vh / 2 + .3)); } else animarPasos(jugador, tiempo, vh / 4);
  if (Math.hypot(J.pos.x - CUMBRE.x, J.pos.z - CUMBRE.z) < 25) { cumplir('cumbre'); logro('cumbre', 'Altura sin límite'); }
  // cámara
  if (J.primera) { camara.position.set(J.pos.x, J.pos.y + (J.agachado ? 1.2 : 1.72), J.pos.z); camara.rotation.set(0, 0, 0); camara.up.set(0, 1, 0); camara.quaternion.setFromEuler(new THREE.Euler(-camAng.pitch * .8, camAng.yaw, 0, 'YXZ')); jugador.visible = false; }
  else {
    jugador.visible = true; camara.up.set(0, 1, 0); const d = camAng.dist, cy = Math.cos(camAng.pitch);
    const ojo = J.agua === 'buceo' ? .9 : J.agua === 'nado' ? 1.4 : 1.6; objetivoCam.set(J.pos.x + Math.sin(camAng.yaw) * d * cy, J.pos.y + ojo + Math.sin(camAng.pitch) * d, J.pos.z + Math.cos(camAng.yaw) * d * cy);
    objetivoCam.y = Math.max(objetivoCam.y, sueloEn(objetivoCam.x, objetivoCam.z, objetivoCam.y) + .6);
    { // la cámara no atraviesa paredes ni el techo: se acerca al jugador si algo se interpone
      const hx = J.pos.x, hy = J.pos.y + 1.5, hz = J.pos.z, t = camLibre(hx, hy, hz, objetivoCam.x, objetivoCam.y, objetivoCam.z);
      if (t < 1) objetivoCam.set(hx + (objetivoCam.x - hx) * t, hy + (objetivoCam.y - hy) * t, hz + (objetivoCam.z - hz) * t);
      if (CASA_ACTUAL) objetivoCam.y = Math.min(objetivoCam.y, CASA_ACTUAL.piso + CASA_ACTUAL.h - .3);
    }
    camara.position.lerp(objetivoCam, 1 - Math.exp(-dt * (CASA_ACTUAL || camAcerca ? 25 : 12))); camara.lookAt(J.pos.x, J.pos.y + (J.agua === 'buceo' ? .8 : 1.4), J.pos.z);
  }
  // indicaciones
  const c = J.burro ? null : cercano(); if (TACTIL) { const t = J.burro ? 'Bajar' : c?.tipo === 'avion' ? 'Subir' : c?.tipo === 'burro' ? 'Montar' : c ? 'Hablar' : 'Usar'; const bu = $('#tactil .a-pie [data-k=usar] span'); if (bu.textContent !== t) bu.textContent = t; }
  if (c?.tipo === 'burro') aviso((TACTIL ? 'Toca «Montar»' : 'E') + ' · montar el burro'); else if (c?.tipo === 'avion') aviso(TACTIL ? 'Toca «Subir» para entrar a la avioneta' : 'Presiona E para subir a la avioneta'); else if (c) aviso((TACTIL ? 'Toca «Usar»' : 'E') + ' · ' + (c.tipo === 'tienda' ? c.t.nombre : c.n.nombre + (c.n.comercio ? ' · comercia' : ''))); else if (!$('#aviso').dataset.fijo) $('#aviso').hidden = true;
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
    if (!A.enSuelo && (vVert > 6 || alab > .4 || fwd.y < -.22 || !plano || A.vel > 58)) return choque();
    if (A.enSuelo && !plano && A.vel > 6) return choque();
    if (!A.enSuelo) { const fi = Math.hypot(x - FINCA.x, z - FINCA.z) < 260; const pu = Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 500; aviso(fi ? 'Aterrizaste en tu finca, entre las nubes' : pu ? 'Aterrizaste junto a ' + NOMBRE_PUEBLO : 'Buen aterrizaje', 1800); logro('aterrizaje', 'Manos de piloto'); if (pu) cumplir('aterriza'); if (fi) cumplir('finca'); }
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
  if (A.cam === 0) { tmp.copy(fwd).setY(0).normalize().applyAxisAngle(EJE_Y, A.oy); objetivoCam.copy(avion.position).addScaledVector(tmp, -16 * Math.cos(A.op)).add(new THREE.Vector3(0, 4.5 + 16 * Math.sin(A.op), 0)); objetivoCam.y = Math.max(objetivoCam.y, altura(objetivoCam.x, objetivoCam.z) + 1); camara.position.lerp(objetivoCam, 1 - Math.exp(-dt * 5)); camara.up.set(0, 1, 0).lerp(arriba, .35 * (1 - giroVista)).normalize(); tmp.copy(avion.position).addScaledVector(fwd, 12 * (1 - giroVista)); camara.lookAt(tmp); }
  else { camara.position.copy(avion.position).addScaledVector(arriba, 2.6).addScaledVector(fwd, 1.1); camara.quaternion.copy(avion.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-A.op * .8, Math.PI + A.oy, 0, 'YXZ'))); }
  if (A.enSuelo && A.vel < 3) aviso(TACTIL ? 'Toca «Bajar» para salir de la avioneta' : 'Presiona E para bajar');
  else if (/[Bb]ajar/.test($('#aviso').textContent) && !/[Aa]teriza/.test($('#aviso').textContent)) $('#aviso').hidden = true;
}
function choque() {
  $('#fundido').style.opacity = 1; jugando = false; aviso('La avioneta se dañó. Volvemos al claro de la montaña.', 2200);
  setTimeout(() => { avionEnPista(); E.modo = 'avion'; $('#fundido').style.opacity = 0; jugando = true; ultimo = performance.now(); }, 1400);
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
  AU = { ac, motor, gm, gv, fv, maestro, gl, real: null };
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
  AU.maestro.frequency.setTargetAtTime(AGUA_EST.bajo ? 800 : 18000, AU.ac.currentTime, .08); if (AGUA_EST.bajo) AU.gv.gain.value = .03; AU.gl.gain.value = CLIMA.ahora.lluvia * .09; }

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
    g.position.y = altura(g.position.x, g.position.z);
    const P4 = g.userData.patas; if (P4) { a.fase = (a.fase || 0) + (anda ? dt * a.vel * 5 : 0); const sw = anda ? Math.sin(a.fase) * .45 : 0; P4[0].rotation.z = sw; P4[3].rotation.z = sw; P4[1].rotation.z = -sw; P4[2].rotation.z = -sw;
      const pasta = !anda && Math.sin(tiempo * .3 + a.base.x) > .2; for (const c of g.userData.cabeza) c.position.y = (c.userData.y0 ??= c.position.y) - (pasta ? (a.tipo === 'vaca' ? .55 : .12) : 0); }
    if ((a.tipo === 'vaca' || a.tipo === 'cerdo') && (a.son = (a.son ?? 5 + azar() * 20) - dt) < 0) { a.son = (a.tipo === 'vaca' ? 14 : 7) + azar() * 22; sonarAnimal(a.tipo, g.position); }
  }
  for (const b of AVES) { b.f += b.v * dt; b.g.position.set(b.cx + Math.cos(b.f) * b.r, b.h + Math.sin(b.f * 2) * 6, b.cz + Math.sin(b.f) * b.r); b.g.rotation.set(0, -b.f, .35); const al = Math.sin(tiempo * 3 + b.f * 5) * .25; b.a1.rotation.z = al; b.a2.rotation.z = -al; }
}

let CASA_ACTUAL = null, camAcerca = false;
function dentroDeCasa(x, z, y) { for (const c of CASAS) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue; const u = dx * c.c - dz * c.s, v = dx * c.s + dz * c.c; if (Math.abs(u) < c.w / 2 - .1 && Math.abs(v) < c.d / 2 - .1 && y > c.piso - .6 && y < c.piso + c.h) return c; } return null; }
function camLibre(hx, hy, hz, cx, cy, cz) { // fracción libre del rayo cabeza→cámara (cajas de paredes con altura)
  let tmin = 1; const dx = cx - hx, dz = cz - hz;
  for (const q of COLISION) {
    if (!q.top || Math.abs(q.x - hx) > 22 || Math.abs(q.z - hz) > 22) continue;
    const ox = hx - q.x, oz = hz - q.z, u0 = ox * q.c - oz * q.s, v0 = ox * q.s + oz * q.c, du = dx * q.c - dz * q.s, dv = dx * q.s + dz * q.c, W = q.w - q.m + .18, D = q.d - q.m + .18;
    let t0 = 0, t1 = 1, ok = true;
    for (const [o, dd, L] of [[u0, du, W], [v0, dv, D]]) { if (Math.abs(dd) < 1e-6) { if (Math.abs(o) > L) { ok = false; break; } } else { let ta = (-L - o) / dd, tb = (L - o) / dd; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; } } }
    if (ok && t0 < tmin && hy + (cy - hy) * t0 < q.top) tmin = Math.max(0, t0 - .04);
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
let tRender = 0, medir = false;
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
    if (E.modo === 'pie') pasoJugador(dt); else pasoAvion(dt);
    npcs(dt); pasoAudio();
    tAcum += dt; if (tAcum > .25) { tAcum = 0; actualizarHUD(); dibujarMapa($('#minimapa'), true); cielos(); }
    tGuardar += dt; if (tGuardar > 5) { tGuardar = 0; E.pos = E.modo === 'pie' ? J.pos.toArray() : null; guardar(); }
  } else if (!jugando && $('#inicio').hidden === false) {
    // cámara de presentación sobre el mar de nubes
    const a = tiempo * .04; camara.position.set(FINCA.x + Math.cos(a) * 140, FINCA.y + 45, FINCA.z + Math.sin(a) * 140); camara.lookAt(FINCA.x, FINCA.y + 4, FINCA.z);
  } else if (modoFoto && E.modo === 'pie') { camAng.yaw += dt * .05; pasoJugador(0); }
  if (window.__camFija) { const c = window.__camFija; camara.position.set(c[0], c[1], c[2]); camara.up.set(0, 1, 0); camara.lookAt(c[3], c[4], c[5]); } // solo para pruebas
  // las nubes viajan con el viento, despacio
  { const rumbo = tiempo * .0009 + .6; NUBE.off.x += Math.cos(rumbo) * 4 * dt; NUBE.off.y += Math.sin(rumbo) * 4 * dt; for (const c of [nubesAltas, marNubes, nubesFinca]) c.malla.material.uniforms.uT.value = tiempo; }
  // dentro de una nube
  let dentro = 0; const cp = camara.position;
  for (let k = 0; k < nubesAltas.malla.geometry.instanceCount; k++) { const n = posNube(nubesAltas.puntos[k], tmp2); const d = Math.hypot(n.x - cp.x, (n.y - cp.y) * 2.2, n.z - cp.z) / (nubesAltas.puntos[k][3] * .42); if (d < 1) dentro = Math.max(dentro, 1 - d); }
  $('#nube-velo').style.opacity = clamp(dentro * 2.2, 0, .9).toFixed(2);
  TERRENO_U.uT.value = tiempo; if (window.AGUA_PISCINA) { AGUA_PISCINA.material.map.offset.set(tiempo * .01, tiempo * .006); }
  if (VEG) renovarExclusiones(camara.position, dt);
  VEG?.update(camara.position, camara.position.y - altura(camara.position.x, camara.position.z), tiempo);
  { LUZ.uSolDir.value.copy(solDir); LUZ.uSolCol.value.copy(sol.color).multiplyScalar(sol.intensity * .42); LUZ.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity * .55);
    { const d = .00011 * (1 + CLIMA.ahora.niebla * 9 + CLIMA.ahora.lluvia * 3); if (!AGUA_EST.bajo) escena.fog.density = d; AGUA.restaurarNiebla(escena.fog.color, d); CLIMA.update(dt, camara.position, AGUA_EST.bajo); }
    AGUA_EST = AGUA.update(camara.position, tiempo, dt, { dir: solDir, col: sol.color, cielo: escena.fog.color, dia: clamp(solDir.y * 3 + .3, .15, 1) });
    PECES.update(E.modo === 'pie' ? J.pos : camara.position, E.modo === 'pie' ? J.vel : tmp.set(0, 0, 0), dt, E.modo === 'pie' && AGUA.aguaEn(J.pos.x, J.pos.z).profundidad > -2 && camara.position.distanceTo(J.pos) < 30); }
  sol.position.copy(cp).addScaledVector(solDir, 400); sol.target.position.copy(cp); sol.target.updateMatrixWorld();
  { const sp = tmp.copy(camara.position).addScaledVector(solDir, 1000).project(camara), fr = camara.getWorldDirection(new THREE.Vector3()).dot(solDir);
    POST.grado.uniforms.uSol.value.set(sp.x * .5 + .5, sp.y * .5 + .5); POST.grado.uniforms.uSolI.value = fr > 0 ? clamp(solDir.y * 4, 0, 1) * clamp(fr * 2, 0, 1) : 0; POST.grado.uniforms.uAsp.value = camara.aspect; }
  if (HUMO) { HUMO.U.uT.value = tiempo; HUMO.U.uLuz.value.copy(hemi.color).lerp(sol.color, .5).multiplyScalar(clamp(solDir.y * 2 + .35, .25, 1)); HUMO.malla.visible = camara.position.distanceTo(PUEBLO) < 3500; }
  blobs.update(); if (!window.__sinDinamica) resolucionDinamica(dt);
  if ((tAcum2 += dt) > .5) { tAcum2 = 0; const cp2 = camara.position; // LOD por distancia (también fuera del juego, p. ej. en la pantalla de inicio)
    for (const o of LEJANOS) o.visible = o.getWorldPosition(tmp).distanceTo(cp2) < 350;
    { const lim = BAJA ? 2600 : NIVEL === 'media' ? 3800 : 6000; for (const m of FUSIONADAS) m.visible = m.geometry.boundingSphere.center.distanceTo(cp2) - m.geometry.boundingSphere.radius < lim; }
    for (const n of NPCS) { const d = n.o.position.distanceTo(cp2), full = d < 60; n.o.visible = d < 150; if (n.o.userData.full !== full) { n.o.userData.full = full; for (const c of n.o.children) if (c !== n.etiqueta) c.visible = c === n.o.userData.simple ? !full : full; } } for (const a of FAUNA) a.g.visible = a.g.position.distanceTo(cp2) < 180; for (const b of AVES) b.g.visible = b.g.position.distanceTo(cp2) < 1800; $('#fps').textContent = Math.round(fpsProm) + ' FPS · ' + Math.round(CAL.escala * 100) + '%'; if (!$('#ajustes').hidden) pintarAjustes(); }
  POST.comp.render();
}
let tAcum2 = 0;

/* ───────────── inicio ───────────── */
cielos(); avionEnPista(); pintarEncargos(); actualizarHUD();
if (E.modo === 'pie' && E.pos) { J.pos.fromArray(E.pos); jugador.visible = true; }
else { // empiezas a pie en el claro de la montaña, junto a la avioneta
  E.modo = 'pie'; const lado = new THREE.Vector3(1, 0, 0).applyQuaternion(avion.quaternion).setY(0).normalize(); J.pos.copy(avion.position).addScaledVector(lado, 8); J.pos.y = altura(J.pos.x, J.pos.z); jugador.visible = true; camAng.yaw = Math.atan2(lado.x, lado.z); }
requestAnimationFrame(cuadro);
await texturasListas;
VEG = crearVegetacion({ escena, renderer, H, F, datos: DATOS_MUNDO, nivel: NIVEL, terrenoColor: TERRENO_COL, tabla: n => TABLA[n] });
/* sin pasto dentro de casas ni bajo construcciones: la máscara de 6 m/píxel es gruesa para un cuarto,
   así que al shader le pasamos los 64 rectángulos más cercanos al jugador, renovados cada medio segundo */
const EXCL = [...COLISION.filter(c => !c.casa && c.w * c.d > 1).map(c => ({ x: c.x, z: c.z, w: c.w, d: c.d, c: c.c, s: c.s })), ...CASAS.map(k => ({ x: k.x, z: k.z, w: k.w / 2 + .3, d: k.d / 2 + .3, c: k.c, s: k.s })), { x: PUEBLO.x, z: PUEBLO.z, w: 31, d: 31, c: 1, s: 0 }, ...CESPED_EXCLUIR.map(e => ({ ...e, c: 1, s: 0 }))];
let exclT = 1e9, exclX = 1e9, exclZ = 1e9;
const renovarExclusiones = (p, dt) => { exclT += dt; if (exclT < .5 && Math.abs(p.x - exclX) + Math.abs(p.z - exclZ) < 25) return; exclT = 0; exclX = p.x; exclZ = p.z;
  const d2 = e => (e.x - p.x) ** 2 + (e.z - p.z) ** 2 - (e.w + e.d) ** 2; VEG.exclusiones(EXCL.length <= 64 ? EXCL : [...EXCL].sort((a, b) => d2(a) - d2(b))); };
renovarExclusiones(camara.position, 1);
/* Fase 4: todo lo estático del pueblo y la finca se funde por material y por zona de 400 m.
   Cientos de piezas (paredes, tejas, ventanas, postes) pasan a unas pocas llamadas de dibujo. */
const firma = m => [m.type, m.color?.getHex(), m.map?.uuid, m.normalMap?.uuid, m.emissive?.getHex(), m.emissiveMap?.uuid, m.emissiveIntensity, m.shininess, m.specular?.getHex(), m.side, m.flatShading, m.alphaTest, m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.uuid].join('/');
const LEJANOS = [], FUSIONADAS = []; // letreros: no se leen a lo lejos, se ocultan
function fusionarEstaticos() {
  const dinamicos = new Set([jugador, avion, ...NPCS.map(n => n.o), ...FAUNA.map(a => a.g), ...AVES.map(b => b.g), blobs.malla]);
  const cubos = new Map(), centro = new THREE.Vector3(); let piezas = 0;
  escena.updateMatrixWorld(true);
  const visitar = (o, dyn) => {
    if (dinamicos.has(o) || !o.visible) return;
    if (o.isMesh && o.material?.isMeshBasicMaterial && o.material.map) LEJANOS.push(o);
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.material.isShaderMaterial && !(o.material.isMeshBasicMaterial && o.material.map) && !o.material.transparent && !o.geometry.isInstancedBufferGeometry && !o.geometry.morphAttributes.position && o.geometry.attributes.normal) {
      o.geometry.computeBoundingSphere(); centro.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
      if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < 120) { // el terreno y los planos enormes quedan aparte
        const k = firma(o.material) + '|' + Math.floor(centro.x / 400) + ',' + Math.floor(centro.z / 400) + '|' + +o.castShadow + +o.receiveShadow;
        (cubos.get(k) || cubos.set(k, []).get(k)).push(o);
      }
    }
    for (const c of o.children) visitar(c, dyn);
  };
  for (const c of escena.children) visitar(c, false);
  for (const lista of cubos.values()) {
    if (lista.length < 2) continue;
    const geos = lista.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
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
aplicarCalidad(NIVEL);
if (!forzada() && guardada() === 'auto') { // prueba de 3 s con la escena de inicio ya cargada
  await new Promise(r => setTimeout(r, 1200)); CAL.muestras = []; await new Promise(r => setTimeout(r, 3000));
  const r = ajustarPorPrueba(NIVEL, CAL.muestras, MOVIL); CAL.muestras = null; CAL.prueba = r; if (r.nivel !== NIVEL) aplicarCalidad(r.nivel);
}
// precompila todos los shaders (también de lo que aún está oculto) para que girar la cámara no congele el juego al aparecer algo nuevo
{ const ocultos = []; escena.traverse(o => { if (!o.visible) { ocultos.push(o); o.visible = true; } });
  const ant = luzCasa.intensity; luzCasa.intensity = 1;
  try { await (renderer.compileAsync ? Promise.race([renderer.compileAsync(escena, camara), new Promise(r => setTimeout(r, 8000))]) : renderer.compile(escena, camara)); } catch {}
  for (const o of ocultos) o.visible = false; luzCasa.intensity = ant; }
// si el celular libera la memoria gráfica (otra app, poca memoria), se guarda la partida y se recarga en vez de quedar la pantalla congelada
lienzoEl.addEventListener('webglcontextlost', e => { e.preventDefault(); try { E.pos = E.modo === 'pie' ? J.pos.toArray() : null; guardar(); } catch {} aviso('Recuperando gráficos…'); });
lienzoEl.addEventListener('webglcontextrestored', () => location.reload());
const btn = $('#despegar'); btn.disabled = false; btn.textContent = 'Jugar';
btn.addEventListener('click', async () => {
  if (TACTIL && OPC.mando === 'inclinar' && !INCL.g) pedirInclinacion();
  audio(); $('#inicio').classList.add('fuera'); setTimeout(() => $('#inicio').hidden = true, 1200);
  $('#hud').hidden = false; $('#teclas').hidden = TACTIL; if (TACTIL) { $('#tactil').hidden = false; // pantalla completa y horizontal sin bloquear el arranque si el teléfono no responde
    Promise.resolve().then(() => document.documentElement.requestFullscreen?.()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }
  if (E.modo === 'avion') subir(); else bajar_sin_mover();
  jugando = true; ultimo = performance.now();
  if (!Object.keys(E.encargos).length) setTimeout(() => toast('Bienvenido a Lalaquiz', 'Despega, vuela y aterriza en El Papayo'), 900);
});
function bajar_sin_mover() { E.modo = 'pie'; jugador.visible = true; $('#vuelo').hidden = true; $('#tactil').classList.remove('en-aire'); $('#teclas').classList.remove('en-aire'); }
// gancho de pruebas automáticas
window.__juego = { COLISION, CAMINOS, CASAS, CORRALES, FAUNA, sueloEn, get CASA_ACTUAL() { return CASA_ACTUAL; }, luzCasa, VISTA, JOY, OPC, INCL, cielos, HALO, CASERIOS, CLIMA, FUSION, CAL, aplicarCalidad, get NIVEL() { return NIVEL; }, POST, CUMBRE, get VEG() { return VEG; }, AGUA, PECES, LAGUNAS, BIOMA, renderer, escena, camara, FINCA, SIEMBRAS, E, A, J, avion, fwd, T, pasoAvion, pasoJugador, camAng, cercano, get AGUA_EST() { return AGUA_EST; }, BOT, conversar, tecla, get jugando() { return jugando; }, set jugando(v) { jugando = v; }, altura, PUEBLO, PISTA, CUMBRE, TIENDAS, NPCS };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
