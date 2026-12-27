// Partículas en la GPU. Dos sistemas, los dos sin que el procesador mueva ni una partícula:
//  1) Simuladas (GPGPU): posición y velocidad viven en texturas y un sombreador las avanza en cada cuadro, con gravedad, freno del
//     aire, viento y choque contra el relieve real. Polvo de llantas y hélice, salpicaduras, humo y estelas en las puntas de las alas.
//  2) Ambiente: hojas que caen, polen a contraluz y luciérnagas de noche. Su posición sale de una fórmula en el sombreador.
// La cantidad depende de la calidad: de unas 550 en Baja a más de 10 000 en Ultra.
import * as THREE from 'three';
import { ATM } from './atmosfera.js';

export const TIPO = { polvo: 0, agua: 1, vapor: 2, humo: 3 };
const MAXE = 6;
const GLSL_ALTURA = `uniform sampler2D uAlt; uniform float uN, uCelda, uMitad;
  float alturaT(vec2 p){ vec2 f = clamp((p + uMitad) / uCelda, vec2(0.), vec2(uN - 1.01)); ivec2 i = ivec2(floor(f)); vec2 t = fract(f);
    return mix(mix(texelFetch(uAlt, i, 0).r, texelFetch(uAlt, i + ivec2(1, 0), 0).r, t.x), mix(texelFetch(uAlt, i + ivec2(0, 1), 0).r, texelFetch(uAlt, i + ivec2(1, 1), 0).r, t.x), t.y); }`;
const GLSL_AZAR = `vec4 az4(float n){ vec4 p = fract(vec4(n) * vec4(.1031, .1030, .0973, .1099)); p += dot(p, p.wzxy + 33.33); return fract((p.xxyz + p.yzzw) * p.zywx); }`;

export function crearParticulas({ renderer, escena, relieve, viento }) {
  const conFloat = !!renderer.extensions.get('EXT_color_buffer_float'), R = { uAlt: { value: relieve.tex }, uN: { value: relieve.N }, uCelda: { value: relieve.CELDA }, uMitad: { value: relieve.MITAD } };
  let lado = 0, A = null, par = 0, puntos = null, amb = null, cab = 0, cola = [], limpio = true, vivas = 0;
  const LUZ = { uSolP: { value: new THREE.Color(1, 1, 1) }, uAmbP: { value: new THREE.Color(.5, .5, .5) }, uNocheP: { value: 0 }, uLluviaP: { value: 0 } };
  const US = { tP: { value: null }, tV: { value: null }, uDt: { value: 0 }, uT: { value: 0 }, uLado: { value: 1 }, uE: { value: Array.from({ length: MAXE }, () => new THREE.Vector4(0, 0, 0, 0)) }, uEv: { value: Array.from({ length: MAXE }, () => new THREE.Vector4()) }, uEr: { value: Array.from({ length: MAXE }, () => new THREE.Vector4(-1, 0, 0, 0)) }, uEd: { value: Array.from({ length: MAXE }, () => new THREE.Vector4()) }, uVto: viento, uBorra: { value: 1 }, ...R };
  // simulación: P = posición + vida (1 → 0) · V = velocidad + (tipo · 10 + tamaño)
  const mS = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: US, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; precision highp int; layout(location = 0) out vec4 oP; layout(location = 1) out vec4 oV; uniform sampler2D tP, tV; uniform float uDt, uT, uLado, uBorra; uniform vec2 uVto; uniform vec4 uE[${MAXE}], uEv[${MAXE}], uEr[${MAXE}], uEd[${MAXE}];
      ${GLSL_ALTURA} ${GLSL_AZAR}
      void main(){ ivec2 c = ivec2(gl_FragCoord.xy); float id = float(c.y) * uLado + float(c.x), T = uLado * uLado; vec4 P = texelFetch(tP, c, 0), V = texelFetch(tV, c, 0);
        if (uBorra > .5) { oP = vec4(0., -1e4, 0., 0.); oV = vec4(0.); return; }
        for (int e = 0; e < ${MAXE}; e++) { if (uEr[e].x < 0.) continue; float k = mod(id - uEr[e].x + T, T); if (k >= uEr[e].y) continue; // nace una partícula nueva en este emisor
          vec4 r = az4(id * 1.37 + uT * 61.7 + float(e) * 7.), q = az4(id * 3.11 + uT * 17.3); float a = r.x * 6.2832, s = sqrt(r.y);
          oP = vec4(uE[e].xyz + vec3(cos(a) * s, (r.z - .3) * .5, sin(a) * s) * uE[e].w - uEv[e].xyz * uDt * r.w, 1.);
          oV = vec4(uEv[e].xyz + (vec3(q.x, q.y, q.z) * 2. - 1.) * uEv[e].w + vec3(0., uEd[e].y, 0.), uEr[e].z * 10. + uEd[e].x * (.7 + .6 * q.w)); return; }
        if (P.w <= 0.) { oP = vec4(0., -1e4, 0., 0.); oV = V; return; }
        float tipo = floor(V.w / 10. + .001), dur = tipo < .5 ? 2.6 : tipo < 1.5 ? 1.1 : tipo < 2.5 ? 1.5 : 4.; vec3 v = V.xyz, w = vec3(uVto.y * 1.6, 0., uVto.y * .7) * (.6 + .4 * sin(uT * .7 + P.x * .05));
        if (tipo > .5 && tipo < 1.5) v.y -= 9.8 * uDt; else v += (w + vec3(0., tipo > 2.5 ? 2.2 : .25, 0.) - v) * (1. - exp(-uDt * (tipo < .5 ? 2.1 : 1.3)));
        v += (az4(id + floor(uT * 8.)).xyz - .5) * uDt * (tipo < 1.5 && tipo > .5 ? 0. : 3.);
        vec3 p = P.xyz + v * uDt; float h = alturaT(p.xz), vida = P.w - uDt / dur; if (p.y < h + .05) { p.y = h + .05; v.y = abs(v.y) * .15; v.xz *= .6; if (tipo > .5 && tipo < 1.5) vida -= .35; } // choca con el relieve
        oP = vec4(p, vida); oV = vec4(v, V.w); }` });
  const eS = new THREE.Scene(), tS = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mS); tS.frustumCulled = false; eS.add(tS); const cam = new THREE.Camera();

  const UP = { tP: { value: null }, tV: { value: null }, uEsc: { value: 600 }, uLado: US.uLado, ...LUZ, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) };
  const mP = new THREE.ShaderMaterial({ uniforms: UP, transparent: true, depthWrite: false, fog: true,
    vertexShader: `uniform sampler2D tP, tV; uniform float uEsc, uLado; varying float vTipo, vVida, vGiro;
      #include <fog_pars_vertex>
      void main(){ int n = int(uLado); ivec2 c = ivec2(gl_VertexID % n, gl_VertexID / n); vec4 P = texelFetch(tP, c, 0), V = texelFetch(tV, c, 0); vTipo = floor(V.w / 10. + .001); vVida = P.w; vGiro = float(gl_VertexID) * 2.4;
        float t = 1. - P.w, tam = (V.w - vTipo * 10.) * (vTipo > .5 && vTipo < 1.5 ? 1. - t * .4 : 1. + t * (vTipo > 2.5 ? 4.5 : 3.2));
        vec4 mvPosition = viewMatrix * vec4(P.xyz, 1.); gl_Position = P.w > 0. ? projectionMatrix * mvPosition : vec4(2., 2., 2., 1.); gl_PointSize = P.w > 0. ? min(tam * uEsc / max(.4, -mvPosition.z), 190.) : 0.;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uSolP, uAmbP; varying float vTipo, vVida, vGiro;
      #include <fog_pars_fragment>
      float r2(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.545); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
      void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float a, t = 1. - vVida; vec3 c;
        if (vTipo > .5 && vTipo < 1.5) { a = smoothstep(1., .1, r) * .7 * vVida; c = vec3(.86, .92, .95); }
        else { float cs = cos(vGiro), sn = sin(vGiro); float n = r2(mat2(cs, -sn, sn, cs) * p * 1.9 + vGiro) * .65 + r2(p * 4.3 + vGiro) * .35; a = smoothstep(1., .15, r + (n - .5) * .9) * smoothstep(0., .1, t) * vVida * vVida; // bocanada con grumos
          if (vTipo < .5) { c = vec3(.62, .47, .32); a *= .34; } else if (vTipo < 2.5) { c = vec3(.95); a *= .22; } else { c = vec3(.09); a *= .5; } }
        if (a < .004) discard; float l = .62 + .38 * (-p.y); gl_FragColor = vec4(c * (uSolP * l + uAmbP), a);
        #include <fog_fragment>
      }` });

  const UA = { uT: US.uT, uCamP: { value: new THREE.Vector3() }, uEsc: UP.uEsc, uSolDir: ATM.uAtSol, ...LUZ, ...R, uCopa: { value: 0 } };
  const mA = new THREE.ShaderMaterial({ uniforms: UA, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uEsc, uNocheP, uLluviaP, uCopa; uniform vec3 uCamP, uSolDir; varying float vK, vA, vG; ${GLSL_ALTURA} ${GLSL_AZAR}
      void main(){ float id = float(gl_VertexID); vec4 r = az4(id * 1.93 + 5.), q = az4(id * 4.7 + 1.); vK = r.w < .42 ? 0. : r.w < .72 ? 1. : 2.; // polen, hoja, luciérnaga
        float L = vK < .5 ? 22. : vK < 1.5 ? 44. : 60.; vec3 p; vec2 d = vec2(uT * (.5 + q.x) * .7, uT * (.3 + q.y) * .45); d += vec2(sin(uT * (.4 + q.z) + r.x * 6.3), cos(uT * (.3 + q.x) + r.y * 6.3)) * (vK < 1.5 ? .9 : 2.2);
        p.xz = mod(r.xy * L + d - uCamP.xz, L) - L * .5 + uCamP.xz; float h = alturaT(p.xz), t = fract(uT * (.045 + .04 * q.z) + q.w); vG = uT * (1. + q.x * 2.) + id;
        if (vK < .5) p.y = max(h + .3, uCamP.y + (fract(r.z + uT * .013 * (q.y - .5)) - .5) * 9.); else if (vK < 1.5) p.y = h + 9. * (1. - t); else p.y = h + .5 + r.z * 2.6 + sin(uT * .8 + id) * .4;
        float dc = distance(p, cameraPosition), cerca = smoothstep(L * .5, L * .3, dc) * smoothstep(.5, 1.6, dc); vec3 vd = normalize(p - cameraPosition);
        if (vK < .5) vA = cerca * (1. - uNocheP) * (1. - uLluviaP) * (.1 + .9 * pow(max(dot(vd, uSolDir), 0.), 5.)); else if (vK < 1.5) vA = cerca * uCopa * smoothstep(0., .06, t) * smoothstep(1., .94, t); else vA = cerca * uCopa * uNocheP * (1. - uLluviaP) * pow(max(0., sin(uT * (1.1 + q.x) + id * 2.1)), 3.);
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = vA > .01 ? projectionMatrix * mv : vec4(2., 2., 2., 1.); gl_PointSize = vA > .01 ? clamp((vK < .5 ? .028 : vK < 1.5 ? .16 : .42) * uEsc / -mv.z, 1.5, 46.) : 0.; }`,
    fragmentShader: `uniform vec3 uSolP, uAmbP; varying float vK, vA, vG;
      void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p), a; vec3 c;
        if (vK < .5) { a = exp(-r * 4.) * vA; c = vec3(1., .93, .72) * (uSolP * 1.3 + uAmbP); }
        else if (vK < 1.5) { float cs = cos(vG), sn = sin(vG); p = mat2(cs, -sn, sn, cs) * p; p.y /= max(.18, abs(sin(vG * .7))); a = step(abs(p.y), .5 * (1. - p.x * p.x)) * step(abs(p.x), .98) * vA; if (a < .3) discard; c = mix(vec3(.35, .42, .1), vec3(.62, .36, .1), fract(vG * .13)) * (uSolP * .6 + uAmbP) * (abs(p.y) < .04 ? .7 : 1.); }
        else { a = (exp(-r * 5.) * .55 + exp(-r * 40.)) * vA; c = vec3(1.5, 2.1, .5); }
        if (a < .01) discard; gl_FragColor = vec4(c, a); }` });

  const vaciar = () => { if (A) A.forEach(a => a.dispose()); A = null; if (puntos) { escena.remove(puntos); puntos.geometry.dispose(); puntos = null; } if (amb) { escena.remove(amb); amb.geometry.dispose(); amb = null; } };
  const geoN = n => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(n * 3), 3)); g.setDrawRange(0, n); return g; };
  return {
    LUZ, get cantidad() { return lado * lado; },
    preparar(n, na) { vaciar(); cab = 0; cola = []; limpio = true;
      if (conFloat && n) { lado = Math.ceil(Math.sqrt(n)); US.uLado.value = lado; A = [0, 1].map(() => { const r = new THREE.WebGLMultipleRenderTargets(lado, lado, 2, { depthBuffer: false }); r.texture.forEach(t => { t.type = THREE.FloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; }); return r; });
        puntos = new THREE.Points(geoN(lado * lado), mP); puntos.frustumCulled = false; puntos.renderOrder = 6; puntos.visible = false; escena.add(puntos); } else lado = 0;
      if (na) { amb = new THREE.Points(geoN(na), mA); amb.frustumCulled = false; amb.renderOrder = 5; escena.add(amb); } },
    /** emite n partículas (puede ser fracción: se acumula fuera). op: { tipo, pos, vel, radio, dispersa, tam, sube } */
    emitir(op) { if (!A || op.n < 1 || cola.length >= MAXE) return; cola.push(op); vivas = 5; },
    ver(v) { if (amb) amb.visible = v; },
    paso(dt, t, camP, alto, fov, copa) {
      UP.uEsc.value = alto / (2 * Math.tan(fov * Math.PI / 360)); US.uT.value = t % 3600; UA.uCamP.value.copy(camP); UA.uCopa.value = copa;
      if (!A) return; vivas -= dt; if (vivas <= 0 && !limpio) { puntos.visible = false; cola.length = 0; return; } // sin partículas vivas no se gasta nada
      US.uDt.value = Math.min(dt, .05); US.uBorra.value = limpio ? 1 : 0; const T = lado * lado;
      for (let e = 0; e < MAXE; e++) { const o = cola[e]; if (!o) { US.uEr.value[e].x = -1; continue; } const n = Math.min(Math.floor(o.n), T >> 2);
        US.uE.value[e].set(o.pos.x, o.pos.y, o.pos.z, o.radio ?? .3); US.uEv.value[e].set(o.vel?.x || 0, o.vel?.y || 0, o.vel?.z || 0, o.dispersa ?? 1); US.uEr.value[e].set(cab, n, o.tipo, 0); US.uEd.value[e].set(o.tam ?? .5, o.sube ?? 0, 0, 0); cab = (cab + n) % T; }
      if (!limpio) cola.length = 0;
      US.tP.value = A[par].texture[0]; US.tV.value = A[par].texture[1]; par = 1 - par;
      const ant = renderer.getRenderTarget(), au = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(A[par]); renderer.render(eS, cam); renderer.setRenderTarget(ant); renderer.autoClear = au; limpio = false;
      UP.tP.value = A[par].texture[0]; UP.tV.value = A[par].texture[1]; puntos.visible = true;
    },
  };
}
