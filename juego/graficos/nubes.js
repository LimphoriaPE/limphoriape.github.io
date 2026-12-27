// Nubes volumétricas: la GPU avanza paso a paso por dentro de cada nube (ray marching) y calcula cuánta luz del sol le llega.
//  · Media, Alta y Ultra: volumen real con ruido 3D (Perlin-Worley), bordes deshilachados, luz con autosombra y borde plateado.
//    Se dibujan a menor resolución, se afinan cuadro a cuadro (acumulación temporal) y respetan montañas y avioneta.
//  · Baja: «impostores volumétricos». La misma nube se calcula una sola vez al cargar, iluminada desde seis lados, y cada tarjeta
//    mezcla esos lados según dónde está el sol. Cuesta casi lo mismo que una foto pegada.
// Las nubes están en los mismos lugares que antes: el encargo de atravesarlas y el multijugador siguen igual.
import * as THREE from 'three';
import { ATM, GLSL_AIRE } from './atmosfera.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const cuadroCompleto = m => { const e = new THREE.Scene(), t = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); t.frustumCulled = false; e.add(t); return e; };
const camFija = new THREE.Camera();
const pintar = (renderer, esc, rt, capa) => { const a = renderer.getRenderTarget(), au = renderer.autoClear; renderer.autoClear = false; capa === undefined ? renderer.setRenderTarget(rt) : renderer.setRenderTarget(rt, capa); renderer.render(esc, camFija); renderer.setRenderTarget(a); renderer.autoClear = au; };

/* ruido 3D que se repite sin costura: R = Perlin-Worley (forma), G = Worley fino (bordes), B = Worley medio */
const GLSL_RUIDO = `
  vec3 h33(vec3 p){ uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u); q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u); return vec3(q) * (1. / 4294967295.); }
  float worley(vec3 p, float f){ p *= f; vec3 i = floor(p), u = fract(p); float m = 1e4;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 o = vec3(x, y, z), h = h33(mod(i + o, f)) ; vec3 d = o + h - u; m = min(m, dot(d, d)); } return 1. - clamp(sqrt(m), 0., 1.); }
  float perlin(vec3 p, float f){ p *= f; vec3 i = floor(p), u = fract(p), w = u * u * u * (u * (u * 6. - 15.) + 10.); float r[8]; int k = 0;
    for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) for (int z = 0; z < 2; z++) { vec3 o = vec3(x, y, z); r[k++] = dot(h33(mod(i + o, f)) * 2. - 1., u - o); }
    return mix(mix(mix(r[0], r[1], w.z), mix(r[2], r[3], w.z), w.y), mix(mix(r[4], r[5], w.z), mix(r[6], r[7], w.z), w.y), w.x); }
  vec4 ruidoNube(vec3 p){ float pe = 0., a = 1.; float f = 4.; for (int i = 0; i < 4; i++) { pe += perlin(p, f) * a; f *= 2.; a *= .5; } pe = clamp(abs(pe * .62 + .5), 0., 1.);
    float w0 = worley(p, 4.) * .625 + worley(p, 8.) * .25 + worley(p, 16.) * .125, w1 = worley(p, 8.) * .625 + worley(p, 16.) * .25 + worley(p, 24.) * .125, w2 = worley(p, 6.);
    return vec4(clamp((pe - (w0 - 1.)) / (1. - (w0 - 1.)), 0., 1.), w1, w2, 1.); }`;
function hornearRuido(renderer, L) {
  const rt = new THREE.WebGL3DRenderTarget(L, L, L, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false });
  const t = rt.texture; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false;
  const U = { uZ: { value: 0 } }, m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, depthTest: false, depthWrite: false, vertexShader: VERT.replace('varying', 'out'),
    fragmentShader: `precision highp float; in vec2 vUv; out vec4 col; uniform float uZ; ${GLSL_RUIDO} void main(){ col = ruidoNube(vec3(vUv, uZ)); }` }), e = cuadroCompleto(m);
  for (let z = 0; z < L; z++) { U.uZ.value = (z + .5) / L; pintar(renderer, e, rt, z); }
  m.dispose(); return t;
}

/* mapa del tiempo: dónde hay nubes, a qué altura y qué tan gruesas (sale de las mismas posiciones de siempre) */
const Y0 = -260, YH = 1000; // la capa alta va de FINCA.y − 260 a FINCA.y + 1200
function mapaTiempo(altas, mar, fincaY, dom, n = 256) {
  const d = new Uint8Array(n * n * 4), cel = 2 * dom / n;
  const poner = (x, z, r, f) => { const R = Math.ceil(r / cel), c0 = Math.floor((x + dom) / cel), r0 = Math.floor((z + dom) / cel);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const q = Math.hypot((c0 + i + .5) * cel - dom - x, (r0 + j + .5) * cel - dom - z) / r; if (q >= 1) continue; const k = (((r0 + j) % n + n) % n * n + ((c0 + i) % n + n) % n) * 4; f(k, 1 - q * q); } };
  for (const [x, y, z, t] of altas) poner(x, z, t * .5, (k, v) => { const c = v * 255; if (c <= d[k]) return; d[k] = c; d[k + 1] = Math.max(0, Math.min(255, (y - t * .17 - fincaY - Y0) / YH * 255)); d[k + 3] = Math.max(20, Math.min(255, t * .46 / 700 * 255)); });
  for (const [x, , z, t] of mar) poner(x, z, t * .62, (k, v) => { d[k + 2] = Math.min(255, d[k + 2] + v * 200); });
  const tx = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true; return tx;
}
function mapaFinca(pts, F, n = 96) { // el anillo de nubes que abraza la finca (no viaja con el viento)
  const d = new Uint8Array(n * n * 4), M = 1500, cel = 2 * M / n;
  for (const [x, y, z, t] of pts) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = F.x - M + (i + .5) * cel, Z = F.z - M + (j + .5) * cel, q = Math.hypot(X - x, Z - z) / (t * .56); if (q >= 1) continue; const casa = Math.min(1, Math.max(0, (Math.hypot(X - F.x, Z - F.z) - 190) / 140)), k = (j * n + i) * 4, c = (1 - q * q) * 255 * casa; if (c <= d[k]) continue;
    d[k] = c; d[k + 1] = Math.max(0, Math.min(255, (y - t * .17 - F.y - Y0) / YH * 255)); d[k + 3] = Math.max(20, t * .4 / 700 * 255); }
  const tx = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true; return tx;
}

const GLSL_DENSIDAD = `
  uniform sampler2D uMapa, uMapaF; uniform sampler3D uRuido; uniform vec2 uOff; uniform vec3 uFinca, uCapas; uniform float uDom, uMar, uNub, uTn;
  // uCapas: piso y techo del mar de nubes, techo de la capa alta
  float remapa(float v, float a, float b){ return clamp((v - a) / (b - a), 0., 1.); }
  float densidad(vec3 p, bool fino){
    vec2 q = p.xz - uOff; float forma, cob, h; vec3 pr = vec3(q.x, p.y - uTn * .6, q.y);
    if (p.y < uCapas.y) { // mar de nubes: capa baja y pareja, con lomos
      h = (p.y - uCapas.x) / (uCapas.y - uCapas.x); if (h < 0.) return 0.;
      cob = texture(uMapa, q / (2. * uDom) + .5).b * uMar; if (cob < .02) return 0.;
      forma = smoothstep(0., .18, h) * smoothstep(1., .45, h / (.35 + .65 * cob)); cob *= .78;
    } else {
      vec4 m = texture(uMapa, q / (2. * uDom) + .5); vec2 f = (p.xz - uFinca.xz) / 3000. + .5;
      if (all(greaterThan(f, vec2(0.))) && all(lessThan(f, vec2(1.)))) { vec4 a = texture(uMapaF, f); if (a.r > m.r) { m = a; pr = vec3(p.x + uTn * 1.5, p.y, p.z); } }
      cob = m.r * (.9 + .25 * uNub); if (cob < .03) return 0.;
      float base = uFinca.y + ${Y0.toFixed(1)} + m.g * ${YH.toFixed(1)}, alto = m.a * 700. * (.55 + .6 * m.r);
      h = (p.y - base) / max(alto, 60.); if (h < 0. || h > 1.) return 0.;
      forma = smoothstep(0., .1, h) * smoothstep(1., .3, h); // base plana, copa redonda (cúmulo)
    }
    vec4 r = texture(uRuido, pr / 980.);
    float d = remapa(r.r * forma, 1. - cob * .92, 1.) ; if (d <= 0.) return 0.;
    if (fino) { vec4 e = texture(uRuido, pr / 235. + vec3(0., -uTn * .0012, 0.)); float w = mix(1. - e.g, e.g, clamp(h * 3., 0., 1.)); d = remapa(d, (1. - w) * .62, 1.); }
    return min(1., d * 1.7) * (.6 + .5 * h);
  }`;

export function crearNubes({ renderer, FINCA, dom, puntos, off, texNiebla }) {
  let ruido = null, mapaA = null, rts = null, tam = [0, 0], par = 0, hist = false, conf = null, cuadro = 0;
  const G = {};
  const U = { uMapa: { value: null }, uMapaF: { value: null }, uRuido: { value: null }, uOff: { value: off }, uDom: { value: dom }, uFinca: { value: new THREE.Vector3(FINCA.x, FINCA.y, FINCA.z) }, uCapas: { value: new THREE.Vector3(850, 1090, FINCA.y + 1200) }, uMar: { value: 1 }, uNub: { value: 0 }, uTn: { value: 0 },
    tProf: { value: null }, uCam: { value: new THREE.Vector3() }, uCamW: { value: new THREE.Matrix4() }, uTan: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(.3, 16000) }, uJit: { value: 0 }, uSolCol: { value: new THREE.Color() }, uAmbS: { value: new THREE.Color() }, uAmbB: { value: new THREE.Color() }, fogDensity: { value: 1.1e-4 }, ...ATM };
  const fragMarcha = (pasos, luz) => `precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 col;
    uniform sampler2D tProf; uniform vec3 uCam, uSolCol, uAmbS, uAmbB; uniform mat4 uCamW; uniform vec2 uTan, uNF; uniform float uJit, fogDensity;
    ${GLSL_AIRE}
    ${GLSL_DENSIDAD}
    float hg(float c, float g){ float k = 1. + g * g - 2. * g * c; return (1. - g * g) / (12.566 * pow(k, 1.5)); }
    float sombra(vec3 p){ float s = 0., t = 0., dt = 26.; for (int i = 0; i < ${luz}; i++) { t += dt; s += densidad(p + uAtSol * t, false) * dt; t += dt * .35; dt *= 1.85; } return s; }
    void main(){
      vec2 n = vUv * 2. - 1.; vec3 v = vec3(n * uTan, -1.); float lv = length(v); vec3 rd = mat3(uCamW) * (v / lv);
      float z = texture(tProf, vUv).r, zv = z >= .99999 ? 1e6 : uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)), tMax = min(zv * lv, 13000.);
      float abajo = uCapas.x, arriba = uCapas.z, medio = uFinca.y + ${Y0.toFixed(1)}, iy = 1. / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y);
      float a = (abajo - uCam.y) * iy, b = (arriba - uCam.y) * iy, t = max(min(a, b), 0.), t1 = min(max(a, b), tMax);
      col = vec4(0., 0., 0., 1.); if (t >= t1) return;
      float c = dot(rd, uAtSol), fase = mix(hg(c, .72), hg(c, -.22), .32), fase2 = mix(hg(c, .4), hg(c, -.1), .4);
      float ex = 1., dens, pD = 0., pW = 0.; vec3 L = vec3(0.);
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uJit);
      float dt0 = clamp((t1 - t) / float(${pasos}), 28., 130.); t += dt0 * jit * min(.42 + t / 1900., 1.9); int vacios = 0;
      for (int i = 0; i < ${pasos}; i++) {
        if (t > t1 || ex < .02) break; vec3 p = uCam + rd * t; float dt = dt0 * min(.42 + t / 1900., 1.9);
        if (p.y > uCapas.y && p.y < medio) { float s = ((rd.y > 0. ? medio : uCapas.y) - p.y) * iy; if (s < 0.) break; t += max(s, 1.) + dt * jit * .5; continue; } // salta el aire libre entre las dos capas
        dens = densidad(p, true);
        if (dens <= 0.) { vacios++; t += dt * (vacios > 2 ? 1.9 : 1.); continue; } vacios = 0;
        float sg = dens * .058, ds = sombra(p) * .05, h = clamp((p.y - uCapas.x) / (uCapas.z - uCapas.x), 0., 1.);
        // luz directa con dispersión múltiple aproximada (dos octavas) y «polvo» en los bordes
        vec3 s = uSolCol * (exp(-ds) * fase * 8. + exp(-ds * .3) * fase2 * 8. + exp(-ds * .07) * .1) * (1. - .6 * exp(-dens * 9.) * (1. - max(c, 0.)));
        s += mix(uAmbB, uAmbS, .35 + .65 * clamp(1. - dens * .5, 0., 1.)) * (.42 + .5 * exp(-dens * 1.6));
        float tr = exp(-sg * dt); L += s * (1. - tr) * ex; float w = (1. - tr) * ex; pD += t * w; pW += w; ex *= tr; t += dt;
      }
      if (pW < .003) return;
      float D = pD / pW; vec3 at = atPasoN(fogDensity, rd, D); L = L * at + atLuz(rd) * (1. - at) * (1. - ex); // el aire también tapa las nubes lejanas
      float lejos = smoothstep(13000., 8500., D); col = vec4(L * lejos, mix(1., ex, lejos));
    }`.replace('atPasoN(', 'atPaso(').replace(/cameraPosition/g, 'uCam');
  const UT = { tProf: U.tProf, uNF: U.uNF, tAct: { value: null }, tHis: { value: null }, uPrev: { value: new THREE.Matrix4() }, uCamW: U.uCamW, uCam: U.uCam, uTan: U.uTan, uMez: { value: 0 }, uTx: { value: new THREE.Vector2() }, uAltN: { value: 0 } };
  const escT = cuadroCompleto(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: UT, depthTest: false, depthWrite: false, vertexShader: VERT.replace('varying', 'out'),
    fragmentShader: `precision highp float; in vec2 vUv; out vec4 col; uniform sampler2D tAct, tHis, tProf; uniform vec2 uNF; float lin(vec2 u){ return uNF.x * uNF.y / (uNF.y - texture(tProf, u).r * (uNF.y - uNF.x)); } uniform mat4 uPrev, uCamW; uniform vec3 uCam; uniform vec2 uTan, uTx; uniform float uMez, uAltN;
      void main(){ vec4 c = texture(tAct, vUv), mn = c, mx = c, s = c; float z0 = lin(vUv), sw = 4.; // lo que está cerca (tu avioneta) no se mezcla con la nube de atrás
        s *= 4.; for (int i = 0; i < 8; i++) { int k = i < 4 ? i : i + 1; vec2 o = vec2(k % 3 - 1, k / 3 - 1); if (z0 < 80. && abs(lin(vUv + o * uTx) - z0) > .3 * z0) continue; vec4 q = texture(tAct, vUv + o * uTx); float k2 = o.x * o.y == 0. ? 2. : 1.; mn = min(mn, q); mx = max(mx, q); s += q * k2; sw += k2; } s /= sw; // campana 3×3
        vec3 v = vec3((vUv * 2. - 1.) * uTan, -1.), rd = normalize(mat3(uCamW) * v); float D = clamp(abs(uAltN - uCam.y) / max(abs(rd.y), .02), 500., 9000.);
        vec4 p = uPrev * vec4(uCam + rd * D, 1.); vec2 u = p.xy / p.w * .5 + .5; bool ok = p.w > 0. && all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)));
        vec4 h = clamp(texture(tHis, u), mn - .02, mx + .02); col = mix(mix(c, s, .85), h, ok ? uMez : 0.); }` }));
  const PV = new THREE.Matrix4(), ant = new THREE.Matrix4(); let escM = null, clave = '';
  function preparar(q) { // q = tabla de calidad: { escala, pasos, luz, ruido, cantidad }
    conf = q; hist = false; if (!q) return;
    if (!ruido) { ruido = hornearRuido(renderer, q.ruido); U.uRuido.value = ruido; U.uMapaF.value = mapaFinca(puntos.finca, FINCA); }
    if (!mapaA || mapaA.n !== q.cantidad) { mapaA?.t.dispose(); mapaA = { n: q.cantidad, t: mapaTiempo(puntos.altas.slice(0, q.cantidad), puntos.mar, FINCA.y, dom) }; U.uMapa.value = mapaA.t; }
    const k = q.pasos + '/' + q.luz; if (k !== clave) { clave = k; escM?.children[0].material.dispose(); escM = cuadroCompleto(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, depthTest: false, depthWrite: false, fog: false, vertexShader: VERT.replace('varying', 'out'), fragmentShader: fragMarcha(q.pasos, q.luz) })); }
  }
  return {
    preparar, U, mapa: () => mapaA?.t || null, get activa() { return !!conf; }, get textura() { return rts?.[1 + par].texture; }, get tam() { return tam; }, G,
    reiniciar() { hist = false; },
    /** luz: { sol: Color·intensidad, arriba, abajo } */
    luz({ sol, arriba, abajo, mar, nub }) { U.uSolCol.value.copy(sol); U.uAmbS.value.copy(arriba); U.uAmbB.value.copy(abajo); U.uMar.value = mar; U.uNub.value = nub; },
    /** calcula las nubes de este cuadro; prof: textura de profundidad de la escena */
    pintar(camara, prof, ancho, alto, t, densidadAire) {
      if (!conf) return; const w = Math.max(16, Math.round(ancho * conf.escala)), h = Math.max(16, Math.round(alto * conf.escala));
      if (!rts || tam[0] !== w || tam[1] !== h) { rts?.forEach(r => r.dispose()); rts = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); tam = [w, h]; hist = false; }
      const ty = Math.tan(camara.fov * Math.PI / 360); U.uTan.value.set(ty * camara.aspect, ty); U.uCamW.value.copy(camara.matrixWorld); U.uCam.value.setFromMatrixPosition(camara.matrixWorld); U.uNF.value.set(camara.near, camara.far);
      U.tProf.value = prof; U.uTn.value = t; U.fogDensity.value = densidadAire; cuadro++; U.uJit.value = (cuadro * .61803399) % 1;
      pintar(renderer, escM, rts[0]);
      UT.tAct.value = rts[0].texture; UT.tHis.value = rts[1 + par].texture; UT.uPrev.value.copy(ant); UT.uMez.value = hist ? .88 : 0; UT.uTx.value.set(1 / w, 1 / h); UT.uAltN.value = U.uCam.value.y > 1700 ? FINCA.y + 250 : 960;
      par = 1 - par; pintar(renderer, escT, rts[1 + par]);
      ant.copy(PV.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse)); hist = true;
    },
  };
}

/* ── impostores volumétricos para Baja: 4 nubes calculadas una vez, con la luz de seis lados ── */
export function hornearImpostores(renderer) {
  const W = 512, H = 320, frag = parte => `precision highp float; in vec2 vUv; out vec4 col; ${GLSL_RUIDO}
    float bola(vec3 p, vec3 c, vec3 r){ vec3 d = (p - c) / r; return 1. - dot(d, d); }
    float dens(vec3 p, float v){ float f = -1.; for (int i = 0; i < 7; i++) { vec3 h = h33(vec3(float(i), v * 7. + 3., 11.)); float k = float(i) / 6.; vec3 c = vec3((k * 2. - 1.) * .62, -.12 + (1. - abs(k * 2. - 1.)) * .16 * h.x, (h.y - .5) * .3); f = max(f, bola(p, c, vec3(.2 + h.z * .16, .15 + (1. - abs(k * 2. - 1.)) * .2 + h.x * .05, .3))); }
      f = min(f, (p.y + .32) * 6.); if (f <= -.35) return 0.; vec3 q = p * .55 + v * .23 + .5; float n = 0.; { float w = worley(fract(q), 6.) * .6 + worley(fract(q), 12.) * .28 + worley(fract(q), 24.) * .12; n = w; }
      return clamp(f * .9 + (n - .62) * 1.9, 0., 1.); }
    float luz(vec3 p, vec3 d, float v){ float s = 0.; for (int i = 0; i < 5; i++) s += dens(p + d * (float(i) + .6) * .065, v); return exp(-s * .95) * .8 + exp(-s * .22) * .2; }
    void main(){ vec2 c = floor(vUv * 2.), u = fract(vUv * 2.) * 2. - 1.; float v = c.x + c.y * 2.; vec3 L = vec3(0.); float ex = 1.;
      for (int i = 0; i < 22; i++) { vec3 p = vec3(u.x, u.y * .55, .55 - (float(i) + .5) * .05); float d = dens(p, v); if (d <= 0.) continue; float tr = exp(-d * .62);
        vec3 l = ${parte ? 'vec3(luz(p, vec3(0., 0., 1.), v), luz(p, vec3(0., 0., -1.), v), clamp(.45 + p.y * 1.1, 0., 1.))' : 'vec3(luz(p, vec3(1., 0., 0.), v), luz(p, vec3(-1., 0., 0.), v), luz(p, vec3(0., 1., 0.), v))'};
        L += l * (1. - tr) * ex; ex *= tr; if (ex < .02) break; }
      float a = 1. - ex, b = smoothstep(1., .82, abs(u.x)) * smoothstep(1., .8, abs(u.y)); col = vec4(L / max(a, .001), a * b); }`;
  return [0, 1].map(k => { const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VERT.replace('varying', 'out'), fragmentShader: frag(k) }); pintar(renderer, cuadroCompleto(m), rt); m.dispose(); return rt.texture; });
}
