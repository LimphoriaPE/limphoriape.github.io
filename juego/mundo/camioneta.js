// Pickup off-road de tamaño completo, negra brillante (insignia propia «LIMPHORIA», sin marcas reales).
// 1 unidad = 1 metro. Todo sale de DIM. Origen en el suelo, centrado entre los ejes, mirando a +Z.
// Local +x es el lado IZQUIERDO del vehículo (ahí va el chofer).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const DIM = {
  largo: 5.9, ancho: 2.2, alto: 2.0, ejes: 3.7, rueda: .9, llanta: .32, libre: .33, capo: 1.35, tolva: 1.7,
  voladizoDel: .95,      // del eje delantero al parachoques
  capoLargo: 1.66,       // del parabrisas al frente
  flare: .08,            // cuánto sobresalen los guardabarros
  cintura: 1.38,         // línea de las ventanas
  umbral: .62,           // borde inferior de las puertas
  parabrisas: 55,        // grados desde la horizontal
  holguraArco: .08,      // espacio entre llanta y arco
  ojo: 1.6, volante: 1.25, asiento: .88, chofer: .45,
};
// medidas derivadas (en metros)
const R = DIM.rueda / 2;
const Z_F = DIM.ejes / 2 + DIM.voladizoDel;                 // frente del parachoques
const Z_R = Z_F - DIM.largo;                                 // atrás del parachoques
const X_L = DIM.ancho / 2 - DIM.flare;                       // costado de la carrocería
const X_W = DIM.ancho / 2 - .02 - DIM.llanta / 2;            // centro de la llanta (borde exterior bajo el guardabarros)
const Z_EJE = DIM.ejes / 2;
const Z_COWL = Z_F - .14 - DIM.capoLargo;                    // base del parabrisas
const Z_TOLVA = Z_R + .06 + DIM.tolva;                       // pared delantera de la tolva
const Z_CAB = Z_TOLVA - .06;                                 // espalda de la cabina
const Z_TECHO = Z_COWL - (DIM.alto - .04 - (DIM.capo + .02)) / Math.tan(DIM.parabrisas * Math.PI / 180);
const Z_B = Z_CAB + (Z_COWL - Z_CAB) * .52;                  // poste B
const X_G = X_L - .07;                                       // la cabina se mete un poco hacia adentro
const ARCO = R + DIM.holguraArco;

/* ───────── materiales compartidos ───────── */
const M = {};
function mats() {
  if (M.pintura) return M;
  const S = (o) => new THREE.MeshStandardMaterial(o);
  M.pintura = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, metalness: .6, roughness: .25, clearcoat: 1, clearcoatRoughness: .08 });
  M.plastico = S({ color: 0x141416, roughness: .8 });
  M.brillo = S({ color: 0x0d0d0f, roughness: .3, metalness: .2 });       // parrilla y carcasas de faros (negro brillante)
  M.cromo = S({ color: 0xd8dbe0, metalness: 1, roughness: .3 });
  M.aluminio = S({ color: 0x3a3d42, metalness: 1, roughness: .3 });      // aros gris oscuro, como en las fotos
  M.goma = S({ color: 0x1a1a1a, roughness: .95 });
  M.vidrio = new THREE.MeshPhysicalMaterial({ color: 0x111820, transparent: true, opacity: .55, roughness: .05, metalness: .1, depthWrite: false, side: THREE.DoubleSide });
  M.ambar = S({ color: 0xffa31a, emissive: 0xffa31a, emissiveIntensity: 2.2 });
  M.blanco = S({ color: 0xffffff, emissive: 0xf4f7ff, emissiveIntensity: 1.8 });
  M.rojo = S({ color: 0xb3121a, emissive: 0xd0101a, emissiveIntensity: 1.2 });
  M.interior = S({ color: 0x3a3d42, roughness: .9, emissive: 0x0c0d0f });
  M.tela = S({ color: 0x3a3b3e, roughness: 1, emissive: 0x0c0c0d });
  M.costura = S({ color: 0xb3262a, roughness: .8 });
  M.techoInt = S({ color: 0x8b8e92, roughness: 1, emissive: 0x18191a });
  M.pantalla = new THREE.MeshBasicMaterial({ color: 0x1d4f6e });
  M.piel = new THREE.MeshLambertMaterial({ color: 0xb07a52 });
  return M;
}
// reflejos: un environment map propio para los vehículos (sin esto el negro se ve plano). No toca el resto del mundo
let ENV = null;
export function entornoVehiculos(renderer) {
  if (ENV || !renderer) return ENV;
  mats();
  return import('three/addons/environments/RoomEnvironment.js').then(({ RoomEnvironment }) => {
    const pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
    for (const k of Object.keys(INT_ENV)) { M[k].envMap = ENV; M[k].needsUpdate = true; }
    luzEntorno(1); return ENV;
  });
}
const INT_ENV = { pintura: 1, plastico: .4, brillo: 1, cromo: 1, aluminio: 1, goma: .2, vidrio: 1 };
export function luzEntorno(k) { for (const n in INT_ENV) if (M[n]) M[n].envMapIntensity = INT_ENV[n] * k; } // de noche el reflejo se apaga

/* ───────── ayudas de geometría ───────── */
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
function prep(geo, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = []) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.morphAttributes = {}; g.clearGroups(); return g.applyMatrix4(m4.compose(v3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), uno));
}
const caja = (w, h, d, pos, rot, rad = .025) => prep(new RoundedBoxGeometry(w, h, d, 2, Math.min(rad, w / 2 - .002, h / 2 - .002, d / 2 - .002)), pos, rot);
const cil = (r1, r2, h, seg, pos, rot) => prep(new THREE.CylinderGeometry(r1, r2, h, seg), pos, rot);
function tubo(a, b, r, seg = 8) { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg);
  q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return prep(g.toNonIndexed().applyMatrix4(m4.compose(A.add(Bv).multiplyScalar(.5), q, uno))); }
const extruir = (forma, prof, bisel) => new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 2, curveSegments: 18 });
// perfil (z, y) extruido hacia los costados: lado = +1 (izquierda) o -1 (derecha), xExt = cara exterior
function costado(forma, prof, bisel, xExt, lado) {
  const g = extruir(forma, prof, bisel); g.rotateY(-Math.PI / 2); g.computeBoundingBox(); const b = g.boundingBox;
  g.translate(lado > 0 ? xExt - b.max.x : -xExt - b.min.x, 0, 0); return prep(g);
}
// cajón de piezas por subgrupo y material → una malla por material (pocas llamadas de dibujo)
function cajon() { const c = {}; return { add(mat, ...gs) { (c[mat] ??= []).push(...gs); }, mallas(grupo, sombra = true) {
  for (const k in c) { const me = new THREE.Mesh(mergeGeometries(c[k]), M[k]); me.name = grupo.name + ':' + k; me.castShadow = sombra && k !== 'vidrio'; me.receiveShadow = !['interior', 'tela', 'techoInt', 'vidrio'].includes(k); grupo.add(me); } } }; }
const tex = {};
function letrero(txt, w, h, letra, fuente) { return tex[txt + letra] ??= (() => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.fillStyle = letra; g.font = fuente; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })(); }

/* ───────── rueda (geometrías compartidas por las cuatro) ───────── */
let RG = null;
function geoRueda() {
  if (RG) return RG;
  const w = DIM.llanta / 2, ri = R * .6;   // aro de ~0.54 m
  const rt = R - .03; // la goma llega a R - 3 cm; los tacos completan el diámetro exacto
  const perfil = [[ri, -w * .92], [rt - .05, -w], [rt - .01, -w * .85], [rt, -w * .55], [rt, w * .55], [rt - .01, w * .85], [rt - .05, w], [ri, w * .92]].map(([a, b]) => new THREE.Vector2(a, b));
  const neum = new THREE.LatheGeometry(perfil, 36); neum.rotateZ(Math.PI / 2);
  const aro = [prep(new THREE.CylinderGeometry(ri, ri, w * 1.4, 32, 1, true), [0, 0, 0], [0, 0, Math.PI / 2]),                  // barril del aro (abierto: se ve el hueco oscuro)
    prep(new THREE.TorusGeometry(ri - .005, .018, 6, 32), [w * .74, 0, 0], [0, Math.PI / 2, 0]),                       // anillo beadlock
    cil(.075, .085, .08, 16, [w * .7, 0, 0], [0, 0, Math.PI / 2])];                                                     // maza
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; aro.push(caja(.04, ri * .9, .06, [w * .7, Math.sin(a) * ri * .45, Math.cos(a) * ri * .45], [a, 0, 0], .01)); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; aro.push(cil(.012, .012, .02, 6, [w * .76, Math.sin(a) * (ri - .03), Math.cos(a) * (ri - .03)], [0, 0, Math.PI / 2])); } // pernos
  // tacos: bloques en la banda de rodadura y en los hombros, alternados
  const taco = new THREE.BoxGeometry(.1, .035, .085), mt = [], N = 22;
  for (let i = 0; i < N; i++) for (const [x, sx, d] of [[-.07, 1, 0], [.07, 1, .5], [-w * .86, .5, .25], [w * .86, .5, .75]]) {
    const a = (i + d) / N * Math.PI * 2, rr = sx < 1 ? R - .055 : R - .0175;
    mt.push(new THREE.Matrix4().compose(new THREE.Vector3(x, Math.sin(a) * rr, Math.cos(a) * rr), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - a, 0, 0)), new THREE.Vector3(sx < 1 ? .45 : 1, 1, 1))); }
  const hueco = prep(new THREE.CircleGeometry(ri * .95, 28).rotateY(Math.PI / 2).translate(w * .3, 0, 0)); // hueco oscuro detrás de los rayos
  RG = { neum: mergeGeometries([prep(neum), hueco]), aro: mergeGeometries(aro), taco, mt };
  return RG;
}
function rueda(lado) {
  const G = geoRueda(), giro = new THREE.Group(), n = new THREE.Mesh(G.neum, M.goma), a = new THREE.Mesh(G.aro, M.aluminio);
  const t = new THREE.InstancedMesh(G.taco, M.goma, G.mt.length); G.mt.forEach((m, i) => t.setMatrixAt(i, m)); t.computeBoundingSphere();
  for (const o of [n, a, t]) { o.castShadow = true; o.receiveShadow = true; } giro.add(n, a, t);
  const cara = new THREE.Group(); if (lado < 0) cara.rotation.y = Math.PI; cara.add(giro); // la cara del aro siempre hacia afuera
  return { cara, giro };
}

export const DATOS_RAPTOR = { nombre: 'Pickup Limphoria', vmax: 38, cuerpo: 0x0b0b0d };

export function crearRaptor() {
  mats();
  const raiz = new THREE.Group(); raiz.rotation.order = 'YXZ'; raiz.name = 'pickup';
  const cuerpo = new THREE.Group(); cuerpo.name = 'suspendido'; raiz.add(cuerpo); // todo lo que se mece sobre la suspensión
  const grupo = n => { const g = new THREE.Group(); g.name = n; return g; };
  const body = grupo('body'), cabin = grupo('cabin'), bed = grupo('bed'), chassis = grupo('chassis'), lights = grupo('lights'), interior = grupo('interior'), glass = grupo('glass'), espejos = grupo('espejos');
  cuerpo.add(body, cabin, bed, lights, interior, glass, espejos); raiz.add(chassis);
  const cB = cajon(), cC = cajon(), cBe = cajon(), cCh = cajon(), cL = cajon(), cI = cajon(), cV = cajon(), cE = cajon();
  const { capo, cintura, umbral, alto } = DIM;

  /* ── body: costados (perfil lateral con los arcos), capó, frente y guardabarros ── */
  const aA = Math.asin((umbral - R) / ARCO), dZ = ARCO * Math.cos(aA);
  const lat = new THREE.Shape();
  lat.moveTo(Z_F - .14, umbral + .06); lat.lineTo(Z_F - .14, capo - .1); lat.quadraticCurveTo(Z_F - .13, capo - .02, Z_F - .3, capo - .015);
  lat.lineTo(Z_COWL, capo + .02); lat.lineTo(Z_CAB, cintura); lat.lineTo(Z_R + .08, cintura); lat.quadraticCurveTo(Z_R + .06, cintura, Z_R + .06, cintura - .03);
  lat.lineTo(Z_R + .06, umbral + .1); lat.lineTo(-Z_EJE - dZ, umbral + .02); lat.absarc(-Z_EJE, R, ARCO, Math.PI - aA, aA, true);
  lat.lineTo(Z_EJE - dZ, umbral - .04); lat.absarc(Z_EJE, R, ARCO, Math.PI - aA, aA, true); lat.lineTo(Z_F - .14, umbral + .06);
  // guardabarros ensanchados: medio anillo que sobresale DIM.flare
  const flare = new THREE.Shape(), ro = ARCO + .11; flare.absarc(0, 0, ro, Math.PI - aA + .08, aA - .08, true); flare.absarc(0, 0, ARCO, aA - .02, Math.PI - aA + .02, false);
  for (const s of [1, -1]) {
    cB.add('pintura', costado(lat, .045, .015, X_L, s));
    for (const z of [Z_EJE, -Z_EJE]) {
      const f = costado(flare, DIM.flare + .05, .018, DIM.ancho / 2 - .018, s); f.translate(0, R, z); cB.add('plastico', f);
      // pasarruedas: medio cilindro oscuro por dentro del arco
      cCh.add('plastico', prep(new THREE.CylinderGeometry(ARCO + .005, ARCO + .005, .32, 18, 1, true, 0, Math.PI), [s * (X_L - .17), R, z], [0, 0, Math.PI / 2])); }
    // estribos entre los arcos
    cB.add('plastico', caja(.16, .06, DIM.ejes - 2 * ARCO - .12, [s * (X_L + .02), umbral - .14, 0], [], .02),
      caja(.05, .1, .05, [s * (X_L - .06), umbral - .1, .9], [], .01), caja(.05, .1, .05, [s * (X_L - .06), umbral - .1, -.9], [], .01));
    // juntas de las puertas y manijas
    for (const z of [Z_COWL - .03, Z_B, Z_CAB + .02]) cB.add('brillo', caja(.012, cintura - umbral - .08, .012, [s * (X_L + .002), (cintura + umbral) / 2 + .02, z], [], .004));
    for (const z of [Z_B + .12, Z_CAB + .14]) cB.add('brillo', caja(.03, .04, .2, [s * (X_L + .015), cintura - .13, z], [], .012));
    // espejos (fuera del ancho medido)
    cE.add('brillo', caja(.1, .2, .26, [s * (X_L + .2), cintura + .2, Z_COWL - .2], [0, s * .15, 0], .04), caja(.18, .05, .08, [s * (X_L + .08), cintura + .12, Z_COWL - .18], [], .015));
  }
  // capó con el abultamiento y dos tomas de aire, frente del capó y cowl
  const largoCapo = Z_F - .16 - Z_COWL;
  cB.add('pintura', caja(2 * X_L - .03, .07, largoCapo, [0, capo - .03, Z_COWL + largoCapo / 2], [.015, 0, 0], .03),
    caja(.95, .06, largoCapo * .72, [0, capo + .01, Z_COWL + largoCapo * .48], [.015, 0, 0], .03),
    caja(2 * X_L - .03, .3, .1, [0, capo - .17, Z_F - .2], [], .03));                                   // labio del capó sobre la parrilla
  for (const x of [-.32, .32]) cB.add('brillo', caja(.24, .03, .34, [x, capo + .045, Z_COWL + largoCapo * .58], [.015, 0, 0], .01));
  cB.add('plastico', caja(2 * X_G, .05, .12, [0, capo + .02, Z_COWL - .02], [], .02));
  // parrilla grande con barras horizontales e insignia propia
  cB.add('brillo', caja(2 * X_L - .5, .52, .1, [0, capo - .4, Z_F - .16], [], .03));
  for (const [y, h] of [[capo - .25, .05], [capo - .4, .11], [capo - .55, .05]]) cB.add('brillo', caja(2 * X_L - .56, h, .05, [0, y, Z_F - .1], [], .015));
  // parachoques robusto con placa protectora (respeta la altura libre)
  cB.add('plastico', caja(2 * X_L + .02, .3, .32, [0, umbral + .04, Z_F - .16], [], .05), caja(2 * X_L - .3, .12, .3, [0, umbral - .14, Z_F - .2], [], .03));
  cB.add('cromo', caja(1.0, .04, .5, [0, DIM.libre + .14, Z_F - .45], [.38, 0, 0], .015));
  for (const x of [-.55, .55]) cB.add('aluminio', caja(.05, .1, .12, [x, umbral - .02, Z_F - .08], [], .015)); // ganchos

  /* ── cabin: invernadero (postes A, B, C con huecos de ventanas), techo, espalda ── */
  const yA = capo + .02, yT = alto - .04, zA = y => Z_COWL + (Z_TECHO - Z_COWL) * (y - yA) / (yT - yA);
  const inv = new THREE.Shape(), y0 = cintura - .03;
  inv.moveTo(Z_COWL + .03, y0); inv.lineTo(zA(yT - .02), yT); inv.lineTo(Z_CAB + .05, yT); inv.quadraticCurveTo(Z_CAB, yT, Z_CAB, yT - .05); inv.lineTo(Z_CAB, y0); inv.lineTo(Z_COWL + .03, y0);
  const vA = new THREE.Path(), vB = new THREE.Path(), ya = y0 + .07, yb = yT - .1;
  vA.moveTo(Z_B + .06, ya); vA.lineTo(zA(ya) - .1, ya); vA.lineTo(zA(yb) - .08, yb); vA.lineTo(Z_B + .06, yb); vA.lineTo(Z_B + .06, ya);
  vB.moveTo(Z_B - .06, ya); vB.lineTo(Z_B - .06, yb); vB.lineTo(Z_CAB + .15, yb); vB.lineTo(Z_CAB + .12, ya + .1); vB.lineTo(Z_B - .06, ya);
  inv.holes.push(vA, vB);
  for (const s of [1, -1]) cC.add('pintura', costado(inv, .04, .012, X_G, s));
  cC.add('pintura', caja(2 * X_G + .02, .06, Z_TECHO - Z_CAB + .05, [0, alto - .03, (Z_TECHO + Z_CAB) / 2], [], .03));
  const esp = new THREE.Shape(); esp.moveTo(-X_G, umbral + .06); esp.lineTo(X_G, umbral + .06); esp.lineTo(X_G, yT); esp.lineTo(-X_G, yT); esp.lineTo(-X_G, umbral + .06);
  const lun = new THREE.Path(); lun.moveTo(-X_G + .2, cintura + .08); lun.lineTo(-X_G + .2, yT - .1); lun.lineTo(X_G - .2, yT - .1); lun.lineTo(X_G - .2, cintura + .08); lun.lineTo(-X_G + .2, cintura + .08); esp.holes.push(lun);
  cC.add('pintura', prep(extruir(esp, .04, .01).translate(0, 0, Z_CAB - .05)));
  cB.add('plastico', cil(.006, .01, alto - .03 - capo, 6, [-(X_L - .1), (alto - .03 + capo) / 2, Z_COWL + .25])); // antena
  // vidrios
  const plano = (w, h, pos, rot) => prep(new THREE.PlaneGeometry(w, h), pos, rot);
  const largoPara = Math.hypot(Z_COWL - Z_TECHO, yT - yA);
  cV.add('vidrio', plano(2 * X_G - .06, largoPara - .04, [0, (yA + yT) / 2, (Z_COWL + Z_TECHO) / 2 - .01], [-(Math.PI / 2 - DIM.parabrisas * Math.PI / 180), 0, 0]),
    plano(2 * X_G - .4, yT - .1 - cintura - .08, [0, (yT - .1 + cintura + .08) / 2, Z_CAB - .03], []));
  for (const s of [1, -1]) for (const p of [vA, vB]) { const g = new THREE.ShapeGeometry(new THREE.Shape(p.getPoints())); g.rotateY(-Math.PI / 2); g.translate(s * (X_G - .02), 0, 0); cV.add('vidrio', prep(g)); }

  /* ── bed: piso, pared delantera, compuerta, tapa, parachoques ── */
  const anchoT = 2 * X_L - .1;
  cBe.add('plastico', caja(anchoT, .05, DIM.tolva, [0, .86, Z_R + .06 + DIM.tolva / 2], [], .01), caja(anchoT + .06, .04, DIM.tolva + .02, [0, cintura + .015, Z_R + .06 + DIM.tolva / 2], [], .015));
  cBe.add('pintura', caja(anchoT, cintura - .86, .05, [0, (cintura + .86) / 2, Z_TOLVA], [], .01), caja(2 * X_L - .02, cintura - umbral - .14, .07, [0, (cintura + umbral + .14) / 2, Z_R + .095], [], .025));
  cBe.add('brillo', caja(1.1, .02, .02, [0, cintura - .12, Z_R + .055], [], .005));
  cBe.add('plastico', caja(2 * X_L + .04, .26, .3, [0, umbral - .02, Z_R + .15], [], .05), caja(.3, .06, .04, [0, umbral + .1, Z_R + .01], [], .01));
  for (const x of [-.6, .6]) cBe.add('cromo', cil(.045, .045, .2, 14, [x, umbral - .17, Z_R + .12], [Math.PI / 2, 0, 0])); // escapes

  /* ── chassis: largueros, ejes, diferenciales, tanque, motor, piso ── */
  for (const s of [1, -1]) cCh.add('plastico', caja(.1, .2, DIM.largo - 1.1, [s * .52, R + .08, (Z_F + Z_R) / 2], [], .02));
  for (const z of [Z_EJE, -Z_EJE]) cCh.add('plastico', cil(.06, .06, 2 * X_W - .3, 10, [0, R, z], [0, 0, Math.PI / 2]), cil(.15, .15, .22, 14, [0, DIM.libre + .15, z], [0, 0, Math.PI / 2]));
  cCh.add('plastico', caja(.7, .3, 1.0, [0, R + .1, -.6], [], .04), caja(.8, .5, 1.3, [0, capo - .45, Z_EJE], [], .05));      // tanque y motor (angosto: deja girar las ruedas)
  cCh.add('plastico', caja(2 * X_L - .1, .04, Z_COWL - Z_CAB, [0, umbral + .02, (Z_COWL + Z_CAB) / 2], [], .01));          // piso de la cabina

  /* ── lights: faros en C, ámbar sobre la parrilla, neblineros, calaveras en C ── */
  for (const s of [1, -1]) {
    const xc = s * (X_L - .25), yc = capo - .2;
    cL.add('brillo', caja(.44, .22, .08, [xc, yc, Z_F - .16], [], .03));
    cL.add('blanco', caja(.16, .08, .03, [xc - s * .04, yc, Z_F - .11], [], .01),
      caja(.4, .025, .03, [xc, yc + .085, Z_F - .11], [], .008), caja(.025, .17, .03, [xc + s * .19, yc, Z_F - .11], [], .008), caja(.18, .025, .03, [xc + s * .1, yc - .085, Z_F - .11], [], .008),
      caja(.12, .06, .03, [s * .72, umbral + .02, Z_F - .01], [], .01));
    const xt = s * (X_L - .02), yt = cintura - .27;
    cL.add('rojo', caja(.07, .44, .05, [xt, yt, Z_R + .045], [], .012), caja(.2, .06, .05, [xt - s * .09, yt + .19, Z_R + .045], [], .012), caja(.2, .06, .05, [xt - s * .09, yt - .19, Z_R + .045], [], .012));
  }
  for (const x of [-.22, 0, .22]) cL.add('ambar', caja(.1, .04, .04, [x, capo - .085, Z_F - .1], [], .01));
  cL.add('rojo', caja(.5, .03, .03, [0, alto - .015, Z_CAB - .02], [], .008)); // tercera luz de freno

  /* ── interior: tablero, volante de 3 radios, asientos, consola, pantalla y velocímetro ── */
  const xC = DIM.chofer, zAs = -.3;
  cI.add('interior', caja(2 * X_G - .06, .3, .5, [0, 1.15, Z_COWL - .22], [], .04), caja(2 * X_G - .06, .08, .55, [0, 1.31, Z_COWL - .2], [-.1, 0, 0], .03),
    caja(.6, .06, .16, [xC, 1.36, Z_COWL - .38], [-.25, 0, 0], .025),                                   // visera de los relojes
    caja(.32, .4, .4, [0, .9, Z_COWL - .55], [], .04), caja(.3, .26, 1.0, [0, .82, -.35], [], .04),        // consola central
    tubo([xC, DIM.volante - .05, .38], [xC, 1.1, Z_COWL - .42], .03),
    caja(2 * X_L - .1, .5, .05, [0, umbral + .3, Z_COWL - .02], [], .01), caja(2 * X_L - .1, .04, .5, [0, umbral + .04, Z_COWL + .2], [], .01)); // tabique y piso de los pies                                    // columna
  for (const s of [1, -1]) cI.add('interior', caja(.06, cintura - umbral - .05, Z_COWL - Z_CAB - .1, [s * (X_L - .07), (cintura + umbral) / 2, (Z_COWL + Z_CAB) / 2], [], .02),
    caja(.1, .05, .7, [s * (X_L - .12), cintura - .2, .25], [], .02));
  cI.add('techoInt', caja(2 * X_G - .06, .02, Z_TECHO - Z_CAB - .05, [0, alto - .075, (Z_TECHO + Z_CAB) / 2], [], .008));
  for (const x of [xC, -xC]) { cI.add('tela', caja(.52, .13, .55, [x, DIM.asiento - .065, zAs], [], .05), caja(.52, .66, .13, [x, DIM.asiento + .3, zAs - .33], [-.16, 0, 0], .05), caja(.28, .17, .1, [x, DIM.asiento + .72, zAs - .42], [-.1, 0, 0], .04));
    cI.add('costura', caja(.012, .55, .015, [x - .2, DIM.asiento + .3, zAs - .26], [-.16, 0, 0], .004), caja(.012, .55, .015, [x + .2, DIM.asiento + .3, zAs - .26], [-.16, 0, 0], .004)); }
  cI.add('tela', caja(2 * X_G - .2, .13, .5, [0, DIM.asiento - .065, Z_CAB + .4], [], .05), caja(2 * X_G - .2, .6, .12, [0, DIM.asiento + .28, Z_CAB + .1], [-.12, 0, 0], .05));

  cB.mallas(body); cC.mallas(cabin); cBe.mallas(bed); cCh.mallas(chassis); cL.mallas(lights, false); cI.mallas(interior, false); cV.mallas(glass, false); cE.mallas(espejos);
  glass.children.forEach(m => m.renderOrder = 3);
  // insignias (texto propio, no marcas reales)
  const insig = (txt, color, w, h, pos, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: letrero(txt, 1024, 128, color, '900 92px Arial, sans-serif'), transparent: true, depthWrite: false })); m.position.set(...pos); m.rotation.y = ry; lights.add(m); };
  insig('L I M P H O R I A', '#c3c7cd', 1.3, .16, [0, capo - .4, Z_F - .074], 0);
  insig('L I M P H O R I A', '#3b3e44', 1.0, .12, [0, cintura - .22, Z_R + .056], Math.PI);
  // velocímetro (canvas) y pantalla
  const cvI = document.createElement('canvas'); cvI.width = 256; cvI.height = 96; const txI = new THREE.CanvasTexture(cvI); txI.colorSpace = THREE.SRGBColorSpace;
  const velo = kmh => { const g = cvI.getContext('2d'); g.fillStyle = '#05090d'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#1c5f86'; g.lineWidth = 3; for (const cx of [46, 210]) { g.beginPath(); g.arc(cx, 48, 34, Math.PI * .75, Math.PI * 2.25); g.stroke(); }
    g.strokeStyle = '#ff7a2a'; g.lineWidth = 4; const a = Math.PI * .75 + Math.min(1, kmh / 160) * Math.PI * 1.5; g.beginPath(); g.moveTo(46, 48); g.lineTo(46 + Math.cos(a) * 28, 48 + Math.sin(a) * 28); g.stroke();
    g.fillStyle = '#8fdcff'; g.font = '700 38px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kmh, 128, 44); g.font = '600 14px Arial, sans-serif'; g.fillStyle = '#4f8fb0'; g.fillText('km/h', 128, 74); txI.needsUpdate = true; };
  velo(0);
  const inst = new THREE.Mesh(new THREE.PlaneGeometry(.46, .17), new THREE.MeshBasicMaterial({ map: txI })); inst.position.set(xC, 1.25, Z_COWL - .475); inst.rotation.order = 'YXZ'; inst.rotation.set(-.12, Math.PI, 0); interior.add(inst);
  const pant = new THREE.Mesh(new THREE.PlaneGeometry(.3, .2), M.pantalla); pant.position.set(0, 1.18, Z_COWL - .476); pant.rotation.y = Math.PI; interior.add(pant);
  // volante de tres radios a DIM.volante, mirando al chofer
  const timon = new THREE.Group(); timon.name = 'volante'; timon.position.set(xC, DIM.volante, .36); timon.rotation.x = -1.13; interior.add(timon);
  const giroT = new THREE.Group(); timon.add(giroT);
  giroT.add(new THREE.Mesh(mergeGeometries([prep(new THREE.TorusGeometry(.19, .026, 8, 28), [0, 0, 0], [Math.PI / 2, 0, 0]), cil(.06, .07, .05, 14, [0, 0, 0]),
    caja(.3, .025, .045, [0, 0, 0], [], .01), caja(.045, .025, .19, [0, 0, -.09], [], .01)]), M.interior));
  const manos = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(.042, 8, 6), M.piel); m.scale.set(1, .8, 1.4); m.position.set(s * .19, .02, .02); m.visible = false; giroT.add(m); return m; });

  /* ── wheels: cada una con pivote en el eje (dirección) y su propio giro ── */
  const wheels = grupo('wheels'); raiz.add(wheels); const ruedas = [];
  for (const [n, x, z] of [['FL', X_W, Z_EJE], ['FR', -X_W, Z_EJE], ['RL', X_W, -Z_EJE], ['RR', -X_W, -Z_EJE]]) {
    const piv = grupo(n); piv.position.set(x, R, z); const { cara, giro } = rueda(Math.sign(x)); piv.add(cara); wheels.add(piv);
    ruedas.push({ piv, l: giro, adelante: z > 0, x, z }); }

  // datos para el juego (física, cámara, choques), todos derivados de DIM
  const D = { R, X_W, Z_EJE, Z_F, Z_R, medioAncho: DIM.ancho / 2, medioLargo: DIM.largo / 2, centroZ: (Z_F + Z_R) / 2, ejes: DIM.ejes, via: 2 * X_W,
    ojo: [xC, DIM.ojo, zAs + .02], asiento: [xC, DIM.asiento, zAs], salida: DIM.ancho / 2 + .75 };
  raiz.userData = { cuerpo, ruedas, giroT, manos, velo, M: DATOS_RAPTOR, radio: R, D, espejos };
  return raiz;
}

// motor V6 biturbo sintetizado: grave y redondo, con silbido de turbo al acelerar
export function motorRaptor(ac, destino) {
  const o1 = ac.createOscillator(), o2 = ac.createOscillator(), fil = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), sat = ac.createWaveShaper();
  o1.type = 'sawtooth'; o2.type = 'triangle'; const cv = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(x * 3); } sat.curve = cv;
  fil.type = 'lowpass'; fil.Q.value = 2; g.gain.value = 0; lfo.type = 'sine'; lg.gain.value = .3; am.gain.value = .7; lfo.connect(lg).connect(am.gain);
  const g2 = ac.createGain(); g2.gain.value = .6; o1.connect(sat); o2.connect(g2).connect(sat); sat.connect(fil).connect(am).connect(g).connect(destino);
  const tur = ac.createOscillator(), tf = ac.createBiquadFilter(), tg = ac.createGain(); tur.type = 'sine'; tf.type = 'bandpass'; tf.Q.value = 8; tg.gain.value = 0; tur.connect(tf).connect(tg).connect(destino);
  for (const o of [o1, o2, lfo, tur]) o.start(); let vivo = true;
  return {
    poner(rpm, acel, vol) { if (!vivo) return; const t = ac.currentTime, f = 22 + rpm * 70;
      o1.frequency.setTargetAtTime(f * 2, t, .06); o2.frequency.setTargetAtTime(f, t, .06); lfo.frequency.setTargetAtTime(f / 2, t, .06);
      fil.frequency.setTargetAtTime(280 + rpm * 900 + acel * 500, t, .08); g.gain.setTargetAtTime(vol * (.09 + acel * .08), t, .1);
      tur.frequency.setTargetAtTime(2200 + rpm * 3800, t, .2); tf.frequency.setTargetAtTime(2200 + rpm * 3800, t, .2); tg.gain.setTargetAtTime(vol * acel * rpm * .012, t, .25); },
    parar() { if (!vivo) return; vivo = false; const t = ac.currentTime; g.gain.setTargetAtTime(0, t, .2); tg.gain.setTargetAtTime(0, t, .2); setTimeout(() => { for (const o of [o1, o2, lfo, tur]) try { o.stop(); } catch {} g.disconnect(); tg.disconnect(); }, 1000); },
  };
}
