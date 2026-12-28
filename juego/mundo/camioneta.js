// Camioneta pickup de doble cabina estilo Raptor: carrocería gris con guardafangos negros anchos, parrilla negra con
// las luces ámbar encima, llantas todo terreno y una cabina hueca con interior (tablero, timón, asientos, consola)
// para verla desde adentro en primera persona. Origen en el suelo entre los ejes; +z adelante; el chofer va a la izquierda (+x).
import * as THREE from 'three';
import { material as matPBR } from '../graficos/pbr.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
function pieza(geo, color, [x, y, z], [rx = 0, ry = 0, rz = 0] = []) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.normal) g.deleteAttribute('normal');
  m4.compose(v3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), uno); g.applyMatrix4(m4);
  col.set(color); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (r1, r2, h, s = 10) => new THREE.CylinderGeometry(r1, r2, h, s);
const mats = {};
const matV = () => mats.v ??= matPBR({ vertexColors: true, flatShading: true, shininess: 90, specular: 0x6a7078 }, { roughness: .22, metalness: .35, envMapIntensity: 1.2 }, { simple: 'MeshPhongMaterial', borde: true }); // negro brillante
const matInt = () => mats.i ??= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, emissive: 0x15161a });
const fundir = (partes, m = matV()) => { const g = mergeGeometries(partes); g.computeVertexNormals(); const me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; return me; };
// placa con texto (canvas)
const tex = {};
function letrero(txt, w, h, fondo, letra, fuente) { return tex[txt + fondo] ??= (() => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, w, h); } g.fillStyle = letra; g.font = fuente; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })(); }

const GRIS = 0x16171a, GRIS_O = 0x24262a, NEGRO = 0x1b1c1e, PLAST = 0x2a2b2d, AMBAR = 0xffb020;

function llanta() {
  const p = [pieza(new THREE.TorusGeometry(.38, .17, 8, 22), 0x161616, [0, 0, 0], [0, Math.PI / 2, 0]),
    pieza(C(.3, .3, .34, 16), 0x252628, [0, 0, 0], [0, 0, Math.PI / 2]),                      // aro negro (beadlock)
    pieza(C(.33, .33, .06, 16), 0x3a3b3d, [.17, 0, 0], [0, 0, Math.PI / 2]),
    pieza(C(.09, .09, .1, 8), 0x9a9a9a, [.2, 0, 0], [0, 0, Math.PI / 2])];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.push(pieza(B(.05, .26, .07), 0x2f3032, [.19, Math.sin(a) * .15, Math.cos(a) * .15], [a, 0, 0])); } // rayos
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; p.push(pieza(B(.36, .07, .1), 0x111111, [0, Math.sin(a) * .54, Math.cos(a) * .54], [a, 0, 0])); } // tacos
  return fundir(p);
}

export const DATOS_RAPTOR = { nombre: 'Cóndor 4×4', vmax: 38, cuerpo: GRIS };

export function crearRaptor() {
  const raiz = new THREE.Group(); raiz.rotation.order = 'YXZ';
  const cuerpo = new THREE.Group(); raiz.add(cuerpo); // la carrocería se mece sobre la suspensión
  const ext = [];
  // chasis, estribos y parachoques
  ext.push(pieza(B(2.0, .32, 6.0), NEGRO, [0, .86, 0]),
    pieza(B(2.36, .2, 2.2), NEGRO, [0, 1.06, 0]),                                 // estribos bajo las puertas
    pieza(B(2.3, .42, .35), NEGRO, [0, 1.05, 3.28]), pieza(B(1.5, .14, .3), 0x3a3a3a, [0, .82, 3.3]), // parachoques adelante y cubrecárter
    pieza(B(2.3, .36, .3), NEGRO, [0, 1.05, -3.22]));
  // lados bajos de la carrocería (puertas, caja) con piso interior
  for (const s of [-1, 1]) {
    ext.push(pieza(B(.1, .62, 2.1), GRIS, [s * 1.1, 1.52, 0]),                       // puertas (parte baja)
      pieza(B(.1, .62, 2.05), GRIS, [s * 1.1, 1.52, 2.05]),                           // costado del capó
      pieza(B(.1, .62, 2.05), GRIS, [s * 1.1, 1.52, -2.08]),                          // costado de la caja
      pieza(B(.02, .06, 2.0), GRIS_O, [s * 1.155, 1.72, 0]),                          // línea de cintura
      pieza(B(.18, .6, 1.6), NEGRO, [s * 1.19, 1.38, 2.05]), pieza(B(.18, .6, 1.6), NEGRO, [s * 1.19, 1.38, -2.05]), // guardafangos anchos negros
      pieza(B(.05, .05, .3), PLAST, [s * 1.12, 1.6, .55]), pieza(B(.04, .05, .25), PLAST, [s * 1.12, 1.6, -.45]),    // manijas
      pieza(B(.25, .18, .08), NEGRO, [s * 1.28, 2.02, .98], [0, s * .3, 0]));        // espejos
  }
  ext.push(pieza(B(2.2, .5, .1), GRIS, [0, 1.5, -3.07]),                            // compuerta trasera
    pieza(B(2.2, .48, 2.05), GRIS, [0, 1.52, 2.05]),
    pieza(B(2.22, .1, 2.0), GRIS, [0, 1.8, 2.07], [.06, 0, 0]),                     // capó
    pieza(B(.9, .05, 1.2), GRIS_O, [0, 1.86, 2.0], [.06, 0, 0]),                     // abultamiento del capó
    pieza(B(.5, .04, .25), NEGRO, [.5, 1.86, 2.5], [.06, 0, 0]), pieza(B(.5, .04, .25), NEGRO, [-.5, 1.86, 2.5], [.06, 0, 0]), // tomas de aire
    pieza(B(2.2, .62, .12), NEGRO, [0, 1.52, 3.1]),                                  // parrilla
    pieza(B(2.0, .08, .14), 0x2c2c2c, [0, 1.36, 3.12]),
    pieza(B(2.2, .1, 2.05), NEGRO, [0, 1.25, -2.08]),                                // piso de la caja
    pieza(B(2.2, .55, .1), GRIS, [0, 1.5, -1.05]));                                  // pared delantera de la caja
  for (const s of [-1, 1]) ext.push(pieza(B(.1, .06, 2.05), NEGRO, [s * 1.1, 1.85, -2.08]));    // bordes de la caja
  ext.push(pieza(B(.05, .6, .05), NEGRO, [0, 2.15, -1.0]));
  // cabina: techo, pilares, piso, tablero y paneles (hueca para verla por dentro)
  const cab = [];
  cab.push(pieza(B(2.1, .08, 1.95), GRIS, [0, 2.6, -.05]),                         // techo
    pieza(B(2.0, .03, 1.9), 0x9a9c9e, [0, 2.555, -.05]),                            // forro del techo (claro)
    pieza(B(2.1, .9, .08), GRIS, [0, 1.6, -1.02]),                                    // pared trasera baja
    pieza(B(2.1, .12, .08), GRIS, [0, 2.53, -1.02]),
    pieza(B(2.0, .06, 2.1), 0x34322f, [0, 1.25, 0]),                                  // piso con alfombra
    pieza(B(2.1, .1, .1), GRIS, [0, 1.86, 1.0]),                                      // base del parabrisas
  );
  for (const s of [-1, 1]) {
    cab.push(tuboP([s * 1.06, 1.86, 1.0], [s * 1.02, 2.6, .28], .045, GRIS),       // pilar A
      pieza(B(.09, .78, .14), GRIS, [s * 1.06, 2.2, -.06]),                           // pilar B
      pieza(B(.09, .78, .2), GRIS, [s * 1.06, 2.2, -.96]),                            // pilar C
      pieza(B(.06, .1, 2.0), GRIS, [s * 1.07, 2.56, -.05]),                           // canaleta del techo
      pieza(B(.06, .55, 2.0), 0x55575b, [s * 1.03, 1.52, 0]),                        // panel interior de puerta
      pieza(B(.08, .06, 1.7), 0x6b5a48, [s * 1.0, 1.82, .05]));                       // apoyabrazos
  }
  // tablero
  cab.push(pieza(B(2.0, .3, .55), 0x45474b, [0, 1.7, .78]), pieza(B(2.0, .1, .5), 0x2e3033, [0, 1.87, .74], [-.15, 0, 0]), pieza(B(1.9, .015, .02), 0xc0392b, [0, 1.84, .52]),
    pieza(B(.62, .04, .12), 0x26282b, [.5, 2.0, .66]),                                // visera de los relojes
    pieza(B(.34, .4, .35), 0x262628, [0, 1.42, .45]),                                 // consola baja
    pieza(B(.26, .22, 1.0), 0x262628, [0, 1.42, -.15]),                               // consola central
    pieza(C(.035, .035, .4, 6), 0x3a3a3a, [.5, 1.74, .6], [1.1, 0, 0]));            // columna del timón
  // asientos (chofer y copiloto adelante, banca atrás)
  for (const x of [.5, -.5]) cab.push(pieza(B(.6, .16, .6), 0x3a3b3e, [x, 1.36, -.25]), pieza(B(.6, .72, .14), 0x3a3b3e, [x, 1.78, -.6], [-.18, 0, 0]), pieza(B(.32, .16, .1), 0x3a3b3e, [x, 2.24, -.68]),
    pieza(B(.05, .5, .05), 0xc0392b, [x - .27, 1.8, -.55], [-.18, 0, 0]));            // costura roja
  cab.push(pieza(B(1.9, .16, .45), 0x3a3b3e, [0, 1.36, -.78]), pieza(B(1.9, .55, .1), 0x3a3b3e, [0, 1.72, -.95]));
  const mCab = fundir(cab, matInt()); mCab.receiveShadow = false; cuerpo.add(fundir(ext), mCab);
  // tapa de la caja (lona rígida negra)
  cuerpo.add(fundir([pieza(B(2.12, .05, 2.0), 0x0d0d0f, [0, 1.88, -2.08])]));
  // vidrios ahumados (transparentes para ver desde adentro)
  const vidrio = mats.vid ??= new THREE.MeshLambertMaterial({ color: 0x1a2630, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide });
  const vid = [];
  const pv = (w, h, x, y, z, rx = 0, ry = 0) => { const g = new THREE.PlaneGeometry(w, h); g.applyMatrix4(m4.compose(v3.set(x, y, z), q.setFromEuler(e.set(rx, ry, 0)), uno)); vid.push(g); };
  pv(2.0, .9, 0, 2.23, .65, -.9);                                                    // parabrisas inclinado
  pv(1.9, .55, 0, 2.23, -1.02);                                                      // luna trasera
  for (const s of [-1, 1]) { pv(.95, .62, s * 1.08, 2.2, .45, 0, Math.PI / 2); pv(.82, .62, s * 1.08, 2.2, -.52, 0, Math.PI / 2); }
  const vidrios = new THREE.Mesh(mergeGeometries(vid), vidrio); vidrios.renderOrder = 3; cuerpo.add(vidrios);
  // luces: faros, ámbar sobre la parrilla y calaveras
  const faroM = mats.faro ??= new THREE.MeshBasicMaterial({ color: 0xf4f6ff }), ambM = mats.amb ??= new THREE.MeshBasicMaterial({ color: AMBAR }), rojoM = mats.rojo ??= new THREE.MeshBasicMaterial({ color: 0xb01818 });
  const ledM = mats.led ??= new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), carcasa = mats.car ??= matPBR({ color: 0x0a0a0b, shininess: 120, specular: 0x888888 }, { roughness: .12, metalness: .4, envMapIntensity: 1.3 }, { simple: 'MeshPhongMaterial' });
  for (const s of [-1, 1]) {
    const caja = new THREE.Mesh(B(.5, .24, .06), carcasa); caja.position.set(s * .84, 1.68, 3.15); cuerpo.add(caja);
    const f = new THREE.Mesh(B(.26, .1, .04), faroM); f.position.set(s * .8, 1.68, 3.18); cuerpo.add(f);
    for (const [w, h, x, y] of [[.44, .03, s * .84, 1.79], [.03, .2, s * 1.07, 1.69], [.18, .03, s * .98, 1.59]]) { const l = new THREE.Mesh(B(w, h, .04), ambM); l.position.set(x, y, 3.185); cuerpo.add(l); } // «C» ámbar del faro
    const nb = new THREE.Mesh(B(.12, .07, .04), ledM); nb.position.set(s * .78, 1.12, 3.47); cuerpo.add(nb);              // neblineros
    for (const [w, h, x, y] of [[.08, .44, s * 1.08, 1.55], [.22, .07, s * .99, 1.74], [.22, .07, s * .99, 1.36]]) { const c = new THREE.Mesh(B(w, h, .05), rojoM); c.position.set(x, y, -3.13); cuerpo.add(c); } } // calaveras en «C»
  for (const x of [-.33, -.11, .11, .33]) { const a = new THREE.Mesh(B(.1, .045, .04), ambM); a.position.set(x, 1.78, 3.18); cuerpo.add(a); }
  // letras CÓNDOR en la parrilla y 4×4 en la compuerta (nombres propios: sin marcas ajenas)
  const letras = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .34), new THREE.MeshBasicMaterial({ map: letrero('C Ó N D O R', 640, 128, null, '#b9bdc3', '900 104px Arial, sans-serif'), transparent: true })); letras.position.set(0, 1.53, 3.165); cuerpo.add(letras);
  const rap = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .2), new THREE.MeshBasicMaterial({ map: letrero('4 × 4', 640, 100, null, '#4a4d53', '900 74px Arial, sans-serif'), transparent: true })); rap.position.set(0, 1.55, -3.125); rap.rotation.y = Math.PI; cuerpo.add(rap);
  // instrumentos encendidos y pantalla del centro
  const cvI = document.createElement('canvas'); cvI.width = 256; cvI.height = 96; const txI = new THREE.CanvasTexture(cvI); txI.colorSpace = THREE.SRGBColorSpace;
  const velo = kmh => { const g = cvI.getContext('2d'); g.fillStyle = '#05090d'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#1c5f86'; g.lineWidth = 3; g.beginPath(); g.arc(46, 48, 34, Math.PI * .75, Math.PI * 2.25); g.stroke(); g.beginPath(); g.arc(210, 48, 34, Math.PI * .75, Math.PI * 2.25); g.stroke();
    g.strokeStyle = '#ff7a2a'; g.lineWidth = 4; const a = Math.PI * .75 + Math.min(1, kmh / 160) * Math.PI * 1.5; g.beginPath(); g.moveTo(46, 48); g.lineTo(46 + Math.cos(a) * 28, 48 + Math.sin(a) * 28); g.stroke();
    g.fillStyle = '#8fdcff'; g.font = '700 38px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kmh, 128, 44); g.font = '600 14px Arial, sans-serif'; g.fillStyle = '#4f8fb0'; g.fillText('km/h', 128, 74); txI.needsUpdate = true; };
  velo(0);
  const inst = new THREE.Mesh(new THREE.PlaneGeometry(.5, .19), new THREE.MeshBasicMaterial({ map: txI })); inst.position.set(.5, 1.95, .62); inst.rotation.order = 'YXZ'; inst.rotation.set(-.35, Math.PI, 0); cuerpo.add(inst);
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(.32, .2), new THREE.MeshBasicMaterial({ color: 0x1d4f6e })); pantalla.position.set(0, 1.72, .495); pantalla.rotation.order = 'YXZ'; pantalla.rotation.set(0, Math.PI, 0); cuerpo.add(pantalla);
  // timón con manos (las manos se ven cuando manejas)
  const timon = new THREE.Group(); timon.position.set(.5, 1.86, .42); timon.rotation.x = -1.05; cuerpo.add(timon);
  const giroT = new THREE.Group(); timon.add(giroT);
  giroT.add(fundir([pieza(new THREE.TorusGeometry(.19, .03, 6, 20), 0x34353a, [0, 0, 0], [Math.PI / 2, 0, 0]), pieza(C(.06, .07, .05, 10), 0x202020, [0, 0, 0]),
    pieza(B(.36, .03, .04), 0x202020, [0, 0, 0]), pieza(B(.04, .03, .19), 0x202020, [0, 0, -.09]), pieza(B(.08, .012, .05), 0x3a5a8a, [0, .03, 0])]));
  const piel = new THREE.MeshLambertMaterial({ color: 0xb07a52 }), manos = [];
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), piel); m.scale.set(1, .8, 1.4); m.position.set(s * .19, .02, .02); m.visible = false; giroT.add(m); manos.push(m); }
  // ruedas: las de adelante giran con la dirección
  const ruedas = [];
  for (const [x, z] of [[1.08, 2.05], [-1.08, 2.05], [1.08, -2.05], [-1.08, -2.05]]) { const piv = new THREE.Group(); piv.position.set(x, .55, z); const l = llanta(); if (x < 0) l.rotation.y = Math.PI; piv.add(l); raiz.add(piv); ruedas.push({ piv, l, adelante: z > 0 }); }
  raiz.userData = { cuerpo, ruedas, giroT, manos, velo, M: DATOS_RAPTOR, radio: .55 };
  return raiz;
}
function tuboP(a, b, r, color) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length(), g = C(r, r, L, 6).toNonIndexed();
  q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m4.compose(A.add(Bv).multiplyScalar(.5), q, uno); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.applyMatrix4(m4); return pieza(g, color, [0, 0, 0]);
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
