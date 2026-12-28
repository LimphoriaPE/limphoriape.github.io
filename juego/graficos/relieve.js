// Relieve del terreno: todo sale de fórmulas (ruido procedural), sin descargar nada.
//  · Al cargar, la GPU dibuja una vez tres mapas que se repiten sin costura:
//      peña  — bloques y grietas de roca       (R,G = normal · B = altura · A = sombra de las grietas)
//      copas — el bosque visto desde el aire   (R,G = normal · B = altura · A = color de cada árbol)
//      chacra — parcelas de cultivo            (R = color · G = distancia al cerco · B = surcos)
//  · crearRelieve(): malla fina que acompaña a la cámara y empuja la roca hacia afuera (desplazamiento) en los barrancos.
//    Es solo a la vista: por donde se camina, choca o rueda sigue mandando la misma altura de siempre.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const GLSL_BASE = `precision highp float; varying vec2 vUv; uniform float uPx;
  vec3 h23(vec2 p){ uvec2 q = uvec2(ivec2(p) + 4096) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; uvec3 r = n * uvec3(1597334673u, 3812015801u, 2798796415u); return vec3(r) * (1. / 4294967295.); }
  float vr(vec2 p, float f){ p *= f; vec2 i = floor(p), u = fract(p); u = u * u * (3. - 2. * u); return mix(mix(h23(mod(i, f)).x, h23(mod(i + vec2(1., 0.), f)).x, u.x), mix(h23(mod(i + vec2(0., 1.), f)).x, h23(mod(i + 1., f)).x, u.x), u.y); }
  float fbm(vec2 p, float f){ return vr(p, f) * .5 + vr(p + .37, f * 2.) * .27 + vr(p + .71, f * 4.) * .15 + vr(p + .13, f * 8.) * .08; }
  // celdas de Voronoi: x, y = distancias a los dos puntos más cercanos · z = azar de la celda · w = inclinación de su cara
  vec4 vor(vec2 p, float f, float j){ p *= f; vec2 i = floor(p), u = fract(p); float a = 9., b = 9.; vec3 id = vec3(0.); vec2 r0 = vec2(0.);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec3 h = h23(mod(i + o, f)); vec2 r = o + .5 + (h.xy - .5) * j - u; float d = length(r); if (d < a) { b = a; a = d; id = h23(mod(i + o, f) + 77.); r0 = r; } else b = min(b, d); }
    return vec4(a, b, id.x, dot(r0, id.yz * 2. - 1.)); }`;
const FORMA = {
  // peña: lomos y canales quebrados (ruido con pliegues), escalones de capas y bloques sueltos, sin contornos de mosaico
  pena: `float lomo(vec2 p, float f){ float v = 1. - abs(vr(p, f) * 2. - 1.); return v * v; }
    vec2 forma(vec2 p){ vec2 q = p + (vec2(fbm(p, 5.), fbm(p + .5, 5.)) - .5) * .16; float a = lomo(q, 4.), b = lomo(q + .19, 9.), c = lomo(q + .47, 19.), d = lomo(q + .73, 41.);
      float l = a * .5 + b * .28 * (.4 + a) + c * .16 * (.3 + b) + d * .08; float e = fbm(q + .31, 7.) * 7., t = (floor(e) + smoothstep(.55, 1., fract(e))) / 7.;
      vec2 w = q + (vec2(vr(p, 31.), vr(p + .3, 31.)) - .5) * .03; vec4 v = vor(w, 13., 1.), u = vor(w + .4, 31., 1.); float h = l * .52 + t * .34 + (v.z * .7 + v.w * .7) * .1 + (u.z * .7 + u.w * .6) * .05;
      return vec2(clamp(h, 0., 1.), mix(.38, 1., smoothstep(.16, .5, h + (fbm(p, 23.) - .5) * .25))); }
    float relieve(){ return 7.5; } vec4 junta(vec2 n, vec2 f, vec2 p){ return vec4(n, f.x, f.y); }`,
  // copas: cada árbol es una cúpula de distinto tamaño; gana la más alta
  copas: `vec2 forma(vec2 p){ vec2 q = p * 9., i = floor(q), u = fract(q); float m = 0., t = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec3 h = h23(mod(i + o, 9.)); vec2 r = o + .5 + (h.xy - .5) * .8 - u; float R = .52 + h.z * .4, d = dot(r, r) / (R * R), z = (.55 + h.z * .45) * sqrt(max(0., 1. - d)); if (z > m) { m = z; t = fract(h.x * 7.3 + h.y * 3.1); } }
      return vec2(m * (.82 + .3 * vr(p, 72.)) , t); }
    float relieve(){ return 7.; } vec4 junta(vec2 n, vec2 f, vec2 p){ return vec4(n, f.x, f.y); }`,
  chacra: `vec2 forma(vec2 p){ vec4 a = vor(p + (vec2(vr(p, 7.), vr(p + .5, 7.)) - .5) * .03, 9., .72); return vec2(a.y - a.x, a.z); }
    float relieve(){ return 0.; } vec4 junta(vec2 n, vec2 f, vec2 p){ float g = f.y * 3.14159; vec2 d = vec2(round(cos(g) * 60.), round(sin(g) * 60.)); return vec4(f.y, clamp(f.x * 2.5, 0., 1.), .5 + .5 * sin(dot(p, d) * 6.28318), 1.); }`,
};
export function hornearRelieve(renderer, liviano) {
  const L = liviano ? 256 : 512, esc = new THREE.Scene(), cam = new THREE.Camera(), tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); tri.frustumCulled = false; esc.add(tri); const antes = renderer.getRenderTarget(), out = {};
  for (const k in FORMA) {
    const rt = new THREE.WebGLRenderTarget(L, L, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: liviano ? 2 : 6 });
    const m = tri.material = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 / L } }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader: VERT, fragmentShader: `${GLSL_BASE}\n${FORMA[k]}
      void main(){ vec2 f = forma(vUv); float r = relieve(); vec2 n = vec2(.5); if (r > 0.) { vec2 e = vec2(uPx * ${(L / 256).toFixed(1)}, 0.); n = normalize(vec3((forma(vUv - e.xy).x - forma(vUv + e.xy).x) * r, (forma(vUv - e.yx).x - forma(vUv + e.yx).x) * r, 1.)).xy * .5 + .5; } gl_FragColor = junta(n, f, vUv); }` });
    renderer.setRenderTarget(rt); renderer.render(esc, cam); m.dispose(); out[k] = rt.texture;
  }
  renderer.setRenderTarget(antes); tri.geometry.dispose(); return out;
}

/* ── trozos de sombreador que comparten el terreno, la malla fina y el bosque lejano ── */
export const REL = { uPena: { value: null }, uCopas: { value: null }, uChacra: { value: null } };
export const GLSL_REL_PARS = 'uniform sampler2D uPena, uCopas, uChacra;';
export const METROS_PENA = 58;
// orilla del bosque: el mismo quiebre con ruido para el terreno y para la capa de copas, así no queda un filo recto
export const GLSL_BORDE_BOSQUE = 'float enBosque(float b, float ru){ return b + ru * .5; }';
// el bosque desde el aire: copas redondas, cada una con su verde; y algún yarumo plateado
export const GLSL_COPAS = `void copasEn(vec3 p, float dc, float det, inout vec3 dif, inout vec3 n, inout float oc){
    vec4 a = texture2D(uCopas, p.xz / 76.), b = texture2D(uCopas, p.xz / 251. + .31), g = texture2D(uCopas, p.xz / 1330. + .17); float k = 1. - smoothstep(500., 3200., dc);
    vec2 m = (a.xy * 2. - 1.) * mix(.45, 1.05, k) + (b.xy * 2. - 1.) * .75 + (g.xy * 2. - 1.) * .3; n += vec3(m.x, 0., m.y) * 1.05;
    float h = mix(b.b, a.b, .35 + .35 * k), t = a.a; oc = mix(.42, 1.12, smoothstep(.12, .78, h));
    vec3 v = mix(vec3(.66, .86, .74), vec3(1.2, 1.12, .86), t * .6 + det * .4); v = mix(v, vec3(1.75, 1.7, 1.9), smoothstep(.965, .97, t) * k * det * 1.4);
    dif *= v * (.72 + .5 * g.b); }`;

/** malla fina con desplazamiento. datos: { N, CELDA, MITAD, ALT }, geo: la del terreno (de ahí salen normales y colores), permiso(x, z): 0–1 dónde se puede */
export function crearRelieve({ escena, material, datos, geo, permiso, tAlt, tCol, tDet }) {
  const { N, CELDA, MITAD } = datos, nor = geo.attributes.normal, pe = geo.attributes.aPend, bo = geo.attributes.aBos, d = new Uint8Array(N * N * 4), q = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { d[i * 4] = Math.round((nor.getX(i) * .5 + .5) * 255); d[i * 4 + 1] = Math.round((nor.getZ(i) * .5 + .5) * 255); d[i * 4 + 2] = Math.round(pe.getX(i) * 255); d[i * 4 + 3] = Math.round(bo.getX(i) * 255);
    if (pe.getX(i) > .3) q[i] = Math.round(255 * permiso((i % N) * CELDA - MITAD, Math.floor(i / N) * CELDA - MITAD, i)); }
  { const e = q.slice(); for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) { const i = r * N + c; let m = 255; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) m = Math.min(m, pe.getX(i + a * N + b) > .3 ? e[i + a * N + b] : 255); q[i] = Math.min(e[i], m); } } // margen de una celda alrededor de caminos, casas y agua
  const tex = (a, f) => { const t = new THREE.DataTexture(a, N, N, f); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const U = { uRNor: { value: tex(d, THREE.RGBAFormat) }, uRPer: { value: tex(q, THREE.RedFormat) }, uRAlt: { value: tAlt }, uRCol: { value: tCol }, uRDet: { value: tDet }, uRG: { value: new THREE.Vector4(N, CELDA, MITAD, .5) }, uRR: { value: 100 }, uRYo: { value: new THREE.Vector3() } };
  const vertice = sh => { Object.assign(sh.uniforms, U); // reemplaza los datos que en el terreno vienen por vértice
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aRej; uniform sampler2D uRNor, uRPer, uRCol, uRDet; uniform highp sampler2D uRAlt; uniform vec4 uRG; uniform float uRR; uniform vec3 uRYo;
      float alturaR(vec2 p){ vec2 f = clamp((p + uRG.z) / uRG.y, vec2(0.), vec2(uRG.x - 1.01)); ivec2 i = ivec2(floor(f)); vec2 t = fract(f); float a = texelFetch(uRAlt, i, 0).r, b = texelFetch(uRAlt, i + ivec2(1, 0), 0).r, c = texelFetch(uRAlt, i + ivec2(0, 1), 0).r, e = texelFetch(uRAlt, i + ivec2(1, 1), 0).r;
        return t.x + t.y < 1. ? a + (b - a) * t.x + (c - a) * t.y : e + (c - e) * (1. - t.x) + (b - e) * (1. - t.y); }`)
      .replace('#include <beginnormal_vertex>', `float celR = uRG.w * exp2(aRej.z); vec2 rP = floor(cameraPosition.xz / (celR * 2.)) * celR * 2. + aRej.xy * celR, rT = ((rP + uRG.z) / uRG.y + .5) / uRG.x;
        vec4 rN = texture2D(uRNor, rT); vec2 rXZ = rN.xy * 2. - 1.; vec3 objectNormal = normalize(vec3(rXZ.x, sqrt(max(.02, 1. - dot(rXZ, rXZ))), rXZ.y));
        float rRu = textureLod(uRDet, rP / 210., 0.).b * .55 + textureLod(uRDet, rP / 47., 0.).g * .45 - .5, rD = distance(rP, cameraPosition.xz);
        float rK = smoothstep(.5, .8, rN.z + rRu * .5 - .22 * smoothstep(.35, .75, rN.w)) * texture2D(uRPer, rT).r * (1. - smoothstep(uRR * .72, uRR * .96, rD));
        float rA = mix(.05, 1., smoothstep(2.5, 13., min(distance(rP, uRYo.xz), rD)));                 // junto a ti casi no se levanta: los pies no se hunden
        float rH = textureLod(uPena, rP / ${METROS_PENA.toFixed(1)}, max(aRej.z - 1., 0.)).b * 3. - .7 + textureLod(uPena, rP / 17. + .4, aRej.z + .5).b * 1.1; rH = max(rH, 0.);`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(rP.x, alturaR(rP), rP.y); transformed.y -= 1.5 * (1. - smoothstep(0., .05, rK)); transformed += objectNormal * (.03 + rH * rA) * rK;
        vColor = texture2D(uRCol, rT).rgb / 1.05; vRio = 0.; vPend = rN.z; vW = transformed; vNw = objectNormal; vProf = -9.; vBos = rN.w;`); };
  let malla = null, hay = false; const ult = new THREE.Vector3(1e9, 0, 0);
  function armar(c, pbr) { // c: { celda, lado, niveles }
    if (malla) { escena.remove(malla); malla.geometry.dispose(); malla = null; } if (!c) return;
    const n = c.lado, h = n / 2, pos = [], idx = []; U.uRG.value.w = c.celda; ult.set(1e9, 0, 0); U.uRR.value = h * c.celda * 2 ** (c.niveles - 1);
    for (let l = 0; l < c.niveles; l++) { const b = pos.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(i - h, j - h, l);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (l && i > h / 2 && i < n - h / 2 - 1 && j > h / 2 && j < n - h / 2 - 1) continue; const a = b + j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } // el centro lo cubre el nivel más fino
    const g = new THREE.BufferGeometry(); g.setAttribute('aRej', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('position', g.attributes.aRej); g.setIndex(idx);
    malla = new THREE.Mesh(g, API.material.userData.fisico !== !!pbr ? API.material.userData.par : API.material); malla.frustumCulled = false; malla.receiveShadow = true; malla.renderOrder = -1; escena.add(malla); // se pinta antes que el terreno: lo tapado no se calcula dos veces
  }
  const API = { material, vertice, armar, U, get malla() { return malla; }, update(cam, yo, sobre) { if (!malla) return; U.uRYo.value.copy(yo);
      if (Math.hypot(cam.x - ult.x, cam.z - ult.z) > CELDA * .5) { ult.copy(cam); hay = false; const R = Math.ceil(U.uRR.value / CELDA), c0 = Math.round((cam.x + MITAD) / CELDA), r0 = Math.round((cam.z + MITAD) / CELDA); // si no hay barrancos cerca, no se dibuja nada
        for (let r = Math.max(0, r0 - R); r <= Math.min(N - 1, r0 + R) && !hay; r++) for (let c = Math.max(0, c0 - R); c <= Math.min(N - 1, c0 + R); c++) if (q[r * N + c] > 40 && pe.getX(r * N + c) > .42) { hay = true; break; } }
      malla.visible = hay && sobre < U.uRR.value * .9; } };
  return API;
}
