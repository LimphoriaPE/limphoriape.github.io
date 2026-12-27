// Física de los objetos sueltos: cajones, barriles, costales de café, pacas de pasto, zapallos y pelotas.
// Se empujan caminando, salen volando con la camioneta, la moto o la avioneta, ruedan cuesta abajo, se apilan, chocan entre sí
// y flotan en los ríos. El motor es Jolt Physics (lib/jolt, licencia MIT) y se descarga aparte: si el equipo no puede con él,
// el juego sigue igual que siempre, sin estos objetos.
//
// Cómo convive con los choques que ya tenía el juego:
//  · Paredes, muebles, cercas, pisos, puentes y relieve entran al motor como cosas fijas, pero solo las que están cerca de ti.
//  · Tú y los vehículos entran como cuerpos que el juego mueve (cinemáticos): el manejo y el vuelo no cambian. Lo único que
//    vuelve al juego es el golpe: empujar peso te frena según la masa de cada uno, y un objeto trabado no se atraviesa.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { material } from '../graficos/pbr.js';

const FIJO = 0, SUELTO = 1, MOVIL = 2; // capas de choque
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** masa en kg, medidas en metros. flota: más de 1 flota, menos de 1 se hunde. pisable: te puedes parar encima */
export const TIPOS = {
  cajon: { medio: [.3, .3, .3], masa: 16, roce: .55, rebote: .08, flota: 1.7, pisable: true, tono: [170, 34, .5] },
  barril: { radio: .3, alto: .9, masa: 32, roce: .5, rebote: .12, flota: 1.6, pisable: true, tono: [105, 16, .35] },
  costal: { medio: [.45, .15, .28], masa: 46, roce: .8, rebote: 0, flota: .8, pisable: true, tono: [62, 38, .6] },
  paca: { medio: [.5, .24, .27], masa: 15, roce: .75, rebote: .05, flota: 1.4, pisable: true, tono: [80, 45, .9] },
  zapallo: { bola: .23, masa: 6, roce: .6, rebote: .12, flota: 1.25, tono: [130, 40, .3] },
  pelota: { bola: .19, masa: .7, roce: .55, rebote: .66, flota: 3.5, tono: [210, 22, .12] },
};
const altoMedio = T => T.bola ?? (T.medio ? T.medio[1] : T.alto / 2);

/* ───────── cómo se ven ───────── */
function pintar(geo, color) { const n = geo.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(color); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
const juntar = l => { const g = mergeGeometries(l.map(x => x.index ? x.toNonIndexed() : x)); l.forEach(x => x.dispose()); return g; };
function figuras(tex, normales) {
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const bloque = (w, h, d, x, y, z, col) => pintar(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);
  // cajón: tablas y un marco de listones
  const cajon = [bloque(.55, .55, .55, 0, 0, 0, 0xc9a271)], L = .27, G = .06;
  for (const a of [-L, L]) for (const b of [-L, L]) cajon.push(bloque(.6, G, G, 0, a, b, 0x9a7044), bloque(G, .48, G, a, 0, b, 0x9a7044), bloque(G, G, .48, a, b, 0, 0x8c643a));
  // barril: panza torneada y tres aros de fierro
  const pf = [[0, -.45], [.25, -.45], [.275, -.3], [.3, -.1], [.3, .1], [.275, .3], [.25, .45], [.225, .45], [.225, .41], [0, .41]].map(p => new THREE.Vector2(...p));
  const barril = [pintar(new THREE.LatheGeometry(pf, 14), 0xb58350)]; for (const [y, r] of [[-.31, .283], [0, .307], [.31, .283]]) barril.push(pintar(new THREE.CylinderGeometry(r, r, .055, 14, 1, true).translate(0, y, 0), 0x3b3834));
  // costal: almohada llena de café, con las puntas cosidas
  const costal = new THREE.BoxGeometry(.94, .32, .6, 8, 3, 5), p = costal.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .47, y = p.getY(i) / .16, z = p.getZ(i) / .3, lleno = (1 - x ** 6 * .55) * (1 - z ** 6 * .5); p.setXYZ(i, p.getX(i) * (1 - .07 * z * z), p.getY(i) * lleno + Math.sin(x * 5 + z * 3) * .008, p.getZ(i) * (1 - .1 * x ** 4)); }
  costal.computeVertexNormals();
  const yute = lienzo(256, 128, (g, w, h) => { g.fillStyle = '#b89a68'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const k = ((x * 7 + y * 13 + (x * y) % 11) % 9) / 9; g.fillStyle = (x / 3 + y / 3) % 2 ? `rgba(90,66,34,${.14 + k * .14})` : `rgba(236,214,166,${.1 + k * .12})`; g.fillRect(x, y, 3, 3); }
    g.fillStyle = 'rgba(38,24,12,.82)'; g.textAlign = 'center'; g.font = '700 30px Overlock, serif'; g.fillText('LIMPHORIA', w / 2, 62); g.font = '700 17px Overlock, serif'; g.fillText('CAFÉ · LALAQUIZ', w / 2, 86); });
  // paca de pasto amarrada con dos sogas
  const paja = lienzo(128, 64, (g, w, h) => { g.fillStyle = '#c9ad55'; g.fillRect(0, 0, w, h); for (let i = 0; i < 620; i++) { const x = (i * 53) % w, y = (i * 29 + (i >> 4) * 7) % h, k = i % 5; g.strokeStyle = ['rgba(120,92,30,.5)', 'rgba(238,218,130,.6)', 'rgba(150,130,50,.5)', 'rgba(92,100,40,.35)', 'rgba(250,234,160,.45)'][k]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + k * 2, y + (k - 2) * 1.6); g.stroke(); } });
  const paca = [pintar(new THREE.BoxGeometry(1, .48, .54, 4, 2, 2), 0xffffff)]; for (const x of [-.24, .24]) paca.push(bloque(.03, .5, .56, x, 0, 0, 0x7a5a30));
  // zapallo con gajos y su rabito
  const zap = new THREE.SphereGeometry(.25, 16, 10), q = zap.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 - .09 * Math.pow(Math.abs(Math.sin(Math.atan2(z, x) * 4)), 3); q.setXYZ(i, x * k, y * .86, z * k); } zap.computeVertexNormals();
  const zapallo = [pintar(zap, 0xc8842c), pintar(new THREE.CylinderGeometry(.022, .035, .09, 6).translate(0, .235, 0), 0x5a6a2a)];
  // pelota de cuero con costuras
  const cuero = lienzo(128, 64, (g, w, h) => { g.fillStyle = '#f1ede2'; g.fillRect(0, 0, w, h); g.fillStyle = '#26221e'; for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) { const x = (k + (r % 2) * .5 + .25) * w / 5, y = (r + .5) * h / 3; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(x + Math.sin(i * 1.2566) * 7, y - Math.cos(i * 1.2566) * 7); g.fill(); } });
  const mad = { map: tex.madera, normalMap: normales?.madera || null, vertexColors: true, color: 0xffffff };
  return {
    cajon: [juntar(cajon), material(mad)], barril: [juntar(barril), material(mad)], costal: [costal, material({ map: yute })],
    paca: [juntar(paca), material({ map: paja, vertexColors: true })], zapallo: [juntar(zapallo), material({ vertexColors: true, color: 0xffffff }, { roughness: .65 })], pelota: [new THREE.SphereGeometry(.2, 16, 12), material({ map: cuero }, { roughness: .6 })],
  };
}

/**
 * mundo: { altura, celda(), mitad, COLISION, SUELOS, CASAS, PUENTES, aguaEn, piscina(), salpicar }
 * moviles: [{ g, caja: [[medioX, medioY, medioZ, x, y, z]…], activo() }] vehículos que empujan
 */
export function crearFisica({ escena, mundo, moviles, tex, normales, baja, sombraBaja, alGolpear }) {
  const OBJ = [], figs = figuras(tex, normales), MALLAS = {}, RB = baja ? 75 : 100, RF = RB + 22; // radio con objetos activos y radio con cosas fijas
  let J = null, ji, bi, sis, listo = false, falla = null, P, Q, V, V0, ARRIBA, GRAV, fijos = null, tVuelta = 0, msPaso = 0, sucio = true, tDib = 0;
  const E = { nCerca: 0, activos: 0, golpes: 0 };

  /* ───────── colocar (sin tocar la semilla del mundo) ───────── */
  const n3 = new THREE.Vector3(), q3 = new THREE.Quaternion(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), UNO = new THREE.Vector3(1, 1, 1), EY = new THREE.Vector3(0, 1, 0);
  /** piezas: [tipo, x, nivel del centro (m), z, giro y, acostado] alrededor de (x, z); el grupo entero sigue la inclinación del suelo */
  function grupo(x, z, rot, piezas) {
    const e = 1.2, h = mundo.altura; n3.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); q3.setFromUnitVectors(EY, n3); q4.setFromAxisAngle(EY, rot); q3.multiply(q4);
    const y0 = h(x, z);
    for (const [tipo, lx, ly, lz, ry = 0, tumbado = false] of piezas) {
      v3.set(lx, ly + .012, lz).applyQuaternion(q3); q4.setFromEuler(e3.set(tumbado ? Math.PI / 2 : 0, ry, 0, 'YXZ'));
      const q = q3.clone().multiply(q4), c = { x: x + v3.x, y: y0 + v3.y, z: z + v3.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w };
      OBJ.push({ tipo, T: TIPOS[tipo], casa: c, ...c, cuerpo: null, movido: false, despierto: false, vx: 0, vy: 0, vz: 0, mojado: false, son: 0 });
    }
  }
  function armarMallas() { // una sola llamada de dibujo por tipo de objeto
    for (const t in TIPOS) { const n = OBJ.filter(o => o.tipo === t).length; if (!n) continue; const [g, m] = figs[t], i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; i.castShadow = i.receiveShadow = true; i.count = 0; i.visible = false; i.name = 'suelto-' + t; escena.add(i); MALLAS[t] = i; }
    if (sombraBaja) { const s = new THREE.InstancedMesh(sombraBaja.geometry, sombraBaja.material, 48); s.frustumCulled = false; s.count = 0; s.visible = false; escena.add(s); MALLAS._sombra = s; }
  }

  /* ───────── motor ───────── */
  async function cargar() {
    if (listo || falla) return listo;
    try { const m = await import('../lib/jolt/jolt-physics.wasm.js'); J = await m.default(); iniciar(); listo = true; }
    catch (e) { falla = e; console.warn('Física no disponible', e); }
    return listo;
  }
  function iniciar() {
    const s = new J.JoltSettings(); s.mMaxBodies = 1400; s.mMaxBodyPairs = 2048; s.mMaxContactConstraints = 1024; s.mMaxWorkerThreads = 0;
    const f = new J.ObjectLayerPairFilterTable(3); f.EnableCollision(FIJO, SUELTO); f.EnableCollision(SUELTO, SUELTO); f.EnableCollision(SUELTO, MOVIL);
    const b = new J.BroadPhaseLayerInterfaceTable(3, 2), b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1); b.MapObjectToBroadPhaseLayer(FIJO, b0); b.MapObjectToBroadPhaseLayer(SUELTO, b1); b.MapObjectToBroadPhaseLayer(MOVIL, b1);
    s.mObjectLayerPairFilter = f; s.mBroadPhaseLayerInterface = b; s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(b, 2, f, 3);
    ji = new J.JoltInterface(s); J.destroy(s); J.destroy(b0); J.destroy(b1); sis = ji.GetPhysicsSystem(); bi = sis.GetBodyInterface();
    P = new J.RVec3(0, 0, 0); Q = new J.Quat(0, 0, 0, 1); V = new J.Vec3(0, 0, 0); V0 = new J.Vec3(0, 0, 0); ARRIBA = new J.Vec3(0, 1, 0); GRAV = new J.Vec3(0, -9.81, 0); sis.SetGravity(GRAV);
    for (const t in TIPOS) { const T = TIPOS[t]; T.forma = T.bola ? new J.SphereShape(T.bola) : T.medio ? caja(...T.medio, t === 'costal' ? .09 : .025) : new J.CylinderShape(T.alto / 2, T.radio, .03); T.forma.AddRef(); }
    indexarFijos();
  }
  const caja = (a, b, c, r = .04) => { a = Math.max(a, .05); b = Math.max(b, .05); c = Math.max(c, .05); const v = new J.Vec3(a, b, c), s = new J.BoxShape(v, Math.min(r, Math.min(a, b, c) * .9)); J.destroy(v); return s; };
  function crear(forma, x, y, z, qx, qy, qz, qw, tipo, capa, ajustar) {
    P.Set(x, y, z); Q.Set(qx, qy, qz, qw); const c = new J.BodyCreationSettings(forma, P, Q, tipo, capa); ajustar?.(c); const b = bi.CreateBody(c); J.destroy(c); return b;
  }
  const quitar = b => { const id = b.GetID(); if (bi.IsAdded(id)) bi.RemoveBody(id); bi.DestroyBody(id); };

  /* ───────── cosas fijas: solo las de tu alrededor ───────── */
  const CEL = 40, llave = (x, z) => Math.floor(x / CEL) + ',' + Math.floor(z / CEL), PUESTOS = new Map(), ROCAS = []; let terreno = null, tRoca = 0, cx = 1e9, cz = 1e9, pend = [];
  function indexarFijos() {
    fijos = new Map(); const poner = f => { const k = llave(f.x, f.z); (fijos.get(k) || fijos.set(k, []).get(k)).push(f); }, giro = (c, s) => { const a = Math.atan2(s, c) / 2; return [0, Math.sin(a), 0, Math.cos(a)]; };
    for (const c of mundo.COLISION) { if (c.roca) { ROCAS.push({ c, b: null, x: 0, z: 0 }); continue; } if (c.carro) continue; const m = Math.min(c.m ?? .22, c.w - .05, c.d - .05), y = mundo.altura(c.x, c.z), a = c.y0 ?? y - 2, b = c.y1 ?? c.top ?? y + 4; if (b - a < .1) continue;
      poner({ x: c.x, z: c.z, y: (a + b) / 2, m: [c.w - Math.max(0, m), (b - a) / 2, c.d - Math.max(0, m)], q: giro(c.c, c.s) }); }
    for (const c of mundo.CASAS) poner({ x: c.x, z: c.z, y: c.piso + c.h + .1, m: [c.w / 2, .1, c.d / 2], q: giro(c.c, c.s) }); // techo
    for (const s of mundo.SUELOS) { const inc = -Math.atan2(s.y1 - s.y0, 2 * s.d), g = giro(s.c, s.s); q3.set(...g); q4.setFromAxisAngle(v3.set(1, 0, 0), inc); q3.multiply(q4); v3.set(0, -.2, 0).applyQuaternion(q3);
      poner({ x: s.x + v3.x, z: s.z + v3.z, y: (s.y0 + s.y1) / 2 + v3.y, m: [s.w, .2, Math.hypot(s.d, (s.y1 - s.y0) / 2)], q: q3.toArray() }); }
    for (const p of mundo.PUENTES) for (const g of p.seg) { const L = Math.hypot(g.bx - g.ax, g.bz - g.az) || .01; q3.setFromEuler(e3.set(-Math.atan2(g.yb - g.ya, L), Math.atan2(g.bx - g.ax, g.bz - g.az), 0, 'YXZ')); v3.set(0, -.2, 0).applyQuaternion(q3);
      poner({ x: (g.ax + g.bx) / 2 + v3.x, z: (g.az + g.bz) / 2 + v3.z, y: (g.ya + g.yb) / 2 + v3.y, m: [g.half, .2, L / 2 + .05], q: q3.toArray() }); }
  }
  function relieve(x, z) { // el mismo relieve que se ve, triángulo por triángulo
    const C = mundo.celda(), M = mundo.mitad, n = Math.round(M * 2 / C), c0 = clamp(Math.floor((x - RF + M) / C), 0, n - 1), c1 = clamp(Math.floor((x + RF + M) / C), 0, n - 1), r0 = clamp(Math.floor((z - RF + M) / C), 0, n - 1), r1 = clamp(Math.floor((z + RF + M) / C), 0, n - 1);
    const t = new J.TriangleList(), W = c1 - c0 + 2, alt = []; for (let r = r0; r <= r1 + 1; r++) for (let c = c0; c <= c1 + 1; c++) alt.push(mundo.altura(c * C - M, r * C - M));
    t.resize((c1 - c0 + 1) * (r1 - r0 + 1) * 2); let k = 0;
    const vert = (T, i, c, r) => { const v = T.get_mV(i); v.x = c * C - M; v.y = alt[(r - r0) * W + c - c0]; v.z = r * C - M; };
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { let T = t.at(k++); vert(T, 0, c, r); vert(T, 1, c, r + 1); vert(T, 2, c + 1, r); T = t.at(k++); vert(T, 0, c, r + 1); vert(T, 1, c + 1, r + 1); vert(T, 2, c + 1, r); }
    const s = new J.MeshShapeSettings(t), forma = s.Create().Get(), b = crear(forma, 0, 0, 0, 0, 0, 0, 1, J.EMotionType_Static, FIJO, c => { c.mFriction = .75; }); bi.AddBody(b.GetID(), J.EActivation_DontActivate);
    J.destroy(s); J.destroy(t); if (terreno) quitar(terreno); terreno = b;
  }
  function zona(x, z) { // al avanzar 20 m se renueva lo que hay alrededor
    if (Math.hypot(x - cx, z - cz) < 20) return; cx = x; cz = z; relieve(x, z); pend.length = 0;
    for (const [f, b] of PUESTOS) if (Math.hypot(f.x - x, f.z - z) > RF + 14) { quitar(b); PUESTOS.delete(f); }
    const R = Math.ceil(RF / CEL), kx = Math.floor(x / CEL), kz = Math.floor(z / CEL); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const f of fijos.get((kx + i) + ',' + (kz + j)) || []) if (!PUESTOS.has(f) && Math.hypot(f.x - x, f.z - z) < RF) pend.push(f);
  }
  function ponerFijos(max) { for (let k = 0; k < max && pend.length; k++) { const f = pend.pop(), b = crear(caja(...f.m), f.x, f.y, f.z, ...f.q, J.EMotionType_Static, FIJO, c => { c.mFriction = .7; }); bi.AddBody(b.GetID(), J.EActivation_DontActivate); PUESTOS.set(f, b); } }
  function rocas(dt) { // los peñascos del monte cambian de sitio al caminar (graficos/geometria.js)
    if ((tRoca -= dt) > 0) return; tRoca = .5; for (const r of ROCAS) { const c = r.c, va = Math.hypot(c.x - cx, c.z - cz) < RF; if (r.b && (!va || c.x !== r.x || c.z !== r.z)) { quitar(r.b); r.b = null; } if (!va || r.b) continue;
      r.x = c.x; r.z = c.z; const a = Math.atan2(c.s, c.c) / 2; r.b = crear(caja(c.w - .1, 2, c.d - .1), c.x, mundo.altura(c.x, c.z), c.z, 0, Math.sin(a), 0, Math.cos(a), J.EMotionType_Static, FIJO); bi.AddBody(r.b.GetID(), J.EActivation_DontActivate); } }
  function soltarZona() { if (cx > 1e8) return; cx = cz = 1e9; pend.length = 0; for (const b of PUESTOS.values()) quitar(b); PUESTOS.clear(); for (const r of ROCAS) if (r.b) { quitar(r.b); r.b = null; } if (terreno) quitar(terreno); terreno = null; for (const o of OBJ) guardarCuerpo(o); for (const m of MOV) if (m.b) { quitar(m.b); m.b = null; } }

  /* ───────── objetos ───────── */
  function darCuerpo(o) { const T = o.T; o.cuerpo = crear(T.forma, o.x, o.y, o.z, o.qx, o.qy, o.qz, o.qw, J.EMotionType_Dynamic, SUELTO, c => { c.mFriction = T.roce; c.mRestitution = T.rebote; c.mLinearDamping = .06; c.mAngularDamping = T.bola ? .7 : .15; c.mMaxLinearVelocity = 32; c.mMaxAngularVelocity = 24;
      c.mMotionQuality = J.EMotionQuality_LinearCast; c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = T.masa; });
    bi.AddBody(o.cuerpo.GetID(), o.despierto ? J.EActivation_Activate : J.EActivation_DontActivate); o.vx = o.vy = o.vz = 0; }
  function guardarCuerpo(o) { if (!o.cuerpo) return; o.despierto = o.cuerpo.IsActive(); quitar(o.cuerpo); o.cuerpo = null; }
  function leer(o) { const p = o.cuerpo.GetPosition(), q = o.cuerpo.GetRotation(); o.x = p.GetX(); o.y = p.GetY(); o.z = p.GetZ(); o.qx = q.GetX(); o.qy = q.GetY(); o.qz = q.GetZ(); o.qw = q.GetW(); }
  function aCasa(o) { Object.assign(o, o.casa); o.movido = o.despierto = o.mojado = false; sucio = true; }

  /* ───────── lo que mueve el juego: tú y los vehículos ───────── */
  const MOV = moviles.map(m => ({ ...m, b: null, x: 0, y: 0, z: 0, forma: null })), YO = { b: null, x: 0, y: 0, z: 0, yo: true, forma: null }; MOV.push(YO);
  function formaDe(m) {
    if (m.forma) return m.forma; let s;
    const v = new J.Vec3(0, 0, 0), i = new J.Quat(0, 0, 0, 1);
    if (m.yo || m.caja.length === 1) { const [a, b, d, x, y, z] = m.yo ? [0, 0, 0, 0, .98, 0] : m.caja[0]; v.Set(x, y, z); const c = new J.RotatedTranslatedShapeSettings(v, i, m.yo ? new J.CapsuleShapeSettings(.5, .33) : new J.BoxShapeSettings(new J.Vec3(a, b, d), .04)); s = c.Create().Get(); s.AddRef(); J.destroy(c); }
    else { const c = new J.StaticCompoundShapeSettings(); for (const [a, b, d, x, y, z] of m.caja) { v.Set(x, y, z); c.AddShapeShape(v, i, caja(a, b, d), 0); } s = c.Create().Get(); s.AddRef(); J.destroy(c); }
    J.destroy(v); J.destroy(i); return m.forma = s;
  }
  function mover(m, vivo, x, y, z, q, dt, foco) {
    if (!vivo || Math.hypot(x - foco.x, z - foco.z) > RB) { if (m.b) { quitar(m.b); m.b = null; } return; }
    if (!m.b) { m.b = crear(formaDe(m), x, y, z, q.x, q.y, q.z, q.w, J.EMotionType_Kinematic, MOVIL, c => { c.mFriction = m.yo ? .35 : .5; }); bi.AddBody(m.b.GetID(), J.EActivation_DontActivate); }
    else { const d = Math.hypot(x - m.x, y - m.y, z - m.z), id = m.b.GetID(); P.Set(x, y, z); Q.Set(q.x, q.y, q.z, q.w);
      if (d > 5) { bi.SetPositionAndRotation(id, P, Q, J.EActivation_DontActivate); V.Set(0, 0, 0); bi.SetLinearAndAngularVelocity(id, V, V); } // apareció en otro lado: no barre lo que hay en medio
      else if (d > 1e-4 || m.quieto === 0) { bi.MoveKinematic(id, P, Q, dt); m.quieto = d > 1e-4 ? 0 : 1; } }
    m.x = x; m.y = y; m.z = z;
  }

  /* ───────── cada cuadro ───────── */
  /** yo: { pos, vel, pie: a pie y en tierra, veh: { masa, v, dir: [x, z], radio, frenar(dv) } | null } */
  function paso(dt, foco, yo, camara) {
    if (!listo || dt <= 0) return; const t0 = performance.now(); let cerca = false; E.nCerca = E.activos = 0;
    if ((tVuelta += dt) > 1) { tVuelta = 0; for (const o of OBJ) if (o.movido && !o.cuerpo && Math.hypot(o.x - foco.x, o.z - foco.z) > 220 && Math.hypot(o.casa.x - foco.x, o.casa.z - foco.z) > 220) aCasa(o); } // si te vas lejos, vuelve a su sitio
    const bajo = foco.y - mundo.altura(foco.x, foco.z) < 70;
    if (bajo) for (const o of OBJ) if (Math.abs(o.x - foco.x) < RB + 25 && Math.abs(o.z - foco.z) < RB + 25) { cerca = true; break; }
    if (!cerca) { soltarZona(); dibujar(dt, camara); msPaso = performance.now() - t0; return; } // nada cerca: no gasta nada
    zona(foco.x, foco.z); ponerFijos(40); rocas(dt); const firme = !pend.length;
    for (const m of MOV) if (!m.yo) mover(m, m.activo(), m.g.position.x, m.g.position.y, m.g.position.z, m.g.quaternion, dt, foco);
    mover(YO, !!yo.pie, yo.pos.x, yo.pos.y, yo.pos.z, q4.identity(), dt, foco);
    for (const o of OBJ) {
      const d = Math.hypot(o.x - foco.x, o.z - foco.z); if (o.cuerpo ? d > RB + 8 : !firme || d > RB) { if (o.cuerpo) guardarCuerpo(o); continue; }
      if (!o.cuerpo) darCuerpo(o); E.nCerca++; if (!o.cuerpo.IsActive()) { o.vx = o.vy = o.vz = 0; continue; }
      const a = agua(o); if (a) { P.Set(o.x, a.y, o.z); V.Set(a.cx, 0, a.cz); o.cuerpo.ApplyBuoyancyImpulse(P, ARRIBA, o.T.flota, .6, .08, V, GRAV, dt); if (!o.mojado) { o.mojado = true; if (o.vy < -1.2) mundo.salpicar(o.x, a.y - .1, o.z, 6 + Math.min(10, -o.vy * 2)); } } else o.mojado = false;
    }
    ji.Step(dt, clamp(Math.ceil(dt * 60 - .2), 1, 3));
    let freno = 0, golpes = 0;
    for (const o of OBJ) {
      const b = o.cuerpo; if (!b || !b.IsActive()) continue; E.activos++; const v = b.GetLinearVelocity(), vx = v.GetX(), vy = v.GetY(), vz = v.GetZ(), dx = vx - o.vx, dy = vy - o.vy + 9.81 * dt, dz = vz - o.vz, dv = Math.hypot(dx, dy, dz);
      leer(o); o.vx = vx; o.vy = vy; o.vz = vz; sucio = true; if (!o.movido && Math.hypot(o.x - o.casa.x, o.y - o.casa.y, o.z - o.casa.z) > .3) o.movido = true;
      if ((o.son -= dt) < 0 && dv > 1.3 && golpes < 4) { golpes++; o.son = .11; E.golpes++; alGolpear?.(o, dv); }
      // lo que gana el objeto lo pierde quien lo empuja
      const w = yo.veh; if (w) { const px = o.x - w.x, pz = o.z - w.z; if (px * px + pz * pz < w.radio * w.radio && Math.abs(o.y - w.y) < 4) { const g = dx * w.dir[0] + dz * w.dir[1]; if (g > .05) freno += o.T.masa * g / w.masa; } }
      else if (yo.pie) { const px = o.x - yo.pos.x, pz = o.z - yo.pos.z, h = Math.hypot(px, pz), r = .4 + (o.T.bola ?? .62); if (h < r + .15 && o.y > yo.pos.y - .3 && o.y < yo.pos.y + 2) { const vh = Math.hypot(yo.vel.x, yo.vel.z);
        if (vh > .5) { const g = (dx * yo.vel.x + dz * yo.vel.z) / vh; if (g > .02) freno += o.T.masa * g / 78; if (o.tipo === 'pelota' && g > 1.2) { V.Set(vx + yo.vel.x * .35, Math.max(vy, 0) + 1.2 + vh * .36, vz + yo.vel.z * .35); bi.SetLinearVelocity(b.GetID(), V); o.vx = V.GetX(); o.vy = V.GetY(); o.vz = V.GetZ(); } } } } // patada: la pelota se levanta
      const s = mundo.altura(o.x, o.z); if (o.y < s - .35 && !(o.y > s - 6 && enPiso(o))) { P.Set(o.x, s + altoMedio(o.T) + .1, o.z); V.Set(0, 0, 0); bi.SetPosition(b.GetID(), P, J.EActivation_Activate); bi.SetLinearVelocity(b.GetID(), V); o.vx = o.vy = o.vz = 0; } // por si algo se colara bajo el suelo
    }
    if (freno > 0) { if (yo.veh) yo.veh.frenar(Math.min(freno, Math.abs(yo.veh.v) * .4)); else { const vh = Math.hypot(yo.vel.x, yo.vel.z), k = 1 - Math.min(.55, freno / Math.max(vh, .1)); yo.vel.x *= k; yo.vel.z *= k; } }
    if (yo.pie) destrabar(yo.pos);
    dibujar(dt, camara); msPaso = performance.now() - t0;
  }
  const PIS = { y: 0, cx: 0, cz: 0 };
  function agua(o) { const ps = mundo.piscina(); if (ps && ps.dentro(o.x, o.z)) { if (o.y - .5 > ps.sup) return null; PIS.y = ps.sup; PIS.cx = PIS.cz = 0; return PIS; } const w = mundo.aguaEn(o.x, o.z); if (!(w.profundidad > .08) || o.y - .5 > w.superficieY) return null; PIS.y = w.superficieY; PIS.cx = w.corriente?.x || 0; PIS.cz = w.corriente?.z || 0; return PIS; }
  const enPiso = o => mundo.SUELOS.some(s => { const dx = o.x - s.x, dz = o.z - s.z; return Math.abs(dx * s.c - dz * s.s) < s.w && Math.abs(dx * s.s + dz * s.c) < s.d; });

  /* un objeto trabado contra una pared no se atraviesa: te detiene a ti */
  const loc = new THREE.Vector3(), qi = new THREE.Quaternion();
  function destrabar(p) {
    for (const o of OBJ) { if (!o.cuerpo || o.tipo === 'pelota' || Math.abs(o.x - p.x) > 1.1 || Math.abs(o.z - p.z) > 1.1 || o.y > p.y + 1.9 || o.y < p.y - .3) continue; const T = o.T; qi.set(-o.qx, -o.qy, -o.qz, o.qw); let peor = 0, nx = 0, nz = 0;
      for (const h of [.4, .9, 1.4]) { loc.set(p.x - o.x, p.y + h - o.y, p.z - o.z).applyQuaternion(qi); const lx = loc.x, ly = loc.y, lz = loc.z;
        if (T.bola) loc.multiplyScalar(Math.min(1, T.bola / (loc.length() || 1))); else if (T.medio) loc.set(clamp(lx, -T.medio[0], T.medio[0]), clamp(ly, -T.medio[1], T.medio[1]), clamp(lz, -T.medio[2], T.medio[2])); else { const r = Math.hypot(lx, lz), k = Math.min(1, T.radio / (r || 1)); loc.set(lx * k, clamp(ly, -T.alto / 2, T.alto / 2), lz * k); }
        loc.set(lx - loc.x, ly - loc.y, lz - loc.z); const dentro = loc.lengthSq() < 1e-6; loc.applyQuaternion(qi.set(o.qx, o.qy, o.qz, o.qw)); qi.set(-o.qx, -o.qy, -o.qz, o.qw);
        if (Math.abs(loc.y) > .3) continue; let hx = loc.x, hz = loc.z, d = Math.hypot(hx, hz); if (dentro || d < 1e-3) { hx = p.x - o.x; hz = p.z - o.z; const L = Math.hypot(hx, hz) || 1; hx /= L; hz /= L; d = 0; } else { hx /= d; hz /= d; }
        const hondo = .33 - .05 - d; if (hondo > peor) { peor = hondo; nx = hx; nz = hz; } }
      if (peor > 0) { p.x += nx * Math.min(peor, .25); p.z += nz * Math.min(peor, .25); } }
  }
  /** altura del objeto sobre el que puedes pararte en (x, z), o -Infinity. y: tus pies */
  let rayo = null, choque = null;
  function apoyo(x, z, y) {
    if (!listo || !E.nCerca) return -Infinity; let r = -Infinity;
    for (const o of OBJ) { if (!o.cuerpo || !o.T.pisable || Math.abs(o.x - x) > .75 || Math.abs(o.z - z) > .75 || o.y > y + .6 || o.y < y - 1.4) continue; if (o.vx * o.vx + o.vz * o.vz > 2.5) continue;
      rayo ??= new J.RRayCast(); choque ??= new J.RayCastResult(); P.Set(x, y + .42, z); V.Set(0, -1.6, 0); rayo.mOrigin = P; rayo.mDirection = V; choque.Reset(); o.cuerpo.GetTransformedShape().CastRay(rayo, choque); const f = choque.mFraction; if (f > .001 && f < 1) r = Math.max(r, y + .42 - 1.6 * f); }
    return r;
  }

  /* ───────── dibujo ───────── */
  const VISTA = baja ? 110 : 190; let ux = 1e9, uz = 1e9;
  function dibujar(dt, c) {
    tDib += dt; if (!sucio && Math.hypot(c.x - ux, c.z - uz) < 6) return; if (!sucio && tDib < .2) return; tDib = 0; sucio = false; ux = c.x; uz = c.z; const n = {}; let ns = 0; const S = MALLAS._sombra;
    for (const o of OBJ) { if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 > VISTA * VISTA) continue; const M = MALLAS[o.tipo], k = n[o.tipo] = (n[o.tipo] ?? -1) + 1; m4.compose(v3.set(o.x, o.y, o.z), q3.set(o.qx, o.qy, o.qz, o.qw), UNO); M.setMatrixAt(k, m4);
      if (S?.userData.usar && ns < 48 && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 2500) { const s = mundo.altura(o.x, o.z); if (o.y - s < 2) { m4.makeScale(1.05, 1, 1.05).setPosition(o.x, s + .05, o.z); S.setMatrixAt(ns++, m4); } } }
    for (const t in TIPOS) { const M = MALLAS[t]; if (!M) continue; M.count = (n[t] ?? -1) + 1; M.visible = M.count > 0; M.instanceMatrix.needsUpdate = true; }
    if (S) { S.count = ns; S.visible = ns > 0; S.instanceMatrix.needsUpdate = true; }
  }
  return { OBJ, grupo, armar: armarMallas, cargar, paso, apoyo, MALLAS, E, TIPOS, get listo() { return listo; }, get falla() { return falla; }, get ms() { return msPaso; }, get fijos() { return PUESTOS.size; }, get memoria() { return J ? J.HEAPU8.length : 0; },
    sombras(v) { if (MALLAS._sombra) MALLAS._sombra.userData.usar = v; sucio = true; }, alInicio() { for (const o of OBJ) { if (o.cuerpo) { quitar(o.cuerpo); o.cuerpo = null; } aCasa(o); } }, get mallas() { return Object.values(MALLAS); } };
}
