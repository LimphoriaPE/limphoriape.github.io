// Haciendas en 3D (fase 1): casona de adobe con techo de teja, tendal, cultivo según su piso y letrero.
// Sin azar(): todo sale de la semilla de cada hacienda. Pocas llamadas de dibujo por hacienda y se ocultan de lejos.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const prng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const COL = { adobe: 0xd8c9a8, zocalo: 0x8d7a62, teja: 0x8a3b2a, madera: 0x5a3f2a, tendal: 0xb9b2a4, cafe: 0x1f4a1c, cafe2: 0x2c5e26, guaba: 0x3d6b2f, tronco: 0x4a3626,
  cana: 0x8fae4a, naranjo: 0x2f6a2a, naranja: 0xe58a1f, platano: 0x5d8f35, papa: 0x5f7d3a, surco: 0x6b4e33, poste: 0x6a5038, piedra: 0x8f8a80, paja: 0xb9a36a };
const LETRERO = { abandonada: 0x77736b, venta: 0xb3261e, npc: 0x7a5232, tuya: 0x2f8a3a };

export function crearHaciendas3d({ THREE, escena, TY, altura, marcarMascara, solido, crearAnimal, lejos = 900 }) {
  const matV = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const matL = Object.fromEntries(Object.entries(LETRERO).map(([k, c]) => [k, new THREE.MeshLambertMaterial({ color: c, flatShading: true })]));
  const H3D = { puertas: [], exclusiones: [], grupos: new Map() };
  const tmp = new THREE.Color();
  // pinta una geometría con un color (atributo color por vértice) y la deja lista para fundir
  const pintar = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); tmp.setHex(c); for (let i = 0; i < n; i++) { a[i * 3] = tmp.r; a[i * 3 + 1] = tmp.g; a[i * 3 + 2] = tmp.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

  for (const h of TY.HACIENDAS) {
    try {
      const r = prng(Math.round(h.x * 7 + h.z * 13) ^ 0x51ab), c = Math.cos(h.rot), s = Math.sin(h.rot);
      const W = (u, v) => [h.x + u * c + v * s, h.z - u * s + v * c];          // local → mundo
      const Y = (u, v) => { const [x, z] = W(u, v); return altura(x, z); };
      const piezas = [], techo = [];
      const caja = (u, v, y, w, alto, d, col, lista = piezas) => { const g = pintar(new THREE.BoxGeometry(w, alto, d), col); g.translate(u, y + alto / 2, v); lista.push(g); };
      // la casona: sobre un zócalo de piedra que absorbe la pendiente
      const CW = 14, CD = 8, esq = [[-CW / 2, -CD / 2], [CW / 2, -CD / 2], [-CW / 2, CD / 2], [CW / 2, CD / 2], [0, CD / 2 + 3]].map(([u, v]) => Y(u, v));
      const piso = Math.max(...esq) + .3, bajo = Math.min(...esq) - 1;
      caja(0, 0, bajo, CW + .6, piso - bajo, CD + 3.6, COL.piedra);
      caja(0, 0, piso, CW, .9, CD, COL.zocalo); caja(0, 0, piso + .9, CW, 2.4, CD, COL.adobe);
      caja(0, CD / 2 + .01, piso, 1.4, 2.3, .1, COL.madera); for (const u of [-4.5, 4.5]) caja(u, CD / 2 + .01, piso + 1.2, 1.2, 1, .1, COL.madera); // puerta y ventanas
      for (const u of [-6.6, -2.2, 2.2, 6.6]) caja(u, CD / 2 + 1.5, piso, .25, 3.1, .25, COL.madera);                                            // corredor
      { const g = pintar(new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4), COL.teja); g.scale((CW + 1.6) / Math.SQRT2 * 1.02, 2.4, (CD + 3.4) / Math.SQRT2 * 1.02); g.translate(0, piso + 3.3 + 1.2, .9); techo.push(g); }
      // tendal de piedra (café) o patio de tierra
      const T = TY.TIPOS[h.tipo], cafe = T.prod === 'cafe';
      { const v0 = CD / 2 + 9, ys = [[-6, -4], [6, -4], [-6, 4], [6, 4]].map(([u, v]) => Y(u, v0 + v)), top = Math.max(...ys) + .15, base = Math.min(...ys) - .6; // tendal sobre su pirca de piedra
        caja(0, v0, base, 12.4, top - base - .12, 8.4, COL.piedra); caja(0, v0, top - .12, 12, .12, 8, cafe ? COL.tendal : COL.surco); }
      // el cultivo o el corral detrás de la casa
      const planta = (u, v, f) => { const [x, z] = W(u, v), y = altura(x, z); f(u, v, y); };
      const esfera = (u, v, y, rr, col, k = .8) => { const g = pintar(new THREE.IcosahedronGeometry(rr, 0), col); g.scale(1, k, 1); g.translate(u, y + rr * k, v); piezas.push(g); };
      const tronco = (u, v, y, alto) => caja(u, v, y - .2, .3, alto + .2, .3, COL.tronco);
      if (T.animal) { // corral de palos con pasto
        const L = 34, P = 26, v0 = -CD / 2 - 8 - P / 2;
        for (let i = 0; i <= 16; i++) { const t = i / 16, per = 2 * (L + P), d = t * per, [u, v] = d < L ? [-L / 2 + d, v0 - P / 2] : d < L + P ? [L / 2, v0 - P / 2 + (d - L)] : d < 2 * L + P ? [L / 2 - (d - L - P), v0 + P / 2] : [-L / 2, v0 + P / 2 - (d - 2 * L - P)];
          planta(u, v, (uu, vv, y) => caja(uu, vv, y - .3, .22, 1.6, .22, COL.poste)); }
        H3D.corral = H3D.corral || []; const animales = [];
        if (crearAnimal) for (let k = 0; k < Math.min(4, Math.max(2, Math.round(h.animales / 8))); k++) {
          const u = (r() - .5) * (L - 6), v = v0 + (r() - .5) * (P - 6), [x, z] = W(u, v); const a = crearAnimal(T.animal === 'vaca' ? 'vaca' : 'oveja', T.animal);
          if (a) { a.position.set(x, altura(x, z), z); a.rotation.y = r() * 6.28; animales.push(a); } }
        h._animales = animales;
      } else {
        const filas = 6, cols = 9;
        for (let i = 0; i < filas; i++) for (let j = 0; j < cols; j++) {
          const u = -18 + j * 4.5 + (r() - .5), v = -CD / 2 - 7 - i * 4 + (r() - .5);
          planta(u, v, (uu, vv, y) => {
            if (cafe && (i + j) % 7 === 3) { tronco(uu, vv, y, 3.4); esfera(uu, vv, y + 3, 2.2, COL.guaba, .55); }          // guaba de sombra
            else if (h.tipo === 'mixta' && j % 3 === 0) { tronco(uu, vv, y, 2.2); esfera(uu, vv, y + 2, 1.4, COL.platano, 1.1); }
            else if (cafe) esfera(uu, vv, y, .75 + r() * .2, r() < .5 ? COL.cafe : COL.cafe2, 1.3);
            else if (h.tipo === 'canera') for (let q = 0; q < 3; q++) caja(uu + (r() - .5) * 1.4, vv + (r() - .5) * 1.4, y - .2, .25, 2.6 + r(), .25, COL.cana);
            else if (h.tipo === 'frutal') { tronco(uu, vv, y, 1.3); esfera(uu, vv, y + 1.1, 1.5, COL.naranjo, .95); if ((i + j) % 2) esfera(uu + .9, vv + .6, y + 1.9, .22, COL.naranja, 1); }
            else caja(uu, vv, y - .25, 4, .45, 1.2, (i % 2) ? COL.papa : COL.surco); // panllevar: surcos
          });
        }
        if (h.tipo === 'canera') { caja(13, 0, Y(13, 0) - .5, 5, 3, 5, COL.adobe); { const g = pintar(new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4), COL.paja); g.scale(4.4, 1.6, 4.4); g.translate(13, Y(13, 0) + 3.3, 0); techo.push(g); } caja(15, 2, Y(13, 0) - .5, .8, 6, .8, COL.piedra); } // trapiche
      }
      // letrero en la entrada
      const [lu, lv] = [CW / 2 + 4, CD / 2 + 14], yl = Y(lu, lv); caja(lu, lv, yl - .3, .2, 2.4, .2, COL.poste);
      const g0 = new THREE.Group(); g0.position.set(h.x, 0, h.z); g0.rotation.y = h.rot; // local: u = x, v = z con giro
      const est = new THREE.Mesh(mergeGeometries(piezas), matV), tec = new THREE.Mesh(mergeGeometries(techo), matV);
      // las piezas se armaron en coordenadas locales con alturas del mundo: el grupo solo gira y traslada en x/z
      const tabla = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, .12), matL[h.estadoInicial] || matL.venta); tabla.position.set(lu, yl + 2.3, lv);
      g0.add(est, tec, tabla); for (const a of h._animales || []) { a.position.sub(g0.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -h.rot); a.rotation.y -= h.rot; g0.add(a); }
      delete h._animales; piezas.forEach(g => g.dispose()); techo.forEach(g => g.dispose());
      g0.updateMatrixWorld(true); g0.visible = false; escena.add(g0);
      H3D.grupos.set(h.id, { g: g0, techo: tec, tabla });
      // puerta para interactuar, sin pasto ni árboles encima y la casa es sólida
      const [px, pz] = W(0, CD / 2 + 3); H3D.puertas.push({ id: h.id, pos: new THREE.Vector3(px, piso, pz) });
      const [mx, mz] = W(0, -6); marcarMascara?.(mx, mz, 46, 52, h.rot, 3);
      H3D.exclusiones.push({ x: mx, z: mz, w: 25, d: 28, c: Math.cos(h.rot), s: Math.sin(h.rot) });
      solido?.(h.x, h.z, CW, CD, h.rot);
    } catch (e) { console.warn('hacienda 3D', h.id, e); }
  }
  // el letrero y el techo dicen el estado: abandonada (sin techo), en venta (rojo), con dueño (marrón), tuya (verde)
  H3D.actualizar = () => { for (const [id, o] of H3D.grupos) { const est = TY.ficha(id)?.estado || 'venta'; o.tabla.material = matL[est] || matL.venta; o.techo.visible = est !== 'abandonada' || !!TY.estado?.mias?.[id]; } };
  H3D.lod = cam => { for (const o of H3D.grupos.values()) { const d = Math.hypot(o.g.position.x - cam.x, o.g.position.z - cam.z); o.g.visible = d < lejos; } };
  H3D.actualizar();
  return H3D;
}
