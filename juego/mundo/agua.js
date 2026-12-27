// Agua nadable: ríos con cauce, pozas y lagunas. Superficie con ondas, fresnel y espuma;
// bajo el agua: niebla verde azulada, partículas en suspensión, burbujas y línea de agua.
import * as THREE from 'three';
import { NIEBLA, GLSL_NIEBLA_PARS, GLSL_NIEBLA } from './vegetacion.js';
import { ESPEJO, GLSL_ESPEJO, GLSL_ESPEJO_PARS } from '../graficos/acabado.js';

export function crearAgua(ctx) {
  const { escena, datos, texDetalle, nivelAgua } = ctx;
  const { N, CELDA, MITAD, ALT, NIVEL, PROF, LAGO, RIOS = [] } = datos;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const muestra = (arr, x, z) => { const fx = clamp((x + MITAD) / CELDA, 0, N - 1.001), fz = clamp((z + MITAD) / CELDA, 0, N - 1.001), c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r, i = r * N + c; return arr[i] * (1 - u) * (1 - v) + arr[i + 1] * u * (1 - v) + arr[i + N] * (1 - u) * v + arr[i + N + 1] * u * v; };

  /* volúmenes de agua: superficie, profundidad y corriente (los ríos bajan siguiendo su propia superficie) */
  // ríos: índice espacial de tramos (celdas de 64 m) para saber si un punto está dentro del cauce
  const HC = 64, HN = Math.ceil(MITAD * 2 / HC) + 1, hashR = new Map();
  RIOS.forEach((R, ri) => { for (let k = 0; k < R.n - 1; k++) { const a = k * 5, b = a + 5, h = Math.max(R.D[a + 3], R.D[b + 3]) + 2;
    const c0 = Math.floor((Math.min(R.D[a], R.D[b]) - h + MITAD) / HC), c1 = Math.floor((Math.max(R.D[a], R.D[b]) + h + MITAD) / HC), r0 = Math.floor((Math.min(R.D[a + 2], R.D[b + 2]) - h + MITAD) / HC), r1 = Math.floor((Math.max(R.D[a + 2], R.D[b + 2]) + h + MITAD) / HC);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const key = r * HN + c; let l = hashR.get(key); if (!l) hashR.set(key, l = []); l.push(ri, k); } } });
  function rioEn(x, z) {
    const l = hashR.get(Math.floor((z + MITAD) / HC) * HN + Math.floor((x + MITAD) / HC)); if (!l) return null; let best = null;
    for (let q = 0; q < l.length; q += 2) { const R = RIOS[l[q]], a = l[q + 1] * 5, b = a + 5, ax = R.D[a], az = R.D[a + 2], vx = R.D[b] - ax, vz = R.D[b + 2] - az, L2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1), d = Math.hypot(x - ax - vx * t, z - az - vz * t), half = R.D[a + 3] + (R.D[b + 3] - R.D[a + 3]) * t;
      if (d < half && (!best || d / half < best.f)) { const y = R.D[a + 1] + (R.D[b + 1] - R.D[a + 1]) * t, L = Math.sqrt(L2), caida = (R.D[a + 1] - R.D[b + 1]) / L, v = clamp(.5 + caida * 40, .5, 2.6); best = { f: d / half, y, cx: vx / L * v, cz: vz / L * v }; } }
    return best;
  }
  function aguaEn(x, z) {
    const fondo = muestra(ALT, x, z);
    if (muestra(LAGO, x, z) > .5) { const sup = muestra(NIVEL, x, z); return { superficieY: sup, profundidad: sup - fondo, corriente: { x: 0, z: 0 }, lago: true }; }
    const r = rioEn(x, z); if (r) return { superficieY: r.y, profundidad: r.y - fondo, corriente: { x: r.cx, z: r.cz }, lago: false };
    return { superficieY: -1e4, profundidad: -1e4 - fondo, corriente: { x: 0, z: 0 }, lago: false };
  }

  /* malla de la superficie: solo los triángulos con agua */
  const pos = [], prof = [], lago = [], idx = [], flujo = [], rapido = [], mapa = new Int32Array(N * N).fill(-1);
  // borde seco: a la altura del agua vecina (plano), así el corte por vProf < 0 queda limpio y no hay paredes inclinadas
  const vecino = i => { let m = -1e9; const c = i % N; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const j = i + dr * N + dc; if (j < 0 || j >= N * N || Math.abs((j % N) - c) > 1) continue; if (PROF[j] > 0 && LAGO[j] > .5) m = Math.max(m, NIVEL[j]); } return m > -1e8 ? m : ALT[i] - .8; };
  const vert = i => { if (mapa[i] >= 0) return mapa[i]; const x = (i % N) * CELDA - MITAD, z = Math.floor(i / N) * CELDA - MITAD, p = PROF[i]; mapa[i] = pos.length / 3; const y = p > 0 && LAGO[i] > .5 ? NIVEL[i] : vecino(i); pos.push(x, y, z); prof.push(p > 0 && LAGO[i] > .5 ? p : Math.min(-.05, Math.max(-3, y - ALT[i]))); lago.push(1); flujo.push(0, 0); rapido.push(0); return mapa[i]; };
  for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
    const a = r * N + c, b = a + 1, d = a + N, e = d + 1;
    const mo = i => PROF[i] > 0 && LAGO[i] > .5;
    if (mo(a) || mo(b) || mo(d) || mo(e)) { const A = vert(a), B = vert(b), D = vert(d), E = vert(e); idx.push(A, D, B, B, D, E); }
  }
  // ríos: una cinta continua por río que sigue el cauce; la orilla tiene poca hondura (espuma) y el centro la hondura del caudal
  const CRUZ = [-1, -.62, -.25, 0, .25, .62, 1];
  for (const R of RIOS) { const base = pos.length / 3, D = R.D, n = R.n;
    for (let k = 0; k < n; k++) { const a = Math.min(n - 1, k + 1) * 5, b = Math.max(0, k - 1) * 5, tx = D[a] - D[b], tz = D[a + 2] - D[b + 2], m = Math.hypot(tx, tz) || 1, nx = -tz / m, nz = tx / m, o = k * 5;
      const caida = (D[b + 1] - D[a + 1]) / m, v = Math.min(2.6, .5 + caida * 40), rap = clamp(caida * 9 - .05, 0, 1);
      for (const c of CRUZ) { pos.push(D[o] + nx * c * D[o + 3], D[o + 1], D[o + 2] + nz * c * D[o + 3]); prof.push(Math.max(.1, D[o + 4] * (1 - c * c))); lago.push(0); flujo.push(tx / m * v, tz / m * v); rapido.push(rap); } }
    const W = CRUZ.length; for (let k = 0; k < n - 1; k++) for (let c = 0; c < W - 1; c++) { const A = base + k * W + c, B = A + 1, Cc = A + W, Dd = Cc + 1; idx.push(A, Cc, B, B, Cc, Dd); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aFlujo', new THREE.Float32BufferAttribute(flujo, 2)); g.setAttribute('aRapido', new THREE.Float32BufferAttribute(rapido, 1)); g.setAttribute('aProf', new THREE.Float32BufferAttribute(prof, 1)); g.setAttribute('aLago', new THREE.Float32BufferAttribute(lago, 1)); g.setIndex(idx);
  const U = { uDet: { value: texDetalle }, uT: { value: 0 }, uCielo: { value: new THREE.Color(.55, .7, .85) }, uSolDir: { value: new THREE.Vector3(0, 1, 0) }, uSolCol: { value: new THREE.Color(1, 1, 1) }, uCalidad: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, ...NIEBLA, ...ESPEJO },
    vertexShader: `attribute float aProf, aLago, aRapido; attribute vec2 aFlujo; varying float vProf, vLago, vRapido; varying vec2 vFlujo; varying vec3 vWp;
      #include <fog_pars_vertex>
      void main(){ vProf = aProf; vLago = aLago; vRapido = aRapido; vFlujo = aFlujo; vWp = position; vec4 mvPosition = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uDet; uniform float uT, uCalidad; uniform vec3 uCielo, uSolDir, uSolCol; varying float vProf, vLago, vRapido; varying vec2 vFlujo; varying vec3 vWp;
      ${GLSL_NIEBLA_PARS}
      ${GLSL_ESPEJO_PARS}
      ${GLSL_ESPEJO}
      #include <fog_pars_fragment>
      float hOla(vec2 p){ vec2 f = mix(-vFlujo * .09, vec2(.02, .013), vLago), f2 = mix(-vFlujo * .15, -vec2(.013, .02) * 1.7, vLago); return texture2D(uDet, p / 7. + uT * f).r * .6 + texture2D(uDet, p / 3.1 + uT * f2).g * .4; }
      void main(){
        if (vProf < 0.) discard;
        float e = .25, h0 = hOla(vWp.xz); vec3 n = normalize(vec3((h0 - hOla(vWp.xz + vec2(e, 0.))) * 2.2, 1., (h0 - hOla(vWp.xz + vec2(0., e))) * 2.2));
        vec3 v = normalize(cameraPosition - vWp); float nv = max(dot(v, n), 0.), fres = pow(1. - nv, 3.), esp = .03 + .97 * pow(1. - nv, 4.2);
        vec3 bajo = mix(vec3(.17, .36, .33), vec3(.03, .13, .16), clamp(vProf / 4., 0., 1.));
        vec3 c = bajo;
        c = mix(c, espejo(vWp, n, uCielo * vec3(.72, .8, .88)), esp * mix(.62, .9, uEspF)); // reflejo plano del paisaje (Media+); en Baja, el color del cielo
        float spec = pow(max(dot(reflect(-uSolDir, n), v), 0.), 90.); c += uSolCol * spec * .9;
        float espuma = smoothstep(.45, .05, vProf) * (.55 + .45 * texture2D(uDet, vWp.xz / 2. + uT * .05).b) + (1. - vLago) * smoothstep(.62, .9, h0) * .25 + vRapido * smoothstep(.35, .75, h0) * 1.1; // rápidos: agua blanca
        c = mix(c, vec3(.92, .95, .95), clamp(espuma, 0., 1.) * .8);
        float a = mix(.5, .9, clamp(vProf / 3., 0., 1.)) + fres * .3 + esp * uEspF * .35;
        if (!gl_FrontFacing) { c = vec3(.18, .4, .42) + uCielo * pow(max(-v.y, 0.), 6.) * .8; a = .82; } // desde abajo: ventana de Snell
        gl_FragColor = vec4(c, clamp(a, 0., .97));
        #include <fog_fragment>
        ${GLSL_NIEBLA('vWp')}
      }`,
  });
  const malla = new THREE.Mesh(g, mat); malla.renderOrder = 2; malla.frustumCulled = false; escena.add(malla);

  /* bajo el agua: partículas en suspensión y burbujas */
  const NP = 500, pp = new Float32Array(NP * 3); for (let i = 0; i < NP * 3; i++) pp[i] = (Math.random() - .5) * 24;
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const part = new THREE.Points(gp, new THREE.PointsMaterial({ color: 0xcfe8e0, size: .05, transparent: true, opacity: .55, depthWrite: false })); part.visible = false; part.frustumCulled = false; escena.add(part);
  const NB = 60, bp = new Float32Array(NB * 3).fill(-1e5), bv = new Float32Array(NB); let bi = 0;
  const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const burbujas = new THREE.Points(gb, new THREE.PointsMaterial({ color: 0xffffff, size: .09, transparent: true, opacity: .8, depthWrite: false })); burbujas.frustumCulled = false; escena.add(burbujas);
  const salpicar = (x, y, z, n = 10) => { for (let k = 0; k < n; k++) { bp[bi * 3] = x + (Math.random() - .5) * .6; bp[bi * 3 + 1] = y; bp[bi * 3 + 2] = z + (Math.random() - .5) * .6; bv[bi] = .6 + Math.random() * .8; bi = (bi + 1) % NB; } };
  const nieblaArriba = { color: escena.fog.color.clone(), densidad: escena.fog.density }, VERDEAGUA = new THREE.Color(.07, .2, .21);
  let bajoAnt = false;
  /** agua quieta y clara (piscina): mismas olas chicas, mismo reflejo */
  const quieta = (color, hondo) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, ...ESPEJO, uC: { value: new THREE.Color(color) }, uH: { value: new THREE.Color(hondo) } },
    vertexShader: `varying vec3 vWp;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uDet; uniform float uT; uniform vec3 uCielo, uSolDir, uSolCol, uC, uH; varying vec3 vWp;
      ${GLSL_ESPEJO_PARS}
      ${GLSL_ESPEJO}
      #include <fog_pars_fragment>
      float hO(vec2 p){ return texture2D(uDet, p / 3.7 + uT * vec2(.012, .009)).r * .55 + texture2D(uDet, p / 1.6 - uT * vec2(.017, .011)).g * .45; }
      void main(){ float e = .12, h = hO(vWp.xz); vec3 n = normalize(vec3((h - hO(vWp.xz + vec2(e, 0.))) * .55, 1., (h - hO(vWp.xz + vec2(0., e))) * .55)), v = normalize(cameraPosition - vWp); float nv = max(dot(v, n), 0.), esp = .03 + .97 * pow(1. - nv, 4.);
        float luz = max(uSolDir.y, 0.) * .75 + .3, red = smoothstep(.06, .0, abs(h - .5)) * .35; vec3 c = mix(uC, uH, .35 + .3 * nv) * luz * (uSolCol * .55 + .45) + uC * red * max(uSolDir.y, 0.); // red de luz en el fondo
        c = mix(c, espejo(vWp, n, uCielo * vec3(.72, .8, .88)), esp * .9); c += uSolCol * pow(max(dot(reflect(-uSolDir, n), v), 0.), 260.) * 2.;
        gl_FragColor = vec4(c, clamp(mix(.62, .97, esp * 1.6), 0., 1.));
        #include <fog_fragment>
      }` });
  return {
    aguaEn, malla, salpicar, quieta,
    setCalidad(c) { U.uCalidad.value = c === 'color' ? 0 : 1; },
    update(cam, t, dt, luz) {
      U.uT.value = t; U.uSolDir.value.copy(luz.dir); U.uSolCol.value.copy(luz.col); U.uCielo.value.copy(luz.cielo);
      const w = aguaEn(cam.x, cam.z), prof = w.superficieY - cam.y, bajo = w.profundidad > 0 && prof > .02;
      if (bajo) { escena.fog.color.copy(VERDEAGUA).multiplyScalar(clamp(1.2 - prof / 9, .35, 1.2) * luz.dia); escena.fog.density = .06 + prof * .004; }
      else if (bajoAnt) { escena.fog.density = nieblaArriba.densidad; }
      bajoAnt = bajo; part.visible = bajo; if (bajo) part.position.copy(cam);
      for (let i = 0; i < NB; i++) { if (bp[i * 3 + 1] < -1e4) continue; bp[i * 3 + 1] += bv[i] * dt; bp[i * 3] += Math.sin(t * 5 + i) * .01; const s = aguaEn(bp[i * 3], bp[i * 3 + 2]).superficieY; if (bp[i * 3 + 1] > s) bp[i * 3 + 1] = -1e5; }
      gb.attributes.position.needsUpdate = true;
      const linea = document.getElementById('linea-agua'); if (linea) linea.style.opacity = w.profundidad > 0 && Math.abs(prof) < .22 ? 1 : 0;
      return { bajo, prof, w };
    },
    restaurarNiebla(color, densidad) { nieblaArriba.color.copy(color); nieblaArriba.densidad = densidad; },
  };
}
