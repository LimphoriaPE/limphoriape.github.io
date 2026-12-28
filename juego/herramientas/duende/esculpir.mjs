// Esculpe al duende del café (el protagonista) y guarda sus mallas en juego/mundo/duende.bin
//   npm i meshoptimizer@1.3.0   (en esta carpeta; solo para esta herramienta)
//   node esculpir.mjs [salida.bin]
// 1. La arcilla: volúmenes que se funden en un campo de distancias muy fino (0,4 cm en la cara y las manos).
// 2. Se saca la malla, se pinta (rubor, pliegues, uñas) y cada punto queda atado a sus huesos.
// 3. Se simplifica guardando el detalle donde importa: tres niveles (alto, bajo y lejos).
// 4. Poncho, sombrero, hojas de la barba, ojos y taza se arman aquí mismo con fórmulas (equipo.mjs).
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
import { HUESOS, hueso } from './huesos.mjs'; import { equipo } from './equipo.mjs'; import { ruido3, clamp, suave, mezcla, V } from './mates.mjs';

/* ── arcilla ── */
const G = {}; let g = null; const grupo = (n, celda) => g = G[n] = { n, celda, P: [] };
const rot = (rx = 0, ry = 0, rz = 0) => { const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)]; return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c]; };
const elip = (h, col, c, r, k = .02, o = {}) => g.P.push({ t: 0, h: hueso(h), col, c, r: Array.isArray(r) ? r : [r, r, r], M: rot(...(o.g || [])), k, ...o, R: Math.max(...[r].flat()) });
const curva = (h, col, pts, k = .02, o = {}) => { const hs = Array.isArray(h) ? h.map(hueso) : pts.map(() => hueso(h)); let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const p of pts) for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], p[i] - p[3]); b[i] = Math.max(b[i], p[i] + p[3]); } const c = a.map((v, i) => (v + b[i]) / 2); g.P.push({ t: 1, h: hs[0], hs, col, pts, k, ...o, c, R: Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]) }); };
let tSeg = 0;
function dist(p, x, y, z) {
  if (p.t === 0) { const M = p.M, X = x - p.c[0], Y = y - p.c[1], Z = z - p.c[2], a = (M[0] * X + M[3] * Y + M[6] * Z) / p.r[0], b = (M[1] * X + M[4] * Y + M[7] * Z) / p.r[1], c = (M[2] * X + M[5] * Y + M[8] * Z) / p.r[2], k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.sqrt((a / p.r[0]) ** 2 + (b / p.r[1]) ** 2 + (c / p.r[2]) ** 2); return k0 < 1e-6 ? -Math.min(...p.r) : k0 * (k0 - 1) / k1; }
  let m = 1e9; for (let i = 0; i < p.pts.length - 1; i++) { const A = p.pts[i], B = p.pts[i + 1], bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], X = x - A[0], Y = y - A[1], Z = z - A[2], h = clamp((X * bx + Y * by + Z * bz) / (bx * bx + by * by + bz * bz)), d = Math.sqrt((X - bx * h) ** 2 + (Y - by * h) ** 2 + (Z - bz * h) ** 2) - (A[3] + (B[3] - A[3]) * h); if (d < m) { m = d; tSeg = i + h; } } return m;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function campo(gr, x, y, z, lista = gr.P) { let d = 1; for (const p of lista) { const q = dist(p, x, y, z); d = p.resta ? -smin(-d, q, p.k) : smin(d, q, p.k); } return gr.mod ? d + gr.mod(x, y, z, d) : d; }

const PIEL = 'piel', S2 = [-1, 1], lado = s => s < 0 ? 'I' : 'D';
/* cabeza */
grupo('cabeza', .0042);
curva('cuello', PIEL, [[0, .90, -.02, .078], [0, 1.03, -.005, .074]], .04); // cuello
elip('cabeza', PIEL, [0, 1.155, -.012], [.146, .132, .146], .05); elip('cabeza', PIEL, [0, 1.052, .018], [.138, .098, .122], .06); // cráneo y quijada ancha
elip('mandibula', PIEL, [0, .972, .072], [.056, .036, .044], .035); // mentón
for (const s of S2) { const L = lado(s);
  elip('cabeza', PIEL, [s * .088, 1.082, .088], [.047, .04, .042], .035); // cachete alto, de manzana
  curva('ceja' + L, PIEL, [[s * .016, 1.184, .138, .016], [s * .058, 1.201, .126, .018], [s * .1, 1.19, .088, .010]], .034); // arco de la ceja
  elip('cabeza', PIEL, [s * .06, 1.146, .15], [.047, .041, .042], .014, { resta: true }); // cuenca
  curva('cabeza', PIEL, [[s * .02, 1.132, .137, .006], [s * .04, 1.113, .144, .0085], [s * .066, 1.108, .138, .009], [s * .092, 1.12, .117, .006]], .012); // párpado de abajo
  curva('cabeza', PIEL, [[s * .03, 1.095, .143, .004], [s * .06, 1.087, .142, .005], [s * .088, 1.098, .125, .003]], .010); // bolsita bajo el ojo
  curva('comisura' + L, PIEL, [[s * .05, 1.083, .148, .008], [s * .076, 1.052, .137, .010], [s * .083, 1.02, .118, .007]], .016); // pliegue de la sonrisa
  // orejas: largas, anchas como hoja, con la punta caída
  const o = 'oreja' + L; for (const [h, x, y, z, rx, ry, rz, gz] of [[1, .15, 1.108, -.008, .034, .034, .017, .1], [1, .182, 1.118, -.017, .038, .05, .0145, .16], [2, .22, 1.126, -.029, .042, .056, .0125, .06], [2, .258, 1.124, -.043, .04, .048, .0115, -.12], [3, .292, 1.112, -.056, .034, .035, .0105, -.4], [3, .322, 1.092, -.066, .028, .021, .009, -.72], [3, .343, 1.071, -.073, .018, .011, .007, -.9]]) elip(o + h, PIEL, [s * x, y, z], [rx, ry, rz], .02, { g: [0, s * .34, s * gz] });
  for (const [h, x, y, z, rx, ry, gz, sac] of [[1, .183, 1.112, .000, .03, .029, .1, .014], [2, .224, 1.121, -.013, .036, .034, .05, .011], [2, .262, 1.115, -.028, .03, .024, -.25, .008], [3, .296, 1.1, -.043, .02, .013, -.6, .007]]) elip(o + h, 'hueco', [s * x, y, z], [rx, ry, sac], .010, { g: [0, s * .34, s * gz], resta: true }); // concha
  curva([o + 1, o + 1, o + 2, o + 2, o + 3], PIEL, [[s * .16, 1.082, .007, .006], [s * .19, 1.106, .0, .007], [s * .225, 1.113, -.014, .006], [s * .262, 1.106, -.03, .004], [s * .285, 1.1, -.041, .002]], .010); // cartílago
  elip(o + 1, PIEL, [s * .16, 1.063, .008], [.02, .024, .014], .016); // lóbulo
}
curva('cabeza', PIEL, [[0, 1.182, .137, .015], [0, 1.14, .158, .0175], [0, 1.108, .178, .026]], .022); // tabique
elip('cabeza', PIEL, [0, 1.09, .186], [.040, .036, .037], .018); for (const s of S2) { elip('cabeza', PIEL, [s * .033, 1.08, .168], [.021, .019, .023], .012); curva('cabeza', 'hueco', [[s * .0165, 1.064, .186, .0085], [s * .02, 1.075, .178, .006]], .006, { resta: true }); } // nariz ancha con sus huecos
curva('cabeza', PIEL, [[-.05, 1.04, .135, .012], [0, 1.034, .152, .015], [.05, 1.04, .135, .012]], .018); // labio de arriba (lo tapa el bigote)
{ const boca = [[-.074, 1.036, .118], [-.05, 1.019, .137], [-.025, 1.01, .149], [0, 1.0075, .153], [.025, 1.01, .149], [.05, 1.019, .137], [.074, 1.036, .118]]; const prof = d => boca.map(([x, y, z], i) => [x * .96, y, z - d, [.0035, .0085, .0115, .0125, .0115, .0085, .0035][i]]);
  curva('mandibula', PIEL, boca.map(([x, y, z], i) => [x * .93, y - .0175, z - .004, [.004, .009, .0115, .0125, .0115, .009, .004][i]]), .012); // labio de abajo
  curva('cabeza', 'boca', prof(.0), .005, { resta: true }); curva('cabeza', 'boca', prof(.014), .004, { resta: true }); curva('cabeza', 'boca', prof(.03), .004, { resta: true }); }
g.mod = (x, y, z, d) => { if (Math.abs(d) > .03 || z < .02) return 0; let r = 0; const ax = Math.abs(x);
  { const m = suave(1.205, 1.218, y) * suave(1.262, 1.25, y) * suave(.11, .07, ax) * suave(.07, .1, z); r += Math.sin((y + .10 * ax * ax * 6) * 440) * .0011 * m; } // arrugas de la frente
  { const m = suave(.098, .108, ax) * suave(.142, .128, ax) * suave(1.115, 1.13, y) * suave(1.185, 1.165, y); r += Math.sin((y - 1.15) * (340 - ax * 700)) * .0009 * m; } // patas de gallo
  r += (ruido3(x * 26 + 4, y * 26, z * 26) - .5) * .0022; return r; };

/* camisa */
grupo('camisa', .0085); const CAM = 'camisa', seno30 = .5, cos30 = .866, SH = s => [s * .172, .885, 0], enBrazo = (s, d, dz = 0) => [s * (.172 + d * seno30), .885 - d * cos30, dz];
elip('pecho', CAM, [0, .80, .002], [.168, .14, .132], .06); elip('espalda', CAM, [0, .645, .024], [.188, .165, .17], .08); elip('cadera', CAM, [0, .53, .01], [.17, .07, .148], .05); elip('pecho', CAM, [0, .90, -.01], [.12, .06, .09], .05);
for (const s of S2) { const L = lado(s); elip('hombro' + L, CAM, [s * .145, .885, -.002], [.066, .058, .066], .05); curva(['brazo' + L, 'brazo' + L, 'codo' + L], CAM, [[...enBrazo(s, .0), .062], [...enBrazo(s, .15), .054], [...enBrazo(s, .168), .053]], .04); curva('codo' + L, CAM, [[...enBrazo(s, .165), .053], [...enBrazo(s, .225), .050], [...enBrazo(s, .25), .049]], .03);
  for (const d of [.245, .258]) { const c = enBrazo(s, d); elip('codo' + L, CAM, c, [.056, .0115, .056], .006, { g: [0, 0, s * .5236] }); } } // puños doblados
g.mod = (x, y, z) => { const ax = Math.abs(x), d = (ax - .172) * seno30 + (.885 - y) * cos30; return ax > .19 ? Math.sin(d * 150 + z * 40) * .0024 * suave(.05, .12, d) * suave(.24, .22, d) : 0; };

/* manos y antebrazos */
for (const s of S2) { const L = lado(s); grupo('mano' + L, .0038); const pt = (d, lat = 0, dz = 0) => [s * (.172 + d * seno30 + lat * cos30), .885 - d * cos30 + lat * seno30, dz]; // lat + : dorso (hacia afuera)
  curva(['codo' + L, 'codo' + L, 'mano' + L], PIEL, [[...pt(.2), .036], [...pt(.27, .002), .036], [...pt(.325), .0275]], .02); // antebrazo
  const W = .325, Q = 1.22, G3 = { g: [0, 0, s * .5236] }; elip('mano' + L, PIEL, pt(W + .045 * Q, .001, .001), [.0235 * Q, .044 * Q, .043 * Q], .02, G3); elip('mano' + L, PIEL, pt(W + .036 * Q, -.012 * Q, .024 * Q), [.02 * Q, .03 * Q, .019 * Q], .016, G3); // palma y base del pulgar
  for (const [z, l, r] of [[.0275, .9, .0152], [.001, 1, .016], [-.0245, .84, .0145]]) { const a = W + .082 * Q, b = a + .034 * l * Q, c = b + .030 * l * Q, R = r * Q, Z = z * Q; curva(['dedosA' + L, 'dedosA' + L, 'dedosB' + L, 'dedosB' + L], PIEL, [[...pt(a - .012 * Q, .002, Z * .92), R], [...pt(b, .001, Z * 1.08), R * .96], [...pt(b + .004, 0, Z * 1.09), R * .97], [...pt(c, -.004, Z * 1.12), R * .86]], .0065); elip('dedosA' + L, PIEL, pt(a - .004, .013 * Q, Z), [.008 * Q, .010 * Q, .0115 * Q], .008); elip('dedosB' + L, 'una', pt(c + .005, .0072 * Q, Z * 1.12), [.0045 * Q, .0085 * Q, .0085 * Q], .003, G3); }
  curva(['mano' + L, 'pulgar' + L, 'pulgar' + L], PIEL, [[...pt(W + .024 * Q, -.008, .03 * Q), .018 * Q], [...pt(W + .05 * Q, -.013, .058 * Q), .0165 * Q], [...pt(W + .082 * Q, -.013, .069 * Q), .0145 * Q]], .011); elip('pulgar' + L, 'una', pt(W + .092 * Q, -.006 * Q, .076 * Q), [.006 * Q, .008 * Q, .006 * Q], .003);
  g.mod = (x, y, z) => (ruido3(x * 40, y * 40, z * 40) - .5) * .0014; }

/* pantalón remangado */
grupo('pantalon', .0075); const PAN = 'pantalon'; elip('cadera', PAN, [0, .505, .004], [.176, .062, .153], .05); elip('cadera', PAN, [0, .455, 0], [.158, .055, .125], .05);
for (const s of S2) { const L = lado(s); curva(['muslo' + L, 'muslo' + L, 'rodilla' + L], PAN, [[s * .09, .45, 0, .087], [s * .1, .29, .006, .072], [s * .104, .25, .008, .071]], .035, { union: s }); curva('rodilla' + L, PAN, [[s * .104, .255, .008, .071], [s * .108, .185, .002, .069]], .03, { union: s }); for (const y of [.186, .172]) elip('rodilla' + L, PAN, [s * .108, y, .002], [.074, .0115, .074], .006, { union: s }); }
g.mod = (x, y, z) => { const ax = Math.abs(x); return Math.sin(y * 170 + z * 34 + ax * 30) * .003 * suave(.38, .30, y) * suave(.19, .205, y) + Math.sin(Math.atan2(z, ax - .1) * 6 + y * 20) * .0022 * suave(.2, .3, y); };

/* pies grandes y ojotas */
for (const s of S2) { const L = lado(s), gi = s * .17, ro = (x, z) => [s * .108 + x * Math.cos(gi) + z * Math.sin(gi), z * Math.cos(gi) - x * Math.sin(gi)], pp = (x, y, z) => { const [a, b] = ro(x, z); return [a, y, b]; };
  grupo('pie' + L, .0042); curva(['rodilla' + L, 'rodilla' + L, 'pie' + L], PIEL, [[s * .108, .24, -.002, .046], [s * .109, .17, -.006, .043], [s * .109, .10, -.006, .034]], .02); // canilla
  elip('pie' + L, PIEL, pp(0, .052, -.022), [.037, .036, .04], .025); elip('pie' + L, PIEL, pp(0, .06, .03), [.04, .036, .062], .03, { g: [.28, gi, 0] }); elip('punta' + L, PIEL, pp(s * .003, .038, .084), [.05, .024, .04], .02, { g: [0, gi, 0] }); for (const q of S2) elip('pie' + L, PIEL, pp(q * .032, .088, -.006), .0145, .012); // talón, empeine, planta y tobillos
  for (let k = 0; k < 5; k++) { const x = -s * (.036 - k * .0185), z = .122 - k * k * .0034, r = [.0195, .0148, .0138, .0128, .012][k]; elip('punta' + L, PIEL, pp(x, .031, z), [r, r * .92, r * 1.25], .006, { g: [0, gi, 0] }); elip('punta' + L, 'una', pp(x, .031 + r * .74, z + r * .66), [r * .55, r * .22, r * .5], .0025, { g: [.6, gi, 0] }); }
  grupo('ojota' + L, .0045); elip('pie' + L, 'suela', pp(0, .012, -.02), [.05, .0125, .055], .02, { g: [0, gi, 0] }); elip('pie' + L, 'suela', pp(s * .002, .012, .035), [.053, .0125, .06], .03, { g: [0, gi, 0] }); elip('punta' + L, 'suela', pp(s * .002, .012, .09), [.061, .0125, .056], .03, { g: [0, gi, 0] });
  curva('punta' + L, 'correa', [pp(-.058, .018, .066), pp(-.044, .05, .062), pp(-.012, .068, .054), pp(.022, .064, .056), pp(.047, .046, .064), pp(.06, .018, .07)].map(p => [...p, .0075]), .004); curva('pie' + L, 'correa', [pp(-.048, .018, -.01), pp(-.047, .06, -.03), pp(-.03, .082, -.058), pp(0, .086, -.066), pp(.03, .082, -.058), pp(.047, .06, -.03), pp(.048, .018, -.01)].map(p => [...p, .0065]), .004); curva('pie' + L, 'correa', [pp(-.044, .064, -.032), pp(-.03, .098, .0), pp(0, .108, .018), pp(.03, .098, .0), pp(.044, .064, -.032)].map(p => [...p, .0065]), .004); }

/* ── color ── (sRGB; el juego lo pasa a luz lineal) */
const RGB = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255), C = { piel: RGB(0x80573f), hueco: RGB(0x573729), boca: RGB(0x3a120e), una: RGB(0xb08564), camisa: RGB(0xeadfc8), pantalon: RGB(0xc0a478), suela: RGB(0x2c1f18), correa: RGB(0x5b3520) }, ALFA = { piel: .5, hueco: .5, boca: .5, una: .35, camisa: 1, pantalon: 1, suela: .25, correa: .25 };
const gauss = (x, y, z, a, r) => Math.exp(-((x - a[0]) ** 2 + (y - a[1]) ** 2 + (z - a[2]) ** 2) / (r * r));
function pintar(gr, x, y, z, base, esPiel, conc, ao) { let c = [...base]; const mz = (h, t) => { const q = RGB(h); c = c.map((v, i) => mezcla(v, q[i], clamp(t))); }, ax = Math.abs(x);
  if (esPiel) { if (gr.n === 'cabeza') { mz(0x8c4a36, .5 * gauss(ax, y, z, [.092, 1.082, .115], .04) + .62 * gauss(x, y, z, [0, 1.088, .215], .042)); mz(0x844732, .4 * suave(.2, .33, ax)); mz(0xa06c48, .4 * gauss(x, y, z, [0, 1.225, .14], .06) + .35 * gauss(x, y, z, [0, 1.145, .175], .02)); mz(0x5d3423, .55 * gauss(ax, y, z, [.06, 1.15, .13], .046)); mz(0x98483a, .7 * gauss(ax * .45, y, z, [0, .992, .152], .02)); }
    if (gr.n.startsWith('mano')) mz(0x9a6242, .5 * suave(.62, .50, y)); if (gr.n.startsWith('pie')) mz(0x9a6040, .4 * suave(.05, .02, y));
    const pec = ruido3(x * 210, y * 210, z * 210), man = ruido3(x * 17 + 3, y * 17, z * 17); c = c.map(v => v * (.93 + man * .14)); if (pec > .84) mz(0x5a2c18, (pec - .84) * 2.6); } // tueste disparejo y pecas, como el grano
  const o = .42 + .58 * ao; c = c.map((v, i) => v * mezcla(1, o, 1) * (1 + clamp(conc, -.3, .22) * [.8, 1, 1.05][i])); return c; }

/* ── malla: redes de superficie, solo cerca de la piel ── */
function mallar(gr) {
  const c = gr.celda, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of gr.P) if (!p.resta) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p.c[i] - p.R); mx[i] = Math.max(mx[i], p.c[i] + p.R); } for (let i = 0; i < 3; i++) { mn[i] -= c * 3; mx[i] += c * 3; }
  const [nx, ny, nz] = [0, 1, 2].map(i => Math.ceil((mx[i] - mn[i]) / c) + 1), sy = nx, sz = nx * ny, D = new Float32Array(sz * nz).fill(1), B = 8, r = B * c;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const X = mn[0] + (i + B / 2) * c, Y = mn[1] + (j + B / 2) * c, Z = mn[2] + (k + B / 2) * c, L = gr.P.filter(p => Math.hypot(X - p.c[0], Y - p.c[1], Z - p.c[2]) < p.R + r + p.k + .012); if (!L.some(p => !p.resta)) continue;
    for (let z = k; z < Math.min(nz, k + B + 1); z++) for (let y = j; y < Math.min(ny, j + B + 1); y++) for (let x = i; x < Math.min(nx, i + B + 1); x++) if (x < i + B && y < j + B && z < k + B) D[x + y * sy + z * sz] = campo(gr, mn[0] + x * c, mn[1] + y * c, mn[2] + z * c, L); }
  const id = new Int32Array(D.length).fill(-1), pos = [], idx = [], ej = [1, sy, sz], esq = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], ar = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const o = x + y * sy + z * sz; let m = 0; for (let q = 0; q < 8; q++) if (D[o + esq[q]] < 0) m |= 1 << q; if (!m || m === 255) continue; let a = 0, b = 0, e = 0, w = 0; for (const [u, v] of ar) { if ((m >> u & 1) === (m >> v & 1)) continue; const du = D[o + esq[u]], t = du / (du - D[o + esq[v]]); a += (u & 1) + ((v & 1) - (u & 1)) * t; b += (u >> 1 & 1) + ((v >> 1 & 1) - (u >> 1 & 1)) * t; e += (u >> 2) + ((v >> 2) - (u >> 2)) * t; w++; } id[o] = pos.length / 3; pos.push(mn[0] + (x + a / w) * c, mn[1] + (y + b / w) * c, mn[2] + (z + e / w) * c); }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const o = x + y * sy + z * sz, s = D[o] < 0; for (let a = 0; a < 3; a++) { if ((D[o + ej[a]] < 0) === s) continue; const u = ej[(a + 1) % 3], v = ej[(a + 2) % 3], A = id[o], P = id[o - u], Q = id[o - u - v], R = id[o - v]; if (A < 0 || P < 0 || Q < 0 || R < 0) continue; s ? idx.push(A, P, Q, A, Q, R) : idx.push(A, Q, P, A, R, Q); } }
  return { pos, idx };
}
const NH = HUESOS.length;
function terminarGrupo(gr) { // normales, huesos, oclusión y color de la malla fina
  const { pos, idx } = mallar(gr), n = pos.length / 3, nor = new Float32Array(n * 3), col = new Float32Array(n * 4), W = new Float32Array(n * NH), e = gr.celda * .5, otros = Object.values(G).filter(o => o !== gr), lej = (p, x, y, z, m) => Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) < p.R + m;
  const ady = Array.from({ length: n }, () => []); for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = idx[i + k], b = idx[i + (k + 1) % 3]; if (!ady[a].includes(b)) ady[a].push(b); if (!ady[b].includes(a)) ady[b].push(a); }
  const base = new Float32Array(n * 3), piel = new Uint8Array(n), alfa = new Float32Array(n), oc = new Float32Array(n), dentro = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; const L = gr.P.filter(p => lej(p, x, y, z, .05 + p.k)), f = (a, b, c) => campo(gr, a, b, c, L);
    const grad = () => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), q = [a - b - c + d, -a - b + c + d, -a + b - c + d], l = Math.hypot(...q) || 1; return q.map(v => v / l); }; let N = grad(); const d = clamp(f(x, y, z), -gr.celda, gr.celda); x -= N[0] * d; y -= N[1] * d; z -= N[2] * d; N = grad(); pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor.set(N, i * 3);
    // de qué volumen es cada punto: da el hueso y el color
    let dm = 1e9; const ds = L.map(p => { const q = dist(p, x, y, z), h = p.t ? p.hs[Math.min(p.hs.length - 1, Math.round(tSeg))] : p.h; if (!p.resta) dm = Math.min(dm, q); return [p, q, h]; }); let sc = 0, B = [0, 0, 0], al = 0; for (const [p, q, h] of ds) { if (p.resta) continue; const w = Math.exp(-(q - dm) / .007); W[i * NH + h] += w; const wc = Math.exp(-(q - dm) / .0022), q2 = C[p.col]; sc += wc; for (let k = 0; k < 3; k++) B[k] += q2[k] * wc; al += ALFA[p.col] * wc; } B = B.map(v => v / sc); al /= sc; for (const [p, q] of ds) if (p.resta && p.col !== PIEL) { const t = suave(.0045, .0005, Math.abs(q)) * (p.col === 'hueco' ? .8 : 1); B = B.map((v, k) => mezcla(v, C[p.col][k], t)); } base.set(B, i * 3); alfa[i] = al; piel[i] = al < .75 && al > .3 ? 1 : 0;
    let s = 0; for (let h = 0; h < NH; h++) s += W[i * NH + h]; for (let h = 0; h < NH; h++) W[i * NH + h] /= s;
    const OL = otros.map(o => [o, o.P.filter(p => lej(p, x, y, z, .16))]).filter(q => q[1].length), F = (a, b, c) => { let m = f(a, b, c); for (const [o, l] of OL) m = Math.min(m, campo(o, a, b, c, l)); return m; }; let q = 0; for (const h of [.008, .02, .045, .09]) q += Math.max(0, h - F(x + N[0] * h, y + N[1] * h, z + N[2] * h)) / h; oc[i] = clamp(1.05 - q * .3, .12, 1) * (.8 + .2 * suave(0, .3, y)); for (const [o, l] of OL) if (campo(o, x, y, z, l) < -.014) dentro[i] = 1; }
  // los pesos se suavizan sobre la malla: las articulaciones doblan como carne y no como bisagra
  const pasos = Math.round(.03 / gr.celda); let A = W, Bf = new Float32Array(W.length); for (let t = 0; t < pasos; t++) { for (let i = 0; i < n; i++) { const q = ady[i], u = i * NH; for (let h = 0; h < NH; h++) { let s = 0; for (const j of q) s += A[j * NH + h]; Bf[u + h] = q.length ? A[u + h] * .4 + s / q.length * .6 : A[u + h]; } } [A, Bf] = [Bf, A]; }
  // zonas de gesto que mueven la piel de alrededor
  if (gr.n === 'cabeza') for (let i = 0; i < n; i++) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; for (const [h, c, r, f] of [['comisuraI', [-.08, 1.045, .12], .03, .8], ['comisuraD', [.08, 1.045, .12], .03, .8], ['cejaI', [-.06, 1.2, .135], .036, .85], ['cejaD', [.06, 1.2, .135], .036, .85], ['mandibula', [0, .985, .11], .05, .9]]) { let w = f * gauss(...p, c, r); if (h === 'mandibula') w *= suave(1.012, 1.004, p[1] - .012 * Math.min(1, (p[0] / .06) ** 2)); if (w < .02) continue; const u = i * NH; for (let q = 0; q < NH; q++) A[u + q] *= 1 - w; A[u + hueso(h)] += w; } if (p[1] > 1.012 + .012 * Math.min(1, (p[0] / .06) ** 2)) { const u = i * NH, m = hueso('mandibula'); A[u + hueso('cabeza')] += A[u + m]; A[u + m] = 0; } }
  // curvatura: oscurece los pliegues y aclara los filos, como un pincel seco
  let H = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0, b = 0, c = 0; const q = ady[i]; for (const j of q) { a += pos[j * 3] - pos[i * 3]; b += pos[j * 3 + 1] - pos[i * 3 + 1]; c += pos[j * 3 + 2] - pos[i * 3 + 2]; } H[i] = q.length ? -(a * nor[i * 3] + b * nor[i * 3 + 1] + c * nor[i * 3 + 2]) / q.length / gr.celda : 0; } for (let t = 0; t < 2; t++) { const K = H.slice(); for (let i = 0; i < n; i++) { let s = 0; for (const j of ady[i]) s += K[j]; if (ady[i].length) H[i] = K[i] * .5 + s / ady[i].length * .5; } }
  for (let i = 0; i < n; i++) { const c = pintar(gr, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]], piel[i], H[i] * 1.6, oc[i]); col.set([...c.map(v => clamp(v)), alfa[i]], i * 4); }
  const vis = []; for (let i = 0; i < idx.length; i += 3) if (!(dentro[idx[i]] && dentro[idx[i + 1]] && dentro[idx[i + 2]])) vis.push(idx[i], idx[i + 1], idx[i + 2]); // lo que queda metido dentro de la ropa no se guarda
  return { n: gr.n, pos: Float32Array.from(pos), nor, col, W: A, idx: Uint32Array.from(vis) };
}
const cuatro = (W, i) => { const L = []; for (let h = 0; h < NH; h++) if (W[i * NH + h] > .004) L.push([h, W[i * NH + h]]); L.sort((a, b) => b[1] - a[1]); L.length = Math.min(4, L.length); const s = L.reduce((a, q) => a + q[1], 0); return L.map(([h, w]) => [h, w / s]); };

await MS.ready; const t0 = Date.now(), finas = Object.values(G).map(terminarGrupo); console.log('arcilla', finas.map(f => f.n + ' ' + f.pos.length / 3).join(' · '), (Date.now() - t0) / 1000 + ' s');
const PARTE = { cabeza: .42, camisa: .05, manoI: .115, manoD: .115, pantalon: .1, pieI: .075, pieD: .075, ojotaI: .025, ojotaD: .025 };
function nivel(tri, minimo = 0) { // simplifica cada parte y las junta
  const M = { pos: [], nor: [], col: [], hue: [], idx: [] };
  for (const f of finas) { const meta = Math.max(minimo, Math.round(tri * PARTE[f.n])) * 3, n = f.pos.length / 3, at = new Float32Array(n * 7); for (let i = 0; i < n; i++) { at.set(f.nor.subarray(i * 3, i * 3 + 3), i * 7); at.set(f.col.subarray(i * 4, i * 4 + 4), i * 7 + 3); }
    const [ix, err] = MS.simplifyWithAttributes(f.idx, f.pos, 3, at, 7, [.55, .55, .55, .35, .35, .35, .2], null, meta, 1, []); const mapa = new Map(); for (const v of ix) { let q = mapa.get(v); if (q === undefined) { mapa.set(v, q = M.pos.length / 3); M.pos.push(...f.pos.subarray(v * 3, v * 3 + 3)); M.nor.push(...f.nor.subarray(v * 3, v * 3 + 3)); M.col.push(...f.col.subarray(v * 4, v * 4 + 4)); M.hue.push(cuatro(f.W, v)); } M.idx.push(q); } }
  return M; }
const mallas = { cuerpo2: nivel(+(process.env.TRI || 19000)), cuerpo1: nivel(8500), cuerpo0: nivel(1500) }; for (const [d, n] of [[2, 2], [1, 1], [0, 0]]) { const e = equipo(d, (x, y, z) => campo(G.cabeza, x, y, z)); mallas['equipo' + n] = e.ropa; mallas['sombrero' + n] = e.sombrero; const M = mallas['cuerpo' + n], b = M.pos.length / 3, q = e.piel; M.pos.push(...q.pos); M.nor.push(...q.nor); M.col.push(...q.col); M.hue.push(...q.hue); M.idx.push(...q.idx.map(v => v + b)); }

/* ── archivo ── */
const cab = { huesos: HUESOS.map(h => [h.n, h.p, ...h.c]), mallas: {} }, partes = []; let off = 0; const mete = b => { const o = off; partes.push(b); off += b.length; const r = (4 - off % 4) % 4; if (r) { partes.push(Buffer.alloc(r)); off += r; } return o; }, buf = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength), ESC = 1.6;
for (const [k, M] of Object.entries(mallas)) { const n = M.pos.length / 3, q = { n, i: M.idx.length }; if (n > 65535) throw new Error('demasiados puntos'); q.p = mete(buf(Int16Array.from(M.pos, v => Math.round(clamp(v / ESC, -1, 1) * 32767)))); q.o = mete(buf(Int8Array.from(M.nor, v => Math.round(clamp(v, -1, 1) * 127)))); q.c = mete(buf(Uint8Array.from(M.col, (v, i) => Math.round(clamp(M.uv && i % 4 < 3 ? v / 2 : v) * 255)))); if (M.uv) q.u = mete(buf(Uint16Array.from(M.uv, v => Math.round(clamp(v) * 65535))));
  const hi = new Uint8Array(n * 4), hw = new Uint8Array(n * 4); M.hue.forEach((L, i) => { let s = 0; L.forEach(([h, w], j) => { hi[i * 4 + j] = h; s += hw[i * 4 + j] = Math.round(w * 255); }); hw[i * 4] += 255 - s; }); q.h = mete(buf(hi)); q.w = mete(buf(hw)); q.x = mete(buf(Uint16Array.from(M.idx))); cab.mallas[k] = q; console.log(k.padEnd(10), n, 'puntos', M.idx.length / 3, 'triángulos'); }
const j = Buffer.from(JSON.stringify(cab)), pre = Buffer.alloc(8); pre.write('DUE1'); pre.writeUInt32LE(j.length, 4); const rell = Buffer.alloc((4 - (8 + j.length) % 4) % 4), sal = process.argv[2] || fileURLToPath(new URL('../../mundo/duende.bin', import.meta.url)); fs.writeFileSync(sal, Buffer.concat([pre, j, rell, ...partes])); console.log(sal, Math.round(fs.statSync(sal).size / 1024) + ' KB', (Date.now() - t0) / 1000 + ' s');
