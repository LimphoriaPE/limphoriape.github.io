// Avioneta de ala alta (4 plazas) con aspecto real: fuselaje torneado por estaciones, ala con perfil aerodinámico,
// tirantes perfilados, cola con timón y elevador separados, tren con carenados, hélice torcida y pintura negra con
// franjas doradas, ventanas, puertas, líneas de paneles y remaches pintados en la textura. Diseño propio.
// Origen en el suelo; +z adelante; el piloto va a la izquierda (+x). Medidas: ~10,4 m de largo y 11,4 m de envergadura.
import * as THREE from 'three';

const PI = Math.PI, ORO = '#d4ad5c', ORO_OSC = '#8a6a2a';
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function textura(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function azarLocal(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); } // no toca la semilla del mundo

// interpolación suave (Catmull-Rom) entre estaciones ordenadas de mayor a menor clave
function curva(est, k) {
  return z => { let i = 0; while (i < est.length - 2 && z < est[i + 1][0]) i++;
    const p1 = est[i], p2 = est[i + 1], p0 = est[i - 1] || p1, p3 = est[i + 2] || p2, t = Math.min(1, Math.max(0, (p1[0] - z) / (p1[0] - p2[0])));
    const a = p0[k], b = p1[k], c = p2[k], d = p3[k], t2 = t * t, t3 = t2 * t;
    return .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); };
}

// ── fuselaje: [z, media anchura, techo, panza] ──
const EST = [[4.32, .3, 1.98, 1.42], [4.2, .44, 2.06, 1.32], [3.9, .56, 2.15, 1.22], [3.3, .63, 2.22, 1.14], [2.65, .65, 2.27, 1.12], [2.1, .66, 2.43, 1.12],
  [1.55, .66, 2.55, 1.13], [.6, .66, 2.57, 1.14], [-.5, .64, 2.56, 1.2], [-1.5, .54, 2.46, 1.38], [-3, .39, 2.27, 1.66], [-4.5, .25, 2.12, 1.86], [-5.6, .14, 2.04, 1.95], [-6.1, .02, 2, 1.98]];
const Z0 = 4.32, Z1 = -6.1, LARGO = Z0 - Z1, EXP = .83; // EXP: forma de la sección (redondeada pero algo cuadrada)
const ANCHO = curva(EST, 1), TECHO = curva(EST, 2), PANZA = curva(EST, 3);
function seccion(z, th) { // punto del fuselaje en la estación z y el ángulo th (0 = arriba, PI/2 = izquierda +x, PI = abajo)
  const hw = ANCHO(z), top = TECHO(z), bot = PANZA(z), yc = bot + (top - bot) * .42, s = Math.sin(th), c = Math.cos(th);
  return [hw * Math.sign(s) * Math.abs(s) ** EXP, c >= 0 ? yc + (top - yc) * c ** EXP : yc - (yc - bot) * (-c) ** EXP];
}
function geoFuselaje(NZ = 72, NT = 48) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= NZ; i++) { const u = i / NZ, z = Z0 - u * LARGO;
    for (let j = 0; j <= NT; j++) { const th = j / NT * 2 * PI, [x, y] = seccion(z, th); pos.push(x, y, z); uv.push(u, 1 - j / NT); } }
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j, b = a + NT + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// perímetro de la sección (para que las letras no salgan estiradas)
function perimetro(z) { let p = 0, [x0, y0] = seccion(z, 0); for (let j = 1; j <= 64; j++) { const [x, y] = seccion(z, j / 64 * 2 * PI); p += Math.hypot(x - x0, y - y0); x0 = x; y0 = y; } return p; }

// pintura del fuselaje: color + relieve (líneas de paneles hundidas)
function pinturaFuselaje(W, H) {
  const [c, g] = lienzo(W, H), [cb, b] = lienzo(W, H), r = azarLocal(77);
  const X = z => (Z0 - z) / LARGO * W, Y = th => th / (2 * PI) * H; // z → x del lienzo, ángulo → y
  const lados = [[0, 1], [2 * PI, -1]]; // lado izquierdo (th) y derecho (2PI - th)
  const TH = (th, l) => l > 0 ? th : 2 * PI - th;
  // laca negra con brillo apenas irregular
  g.fillStyle = '#101012'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 2500; k++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1); }
  b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  const linea = (x1, y1, x2, y2, ancho = 1.6) => { g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = ancho * 1.4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x1 + 1.5, y1 + 1.5); g.lineTo(x2 + 1.5, y2 + 1.5); g.stroke();
    b.strokeStyle = '#2a2a2a'; b.lineWidth = ancho * 1.6; b.beginPath(); b.moveTo(x1, y1); b.lineTo(x2, y2); b.stroke(); };
  const remaches = (x1, y1, x2, y2, paso = 9) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / paso));
    for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n; g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(x, y, 1.6, 1.6); b.fillStyle = '#5a5a5a'; b.fillRect(x, y, 2, 2); } };
  // costuras verticales (cuadernas) y horizontales
  for (const z of [3.35, 2.62, -.62, -1.55, -2.6, -3.6, -4.6, -5.5]) { const x = X(z); linea(x, 0, x, H); remaches(x + 5, 0, x + 5, H, 11); }
  for (const l of [1, -1]) { for (const th of [.5 * PI, .78 * PI]) { const y = Y(TH(th, l)); linea(X(-.62), y, W, y); remaches(X(-.62), y - 5, W, y - 5, 12); } }
  linea(0, Y(PI), W, Y(PI)); // costura de la panza
  // franja dorada doble que sube hacia la cola
  for (const l of [1, -1]) for (const [a, e, col] of [[.575, .035, ORO], [.625, .012, ORO_OSC]]) {
    g.fillStyle = col; g.beginPath();
    for (let k = 0; k <= 40; k++) { const u = k / 40, th = (a - u * .09) * PI; g.lineTo(u * W, Y(TH(th, l))); }
    for (let k = 40; k >= 0; k--) { const u = k / 40, th = (a + e - u * .09) * PI; g.lineTo(u * W, Y(TH(th, l))); }
    g.closePath(); g.fill(); }
  // capó: rejillas de ventilación abajo y tapa de aceite arriba
  for (const l of [1, -1]) for (let k = 0; k < 6; k++) { const x = X(3.15 - k * .07); linea(x, Y(TH(.7 * PI, l)), x, Y(TH(.8 * PI, l)), 2); }
  g.fillStyle = '#2a2a2c'; g.beginPath(); g.ellipse(X(3.0), Y(.04 * PI), 9, 6, 0, 0, 2 * PI); g.fill();
  // vidrio: degradado oscuro con reflejo del cielo
  const vidrio = (pts) => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#5d7286'); gr.addColorStop(.35, '#1d2731'); gr.addColorStop(.7, '#0d1217'); gr.addColorStop(1, '#2a3846');
    g.save(); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = gr; g.fill(); g.clip();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = Math.max(4, (x1 - x0) * .06); g.beginPath(); g.moveTo(x0 + (x1 - x0) * .2, y1); g.lineTo(x0 + (x1 - x0) * .55, y0); g.stroke(); g.restore();
    g.strokeStyle = '#3a3a3c'; g.lineWidth = 3; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke();
    b.fillStyle = '#9a9a9a'; b.beginPath(); pts.forEach(([x, y], i) => i ? b.lineTo(x, y) : b.moveTo(x, y)); b.closePath(); b.fill(); };
  // parabrisas (cruza el borde del lienzo: se pinta en las dos orillas) con su poste central
  for (const l of [1, -1]) { vidrio([[X(2.58), Y(TH(.012 * PI, l))], [X(1.6), Y(TH(.012 * PI, l))], [X(1.62), Y(TH(.31 * PI, l))], [X(2.56), Y(TH(.27 * PI, l))]]); }
  // ventanas laterales: la de la puerta y la trasera (trapecio que se angosta)
  for (const l of [1, -1]) {
    vidrio([[X(1.48), Y(TH(.17 * PI, l))], [X(.42), Y(TH(.17 * PI, l))], [X(.42), Y(TH(.41 * PI, l))], [X(1.48), Y(TH(.42 * PI, l))]]);
    vidrio([[X(.3), Y(TH(.17 * PI, l))], [X(-.62), Y(TH(.18 * PI, l))], [X(-.95), Y(TH(.36 * PI, l))], [X(.3), Y(TH(.41 * PI, l))]]);
    // contorno de la puerta, bisagras y manija
    const d = [[X(1.55), Y(TH(.14 * PI, l))], [X(.36), Y(TH(.14 * PI, l))], [X(.36), Y(TH(.66 * PI, l))], [X(1.55), Y(TH(.66 * PI, l))]];
    for (let k = 0; k < 4; k++) linea(...d[k], ...d[(k + 1) % 4], 1.8);
    g.fillStyle = '#b9b2a2'; g.fillRect(X(.55), Y(TH(.47 * PI, l)) - 3, 22, 5);
    for (const th of [.25, .55]) { g.fillStyle = '#2e2e30'; g.fillRect(X(1.55) - 4, Y(TH(th * PI, l)) - 7, 6, 14); }
    // escotilla de equipaje
    const e = [[X(-1.0), Y(TH(.44 * PI, l))], [X(-1.6), Y(TH(.44 * PI, l))], [X(-1.6), Y(TH(.62 * PI, l))], [X(-1.0), Y(TH(.62 * PI, l))]];
    for (let k = 0; k < 4; k++) linea(...e[k], ...e[(k + 1) % 4], 1.4);
  }
  // LIMPHORIA en dorado en la cola, sin estirarse (corrige la escala según el perímetro del fuselaje)
  const zt = -2.75, sx = (W / LARGO) / (H / perimetro(zt));
  for (const l of [1, -1]) { g.save(); g.translate(X(zt), Y(TH(.43 * PI, l))); if (l < 0) g.rotate(PI); g.scale(sx, 1);
    g.font = `700 ${Math.round(H * .062)}px Overlock, "Jost", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ORO;
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowOffsetY = 1; g.fillText('L I M P H O R I A', 0, 0);
    g.font = `500 ${Math.round(H * .02)}px Jost, sans-serif`; g.fillStyle = '#cfc6b4'; g.fillText('OB-1-LMP', 0, H * .05); g.restore(); }
  const mapa = textura(c), rel = new THREE.CanvasTexture(cb); return { mapa, rel };
}

// ── ala: perfil NACA 2412 ──
function perfil(n) { const m = .02, p = .4, t = .12, pts = [];
  const f = x => { const yt = 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4), yc = x < p ? m / p / p * (2 * p * x - x * x) : m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x); return [yt, yc]; };
  for (let i = 0; i <= n; i++) { const x = (1 + Math.cos(PI * i / n)) / 2, [yt, yc] = f(x); pts.push([x, yc + yt]); } // de atrás a adelante por arriba
  for (let i = 1; i <= n; i++) { const x = (1 - Math.cos(PI * i / n)) / 2, [yt, yc] = f(x); pts.push([x, yc - yt]); } // y de vuelta por abajo
  return pts; }
// estaciones del ala (solo un lado): [envergadura, cuerda, borde de ataque z, grosor]
const ALA = [[0, 1.62, 1.42, 1], [2.6, 1.62, 1.42, 1], [5.5, 1.18, 1.27, 1], [5.62, 1.1, 1.25, .75], [5.7, .95, 1.2, .35], [5.73, .6, 1.12, .04]];
const SEMI = 5.73;
function estAla(x) { const a = Math.abs(x); let i = 0; while (i < ALA.length - 2 && a > ALA[i + 1][0]) i++; const p = ALA[i], q = ALA[i + 1], t = Math.min(1, (a - p[0]) / (q[0] - p[0])); return [p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, p[3] + (q[3] - p[3]) * t]; }
const yAla = x => 2.64 + Math.abs(x) * .03; // diedro
function geoAla(n = 16) {
  const P = perfil(n), xs = [], pos = [], uv = [], idx = [];
  for (const [a] of ALA) { xs.push(a); if (a) xs.unshift(-a); } [-4, -1.3, 1.3, 4].forEach(v => xs.push(v)); xs.sort((a, b) => a - b);
  xs.forEach((x, i) => { const [c, le, k] = estAla(x); P.forEach(([px, py], j) => { pos.push(x, yAla(x) + py * c * k, le - px * c); uv.push((x + SEMI) / (2 * SEMI), 1 - j / (P.length - 1)); }); });
  const NP = P.length; for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < NP - 1; j++) { const a = i * NP + j, b = a + NP; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function pinturaAla(W, H) {
  const [c, g] = lienzo(W, H), [cb, b] = lienzo(W, H), X = x => (x + SEMI) / (2 * SEMI) * W;
  const V = (frac, arriba) => { const k = Math.acos(arriba ? 2 * frac - 1 : 1 - 2 * frac) / PI; return (arriba ? k / 2 : .5 + k / 2) * H; }; // posición en la cuerda → y del lienzo
  g.fillStyle = '#111113'; g.fillRect(0, 0, W, H); b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  const linea = (x1, y1, x2, y2, a = 1.6) => { g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = a * 1.5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); b.strokeStyle = '#262626'; b.lineWidth = a * 1.8; b.beginPath(); b.moveTo(x1, y1); b.lineTo(x2, y2); b.stroke(); };
  for (const arriba of [true, false]) {
    for (const s of [-1, 1]) { // alerón (3,0 a 5,3 m) y flap (0,7 a 3,0 m)
      const ya = V(.74, arriba), yf = V(.72, arriba), yb = V(.995, arriba);
      linea(X(s * 3.0), ya, X(s * 5.35), ya); linea(X(s * 3.0), ya, X(s * 3.0), yb); linea(X(s * 5.35), ya, X(s * 5.35), yb);
      linea(X(s * .72), yf, X(s * 2.98), yf); linea(X(s * .72), yf, X(s * .72), yb);
      for (const x of [1.4, 2.2, 3.4, 4.3, 5.0]) linea(X(s * x), V(.02, arriba), X(s * x), V(.7, arriba), 1); // costillas
      linea(X(s * .66), V(.12, arriba), X(s * 5.5), V(.12, arriba), 1.2); // larguero
      if (arriba) { g.fillStyle = '#8f8a80'; g.beginPath(); g.arc(X(s * 1.35), V(.32, true), 5, 0, 2 * PI); g.fill(); } // tapa de combustible
      g.fillStyle = ORO; g.fillRect(s > 0 ? X(5.48) : X(-5.73), 0, X(5.73) - X(5.48), H); // punta dorada
    }
  }
  return { mapa: textura(c), rel: new THREE.CanvasTexture(cb) };
}

// pieza alargada entre dos puntos (tirantes, patas del tren)
const EJE_Y = new THREE.Vector3(0, 1, 0);
function barra(geo, mat, a, b) { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), m = new THREE.Mesh(geo, mat);
  m.scale.y = d.length(); m.position.copy(A).add(Bv).multiplyScalar(.5); m.quaternion.setFromUnitVectors(EJE_Y, d.normalize()); return m; }
// superficie de cola: forma plana con espesor y bordes redondeados
function placa(puntos, grosor) { const s = new THREE.Shape(puntos.map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: true, bevelThickness: grosor * .45, bevelSize: grosor * .45, bevelSegments: 3, curveSegments: 4 }); g.translate(0, 0, -grosor / 2); g.computeVertexNormals(); return g; }

export function crearAvioneta({ calidad = 'alta' } = {}) {
  const baja = calidad === 'baja', grupo = new THREE.Group();
  const laca = (mapa, rel) => new THREE.MeshPhongMaterial({ map: mapa, bumpMap: rel, bumpScale: 1.2, shininess: 95, specular: 0x4a4a4e });
  const negro = new THREE.MeshPhongMaterial({ color: 0x121214, shininess: 95, specular: 0x4a4a4e });
  const mate = new THREE.MeshLambertMaterial({ color: 0x0b0b0b }), goma = new THREE.MeshLambertMaterial({ color: 0x1b1b1b });
  const metal = new THREE.MeshPhongMaterial({ color: 0x9da2a8, shininess: 120, specular: 0xffffff }), oro = new THREE.MeshPhongMaterial({ color: 0xc9a04a, shininess: 110, specular: 0xffe2a8 });
  const luz = c => new THREE.MeshBasicMaterial({ color: c });

  // fuselaje
  const pf = pinturaFuselaje(baja ? 1024 : 2048, baja ? 512 : 1024);
  const fus = new THREE.Mesh(geoFuselaje(baja ? 52 : 80, baja ? 36 : 56), laca(pf.mapa, pf.rel)); grupo.add(fus);
  // ala, tirantes y luces de navegación (roja a la izquierda +x, verde a la derecha)
  const pa = pinturaAla(baja ? 1024 : 2048, baja ? 128 : 256);
  const ala = new THREE.Mesh(geoAla(baja ? 12 : 18), laca(pa.mapa, pa.rel)); grupo.add(ala);
  const gTir = new THREE.CylinderGeometry(.045, .045, 1, 10); gTir.scale(1, 1, 2.3);
  for (const s of [-1, 1]) {
    grupo.add(barra(gTir, negro, [s * .6, 1.24, .42], [s * 2.55, yAla(2.55) - .07, .6]));
    const nav = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), luz(s > 0 ? 0xff2a1a : 0x18ff5a)); nav.position.set(s * 5.74, yAla(5.7), .9); grupo.add(nav);
    const blanca = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), luz(0xffffff)); blanca.position.set(s * 5.72, yAla(5.7), .45); grupo.add(blanca);
  }
  const faro = new THREE.Mesh(new THREE.CircleGeometry(.07, 14), new THREE.MeshPhongMaterial({ color: 0xfff6dd, emissive: 0x8a8070, shininess: 150, specular: 0xffffff }));
  faro.position.set(3.6, yAla(3.6) + .02, 1.43); grupo.add(faro);
  const pitot = barra(new THREE.CylinderGeometry(.012, .012, 1, 6), metal, [3.9, yAla(3.9) - .09, .9], [3.9, yAla(3.9) - .09, 1.55]); grupo.add(pitot);

  // cola: estabilizador + elevador, deriva + timón, con aleta dorsal
  const estab = new THREE.Mesh(placa([[-1.82, -5.42], [-1.82, -5.94], [1.82, -5.94], [1.82, -5.42], [.25, -5.0], [-.25, -5.0]], .05), negro); estab.rotation.x = PI / 2; estab.position.y = 2.0; grupo.add(estab);
  const elev = new THREE.Mesh(placa([[-1.8, -5.97], [-1.74, -6.36], [-.12, -6.42], [.12, -6.42], [1.74, -6.36], [1.8, -5.97]], .035), negro); elev.rotation.x = PI / 2; elev.position.y = 2.0; grupo.add(elev);
  const formaDeriva = [[3.35, 2.2], [4.55, 2.42], [5.45, 3.48], [5.95, 3.52], [5.95, 1.98], [4.6, 2.08]], formaTimon = [[6.0, 3.5], [6.28, 3.44], [6.44, 2.4], [6.38, 1.99], [6.0, 1.97]];
  for (const [f, gr] of [[formaDeriva, .07], [formaTimon, .05]]) { const m = new THREE.Mesh(placa(f, gr), negro); m.rotation.y = PI / 2; grupo.add(m); }
  // calcomanía dorada de la deriva (cada lado con su propio lienzo para que las letras se lean derechas)
  const todo = [...formaDeriva.slice(0, 4), ...formaTimon.slice(0, 4), [6.0, 1.97], [5.95, 1.98], [4.6, 2.08]], U0 = 3.3, U1 = 6.5, V0 = 1.95, V1 = 3.56;
  for (const s of [-1, 1]) { const [c, g] = lienzo(512, 256), px = u => s < 0 ? (6.5 - u) / (U1 - U0) * 512 : (u - U0) / (U1 - U0) * 512, py = v => (V1 - v) / (V1 - V0) * 256;
    g.beginPath(); todo.forEach(([u, v], i) => i ? g.lineTo(px(u), py(v)) : g.moveTo(px(u), py(v))); g.closePath(); g.clip();
    g.fillStyle = ORO; g.beginPath(); g.moveTo(px(4.9), py(3.6)); g.lineTo(px(5.35), py(3.6)); g.lineTo(px(6.5), py(2.25)); g.lineTo(px(6.5), py(1.9)); g.closePath(); g.fill();
    g.fillStyle = ORO_OSC; g.beginPath(); g.moveTo(px(5.45), py(3.6)); g.lineTo(px(5.55), py(3.6)); g.lineTo(px(6.5), py(2.5)); g.lineTo(px(6.5), py(2.36)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(px(5.975), py(3.55)); g.lineTo(px(5.975), py(1.95)); g.stroke(); // ranura del timón
    g.font = '700 30px Jost, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#e9dcc0'; g.fillText('LMP', px(5.2), py(2.45));
    const t = textura(c), m = new THREE.Mesh(new THREE.PlaneGeometry(U1 - U0, V1 - V0), new THREE.MeshPhongMaterial({ map: t, transparent: true, alphaTest: .4, shininess: 90, specular: 0x5a5040, depthWrite: false }));
    m.rotation.y = s > 0 ? PI / 2 : -PI / 2; m.position.set(s * .075, (V0 + V1) / 2, -(U0 + U1) / 2); grupo.add(m); }
  const faroCola = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), luz(0xff3a2a)); faroCola.position.set(0, 3.57, -5.7); grupo.add(faroCola);
  const antena = new THREE.Mesh(placa([[0, 0], [.06, .32], [.16, .32], [.18, 0]], .015), negro); antena.rotation.y = PI / 2; antena.position.set(0, 2.55, -1.0); grupo.add(antena);

  // morro: tomas de aire, escape, spinner dorado y hélice de dos palas torcidas
  for (const s of [-1, 1]) { const toma = new THREE.Mesh(new THREE.CircleGeometry(.09, 16), mate); toma.scale.set(1.3, .8, 1); toma.position.set(s * .25, 1.9, 4.27); grupo.add(toma); }
  const toma2 = new THREE.Mesh(new THREE.CircleGeometry(.1, 16), mate); toma2.scale.set(1.8, .55, 1); toma2.position.set(0, 1.45, 4.24); toma2.rotation.x = .35; grupo.add(toma2);
  grupo.add(barra(new THREE.CylinderGeometry(.035, .04, 1, 10), metal, [-.32, 1.25, 3.4], [-.36, 1.06, 3.05]));
  const helice = new THREE.Group(); helice.position.set(0, 1.7, 4.32);
  const spinner = new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return new THREE.Vector2(.21 * Math.sqrt(1 - t * t) + .001, t * .5); }), 20), oro);
  spinner.rotation.x = PI / 2; helice.add(spinner);
  const pala = (() => { const s = new THREE.Shape(); s.moveTo(-.04, .12); s.quadraticCurveTo(-.08, .45, -.06, .9); s.quadraticCurveTo(0, 1.0, .05, .92); s.quadraticCurveTo(.07, .5, .045, .12); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 1, curveSegments: 8 }); g.translate(0, 0, -.01);
    const p = g.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = .65 - y * .45, x = p.getX(i), z = p.getZ(i); p.setX(i, x * Math.cos(a) - z * Math.sin(a)); p.setZ(i, x * Math.sin(a) + z * Math.cos(a)); const punta = y > .86; col.push(punta ? .83 : .06, punta ? .68 : .06, punta ? .36 : .065); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; })();
  const mPala = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const s of [0, PI]) { const m = new THREE.Mesh(pala, mPala); m.rotation.z = s; m.position.z = .12; helice.add(m); }
  const disco = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0, depthWrite: false })); disco.position.z = .13; helice.add(disco);
  grupo.add(helice);

  // tren: patas de acero de ballesta, llantas con aro, carenados; rueda de nariz con amortiguador
  const llanta = (x, y, z, r) => { const g = new THREE.Group(); g.position.set(x, y, z);
    const t = new THREE.Mesh(new THREE.TorusGeometry(r * .7, r * .3, 10, 20), goma); t.rotation.y = PI / 2; g.add(t);
    const aro = new THREE.Mesh(new THREE.CylinderGeometry(r * .45, r * .45, r * .55, 16), metal); aro.rotation.z = PI / 2; g.add(aro);
    const car = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), negro); car.scale.set(r * .5, r * .82, r * 1.75); car.position.set(0, r * .42, -r * .1); g.add(car); return g; };
  const gPata = new THREE.BoxGeometry(.11, 1, .05);
  for (const s of [-1, 1]) { grupo.add(barra(gPata, negro, [s * .5, 1.18, .38], [s * 1.12, .34, .45])); grupo.add(llanta(s * 1.15, .3, .45, .3));
    const paso = new THREE.Mesh(new THREE.BoxGeometry(.16, .02, .1), metal); paso.position.set(s * .9, .72, .42); grupo.add(paso); }
  grupo.add(barra(new THREE.CylinderGeometry(.05, .05, 1, 10), metal, [0, 1.2, 3.35], [0, .5, 3.42]));
  grupo.add(barra(new THREE.CylinderGeometry(.065, .065, 1, 10), negro, [0, 1.25, 3.33], [0, .82, 3.38]));
  grupo.add(llanta(0, .28, 3.45, .28));

  grupo.traverse(o => { if (o.isMesh && o !== disco && !o.material.transparent) { o.castShadow = true; o.receiveShadow = !baja; } });
  return { grupo, helice, disco };
}
