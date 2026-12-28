// Trozos de sombreador que comparten varios materiales: ruido procedural y luz de borde.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ruido suave en 3D: no usa imágenes, nunca se repite y no se pixela de cerca
export const GLSL_RUIDO3 = `float hR3(vec3 p){ p = fract(p * .3183099 + vec3(.71, .113, .419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float ruido3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
    return mix(mix(mix(hR3(i), hR3(i + e.yxx), f.x), mix(hR3(i + e.xyx), hR3(i + e.yyx), f.x), f.y), mix(mix(hR3(i + e.xxy), hR3(i + e.yxy), f.x), mix(hR3(i + e.xyy), hR3(i + e.yyy), f.x), f.y), f.z); }`;

/* ── luz de borde: la comparten personajes, animales y vehículos ── */
export const BORDE = { uBoSol: { value: V(0, 1, 0) }, uBoCol: { value: new THREE.Color(1, 1, 1) }, uBoCielo: { value: new THREE.Color(.4, .5, .6) }, uBoF: { value: 1 } };
const GLSL_BORDE_PARS = 'uniform vec3 uBoSol, uBoCol, uBoCielo; uniform float uBoF;';
const GLSL_BORDE = `{ vec3 boV = normalize(vViewPosition), boS = normalize((viewMatrix * vec4(uBoSol, 0.)).xyz); float boR = pow(1. - clamp(dot(normal, boV), 0., 1.), 3.2);
    outgoingLight += (diffuseColor.rgb * .55 + .12) * boR * uBoF * (uBoCielo * (.55 + .45 * dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)) + uBoCol * smoothstep(-.25, .9, -dot(boV, boS)) * smoothstep(-.35, .6, dot(normal, boS)) * 2.2); }`;
/** agrega la luz de borde a un sombreador que ya se está modificando */
export function bordear(sh) { Object.assign(sh.uniforms, BORDE); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_BORDE_PARS).replace('#include <opaque_fragment>', GLSL_BORDE + '\n#include <opaque_fragment>'); }
/** grano fino de cerca: la misma foto, más chica, sin sus manchas grandes. A menos de 12 m los muros, techos y maderas no se ven borrosos */
export function afinar(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    #ifdef USE_MAP
    { float afD = length(vViewPosition); vec2 afX = dFdx(vMapUv) * 4.7, afY = dFdy(vMapUv) * 4.7; // las derivadas van fuera del if
      if (afD < 12.) { vec2 afU = vMapUv * 4.7 + .23; vec3 afL = vec3(.33, .5, .17); float afB = 9. / 512.;
        float afA = dot(textureGrad(map, afU, afX, afY).rgb, afL), afM = dot(textureGrad(map, afU, vec2(afB, 0.) + afX * 4., vec2(0., afB) + afY * 4.).rgb, afL);
        diffuseColor.rgb *= mix(1., clamp(afA / max(afM, .02), .6, 1.5), .6 * (1. - smoothstep(5., 12., afD))); } }
    #endif`);
}
/** desgaste con ruido para muros, tejas y maderas: manchas anchas, chorreras de lluvia y zócalo húmedo */
export function desgastar(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDes;').replace('#include <fog_vertex>', `#include <fog_vertex>
    #ifdef USE_INSTANCING
      vDes = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
    #else
      vDes = (modelMatrix * vec4(transformed, 1.)).xyz;
    #endif`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDes; ${GLSL_RUIDO3}`).replace('#include <map_fragment>', '#include <map_fragment>\n{ float d1 = ruido3(vDes * .55), d2 = ruido3(vDes * vec3(2.6, .32, 2.6) + 9.); diffuseColor.rgb *= mix(vec3(.8, .81, .77), vec3(1.1, 1.09, 1.07), d1 * .65 + d2 * .35); }');
}
