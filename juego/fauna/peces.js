// Peces con comportamiento de cardumen (cohesión, separación, alineación): nadan contra la corriente,
// huyen si el jugador se acerca rápido y se acercan con curiosidad si se queda quieto.
// Solo se simulan cerca del jugador y cuando hay agua honda; lejos no cuestan nada.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ESPECIES = {
  trucha: { color: 0x9aa08a, largo: .45, vel: 1.6, n: 14, vientre: 0xe7d6c8 },     // ríos fríos y lagunas de altura
  bagre: { color: 0x4a3f33, largo: .3, vel: .8, n: 8, fondo: true },             // bagre de torrente, pegado a las piedras
  cardumen: { color: 0xc9cfc8, largo: .12, vel: 1.9, n: 40 },                    // peces pequeños de pozas tibias
  renacuajo: { color: 0x1d1d18, largo: .06, vel: .7, n: 30, orilla: true },      // en orillas de lagunas
};
function geoPez() {
  const cuerpo = new THREE.SphereGeometry(.5, 8, 6); cuerpo.scale(.32, .42, 1);
  const cola = new THREE.ConeGeometry(.28, .42, 3); cola.rotateX(Math.PI / 2); cola.scale(.25, 1, 1); cola.translate(0, 0, -.62);
  const aleta = new THREE.ConeGeometry(.12, .3, 3); aleta.translate(0, .22, .05);
  return mergeGeometries([cuerpo, cola, aleta].map(g => g.index ? g.toNonIndexed() : g));
}
export function crearPeces({ escena, aguaEn, altura }) {
  const MAX = 90, malla = new THREE.InstancedMesh(geoPez(), new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX);
  malla.count = 0; malla.frustumCulled = false; escena.add(malla);
  let peces = [], centro = null, tiempoRevisar = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color(), dir = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  function poblar(x, z, y) {
    peces = [];
    const w0 = aguaEn(x, z); if (w0.profundidad < .6) return;
    const alt = w0.superficieY, especies = alt > 1800 ? ['trucha', 'trucha'] : w0.lago ? ['cardumen', 'renacuajo'] : Math.hypot(w0.corriente.x, w0.corriente.z) > 1.2 ? ['bagre', 'trucha'] : ['cardumen', 'bagre'];
    for (const id of especies) {
      const e = ESPECIES[id];
      // busca un sitio con agua para el grupo
      let gx = x, gz = z; for (let k = 0; k < 20; k++) { const a = Math.random() * 6.28, r = 4 + Math.random() * 18, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r, w = aguaEn(tx, tz); if (w.profundidad > (e.orilla ? .3 : 1) && (!e.orilla || w.profundidad < 1.5)) { gx = tx; gz = tz; break; } }
      for (let i = 0; i < e.n && peces.length < MAX; i++) {
        const w = aguaEn(gx, gz), fondo = w.superficieY - w.profundidad;
        peces.push({ e, p: new THREE.Vector3(gx + (Math.random() - .5) * 3, lerp(fondo + .3, w.superficieY - .3, e.fondo ? .1 : Math.random()), gz + (Math.random() - .5) * 3), v: new THREE.Vector3(Math.random() - .5, 0, Math.random() - .5).multiplyScalar(e.vel), f: Math.random() * 6 });
      }
    }
    peces.forEach((p, i) => { c.setHex(p.e.color).offsetHSL(0, 0, (Math.random() - .5) * .08); malla.setColorAt(i, c); });
    if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  return {
    get cantidad() { return peces.length; },
    update(jug, velJug, dt, cerca) {
      tiempoRevisar -= dt;
      if (!cerca) { malla.count = 0; peces = []; centro = null; return; }
      if (!centro || centro.distanceTo(jug) > 45 || (peces.length === 0 && tiempoRevisar < 0)) { centro = jug.clone(); poblar(jug.x, jug.z, jug.y); tiempoRevisar = 3; }
      const vj = velJug.length();
      peces.forEach((a, i) => {
        const e = a.e, f = new THREE.Vector3();
        let nb = 0; const coh = new THREE.Vector3(), ali = new THREE.Vector3(), sep = new THREE.Vector3();
        for (const b of peces) { if (b === a || b.e !== e) continue; const d = a.p.distanceTo(b.p); if (d < 4) { coh.add(b.p); ali.add(b.v); nb++; if (d < .5) sep.add(dir.subVectors(a.p, b.p).divideScalar(d * d + .01)); } }
        if (nb) { f.add(coh.divideScalar(nb).sub(a.p).multiplyScalar(.6)); f.add(ali.divideScalar(nb).sub(a.v).multiplyScalar(.5)); }
        f.add(sep.multiplyScalar(.6));
        const w = aguaEn(a.p.x, a.p.z), dj = a.p.distanceTo(jug);
        if (dj < 6 && vj > 2.2) f.add(dir.subVectors(a.p, jug).normalize().multiplyScalar(9));        // huyen
        else if (dj < 9 && vj < .35) f.add(dir.subVectors(jug, a.p).normalize().multiplyScalar(dj > 1.6 ? 1.2 : -1.5)); // curiosidad
        f.x -= w.corriente.x * .5; f.z -= w.corriente.z * .5;                                         // contra la corriente
        const fondo = w.superficieY - w.profundidad, yMin = fondo + (e.fondo ? .12 : .3), yMax = e.fondo ? fondo + .5 : w.superficieY - .25;
        if (w.profundidad < .35) f.add(dir.subVectors(centro, a.p).setY(0).normalize().multiplyScalar(5)); // no salir del agua
        f.y += a.p.y < yMin ? 3 : a.p.y > yMax ? -3 : 0;
        a.v.addScaledVector(f, dt); const vm = e.vel * (dj < 6 && vj > 2.2 ? 2.6 : 1); if (a.v.length() > vm) a.v.setLength(vm);
        a.v.y *= .9; a.p.addScaledVector(a.v, dt); a.p.x += w.corriente.x * dt * .35; a.p.z += w.corriente.z * dt * .35;
        a.p.y = Math.min(Math.max(a.p.y, yMin), Math.max(yMin, yMax));
        a.f += dt * (6 + a.v.length() * 6);
        dir.copy(a.v).normalize(); q.setFromUnitVectors(Z, dir.lengthSq() ? dir : Z); q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(a.f) * .25));
        s.setScalar(e.largo); m.compose(a.p, q, s); malla.setMatrixAt(i, m);
      });
      malla.count = peces.length; malla.instanceMatrix.needsUpdate = true;
    },
  };
}
