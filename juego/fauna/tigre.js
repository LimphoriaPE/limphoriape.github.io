// Socio: la mascota de la finca. Cachorro de tigre de bengala (unos 4 meses) que nunca crece.
// Medidas reales: ~0,5 m a la cruz, ~0,85 m de la nariz a la cadera y ~0,5 m de cola.
// Mira hacia +z. Patas, cola y cabeza en grupos para animarlas.
import * as THREE from 'three';

// azar propio: no toca la semilla del mundo
function azarLocal(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const mezcla = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = k => Math.round(((A >> k) & 255) * (1 - t) + ((B >> k) & 255) * t); return `rgb(${c(16)},${c(8)},${c(0)})`; };
function textura(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function pelo(g, w, h, r, n = 2600) { // pelitos claros y oscuros para que no se vea plástico
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, l = 2 + r() * 4; g.strokeStyle = r() < .5 ? 'rgba(255,240,215,.10)' : 'rgba(60,25,5,.10)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 1.5, y + l); g.stroke(); }
}
// una raya de tigre: nace en el lomo, baja por el costado afinándose y a veces se parte
function raya(g, x0, y0, dir, largo, grosor, curva, r, partir = true) {
  const pasos = 14, arriba = [], abajo = [];
  for (let i = 0; i <= pasos; i++) { const t = i / pasos, x = x0 + dir * largo * t, y = y0 + curva * t * t + Math.sin(t * 5 + x0) * grosor * .25, gr = grosor * Math.pow(1 - t, .55) * (.75 + .25 * Math.sin(t * 9 + y0));
    arriba.push([x, y - gr / 2]); abajo.unshift([x, y + gr / 2]); }
  g.beginPath(); [...arriba, ...abajo].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
  if (partir && r() < .3) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(x0 + dir * largo * (.45 + r() * .2) - 3, y0 - grosor * 2, 6, grosor * 4 + Math.abs(curva)); g.restore(); } // raya partida
}

// pelaje del cuerpo. x = alrededor (0 panza, 0,5 lomo, 1 panza) · y = a lo largo (arriba los hombros, abajo la cadera)
function texCuerpo() {
  const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = azarLocal(11);
  for (let x = 0; x < W; x++) { const d = Math.abs(x / W - .5); // 0 lomo · 0,5 panza
    g.fillStyle = d < .25 ? mezcla('#b95a14', '#e48d34', d / .25) : d < .33 ? mezcla('#e48d34', '#f1dcc0', (d - .25) / .08) : '#f6ecdd'; g.fillRect(x, 0, 1, H); }
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H; const k = lienzo.getContext('2d'); k.fillStyle = '#17100b';
  let y = 14; while (y < H - 10) { const t = y / H, grosor = 5 + r() * 4 + t * 3, largo = (.19 + r() * .11) * W * (t > .8 ? .85 : 1), curva = (8 + r() * 14) * (t > .55 ? 1 : -.4);
    raya(k, W / 2, y, 1, largo, grosor, curva, r); raya(k, W / 2, y + (r() - .5) * 4, -1, largo * (.9 + r() * .2), grosor, curva, r);
    if (r() < .4) { const lado = r() < .5 ? 1 : -1; raya(k, W / 2 + lado * W * (.08 + r() * .05), y + 7 + r() * 4, lado, largo * .55, grosor * .7, curva * .6, r); } // rayas cortas entre medio
    y += 13 + r() * 9; }
  g.drawImage(lienzo, 0, 0); pelo(g, W, H, r, 5000);
  return textura(cv);
}
// cabeza: el centro de la cara está en x = W/4 (así reparte la esfera de three.js)
function texCabeza() {
  const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = azarLocal(23), cx = W / 4;
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#c86a1c'); gr.addColorStop(.5, '#e59238'); gr.addColorStop(.66, '#f0d2a8'); gr.addColorStop(.75, '#f6ecdd'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(246,236,221,.95)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 30, 95, 20, 11, s * .25, 0, 7); g.fill(); } // manchas blancas sobre los ojos
  g.beginPath(); g.ellipse(cx, 150, 62, 30, 0, 0, 7); g.fill(); // cachetes y hocico claros
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 82, 140, 34, 30, 0, 0, 7); g.fill(); } // patillas blancas
  g.fillStyle = '#17100b';
  for (let i = 0; i < 5; i++) { const yy = 32 + i * 11, ancho = 26 - i * 3; g.beginPath(); g.ellipse(cx, yy, ancho, 2.6, 0, Math.PI * .05, Math.PI * .95); g.fill(); // la «M» de la frente
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * (ancho + 8), yy + 6, 7, 2.2, s * .9, 0, 7); g.fill(); } }
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 30, 108, 16, 2.6, -s * .35, 0, 7); g.fill(); // línea del ojo hacia la sien
    for (let i = 0; i < 3; i++) raya(g, cx + s * (66 + i * 9), 128 + i * 12, s, 34 - i * 6, 5.5, 6, r); // rayas de las patillas
    for (let i = 0; i < 4; i++) raya(g, cx + s * 52, 62 + i * 13, s, 40, 4.5, -6, r); } // sienes
  for (let i = 0; i < 6; i++) { raya(g, W * .75, 30 + i * 18, 1, 60, 6, 10, r); raya(g, W * .75, 30 + i * 18, -1, 60, 6, 10, r); } // nuca
  pelo(g, W, H, r, 3000); return textura(cv);
}
// patas y cola: anillos/rayas que dan la vuelta (x = alrededor · y = a lo largo)
function texPata(seed, anillos) {
  const W = 128, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = azarLocal(seed);
  for (let x = 0; x < W; x++) { const d = Math.abs(((x / W + .5) % 1) - .5); g.fillStyle = anillos ? '#de8a33' : mezcla('#f3e3cc', '#d8802c', Math.min(1, d * 3)); g.fillRect(x, 0, 1, H); } // por delante más clarito
  g.fillStyle = '#17100b';
  if (anillos) { for (let y = 20; y < H - 30; y += 34 + r() * 8) g.fillRect(0, y, W, 10 + r() * 5); g.fillRect(0, H - 40, W, 40); } // la punta de la cola es negra
  else for (let y = 18; y < H * .6; y += 24 + r() * 10) { const x0 = W * (.35 + r() * .3); raya(g, x0, y, 1, W * .3, 6, 4, r, false); raya(g, x0, y, -1, W * .3, 6, 4, r, false); }
  pelo(g, W, H, r, 900); const t = textura(cv); t.wrapS = THREE.RepeatWrapping; return t;
}

export function crearTigre() {
  const raiz = new THREE.Group(), cuerpoG = new THREE.Group(); raiz.add(cuerpoG);
  const L = o => new THREE.MeshLambertMaterial(o);
  const piel = L({ map: texCuerpo() }), caraM = L({ map: texCabeza() }), pataM = L({ map: texPata(5, false) }), colaM = L({ map: texPata(9, true) });
  const naranja = L({ color: 0xd9802c }), crema = L({ color: 0xf6ecdd }), negro = L({ color: 0x15100c }), nariz = L({ color: 0xb8796a }), patita = L({ color: 0xeaa45a }), iris = L({ color: 0x9a8a62 }), brillo = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const esf = (r, m, s = 16) => new THREE.Mesh(new THREE.SphereGeometry(r, s, Math.round(s * .75)), m);

  // tronco largo de felino: cápsula a lo largo (lomo recto, pecho un poco más hondo)
  const gT = new THREE.CapsuleGeometry(.125, .34, 8, 20), pT = gT.attributes.position, uT = gT.attributes.uv; // la piel se reparte pareja a lo largo (sin estirarse en el medio)
  for (let j = 0; j < uT.count; j++) uT.setY(j, (pT.getY(j) + .295) / .59);
  const tronco = new THREE.Mesh(gT, piel); tronco.rotation.x = Math.PI / 2; tronco.scale.set(1, 1, 1.12); tronco.position.set(0, .37, -.01); cuerpoG.add(tronco);
  const pecho = esf(.08, crema); pecho.scale.set(1.05, 1.1, .6); pecho.position.set(0, .31, .24); cuerpoG.add(pecho); // pechera blanca
  const cuello = esf(.07, naranja); cuello.scale.set(.95, 1, 1.6); cuello.position.set(0, .43, .31); cuello.rotation.x = -.45; cuerpoG.add(cuello);

  // cabeza redonda de cachorro, hocico corto y ancho
  const cabeza = new THREE.Group(); cabeza.position.set(0, .5, .425); cuerpoG.add(cabeza);
  const craneo = esf(.1, caraM, 24); craneo.scale.set(1.08, .94, 1); cabeza.add(craneo);
  for (const s of [-1, 1]) { const pat = esf(.042, crema); pat.scale.set(.75, .95, .8); pat.position.set(s * .084, -.04, -.005); cabeza.add(pat); } // patillas que ensanchan la cara
  const hocico = new THREE.Group(); hocico.position.set(0, -.034, .083); cabeza.add(hocico);
  for (const s of [-1, 1]) { const al = esf(.027, crema, 14); al.scale.set(1.05, .8, .8); al.position.set(s * .022, -.002, .01); hocico.add(al); } // almohadillas de los bigotes
  const menton = esf(.024, crema, 12); menton.scale.set(1.1, .65, .9); menton.position.set(0, -.026, -.004); hocico.add(menton);
  const puente = esf(.026, naranja, 12); puente.scale.set(.8, .65, 1.35); puente.position.set(0, .024, -.006); hocico.add(puente);
  const trufa = esf(.0135, nariz, 12); trufa.scale.set(1.5, .75, 1); trufa.position.set(0, .014, .03); hocico.add(trufa);
  const labio = new THREE.Mesh(new THREE.BoxGeometry(.003, .022, .003), negro); labio.position.set(0, -.004, .032); labio.scale.y = .8; hocico.add(labio);
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .0012, .13, 3), crema); b.rotation.z = Math.PI / 2 + k * .12 * s; b.rotation.y = -s * .35; b.position.set(s * .075, -.004 + k * .006, .008); hocico.add(b); } // bigotes
  for (const s of [-1, 1]) { // ojos almendrados, separados, mirando al frente
    const ojo = new THREE.Group(); ojo.position.set(s * .041, .02, .082); ojo.rotation.set(0, s * .28, s * .18); cabeza.add(ojo);
    const borde = esf(.017, negro, 18); borde.scale.set(1.3, .78, .35); const ir = esf(.014, iris, 18); ir.scale.set(1.2, .74, .35); ir.position.z = .0025; const pu = esf(.0068, negro, 14); pu.scale.set(1, 1, .35); pu.position.z = .0045; const lz = esf(.0026, brillo, 8); lz.position.set(.004, .003, .0065);
    ojo.add(borde, ir, pu, lz); }
  for (const s of [-1, 1]) { // orejas redondas, negras por detrás con su mancha blanca
    const oreja = new THREE.Group(); oreja.position.set(s * .072, .07, -.025); oreja.rotation.set(-.15, s * .35, -s * .45); cabeza.add(oreja);
    const dorso = esf(.031, negro, 14); dorso.scale.set(1, 1, .32); const dentro = esf(.023, crema, 12); dentro.scale.set(1, 1, .3); dentro.position.z = .006; const mancha = esf(.014, crema, 8); mancha.scale.set(1, 1, .3); mancha.position.set(0, .002, -.009);
    const borde = esf(.032, naranja, 14); borde.scale.set(1, 1, .2); borde.position.set(0, -.012, -.002); oreja.add(borde, dorso, dentro, mancha); }

  // patas gruesas de cachorro con patotas grandes. Pivote en el hombro / la cadera
  const patas = [], gP = new THREE.CylinderGeometry(.054, .045, .3, 12, 1);
  for (const [x, z, atras] of [[-.075, .2, 0], [.075, .2, 0], [-.078, -.21, 1], [.078, -.21, 1]]) { const p = new THREE.Group(); p.position.set(x, .37, z);
    if (atras) { const muslo = esf(.075, piel); muslo.scale.set(.72, 1.2, 1.05); muslo.position.set(0, -.04, -.005); p.add(muslo); } // muslo trasero ancho
    else { const hombro = esf(.065, naranja); hombro.scale.set(.75, 1.25, .95); hombro.position.set(0, -.03, 0); p.add(hombro); }
    const m = new THREE.Mesh(gP, pataM); m.position.set(0, -.19, atras ? -.012 : .008); m.rotation.x = atras ? .1 : -.04; m.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; p.add(m);
    const pie = esf(.056, patita, 14); pie.scale.set(1.05, .58, 1.3); pie.position.set(0, -.335, .022); p.add(pie); // patota de cachorro
    const planta = esf(.045, crema, 12); planta.scale.set(1.05, .3, 1.25); planta.position.set(0, -.357, .026); p.add(planta);
    cuerpoG.add(p); patas.push(p); }

  // cola larga y gruesa: cuelga y la puntita negra se levanta
  const cola = new THREE.Group(); cola.position.set(0, .42, -.33); cuerpoG.add(cola); let pivote = cola; const segs = [];
  for (let i = 0; i < 4; i++) { const sg = new THREE.Group(); sg.position.set(0, 0, i ? -.13 : 0);
    const geo = new THREE.CylinderGeometry(.028 - i * .002, .032 - i * .002, .14, 10, 1); const uv = geo.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setY(j, (uv.getY(j) + (3 - i)) / 4); // anillos seguidos de punta a base
    const c = new THREE.Mesh(geo, colaM); c.rotation.x = Math.PI / 2; c.position.z = -.065; sg.add(c);
    const nudo = esf(.031 - i * .002, i === 3 ? negro : naranja, 10); sg.add(nudo); // une los tramos sin huecos
    if (i === 3) { const punta = esf(.026, negro, 10); punta.position.z = -.135; sg.add(punta); }
    sg.rotation.x = -.35; pivote.add(sg); pivote = sg; segs.push(sg); }

  raiz.traverse(o => { if (o.isMesh) o.castShadow = true; });
  raiz.userData = { cuerpoG, cabeza, patas, cola: segs };
  return raiz;
}

// ronroneo sintetizado: ruido grave con un pulso de ~24 por segundo
export function ronronear(ac, destino, vol = .25) {
  const t = ac.currentTime, dur = 1.6, n = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) { const tt = i / ac.sampleRate, pulso = Math.pow(.5 + .5 * Math.sin(tt * 2 * Math.PI * 24), 3), env = Math.min(1, tt * 4, (dur - tt) * 3); d[i] = (Math.random() * 2 - 1) * pulso * env; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = n; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = vol; s.connect(f).connect(g).connect(destino); s.start(t);
}
// el silbido para llamarlo: dos notas que suben, hechas aquí mismo (sin archivo de sonido)
export function silbar(ac, destino, vol = .16) {
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; g.gain.setValueAtTime(0, t);
  for (const [t0, f0, f1, d] of [[0, 1500, 2100, .16], [.24, 1700, 2900, .34]]) { o.frequency.setValueAtTime(f0, t + t0); o.frequency.exponentialRampToValueAtTime(f1, t + t0 + d); g.gain.setValueAtTime(0, t + t0); g.gain.linearRampToValueAtTime(vol, t + t0 + .03); g.gain.linearRampToValueAtTime(0, t + t0 + d); }
  o.connect(g).connect(destino); o.start(t); o.stop(t + .65);
}
