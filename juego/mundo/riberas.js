// Riberas y cuencas: lo que hace que los ríos y lagunas se sientan naturales.
// - Cuencas hidrográficas: cada red de ríos conectados es una cuenca con nombre, área, largo y desnivel;
//   cada punto del mapa sabe a qué cuenca drena (divisoria de aguas) y se dibuja en el mapa.
// - Piedras y cantos rodados en el cauce y las orillas (más en los rápidos), con musgo y parte mojada.
// - Totora y carrizo en las orillas tranquilas y alrededor de las lagunas, movidos por el viento.
// - Caídas de agua: espuma y neblina donde el río baja fuerte.
// - Sonido del río (sin archivos: ruido filtrado), más fuerte cerca de caídas y ríos grandes.
// Todo es determinista (mismo mundo en cada visita y para todos en multijugador).
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

export function crearRiberas(ctx) {
  const { escena, RIOS, LAGUNAS, altura, aguaEn, enCamino = () => 0, sueloPuente = () => null, texRoca, rioOrig, MITAD, lugares = [], nivel = 'media', movil = false } = ctx;
  const BAJA = nivel === 'baja', DENS = { baja: .35, media: .65, alta: 1, ultra: 1.25 }[nivel] ?? .65;
  const TILE = 1000, VISTA = BAJA ? 900 : 1600;

  /* ───────────── CUENCAS ───────────── */
  // 1) redes de ríos: un afluente pertenece a la red del río al que llega (unión-búsqueda)
  const padre = RIOS.map((_, i) => i), raiz = i => { while (padre[i] !== i) i = padre[i] = padre[padre[i]]; return i; };
  RIOS.forEach((R, i) => { const f = (R.n - 1) * 5, x = R.D[f], z = R.D[f + 2]; let mejor = -1, md = 25;
    RIOS.forEach((O, j) => { if (j === i) return; for (let k = 0; k < O.n; k++) { const d = Math.hypot(O.D[k * 5] - x, O.D[k * 5 + 2] - z); if (d < md) { md = d; mejor = j; } } });
    if (mejor >= 0) padre[raiz(i)] = raiz(mejor); });
  const redes = new Map(); RIOS.forEach((R, i) => { const r = raiz(i); if (!redes.has(r)) redes.set(r, []); redes.get(r).push(i); });

  // 2) cada celda del relieve original drena (D8, por la pendiente más fuerte) hasta tocar un río → esa es su cuenca
  const { ALT: H0, N: M, CELDA: C0 } = rioOrig;
  const red = new Int16Array(M * M).fill(-1), idRed = new Map(); let nid = 0;
  for (const [r, lista] of redes) { const id = nid++; idRed.set(r, id);
    for (const i of lista) { const D = RIOS[i].D; for (let k = 0; k < RIOS[i].n; k++) { const c = Math.round((D[k * 5] + MITAD) / C0), f = Math.round((D[k * 5 + 2] + MITAD) / C0); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const cc = c + a, ff = f + b; if (cc >= 0 && ff >= 0 && cc < M && ff < M) red[ff * M + cc] = id; } } } }
  const cuenca = new Int16Array(M * M).fill(-2); // -2 sin calcular, -1 drena fuera del mapa sin pasar por un río
  const pila = [];
  for (let i0 = 0; i0 < M * M; i0++) {
    if (cuenca[i0] !== -2) continue; let i = i0, res = -1; pila.length = 0;
    for (let paso = 0; paso < M * 4; paso++) {
      if (cuenca[i] !== -2) { res = cuenca[i]; break; } if (red[i] >= 0) { res = red[i]; break; }
      pila.push(i); const r = Math.floor(i / M), c = i % M; let sig = -1, caida = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= M || cc >= M) continue; const j = rr * M + cc, s = (H0[i] - H0[j]) / Math.hypot(dr, dc); if (s > caida) { caida = s; sig = j; } }
      if (sig < 0) break; i = sig;
    }
    for (const j of pila) cuenca[j] = res; if (cuenca[i0] === -2) cuenca[i0] = res;
  }

  // 3) datos y nombre de cada cuenca (por el caserío más cercano a su desembocadura)
  const CUENCAS = []; const usados = new Set();
  for (const [r, lista] of redes) { const id = idRed.get(r); let largo = 0, yMin = 1e9, yMax = -1e9, salida = null, anchoMax = 0;
    for (const i of lista) { const D = RIOS[i].D, n = RIOS[i].n; for (let k = 0; k < n; k++) { const y = D[k * 5 + 1]; if (y < yMin) { yMin = y; salida = [D[k * 5], D[k * 5 + 2]]; } yMax = Math.max(yMax, y); anchoMax = Math.max(anchoMax, D[k * 5 + 3] * 2); if (k) largo += Math.hypot(D[k * 5] - D[k * 5 - 5], D[k * 5 + 2] - D[k * 5 - 3]); } }
    let celdas = 0; for (let i = 0; i < M * M; i++) if (cuenca[i] === id) celdas++;
    CUENCAS[id] = { id, rios: lista, largo, desnivel: yMax - yMin, yMin, yMax, salida, anchoMax, area: celdas * C0 * C0 / 1e6, nombre: '' };
  }
  const orden = CUENCAS.filter(Boolean).sort((a, b) => b.area - a.area);
  orden.forEach((c, k) => {
    if (k === 0) { c.nombre = 'Río del valle'; c.tipo = 'río'; return; }
    const cerca = [...lugares].sort((a, b) => Math.hypot(a.x - c.salida[0], a.z - c.salida[1]) - Math.hypot(b.x - c.salida[0], b.z - c.salida[1]));
    const l = cerca.find(l => !usados.has(l.nombre)) || cerca[0]; usados.add(l?.nombre);
    c.tipo = c.area > 15 ? 'río' : 'quebrada'; c.nombre = l ? `${c.tipo === 'río' ? 'Río' : 'Quebrada'} de ${l.nombre}` : `Quebrada ${k}`;
  });
  // NOMBRES REALES: si conoces el nombre real de un río, ponlo aquí (la clave es el nombre que genera el juego)
  const NOMBRES_REALES = {}; for (const c of orden) if (NOMBRES_REALES[c.nombre]) c.nombre = NOMBRES_REALES[c.nombre];

  const celdaDe = (x, z) => clamp(Math.round((z + MITAD) / C0), 0, M - 1) * M + clamp(Math.round((x + MITAD) / C0), 0, M - 1);
  function cuencaEn(x, z) { const id = cuenca[celdaDe(x, z)]; return id >= 0 ? CUENCAS[id] : null; }

  /* índice espacial de puntos de río (para distancias rápidas: sonido, nombres, siembra) */
  const HC = 80, idx = new Map();
  RIOS.forEach((R, ri) => { for (let k = 0; k < R.n; k++) { const x = R.D[k * 5], z = R.D[k * 5 + 2], key = Math.floor((x + MITAD) / HC) + ',' + Math.floor((z + MITAD) / HC); let l = idx.get(key); if (!l) idx.set(key, l = []); l.push(ri, k); } });
  function rioCercano(x, z, radio = 160) {
    let best = null; const c0 = Math.floor((x - radio + MITAD) / HC), c1 = Math.floor((x + radio + MITAD) / HC), r0 = Math.floor((z - radio + MITAD) / HC), r1 = Math.floor((z + radio + MITAD) / HC);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const l = idx.get(c + ',' + r); if (!l) continue;
      for (let q = 0; q < l.length; q += 2) { const R = RIOS[l[q]], o = l[q + 1] * 5, d = Math.hypot(R.D[o] - x, R.D[o + 2] - z) - R.D[o + 3]; if (d < radio && (!best || d < best.dist)) best = { dist: Math.max(0, d), rio: l[q], k: l[q + 1], ancho: R.D[o + 3] * 2, y: R.D[o + 1] }; } }
    if (best) best.cuenca = CUENCAS[idRed.get(raiz(best.rio))];
    return best;
  }

  /* caídas de agua: tramos donde el río baja muy fuerte (pendiente del agua > 22 %), una cada 90 m como mínimo */
  const CAIDAS = [];
  RIOS.forEach((R, ri) => { const D = R.D; for (let k = 2; k < R.n - 1; k++) { const L = Math.hypot(D[k * 5] - D[k * 5 - 10], D[k * 5 + 2] - D[k * 5 - 8]) || 1, caida = (D[k * 5 - 9] - D[k * 5 + 1]) / L;
    if (caida > .22 && !CAIDAS.some(c => Math.hypot(c.x - D[k * 5], c.z - D[k * 5 + 2]) < 90)) CAIDAS.push({ x: D[k * 5], y: D[k * 5 + 1], z: D[k * 5 + 2], ancho: D[k * 5 + 3], fuerza: clamp(caida * 4, .3, 1.5) * clamp(D[k * 5 + 3] / 6, .4, 2) }); } });

  /* ───────────── PIEDRAS ───────────── */
  const tiles = new Map(); const tileDe = (x, z) => { const k = Math.floor((x + MITAD) / TILE) + ',' + Math.floor((z + MITAD) / TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = { cx: Math.floor((x + MITAD) / TILE) * TILE - MITAD + TILE / 2, cz: Math.floor((z + MITAD) / TILE) * TILE - MITAD + TILE / 2, rocas: [], juncos: [] }); return t; };
  const libre = (x, z) => enCamino(x, z) < .02 && sueloPuente(x, z) === null;
  let semilla = 0; const az = () => hash(semilla++ * .731, 17.3);
  RIOS.forEach((R, ri) => { const D = R.D;
    for (let k = 1; k < R.n - 1; k++) {
      const o = k * 5, x = D[o], y = D[o + 1], z = D[o + 2], half = D[o + 3], dep = D[o + 4];
      const tx = D[o + 5] - D[o - 5], tz = D[o + 7] - D[o - 3], m = Math.hypot(tx, tz) || 1, nx = -tz / m, nz = tx / m;
      const caida = (D[o - 4] - D[o + 6]) / (m || 1), rapido = clamp(caida * 9, 0, 1);
      semilla = ri * 9173 + k * 31;
      const n = Math.round((1.2 + rapido * 4 + half * .08) * DENS * (az() < .7 ? 1 : 0));
      for (let q = 0; q < n; q++) {
        const enCauce = az() < .25 + rapido * .5, lado = az() < .5 ? -1 : 1, a = az() * 8;
        const off = enCauce ? (az() * 2 - 1) * half * .85 : lado * (half + .4 + az() * az() * 6);
        const px = x + nx * off + tx / m * (a - 4), pz = z + nz * off + tz / m * (a - 4);
        if (!libre(px, pz)) continue;
        const s = enCauce ? .25 + az() * (.5 + rapido * .9) : .3 + az() * az() * 1.8;
        const suelo = altura(px, pz), py = enCauce ? Math.min(suelo, y - .1) + s * .25 : suelo + s * .05 - s * .35;
        const mojada = enCauce || suelo < y + .5;
        tileDe(px, pz).rocas.push({ x: px, y: py, z: pz, s, rx: az() * 6, ry: az() * 6, rz: az() * 6, sy: .45 + az() * .4, mojada, musgo: !mojada && az() < .5, v: Math.floor(az() * 3) });
      }
    } });
  // piedras en la orilla de las lagunas
  for (const L of LAGUNAS) { const n = Math.round(L.r * 1.1 * DENS); for (let q = 0; q < n; q++) { semilla = Math.round(L.x) * 7 + q * 13; const a = az() * 6.283, r = L.r * (.95 + az() * .35), px = L.x + Math.cos(a) * r, pz = L.z + Math.sin(a) * r; if (!libre(px, pz)) continue; const s = .25 + az() * az() * 1.4, suelo = altura(px, pz);
    tileDe(px, pz).rocas.push({ x: px, y: suelo - s * .3, z: pz, s, rx: az() * 6, ry: az() * 6, rz: az() * 6, sy: .5 + az() * .3, mojada: suelo < L.y + .4, musgo: az() < .4, v: Math.floor(az() * 3) }); } }

  // geometría de piedra: icosaedro deformado con ruido (3 formas distintas)
  const formas = [0, 1, 2].map(v => { const g = new THREE.IcosahedronGeometry(1, BAJA ? 0 : 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = .78 + .3 * hash(Math.round(x * 9) + v * 3.1, Math.round(y * 9) + Math.round(z * 9) * 1.7) + .12 * Math.sin(x * 3 + v) * Math.cos(z * 2.5);
      p.setXYZ(i, x * r, Math.max(y * r, -.55), z * r); }
    g.computeVertexNormals(); return g; });
  const matRoca = new THREE.MeshStandardMaterial({ map: texRoca || null, color: 0xffffff, roughness: .92, metalness: 0 });
  // triplanar simple en la textura para que no se estire, y brillo extra en la parte mojada
  matRoca.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw; varying vec3 vNw;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPw = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz; vNw = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw; varying vec3 vNw;')
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec3 bw = pow(abs(normalize(vNw)), vec3(4.)); bw /= bw.x + bw.y + bw.z;
        vec3 tc = texture2D(map, vPw.zy / 2.2).rgb * bw.x + texture2D(map, vPw.xz / 2.2).rgb * bw.y + texture2D(map, vPw.xy / 2.2).rgb * bw.z;
        diffuseColor.rgb *= tc * 1.25;
      #endif`);
  };
  const colSeca = new THREE.Color(.82, .78, .72), colMojada = new THREE.Color(.42, .4, .36), colMusgo = new THREE.Color(.55, .66, .42);
  const mallasRoca = [], mallasJunco = [];
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  for (const t of tiles.values()) for (let v = 0; v < 3; v++) {
    const lista = t.rocas.filter(r => r.v === v); if (!lista.length) continue;
    const im = new THREE.InstancedMesh(formas[v], matRoca, lista.length); im.castShadow = !BAJA; im.receiveShadow = true;
    lista.forEach((r, i) => { eu.set(r.rx * .15, r.ry, r.rz * .15); qt.setFromEuler(eu); m4.compose(ps.set(r.x, r.y, r.z), qt, sc.set(r.s * (.9 + (r.rx % 1) * .4), r.s * r.sy, r.s)); im.setMatrixAt(i, m4); im.setColorAt(i, r.mojada ? colMojada : r.musgo ? colMusgo : colSeca); });
    im.computeBoundingSphere(); im.userData.centro = new THREE.Vector3(t.cx, 0, t.cz); escena.add(im); mallasRoca.push(im);
  }

  /* ───────────── TOTORA Y CARRIZO ───────────── */
  const texJunco = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const x0 = 10 + hash(i, 1) * 108, alto = 140 + hash(i, 2) * 110, curva = (hash(i, 3) - .5) * 30, gr = 2 + hash(i, 4) * 2.5;
      const v = 70 + hash(i, 5) * 60; g.strokeStyle = `rgb(${v * .7 | 0},${v | 0},${v * .45 | 0})`; g.lineWidth = gr; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, 256); g.quadraticCurveTo(x0 + curva * .3, 256 - alto * .6, x0 + curva, 256 - alto); g.stroke();
      if (hash(i, 6) < .35) { g.fillStyle = '#6b4a2a'; g.beginPath(); g.ellipse(x0 + curva * .95, 256 - alto + 14, 3.5, 13, curva * .01, 0, 7); g.fill(); } } // espigas de totora
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const geoJunco = (() => { const gs = []; for (let k = 0; k < 3; k++) { const p = new THREE.PlaneGeometry(1, 1, 1, 3); p.translate(0, .5, 0); p.rotateY(k * Math.PI / 3); gs.push(p); }
    const g = new THREE.BufferGeometry(), pos = [], uv = [], ix = []; let base = 0; for (const p of gs) { pos.push(...p.attributes.position.array); uv.push(...p.attributes.uv.array); ix.push(...Array.from(p.index.array, i => i + base)); base += p.attributes.position.count; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
  const UV = { uT: { value: 0 } };
  const matJunco = new THREE.MeshLambertMaterial({ map: texJunco, alphaTest: .45, side: THREE.DoubleSide });
  matJunco.onBeforeCompile = sh => { sh.uniforms.uT = UV.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 w0 = instanceMatrix * vec4(0.,0.,0.,1.); float viento = sin(uT * 1.7 + w0.x * .21 + w0.z * .17) * .5 + sin(uT * 3.1 + w0.x * .5) * .2;
    transformed.x += viento * .18 * uv.y * uv.y; transformed.z += viento * .1 * uv.y * uv.y;`); };
  const junco = (x, z, yAgua) => { if (!libre(x, z)) return; const suelo = altura(x, z); if (suelo < yAgua - 1.2 || suelo > yAgua + 1) return; // solo en agua bajita u orilla húmeda
    tileDe(x, z).juncos.push({ x, y: suelo - .05, z, s: 1.1 + az() * 1.3, r: az() * 6.28 }); };
  for (const L of LAGUNAS) { const n = Math.round(L.r * 5 * DENS); for (let q = 0; q < n; q++) { semilla = Math.round(L.z) * 3 + q * 7; const a = az() * 6.283, r = L.r * (.82 + az() * .4); junco(L.x + Math.cos(a) * r, L.z + Math.sin(a) * r, L.y); } }
  RIOS.forEach((R, ri) => { const D = R.D; for (let k = 1; k < R.n - 1; k++) { const o = k * 5, caida = (D[o - 4] - D[o + 6]) / 16; if (caida > .04) continue; // solo donde el agua va lenta
    semilla = ri * 5531 + k * 17; if (az() > .45 * DENS) continue; const half = D[o + 3], tx = D[o + 5] - D[o - 5], tz = D[o + 7] - D[o - 3], m = Math.hypot(tx, tz) || 1, nx = -tz / m, nz = tx / m;
    const lado = az() < .5 ? -1 : 1; for (let q = 0; q < 4; q++) { const off = lado * (half * (.8 + az() * .35)), a = (az() - .5) * 6; junco(D[o] + nx * off + tx / m * a, D[o + 2] + nz * off + tz / m * a, D[o + 1]); } } });
  for (const t of tiles.values()) { if (!t.juncos.length) continue; const im = new THREE.InstancedMesh(geoJunco, matJunco, t.juncos.length); im.receiveShadow = true;
    t.juncos.forEach((j, i) => { qt.setFromEuler(eu.set(0, j.r, 0)); m4.compose(ps.set(j.x, j.y, j.z), qt, sc.set(j.s * .8, j.s, j.s * .8)); im.setMatrixAt(i, m4); });
    im.computeBoundingSphere(); im.userData.centro = new THREE.Vector3(t.cx, 0, t.cz); escena.add(im); mallasJunco.push(im); }

  /* ───────────── ESPUMA Y NEBLINA EN LAS CAÍDAS ───────────── */
  const NP = BAJA ? 160 : 520, pp = new Float32Array(NP * 3).fill(-1e5), pv = new Float32Array(NP * 3), pvida = new Float32Array(NP); let pi = 0;
  const texGota = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.5, 'rgba(240,248,250,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const neblina = new THREE.Points(gp, new THREE.PointsMaterial({ map: texGota, size: 1.6, transparent: true, opacity: .45, depthWrite: false, sizeAttenuation: true }));
  neblina.frustumCulled = false; neblina.renderOrder = 3; escena.add(neblina);

  /* ───────────── SONIDO DEL RÍO ───────────── */
  let AU = null;
  function audio(ac, destino) {
    if (AU || !ac) return; const largo = ac.sampleRate * 3, buf = ac.createBuffer(1, largo, ac.sampleRate), d = buf.getChannelData(0); let ult = 0;
    for (let i = 0; i < largo; i++) { const b = Math.random() * 2 - 1; ult = (ult + .02 * b) / 1.02; d[i] = ult * 3.5; } // ruido marrón: rumor grave del agua
    const capa = (tipo, f, q) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(destino || ac.destination); s.start(0, Math.random() * 2); return { g, fl }; };
    AU = { ac, arroyo: capa('bandpass', 900, .7), caida: capa('lowpass', 450, .5), burbujas: capa('highpass', 2600, .3) };
  }

  /* ───────────── ACTUALIZACIÓN ───────────── */
  let t0 = 0, cercanas = [];
  function update(cam, t, dt, bajoAgua = false) {
    UV.uT.value = t;
    // mostrar solo los mosaicos cercanos
    for (const m of mallasRoca) m.visible = Math.hypot(m.userData.centro.x - cam.x, m.userData.centro.z - cam.z) < VISTA + TILE * .7;
    for (const m of mallasJunco) m.visible = Math.hypot(m.userData.centro.x - cam.x, m.userData.centro.z - cam.z) < VISTA * .6 + TILE * .7;
    // caídas cercanas (se revisa 2 veces por segundo)
    if (t - t0 > .5) { t0 = t; cercanas = CAIDAS.filter(c => Math.hypot(c.x - cam.x, c.z - cam.z) < 180); }
    for (const c of cercanas) { const n = Math.ceil(c.fuerza * (BAJA ? 2 : 5) * dt * 30);
      for (let q = 0; q < n; q++) { const a = Math.random() * 6.283, r = Math.random() * c.ancho; pp[pi * 3] = c.x + Math.cos(a) * r; pp[pi * 3 + 1] = c.y + .1; pp[pi * 3 + 2] = c.z + Math.sin(a) * r;
        pv[pi * 3] = (Math.random() - .5) * 1.2; pv[pi * 3 + 1] = .6 + Math.random() * 1.6 * c.fuerza; pv[pi * 3 + 2] = (Math.random() - .5) * 1.2; pvida[pi] = 1.5 + Math.random() * 2; pi = (pi + 1) % NP; } }
    for (let i = 0; i < NP; i++) { if (pp[i * 3 + 1] < -1e4) continue; pvida[i] -= dt; if (pvida[i] <= 0) { pp[i * 3 + 1] = -1e5; continue; }
      pp[i * 3] += pv[i * 3] * dt; pp[i * 3 + 1] += pv[i * 3 + 1] * dt; pp[i * 3 + 2] += pv[i * 3 + 2] * dt; pv[i * 3 + 1] -= .5 * dt; }
    gp.attributes.position.needsUpdate = true;
    // sonido
    if (AU) { const r = rioCercano(cam.x, cam.z, 220), now = AU.ac.currentTime; let vA = 0, vC = 0;
      if (r) { const cerca = clamp(1 - r.dist / 120, 0, 1), alto = clamp(1 - Math.max(0, cam.y - r.y - 2) / 60, 0, 1); vA = cerca * cerca * alto * clamp(r.ancho / 12, .35, 1) * .22; }
      for (const c of cercanas) { const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z); vC = Math.max(vC, clamp(1 - d / 160, 0, 1) ** 2 * clamp(c.fuerza, .3, 1.2) * .3); }
      const apagado = bajoAgua ? .35 : 1;
      AU.arroyo.g.gain.setTargetAtTime(vA * apagado, now, .4); AU.caida.g.gain.setTargetAtTime(vC * apagado, now, .4); AU.burbujas.g.gain.setTargetAtTime((vA * .35 + vC * .2) * (bajoAgua ? 2 : 1), now, .4);
      AU.arroyo.fl.frequency.setTargetAtTime(700 + 500 * Math.sin(t * .37) ** 2, now, 1); }
  }

  /* ───────────── MAPA ───────────── */
  // dibuja sobre el lienzo del relieve (N×N del juego): cuencas en colores suaves; encima, divisorias de aguas y ríos con su ancho real
  function pintarCuencas(g, N, CELDA) {
    const tonos = [[90, 160, 220], [230, 170, 90], [140, 210, 140], [210, 120, 190], [240, 220, 110], [120, 200, 210], [200, 140, 110]];
    const d = g.getImageData(0, 0, N, N);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const x = c * CELDA - MITAD, z = r * CELDA - MITAD, id = cuenca[celdaDe(x, z)]; if (id < 0) continue;
      const k = (r * N + c) * 4, col = tonos[orden.indexOf(CUENCAS[id]) % tonos.length];
      for (let j = 0; j < 3; j++) d.data[k + j] = d.data[k + j] * .9 + col[j] * .1; }
    g.putImageData(d, 0, 0);
  }
  // divisorias de aguas: el borde entre cuencas va en escalones de celda; se sigue como hilo y se suaviza para que salga curvo
  function divisorias() {
    const L = M + 1, lados = new Map(), une = (a, b) => { (lados.get(a) || lados.set(a, []).get(a)).push(b); (lados.get(b) || lados.set(b, []).get(b)).push(a); };
    for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) { const id = cuenca[r * M + c];
      if (c + 1 < M && cuenca[r * M + c + 1] !== id) une(r * L + c + 1, (r + 1) * L + c + 1);
      if (r + 1 < M && cuenca[(r + 1) * M + c] !== id) une((r + 1) * L + c, (r + 1) * L + c + 1); }
    const hecho = new Set(), clave = (a, b) => a < b ? a + ',' + b : b + ',' + a, hilos = [];
    const seguir = (a, b) => { const h = [a]; let p = a, q = b; for (;;) { hecho.add(clave(p, q)); h.push(q); const v = lados.get(q); if (v.length !== 2) break; const s = v[0] === p ? v[1] : v[0]; if (hecho.has(clave(q, s))) break; p = q; q = s; } hilos.push(h); };
    for (const [a, v] of lados) if (v.length !== 2) for (const b of v) if (!hecho.has(clave(a, b))) seguir(a, b);
    for (const [a, v] of lados) for (const b of v) if (!hecho.has(clave(a, b))) seguir(a, b); // cuencas cerradas
    return hilos.filter(h => h.length > 6).map(h => { let P = h.map(i => [(i % L - .5) * C0, (Math.floor(i / L) - .5) * C0]);
      for (let k = 0; k < 6; k++) P = P.map((p, i) => i && i < P.length - 1 ? [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + p[1] * 2 + P[i + 1][1]) / 4] : p); return P; });
  }
  function pintarAgua(g, CELDA) {
    g.strokeStyle = 'rgba(250,244,230,.5)'; g.lineWidth = 22 / CELDA; g.lineCap = g.lineJoin = 'round';
    for (const P of divisorias()) { g.beginPath(); P.forEach(([x, z], i) => i ? g.lineTo(x / CELDA, z / CELDA) : g.moveTo(x / CELDA, z / CELDA)); g.stroke(); }
    g.strokeStyle = 'rgba(80,150,200,.95)'; g.lineCap = g.lineJoin = 'round';
    for (const R of RIOS) { for (let k = 1; k < R.n; k++) { const o = k * 5; g.lineWidth = Math.max(.8, R.D[o + 3] * 2 / CELDA); g.beginPath(); g.moveTo((R.D[o - 5] + MITAD) / CELDA, (R.D[o - 3] + MITAD) / CELDA); g.lineTo((R.D[o] + MITAD) / CELDA, (R.D[o + 2] + MITAD) / CELDA); g.stroke(); } }
    g.fillStyle = 'rgba(80,150,200,.95)'; for (const L of LAGUNAS) { g.beginPath(); g.arc((L.x + MITAD) / CELDA, (L.z + MITAD) / CELDA, L.r / CELDA, 0, 7); g.fill(); }
  }

  // texto para el HUD/zona: "Quebrada de Tunal · cuenca de 3,2 km²"
  const num = (v, d = 1) => v.toLocaleString('es-PE', { maximumFractionDigits: d });
  function descripcion(x, z) { const r = rioCercano(x, z, 60); if (!r || !r.cuenca) return null; const c = r.cuenca;
    return `${c.nombre} · cuenca de ${num(c.area)} km², ${num(c.largo / 1000)} km de cauce, ${num(c.desnivel, 0)} m de desnivel`; }

  return { CUENCAS: orden, CAIDAS, cuencaEn, rioCercano, descripcion, pintarCuencas, pintarAgua, update, audio };
}
