// Dispersión atmosférica: el cielo se calcula con la física real del aire (Rayleigh, Mie y ozono).
//  · Cielo: una tabla pequeña (LUT) que la GPU recalcula cuando se mueve el sol; pintar el cielo cuesta una sola lectura por píxel.
//  · Perspectiva aérea: todo lo que está lejos se tiñe con la misma luz. El azul se dispersa más que el rojo, así las
//    montañas lejanas se ven celestes de día y doradas hacia el sol al atardecer.
//  · Los colores del sol, del ambiente y de la niebla salen del mismo cálculo (en JS), para que todo combine.
// Vale para todos los niveles: en Baja la tabla es más chica y con menos pasos.
import * as THREE from 'three';

/* ── variables que comparten todos los materiales con niebla ── */
export const ATM = {
  uAtSol: { value: new THREE.Vector3(0, 1, 0) },     // dirección del sol
  uAtA: { value: new THREE.Color(.66, .76, .84) },   // luz del aire de espaldas al sol
  uAtS: { value: new THREE.Color(.75, .78, .8) },    // luz del aire hacia el sol
  uAtM: { value: new THREE.Color(0, 0, 0) },         // resplandor alrededor del sol (Mie)
  uAtK: { value: new THREE.Vector4(1, .62, 900, 1500) }, // x: 1 = aire, 0 = bajo el agua · y: densidad · z: altura base · w: altura de escala
};

export const GLSL_AIRE = `
  uniform vec3 uAtSol, uAtA, uAtS, uAtM; uniform vec4 uAtK;
  vec3 atLuz( vec3 d ) { // color del aire en una dirección
    float c = dot( d, uAtSol ), t = c * .5 + .5; t *= t;
    return mix( uAtA, uAtS, t * t ) + uAtM * ( .045 / pow( max( 1.62 - 1.56 * c, .001 ), 1.5 ) );
  }
  vec3 atPaso( float dens, vec3 d, float L ) { // cuánta luz deja pasar el aire en L metros (más denso abajo)
    float k = d.y * L / uAtK.w, h = exp( - clamp( ( cameraPosition.y - uAtK.z ) / uAtK.w, - 1., 4. ) );
    float od = dens * uAtK.y * h * L * ( abs( k ) > 1e-3 ? ( 1. - exp( - clamp( k, - 8., 20. ) ) ) / k : 1. );
    return exp( - od * vec3( .72, 1., 1.42 ) );
  }`;
// La cuenta del aire se hace por píxel, o por vértice en Baja (mucho más barato: el pasto y las copas repintan cada píxel varias veces).
const C = THREE.ShaderChunk;
const CALCULO = (pos, col, tr) => `
  float atL = length( ${pos} ); vec3 atDir = ${pos} / max( atL, 1e-3 );
  #ifdef FOG_EXP2
    if ( uAtK.x > .5 ) { ${col} = atLuz( atDir ); ${tr} = atPaso( fogDensity, atDir, atL ); }
    else { ${col} = fogColor; ${tr} = vec3( exp( - fogDensity * fogDensity * atL * atL ) ); }
  #else
    ${col} = fogColor; ${tr} = vec3( 1. - smoothstep( fogNear, fogFar, vFogDepth ) );
  #endif
`;
const PARS = `uniform vec3 fogColor;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
  ${GLSL_AIRE}`;
function elegirAire(porVertice) {
  C.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; ${porVertice ? 'varying vec3 vAtC, vAtT; ' + PARS : 'varying vec3 vAtD;'}
#endif`;
  C.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z; { vec3 atP = mvPosition.xyz * mat3( viewMatrix ); ${porVertice ? CALCULO('atP', 'vAtC', 'vAtT') : 'vAtD = atP;'} }
#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG
  varying float vFogDepth; ${porVertice ? 'varying vec3 vAtC, vAtT;' : 'varying vec3 vAtD; ' + PARS}
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
  ${porVertice ? 'vec3 atCol = vAtC, atT = vAtT;' : 'vec3 atCol, atT; {' + CALCULO('vAtD', 'atCol', 'atT') + '}'}
  gl_FragColor.rgb = gl_FragColor.rgb * atT + atCol * ( 1. - atT );
#endif`;
}

// todo material con niebla recibe estas variables, tenga o no su propio onBeforeCompile
const PROPIO = Symbol('obc'), vacio = function onBeforeCompile() {};
Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', {
  configurable: true,
  get() { const f = this[PROPIO] || vacio, m = this;
    const g = function (sh, r) { if (m.fog) Object.assign(sh.uniforms, ATM); f.call(m, sh, r); }; g.toString = () => f.toString(); return g; },
  set(f) { this[PROPIO] = f; },
});

/* ── física: la misma cuenta en JS (para los colores de las luces) y en GLSL (para la tabla del cielo) ── */
const RT = 6371e3, RA = 6471e3, HR = 8000, HM = 1200, BR = [5.8e-6, 13.56e-6, 33.1e-6], BO = [.65e-6, 1.881e-6, .085e-6], E0 = 21, MS = .042;
const corte = (y, mu, R) => { const b = y * mu, c = y * y - R * R, d = b * b - c; return d < 0 ? -1 : -b + Math.sqrt(d); };
function grosor(y, mu) { // profundidad óptica hacia el sol: [Rayleigh, Mie, ozono]; null si lo tapa la Tierra
  const b = y * mu, d = b * b - (y * y - (RT - 2e3) ** 2); if (mu < 0 && d > 0) return null;
  const L = corte(y, mu, RA), n = 10; let r = 0, m = 0, o = 0;
  for (let i = 0; i < n; i++) { const t0 = (i / n) ** 2 * L, t1 = ((i + 1) / n) ** 2 * L, t = (t0 + t1) / 2, h = Math.sqrt(y * y + t * t + 2 * y * t * mu) - RT, dt = t1 - t0;
    r += Math.exp(-h / HR) * dt; m += Math.exp(-h / HM) * dt; o += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * dt; }
  return [r, m, o];
}
export function transmitancia(alt, mu, bm, out = new THREE.Color()) { const g = grosor(RT + alt, mu); if (!g) return out.setRGB(0, 0, 0); const f = k => Math.exp(-(BR[k] * g[0] + bm * 1.11 * g[1] + BO[k] * g[2])); return out.setRGB(f(0), f(1), f(2)); }
const faseM = (c, g) => { const g2 = g * g; return .1194 * (1 - g2) * (1 + c * c) / ((2 + g2) * Math.pow(Math.max(1e-4, 1 + g2 - 2 * g * c), 1.5)); };
function dispersion(alt, dir, sol, bm, conMie = true) {
  const y0 = RT + alt, L0 = corte(y0, dir.y, RA), hit = dir.y < 0 ? (() => { const b = y0 * dir.y, d = b * b - (y0 * y0 - RT * RT); return d > 0 ? -b - Math.sqrt(d) : -1; })() : -1, L = hit > 0 ? Math.min(hit, L0) : L0, n = 16;
  const c = dir.dot(sol), pr = .0597 * (1 + c * c), pm = conMie ? faseM(c, .78) : .04, S = [0, 0, 0]; let or = 0, om = 0, oo = 0;
  for (let i = 0; i < n; i++) { const t0 = (i / n) ** 2 * L, t1 = ((i + 1) / n) ** 2 * L, t = (t0 + t1) / 2, dt = t1 - t0, y = Math.sqrt(y0 * y0 + t * t + 2 * y0 * t * dir.y), h = y - RT;
    const dr = Math.exp(-h / HR) * dt, dm = Math.exp(-h / HM) * dt, mu = (y0 * sol.y + t * c) / y; or += dr; om += dm; oo += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * dt;
    const g = grosor(y, mu); if (!g) continue;
    for (let k = 0; k < 3; k++) { const ex = Math.exp(-(BR[k] * (or + g[0]) + bm * 1.11 * (om + g[1]) + BO[k] * (oo + g[2]))); S[k] += ex * (dr * BR[k] * (pr + MS) + dm * bm * (pm + MS)); } }
  return new THREE.Color(...S.map(v => 1 - Math.exp(-v * E0))); // hombro suave: el horizonte no se quema
}
const GLSL_CIELO = pasos => `precision highp float; varying vec2 vUv; uniform float uMu, uAlt, uBm; uniform vec3 uGris; uniform vec3 uNoche;
  const float RT = 6371e3, RA = 6471e3; const vec3 BR = vec3(5.8e-6, 13.56e-6, 33.1e-6), BO = vec3(.65e-6, 1.881e-6, .085e-6);
  vec3 dens(float h){ return vec3(exp(-h / 8e3), exp(-h / 1200.), max(0., 1. - abs(h - 25e3) / 15e3)); }
  float sale(float y, float mu, float R){ float b = y * mu; return -b + sqrt(max(0., b * b - (y - R) * (y + R))); }
  vec3 haciaSol(float y, float mu){ float b = y * mu, R = RT - 2e3; if (mu < 0. && b * b - (y - R) * (y + R) > 0.) return vec3(1e9);
    float L = sale(y, mu, RA); vec3 s = vec3(0.); for (int i = 0; i < 6; i++) { float a = float(i) / 6., c = float(i + 1) / 6.; a *= a * L; c *= c * L; float t = (a + c) * .5; s += dens(sqrt(y * y + t * t + 2. * y * t * mu) - RT) * (c - a); } return s; }
  vec3 atenua(vec3 g){ return exp(-(BR * g.x + uBm * 1.11 * g.y + BO * g.z)); }
  void main(){
    float az = vUv.x * 3.14159265, el = vUv.y * vUv.y * 1.5707963; // más detalle cerca del horizonte
    vec3 sol = vec3(sqrt(1. - uMu * uMu), uMu, 0.), d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
    float y0 = RT + uAlt, L = sale(y0, d.y, RA), c = dot(d, sol), pr = .0597 * (1. + c * c), g = .78;
    float pm = .1194 * (1. - g * g) * (1. + c * c) / ((2. + g * g) * pow(max(1e-4, 1. + g * g - 2. * g * c), 1.5));
    vec3 S = vec3(0.), acc = vec3(0.);
    for (int i = 0; i < ${pasos}; i++) { float a = float(i) / float(${pasos}), b = float(i + 1) / float(${pasos}); a *= a * L; b *= b * L; float t = (a + b) * .5, y = sqrt(y0 * y0 + t * t + 2. * y0 * t * d.y);
      vec3 dd = dens(y - RT) * (b - a); acc += dd; vec3 gs = haciaSol(y, (y0 * uMu + t * c) / y); if (gs.x > 1e8) continue;
      S += atenua(acc + gs) * (dd.x * BR * (pr + ${MS}) + dd.y * uBm * (pm + ${MS})); }
    S = 1. - exp(-S * ${E0.toFixed(1)}); float l = dot(S, vec3(.3, .5, .2));
    S = mix(S, vec3(.93, .97, 1.) * l, uGris.x) * uGris.y + uNoche * (1. - .55 * vUv.y);
    gl_FragColor = vec4(S, 1.); }`;

// noche: estrellas con distinto brillo y color, la franja de la Vía Láctea y una luna con sus manchas. Todo con fórmulas.
const GLSL_NOCHE = `
      vec3 hE(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float nE(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.); return mix(mix(mix(hE(i).x, hE(i + e.yxx).x, f.x), mix(hE(i + e.xyx).x, hE(i + e.yyx).x, f.x), f.y), mix(mix(hE(i + e.xxy).x, hE(i + e.yxy).x, f.x), mix(hE(i + e.xyy).x, hE(i + e.yyy).x, f.x), f.y), f.z); }
      vec3 estrellas(vec3 d){ float via = exp(-pow(dot(d, normalize(vec3(.5, .32, -.8))) * 3.4, 2.)), n = nE(d * 5.) * .6 + nE(d * 13.) * .4, polvo = via * smoothstep(.28, .75, n); vec3 s = vec3(.055, .062, .085) * polvo;
        vec3 a = abs(d); float k = a.x > a.y && a.x > a.z ? 0. : a.y > a.z ? 1. : 2.; vec2 q = k < .5 ? d.yz / a.x : k < 1.5 ? d.xz / a.y : d.xy / a.z; k = k * 2. + step(0., k < .5 ? d.x : k < 1.5 ? d.y : d.z);
        for (int i = 0; i < 2; i++) { float f = i == 0 ? 26. : 62.; vec2 c = floor(q * f), u = fract(q * f) - .5; vec3 h = hE(vec3(c, k * 17. + f)), g = hE(vec3(c + 91., k * 7. + f)); float ver = i == 0 ? .11 : .1 + .4 * via; if (h.z > ver) continue;
          float r = length(u - (h.xy - .5) * .8) / f, w = max(fwidth(q.x) + fwidth(q.y), 1e-4) * .55, b = i == 0 ? .16 + 1.1 * g.x * g.x * g.x * g.x : .07 + .14 * g.x; s += b * smoothstep(w * (1. + g.x * .8), 0., r) * mix(vec3(1., .82, .62), vec3(.72, .85, 1.), g.y); }
        return s; }
      vec3 luna(vec3 d){ float k = dot(d, uLunaD); if (k < .9) return vec3(0.); vec3 e = normalize(cross(vec3(0., 1., 0.), uLunaD)), t = cross(uLunaD, e); vec2 p = vec2(dot(d, e), dot(d, t)) / .024; float r = length(p); vec3 c = vec3(.5, .62, .9) * .05 * pow(max(k, 0.), 260.);
        if (r < 1.1) { float z = sqrt(max(0., 1. - r * r)), m = nE(vec3(p * 1.7, 4.)) * .6 + nE(vec3(p * 4.1, 9.)) * .4; vec3 cr = vec3(p, z); c += vec3(1., .97, .88) * smoothstep(1.03, .95, r) * (.62 + .38 * z) * mix(.55, 1.15, smoothstep(.36, .6, m)) * 1.5; } return c; }`;
export function crearAtmosfera({ renderer, escena, nivel }) {
  const liviano = nivel === 'baja'; elegirAire(liviano);
  const AN = liviano ? 48 : 96, AL = liviano ? 64 : 128;
  const lut = new THREE.WebGLRenderTarget(AN, AL, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const U = { uMu: { value: .5 }, uAlt: { value: 2000 }, uBm: { value: 5e-6 }, uGris: { value: new THREE.Vector3(0, 1, 0) }, uNoche: { value: new THREE.Color() } };
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: GLSL_CIELO(liviano ? 14 : 24) })); tri.frustumCulled = false;
  const esc = new THREE.Scene(); esc.add(tri); const cam = new THREE.Camera();

  // domo: siempre al fondo (profundidad 1), se lee de la tabla; bajo el horizonte sigue el color de la bruma
  const UD = { uLut: { value: lut.texture }, uSolD: ATM.uAtSol, uDisco: { value: new THREE.Color() }, uAtA: ATM.uAtA, uAtS: ATM.uAtS, uAtM: ATM.uAtM, uLunaD: { value: new THREE.Vector3(0, 1, 0) }, uEstr: { value: 0 }, uGiro: { value: new THREE.Matrix3() } };
  const matDomo = new THREE.ShaderMaterial({ uniforms: UD, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D uLut; uniform vec3 uSolD, uDisco, uLunaD; uniform float uEstr; uniform mat3 uGiro; varying vec3 vD;
      ${GLSL_NOCHE}
      vec3 cieloEn(vec3 d){ float el = asin(clamp(d.y, 0., 1.)), v = sqrt(el / 1.5707963);
        vec2 a = normalize(d.xz + 1e-5), s = normalize(uSolD.xz + 1e-5); float u = acos(clamp(dot(a, s), -1., 1.)) / 3.14159265;
        return texture2D(uLut, vec2(u, v) * vec2(${((AN - 1) / AN).toFixed(5)}, ${((AL - 1) / AL).toFixed(5)}) + vec2(${(.5 / AN).toFixed(5)}, ${(.5 / AL).toFixed(5)})).rgb; }
      void main(){ vec3 d = normalize(vD), c = cieloEn(d);
        float lz = dot(c, vec3(.3, .5, .2)); c = mix(c, lz * vec3(.5, .62, .66), smoothstep(0., -.45, d.y) * .7); // tierras bajas a lo lejos
        float k = dot(d, uSolD); c += uDisco * (smoothstep(.99986, .99993, k) * 60. + pow(max(k, 0.), 900.) * .9) * step(-.01, d.y); // disco del sol
        if (uEstr > .01 && d.y > -.02) c += (estrellas(uGiro * d) * smoothstep(0., .22, d.y) + luna(d)) * uEstr;
        float r = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; // sin franjas en el degradado
        gl_FragColor = vec4(max(c + r * .006 * (c + .02), 0.), 1.); }` });
  const domo = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), matDomo); domo.frustumCulled = false; domo.renderOrder = -10; escena.add(domo);

  const A = new THREE.Vector3(), color = { sol: new THREE.Color(1, 1, 1), cenit: new THREE.Color(), horizonte: new THREE.Color(), espalda: new THREE.Color() }, tmp = new THREE.Color();
  let ultimo = '';
  const gris = (c, k, b) => { const l = c.r * .3 + c.g * .5 + c.b * .2; c.r += (l * .93 - c.r) * k; c.g += (l * .97 - c.g) * k; c.b += (l - c.b) * k; return c.multiplyScalar(b); };
  return {
    lut, domo, color, matDomo,
    /** luna: hacia dónde está · f: 0–1 cuánto se ven las estrellas · hora: el cielo gira con la noche */
    noche(luna, f, hora) { UD.uLunaD.value.copy(luna); UD.uEstr.value = f; const a = hora / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = .12, ce = Math.cos(e), se = Math.sin(e); UD.uGiro.value.set(c, -s * ce, s * se, s, c * ce, -c * se, 0, se, ce); },
    /** sol: dirección · alt: altura de la cámara · nub: 0–1 nublado · bruma: 0–1 · oscuro: 0–1 tormenta */
    actualizar(sol, alt, { nub = 0, bruma = 0, oscuro = 0 } = {}) {
      const clave = [sol.x.toFixed(3), sol.y.toFixed(3), sol.z.toFixed(3), Math.round(alt / 150), nub.toFixed(2), bruma.toFixed(2), oscuro.toFixed(2)].join(); if (clave === ultimo) return false; ultimo = clave;
      const bm = 5e-6 * (1 + nub * 1.5 + bruma * 2), kg = Math.min(1, nub * .8 + bruma * .5), br = (1 - nub * .28) * (1 - oscuro * .42), h = Math.min(6000, Math.max(300, alt));
      const noche = tmp.setRGB(.022, .036, .075).multiplyScalar(THREE.MathUtils.smoothstep(-sol.y, -.12, .12) * (1 - nub * .5)); U.uNoche.value.copy(noche);
      U.uMu.value = sol.y; U.uAlt.value = h; U.uBm.value = bm; U.uGris.value.set(kg, br, 0);
      ATM.uAtSol.value.copy(sol);
      const az = Math.atan2(sol.z, sol.x), dir = (e, da) => A.set(Math.cos(e) * Math.cos(az + da), Math.sin(e), Math.cos(e) * Math.sin(az + da));
      color.espalda.copy(gris(dispersion(h, dir(.045, 2.5), sol, bm, false), kg, br)).add(noche);
      color.horizonte.copy(gris(dispersion(h, dir(.045, .35), sol, bm, false), kg, br)).add(noche);
      color.cenit.copy(gris(dispersion(h, dir(1.2, 1.57), sol, bm, false), kg, br)).add(noche);
      transmitancia(h, sol.y, bm, color.sol);
      ATM.uAtA.value.copy(color.espalda); ATM.uAtS.value.copy(color.horizonte); ATM.uAtM.value.copy(color.horizonte).multiply(color.sol).multiplyScalar(1.1 * (1 - kg));
      UD.uDisco.value.copy(color.sol).multiplyScalar(.8 * (1 - nub) * (1 - bruma * .7));
      const antes = renderer.getRenderTarget(); renderer.setRenderTarget(lut); renderer.render(esc, cam); renderer.setRenderTarget(antes);
      return true;
    },
  };
}
