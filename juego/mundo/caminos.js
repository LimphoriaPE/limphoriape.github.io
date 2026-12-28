// Caminos reales de la zona (OpenStreetMap) llevados al relieve del juego:
// cinta de tierra o asfalto pegada al terreno, bordes que se funden con el pasto,
// puentes donde el camino cruza un río y una máscara para que no crezca vegetación encima.
import * as THREE from 'three';
import { material as matPBR } from '../graficos/pbr.js';
import { nevar } from '../graficos/nieve.js';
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

export function crearCaminos({ escena, caminos, alturaMalla, aguaEn, tex, texMadera, texPiedra = null, normales: NN = {}, paso = 4, mitad }) {
  const TILE = 1500, tiles = new Map(), PUENTES = [], LINEAS = [];
  const tile = (x, z) => { const k = Math.floor((x + mitad) / TILE) + ',' + Math.floor((z + mitad) / TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = { pos: [], uv: [], col: [], idx: [] }); return t; };
  const piezasPuente = { tabla: [], baranda: [], concreto: [], piedra: [] }, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3();
  const pieza = (lista, x, y, z, yaw, w, h, d, pitch = 0) => { const g = new THREE.BoxGeometry(w, h, d); e.set(pitch, yaw, 0, 'YXZ'); q.setFromEuler(e); m4.compose(v.set(x, y, z), q, s.set(1, 1, 1)); g.applyMatrix4(m4); lista.push(g); };

  /* PUENTES (v2). Se calculan sobre la distancia a lo largo del camino con un muestreo fino de 1 m, así:
     - no se escapa ningún cruce angosto (antes se miraba solo cada 4–7 m y algunos arroyos quedaban sin puente),
     - el puente es idéntico en todas las calidades y para todos los jugadores (no depende del "paso"),
     - el tablero queda siempre por encima del agua más alta que cruza (se mira el eje y los dos bordes),
     - las rampas bajan con pendiente suave (máx. 12 %) hasta tocar el suelo: sin escalón de entrada,
     - la física (sueloPuente) cubre el puente completo, rampas incluidas: ya no se cae uno al río al entrar,
     - bajo las rampas hay estribos de piedra (no queda flotando) y en el agua pilares a los dos lados. */
  const FINO = 1, PENDIENTE = .12, MEDIDOS = []; // MEDIDOS: altura de cada puente en una primera pasada, para que dos caminos que se juntan sobre el agua tengan el mismo tablero
  function construirPuentes(P, S, n, half0, pav, DECK, medir = false) {
    const total = S[n - 1]; if (total < 2) return;
    const nf = Math.floor(total / FINO) + 1, fx = new Float32Array(nf), fz = new Float32Array(nf), fnx = new Float32Array(nf), fnz = new Float32Array(nf), suelo = new Float32Array(nf), sup = new Float32Array(nf).fill(-1e4), fondo = new Float32Array(nf).fill(1e4);
    let k = 0;
    for (let f = 0; f < nf; f++) { const s = f * FINO; while (k < n - 2 && S[k + 1] < s) k++;
      const t = Math.min(1, (s - S[k]) / Math.max(1e-6, S[k + 1] - S[k])), ax = P[k * 2], az = P[k * 2 + 1], bx = P[k * 2 + 2], bz = P[k * 2 + 3], L = Math.hypot(bx - ax, bz - az) || 1;
      fx[f] = ax + (bx - ax) * t; fz[f] = az + (bz - az) * t; fnx[f] = (bz - az) / L; fnz[f] = -(bx - ax) / L; suelo[f] = alturaMalla(fx[f], fz[f]);
      for (const o of [0, -(half0 + .4), half0 + .4]) { const x = fx[f] + fnx[f] * o, z = fz[f] + fnz[f] * o, w = aguaEn(x, z); if (w.profundidad > .05) { sup[f] = Math.max(sup[f], w.superficieY); fondo[f] = Math.min(fondo[f], alturaMalla(x, z)); } } }
    // tramos mojados (se unen si los separan menos de 10 m de tierra)
    const tramos = []; for (let f = 0; f < nf; f++) { if (sup[f] < -1e3) continue; let g = f; while (g + 1 < nf && sup[g + 1] > -1e3) g++; const u = tramos[tramos.length - 1]; if (u && f - u[1] < 10 / FINO) u[1] = g; else tramos.push([f, g]); f = g; }
    for (const [w0, w1] of tramos) {
      const m0 = Math.max(0, w0 - 2), m1 = Math.min(nf - 1, w1 + 2);
      let agua = -1e4, tierra = -1e4; for (let f = m0; f <= m1; f++) { agua = Math.max(agua, sup[f]); tierra = Math.max(tierra, suelo[f]); }
      let Y = Math.max(agua + (pav ? 1.6 : 1.2), tierra + .15); // altura del tablero
      const cx = (fx[m0] + fx[m1]) / 2, cz = (fz[m0] + fz[m1]) / 2, radio = (m1 - m0) * FINO / 2 + 30;
      if (medir) { MEDIDOS.push({ x: cx, z: cz, Y, radio }); continue; }
      for (const o of MEDIDOS) if (Math.hypot(o.x - cx, o.z - cz) < radio + o.radio && (fx[m0] - o.x) ** 2 + (fz[m0] - o.z) ** 2 < (o.radio + 10) ** 2 || Math.hypot(o.x - fx[m1], o.z - fz[m1]) < o.radio + 10) Y = Math.max(Y, o.Y); // cruce compartido: mismo nivel
      // rampas: desde cada orilla hacia afuera hasta que el suelo alcanza al tablero
      let r0 = m0, r1 = m1; while (r0 > 0 && Y - PENDIENTE * (m0 - r0) * FINO > suelo[r0] + .15 && m0 - r0 < 90) r0--; while (r1 < nf - 1 && Y - PENDIENTE * (r1 - m1) * FINO > suelo[r1] + .15 && r1 - m1 < 90) r1++;
      const df = new Float32Array(r1 - r0 + 1);
      for (let f = r0; f <= r1; f++) { const dist = f < m0 ? (m0 - f) * FINO : f > m1 ? (f - m1) * FINO : 0; df[f - r0] = Math.max(Y - PENDIENTE * dist, suelo[f] + .15); }
      if (r0 < m0) df[0] = suelo[r0] + .15; if (r1 > m1) df[df.length - 1] = suelo[r1] + .15; // si el camino empieza o termina dentro del agua, el tablero sigue alto (no se hunde)
      for (let it = 0; it < 3; it++) for (let f = r0 < m0 ? 1 : 0; f < df.length - (r1 > m1 ? 1 : 0); f++) { const i = f + r0; const mojado = i >= m0 && i <= m1; const v = (df[Math.max(0, f - 1)] + df[f] * 2 + df[Math.min(df.length - 1, f + 1)]) / 4; df[f] = mojado ? Math.max(v, agua + .9) : Math.max(v, suelo[i] + .15); }
      const deckEn = s => { const q = clamp(s / FINO - r0, 0, df.length - 1.001), f = Math.floor(q), t = q - f; return df[f] * (1 - t) + df[f + 1] * t; };
      for (let i = 0; i < n; i++) if (S[i] >= r0 * FINO && S[i] <= r1 * FINO) DECK[i] = deckEn(S[i]);
      // piezas cada 2 m: tablero, vigas, barandas, estribos y pilares
      const seg = [], PASO = 2;
      for (let f = r0; f < r1; f += PASO) { const g2 = Math.min(r1, f + PASO), x0 = fx[f], z0 = fz[f], x1 = fx[g2], z1 = fz[g2], L = Math.hypot(x1 - x0, z1 - z0) || .01;
        const y0 = df[f - r0], y1 = df[g2 - r0], yaw = Math.atan2(x1 - x0, z1 - z0), pitch = -Math.atan2(y1 - y0, L), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, my = (y0 + y1) / 2, nx = Math.cos(yaw), nz = -Math.sin(yaw);
        const sobreAgua = f + PASO > m0 && f < m1, alto = my - Math.min(suelo[f], suelo[g2]);
        pieza(pav ? piezasPuente.concreto : piezasPuente.tabla, mx, my - .2, mz, yaw, half0 * 2 + .6, .4, L + .06, pitch); // tablero
        if (sobreAgua || alto > .6) { for (const sd of [-1, 1]) { const bx = mx + nx * sd * (half0 + .2), bz = mz + nz * sd * (half0 + .2);
          pieza(pav ? piezasPuente.concreto : piezasPuente.baranda, bx, my + .9, bz, yaw, .12, .12, L + .06, pitch); // pasamanos
          pieza(pav ? piezasPuente.concreto : piezasPuente.baranda, x0 + nx * sd * (half0 + .2), y0 + .45, z0 + nz * sd * (half0 + .2), yaw, .14, .95, .14); // poste
          pieza(pav ? piezasPuente.concreto : piezasPuente.baranda, mx + nx * sd * (half0 - .1), my - .55, mz + nz * sd * (half0 - .1), yaw, .25, .35, L + .06, pitch); } } // viga
        if (!sobreAgua && alto > .35) { // estribo de piedra bajo la rampa
          const base = Math.min(suelo[f], suelo[g2]) - .6, h = my - .4 - base; if (h > .1) pieza(pav ? piezasPuente.concreto : piezasPuente.piedra, mx, base + h / 2, mz, yaw, half0 * 2 + .4, h, L + .06); }
        if (sobreAgua && (f - m0) % 6 === 0) for (const sd of [-1, 1]) { const px = mx + nx * sd * (half0 - .25), pz = mz + nz * sd * (half0 - .25), lecho = Math.min(alturaMalla(px, pz), fondo[f] < 1e3 ? fondo[f] : 1e9) - .5, h = my - .6 - lecho;
          if (h > .3) pieza(pav ? piezasPuente.concreto : piezasPuente.baranda, px, lecho + h / 2, pz, yaw, pav ? .6 : .3, h, pav ? .6 : .3); } // pilares en el agua
        seg.push({ ax: x0, az: z0, bx: x1, bz: z1, ya: y0, yb: y1, half: half0 + .15 }); }
      if (seg.length) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const g of seg) { x0 = Math.min(x0, g.ax, g.bx); x1 = Math.max(x1, g.ax, g.bx); z0 = Math.min(z0, g.az, g.bz); z1 = Math.max(z1, g.az, g.bz); } PUENTES.push({ seg, x0: x0 - 8, x1: x1 + 8, z0: z0 - 8, z1: z1 + 8, y: Y, agua }); }
    }
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // primera pasada: solo mide la altura de cada puente
  for (const c of caminos) { const P = remuestrear(suavizar(c.p.slice(), 2), paso), n = P.length / 2; if (n < 2) continue; const S = new Float32Array(n); for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(P[i * 2] - P[i * 2 - 2], P[i * 2 + 1] - P[i * 2 - 1]); construirPuentes(P, S, n, ANCHO[c.t] / 2, !!c.a, null, true); }
  caminos.forEach((c, ic) => {
    const P = remuestrear(suavizar(c.p.slice(), 2), paso), n = P.length / 2; if (n < 2) return;
    const half0 = ANCHO[c.t] / 2, pav = !!c.a, col = pav ? [.6, .6, .62] : [1, .97, .93];
    LINEAS.push({ t: c.t, a: c.a, p: P });
    // longitud acumulada del eje
    const S = new Float32Array(n); for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(P[i * 2] - P[i * 2 - 2], P[i * 2 + 1] - P[i * 2 - 1]);
    const DECK = new Float32Array(n).fill(NaN);
    construirPuentes(P, S, n, half0, pav, DECK);
    // cinta: 4 vértices por corte (borde suave, calzada, calzada, borde suave)
    const cortes = []; let dist = 0;
    for (let i = 0; i < n; i++) {
      const x = P[i * 2], z = P[i * 2 + 1], i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      let tx = P[i1 * 2] - P[i0 * 2], tz = P[i1 * 2 + 1] - P[i0 * 2 + 1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = tz, nz = -tx; if (i > 0) dist += Math.hypot(x - P[i * 2 - 2], z - P[i * 2 - 1]);
      const puente = !isNaN(DECK[i]), ondula = puente ? 1 : 1 + .07 * Math.sin(dist * .045 + ic * 1.7) + .04 * Math.sin(dist * .13 + ic), half = half0 * ondula, corte = [];
      for (const [o, a] of [[-(half + BORDE), 0], [-half + .25, 1], [half - .25, 1], [half + BORDE, 0]]) {
        const vx = x + nx * o, vz = z + nz * o, y = puente ? DECK[i] : alturaMalla(vx, vz) + (a ? .14 : .07);
        corte.push([vx, y, vz, o / 3.2, dist / 3.2, puente ? 0 : a]); // sobre el puente se ve el tablero, no la cinta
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
  const mat = matPBR({ map: tex, normalMap: NN.camino || null, vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, { envMapIntensity: .3 }, { obc: sh => nevar(sh, .6), clave: 'camino', desgaste: true }); // con nieve quedan las huellas de tierra
  const grupo = new THREE.Group(); grupo.name = 'caminos';
  for (const T of tiles.values()) {
    if (!T.idx.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(T.col, 4)); g.setIndex(T.idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; grupo.add(m);
  }
  escena.add(grupo);
  // puentes
  const matTabla = matPBR({ map: texMadera, normalMap: NN.madera || null, color: 0xb08a60 }), matBar = matPBR({ map: texMadera, normalMap: NN.madera || null, color: 0x8a6a48 }), matCon = new THREE.MeshLambertMaterial({ color: 0x9a9890 }), matPiedra = matPBR({ map: texPiedra, normalMap: NN.piedra || null, color: texPiedra ? 0xd8d0c4 : 0x8d867a });
  for (const [lista, m] of [[piezasPuente.tabla, matTabla], [piezasPuente.baranda, matBar], [piezasPuente.concreto, matCon], [piezasPuente.piedra, matPiedra]]) if (lista.length) { const malla = new THREE.Mesh(mergeGeometries(lista), m); malla.castShadow = malla.receiveShadow = true; escena.add(malla); lista.forEach(g => g.dispose()); }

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
