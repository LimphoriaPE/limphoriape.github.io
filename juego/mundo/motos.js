// Motos de cross: Kayo K2 Pro (4 tiempos, roja) y Yamaha YZ 125 (2 tiempos, azul).
// Cada moto son pocas mallas: cuerpo fusionado con colores por vértice, dirección (horquilla + manubrio),
// dos ruedas y los adhesivos. El origen está en el suelo, entre las ruedas; +z es adelante.
import * as THREE from 'three';
import { material as matPBR } from '../graficos/pbr.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MODELOS = {
  // como en las fotos: la azul toda azul (asiento y aros incluidos) con chasis de aluminio; la roja toda roja con letras blancas grandes
  yz: { nombre: 'Vuelo 125', vmax: 26, cuerpo: 0x1838d0, guarda: 0x1838d0, laterales: 0x1838d0, asiento: 0x1a2ea8, chasis: 0xcfd2d6, horquilla: 0xc9a043, llanta: 0x2044d8, texto: 'V125', fondo: '#1838d0', letra: '#ffffff', dosT: true },
  kayo: { nombre: 'Ráfaga 250', vmax: 30, cuerpo: 0xdc1c1c, guarda: 0xdc1c1c, laterales: 0xdc1c1c, asiento: 0xc8161a, chasis: 0xcfd2d6, horquilla: 0xc9a043, llanta: 0x1a1a1a, texto: 'R 250', fondo: '#dc1c1c', letra: '#ffffff', dosT: false },
};
export const DATOS_MOTO = MODELOS;
export const ESCALA = 1.22;

const mats = {};
const matV = () => mats.v ??= matPBR({ vertexColors: true, flatShading: true, shininess: 60, specular: 0x444444 }, { roughness: .32, metalness: .15, envMapIntensity: 1 }, { simple: 'MeshPhongMaterial', borde: true }); // plásticos con brillo
const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);

// pieza con color por vértice y transformación ya aplicada
function pieza(geo, color, [x, y, z], [rx = 0, ry = 0, rz = 0] = []) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); if (g.attributes.normal) g.deleteAttribute('normal');
  m4.compose(v3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), uno); g.applyMatrix4(m4);
  col.set(color); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const fundir = partes => { const g = mergeGeometries(partes); g.computeVertexNormals(); const m = new THREE.Mesh(g, matV()); m.castShadow = true; return m; };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r1, r2, h, s = 8) => new THREE.CylinderGeometry(r1, r2, h, s);
// tubo recto de a a b
function tubo(a, b, r, color, s = 6) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length();
  const g = C(r, r, L, s); q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m4.compose(A.add(Bv).multiplyScalar(.5), q, uno);
  const gg = g.toNonIndexed(); gg.deleteAttribute('uv'); gg.deleteAttribute('normal'); gg.applyMatrix4(m4); return pieza(gg, color, [0, 0, 0]);
}

function rueda(r, ancho, llanta) {
  const p = [pieza(new THREE.TorusGeometry(r - .07, .075, 6, 18), 0x141414, [0, 0, 0], [0, Math.PI / 2, 0]), // cubierta con tacos
    pieza(new THREE.TorusGeometry(r - .125, .028, 4, 18), llanta, [0, 0, 0], [0, Math.PI / 2, 0]),
    pieza(C(.05, .05, ancho, 8), 0x8a8a8a, [0, 0, 0], [0, 0, Math.PI / 2])];
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; p.push(pieza(B(.008, r - .14, .008), 0xbdbdbd, [0, Math.sin(a) * (r - .14) / 2, Math.cos(a) * (r - .14) / 2], [a, 0, 0])); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; p.push(pieza(B(ancho * .9, .05, .06), 0x1c1c1c, [0, Math.sin(a) * (r - .01), Math.cos(a) * (r - .01)], [a, 0, 0])); } // tacos
  return fundir(p);
}

const texCache = {};
function adhesivo(M) {
  return texCache[M.texto] ??= (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const g = cv.getContext('2d');
    g.fillStyle = M.fondo; g.fillRect(0, 0, 256, 96); g.fillStyle = M.letra; g.font = 'italic 900 ' + (M.texto.length < 4 ? 96 : 70) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(M.texto, 128, 50);
    g.fillStyle = M.letra; for (let i = 0; i < 3; i++) g.fillRect(20 + i * 10, 82 + i * 0, 200 - i * 40, 3 + (i === 0 ? 2 : 0)); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
}

export function crearMoto(tipo) {
  const M = MODELOS[tipo] || MODELOS.yz, raiz = new THREE.Group(); raiz.rotation.order = 'YXZ';
  const g = new THREE.Group(); g.scale.setScalar(ESCALA); raiz.add(g); // a la escala de las personas del juego
  // ── cuerpo
  const p = [
    pieza(B(.3, .2, .46), M.cuerpo, [0, .98, .22], [-.12, 0, 0]),                    // tanque
    pieza(B(.06, .3, .4), M.cuerpo, [.17, .9, .3], [-.25, 0, 0]), pieza(B(.06, .3, .4), M.cuerpo, [-.17, .9, .3], [-.25, 0, 0]), // tapas del radiador
    pieza(B(.2, .26, .05), 0x2b2b2b, [0, .86, .43], [-.3, 0, 0]),                    // radiador
    pieza(B(.27, .1, .9), M.asiento, [0, 1.04, -.26], [.05, 0, 0]),                  // asiento largo
    pieza(B(.2, .035, .62), M.guarda, [0, 1.05, -.86], [-.2, 0, 0]),                 // guardabarro trasero
    pieza(B(.05, .22, .44), M.laterales, [.15, .9, -.48], [.08, 0, 0]), pieza(B(.05, .22, .44), M.laterales, [-.15, .9, -.48], [.08, 0, 0]), // tapas laterales
    pieza(B(.2, .3, .34), 0x3a3a3a, [0, .55, .04]),                                  // motor
    pieza(C(.08, .09, .24, 8), M.dosT ? 0x8d8d8d : 0x5a5a5a, [0, .78, .14], [-.25, 0, 0]), // cilindro
    pieza(B(.42, .03, .06), 0x6a6a6a, [0, .42, -.08]),                               // estriberas
    pieza(B(.04, .05, .68), M.chasis, [.11, .44, -.44], [-.06, 0, 0]), pieza(B(.04, .05, .68), M.chasis, [-.11, .44, -.44], [-.06, 0, 0]), // basculante
    tubo([0, .97, .5], [0, .72, -.12], .035, M.chasis), tubo([0, .95, .5], [0, .42, .2], .03, M.chasis), // cuna del chasis
    tubo([.1, .7, -.15], [.1, 1, -.62], .022, M.chasis), tubo([-.1, .7, -.15], [-.1, 1, -.62], .022, M.chasis), // subchasis
    tubo([0, .62, -.2], [0, .96, -.36], .035, 0xd0a020), pieza(C(.05, .05, .16, 8), 0x2d2d2d, [0, .82, -.3], [.45, 0, 0]), // amortiguador
    pieza(B(.05, .06, .9), 0x6b6b6b, [.13, .37, -.35], [-.02, 0, 0]),               // cadena
  ];
  if (M.dosT) { // cámara de expansión del 2 tiempos y silenciador
    p.push(tubo([-.03, .7, .3], [-.12, .5, .28], .045, 0x6d6d6d), tubo([-.12, .5, .28], [-.16, .58, -.1], .07, 0x6d6d6d, 8), tubo([-.16, .58, -.1], [-.17, .78, -.4], .055, 0x6d6d6d, 8),
      tubo([-.17, .8, -.42], [-.17, .98, -.86], .055, 0x3a3a3a, 8));
  } else { // escape del 4 tiempos: colector delgado y silenciador grande
    p.push(tubo([-.04, .78, .26], [-.13, .62, .3], .025, 0xb0b0b0), tubo([-.13, .62, .3], [-.15, .64, -.2], .03, 0xb0b0b0), tubo([-.15, .66, -.22], [-.17, .86, -.52], .03, 0xb0b0b0),
      tubo([-.17, .86, -.5], [-.17, 1.02, -.92], .065, 0xc8c8c8, 8), pieza(C(.045, .045, .04, 8), 0x222222, [-.17, 1.03, -.94], [-1.2, 0, 0]));
  }
  const cuerpo = fundir(p); g.add(cuerpo);
  // ── adhesivos en las tapas del radiador
  const matA = mats['a' + tipo] ??= new THREE.MeshLambertMaterial({ map: adhesivo(M) });
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.PlaneGeometry(.36, .135), matA); a.position.set(s * .202, .92, .3); a.rotation.y = s * Math.PI / 2; g.add(a);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(.4, .15), matA); b.position.set(s * .177, .92, -.48); b.rotation.set(0, s * Math.PI / 2, 0); g.add(b); } // también en las tapas laterales
  // ── dirección: el eje de la horquilla tiene lanzamiento; dentro va el giro del manubrio
  const dir = new THREE.Group(); dir.position.set(0, .99, .55); dir.rotation.x = -.42; g.add(dir);
  const giro = new THREE.Group(); dir.add(giro);
  const pd = [pieza(B(.26, .05, .1), 0x9a9a9a, [0, 0, 0]), pieza(B(.26, .05, .1), 0x9a9a9a, [0, -.13, 0]),
    pieza(C(.034, .034, .52, 8), M.horquilla, [.1, -.3, 0]), pieza(C(.034, .034, .52, 8), M.horquilla, [-.1, -.3, 0]),
    pieza(C(.024, .024, .26, 6), 0xcfcfcf, [.1, -.62, 0]), pieza(C(.024, .024, .26, 6), 0xcfcfcf, [-.1, -.62, 0]),
    pieza(C(.014, .014, .8, 6), 0x2a2a2a, [0, .11, -.05], [0, 0, Math.PI / 2]),            // manubrio
    pieza(C(.022, .022, .13, 6), 0x111111, [.34, .11, -.05], [0, 0, Math.PI / 2]), pieza(C(.022, .022, .13, 6), 0x111111, [-.34, .11, -.05], [0, 0, Math.PI / 2]), // puños
    pieza(B(.06, .02, .1), 0x2a2a2a, [.3, .13, .02], [0, -.3, 0]), pieza(B(.06, .02, .1), 0x2a2a2a, [-.3, .13, .02], [0, .3, 0]), // palancas
    pieza(B(.25, .25, .03), M.guarda, [0, -.06, .1], [.1, 0, 0]),   // porta número / faro
    pieza(B(.14, .03, .58), M.guarda, [0, -.3, .12], [.42, 0, 0])];                         // guardabarro delantero alto
  if (!M.dosT) pd.push(pieza(C(.06, .06, .03, 10), 0xfff4c8, [0, -.04, .125], [Math.PI / 2 + .1, 0, 0]));
  giro.add(fundir(pd));
  if (!M.dosT) { const faro = new THREE.Mesh(new THREE.CircleGeometry(.055, 12), new THREE.MeshBasicMaterial({ color: 0xfff2c0 })); faro.position.set(0, -.04, .142); faro.rotation.x = .1; giro.add(faro); }
  const delantera = rueda(.37, .09, M.llanta); delantera.position.set(0, -.68, 0); giro.add(delantera);
  const trasera = rueda(.35, .13, M.llanta); trasera.position.set(0, .35, -.72); g.add(trasera);
  // ── pata de apoyo (lado izquierdo, +x)
  const pata = new THREE.Mesh(C(.015, .015, .4, 5), mats.pata ??= new THREE.MeshLambertMaterial({ color: 0x333333 })); pata.position.set(.2, .24, -.08); pata.rotation.set(.25, 0, .55); g.add(pata);
  raiz.userData = { tipo, M, dir, giro, delantera, trasera, pata, escala: ESCALA };
  return raiz;
}

// ── sonido sintetizado del motor (sin grabaciones): diente de sierra + pulso de explosiones + ruido de escape
export function motorMoto(ac, destino, tipo) {
  const dosT = tipo !== 'kayo';
  const osc = ac.createOscillator(), sub = ac.createOscillator(), dist = ac.createWaveShaper(), fil = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createGain(), lfo = ac.createOscillator(), lfoG = ac.createGain();
  osc.type = 'sawtooth'; sub.type = dosT ? 'square' : 'triangle';
  const curva = new Float32Array(512), k = dosT ? 14 : 6; for (let i = 0; i < 512; i++) { const x = i / 256 - 1; curva[i] = (1 + k) * x / (1 + k * Math.abs(x)); } dist.curve = curva;
  fil.type = 'lowpass'; fil.Q.value = dosT ? 3 : 1.2; g.gain.value = 0;
  lfo.type = 'square'; lfoG.gain.value = dosT ? .25 : .55; am.gain.value = .6; lfo.connect(lfoG).connect(am.gain); // golpeteo de cada explosión
  const sg = ac.createGain(); sg.gain.value = dosT ? .35 : .7; osc.connect(dist); sub.connect(sg).connect(dist); dist.connect(fil).connect(am).connect(g).connect(destino);
  // ruido de escape
  const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ruido = ac.createBufferSource(); ruido.buffer = nb; ruido.loop = true; const rf = ac.createBiquadFilter(); rf.type = 'bandpass'; rf.Q.value = 1.4; const rg = ac.createGain(); rg.gain.value = 0;
  ruido.connect(rf).connect(rg).connect(destino);
  for (const o of [osc, sub, lfo, ruido]) o.start();
  let vivo = true;
  return {
    // rpm normalizadas 0..1, acelerador 0..1, volumen 0..1
    poner(rpm, acel, vol) { if (!vivo) return; const t = ac.currentTime, f = dosT ? 38 + rpm * 150 : 16 + rpm * 64; // frecuencia de explosiones
      osc.frequency.setTargetAtTime(f * (dosT ? 2 : 2), t, .05); sub.frequency.setTargetAtTime(f, t, .05); lfo.frequency.setTargetAtTime(f, t, .05);
      fil.frequency.setTargetAtTime((dosT ? 900 : 500) + rpm * (dosT ? 3600 : 1800) + acel * 900, t, .06);
      g.gain.setTargetAtTime(vol * (dosT ? .07 + acel * .06 : .1 + acel * .07), t, .08);
      rf.frequency.setTargetAtTime((dosT ? 1400 : 700) + rpm * 2200, t, .08); rg.gain.setTargetAtTime(vol * (.012 + acel * (dosT ? .035 : .025)), t, .1); },
    parar() { if (!vivo) return; vivo = false; const t = ac.currentTime; g.gain.setTargetAtTime(0, t, .15); rg.gain.setTargetAtTime(0, t, .15); setTimeout(() => { for (const o of [osc, sub, lfo, ruido]) try { o.stop(); } catch {} ; g.disconnect(); rg.disconnect(); }, 900); },
  };
}
