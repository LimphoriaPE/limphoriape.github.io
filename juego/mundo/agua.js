// Agua nadable: ríos con cauce, pozas y lagunas. Superficie con ondas, fresnel y espuma;
// bajo el agua: niebla verde azulada, partículas en suspensión, burbujas y línea de agua.
import * as THREE from 'three';
import { NIEBLA, GLSL_NIEBLA_PARS, GLSL_NIEBLA } from './vegetacion.js';

export function crearAgua(ctx) {
  const { escena, datos, texDetalle, nivelAgua } = ctx;
  const { N, CELDA, MITAD, ALT, NIVEL, PROF, LAGO } = datos;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const muestra = (arr, x, z) => { const fx = clamp((x + MITAD) / CELDA, 0, N - 1.001), fz = clamp((z + MITAD) / CELDA, 0, N - 1.001), c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r, i = r * N + c; return arr[i] * (1 - u) * (1 - v) + arr[i + 1] * u * (1 - v) + arr[i + N] * (1 - u) * v + arr[i + N + 1] * u * v; };

  /* volúmenes de agua: superficie, profundidad y corriente (los ríos bajan siguiendo su propia superficie) */
  function aguaEn(x, z) {
    const sup = muestra(NIVEL, x, z), fondo = muestra(ALT, x, z), prof = sup - fondo, lago = muestra(LAGO, x, z) > .5;
    let cx = 0, cz = 0;
    if (prof > 0 && !lago) { const e = 10, gx = muestra(NIVEL, x + e, z) - muestra(NIVEL, x - e, z), gz = muestra(NIVEL, x, z + e) - muestra(NIVEL, x, z - e), m = Math.hypot(gx, gz) || 1, f = clamp(m / (2 * e) * 25, .3, 2.2); cx = -gx / m * f; cz = -gz / m * f; }
    return { superficieY: sup, profundidad: prof, corriente: { x: cx, z: cz }, lago };
  }

  /* malla de la superficie: solo los triángulos con agua */
  const pos = [], prof = [], lago = [], idx = [], mapa = new Int32Array(N * N).fill(-1);
  // borde seco: a la altura del agua vecina (plano), así el corte por vProf < 0 queda limpio y no hay paredes inclinadas
  const vecino = i => { let m = -1e9; const c = i % N; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const j = i + dr * N + dc; if (j < 0 || j >= N * N || Math.abs((j % N) - c) > 1) continue; if (PROF[j] > 0) m = Math.max(m, NIVEL[j]); } return m > -1e8 ? m : ALT[i] - .8; };
  const vert = i => { if (mapa[i] >= 0) return mapa[i]; const x = (i % N) * CELDA - MITAD, z = Math.floor(i / N) * CELDA - MITAD, p = PROF[i]; mapa[i] = pos.length / 3; const y = p > 0 ? NIVEL[i] : vecino(i); pos.push(x, y, z); prof.push(p > 0 ? p : Math.min(-.05, Math.max(-3, y - ALT[i]))); lago.push(LAGO[i]); return mapa[i]; };
  for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
    const a = r * N + c, b = a + 1, d = a + N, e = d + 1;
    if (PROF[a] > 0 || PROF[b] > 0 || PROF[d] > 0 || PROF[e] > 0) { const A = vert(a), B = vert(b), D = vert(d), E = vert(e); idx.push(A, D, B, B, D, E); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aProf', new THREE.Float32BufferAttribute(prof, 1)); g.setAttribute('aLago', new THREE.Float32BufferAttribute(lago, 1)); g.setIndex(idx);
  const U = { uDet: { value: texDetalle }, uT: { value: 0 }, uCielo: { value: new THREE.Color(.55, .7, .85) }, uSolDir: { value: new THREE.Vector3(0, 1, 0) }, uSolCol: { value: new THREE.Color(1, 1, 1) }, uCalidad: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, ...NIEBLA },
    vertexShader: `attribute float aProf, aLago; varying float vProf, vLago; varying vec3 vWp;
      #include <fog_pars_vertex>
      void main(){ vProf = aProf; vLago = aLago; vWp = position; vec4 mvPosition = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uDet; uniform float uT, uCalidad; uniform vec3 uCielo, uSolDir, uSolCol; varying float vProf, vLago; varying vec3 vWp;
      ${GLSL_NIEBLA_PARS}
      #include <fog_pars_fragment>
      float hOla(vec2 p){ vec2 f = mix(vec2(.0, -.06), vec2(.02, .013), vLago); return texture2D(uDet, p / 7. + uT * f).r * .6 + texture2D(uDet, p / 3.1 - uT * f.yx * 1.7).g * .4; }
      void main(){
        if (vProf < 0.) discard;
        float e = .25, h0 = hOla(vWp.xz); vec3 n = normalize(vec3((h0 - hOla(vWp.xz + vec2(e, 0.))) * 2.2, 1., (h0 - hOla(vWp.xz + vec2(0., e))) * 2.2));
        vec3 v = normalize(cameraPosition - vWp); float fres = pow(1. - max(dot(v, n), 0.), 3.);
        vec3 bajo = mix(vec3(.17, .36, .33), vec3(.03, .13, .16), clamp(vProf / 4., 0., 1.));
        vec3 c = bajo;
        if (uCalidad > .5) c = mix(c, uCielo * vec3(.7, .8, .88), fres * .6);                                  // reflejo del cielo (Media+)
        float spec = pow(max(dot(reflect(-uSolDir, n), v), 0.), 90.); c += uSolCol * spec * .9;
        float espuma = smoothstep(.45, .05, vProf) * (.55 + .45 * texture2D(uDet, vWp.xz / 2. + uT * .05).b) + (1. - vLago) * smoothstep(.62, .9, h0) * .25;
        c = mix(c, vec3(.92, .95, .95), clamp(espuma, 0., 1.) * .8);
        float a = mix(.5, .9, clamp(vProf / 3., 0., 1.)) + fres * .3;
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
  return {
    aguaEn, malla, salpicar,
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
