// Tigrecito: la mascota de la finca. Cachorro de bengala que nunca crece.
// Mira hacia +z. Patas, cola y cabeza en grupos para animarlas.
import * as THREE from 'three';

function texRayas() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#d9761e'); gr.addColorStop(.55, '#eb9435'); gr.addColorStop(.72, '#f2c48a'); gr.addColorStop(.8, '#f7eee0'); gr.addColorStop(1, '#fbf6ee');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#1c130e'; let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) { // rayas de lomo a panza, más gruesas arriba y que se afinan
    const x = i * 14.2 + r() * 4, w = 3 + r() * 3.5, largo = 52 + r() * 34, curva = (r() - .5) * 10;
    g.beginPath(); g.moveTo(x - w, 0); g.quadraticCurveTo(x + curva - w * .5, largo * .5, x + curva * 1.4, largo); g.quadraticCurveTo(x + curva + w * .5, largo * .5, x + w, 0); g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export function crearTigre() {
  const raiz = new THREE.Group(), cuerpoG = new THREE.Group(); raiz.add(cuerpoG);
  const rayas = new THREE.MeshLambertMaterial({ map: texRayas() });
  const naranja = new THREE.MeshLambertMaterial({ color: 0xe48a2e }), blanco = new THREE.MeshLambertMaterial({ color: 0xfbf4e8 }), negro = new THREE.MeshLambertMaterial({ color: 0x15100c }),
    rosa = new THREE.MeshLambertMaterial({ color: 0xd98a8a }), brillo = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const esf = (r, m, s = 14) => new THREE.Mesh(new THREE.SphereGeometry(r, s, Math.round(s * .7)), m);
  // cuerpo: redondito, de cachorro
  const cuerpo = esf(.24, rayas, 18); cuerpo.scale.set(1, .9, 1.45); cuerpo.position.set(0, .4, 0); cuerpo.rotation.y = Math.PI / 2; cuerpoG.add(cuerpo);
  // cabeza grande (proporción de bebé)
  const cabeza = new THREE.Group(); cabeza.position.set(0, .62, .33); cuerpoG.add(cabeza);
  const craneo = esf(.2, rayas, 18); craneo.scale.set(1.1, .95, 1); craneo.rotation.y = Math.PI / 2; cabeza.add(craneo);
  for (const s of [-1, 1]) { const mej = esf(.085, blanco, 10); mej.position.set(s * .07, -.06, .14); mej.scale.set(1, .8, .9); cabeza.add(mej); // cachetes
    const ojo = esf(.038, negro, 10); ojo.position.set(s * .085, .035, .165); const luz = esf(.012, brillo, 6); luz.position.set(s * .085 + .012, .05, .198); cabeza.add(ojo, luz);
    const ceja = esf(.03, blanco, 8); ceja.position.set(s * .085, .085, .155); ceja.scale.set(1.3, .6, .6); cabeza.add(ceja);
    const oreja = new THREE.Group(); oreja.position.set(s * .13, .15, -.01); oreja.rotation.z = -s * .35; const ex = esf(.065, naranja, 10); ex.scale.set(1, 1, .45); const inn = esf(.04, blanco, 8); inn.scale.set(1, 1, .4); inn.position.z = .02; const pu = esf(.03, negro, 8); pu.scale.set(1, 1, .4); pu.position.set(0, .03, -.02); oreja.add(ex, inn, pu); cabeza.add(oreja); }
  const nariz = esf(.026, rosa, 8); nariz.scale.set(1.3, .8, .8); nariz.position.set(0, -.025, .215); cabeza.add(nariz);
  const boca = new THREE.Mesh(new THREE.TorusGeometry(.025, .006, 4, 10, Math.PI), negro); boca.position.set(0, -.07, .205); boca.rotation.z = Math.PI; cabeza.add(boca);
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const big = new THREE.Mesh(new THREE.CylinderGeometry(.002, .002, .17, 3), blanco); big.rotation.z = Math.PI / 2 + k * .15; big.position.set(s * .13, -.04 + k * .012, .17); cabeza.add(big); } // bigotes
  // patas gorditas con pompones blancos
  const patas = [];
  for (const [x, z] of [[-.12, .2], [.12, .2], [-.12, -.2], [.12, -.2]]) { const p = new THREE.Group(); p.position.set(x, .34, z);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.06, .055, .28, 8), naranja); m.position.y = -.15; const pie = esf(.065, blanco, 10); pie.scale.set(1, .6, 1.2); pie.position.set(0, -.31, .02); p.add(m, pie); cuerpoG.add(p); patas.push(p); }
  // cola con anillos negros
  const cola = new THREE.Group(); cola.position.set(0, .48, -.32); cuerpoG.add(cola); let pivote = cola; const segs = [];
  for (let i = 0; i < 4; i++) { const sg = new THREE.Group(); sg.position.set(0, 0, i ? -.1 : 0); const c = new THREE.Mesh(new THREE.CylinderGeometry(.03 - i * .003, .034 - i * .003, .11, 7), i === 3 ? negro : i % 2 ? negro : naranja); c.rotation.x = Math.PI / 2; c.position.z = -.05; sg.add(c); sg.rotation.x = -.35; pivote.add(sg); pivote = sg; segs.push(sg); }
  raiz.traverse(o => { if (o.isMesh) o.castShadow = true; });
  cuerpoG.scale.setScalar(1.25); // cachorro: siempre de este tamaño, nunca crece
  raiz.userData = { cuerpoG, cabeza, patas, cola: segs };
  return raiz;
}

// ronroneo sintetizado: ruido grave con un pulso de ~24 por segundo
export function ronronear(ac, destino, vol = .25) {
  const t = ac.currentTime, dur = 1.6, n = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) { const tt = i / ac.sampleRate, pulso = Math.pow(.5 + .5 * Math.sin(tt * 2 * Math.PI * 24), 3), env = Math.min(1, tt * 4, (dur - tt) * 3); d[i] = (Math.random() * 2 - 1) * pulso * env; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = n; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = vol; s.connect(f).connect(g).connect(destino); s.start(t);
}
