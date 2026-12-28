// Haciendas en 3D: la misma casona de la finca (dos pisos, amoblada, se entra), más tendal, cultivo según su piso y letrero.
// La casona no se dibuja dos veces a mano: sale del plano que juego.js anota al construir la de la finca (FINCA.plano).
// Se funde una sola vez y las 18 haciendas comparten esa malla; cada una solo agrega su base de piedra y sus gradas.
// Sin azar(): todo sale de la semilla de cada hacienda. Pocas llamadas de dibujo por hacienda y se ocultan de lejos.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const prng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const COL = { adobe: 0xd8c9a8, zocalo: 0x8d7a62, teja: 0x8a3b2a, madera: 0x5a3f2a, tendal: 0xb9b2a4, cafe: 0x1f4a1c, cafe2: 0x2c5e26, guaba: 0x3d6b2f, tronco: 0x4a3626,
  cana: 0x8fae4a, naranjo: 0x2f6a2a, naranja: 0xe58a1f, platano: 0x5d8f35, papa: 0x5f7d3a, surco: 0x6b4e33, poste: 0x6a5038, piedra: 0x8f8a80, paja: 0xb9a36a };
const LETRERO = { abandonada: 0x77736b, venta: 0xb3261e, npc: 0x7a5232, tuya: 0x2f8a3a };

export function crearHaciendas3d({ THREE, escena, TY, altura, marcarMascara, plano, cajaT, piedra, PBR, luces, COLISION, SUELOS, CASAS, crearAnimal, lejos = 900, detalle = 110 }) {
  const matV = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const matL = Object.fromEntries(Object.entries(LETRERO).map(([k, c]) => [k, new THREE.MeshLambertMaterial({ color: c, flatShading: true })]));
  const H3D = { puertas: [], exclusiones: [], grupos: new Map() };
  const tmp = new THREE.Color();
  // pinta una geometría con un color (atributo color por vértice) y la deja lista para fundir
  const pintar = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); tmp.setHex(c); for (let i = 0; i < n; i++) { a[i * 3] = tmp.r; a[i * 3 + 1] = tmp.g; a[i * 3 + 2] = tmp.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

  /* ───── la casona de la finca, fundida por material: { fuera: paredes, techos y balcones · dentro: muebles y adornos } ───── */
  const { X1, CX, ZA, ZB, ZF, ZV, H1, H2, P2 } = plano, DP = ZV - ZA, CASONA = { fuera: [], dentro: [] };
  {
    plano.g.updateMatrixWorld(true);
    const inv = plano.g.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), grupos = new Map(), conColor = new Map();
    plano.g.children.forEach((hijo, i) => { if (plano.propias.has(hijo)) return;
      const zona = i < plano.muebles ? 'fuera' : 'dentro';
      hijo.traverse(o => { if (!o.isMesh) return; const m = o.material, luz = luces.includes(m) && !m.userData.par;
        // color por vértice para juntar piezas que solo cambian de color; lo demás conserva su material
        const tenir = !luces.includes(m) && !m.isMeshBasicMaterial && (m.userData.par || !m.map), k = zona + '|' + (luz ? 'lampara' : tenir ? 'c' + (m.map?.uuid || '') : [m.type, m.map?.uuid, m.color.getHex(), m.side].join());
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
        for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && !(n === 'uv' && m.map)) g.deleteAttribute(n);
        if (tenir) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let q = 0; q < n; q++) { a[q * 3] = m.color.r; a[q * 3 + 1] = m.color.g; a[q * 3 + 2] = m.color.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
        let mm = m; if (tenir) { mm = conColor.get(m.map); if (!mm) conColor.set(m.map, mm = m.map ? PBR.par({ map: m.map, color: 0xffffff, normalMap: m.normalMap || null, vertexColors: true }) : matV); }
        (grupos.get(k) || grupos.set(k, { zona, m: mm, geos: [] }).get(k)).geos.push(g); }); });
    for (const { zona, m, geos } of grupos.values()) { CASONA[zona].push([mergeGeometries(geos), m]); geos.forEach(g => g.dispose()); }
  }
  const armar = (lista, g) => { for (const [geo, m] of lista) { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); } return g; };
  // hacia dónde mira la casa: el lado en que la ladera deja la base más baja y la entrada a nivel del suelo
  const PUNTOS = []; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 8; j++) PUNTOS.push([-X1 + i / 12 * 2 * X1, ZA + j / 8 * DP]);
  function asentar(h) {
    let mejor = null;
    for (let k = 0; k < 16; k++) { const rot = k * Math.PI / 8, c = Math.cos(rot), s = Math.sin(rot), Y = (u, v) => altura(h.x + u * c + v * s, h.z - u * s + v * c); let a = -1e9, b = 1e9;
      for (const [u, v] of PUNTOS) { const y = Y(u, v); if (y > a) a = y; if (y < b) b = y; }
      const nota = a - b + 1.5 * Math.max(0, a - Y(0, ZV + .9)); if (!mejor || nota < mejor.nota - .01) mejor = { nota, rot, piso: a + .15, bajo: b - .4 }; }
    return mejor;
  }

  for (const h of TY.HACIENDAS) {
    try {
      const { rot, piso, bajo } = asentar(h), r = prng(Math.round(h.x * 7 + h.z * 13) ^ 0x51ab), c = Math.cos(rot), s = Math.sin(rot);
      const W = (u, v) => [h.x + u * c + v * s, h.z - u * s + v * c];          // local → mundo
      const Y = (u, v) => { const [x, z] = W(u, v); return altura(x, z); };
      const piezas = [];
      const caja = (u, v, y, w, alto, d, col, lista = piezas) => { const g = pintar(new THREE.BoxGeometry(w, alto, d), col); g.translate(u, y + alto / 2, v); lista.push(g); };
      // base de piedra que absorbe la pendiente y gradas hasta el suelo (iguales a las de la finca, con la altura de aquí)
      const base = [], bloque = (w, alto, d, v, y) => { const q = cajaT(w, alto, d, piedra, 0xb8b0a0, 2), g = q.geometry.toNonIndexed(); q.geometry.dispose(); g.translate(0, y, v); base.push(g); return q.material; };
      const matP = bloque(2 * X1 + .1, piso - bajo, DP + .1, (ZA + ZV) / 2, -(piso - bajo) / 2);
      const salto = piso - Y(0, ZV + .9); let largo = 0;
      if (salto > .2) { const n = Math.min(24, Math.ceil(salto / .2)); largo = n * .32; for (let k = 0; k < n; k++) { const top = -(k + 1) * salto / (n + 1), hb = top + salto + .2 + k * .16; bloque(4.2, hb, .32, ZV + .16 + k * .32, top - hb / 2); } }
      // tendal de piedra (café) o patio de tierra
      const T = TY.TIPOS[h.tipo], cafe = T.prod === 'cafe';
      { const u0 = X1 + 9.5, v0 = 0, ys = [[-6, -4], [6, -4], [-6, 4], [6, 4]].map(([u, v]) => Y(u0 + u, v0 + v)), top = Math.max(...ys) + .15, base = Math.min(...ys) - .6; // tendal al costado, sobre su pirca de piedra
        caja(u0, v0, base, 12.4, top - base - .12, 8.4, COL.piedra); caja(u0, v0, top - .12, 12, .12, 8, cafe ? COL.tendal : COL.surco); }
      // el cultivo o el corral detrás de la casa
      const planta = (u, v, f) => { const [x, z] = W(u, v), y = altura(x, z); f(u, v, y); };
      const esfera = (u, v, y, rr, col, k = .8) => { const g = pintar(new THREE.IcosahedronGeometry(rr, 0), col); g.scale(1, k, 1); g.translate(u, y + rr * k, v); piezas.push(g); };
      const tronco = (u, v, y, alto) => caja(u, v, y - .2, .3, alto + .2, .3, COL.tronco);
      if (T.animal) { // corral de palos con pasto
        const L = 34, P = 26, v0 = ZA - 6 - P / 2;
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
          const u = -18 + j * 4.5 + (r() - .5), v = ZA - 7 - i * 4 + (r() - .5);
          planta(u, v, (uu, vv, y) => {
            if (cafe && (i + j) % 7 === 3) { tronco(uu, vv, y, 3.4); esfera(uu, vv, y + 3, 2.2, COL.guaba, .55); }          // guaba de sombra
            else if (h.tipo === 'mixta' && j % 3 === 0) { tronco(uu, vv, y, 2.2); esfera(uu, vv, y + 2, 1.4, COL.platano, 1.1); }
            else if (cafe) esfera(uu, vv, y, .75 + r() * .2, r() < .5 ? COL.cafe : COL.cafe2, 1.3);
            else if (h.tipo === 'canera') for (let q = 0; q < 3; q++) caja(uu + (r() - .5) * 1.4, vv + (r() - .5) * 1.4, y - .2, .25, 2.6 + r(), .25, COL.cana);
            else if (h.tipo === 'frutal') { tronco(uu, vv, y, 1.3); esfera(uu, vv, y + 1.1, 1.5, COL.naranjo, .95); if ((i + j) % 2) esfera(uu + .9, vv + .6, y + 1.9, .22, COL.naranja, 1); }
            else caja(uu, vv, y - .25, 4, .45, 1.2, (i % 2) ? COL.papa : COL.surco); // panllevar: surcos
          });
        }
        if (h.tipo === 'canera') { const ut = -X1 - 6, yt = Y(ut, 0); caja(ut, 0, yt - .5, 5, 3, 5, COL.adobe); { const g = pintar(new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4), COL.paja); g.scale(4.4, 1.6, 4.4); g.translate(ut, yt + 3.3, 0); piezas.push(g); } caja(ut - 2, 2, yt - .5, .8, 6, .8, COL.piedra); } // trapiche
      }
      // letrero en la entrada
      const [lu, lv] = [8, ZV + largo + 4], yl = Y(lu, lv); caja(lu, lv, yl - .3, .2, 2.4, .2, COL.poste);
      const g0 = new THREE.Group(); g0.position.set(h.x, 0, h.z); g0.rotation.y = rot; // local: u = x, v = z con giro
      // las piezas se armaron en coordenadas locales con alturas del mundo: el grupo solo gira y traslada en x/z
      const est = new THREE.Mesh(mergeGeometries(piezas), matV), tabla = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, .12), matL[h.estadoInicial] || matL.venta); tabla.position.set(lu, yl + 2.3, lv);
      const casa = new THREE.Group(), dentro = armar(CASONA.dentro, new THREE.Group()); casa.position.y = piso; armar(CASONA.fuera, casa); armar([[mergeGeometries(base), matP]], casa); casa.add(dentro);
      g0.add(est, tabla, casa); for (const a of h._animales || []) { a.position.sub(g0.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -rot); a.rotation.y -= rot; g0.add(a); }
      delete h._animales; piezas.forEach(g => g.dispose()); base.forEach(g => g.dispose());
      g0.updateMatrixWorld(true); g0.visible = false; escena.add(g0);
      // choques, pisos y cuartos de la casona: los mismos de la finca. Entran al juego solo cuando estás cerca (activar)
      const yr = n => n ? [piso + P2 - .6, piso + P2 + H2] : [bajo - 1.5, piso + H1 - .3];
      const cols = plano.cols.map(q => { const [x, z] = W(q.lx, q.lz), o = { x, z, w: q.w, d: q.d, c, s }; if (q.n === undefined) return o; const [y0, y1] = yr(q.n); return Object.assign(o, { m: q.m, y0, y1 }, q.top !== undefined ? { casa: true, top: piso + q.top } : {}); });
      { const [x, z] = W(0, (ZA + ZV) / 2); cols.push({ x, z, w: X1, d: DP / 2, c, s, m: 0, y0: bajo - 6, y1: piso - .75 }); } // la base de piedra no se atraviesa desde abajo
      const suelos = [...plano.suelos, ...(largo ? [[-2.1, 2.1, ZV, ZV + largo + .05, 0, -salto + .05]] : [])].map(([x0, x1, z0, z1, y0, y1]) => { const [x, z] = W((x0 + x1) / 2, (z0 + z1) / 2); return { x, z, c, s, w: (x1 - x0) / 2, d: (z1 - z0) / 2, y0: piso + y0, y1: piso + y1, r: Math.hypot(x1 - x0, z1 - z0) / 2 + 1 }; });
      const [cx, cz] = W(0, (ZB + ZF) / 2), puerta = W(0, ZV + largo + 1.2), abajo = { x: cx, z: cz, w: 2 * CX, d: ZF - ZB, c, s, piso, h: H1, rot, puerta, g: casa, nombre: `Hacienda ${h.nombre}` };
      H3D.grupos.set(h.id, { g: g0, dentro, tabla, activa: false, cols, suelos, casas: [abajo, { ...abajo, piso: piso + P2, h: H2 }] });
      // puerta para interactuar, sin pasto ni árboles encima
      H3D.puertas.push({ id: h.id, pos: new THREE.Vector3(puerta[0], piso, puerta[1]) });
      const [mx, mz] = W(0, -10.5); marcarMascara?.(mx, mz, 56, 63, rot, 3);
      H3D.exclusiones.push({ x: mx, z: mz, w: 28, d: 31.5, c, s });
    } catch (e) { console.warn('hacienda 3D', h.id, e); }
  }
  const sacar = (lista, fuera) => { let k = 0; for (const q of lista) if (!fuera.has(q)) lista[k++] = q; lista.length = k; };
  function activar(o, si) { o.activa = si; for (const [lista, mios] of [[COLISION, o.cols], [SUELOS, o.suelos], [CASAS, o.casas]]) if (si) lista.push(...mios); else sacar(lista, new Set(mios)); }
  // el letrero dice el estado: abandonada (gris), en venta (rojo), con dueño (marrón), tuya (verde)
  H3D.actualizar = () => { for (const [id, o] of H3D.grupos) o.tabla.material = matL[TY.ficha(id)?.estado || 'venta'] || matL.venta; };
  // de lejos no se dibuja; los muebles, solo de cerca; los choques, solo alrededor de la cámara o del jugador
  const dist = (o, q) => Math.hypot(o.g.position.x - q.x, o.g.position.z - q.z);
  H3D.cerca = (yo, cam = yo) => { for (const o of H3D.grupos.values()) { const d = Math.min(dist(o, yo), dist(o, cam)); if (o.activa ? d > 220 : d < 170) activar(o, !o.activa); } };
  H3D.lod = (cam, yo = cam) => { for (const o of H3D.grupos.values()) { const d = dist(o, cam); o.g.visible = d < lejos; o.dentro.visible = d < detalle; } H3D.cerca(yo, cam); };
  H3D.actualizar();
  return H3D;
}
