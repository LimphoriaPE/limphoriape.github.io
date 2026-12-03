/**
 * tigreCachorro.js — Cachorro de tigre 3D procedural para Three.js (r150+)
 * ------------------------------------------------------------------------
 * Sin modelos externos: toda la geometría y las texturas (rayas, cara, cola)
 * se generan por código. Estilo "stylized / cute": cabeza y patas grandes,
 * cuerpo corto, ojos expresivos.
 *
 * USO:
 *   import { crearTigreCachorro } from './tigreCachorro.js';
 *   const tigre = crearTigreCachorro(THREE, { calidad: 'alta', escala: 1 });
 *   scene.add(tigre.grupo);
 *   // en tu loop:
 *   tigre.update(delta, velocidad);   // velocidad en m/s (0 = quieto)
 *
 * Opciones:
 *   calidad : 'baja' | 'media' | 'alta'  (segmentos y tamaño de textura → celulares)
 *   escala  : tamaño global (1 ≈ cachorro de 0.9 m de largo)
 *   sombras : true/false (castShadow en todas las piezas)
 */

export function crearTigreCachorro(THREE, opciones = {}) {
  const { calidad = 'media', escala = 1, sombras = true } = opciones;
  const Q = { baja: { seg: 14, tex: 256 }, media: { seg: 24, tex: 512 }, alta: { seg: 36, tex: 1024 } }[calidad] || { seg: 24, tex: 512 };

  // ───────────────────────── PALETA ─────────────────────────
  const C = {
    naranja: '#e8892e', naranjaClaro: '#f3a548', crema: '#fbf3e4',
    negro: '#1c1410', rosa: '#d98a8a', ambar: '#e0a526',
  };

  // ───────────────────── UTILIDADES CANVAS ─────────────────────
  const rand = semilla(7);
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function aTextura(c) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping;
    return t;
  }
  // "Pincelada" que se afina: así las rayas se ven orgánicas y no como franjas perfectas
  function pincel(ctx, pts, grosorIni, grosorFin, W) {
    ctx.fillStyle = C.negro;
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = bezier(pts, t);
      const r = grosorIni + (grosorFin - grosorIni) * t;
      for (const dx of [0, -W, W]) { ctx.beginPath(); ctx.arc(p[0] + dx, p[1], Math.max(r, 0.5), 0, Math.PI * 2); ctx.fill(); }
    }
  }

  // ── Textura del cuerpo (esfera rotada: u alrededor del cuerpo, v de adelante hacia atrás)
  //    u=0.75 → lomo (columna) | u=0.25 → panza
  function texturaCuerpo() {
    const W = Q.tex, H = Q.tex / 2;
    const [c, ctx] = canvas(W, H);
    // degradado: lomo más oscuro, costados naranja, panza crema
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0.00, C.naranjaClaro);
    g.addColorStop(0.13, C.crema); g.addColorStop(0.37, C.crema);
    g.addColorStop(0.50, C.naranjaClaro);
    g.addColorStop(0.75, C.naranja);
    g.addColorStop(1.00, C.naranjaClaro);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // ruido de pelaje
    pelaje(ctx, W, H, 0.06);
    // rayas: salen del lomo y bajan por ambos costados, afinándose
    const nRayas = 11;
    for (let i = 0; i < nRayas; i++) {
      const y = H * (0.16 + 0.78 * (i / (nRayas - 1))) + (rand() - 0.5) * H * 0.03;
      const g0 = W * 0.011 * (0.8 + rand() * 0.5);
      for (const lado of [-1, 1]) {
        const largo = W * (0.2 + rand() * 0.09);
        const curva = H * (0.03 + rand() * 0.03) * (rand() < 0.5 ? 1 : -1);
        pincel(ctx, [
          [W * 0.75, y],
          [W * 0.75 + lado * largo * 0.5, y + curva],
          [W * 0.75 + lado * largo, y + curva * 0.3 + H * 0.02],
        ], g0, 0.6, W);
        // horquilla (algunas rayas se dividen como en los tigres reales)
        if (rand() < 0.35) {
          pincel(ctx, [
            [W * 0.75 + lado * largo * 0.45, y + curva * 0.8],
            [W * 0.75 + lado * largo * 0.7, y + curva * 1.6 + H * 0.03],
            [W * 0.75 + lado * largo * 0.85, y + curva * 1.4 + H * 0.05],
          ], g0 * 0.7, 0.5, W);
        }
      }
    }
    return aTextura(c);
  }

  // ── Textura de la cabeza (esfera normal: u=0.25 → frente, v=0 → coronilla)
  function texturaCabeza() {
    const W = Q.tex, H = Q.tex / 2;
    const [c, ctx] = canvas(W, H);
    ctx.fillStyle = C.naranja; ctx.fillRect(0, 0, W, H);
    // parte baja de la cara y mejillas más claras
    const g = ctx.createLinearGradient(0, H * 0.45, 0, H);
    g.addColorStop(0, 'rgba(251,243,228,0)'); g.addColorStop(0.45, C.crema); g.addColorStop(1, C.crema);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    pelaje(ctx, W, H, 0.05);
    const fx = W * 0.25; // frente
    // manchas blancas sobre los ojos ("cejas")
    ctx.fillStyle = C.crema;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(fx + s * W * 0.045, H * 0.36, W * 0.028, H * 0.035, 0, 0, Math.PI * 2); ctx.fill(); }
    // rayas de la frente (patrón tipo "王")
    pincel(ctx, [[fx, H * 0.12], [fx + 2, H * 0.2], [fx, H * 0.3]], W * 0.007, 1, W);
    for (const s of [-1, 1]) {
      pincel(ctx, [[fx + s * W * 0.018, H * 0.15], [fx + s * W * 0.03, H * 0.21], [fx + s * W * 0.022, H * 0.28]], W * 0.005, 1, W);
      pincel(ctx, [[fx + s * W * 0.05, H * 0.1], [fx + s * W * 0.06, H * 0.17], [fx + s * W * 0.05, H * 0.24]], W * 0.006, 1, W);
    }
    // rayas de las mejillas (horizontales hacia atrás)
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const y = H * (0.45 + k * 0.08);
        pincel(ctx, [[fx + s * W * 0.1, y], [fx + s * W * 0.16, y - H * 0.02], [fx + s * W * 0.21, y + H * 0.02]], W * 0.008, 0.8, W);
      }
    }
    // rayas de la nuca
    for (let k = 0; k < 4; k++) {
      const x = W * 0.75 + (k - 1.5) * W * 0.05;
      pincel(ctx, [[x, H * 0.08], [x + W * 0.01, H * 0.2], [x, H * 0.34]], W * 0.008, 1, W);
    }
    return aTextura(c);
  }

  // ── Textura con anillos (patas y cola): v a lo largo de la pieza
  function texturaAnillos(nAnillos, puntaNegra, parcial) {
    const W = Q.tex / 2, H = Q.tex / 2;
    const [c, ctx] = canvas(W, H);
    ctx.fillStyle = C.naranja; ctx.fillRect(0, 0, W, H);
    if (parcial) { // lado interno de la pata más claro
      const g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, C.crema); g.addColorStop(0.3, 'rgba(251,243,228,0)'); g.addColorStop(0.7, 'rgba(251,243,228,0)'); g.addColorStop(1, C.crema);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    pelaje(ctx, W, H, 0.05);
    for (let i = 0; i < nAnillos; i++) {
      const y = H * (0.12 + 0.76 * i / Math.max(nAnillos - 1, 1));
      const x0 = parcial ? W * 0.12 : 0, x1 = parcial ? W * 0.88 : W;
      pincel(ctx, [[x0, y], [(x0 + x1) / 2, y + H * 0.03], [x1, y]], H * 0.025, H * 0.01, W);
    }
    if (puntaNegra) { ctx.fillStyle = C.negro; ctx.fillRect(0, H * 0.86, W, H * 0.14); }
    return aTextura(c);
  }

  function pelaje(ctx, W, H, intensidad) {
    const n = Math.floor(W * H * 0.004);
    for (let i = 0; i < n; i++) {
      const x = rand() * W, y = rand() * H, l = 2 + rand() * 4;
      ctx.strokeStyle = rand() < 0.5 ? `rgba(255,255,255,${intensidad})` : `rgba(60,25,0,${intensidad})`;
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 2, y + l); ctx.stroke();
    }
  }

  // ───────────────────────── MATERIALES ─────────────────────────
  const std = (p) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...p });
  const M = {
    cuerpo: std({ map: texturaCuerpo() }),
    cabeza: std({ map: texturaCabeza() }),
    pata: std({ map: texturaAnillos(3, false, true) }),
    cola: std({ map: texturaAnillos(5, true, false) }),
    crema: std({ color: C.crema }),
    naranja: std({ color: C.naranja }),
    negro: std({ color: C.negro, roughness: 0.6 }),
    rosa: std({ color: C.rosa, roughness: 0.5 }),
    iris: std({ color: C.ambar, roughness: 0.25, emissive: '#3a2400', emissiveIntensity: 0.3 }),
    pupila: std({ color: '#050505', roughness: 0.2 }),
    brillo: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  };

  // ───────────────────────── GEOMETRÍA ─────────────────────────
  const S = Q.seg;
  const esfera = (r) => new THREE.SphereGeometry(r, S, Math.round(S * 0.75));
  const malla = (geo, mat) => { const m = new THREE.Mesh(geo, mat); if (sombras) { m.castShadow = true; m.receiveShadow = true; } return m; };

  const grupo = new THREE.Group(); grupo.name = 'TigreCachorro';
  const raiz = new THREE.Group(); grupo.add(raiz); // se mueve con el "bob" al caminar

  // CUERPO ─ esfera rotada para que el polo apunte hacia adelante (+Z)
  const geoCuerpo = esfera(0.5); geoCuerpo.rotateX(Math.PI / 2);
  const cuerpo = malla(geoCuerpo, M.cuerpo);
  cuerpo.scale.set(0.42, 0.4, 0.58); cuerpo.position.set(0, 0.42, 0);
  raiz.add(cuerpo);
  // pecho (le da forma de cachorro rechoncho)
  const pecho = malla(esfera(0.2), M.crema); pecho.scale.set(0.9, 1, 0.8); pecho.position.set(0, 0.38, 0.2); raiz.add(pecho);

  // CABEZA
  const cuello = new THREE.Group(); cuello.position.set(0, 0.55, 0.28); raiz.add(cuello);
  const cabeza = new THREE.Group(); cabeza.position.set(0, 0.08, 0.1); cuello.add(cabeza);
  const craneo = malla(esfera(0.2), M.cabeza); craneo.scale.set(1.08, 0.95, 1.0); cabeza.add(craneo);
  // mejillas esponjosas
  for (const s of [-1, 1]) {
    const mej = malla(esfera(0.09), M.crema); mej.scale.set(1.1, 0.8, 0.9); mej.position.set(s * 0.13, -0.08, 0.06); cabeza.add(mej);
  }
  // hocico
  const hocico = malla(esfera(0.085), M.crema); hocico.scale.set(1.25, 0.8, 0.9); hocico.position.set(0, -0.07, 0.16); cabeza.add(hocico);
  const menton = malla(esfera(0.05), M.crema); menton.position.set(0, -0.13, 0.13); cabeza.add(menton);
  // nariz (triángulo redondeado)
  const geoNariz = new THREE.SphereGeometry(0.03, 16, 12); geoNariz.scale(1.3, 0.8, 0.8);
  const nariz = malla(geoNariz, M.rosa); nariz.position.set(0, -0.035, 0.235); cabeza.add(nariz);
  // línea de la boca
  for (const s of [-1, 1]) {
    const boca = malla(new THREE.TorusGeometry(0.025, 0.004, 6, 12, Math.PI), M.negro);
    boca.rotation.set(0, 0, Math.PI); boca.position.set(s * 0.024, -0.085, 0.228); cabeza.add(boca);
  }
  // bigotes
  const matBigote = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const pts = [new THREE.Vector3(s * 0.07, -0.06 - k * 0.015, 0.2), new THREE.Vector3(s * 0.24, -0.04 - k * 0.04, 0.17)];
    cabeza.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), matBigote));
  }
  // OJOS (iris ámbar + pupila + brillo) — grandes para que se vea tierno
  const ojos = [];
  for (const s of [-1, 1]) {
    const ojo = new THREE.Group(); ojo.position.set(s * 0.075, 0.025, 0.165); ojo.rotation.y = s * 0.35; cabeza.add(ojo);
    const blanco = malla(esfera(0.042), M.negro); blanco.scale.set(1, 1, 0.55); ojo.add(blanco); // borde oscuro
    const iris = malla(esfera(0.036), M.iris); iris.scale.set(1, 1, 0.5); iris.position.z = 0.008; ojo.add(iris);
    const pupila = malla(esfera(0.02), M.pupila); pupila.scale.set(0.75, 1.15, 0.5); pupila.position.z = 0.016; ojo.add(pupila);
    const brillo = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), M.brillo); brillo.position.set(s * -0.01, 0.012, 0.028); ojo.add(brillo);
    ojos.push(ojo);
  }
  // OREJAS (redondas: frente naranja con interior crema, parte trasera negra con mancha blanca)
  const orejas = [];
  for (const s of [-1, 1]) {
    const oreja = new THREE.Group(); oreja.position.set(s * 0.12, 0.15, -0.03); oreja.rotation.set(-0.1, s * 0.25, s * -0.4); cabeza.add(oreja);
    const base = malla(esfera(0.06), M.naranja); base.scale.set(1, 1, 0.4); oreja.add(base);
    const atras = malla(esfera(0.058), M.negro); atras.scale.set(1, 1, 0.3); atras.position.z = -0.012; oreja.add(atras);
    const interior = malla(esfera(0.04), M.crema); interior.scale.set(1, 1, 0.25); interior.position.set(0, -0.005, 0.016); oreja.add(interior);
    const mancha = malla(esfera(0.022), M.crema); mancha.scale.set(1, 1, 0.3); mancha.position.set(0, 0.005, -0.028); oreja.add(mancha);
    orejas.push(oreja);
  }

  // PATAS — grupo pivote en la cadera para poder animar
  const patas = [];
  const posPatas = [[0.12, 0.42, 0.2, 0], [-0.12, 0.42, 0.2, Math.PI], [0.13, 0.42, -0.2, Math.PI], [-0.13, 0.42, -0.2, 0]];
  for (const [x, y, z, fase] of posPatas) {
    const cadera = new THREE.Group(); cadera.position.set(x, y - 0.05, z); raiz.add(cadera);
    const largo = 0.2;
    const pierna = malla(new THREE.CylinderGeometry(0.068, 0.06, largo + 0.04, S, 1, true), M.pata);
    pierna.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; // rayas hacia afuera
    pierna.position.y = -largo / 2 - 0.02; cadera.add(pierna);
    const hombro = malla(esfera(0.068), M.naranja); cadera.add(hombro);
    // pata grande (los cachorros tienen patas enormes)
    const pata = malla(esfera(0.08), M.naranja); pata.scale.set(1, 0.55, 1.25); pata.position.set(0, -largo - 0.08, 0.03); cadera.add(pata);
    // deditos
    for (const d of [-1, 0, 1]) {
      const dedo = malla(esfera(0.026), M.crema); dedo.position.set(d * 0.035, -largo - 0.095, 0.115); cadera.add(dedo);
    }
    patas.push({ cadera, fase });
  }

  // COLA — cadena de segmentos que ondula
  const cola = new THREE.Group(); cola.position.set(0, 0.5, -0.28); raiz.add(cola);
  const segCola = [];
  let padre = cola; const nSeg = 7, lSeg = 0.075;
  for (let i = 0; i < nSeg; i++) {
    const nodo = new THREE.Group(); if (i > 0) nodo.position.z = -lSeg; padre.add(nodo);
    const r = 0.038 - i * 0.002;
    const geo = new THREE.CapsuleGeometry(r, lSeg * 0.8, 4, S / 3); geo.rotateX(Math.PI / 2); geo.translate(0, 0, -lSeg / 2);
    // la textura de anillos se reparte entre segmentos; el último es negro
    const m = malla(geo, i === nSeg - 1 ? M.negro : (i % 2 ? M.cola : M.naranja));
    nodo.add(m); segCola.push(nodo); padre = nodo;
  }
  cola.rotation.x = 0.5; // cola levantada (alegre)

  // ───────────────────────── ANIMACIÓN ─────────────────────────
  let t = 0, paso = 0, parpadeo = 2 + rand() * 3, velSuave = 0;
  function update(dt, velocidad = 0) {
    t += dt;
    velSuave += (velocidad - velSuave) * Math.min(1, dt * 6);
    const anda = Math.min(velSuave / 1.2, 1);              // 0 quieto → 1 caminando
    paso += dt * (2 + velSuave * 7);
    // patas: ciclo diagonal (como los felinos)
    for (const p of patas) p.cadera.rotation.x = Math.sin(paso + p.fase) * 0.55 * anda;
    // cuerpo: respiración en reposo + rebote al caminar
    const resp = Math.sin(t * 2.2) * 0.012 * (1 - anda);
    cuerpo.scale.y = 0.4 + resp; pecho.scale.y = 1 + resp * 2;
    raiz.position.y = Math.abs(Math.sin(paso)) * 0.025 * anda;
    raiz.rotation.z = Math.sin(paso) * 0.03 * anda;
    // cabeza: mira alrededor cuando está quieto
    cabeza.rotation.y = Math.sin(t * 0.5) * 0.35 * (1 - anda);
    cabeza.rotation.x = Math.sin(t * 0.8) * 0.06 + Math.sin(paso * 2) * 0.04 * anda;
    // orejas: tic nervioso de vez en cuando
    const tic = Math.max(0, Math.sin(t * 1.3) - 0.92) * 6;
    orejas.forEach((o, i) => { o.rotation.x = -0.1 - tic * (i ? 0.4 : 0.1); });
    // cola: onda que viaja hacia la punta
    segCola.forEach((s, i) => {
      s.rotation.y = Math.sin(t * (2 + anda * 3) - i * 0.6) * (0.12 + anda * 0.08);
      s.rotation.x = i ? 0.12 * (1 - anda * 0.5) : 0;
    });
    // parpadeo
    parpadeo -= dt;
    const cierre = parpadeo < 0 ? Math.max(0.08, Math.abs(Math.cos((parpadeo + 0.15) / 0.15 * Math.PI / 2))) : 1;
    ojos.forEach(o => { o.scale.y = parpadeo < 0 ? cierre : 1; });
    if (parpadeo < -0.15) parpadeo = 2 + rand() * 4;
  }

  grupo.scale.setScalar(escala);
  function liberar() {
    grupo.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    Object.values(M).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
  }
  return { grupo, update, liberar, partes: { cabeza, cola, patas, ojos, orejas } };
}

// ── helpers ──
function bezier(p, t) { const [a, b, c] = p; const u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; }
function semilla(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
