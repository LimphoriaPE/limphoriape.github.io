// Geometría procedural: formas creadas con fórmulas, sin modelos descargados.
//  · arbolRamificado(): tronco con raíces y ramas que se curvan y adelgazan; devuelve también dónde van las hojas.
//  · crearMonte(): peñascos y piedras partidas en caras, cabuyas (agaves) con su quiote y troncos caídos con musgo.
//    Se siembran por celdas con un hash fijo: salen en el mismo lugar en cada visita y en todos los celulares,
//    y no usan la semilla del mundo (casas, árboles y caminos no se mueven).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash4 } from '../mundo/bioma.js';
import { material as matPBR } from './pbr.js';
import { NIEBLA, GLSL_NIEBLA_PARS, GLSL_NIEBLA } from '../mundo/vegetacion.js';
import { NIEVE, GLSL_NIEVE_PARS, GLSL_NIEVE, COLOR_NIEVE } from './nieve.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rng = s => () => ((s = (s * 16807) % 2147483647) / 2147483647);

/** tubo que sigue una curva con radio variable; uv en metros para que la corteza no se estire */
function tuboCurvo(pts, radio, lados, uvU = 2) {
  const n = pts.length, pos = [], nor = [], uv = [], idx = []; let largo = 0; const T = V(), N = V(), B = V(), ref = V(0, 0, 1);
  for (let i = 0; i < n; i++) {
    T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); N.crossVectors(T, Math.abs(T.z) > .9 ? V(1, 0, 0) : ref).normalize(); B.crossVectors(T, N); if (i) largo += pts[i].distanceTo(pts[i - 1]);
    for (let k = 0; k <= lados; k++) { const a = k / lados * Math.PI * 2, r = radio(i / (n - 1), a), c = Math.cos(a), s = Math.sin(a), nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s; pos.push(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r); nor.push(nx, ny, nz); uv.push(k / lados * uvU, largo / 2); }
  }
  const W = lados + 1; for (let i = 0; i < n - 1; i++) for (let k = 0; k < lados; k++) { const a = i * W + k; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/** árbol con ramas. op: { alto, r0, r1, curva, ramas, desde, largo, abre, detalle 0–2, semilla }. Devuelve { geo, puntas: [Vector3] } */
export function arbolRamificado({ alto, r0, r1, curva = .5, ramas = 5, desde = .5, largo = 3, abre = .9, detalle = 1, semilla = 7 }) {
  const az = rng(semilla), lt = [5, 6, 9][detalle], st = [2, 4, 7][detalle], lr = [3, 3, 5][detalle], sr = [1, 2, 4][detalle], geos = [], puntas = [], fase = az() * 6, eje = t => V(Math.sin(t * 2.6 + fase) * curva * t, t * alto, Math.cos(t * 2.1 + fase * 1.7) * curva * .7 * t);
  const o = eje(0); const P = Array.from({ length: st + 1 }, (_, i) => { const t = Math.pow(i / st, 1.25); return eje(t).sub(V(o.x, 0, o.z)); });
  geos.push(tuboCurvo(P, (t, a) => (r0 + (r1 - r0) * Math.pow(t, .8)) * (1 + Math.exp(-t * 14) * (.55 + .35 * Math.cos(a * 4 + fase))), lt)); // raíces que se abren al pie
  puntas.push(P[st].clone());
  for (let k = 0; k < ramas; k++) {
    const t = desde + (1 - desde) * (k + .3 + az() * .5) / ramas, b = eje(Math.min(t, .98)).sub(V(o.x, 0, o.z)), a = k * 2.399 + az() * .7, L = largo * (1.15 - .45 * (t - desde) / (1 - desde)) * (.8 + az() * .4), d = V(Math.cos(a), .55 + az() * .5, Math.sin(a)).normalize(), rb = (r0 + (r1 - r0) * t) * .55, p = [b.clone()];
    for (let i = 1; i <= sr; i++) { const u = i / sr; p.push(b.clone().addScaledVector(V(d.x * abre, d.y * (1 - .25 * u) + .15 * u * u, d.z * abre), L * u).add(V((az() - .5) * .25, 0, (az() - .5) * .25))); }
    geos.push(tuboCurvo(p, u => rb * (1 - u * .82) + .015, lr, 1)); puntas.push(p[sr].clone());
  }
  return { geo: mergeGeometries(geos), puntas };
}

/** peñasco: esfera partida por planos al azar (caras y aristas) y mordida con ruido */
function penasco(semilla, detalle, planos, chato) {
  const az = rng(semilla * 7919 + 13), C = Array.from({ length: planos }, () => ({ n: V(az() * 2 - 1, az() * 1.7 - .7, az() * 2 - 1).normalize(), d: .58 + az() * .3 }));
  let g = new THREE.IcosahedronGeometry(1, detalle); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); const p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const c of C) { const e = v.dot(c.n) - c.d; if (e > 0) v.addScaledVector(c.n, -e * .94); }
    const r = 1 + .05 * Math.sin(v.x * 9 + semilla) * Math.cos(v.z * 8) + .035 * Math.sin(v.y * 17 + v.x * 11); v.multiplyScalar(r); v.y *= chato; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
/** cabuya (agave): roseta de hojas gruesas acanaladas; algunas con quiote */
function cabuya(detalle, quiote, semilla) {
  const az = rng(semilla), H = [9, 13, 17][detalle], S = [2, 3, 4][detalle], pos = [], col = [], idx = [], c0 = new THREE.Color(.06, .13, .075), c1 = new THREE.Color(.2, .26, .1);
  for (let h = 0; h < H; h++) { const a = h * 2.399, cap = h / H, el = .35 + cap * 1.0, L = 1.35 - cap * .35 + az() * .2, ca = Math.cos(a), sa = Math.sin(a), b = pos.length / 3;
    for (let i = 0; i <= S; i++) { const u = i / S, e = el - u * u * (.55 - cap * .3), R = L * u * Math.cos(e), Y = L * u * Math.sin(e) + .04, w = .13 * (1 - Math.pow(u, 2.4)) * (.75 + .5 * Math.sin(u * 2.4)) + .004;
      for (const [s, dy] of [[-1, .055], [0, -.02], [1, .055]]) { pos.push(ca * R - sa * w * s, Y + dy * (1 - u), sa * R + ca * w * s); const k = s ? .55 : 0, q = .75 + .35 * u; col.push((c0.r + (c1.r - c0.r) * k) * q, (c0.g + (c1.g - c0.g) * k) * q, (c0.b + (c1.b - c0.b) * k) * q); } }
    for (let i = 0; i < S; i++) for (let k = 0; k < 2; k++) { const q = b + i * 3 + k; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }
  if (quiote) { const t = tuboCurvo([V(0, .3, 0), V(.05, 2, 0), V(.02, 3.9, .06)], u => .06 * (1 - u * .7), 4), b = pos.length / 3, P = t.attributes.position; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); col.push(.42, .4, .2); } for (const i of t.index.array) idx.push(b + i);
    for (let k = 0; k < 9; k++) { const a = k * 2.4, y = 2.5 + k * .16, L = .55 - k * .04, q = pos.length / 3; pos.push(.04, y, 0, Math.cos(a) * L, y + .22, Math.sin(a) * L, Math.cos(a + .35) * L * .9, y + .34, Math.sin(a + .35) * L * .9); for (let j = 0; j < 3; j++) col.push(.72, .62, .22); idx.push(q, q + 1, q + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const troncoCaido = (detalle, s) => { const az = rng(s), L = 5.5, n = [3, 5, 7][detalle]; return tuboCurvo(Array.from({ length: n + 1 }, (_, i) => V((i / n - .5) * L, .22 + Math.sin(i / n * 3) * .06, Math.sin(i / n * 4 + s) * .18)), (t, a) => (.3 - t * .1) * (1 + .1 * Math.sin(a * 3 + t * 9)), [5, 7, 9][detalle]); };

const CEL = 48;
export function crearMonte({ escena, F, NR, bioma, enCamino, estorba }) {
  let cfg = null, mallas = [], ult = V(1e9, 0, 0), col = null; const cache = new Map(), uFin = { value: new THREE.Vector2(60, 80) };
  // qué hay en cada celda: [tipo, variante, x, y, z, escala, giro, normal del suelo x, z, rango 0–1]
  function celda(cx, cz) {
    const k = cx * 4096 + cz; let c = cache.get(k); if (c) return c; c = []; const x0 = cx * CEL, z0 = cz * CEL;
    for (let i = 0; i < 26; i++) { const h = q => hash4(cx, cz, i, q), x = x0 + h(1) * CEL, z = z0 + h(2) * CEL, r = h(3); if (bioma.excluido(x, z) || enCamino(x, z) > .02 || bioma.orilla(x, z) === 2) continue;
      const y = bioma.altura(x, z), sl = bioma.pendiente(x, z), e = 1.5, ix = (bioma.altura(x - e, z) - bioma.altura(x + e, z)) / (2 * e), iz = (bioma.altura(x, z - e) - bioma.altura(x, z + e)) / (2 * e), rang = h(9);
      if (i < 3) { const p = clamp((sl - .42) * 1.7, 0, .75) + (y > 2350 ? .3 : 0); if (r < p && !estorba(x, z, 5)) { const S = 1.2 + h(4) * h(5) * 3; c.push([0, i, x, y, z, S, h(6) * 6.28, ix, iz, 0]);
        for (let k = 0; k < 4; k++) { const a = h(20 + k) * 6.28, d = S * (1 + h(30 + k) * 1.1), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (enCamino(X, Z) < .02) c.push([1, k % 3, X, bioma.altura(X, Z), Z, S * (.16 + h(40 + k) * .24), a * 3, ix, iz, k * .25]); } } } // y piedras sueltas a su pie // peñasco grande: sale en todas las calidades y se choca con él
      else if (i < 17) { const p = .035 + clamp((sl - .22) * 1.2, 0, .7) + (y > 2300 ? .28 : 0); if (r < p && !estorba(x, z, 2)) c.push([1, i % 3, x, y, z, .12 + h(4) * h(4) * .5, h(6) * 6.28, ix, iz, rang]); }
      else if (i < 24) { const p = (y > 700 && y < 2500 ? .16 : 0) * (sl > .18 ? 1.6 : .5) * (bioma.bosque(x, z) > .5 ? .35 : 1); if (r < p && !estorba(x, z, 2)) c.push([2, h(7) < .22 ? 1 : 0, x, y, z, .75 + h(4) * .6, h(6) * 6.28, 0, 0, rang * .8]); }
      else if (r < .14 && sl < .55 && bioma.bosque(x, z) > .5 && !estorba(x, z, 4)) c.push([3, 0, x, y, z, .8 + h(4) * .5, h(6) * 6.28, ix, iz, rang * .7]); }
    if (cache.size > 500) cache.clear(); cache.set(k, c); return c;
  }
  const conMonte = roca => function (sh) { // piedra en tres planos con musgo arriba, y encogido suave en el borde de lo visible
    Object.assign(sh.uniforms, NIEBLA, NIEVE, { uFin, uRocaT: { value: F.roca }, uRocaN: { value: NR.roca } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uFin; varying vec3 vMw, vMn;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ci = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; transformed *= 1. - smoothstep(uFin.x, uFin.y, distance(ci.xz, cameraPosition.xz)); vMw = (instanceMatrix * vec4(transformed, 1.)).xyz; vMn = normalize(mat3(instanceMatrix) * objectNormal); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uRocaT, uRocaN; varying vec3 vMw, vMn;\n${GLSL_NIEBLA_PARS} ${GLSL_NIEVE_PARS} ${GLSL_NIEVE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uNv.z > 0. || vMw.y > uNv.x - uNv.y - 130.) diffuseColor.rgb = mix(diffuseColor.rgb, ${COLOR_NIEVE}, nieveEn(vMw, normalize(vMn).y, fract(vMw.x * .31 + vMw.z * .23)) * .94);`).replace('#include <fog_fragment>', '#include <fog_fragment>\n' + GLSL_NIEBLA('vMw'));
    if (roca) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `vec3 bw = pow(abs(normalize(vMn)), vec3(4.)); bw /= bw.x + bw.y + bw.z; vec3 tR = texture2D(uRocaT, vMw.zy / 2.4).rgb * bw.x + texture2D(uRocaT, vMw.xz / 2.4).rgb * bw.y + texture2D(uRocaT, vMw.xy / 2.4).rgb * bw.z;
        float vet = texture2D(uRocaT, vMw.xz / 11. + vMw.y * .13).g, mus = smoothstep(.45, .85, vMn.y + (vet - .25) * .9); diffuseColor.rgb *= mix(tR * 1.55 * vec3(1.02, .98, .92), vec3(.1, .15, .045) + tR * .35, mus * .75);`)
      .replace('#include <normal_fragment_maps>', `{ vec4 qx = texture2D(uRocaN, vMw.zy / 2.4), qy = texture2D(uRocaN, vMw.xz / 2.4), qz = texture2D(uRocaN, vMw.xy / 2.4); vec2 a = qx.xy * 2. - 1., b = qy.xy * 2. - 1., c = qz.xy * 2. - 1.;
        vec3 nM = normalize(vMn) + (vec3(0., a.y, a.x) * bw.x + vec3(b.x, 0., b.y) * bw.y + vec3(c.x, c.y, 0.) * bw.z) * 1.2; normal = normalize((viewMatrix * vec4(normalize(nM), 0.)).xyz);
        #ifdef STANDARD
          roughnessFactor = clamp(mix(qx.b * bw.x + qy.b * bw.y + qz.b * bw.z, .95, mus), .1, 1.);
        #endif
        diffuseColor.rgb *= mix(1., qx.a * bw.x + qy.a * bw.y + qz.a * bw.z, .8); }`);
  };
  const matRoca = matPBR({ color: 0xffffff }, { roughness: 1, envMapIntensity: .4 }, { obc: conMonte(true) }), matCab = matPBR({ vertexColors: true, side: THREE.DoubleSide }, { roughness: .5, envMapIntensity: .5 }, { obc: conMonte(false) }), matTro = matPBR({ map: F.corteza, color: 0xb8c0a0 }, { roughness: .95 }, { obc: conMonte(false) });
  for (const [m, k] of [[matRoca, 'monteR'], [matCab, 'monteC'], [matTro, 'monteT']]) for (const q of [m, m.userData.par]) if (q) q.customProgramCacheKey = () => k;
  const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), ARR = V(0, 1, 0), nm = V(), m4 = new THREE.Matrix4(), s3 = V(), p3 = V(), tinte = new THREE.Color();
  function armar(g) { // g: tabla «graf» del nivel
    mallas.forEach(m => { escena.remove(m.im); m.im.geometry.dispose(); m.im.dispose(); }); mallas = []; cfg = g; ult.set(1e9, 0, 0); if (!g?.rocas) return; const d = g.detalle; uFin.value.set(g.rocas * .78, g.rocas);
    const poner = (tipo, vari, geo, mat, cap) => { const im = new THREE.InstancedMesh(geo, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = d > 0; im.receiveShadow = true; im.setColorAt(0, tinte.setRGB(1, 1, 1)); escena.add(im); mallas.push({ tipo, vari, im, cap }); };
    for (let v = 0; v < 3; v++) { poner(0, v, penasco(v + 1, [2, 3, 4][d], 10, .95), elegir(matRoca, g), 260); poner(1, v, penasco(v + 11, [1, 1, 2][d], 6, .75), elegir(matRoca, g), 700); }
    poner(2, 0, cabuya(d, false, 5), elegir(matCab, g), 500); poner(2, 1, cabuya(d, true, 9), elegir(matCab, g), 160); poner(3, 0, troncoCaido(d, 4), elegir(matTro, g), 120);
  }
  const elegir = (m, g) => m.userData.par && m.userData.fisico !== !!g.pbr ? m.userData.par : m;
  return {
    armar, celda,
    /** piedras grandes cerca: cajas de choque que se van moviendo (no crecen) */
    chocar(COLISION, n = 20) { col = Array.from({ length: n }, () => ({ x: 1e7, z: 1e7, w: .1, d: .1, c: 1, s: 0, roca: true })); COLISION.push(...col); },
    update(cam) {
      if (!cfg?.rocas || Math.hypot(cam.x - ult.x, cam.z - ult.z) < 9) return; ult.copy(cam); const R = cfg.rocas; if (cam.y - bioma.altura(cam.x, cam.z) > R * 1.2) { for (const m of mallas) m.im.visible = false; return; } // volando alto no se ven
      const por = new Map(mallas.map(m => [m.tipo * 10 + m.vari, m])), dens = cfg.detalle ? 1 : .55, cerca = []; for (const m of mallas) m.im.count = 0;
      for (let cx = Math.floor((cam.x - R) / CEL); cx <= Math.floor((cam.x + R) / CEL); cx++) for (let cz = Math.floor((cam.z - R) / CEL); cz <= Math.floor((cam.z + R) / CEL); cz++) for (const [t, v, x, y, z, s, g, ix, iz, rang] of celda(cx, cz)) {
        const D = Math.hypot(x - cam.x, z - cam.z); if (D > R || rang > dens) continue; const M = por.get(t * 10 + v); if (!M || M.im.count >= M.cap) continue;
        q.setFromUnitVectors(ARR, nm.set(ix * (t < 2 ? .6 : 1), 1, iz * (t < 2 ? .6 : 1)).normalize()).multiply(qy.setFromAxisAngle(ARR, g)); m4.compose(p3.set(x, y - (t === 0 ? s * .28 : t === 1 ? s * .2 : .03), z), q, s3.set(s * (1 + (g % 1) * .35), s, s)); const i = M.im.count++; M.im.setMatrixAt(i, m4); const k = .78 + (g * 7 % 1) * .34; M.im.setColorAt(i, tinte.setRGB(k, k * (.97 + (g * 3 % 1) * .05), k * .96));
        if (t === 0 && D < 60) cerca.push([D, x, z, s]); }
      for (const m of mallas) { m.im.instanceMatrix.needsUpdate = true; m.im.instanceColor.needsUpdate = true; m.im.visible = m.im.count > 0; }
      if (col) { cerca.sort((a, b) => a[0] - b[0]); col.forEach((c, i) => { const r = cerca[i]; if (r) { c.x = r[1]; c.z = r[2]; c.w = c.d = r[3] * .72; } else c.x = c.z = 1e7; }); }
    },
  };
}
