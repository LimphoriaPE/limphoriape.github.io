// Caminos reales de la zona (OpenStreetMap) llevados al relieve del juego:
// cinta de tierra o asfalto pegada al terreno, bordes que se funden con el pasto,
// puentes donde el camino cruza un río y una máscara para que no crezca vegetación encima.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ANCHO = [6.5, 5.6, 4.6, 4.2, 3.4, 2.6]; // secondary, tertiary, unclassified, residential, service, track
const BORDE = 1.3; // franja donde la tierra del camino se mezcla con el pasto

// Chaikin: curvas suaves sin perder los extremos
function suavizar(p, veces = 2) {
  for (let k = 0; k < veces; k++) {
    const q = [p[0], p[1]];
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
      q.push(ax * .75 + bx * .25, az * .75 + bz * .25, ax * .25 + bx * .75, az * .25 + bz * .75);
    }
    q.push(p[p.length - 2], p[p.length - 1]); p = q;
  }
  return p;
}
function remuestrear(p, paso) {
  const r = [p[0], p[1]]; let resto = 0;
  for (let i = 0; i < p.length - 2; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, L = Math.hypot(dx, dz); let t = paso - resto;
    while (t <= L) { r.push(ax + dx * t / L, az + dz * t / L); t += paso; }
    resto = L - (t - paso);
  }
  const n = r.length; if (Math.hypot(r[n - 2] - p[p.length - 2], r[n - 1] - p[p.length - 1]) > paso * .3) r.push(p[p.length - 2], p[p.length - 1]);
  return r;
}

// máscara (0–255) de caminos para la vegetación: se calcula antes de sembrar
export function mascaraCaminos(caminos, mitad, n) {
  const cel = mitad * 2 / n, d = new Uint8Array(n * n);
  for (const c of caminos) {
    const p = suavizar(c.p, 1), half = ANCHO[c.t] / 2 + .8, alcance = half + 3.5;
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1e-6;
      const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - alcance + mitad) / cel)), c1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + alcance + mitad) / cel));
      const r0 = Math.max(0, Math.floor((Math.min(az, bz) - alcance + mitad) / cel)), r1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + alcance + mitad) / cel));
      for (let r = r0; r <= r1; r++) for (let col = c0; col <= c1; col++) {
        const x = col * cel - mitad + cel / 2, z = r * cel - mitad + cel / 2, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
        const dist = Math.hypot(x - ax - vx * t, z - az - vz * t), v = Math.round(255 * Math.max(0, Math.min(1, 1 - (dist - half) / (alcance - half))));
        const k = r * n + col; if (v > d[k]) d[k] = v;
      }
    }
  }
  return { d, n, cel, mitad };
}

export function crearCaminos({ escena, caminos, alturaMalla, aguaEn, tex, texMadera, paso = 4, mitad }) {
  const TILE = 1500, tiles = new Map(), PUENTES = [], LINEAS = [];
  const tile = (x, z) => { const k = Math.floor((x + mitad) / TILE) + ',' + Math.floor((z + mitad) / TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = { pos: [], uv: [], col: [], idx: [] }); return t; };
  const piezasPuente = { tabla: [], baranda: [], concreto: [] }, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3();
  const pieza = (lista, x, y, z, yaw, w, h, d, pitch = 0) => { const g = new THREE.BoxGeometry(w, h, d); e.set(pitch, yaw, 0, 'YXZ'); q.setFromEuler(e); m4.compose(v.set(x, y, z), q, s.set(1, 1, 1)); g.applyMatrix4(m4); lista.push(g); };

  caminos.forEach((c, ic) => {
    const P = remuestrear(suavizar(c.p.slice(), 2), paso), n = P.length / 2; if (n < 2) return;
    const half0 = ANCHO[c.t] / 2, pav = !!c.a, col = pav ? [.6, .6, .62] : [1, .97, .93];
    LINEAS.push({ t: c.t, a: c.a, p: P });
    // altura y agua a lo largo del eje
    const H = new Float32Array(n), AG = new Float32Array(n).fill(-1e4);
    for (let i = 0; i < n; i++) { const x = P[i * 2], z = P[i * 2 + 1]; H[i] = alturaMalla(x, z); const w = aguaEn(x, z); if (w.profundidad > .05) AG[i] = w.superficieY; }
    // puentes: tramos mojados + rampa a cada lado
    const DECK = new Float32Array(n).fill(NaN), ext = Math.ceil(7 / paso);
    for (let i = 0; i < n; i++) {
      if (AG[i] < -1e3) continue; let j = i; while (j + 1 < n && AG[j + 1] > -1e3) j++;
      const a = Math.max(0, i - ext), b = Math.min(n - 1, j + ext); let agua = -1e4; for (let k = i; k <= j; k++) agua = Math.max(agua, AG[k]);
      const ya = H[a] + .15, yb = H[b] + .15, tope = agua + 1.4;
      for (let k = a; k <= b; k++) { const t = (k - a) / Math.max(1, b - a), base = ya + (yb - ya) * t, arco = Math.sin(t * Math.PI); DECK[k] = Math.max(base, base + (tope - Math.min(ya, yb)) * Math.min(1, arco * 1.6)); }
      DECK[a] = ya; DECK[b] = yb;
      // piezas del puente (solo el tramo sobre el agua y un poco más)
      const a2 = Math.max(a, i - 1), b2 = Math.min(b, j + 1), seg = [];
      for (let k = a2; k < b2; k++) {
        const x0 = P[k * 2], z0 = P[k * 2 + 1], x1 = P[k * 2 + 2], z1 = P[k * 2 + 3], L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0), y0 = DECK[k], y1 = DECK[k + 1], pitch = -Math.atan2(y1 - y0, L);
        const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, my = (y0 + y1) / 2, nx = Math.cos(yaw), nz = -Math.sin(yaw);
        pieza(pav ? piezasPuente.concreto : piezasPuente.tabla, mx, my - .28, mz, yaw, half0 * 2 + .6, .5, L + .05, pitch);
        for (const sd of [-1, 1]) { const bx = mx + nx * sd * (half0 + .15), bz = mz + nz * sd * (half0 + .15); pieza(pav ? piezasPuente.concreto : piezasPuente.baranda, bx, my + .85, bz, yaw, .12, .12, L + .05, pitch); pieza(pav ? piezasPuente.concreto : piezasPuente.baranda, x0 + nx * sd * (half0 + .15), y0 + .45, z0 + nz * sd * (half0 + .15), yaw, .16, .95, .16); }
        seg.push({ ax: x0, az: z0, bx: x1, bz: z1, ya: y0, yb: y1, half: half0 + .1 });
      }
      // pilares en el agua
      for (let k = i; k <= j; k += Math.max(1, Math.round(6 / paso))) { const x = P[k * 2], z = P[k * 2 + 1], fondo = H[k], alto = DECK[k] - .5 - fondo; if (alto > .5) pieza(pav ? piezasPuente.concreto : piezasPuente.baranda, x, fondo + alto / 2, z, 0, .5, alto, .5); }
      if (seg.length) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const g of seg) { x0 = Math.min(x0, g.ax, g.bx); x1 = Math.max(x1, g.ax, g.bx); z0 = Math.min(z0, g.az, g.bz); z1 = Math.max(z1, g.az, g.bz); } PUENTES.push({ seg, x0: x0 - 8, x1: x1 + 8, z0: z0 - 8, z1: z1 + 8 }); }
      i = b;
    }
    // cinta: 4 vértices por corte (borde suave, calzada, calzada, borde suave)
    const cortes = []; let dist = 0;
    for (let i = 0; i < n; i++) {
      const x = P[i * 2], z = P[i * 2 + 1], i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      let tx = P[i1 * 2] - P[i0 * 2], tz = P[i1 * 2 + 1] - P[i0 * 2 + 1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = tz, nz = -tx; if (i > 0) dist += Math.hypot(x - P[i * 2 - 2], z - P[i * 2 - 1]);
      const ondula = 1 + .07 * Math.sin(dist * .045 + ic * 1.7) + .04 * Math.sin(dist * .13 + ic), half = half0 * ondula, puente = !isNaN(DECK[i]), corte = [];
      for (const [o, a] of [[-(half + BORDE), 0], [-half + .25, 1], [half - .25, 1], [half + BORDE, 0]]) {
        const vx = x + nx * o, vz = z + nz * o, y = puente ? DECK[i] : alturaMalla(vx, vz) + (a ? .14 : .07);
        corte.push([vx, y, vz, o / 3.2, dist / 3.2, puente && !a ? 0 : a]);
      }
      cortes.push(corte);
    }
    // cada tramo va al mosaico de su punto medio; el corte anterior se repite si hace falta
    let ultimoT = null, ultimaBase = -1;
    const emitir = (T, corte) => { const b = T.pos.length / 3; for (const [x, y, z, u, w, a] of corte) { T.pos.push(x, y, z); T.uv.push(u, w); T.col.push(col[0], col[1], col[2], a); } return b; };
    for (let i = 1; i < n; i++) {
      const T = tile((P[i * 2 - 2] + P[i * 2]) / 2, (P[i * 2 - 1] + P[i * 2 + 1]) / 2);
      const b0 = T === ultimoT ? ultimaBase : emitir(T, cortes[i - 1]), b1 = emitir(T, cortes[i]);
      for (let k = 0; k < 3; k++) T.idx.push(b0 + k, b1 + k, b0 + k + 1, b0 + k + 1, b1 + k, b1 + k + 1);
      ultimoT = T; ultimaBase = b1;
    }
  });

  // material: textura de tierra con mezcla suave en los bordes; sin escribir profundidad en los bordes
  const mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const grupo = new THREE.Group(); grupo.name = 'caminos';
  for (const T of tiles.values()) {
    if (!T.idx.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(T.col, 4)); g.setIndex(T.idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; grupo.add(m);
  }
  escena.add(grupo);
  // puentes
  const matTabla = new THREE.MeshLambertMaterial({ map: texMadera, color: 0xb08a60 }), matBar = new THREE.MeshLambertMaterial({ map: texMadera, color: 0x8a6a48 }), matCon = new THREE.MeshLambertMaterial({ color: 0x9a9890 });
  for (const [lista, m] of [[piezasPuente.tabla, matTabla], [piezasPuente.baranda, matBar], [piezasPuente.concreto, matCon]]) if (lista.length) { const malla = new THREE.Mesh(mergeGeometries(lista), m); malla.castShadow = malla.receiveShadow = true; escena.add(malla); lista.forEach(g => g.dispose()); }

  // altura del tablero si (x, z) está sobre un puente; si no, null
  function sueloPuente(x, z) {
    let y = null;
    for (const p of PUENTES) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      for (const g of p.seg) { const vx = g.bx - g.ax, vz = g.bz - g.az, L2 = vx * vx + vz * vz || 1e-6, t = ((x - g.ax) * vx + (z - g.az) * vz) / L2; if (t < -.05 || t > 1.05) continue; const tt = Math.max(0, Math.min(1, t)); if (Math.hypot(x - g.ax - vx * tt, z - g.az - vz * tt) < g.half) { const h = g.ya + (g.yb - g.ya) * tt; if (y === null || h > y) y = h; } }
    }
    return y;
  }
  return { grupo, PUENTES, LINEAS, sueloPuente, ANCHO };
}
