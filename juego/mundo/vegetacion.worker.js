// Worker de vegetación: calcula qué plantas hay alrededor de la cámara sin bloquear el juego.
// Guarda en caché las celdas de 250 m ya calculadas y devuelve listas cercanas (malla) y lejanas (billboards).
import { crearBioma, ESPECIES, CELDA_VEG } from './bioma.js';

let B = null, NC = 0, MITAD = 0;
const cache = new Map(), MAX_CACHE = 900;

function celda(cx, cz) {
  const k = cx * 1000 + cz; let c = cache.get(k);
  if (!c) { c = B.celda(cx, cz); cache.set(k, c); if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value); }
  return c;
}

self.onmessage = ({ data }) => {
  if (data.tipo === 'init') { B = crearBioma(data); MITAD = data.MITAD; NC = Math.ceil(data.MITAD * 2 / CELDA_VEG); return; }
  if (data.tipo !== 'pedir') return;
  const { id, x, z, malla, bb } = data, cerca = {}, lejos = {}, buffers = [];
  const rMax = Math.max(bb, malla) * 1.08, c0x = Math.floor((x - rMax + MITAD) / CELDA_VEG), c1x = Math.floor((x + rMax + MITAD) / CELDA_VEG), c0z = Math.floor((z - rMax + MITAD) / CELDA_VEG), c1z = Math.floor((z + rMax + MITAD) / CELDA_VEG);
  const listas = ESPECIES.map(() => ({ c: [], l: [] }));
  // espiral: primero la celda de la cámara y luego hacia afuera
  const celdas = [];
  for (let cx = Math.max(0, c0x); cx <= Math.min(NC - 1, c1x); cx++) for (let cz = Math.max(0, c0z); cz <= Math.min(NC - 1, c1z); cz++) {
    const ccx = (cx + .5) * CELDA_VEG - MITAD, ccz = (cz + .5) * CELDA_VEG - MITAD, d = Math.hypot(ccx - x, ccz - z) - CELDA_VEG * .71;
    if (d < rMax) celdas.push([d, cx, cz]);
  }
  celdas.sort((a, b) => a[0] - b[0]);
  for (const [, cx, cz] of celdas) {
    const c = celda(cx, cz);
    ESPECIES.forEach((e, k) => {
      const a = c[e.id], L = listas[k], rm = malla * e.malla * 1.12, rb = bb * e.bb;
      for (let i = 0; i < a.length; i += 7) {
        const dx = a[i] - x, dz = a[i + 2] - z, d = Math.sqrt(dx * dx + dz * dz);
        if (d < rm) L.c.push(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]);
        if (rb > 0 && d > rm * .7 && d < rb) {
          // raleo lejano: menos billboards a lo lejos pero más grandes (la capa de copas cubre el resto)
          const p = e.raleo ? Math.min(1, e.raleo / Math.max(d, 1)) : 1;
          if (a[i + 6] < p) L.l.push(a[i], a[i + 1], a[i + 2], a[i + 3] / Math.sqrt(p), a[i + 5]);
        }
      }
    });
  }
  ESPECIES.forEach((e, k) => { const c = new Float32Array(listas[k].c), l = new Float32Array(listas[k].l); cerca[e.id] = c; lejos[e.id] = l; buffers.push(c.buffer, l.buffer); });
  self.postMessage({ id, x, z, cerca, lejos }, buffers);
};
