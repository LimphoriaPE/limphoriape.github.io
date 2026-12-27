// Escultura digital: personas y animales de una sola piel continua, con esqueleto adentro.
//  1. Cada cuerpo se describe con volúmenes sencillos (músculos, cabeza, patas), como bolitas de arcilla.
//  2. Un campo de distancias los funde con transiciones suaves y se saca la malla de su superficie («redes de superficie»).
//  3. Cada vértice queda atado a sus huesos (cadera, rodilla, hombro, codo, pecho, cuello…): al moverse, la piel se dobla y no se parte.
//  4. El ruido procedural da pelaje, tejido y manchas; la oclusión de los pliegues se calcula aquí mismo y queda pintada (gratis para el celular).
//  5. Luz de borde: el cielo y el sol a contraluz dibujan el filo de la silueta.
// Todo se calcula una vez por tipo al cargar y se comparte. No usa la semilla del mundo.
import * as THREE from 'three';
import { material as matPBR } from './pbr.js';
import { GLSL_RUIDO3, bordear } from './borde.js';

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, suave = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ── ruido procedural (igual en la CPU y en los sombreadores) ── */
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export function ruido3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(h3(X, Y, Z), h3(X + 1, Y, Z), u), m(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), m(m(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), m(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w); }
// piel y pelaje: el color viene en los vértices; su canal alfa dice qué es (1 pelo o tela · 0,5 piel · 0 ojo brillante)
const obcPiel = sh => { bordear(sh);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPo; attribute vec4 mancha; varying vec4 vMan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPo = position; vMan = mancha;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPo; varying vec4 vMan; float gPelo = 0., gRz = 0., gA = 0.;\n${GLSL_RUIDO3}`).replace('#include <color_fragment>', `{ vec3 base = vColor.rgb; if (vMan.a < .25) { float d = vMan.a + (ruido3(vPo * 13.) - .5) * .05, w = max(fwidth(d), .004); base = mix(base, vMan.rgb, smoothstep(w, -w, d)); } diffuseColor.rgb *= base; } // manchas con borde nítido y redondeado (sin manchas, el atributo vale 1)
      { float px = length(fwidth(vPo)), cerca = smoothstep(.02, .004, px); gPelo = smoothstep(.6, .95, vColor.a);
        if (cerca > 0.) { float a = ruido3(vPo * vec3(150., 46., 150.)), b = ruido3(vPo * 34. + 7.); gRz = (a * .6 + b * .4 - .5) * cerca; gA = a; diffuseColor.rgb *= 1. + gRz * mix(.12, .62, gPelo) * step(.2, vColor.a); } }`)
    .replace('#include <normal_fragment_maps>', `#ifdef STANDARD
        if (vColor.a > .2 && gRz != 0.) { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1), h = mix(.001, .0042, gPelo) * smoothstep(.02, .004, length(fwidth(vPo))); vec2 dh = vec2(ruido3((vPo + dFdx(vPo)) * vec3(150., 46., 150.)), ruido3((vPo + dFdy(vPo)) * vec3(150., 46., 150.))) - gA; vec3 gr = sign(det) * h * (dh.x * r1 + dh.y * r2); normal = normalize(abs(det) * normal - gr); }
        roughnessFactor = vColor.a < .2 ? .12 : mix(.62, .92, gPelo);
      #endif`); };
const obcTela = sh => { bordear(sh); };
let PIEL = null; const matPiel = () => PIEL ??= matPBR({ vertexColors: true }, { roughness: .85, envMapIntensity: .45 }, { obc: obcPiel });
/** material de tejido con su foto, su relieve de hilos y luz de borde */
export const matTela = p => matPBR(p, { roughness: .95, envMapIntensity: .35 }, { obc: obcTela });

/* ── volúmenes ── */
function volumen(o, hueso) { // lee un volumen de una pieza de three.js (cápsula, bola o tubo, con su giro y su escala)
  const p = o.geometry.parameters, t = o.geometry.type, m = o.matrixWorld, i = m.clone().invert().elements, e = m.getMaxScaleOnAxis(); let ya, yb, ra, rb;
  if (t === 'CapsuleGeometry') { ya = -p.length / 2; yb = p.length / 2; ra = rb = p.radius; } else if (t === 'SphereGeometry') { ya = yb = 0; ra = rb = p.radius; } else { ra = p.radiusBottom; rb = p.radiusTop; ya = -p.height / 2 + ra * .5; yb = p.height / 2 - rb * .5; if (yb < ya) ya = yb = 0; }
  const c = V().setFromMatrixPosition(m), sc = V().setFromMatrixScale(m), rm = Math.max(ra, rb) * Math.cbrt(sc.x * sc.y * sc.z);
  return { i, ya, yb, ra, rb, x: c.x, y: c.y, z: c.z, R: (Math.max(ra, rb) + (yb - ya) / 2) * e, r: rm, k: (o.userData.k ?? .85) * rm, hueso, resta: !!o.userData.resta, mancha: !!o.userData.mancha, pelo: o.userData.pelo, color: o.material.color };
}
function dVol(P, x, y, z) { const i = P.i, lx = i[0] * x + i[4] * y + i[8] * z + i[12], ly = i[1] * x + i[5] * y + i[9] * z + i[13], lz = i[2] * x + i[6] * y + i[10] * z + i[14], h = P.yb - P.ya, t = h > 0 ? clamp((ly - P.ya) / h) : 0, qy = ly - P.ya - t * h, L = Math.sqrt(lx * lx + qy * qy + lz * lz) + 1e-9, gx = lx / L, gy = qy / L, gz = lz / L;
  const a = i[0] * gx + i[1] * gy + i[2] * gz, b = i[4] * gx + i[5] * gy + i[6] * gz, c = i[8] * gx + i[9] * gy + i[10] * gz; return (L - P.ra - (P.rb - P.ra) * t) / Math.sqrt(a * a + b * b + c * c); }
const smin = (a, b, k) => { if (k <= 1e-5) return a < b ? a : b; const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

function campo(vols, H, ruga) { // distancia a la piel; cada hueso funde lo suyo y luego se une a los demás solo cerca de su articulación
  const nb = H.length, dB = new Float64Array(nb), por = H.map((_, b) => vols.filter(v => v.hueso === b && !v.resta && !v.mancha)), restas = vols.filter(v => v.resta);
  const J = H.map((h, b) => { const p = V().setFromMatrixPosition(h.matrixWorld), r = por[b][0]?.r || .05; return { x: p.x, y: p.y, z: p.z, k: h.userData.k ?? r * 1.25, al: h.userData.alcance ?? r * 3.4 }; });
  let act = por, rAct = restas; const listas = por.map(() => []);
  /** antes de medir muchos puntos juntos, deja solo los volúmenes que pueden tocarlos (radio alrededor del centro) */
  const activar = (x, y, z, rad) => { for (let b = 0; b < nb; b++) { const L = listas[b]; L.length = 0; for (const P of por[b]) { const l = P.R + rad + P.k, a = x - P.x, c = y - P.y, e = z - P.z; if (a * a + c * c + e * e < l * l) L.push(P); } } rAct = restas.filter(P => Math.hypot(x - P.x, y - P.y, z - P.z) < P.R + rad + P.k); act = listas; };
  const f = (x, y, z) => { let d = 1e3;
    for (let b = 0; b < nb; b++) { let q = 1e3; for (const P of act[b]) { const cx = x - P.x, cy = y - P.y, cz = z - P.z; if (Math.sqrt(cx * cx + cy * cy + cz * cz) - P.R > q + P.k) continue; q = smin(q, dVol(P, x, y, z), P.k); } dB[b] = q;
      if (q > 900) continue; if (!b || d > 900) d = Math.min(d, q); else { const a = J[b], l = Math.sqrt((x - a.x) ** 2 + (y - a.y) ** 2 + (z - a.z) ** 2) / a.al; d = smin(d, q, a.k * Math.max(0, 1 - l * l)); } }
    for (const P of rAct) d = -smin(-d, dVol(P, x, y, z), P.k * .6);
    const c = ruga ? suave(ruga[2], ruga[2] + .08, y) * suave(ruga[3] + .06, ruga[3], x) : 0; return c ? d + (ruido3(x * ruga[0], y * ruga[0], z * ruga[0]) - .5) * ruga[1] * c : d; }; // la lana solo arruga el cuerpo, no las patas ni la cara
  return { f, dB, J, por, activar };
}

/* ── redes de superficie: malla lisa de una caja del campo ── */
function redes({ f, activar }, mn, mx, c, holgura, S) {
  const n = [0, 1, 2].map(a => Math.max(2, Math.ceil((mx[a] - mn[a]) / c) + 1)), [nx, ny, nz] = n, sy = nx, sz = nx * ny, D = new Float32Array(nx * ny * nz).fill(9), B = 4, r = B * c * .87 + holgura;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const cx = mn[0] + (i + B / 2) * c, cy = mn[1] + (j + B / 2) * c, cz = mn[2] + (k + B / 2) * c; activar(cx, cy, cz, r + B * c); const h = f(cx, cy, cz), lejos = Math.abs(h) > r;
    for (let z = k; z < Math.min(nz, k + B); z++) for (let y = j; y < Math.min(ny, j + B); y++) for (let x = i; x < Math.min(nx, i + B); x++) D[x + y * sy + z * sz] = lejos ? h : f(mn[0] + x * c, mn[1] + y * c, mn[2] + z * c); }
  const id = new Int32Array(D.length).fill(-1), ej = [1, sy, sz], esq = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], ar = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const o = x + y * sy + z * sz; let m = 0; for (let q = 0; q < 8; q++) if (D[o + esq[q]] < 0) m |= 1 << q; if (!m || m === 255) continue;
    let px = 0, py = 0, pz = 0, w = 0; for (const [a, b] of ar) { if ((m >> a & 1) === (m >> b & 1)) continue; const da = D[o + esq[a]], t = da / (da - D[o + esq[b]]); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; w++; }
    id[o] = S.pos.length / 3; S.pos.push(mn[0] + (x + px / w) * c, mn[1] + (y + py / w) * c, mn[2] + (z + pz / w) * c); }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const o = x + y * sy + z * sz, s = D[o] < 0; for (let a = 0; a < 3; a++) { if ((D[o + ej[a]] < 0) === s) continue; const u = ej[(a + 1) % 3], v = ej[(a + 2) % 3], A = id[o], P = id[o - u], Q = id[o - u - v], R = id[o - v]; if (A < 0 || P < 0 || Q < 0 || R < 0) continue; s ? S.idx.push(A, P, Q, A, Q, R) : S.idx.push(A, Q, P, A, R, Q); } }
}

const CACHE = new Map();
function tallar(clave, vols, H, { celda, zonas, ruga, suelo = true }) { // malla + normales + huesos + oclusión, sin color
  const k = clave + '/' + celda; let S = CACHE.get(k); if (S) return S; const reloj = globalThis.__reloj || (() => 0), t0 = reloj(); S = { pos: [], idx: [] }; const C = campo(vols, H, ruga), { f, dB, J } = C, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const v of vols) { if (v.resta || v.mancha) continue; [v.x, v.y, v.z].forEach((q, a) => { mn[a] = Math.min(mn[a], q - v.R); mx[a] = Math.max(mx[a], q + v.R); }); } const hol = .012 + Math.max(...vols.map(v => v.k)) * .3, M = celda * 1.6; for (let a = 0; a < 3; a++) { mn[a] -= M; mx[a] += M; }
  // zonas finas (cabeza, patas): [eje, desde dónde, hacia dónde (±1), finura]; el resto va con la celda normal
  { let lo = [...mn], hi = [...mx]; for (const [eje, en, sg, fino] of zonas || []) { const a = 'xyz'.indexOf(eje), l = [...lo], h = [...hi]; if (sg > 0) { l[a] = en - celda * .5; hi[a] = en + celda; } else { h[a] = en + celda * .5; lo[a] = en - celda; } redes(C, l, h, celda * fino, hol, S); } redes(C, lo, hi, celda, hol, S); }
  const n = S.pos.length / 3, P = S.pos, nor = new Float32Array(n * 3), sk = new Uint8Array(n * 4), sw = new Float32Array(n * 4), ao = new Float32Array(n), e = celda * .4, G = [0, 0, 0], nb = H.length, w = new Float64Array(nb), padre = H.map(h => H.indexOf(h.parent));
  const grad = (x, y, z) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e); G[0] = a - b - c + d; G[1] = -a - b + c + d; G[2] = -a + b - c + d; const l = Math.hypot(...G) || 1; G[0] /= l; G[1] /= l; G[2] /= l; };
  for (let i = 0; i < n; i++) { let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; C.activar(x, y, z, .16 + celda * 2); grad(x, y, z); const d = clamp(f(x, y, z), -celda, celda); x -= G[0] * d; y -= G[1] * d; z -= G[2] * d; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; grad(x, y, z); nor.set(G, i * 3);
    let oc = 0; for (const h of [.025, .06, .13]) oc += Math.max(0, h - f(x + G[0] * h, y + G[1] * h, z + G[2] * h)) / h; ao[i] = clamp(1.08 - oc * .34, .3, 1) * (suelo ? .82 + .18 * suave(0, .35, y) : 1);
    f(x, y, z); let m = 0; for (let b = 1; b < nb; b++) if (dB[b] < dB[m]) m = b; w.fill(0); w[m] = 1; // el hueso más cercano manda; sus vecinos ayudan solo junto a la articulación
    for (let b = 0; b < nb; b++) { if (b === m) continue; const j = padre[m] === b ? m : padre[b] === m ? b : -1; if (j < 0) continue; const a = J[j], l = Math.hypot(x - a.x, y - a.y, z - a.z), dentro = padre[m] === b; w[b] = Math.max(0, 1 - l / (a.al * .8)) * Math.exp(-Math.max(0, dB[b] - dB[m]) / (a.k * .7 + .004)) * (dentro ? 1 : .8); }
    const L = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4); let s = 0; for (const b of L) s += w[b]; L.forEach((b, q) => { sk[i * 4 + q] = b; sw[i * 4 + q] = w[b] / s; }); }
  S.nor = nor; S.sk = sk; S.sw = sw; S.ao = ao; CACHE.set(k, S); globalThis.__tEsc?.push([k, reloj() - t0, n]); return S;
}
function pintarPiel(S, vols, { pelo = 1, contra = .1, vetas = .16 }) { // color: el volumen más cercano, manchas con borde irregular, lomo y panza, vetas de ruido
  const n = S.pos.length / 3, col = new Float32Array(n * 4), M = vols.some(v => v.mancha) ? new Float32Array(n * 4) : null, P = S.pos, base = vols.filter(v => !v.resta && !v.mancha), man = vols.filter(v => v.mancha);
  if (!S.top) { const T = S.top = new Uint8Array(n * 3), W = S.pesoT = new Float32Array(n * 3), N = S.ruido = new Float32Array(n), D = new Float32Array(base.length); // a qué volúmenes se parece cada vértice: se calcula una vez por tipo
    for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let dm = 1e3; for (let q = 0; q < base.length; q++) { const v = base[q]; D[q] = Math.sqrt((x - v.x) ** 2 + (y - v.y) ** 2 + (z - v.z) ** 2) - v.R > dm + .04 ? 9 : dVol(v, x, y, z); if (D[q] < dm) dm = D[q]; }
      let s = 0; for (let k = 0; k < 3; k++) { let m = -1, md = dm + .035; for (let q = 0; q < D.length; q++) if (D[q] < md) { md = D[q]; m = q; } if (m < 0) break; D[m] = 9; T[i * 3 + k] = m; s += W[i * 3 + k] = Math.exp((dm - md) / .007); } for (let k = 0; k < 3; k++) W[i * 3 + k] /= s;
      N[i] = ruido3(x * 9 + 3, y * 9, z * 9) * .6 + ruido3(x * 23, y * 23, z * 23 + 5) * .4; } }
  const T = S.top, W = S.pesoT, N = S.ruido;
  for (let i = 0; i < n; i++) { let r = 0, g = 0, b = 0, a = 0; for (let k = i * 3; k < i * 3 + 3; k++) { const w = W[k]; if (!w) continue; const v = base[T[k]], c = v.color; r += c.r * w; g += c.g * w; b += c.b * w; a += (v.pelo ?? pelo) * w; }
    const lisa = a > .2 && a < .7, k = (lisa ? .35 + S.ao[i] * .65 : S.ao[i]) * (1 - S.nor[i * 3 + 1] * contra) * (1 + (N[i] - .5) * vetas * (lisa ? .8 : 2)); // la piel lisa se sombrea menos: un mentón oscuro parecería barba
    col[i * 4] = r * k; col[i * 4 + 1] = g * k; col[i * 4 + 2] = b * k; col[i * 4 + 3] = a;
    if (M) { let d = 1e3, c = null; for (const v of man) { const q = dVol(v, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (q < d) { d = q; c = v.color; } } M[i * 4] = c.r * k; M[i * 4 + 1] = c.g * k; M[i * 4 + 2] = c.b * k; M[i * 4 + 3] = d - .012; } }
  return [col, M];
}

/* ── tela que cae con pliegues (poncho, pollera, manta) ── */
const PANOS = new Map();
export function pano(perfil, m, { pliegues = 9, hondo = .1, detalle = 1, picos = 0, pesos }) {
  const clave = JSON.stringify([perfil, pliegues, hondo, detalle, picos]), y0 = perfil[0][1], y1 = perfil.at(-1)[1]; let g = PANOS.get(clave);
  if (!g) { const S = [22, 36, 56][detalle], R = [8, 13, 20][detalle], C = new THREE.CatmullRomCurve3(perfil.map(([r, y]) => V(r, y, 0))), pos = [], uv = [], idx = [];
  for (let j = 0; j <= R; j++) { const t = j / R, p = C.getPoint(t), baja = Math.pow(1 - t, 1.4); for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2, on = Math.sin(a * pliegues + Math.sin(a * 2 + 1) * 1.6) * .6 + Math.sin(a * (pliegues * 2 - 3) + 2) * .25 + (ruido3(Math.cos(a) * 2.2 + 5, t * 3, Math.sin(a) * 2.2) - .5) * .9, r = p.x * (1 + on * hondo * baja);
      pos.push(Math.sin(a) * r, p.y + (on * .03 - picos * Math.pow(Math.abs(Math.cos(a)), 3)) * baja, Math.cos(a) * r); uv.push(i / S, t); } }
  for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  PANOS.set(clave, g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= R; j++) { const a = j * (S + 1), b = a + S, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } } // sin costura
  const o = new THREE.Mesh(g, m); o.userData.clave = clave; o.userData.pano = (x, y, z) => pesos(x, y, z, clamp((y1 - y) / (y1 - y0))); return o;
}

export const hueso = (nombre, x = 0, y = 0, z = 0) => { const b = new THREE.Bone(); b.name = nombre; b.position.set(x, y, z); return b; };
/** rodillas y codos se doblan solos según cómo gira la cadera o el hombro (no hace falta animarlos aparte) */
export function articular(alto, bajo, eje, { doblez = 1, sentado = 0, reposo = 0, sigue = 0, umbral = .8 }) {
  let ant = 0, v = 0; const base = alto.updateMatrixWorld;
  alto.updateMatrixWorld = function (f) { const t = this.rotation[eje]; if (t !== ant) { v += ((t - ant) * 22 - v) * .35; ant = t; } else v *= .97; // v: hacia dónde va el paso; al adelantar la pierna, la rodilla se recoge
    bajo.rotation[eje] = Math.abs(t) > umbral ? sentado * suave(umbral, umbral + .3, Math.abs(t)) : reposo + (sigue ? Math.min(0, t) * sigue : doblez * clamp(-doblez * v, 0, .95)); base.call(this, f); };
}

const DUROS = new Set(['ConeGeometry', 'TorusGeometry', 'BoxGeometry']);
/** Convierte un muñeco de piezas sueltas en una sola piel con esqueleto. opc: { clave, celda, corte: [eje, dónde, finura], ruga, pelo, contra, lejos, sombra } */
export function esculpir(g, opc) {
  const pg = g.position.clone(), qg = g.quaternion.clone(); g.position.set(0, 0, 0); g.quaternion.identity(); g.updateMatrixWorld(true);
  const raiz = hueso('raiz'), H = [raiz], piezas = [], telas = [], quitar = []; g.traverse(o => { if (o.isBone) H.push(o); }); g.add(raiz);
  const de = o => { for (let p = o.parent; p && p !== g; p = p.parent) if (p.isBone) return H.indexOf(p); return 0; };
  g.traverse(o => { if (!o.isMesh || o.isSkinnedMesh) return; const u = o.userData; if (u.pano) { telas.push(o); return; } if (o.material.map || u.suelta) return; quitar.push(o); const p = o.geometry.parameters;
    const fija = u.dura || DUROS.has(o.geometry.type) || (p.thetaLength && p.thetaLength < 3 && o.geometry.type === 'SphereGeometry'), sc = V().setFromMatrixScale(o.matrixWorld);
    piezas.push({ o, b: de(o), v: fija ? null : volumen(o, de(o)), r: u.resta || u.mancha ? 9 : Math.max(p.radius || 0, p.radiusTop || 0) * Math.min(sc.x, sc.y, sc.z) }); });
  /** separa lo que se esculpe de lo que va como pieza dura: lo más delgado que la malla de su zona (patas finas, colas) se rompería al esculpirlo */
  const partir = (celda, zonas) => { const vols = [], duras = [], fin = v => (zonas || []).reduce((c, [eje, en, sg, f]) => (v[eje] - en) * sg > 0 ? Math.min(c, celda * f) : c, celda); for (const { o, b, v, r } of piezas) !v || r < fin(v) * .72 ? duras.push([o, b]) : vols.push(v); return { vols, duras }; };
  const vestir = (S, vols, duras) => { // une la piel con las piezas duras (ojos, cachos, pezuñas, dedos), pegadas a su hueso en la misma malla
    const nS = S.pos.length / 3, tinte = vols.some(v => v.mancha) ? null : [...vols.map(v => v.color.getHex()), ...duras.map(d => d[0].material.color.getHex())].join(); S.tintes ??= new Map(); let geo = S.tintes.get(tinte); if (geo) return geo; // mismo tipo y mismos colores: la misma malla
    if (!S.geo) { const pos = [...S.pos], nor = [...S.nor], idx = [...S.idx], sk = [...S.sk], sw = [...S.sw], v = V(), nm = new THREE.Matrix3(); S.duras = []; let campoOjos = null; const sale = V();
      for (const [o, b] of duras) { const q = o.geometry, a = q.attributes, i0 = pos.length / 3, neg = o.matrixWorld.determinant() < 0; nm.getNormalMatrix(o.matrixWorld); if (o.userData.aflora) { const { f } = campoOjos ??= campo(vols, H, opc.ruga), c = V().setFromMatrixPosition(o.matrixWorld), r0 = q.parameters.radius, e = r0 * .5, n = V(f(c.x + e, c.y, c.z) - f(c.x - e, c.y, c.z), f(c.x, c.y + e, c.z) - f(c.x, c.y - e, c.z), f(c.x, c.y, c.z + e) - f(c.x, c.y, c.z - e)).normalize(); sale.copy(n).multiplyScalar(-r0 * .15 - f(c.x, c.y, c.z)); } else if (!o.userData.conOjo) sale.set(0, 0, 0); // el ojo asoma justo de la piel y su brillo va con él
        for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld).add(sale); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); sk.push(b, 0, 0, 0); sw.push(1, 0, 0, 0); }
        const I = q.index ? q.index.array : Array.from({ length: a.position.count }, (_, i) => i); for (let i = 0; i < I.length; i += 3) neg ? idx.push(i0 + I[i], i0 + I[i + 2], i0 + I[i + 1]) : idx.push(i0 + I[i], i0 + I[i + 1], i0 + I[i + 2]); S.duras.push(a.position.count); }
      S.geo = { position: new THREE.Float32BufferAttribute(pos, 3), normal: new THREE.Float32BufferAttribute(nor, 3), skinIndex: new THREE.Uint8BufferAttribute(sk, 4), skinWeight: new THREE.Float32BufferAttribute(sw, 4) }; S.ind = new THREE.BufferAttribute(new (pos.length / 3 > 65535 ? Uint32Array : Uint16Array)(idx), 1);
      const q = new THREE.BufferGeometry(); q.setAttribute('position', S.geo.position); q.computeBoundingSphere(); S.esf = q.boundingSphere; S.esf.radius *= 1.25; }
    geo = new THREE.BufferGeometry(); for (const k in S.geo) geo.setAttribute(k, S.geo[k]); geo.setIndex(S.ind); geo.boundingSphere = S.esf.clone();
    const C = new Float32Array(S.geo.position.count * 4), [col, M] = pintarPiel(S, vols, opc); C.set(col); if (M) { const m = new Float32Array(C.length).fill(1); m.set(M); geo.setAttribute('mancha', new THREE.BufferAttribute(m, 4)); } let i = nS; duras.forEach(([o], q) => { const c = o.material.color, a = o.userData.brillo ? 0 : o.userData.pelo ?? .5; for (let k = 0; k < S.duras[q]; k++, i++) { C[i * 4] = c.r; C[i * 4 + 1] = c.g; C[i * 4 + 2] = c.b; C[i * 4 + 3] = a; } }); geo.setAttribute('color', new THREE.BufferAttribute(C, 4)); if (tinte) S.tintes.set(tinte, geo); return geo; };
  const { vols, duras } = partir(opc.celda, opc.zonas), S = tallar(opc.clave, vols, H, opc), geo = vestir(S, vols, duras);
  const esq = new THREE.Skeleton(H), piel = (ge, m) => { const o = new THREE.SkinnedMesh(ge, m); o.bind(esq, new THREE.Matrix4()); o.boundingSphere = (ge.boundingSphere || S.esf).clone(); o.castShadow = o.receiveShadow = opc.sombra !== false; g.add(o); return o; };
  const cuerpo = piel(geo, matPiel()), pieles = [cuerpo];
  for (const o of telas) { const ck = o.userData.clave + o.matrixWorld.elements.map(e => e.toFixed(3)).join(); let ge = PANOS.get(ck);
    if (!ge) { PANOS.set(ck, ge = o.geometry.clone().applyMatrix4(o.matrixWorld)); const p = ge.attributes.position, sk = [], sw = []; for (let q = 0; q < p.count; q++) { const L = Object.entries(o.userData.pano(p.getX(q), p.getY(q), p.getZ(q))).filter(e => e[1] > .001).slice(0, 4), s = L.reduce((a, e) => a + e[1], 0); for (let k = 0; k < 4; k++) { sk.push(L[k] ? Math.max(0, H.findIndex(h => h.name === L[k][0])) : 0); sw.push(L[k] ? L[k][1] / s : 0); } }
      ge.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(sk, 4)); ge.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); ge.boundingSphere = S.esf.clone(); }
    pieles.push(piel(ge, o.material)); o.parent.remove(o); }
  if (opc.lejos) { const P = partir(opc.lejos, opc.zonasLejos), L = vestir(tallar(opc.clave + '~', P.vols, H, { celda: opc.lejos, zonas: opc.zonasLejos, ruga: opc.ruga }), P.vols, P.duras.filter(([o]) => !o.userData.brillo && !o.userData.fino)); cuerpo.userData.lejos = L; g.userData.niveles = [geo, L]; } // versión liviana, con los mismos huesos, para verla de lejos
  for (const o of quitar) { o.parent.remove(o); o.geometry.dispose(); }
  g.position.copy(pg); g.quaternion.copy(qg); g.userData.pieles = pieles; g.userData.esqueleto = esq; PIELES.add(g); return g;
}
export const PIELES = new Set();
/** de lejos se dibuja la versión liviana del cuerpo; limite: metros */
export function nivelar(cam, limite, tmp = new THREE.Vector3()) { for (const g of PIELES) { const N = g.userData.niveles; if (!N || !g.visible) continue; const k = +(g.getWorldPosition(tmp).distanceTo(cam) > limite); if (g.userData.nivel === k) continue; g.userData.nivel = k; for (const o of g.children) if (o.isSkinnedMesh && (o.geometry === N[0] || o.geometry === N[1])) o.geometry = N[k]; } }
