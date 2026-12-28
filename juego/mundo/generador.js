// Generador de mundos: de una semilla sale siempre el mismo territorio de 12 × 12 km (relieve, ríos, pueblos y caminos).
// Solo lógica, sin Three ni DOM. Devuelve los mismos datos que el mapa real (terreno/heightmap.png + caminos.json),
// así todo lo demás del juego (casas, economía, haciendas, fauna) se arma igual.
// Cada mundo es una cuadrícula sin fin de territorios (rx, rz): el relieve «crudo» es una sola función continua de la
// semilla, por eso el borde de un territorio calza con el del vecino.
//
// IMPORTANTE: dos celulares con la misma semilla deben ver lo mismo (jugar con amigos). Por eso aquí solo se usan
// + − × ÷ y raíz cuadrada, que dan igual en todos los equipos; nada de Math.sin, pow, log ni exp.
// Si algún día cambia el resultado, hay que subir GEN y conservar el generador viejo: los mundos guardados dependen de él.

export const GEN = 1;
export const TAM = 12000, N = 257, CEL = TAM / (N - 1);
const MITAD = TAM / 2;

/* ───────── paisajes que se pueden elegir ───────── */
// relieve: bajo y alto en metros, cuánto pesa cada tamaño de valle, cuánta erosión; clima: qué tanto monte crece (1 = como en Lalaquiz)
export const PAISAJES = {
  sierra: { n: 'Sierra cafetalera', txt: 'Cerros verdes, quebradas y cafetales', bajo: 560, alto: 2650, v: [.56, .3, .14], ancho: 7600, erosion: 1, talud: .66, verde: 1, lagunas: 2, color: '#5d8a3c' },
  cordillera: { n: 'Cordillera nevada', txt: 'Montañas altísimas con nieve', bajo: 900, alto: 4000, v: [.6, .28, .12], ancho: 9000, erosion: 1.1, talud: .85, verde: 1, lagunas: 3, color: '#dfe9ef' },
  lagunas: { n: 'Valle de lagunas', txt: 'Lomas suaves con muchas lagunas', bajo: 1050, alto: 2100, v: [.62, .28, .1], ancho: 6400, erosion: .6, talud: .5, verde: 1, lagunas: 12, color: '#4d9ab8' },
  canones: { n: 'Cañones secos', txt: 'Mesetas rojizas y quebradas hondas', bajo: 520, alto: 2050, v: [.7, .22, .08], ancho: 7000, erosion: 1.3, talud: 1.05, meseta: true, verde: .22, lagunas: 1, color: '#b5713f', pisos: [0xa9784a, 0xb0703c, 0xa9683a, 0x9a7444, 0x8f7c4c, 0x8d8250, 0x8a8a6a] },
  lomas: { n: 'Lomas del norte', txt: 'Lomas bajas y anchas, buenas para aterrizar', bajo: 1000, alto: 1900, v: [.56, .34, .1], ancho: 5200, erosion: .5, talud: .45, suave: true, verde: .8, lagunas: 3, color: '#a5a84a' },
};
export const LISTA_PAISAJES = Object.keys(PAISAJES);

/* ───────── números de la semilla ───────── */
const mezclar = h => { h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };
const hash = (...n) => { let h = 2166136261; for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return mezclar(h); };
const prng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** lo que escribe el jugador → número de semilla: un número se usa tal cual; una palabra o frase también sirve */
export function numeroSemilla(txt) {
  const t = String(txt ?? '').trim(); if (/^\d{1,10}$/.test(t)) return Number(t) >>> 0;
  let h = 2166136261; for (const c of t.normalize('NFC').toLowerCase()) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return mezclar(h);
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const suave = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const conPaisaje = (sem, p) => hash(sem >>> 0, LISTA_PAISAJES.indexOf(p) + 1); // la misma semilla en otro paisaje es otro mundo

/* ───────── ruido con gradientes (16 direcciones fijas) ───────── */
const D1 = .9238795325112867, D2 = .3826834323650898, R2 = .7071067811865476;
const GX = [1, D1, R2, D2, 0, -D2, -R2, -D1, -1, -D1, -R2, -D2, 0, D2, R2, D1], GY = [0, D2, R2, D1, 1, D1, R2, D2, 0, -D2, -R2, -D1, -1, -D1, -R2, -D2];
const h2 = (s, x, y) => { let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ s; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0; };
function ruido(s, x, y) { // −1…1
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, fu = u * u * u * (u * (u * 6 - 15) + 10), fv = v * v * v * (v * (v * 6 - 15) + 10);
  const g = (i, j, dx, dy) => { const k = h2(s, xi + i, yi + j) & 15; return GX[k] * dx + GY[k] * dy; };
  return 1.41 * lerp(lerp(g(0, 0, u, v), g(1, 0, u - 1, v), fu), lerp(g(0, 1, u, v - 1), g(1, 1, u - 1, v - 1), fu), fv);
}

/* ───────── relieve crudo: función continua en todo el mundo (metros globales) ───────── */
function crearCruda(sem, P) {
  const s = k => hash(sem, k), S = [s(1), s(2), s(3), s(4), s(5), s(6), s(7), s(8)], W = P.ancho, rango = P.alto - P.bajo, X0 = 1e5 + s(9) % 900000 + .37, Z0 = 1e5 + s(10) % 900000 + .61;
  return (gx, gz) => {
    const X = gx + X0, Z = gz + Z0;
    const wx = X + 620 * ruido(S[0], X / 2900, Z / 2900) + 1500 * ruido(S[1], X / 9500, Z / 9500), wz = Z + 620 * ruido(S[2], X / 2900 + 7.3, Z / 2900) + 1500 * ruido(S[3], X / 9500, Z / 9500 + 4.1);
    // |ruido| vale 0 a lo largo de líneas continuas: ahí quedan los valles; y crece hacia las cumbres
    const a = Math.abs(ruido(S[4], wx / W, wz / W)), b = Math.abs(ruido(S[5], wx / (W * .4), wz / (W * .4))), c = Math.abs(ruido(S[6], wx / (W * .17), wz / (W * .17)));
    let k = P.v[0] * Math.min(1, a * 2) + P.v[1] * Math.min(1, b * 2) * (.35 + .65 * Math.min(1, a * 3)) + P.v[2] * Math.min(1, c * 2) * (.3 + .7 * Math.min(1, a * 4));
    if (P.meseta) { // escalones: paredes empinadas entre rellanos anchos
      const n = 4, q = k * n * 1.25, i = Math.floor(q), f = q - i, e = f < .62 ? f * .22 : .1364 + (f - .62) / .38 * .8636; k = Math.min(1.1, (i + e) / n); }
    if (P.suave) k = k * .75 + .25 * suave(k);
    const q = .3 + .7 * Math.min(1, a * 5); // lomas y quebradas chicas: menos en el fondo de los valles
    return P.bajo + rango * (k + q * (.075 * ruido(S[7], X / 1500, Z / 1500) + .045 * ruido(S[2], X / 740, Z / 740) + .022 * ruido(S[3], X / 370, Z / 370))) + 12 * ruido(S[0], X / 170, Z / 170);
  };
}

/* ───────── agua: relleno de hoyos, red de drenaje y erosión ───────── */
// deja el terreno sin hoyos (cada punto tiene por dónde bajar hasta el borde) y da el orden y el receptor de cada celda
function drenar(H, n, paso, eps) {
  const T = n * n, heap = new Int32Array(T + 4), clave = new Float64Array(T + 4), F = new Float64Array(H), rec = new Int32Array(T).fill(-1), visto = new Uint8Array(T), orden = new Int32Array(T); let m = 0, o = 0;
  const meter = (i, k) => { let p = m++; while (p > 0) { const q = (p - 1) >> 1; if (clave[q] <= k) break; heap[p] = heap[q]; clave[p] = clave[q]; p = q; } heap[p] = i; clave[p] = k; };
  const sacar = () => { const r = heap[0], i = heap[--m], k = clave[m]; let p = 0; for (;;) { let q = p * 2 + 1; if (q >= m) break; if (q + 1 < m && clave[q + 1] < clave[q]) q++; if (clave[q] >= k) break; heap[p] = heap[q]; clave[p] = clave[q]; p = q; } heap[p] = i; clave[p] = k; return r; };
  for (let k = 0; k < n; k++) for (const i of [k, (n - 1) * n + k, k * n, k * n + n - 1]) if (!visto[i]) { visto[i] = 1; meter(i, F[i]); }
  while (m) {
    const i = sacar(), r = (i / n) | 0, c = i - r * n; orden[o++] = i;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue; const j = rr * n + cc; if (visto[j]) continue;
      visto[j] = 1; const min = F[i] + eps * (dr && dc ? 1.4 : 1); if (F[j] < min) F[j] = min; rec[j] = i; meter(j, F[j]); }
  }
  // receptor: la bajada más fuerte entre los vecinos (sobre el terreno ya sin hoyos)
  for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) { const i = r * n + c; let mejor = rec[i], bd = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const j = i + dr * n + dc, d = (F[i] - F[j]) * (dr && dc ? R2 : 1); if (d > bd) { bd = d; mejor = j; } } rec[i] = mejor; }
  const area = new Float64Array(T).fill(1); for (let k = T - 1; k >= 0; k--) { const i = orden[k]; if (rec[i] >= 0) area[rec[i]] += area[i]; }
  return { F, rec, orden, area };
}
// ríos que tallan sus valles (potencia de corriente, solución implícita) y laderas que se suavizan
function erosionar(H, n, paso, veces, K, difus, talud) {
  for (let v = 0; v < veces; v++) {
    const { F, rec, orden, area } = drenar(H, n, paso, .02); H.set(F);
    for (let k = 0; k < orden.length; k++) { const i = orden[k], j = rec[i]; if (j < 0) continue; const f = K * Math.sqrt(area[i]); if (H[i] > H[j]) H[i] = (H[i] + f * H[j]) / (1 + f); }
    if (difus) { const A = new Float64Array(H); for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) { const i = r * n + c; H[i] = A[i] + difus * (A[i - 1] + A[i + 1] + A[i - n] + A[i + n] - 4 * A[i]); } }
    // las laderas demasiado paradas se derrumban un poco
    const tope = talud * paso; for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) { const i = r * n + c; let m = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const e = H[i] - H[i + dr * n + dc] - tope * (dr && dc ? 1.414 : 1); if ((dr || dc) && e > m) m = e; } H[i] -= m * .5; }
  }
}
const lnAprox = x => { let e = 0; while (x >= 2) { x /= 2; e++; } const t = (x - 1) / (x + 1), t2 = t * t; return e * .6931471805599453 + 2 * t * (1 + t2 * (1 / 3 + t2 * (1 / 5 + t2 * (1 / 7 + t2 / 9)))); };

/* ───────── nombres inventados ───────── */
const LUG = {
  alto: [['Alto', 'El'], ['Pajonal', 'El'], ['Portachuelo', 'El'], ['Mirador', 'El'], ['Rinconada', 'La']], medio: [['Loma', 'La'], ['Ladera', 'La'], ['Pampa', 'La'], ['Hoyada', 'La'], ['Rinconada', 'La']], bajo: [['Bajo', 'El'], ['Vega', 'La'], ['Playa', 'La'], ['Pampa', 'La'], ['Remanso', 'El']] };
const DE = { alto: ['del Aliso', 'de la Neblina', 'del Cóndor', 'de los Vientos', 'de la Helada', 'del Romero', 'del Pajuro', 'de las Ovejas', 'de Agua Blanca', 'del Quinual'], medio: ['de las Guabas', 'del Lanche', 'de los Lúcumos', 'del Cafetal', 'de la Teja', 'del Gavilán', 'del Nogal', 'de la Acequia', 'del Trapiche', 'de los Arrieros'], bajo: ['del Faique', 'del Mango', 'de las Garzas', 'del Carrizo', 'de la Caña', 'del Tamarindo', 'del Higuerón', 'de las Iguanas', 'del Platanal', 'de la Penca'] };
const SANTOS = ['San Isidro', 'Santa Rosa', 'San José', 'San Antonio', 'Santa Lucía', 'San Miguel', 'San Pedro', 'Santa Ana', 'San Lorenzo', 'El Carmen'];
const RAIZ = ['Guay', 'Lanch', 'Shim', 'Yamal', 'Cachi', 'Pucar', 'Tamb', 'Huay', 'Mal', 'Sorg', 'Chul', 'Ram', 'Quin', 'Paltash', 'Cumb'], FIN = ['ucal', 'ingas', 'uro', 'apata', 'ibamba', 'aco', 'ique', 'ambur', 'ayo', 'illo', 'acas'];
const TERR = [['Valle', 'del Aliso'], ['Valle', 'de los Cafetos'], ['Valle', 'de las Garzas'], ['Valle', 'del Zorro'], ['Sierra', 'del Cóndor'], ['Sierra', 'de la Neblina'], ['Sierra', 'del Venado'], ['Sierra', 'de los Vientos'], ['Quebradas', 'del Oso'], ['Quebradas', 'del Puma'], ['Tierras', 'del Tapir'], ['Tierras', 'del Gavilán'], ['Tierras', 'de la Lluvia'], ['Cerros', 'del Alba'], ['Cerros', 'de la Luna'], ['Cerros', 'del Sol']];
const TERR_P = { cordillera: ['Nevados', 'Cordillera', 'Cumbres'], lagunas: ['Lagunas', 'Aguas'], canones: ['Cañones', 'Mesetas'], lomas: ['Lomas', 'Pampas'] };
/** nombre de un territorio, sin generarlo entero (se usa para avisar qué hay al otro lado del borde) */
export function nombreTerritorio(semilla, paisaje, rx = 0, rz = 0) {
  const r = prng(hash(conPaisaje(semilla, paisaje), 77, rx, rz)), [a, b] = TERR[Math.floor(r() * TERR.length)], p = TERR_P[paisaje]; return `${p && r() < .7 ? p[Math.floor(r() * p.length)] : a} ${b}`;
}
function nombrador(rnd) {
  const usados = new Set(), pick = a => a[Math.floor(rnd() * a.length)];
  return alt => { for (let k = 0; k < 60; k++) { const piso = alt > 1850 ? 'alto' : alt > 1050 ? 'medio' : 'bajo', f = rnd(); let n;
    if (f < .42) { const [a, art] = pick(LUG[piso]); n = `${rnd() < .55 ? '' : art + ' '}${a} ${pick(DE[piso])}`; }
    else if (f < .68) n = pick(RAIZ) + pick(FIN); else if (f < .9) n = `${pick(SANTOS)} ${pick(DE[piso])}`; else n = pick(SANTOS);
    if (!usados.has(n)) { usados.add(n); return n; } } return 'Caserío ' + (usados.size + 1); };
}
// qué produce cada caserío según su altura (los nombres son inventados: la economía no los conoce)
const PERFIL = {
  alto: [{ prod: ['queso_f', 'queso_m', 'quesillo'], nec: ['panela', 'arroz', 'platano'] }, { prod: ['queso_m'], nec: ['naranja', 'gaseosa'] }, { prod: ['queso_f', 'quesillo'], nec: ['platano', 'velas'] }],
  medio: [{ prod: ['cafe', 'naranja'], nec: ['pan', 'velas', 'queso_m'] }, { prod: ['cafe'], nec: ['panela', 'arroz'] }, { prod: ['cafe', 'chirimoya'], nec: ['queso_f', 'arroz'] }, { prod: ['panela', 'rompope'], nec: ['cafe', 'pan'] }],
  bajo: [{ prod: ['panela', 'platano'], nec: ['arroz', 'pan', 'queso_f'] }, { prod: ['naranja', 'platano'], nec: ['arroz', 'velas'] }, { prod: ['chirimoya', 'platano'], nec: ['queso_f', 'velas', 'arroz'] }, { prod: ['panela'], nec: ['queso_m', 'pan'] }],
};
export const PERFIL_PUEBLO = { prod: ['pan', 'bizcocho', 'arroz', 'gaseosa', 'velas'], nec: ['cafe', 'queso_f', 'platano', 'naranja', 'chirimoya'] };

/** vista previa rápida del relieve (n × n alturas del territorio de inicio) para la pantalla de mundos */
export function vistaPrevia(semilla, paisaje, n = 72, rx = 0, rz = 0) {
  const P = PAISAJES[paisaje] || PAISAJES.sierra, f = crearCruda(conPaisaje(semilla, paisaje), P), h = new Float32Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) h[r * n + c] = f(rx * TAM - MITAD + (c + .5) * TAM / n, rz * TAM - MITAD + (r + .5) * TAM / n);
  return h;
}

/** genera un territorio completo */
export function generar({ semilla, paisaje = 'sierra', rx = 0, rz = 0 }) {
  if (!PAISAJES[paisaje]) paisaje = 'sierra'; const territorio = nombreTerritorio(semilla, paisaje, rx, rz);
  semilla = conPaisaje(semilla, paisaje); const P = PAISAJES[paisaje] || PAISAJES.sierra, f = crearCruda(semilla, P), rnd = prng(hash(semilla, 501, rx, rz)), OX = rx * TAM, OZ = rz * TAM;
  const cruda = (x, z) => f(x + OX, z + OZ); // en metros de este territorio; sirve también fuera de él
  const xy = i => [(i % N) * CEL - MITAD, ((i / N) | 0) * CEL - MITAD];
  /* 1. relieve: crudo → erosión gruesa (129²) → erosión fina (257²); cerca del borde vuelve al crudo para calzar con el vecino */
  const C0 = new Float64Array(N * N); for (let i = 0; i < N * N; i++) { const [x, z] = xy(i); C0[i] = cruda(x, z); }
  const M = (N + 1) / 2, G0 = new Float64Array(M * M), G = new Float64Array(M * M); for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) G0[r * M + c] = G[r * M + c] = C0[r * 2 * N + c * 2];
  erosionar(G, M, CEL * 2, 16, .02 * P.erosion, .09, P.talud);
  const H = new Float64Array(N * N);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const fr = r / 2, fc = c / 2, r0 = Math.min(M - 2, fr | 0), c0 = Math.min(M - 2, fc | 0), v = fr - r0, u = fc - c0, k = r0 * M + c0, d = q => G[q] - G0[q];
    H[r * N + c] = C0[r * N + c] + d(k) * (1 - u) * (1 - v) + d(k + 1) * u * (1 - v) + d(k + M) * (1 - u) * v + d(k + M + 1) * u * v; }
  for (let i = 0; i < N * N; i++) H[i] += 1.6 * (h2(semilla, i, 91) / 4294967296 - .5); // rompe las llanuras perfectas
  erosionar(H, N, CEL, 5, .012 * P.erosion, .09, P.talud);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const b = Math.min(r, c, N - 1 - r, N - 1 - c) * CEL, i = r * N + c; if (b < 900) H[i] = lerp(C0[i], H[i], suave(b / 900)); }
  const pend = (r, c) => { const i = r * N + c; const gx = (H[r * N + Math.min(N - 1, c + 1)] - H[r * N + Math.max(0, c - 1)]) / (2 * CEL), gy = (H[Math.min(N - 1, r + 1) * N + c] - H[Math.max(0, r - 1) * N + c]) / (2 * CEL); return Math.sqrt(gx * gx + gy * gy); };
  /* 2. ríos: red de drenaje, con la misma escala que el mapa real */
  const D = drenar(H, N, CEL, .06), RIO = new Float32Array(N * N), L0 = lnAprox(60), L1 = lnAprox(4000);
  for (let i = 0; i < N * N; i++) { H[i] = D.F[i]; RIO[i] = clamp((lnAprox(D.area[i]) - L0) / (L1 - L0), 0, 1); }
  const suavizado = (A, R) => { const B = new Float32Array(N * N), S = new Float64Array((N + 1) * (N + 1)); for (let r = 0; r < N; r++) { let s = 0; for (let c = 0; c < N; c++) { s += A[r * N + c]; S[(r + 1) * (N + 1) + c + 1] = S[r * (N + 1) + c + 1] + s; } }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const r0 = Math.max(0, r - R), r1 = Math.min(N, r + R + 1), c0 = Math.max(0, c - R), c1 = Math.min(N, c + R + 1); B[r * N + c] = (S[r1 * (N + 1) + c1] - S[r0 * (N + 1) + c1] - S[r1 * (N + 1) + c0] + S[r0 * (N + 1) + c0]) / ((r1 - r0) * (c1 - c0)); } return B; };
  const PEN = new Float32Array(N * N); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) PEN[r * N + c] = pend(r, c);
  const PS = suavizado(PEN, 4), RS = suavizado(RIO, 5);
  /* 3. pueblo principal: parejo, a media altura, con agua cerca y no lejos del centro */
  const buscar = (nota) => { let b = -1, bn = -1e9; for (let r = 24; r < N - 24; r += 1) for (let c = 24; c < N - 24; c += 1) { const i = r * N + c, n = nota(i, ...xy(i)); if (n > bn) { bn = n; b = i; } } return b; };
  const fuera = (h, a, b) => h < a ? a - h : h > b ? h - b : 0, dist = (x, z, q) => { const dx = x - q.x, dz = z - q.z; return Math.sqrt(dx * dx + dz * dz); };
  const ip = buscar((i, x, z) => { const d = Math.sqrt(x * x + z * z); return -PS[i] * 60 + Math.min(.12, RS[i]) * 60 - RIO[i] * 9 - d / 700 - fuera(H[i], 1120, 1680) / 25 - Math.max(0, d - 2900) / 60; });
  const [px, pz] = xy(ip), hp = H[ip], PUEB = { x: px, z: pz };
  /* 4. caseríos: repartidos por todo el territorio, en lo más llano de cada zona */
  const nom = nombrador(rnd), nombrePueblo = nom(hp), lugares = [], cand = [];
  for (let r = 14; r < N - 14; r += 3) for (let c = 14; c < N - 14; c += 3) { const i = r * N + c, [x, z] = xy(i); if (dist(x, z, PUEB) < 1250 || RIO[i] > .28 || PS[i] > .55) continue; cand.push({ i, x, z, n: -PS[i] * 60 + Math.min(.12, RS[i]) * 40 - fuera(H[i], 600, 2450) / 30 + rnd() * 7 }); }
  cand.sort((a, b) => b.n - a.n || a.i - b.i);
  for (const sep of [1900, 1500, 1150]) for (const q of cand) { if (lugares.length >= 12) break; if (lugares.every(l => dist(q.x, q.z, l) > sep)) lugares.push({ x: q.x, z: q.z, i: q.i }); }
  const cuenta = { alto: 0, medio: 0, bajo: 0 }; cuenta.medio = cuenta.alto = cuenta.bajo = Math.floor(rnd() * 3);
  lugares.forEach((l, k) => { l.tipo = k < 4 ? 'village' : 'hamlet'; l.alt = H[l.i]; l.nombre = nom(l.alt); const piso = l.alt > 1850 ? 'alto' : l.alt > 1050 ? 'medio' : 'bajo', L = PERFIL[piso]; l.perfil = L[cuenta[piso]++ % L.length]; });
  // el terreno se empareja donde van las casas (del todo en el pueblo, a medias en los caseríos)
  const R0 = new Float32Array(RIO), aplanar = (x, z, h, r0, r1, k) => { const a = Math.max(0, Math.floor((z - r1 + MITAD) / CEL)), b = Math.min(N - 1, Math.ceil((z + r1 + MITAD) / CEL)), c0 = Math.max(0, Math.floor((x - r1 + MITAD) / CEL)), c1 = Math.min(N - 1, Math.ceil((x + r1 + MITAD) / CEL));
    for (let r = a; r <= b; r++) for (let c = c0; c <= c1; c++) { const i = r * N + c, [X, Z] = xy(i), m = clamp((r1 - dist(X, Z, { x, z })) / (r1 - r0), 0, 1) * k; H[i] = lerp(H[i], h, m); if (k === 1) RIO[i] = R0[i] * (1 - m); } };
  aplanar(px, pz, hp, 240, 420, 1); for (const l of lugares) { let s = 0, n = 0; for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { s += H[l.i + dr * N + dc]; n++; } aplanar(l.x, l.z, s / n, l.tipo === 'village' ? 90 : 60, 210, .7); }
  const ALT = Float32Array.from(H), CAM = trazarCaminos({ H, RIO, PUEB, lugares, rnd });
  let min = 1e9, max = -1e9; for (let i = 0; i < N * N; i++) { if (ALT[i] < min) min = ALT[i]; if (ALT[i] > max) max = ALT[i]; }
  return { META: { tamano_m: TAM, celdas: N, metro_por_celda: CEL, min, max, pueblo: { xz: [px, pz], alt: hp } }, ALT, RIO, caminos: CAM, nombrePueblo, lugares, territorio, paisaje: P, semilla: hash(semilla, 909, rx, rz), cruda };
}

/* ───────── caminos: buscan la ruta más suave entre pueblos; donde ya hay camino, lo aprovechan ───────── */
function trazarCaminos({ H, RIO, PUEB, lugares, rnd }) {
  const PASO = 2, n = (N + 1) / 2, cel = CEL * PASO, alt = new Float64Array(n * n), rio = new Uint8Array(n * n), via = new Int8Array(n * n).fill(-1), T = n * n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const i = r * PASO * N + c * PASO; alt[r * n + c] = H[i]; let m = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const rr = r * PASO + a, cc = c * PASO + b; if (rr >= 0 && cc >= 0 && rr < N && cc < N) m = Math.max(m, RIO[rr * N + cc]); } rio[r * n + c] = m > .3 ? 1 : 0; }
  const nodo = (x, z) => clamp(Math.round((z + MITAD) / cel), 1, n - 2) * n + clamp(Math.round((x + MITAD) / cel), 1, n - 2);
  const pos = i => [(i % n) * cel - MITAD, ((i / n) | 0) * cel - MITAD];
  const V = []; for (const [a, b] of [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]]) for (const sa of a ? [1, -1] : [1]) for (const sb of b ? [1, -1] : [1]) V.push([sa * a, sb * b, Math.sqrt(a * a + b * b) * cel]);
  const costo = new Float64Array(T), de = new Int32Array(T), hecho = new Uint8Array(T), heap = new Int32Array(T * 8), clave = new Float64Array(T * 8);
  function ruta(ini, fin, bordeLibre) { // Dijkstra con pista hacia la meta
    costo.fill(1e18); de.fill(-1); hecho.fill(0); let m = 0; const [fx, fz] = fin >= 0 ? pos(fin) : [0, 0];
    const est = i => { if (fin < 0) return 0; const [x, z] = pos(i); return Math.sqrt((x - fx) * (x - fx) + (z - fz) * (z - fz)) * .3; };
    const meter = (i, k) => { if (m >= heap.length) return; let p = m++; while (p > 0) { const q = (p - 1) >> 1; if (clave[q] <= k) break; heap[p] = heap[q]; clave[p] = clave[q]; p = q; } heap[p] = i; clave[p] = k; };
    const sacar = () => { const r = heap[0], i = heap[--m], k = clave[m]; let p = 0; for (;;) { let q = p * 2 + 1; if (q >= m) break; if (q + 1 < m && clave[q + 1] < clave[q]) q++; if (clave[q] >= k) break; heap[p] = heap[q]; clave[p] = clave[q]; p = q; } heap[p] = i; clave[p] = k; return r; };
    costo[ini] = 0; meter(ini, est(ini));
    while (m) {
      const i = sacar(); if (hecho[i]) continue; hecho[i] = 1; const r = (i / n) | 0, c = i - r * n;
      if (i === fin || (fin < 0 && bordeLibre(r, c))) { const L = [i]; let k = i; while (de[k] >= 0) L.push(k = de[k]); return L.reverse(); }
      for (const [dr, dc, d] of V) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue; const j = rr * n + cc; if (hecho[j]) continue;
        const s = Math.abs(alt[j] - alt[i]) / d, usada = via[i] >= 0 && via[j] >= 0, k = costo[i] + d * (1 + s * s * 34 + (s > .32 ? (s - .32) * 26 : 0)) * (usada ? .32 : 1) + (rio[j] && !usada ? cel * 2.2 : 0);
        if (k < costo[j]) { costo[j] = k; de[j] = i; meter(j, k + est(j)); } }
    }
    return null;
  }
  // cada lugar se conecta por un punto al lado de su plaza, no por el medio de las casas
  const puerta = l => { let b = nodo(l.x + l.lado, l.z), bn = 1e9; const i0 = nodo(l.x, l.z); for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { const i = i0 + dr * n + dc; if (i < 0 || i >= T) continue; const [x, z] = pos(i), d = Math.sqrt((x - l.x) * (x - l.x) + (z - l.z) * (z - l.z)), q = Math.abs(d - l.lado) + (rio[i] ? 500 : 0); if (q < bn) { bn = q; b = i; } } return b; };
  const P = [{ ...PUEB, lado: 120, tipo: 'pueblo' }, ...lugares.map(l => ({ x: l.x, z: l.z, lado: 75, tipo: l.tipo }))]; for (const p of P) p.i = puerta(p);
  const tramos = [], marcar = (L, t, a) => { if (!L || L.length < 2) return; tramos.push({ L, t, a }); for (const i of L) if (via[i] < 0 || t < via[i]) via[i] = t; };
  // carretera principal: cruza el territorio de borde a borde pasando por el pueblo
  const lado = Math.floor(rnd() * 4), enBorde = k => (r, c) => [r <= 1, c >= n - 2, r >= n - 2, c <= 1][k] && r > 6 * (k % 2) && c > 6 * ((k + 1) % 2) && r < n - 6 * (k % 2) && c < n - 6 * ((k + 1) % 2);
  marcar(ruta(P[0].i, -1, enBorde(lado)), 0, 1); marcar(ruta(P[0].i, -1, enBorde((lado + 2) % 4)), 0, 1);
  const dentro = [0], falta = new Set(P.map((_, i) => i).slice(1)); // árbol de caminos más corto…
  while (falta.size) { let b = null; for (const a of dentro) for (const q of falta) { const d = Math.sqrt((P[a].x - P[q].x) ** 2 + (P[a].z - P[q].z) ** 2) * (P[q].tipo === 'hamlet' ? 1.35 : 1); if (!b || d < b.d) b = { a, q, d }; }
    marcar(ruta(P[b.q].i, P[b.a].i), P[b.q].tipo === 'hamlet' ? 3 : 1, 0); dentro.push(b.q); falta.delete(b.q); }
  for (let k = 1; k < P.length; k++) { let b = null; for (let q = 1; q < P.length; q++) { if (q === k) continue; const d = Math.sqrt((P[k].x - P[q].x) ** 2 + (P[k].z - P[q].z) ** 2); if (d < 3600 && rnd() < .5 && (!b || d < b.d)) b = { q, d }; } if (b) marcar(ruta(P[k].i, P[b.q].i), P[k].tipo === 'village' ? 2 : 4, 0); } // …y algunos atajos
  // cada pedazo de camino se guarda una sola vez, cortado en los cruces (así los vehículos saben doblar)
  const arista = new Map(), grado = new Map(), ady = new Map(), llave = (a, b) => a < b ? a * T + b : b * T + a;
  for (const t of tramos) for (let k = 0; k < t.L.length - 1; k++) { const a = t.L[k], b = t.L[k + 1], q = llave(a, b), v = arista.get(q); if (!v) { arista.set(q, { a, b, t: t.t, pav: t.a }); for (const [x, y] of [[a, b], [b, a]]) { (ady.get(x) || ady.set(x, []).get(x)).push(y); grado.set(x, (grado.get(x) || 0) + 1); } } else { if (t.t < v.t) v.t = t.t; if (t.a) v.pav = 1; } }
  const fijo = new Set(P.map(p => p.i)), clase = (a, b) => { const v = arista.get(llave(a, b)); return v.t * 2 + v.pav; }, corte = i => fijo.has(i) || grado.get(i) !== 2 || clase(i, ady.get(i)[0]) !== clase(i, ady.get(i)[1]), usada = new Set(), out = [];
  const seguir = (a, b) => { const c = clase(a, b), L = [a]; let p = a, q = b; for (;;) { usada.add(llave(p, q)); L.push(q); if (corte(q)) break; const s = ady.get(q).find(x => x !== p); if (s === undefined || usada.has(llave(q, s))) break; p = q; q = s; } let Q = L.map(pos); for (let v = 0; v < 3; v++) Q = Q.map((q, k) => k && k < Q.length - 1 ? [(Q[k - 1][0] + 2 * q[0] + Q[k + 1][0]) / 4, (Q[k - 1][1] + 2 * q[1] + Q[k + 1][1]) / 4] : q); // curvas amplias
    out.push({ t: c >> 1, a: c & 1, p: Q.flatMap(q => q.map(v => Math.round(v * 10) / 10)) }); };
  const claves = [...ady.keys()]; for (const i of claves) if (corte(i)) for (const j of ady.get(i)) if (!usada.has(llave(i, j))) seguir(i, j);
  for (const v of arista.values()) if (!usada.has(llave(v.a, v.b))) seguir(v.a, v.b); // lazos sin cruces
  return out;
}
