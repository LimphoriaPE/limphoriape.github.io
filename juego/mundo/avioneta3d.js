// Avioneta de Limphoria: monomotor rojo de ala baja, alas largas con franja clara, cabina de burbuja, ruedas fijas con carenado y patín de cola.
// Diseño propio. Todo se arma con secciones (como las costillas de un avión de verdad) y se funde en muy pocas piezas para que vuele ligero en celulares.
// Ejes: +z la nariz, +y arriba, +x el ala izquierda. El origen está en el suelo, bajo las ruedas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { material } from '../graficos/pbr.js';

export const MEDIA_ALA = 6.05, INCLINA = .115, EJE_RUEDAS = 1.25; // media envergadura · cuánto se sienta sobre la cola (radianes) · dónde pisan las ruedas
const ROJO = '#a5060e', ROJO_OSC = '#8d0d14', CREMA = '#f3ead6', NEGRO = '#17171a', ORO = '#d9b46a', GRIS = '#8b8e92', VERDE = '#6f9a2c', L = 1024;
const lerp = (a, b, t) => a + (b - a) * t;

/* ── pintura: un solo lienzo para todo el avión ── */
const MUESTRAS = [ROJO, CREMA, NEGRO, ORO, GRIS, VERDE, ROJO_OSC], Z0 = -5.9, Z1 = 3.65, pz = z => (z - Z0) / (Z1 - Z0) * L;
let TEX = null;
function pintar() {
  if (TEX) return TEX; const c = document.createElement('canvas'); c.width = c.height = L; const g = c.getContext('2d');
  g.fillStyle = ROJO; g.fillRect(0, 0, L, L);
  // fuselaje: 0–480 px alrededor (0 = panza, 120 = costado izquierdo, 240 = lomo, 360 = costado derecho)
  g.fillStyle = NEGRO; g.beginPath(); g.moveTo(pz(-1.2), 231); g.lineTo(pz(-5.6), 236); g.lineTo(pz(-5.6), 244); g.lineTo(pz(-1.2), 249); g.fill(); // línea oscura del lomo
  g.beginPath(); g.roundRect(pz(-1.0), 188, pz(1.3) - pz(-1.0), 104, 26); g.fill(); // hueco de la cabina
  for (const s of [-1, 1]) { const y = 240 + s * 112; // franja crema con filo dorado, de la nariz a la cola
    g.fillStyle = CREMA; g.beginPath(); g.moveTo(pz(3.0), y + s * 2); g.lineTo(pz(3.0), y + s * 24); g.lineTo(pz(-5.5), y - s * 8); g.lineTo(pz(-5.5), y - s * 12); g.fill();
    g.strokeStyle = ORO; g.lineWidth = 3; g.beginPath(); g.moveTo(pz(3.0), y + s * 30); g.lineTo(pz(-5.5), y - s * 4); g.stroke();
    g.save(); g.translate(pz(-2.75), 240 + s * 74); if (s < 0) g.rotate(Math.PI); g.fillStyle = CREMA; g.font = '700 34px Overlock, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LIMPHORIA', 0, 0); g.restore(); }
  g.fillStyle = 'rgba(40,0,4,.45)'; for (const z of [2.2, 1.55, -1.6, -3.6]) g.fillRect(pz(z), 0, 2, 480);
  g.fillStyle = CREMA; g.fillRect(pz(3.17), 0, pz(3.34) - pz(3.17), 480);
  // ala: de la raíz (izquierda) a la punta (derecha); 500–740 por encima, 760–920 por debajo
  for (const [y0, y1] of [[494, 744], [756, 924]]) { const h = y1 - y0;
    g.fillStyle = CREMA; g.beginPath(); g.moveTo(L * .815, y0); g.lineTo(L * .885, y0); g.lineTo(L * .875, y1); g.lineTo(L * .805, y1); g.fill();
    g.fillStyle = 'rgba(40,0,4,.5)'; g.fillRect(L * .1, y0 + h * .74, L * .85, 3); for (const x of [.1, .47, .95]) g.fillRect(L * x, y0 + h * .74, 3, h * .26);
    g.fillStyle = 'rgba(40,0,4,.14)'; for (let x = .07; x < .98; x += .085) g.fillRect(L * x, y0, 3, h); }
  g.fillStyle = NEGRO; g.fillRect(0, 494, L * .035, 250); // pisadera junto a la cabina
  MUESTRAS.forEach((k, i) => { g.fillStyle = k; g.fillRect(i * 128, 936, 128, 88); });
  TEX = new THREE.CanvasTexture(c); TEX.colorSpace = THREE.SRGBColorSpace; TEX.anisotropy = 4; return TEX;
}
/** las letras se pintan de nuevo cuando la tipografía ya cargó */
export function repintar() { if (!TEX) return; const viejo = TEX; TEX = null; const n = pintar(); viejo.image = n.image; viejo.needsUpdate = true; n.dispose(); TEX = viejo; }
const uvM = i => [(i * 128 + 64) / L, 1 - 980 / L];
const muestra = (geo, i) => { const a = geo.attributes.uv, [u, v] = uvM(i); for (let k = 0; k < a.count; k++) a.setXY(k, u, v); return geo; };

/* ── une secciones cerradas (anillos de [x, y, z, u, v]) en una piel ── */
function piel(anillos, dobla = .35) {
  const n = anillos[0].length, P = [], U = [], I = [];
  for (const a of anillos) for (const [x, y, z, u, v] of a) { P.push(x, y, z); U.push(u, 1 - v); }
  for (let r = 0; r < anillos.length - 1; r++) for (let k = 0; k < n - 1; k++) { const a = r * n + k, b = a + 1, c = a + n, d = c + 1; I.push(a, b, c, b, d, c); }
  for (const r of [0, anillos.length - 1]) { const b = P.length / 3, m = [0, 0, 0]; for (const p of anillos[r]) for (let q = 0; q < 3; q++) m[q] += p[q] / n; // tapas
    P.push(...m); U.push(anillos[r][0][3], 1 - anillos[r][0][4]); for (const p of anillos[r]) { P.push(p[0], p[1], p[2]); U.push(p[3], 1 - p[4]); } for (let k = 0; k < n - 1; k++) r ? I.push(b, b + 1 + k, b + 2 + k) : I.push(b, b + 2 + k, b + 1 + k); }
  let vol = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); }
  if (vol < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; // siempre con la cara hacia afuera
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal, M = N.array.slice(), en = new Map(); for (let i = 0; i < N.count; i++) { const k = P.slice(i * 3, i * 3 + 3).map(v => Math.round(v * 2000)).join(); (en.get(k) || en.set(k, []).get(k)).push(i); }
  for (const l of en.values()) if (l.length > 1) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) if (M[i * 3] * M[j * 3] + M[i * 3 + 1] * M[j * 3 + 1] + M[i * 3 + 2] * M[j * 3 + 2] > dobla) { x += M[j * 3]; y += M[j * 3 + 1]; z += M[j * 3 + 2]; } const h = Math.hypot(x, y, z) || 1; N.setXYZ(i, x / h, y / h, z / h); } // sin costura en las uniones
  return g;
}
/** ala, timón o carenado: perfil de avión entre secciones { c: centro del borde de ataque, k: cuerda, e: espesor, t: 0 raíz – 1 punta } */
function perfil(secs, lado, vertical, uv, np = 8) {
  const X = [1, .9, .74, .52, .32, .16, .06, .015, 0].slice(-np - 1), esp = x => 5 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4);
  return piel(secs.map(({ c, k, e, t }) => [...X.map(x => [x, 1]), ...[...X].reverse().map(x => [x, -1])].map(([x, s]) => { const h = s * esp(x) * e * k * (s < 0 ? .75 : 1) , z = c[2] - x * k; return [vertical ? c[0] + h : c[0] * lado, vertical ? c[1] : c[1] + h, z, ...uv(t, x, s)]; })), .2);
}
const uvAla = (t, x, s) => [.004 + t * .992, (s > 0 ? 500 + x * 238 : 762 + x * 156) / L];
const uvCola = (t, x, s) => [.12 + t * .66, (s > 0 ? 500 + x * 238 : 762 + x * 156) / L];
const uvRojo = () => [uvM(0)[0], 980 / L];

/* ── formas (se calculan una vez) ── */
let GEO = null;
function formas(fino) {
  if (GEO) return GEO;
  const piezas = [], cil = (r1, r2, a, b, i, seg = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r2, r1, A.distanceTo(B), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); const m = A.add(B).multiplyScalar(.5); return muestra(g.translate(m.x, m.y, m.z), i); };
  const bola = (r, esc, p, i, a = 14, b = 10) => muestra(new THREE.SphereGeometry(r, a, b).scale(...esc).translate(...p), i);
  // fuselaje: [z, medio ancho, panza, lomo]
  const E = [[-5.75, .07, 1.62, 1.92], [-5.1, .15, 1.5, 2.0], [-4.1, .29, 1.32, 2.1], [-3, .43, 1.14, 2.2], [-1.9, .56, 1.0, 2.29], [-1, .64, .93, 2.33], [0, .68, .9, 2.35], [1, .69, .9, 2.35], [1.8, .68, .92, 2.3], [2.4, .66, .96, 2.23], [2.9, .63, 1.02, 2.15], [3.27, .57, 1.1, 2.07], [3.45, .46, 1.22, 1.96]], seg = fino ? 28 : 20;
  piezas.push(piel(E.map(([z, w, y0, y1]) => Array.from({ length: seg + 1 }, (_, k) => { const a = k / seg * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), q = v => Math.sign(v) * Math.pow(Math.abs(v), .82); return [q(s) * w, (y0 + y1) / 2 + q(c) * (y1 - y0) / 2, z, (z - Z0) / (Z1 - Z0), k / seg * 480 / L]; }))));
  for (const s of [-1, 1]) {
    piezas.push(perfil([[.3, 0], [2.2, .34], [4.2, .7], [5.7, .955], [5.95, .985], [6.05, 1]].map(([x, t], i) => ({ c: [x, 1.2 + x * .045, 1.28 - x * .03 - (i > 3 ? (i - 3) * .07 : 0)], k: lerp(1.52, 1.18, x / 6) - (i > 3 ? (i - 3) * .17 : 0), e: i > 4 ? .07 : .15, t })), s, false, uvAla));
    piezas.push(perfil([[0, 0], [1.2, .5], [2.35, .95], [2.5, 1]].map(([x, t], i) => ({ c: [x, 1.86 + x * .012, -4.45 - x * .06 - (i > 2 ? .08 : 0)], k: lerp(1.22, .98, x / 2.5) - (i > 2 ? .2 : 0), e: i > 2 ? .06 : .1, t })), s, false, uvCola, 6));
    // tren fijo: pata fina en diagonal, tornapunta, carenado de gota y rueda
    const x = 1.5 * s, z = EJE_RUEDAS; piezas.push(cil(.085, .055, [.5 * s, 1.08, z - .15], [x - .06 * s, .5, z], 0), cil(.03, .03, [.45 * s, 1.0, z - .95], [x - .1 * s, .46, z - .12], 0, 6));
    piezas.push(bola(.3, [.52, .92, 1], [x, .42, z + .06], 0), muestra(new THREE.ConeGeometry(.27, .95, 12).scale(.55, 1, .95).rotateX(-Math.PI / 2).translate(x, .45, z - .62), 0), muestra(new THREE.CylinderGeometry(.27, .27, .16, 16).rotateZ(Math.PI / 2).translate(x, .27, z + .04), 2));
    piezas.push(muestra(new THREE.BoxGeometry(.3, .2, .05).translate(.27 * s, 1.72, 3.44), 2)); // tomas de aire
    piezas.push(cil(.045, .05, [.33 * s, 1.0, 2.6], [.4 * s, .88, 2.3], 4)); // escapes
  }
  piezas.push(perfil([[1.9, .1], [2.5, .35], [3.2, .8], [3.42, .97], [3.5, 1]].map(([y, t], i) => ({ c: [0, y, -4.25 - (y - 1.9) * .52 - (i > 2 ? (i - 2) * .07 : 0)], k: lerp(1.62, .82, (y - 1.9) / 1.6) - (i > 2 ? (i - 2) * .12 : 0), e: i > 3 ? .05 : .09, t })), 1, true, uvAla, 6)); // deriva y timón
  // patín de cola: pata fina y ruedita, como en la foto
  piezas.push(cil(.05, .03, [0, 1.58, -5.45], [0, 1.02, -5.95], 2, 6), muestra(new THREE.CylinderGeometry(.13, .13, .08, 12).rotateZ(Math.PI / 2).translate(0, .955, -6.0), 2));
  // cabina: tablero, respaldo y marcos
  piezas.push(muestra(new THREE.SphereGeometry(.44, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .3, .8).translate(0, 2.3, 1.25), 2), muestra(new THREE.BoxGeometry(.4, .5, .12).translate(0, 2.42, -.44), 2));
  const V = [[1.66, .42, 2.31], [1.2, .52, 2.72], [.5, .55, 3.0], [-.2, .53, 3.0], [-.85, .44, 2.74], [-1.55, .2, 2.36]], arco = ([z, w, h], n = 12) => Array.from({ length: n + 1 }, (_, k) => { const a = k / n * Math.PI; return new THREE.Vector3(Math.cos(a) * w, 2.24 + Math.sin(a) * (h - 2.24), z); });
  for (const i of [1, 3]) piezas.push(muestra(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arco(V[i], 8)), 20, .02, 6), 6));
  const vidrio = piel(V.map(v => [...arco(v, 12).map(p => [p.x, p.y, p.z, 0, 0]), [v[1], 2.24, v[0], 0, 0]]));
  // piloto: el duende de Limphoria con casco claro, lentes y bufanda dorada
  const piloto = mergeGeometries([bola(.31, [1, .95, .7], [0, 2.18, -.32], 2), bola(.17, [.95, 1.05, 1], [0, 2.63, -.28], 5), muestra(new THREE.SphereGeometry(.205, 16, 8, 0, Math.PI * 2, 0, 1.75).translate(0, 2.655, -.31), 1), muestra(new THREE.BoxGeometry(.26, .08, .08).translate(0, 2.63, -.12), 2), muestra(new THREE.TorusGeometry(.13, .055, 6, 12).rotateX(Math.PI / 2).translate(0, 2.44, -.28), 3)]);
  piloto.translate(0, .02, .3);
  const pala = s => perfil([[.12, .13], [.5, .2], [.95, .17], [1.18, .08]].map(([y, k]) => ({ c: [0, y, k / 2], k, e: .16, t: 0 })), 1, true, () => [uvM(2)[0], 980 / L], 4).rotateY(1.15).rotateZ(s);
  const helice = mergeGeometries([pala(0), pala(Math.PI), muestra(new THREE.SphereGeometry(.27, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2.1, 1).rotateX(Math.PI / 2), 3), muestra(new THREE.CylinderGeometry(.27, .27, .08, 16).rotateX(Math.PI / 2).translate(0, 0, -.04), 3)]);
  const luz = (x, r, g, b) => { const l = new THREE.SphereGeometry(.05, 8, 6).translate(x, 1.48, .72), c = new Float32Array(l.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) c.set([r, g, b], i); l.setAttribute('color', new THREE.BufferAttribute(c, 3)); return l; };
  return GEO = { cuerpo: mergeGeometries(piezas), vidrio, piloto, helice, luces: mergeGeometries([luz(MEDIA_ALA, 1, .04, .02), luz(-MEDIA_ALA, .02, 1, .12)]) };
}

/* ── materiales compartidos ── */
let MAT = null;
const materiales = () => { if (MAT) return MAT; const op = { simple: 'MeshPhongMaterial', borde: true }, map = pintar(); return MAT = {
  pintura: material({ map, shininess: 60, specular: 0x3a2626 }, { roughness: .42, metalness: 0, envMapIntensity: .28 }, op),
  vidrio: material({ color: 0x9fb6c4, shininess: 140, specular: 0xaaaaaa, transparent: true, opacity: .16, depthWrite: false }, { roughness: .1, metalness: 0, envMapIntensity: .8 }, op),
  luces: new THREE.MeshBasicMaterial({ vertexColors: true }) }; };

/** Arma una avioneta. Devuelve { g, cuerpo, helice, disco, piloto, cristal }. */
export function crearAvioneta({ fino = true, sombra = true } = {}) {
  const F = formas(fino), M = materiales(), g = new THREE.Group(), cuerpo = new THREE.Group(); // el cuerpo se inclina solo a la vista (sentado en la cola); el manejo usa el grupo de afuera
  const m = (geo, mt, s = sombra) => { const o = new THREE.Mesh(geo, mt); o.castShadow = s; return o; };
  const piloto = m(F.piloto, M.pintura), cristal = m(F.vidrio, M.vidrio, false), helice = new THREE.Group(), disco = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  helice.add(m(F.helice, M.pintura), disco); helice.position.set(0, 1.6, 3.5); cristal.renderOrder = 1; cuerpo.position.z = EJE_RUEDAS;
  const dentro = new THREE.Group(); dentro.position.z = -EJE_RUEDAS; dentro.add(m(F.cuerpo, M.pintura), piloto, cristal, helice, m(F.luces, M.luces, false)); cuerpo.add(dentro); g.add(cuerpo);
  return { g, cuerpo, helice, disco, piloto, cristal };
}
