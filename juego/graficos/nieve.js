// Nieve: cae en copos, se posa en lo que mira al cielo y se derrite.
//  · En las cumbres (normal): las puntas más altas amanecen blancas y allá arriba siempre caen copos; el café y los pueblos siguen verdes.
//  · En todas partes: nieva donde estés, el cielo se cierra y en medio minuto todo queda blanco. Al quitarla, se derrite igual de rápido.
//  · Sin nieve: ni copos ni cumbres blancas.
// Se elige en Ajustes > Nieve. Es solo a la vista: no cambia el manejo, los precios ni el multijugador.
import * as THREE from 'three';

export const NIEVE = { uNv: { value: new THREE.Vector4(2430, 140, 0, 0) } }; // x: altura de la línea de nieve · y: ancho del cambio · z: nevada general 0–1 · w: 1 = apagada
export const GLSL_NIEVE_PARS = 'uniform vec4 uNv;';
/** cuánta nieve hay en un punto: p mundo, ny: cuánto mira al cielo, r: ruido 0–1 */
export const GLSL_NIEVE = `float nieveEn(vec3 p, float ny, float r){ float a = smoothstep(uNv.x - uNv.y, uNv.x + uNv.y, p.y + (r - .5) * 260.) * (1. - uNv.w), g = smoothstep(r * .75, r * .75 + .25, uNv.z); return max(a, g) * smoothstep(.42, .74, ny + (r - .5) * .35); }`;
export const COLOR_NIEVE = 'vec3(.86, .885, .92)';

/** agrega nieve a un material propio de three.js (techos, puentes, caminos). cuanto: 0–1 */
export function nevar(sh, cuanto = 1) {
  Object.assign(sh.uniforms, NIEVE);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNvP;').replace('#include <fog_vertex>', `#include <fog_vertex>
    #ifdef USE_INSTANCING
      vNvP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
    #else
      vNvP = (modelMatrix * vec4(transformed, 1.)).xyz;
    #endif`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNvP; ${GLSL_NIEVE_PARS}\n${GLSL_NIEVE}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uNv.z > 0. || vNvP.y > uNv.x - uNv.y - 130.) { vec2 q = vNvP.xz; float r = .5 + .25 * sin(q.x * 1.9 + sin(q.y * 1.3) * 1.7) + .25 * sin(q.y * 2.3 + sin(q.x * .7) * 2.1), k = nieveEn(vNvP, dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz), r) * ${cuanto.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, ${COLOR_NIEVE}, k);
        #ifdef STANDARD
          roughnessFactor = mix(roughnessFactor, .75, k); metalnessFactor *= 1. - k;
        #endif
      }`);
}

const CLAVE = 'limphoria-nieve', MODOS = ['cumbres', 'todo', 'no'];
const leer = () => { try { const v = localStorage.getItem(CLAVE); return MODOS.includes(v) ? v : 'cumbres'; } catch { return 'cumbres'; } };
export function crearNevada({ escena, altura }) {
  let modo = leer(), malla = null, cae = 0; const LADO = 30, ALTO = 18;
  const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uI: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) }, uPx: { value: 400 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: U,
    vertexShader: `attribute vec4 aS; uniform float uT, uI, uPx; uniform vec3 uCam; varying float vA; varying vec2 vR;
      void main(){ float v = 1.1 + aS.w * .9, f = aS.w * 40.; vec3 p = position * vec3(${LADO}., ${ALTO}., ${LADO}.);
        p.x += uT * 1.15 + sin(uT * (.7 + aS.x) + f) * .55; p.z += uT * .35 + cos(uT * (.6 + aS.y) + f * 1.7) * .55; p.y -= uT * v; // cada copo baja a su paso y se mece
        p = mod(p - uCam, vec3(${LADO}., ${ALTO}., ${LADO}.)) - vec3(${LADO / 2}., ${ALTO / 2}., ${LADO / 2}.);
        float d = length(p); vA = step(aS.z, uI) * smoothstep(${LADO / 2}., ${LADO / 2 - 4}., d) * smoothstep(.5, 1.6, d);
        vec4 m = viewMatrix * vec4(p + uCam, 1.); gl_Position = projectionMatrix * m; float t = .06 + aS.x * aS.x * .08; gl_PointSize = clamp(uPx * t / max(-m.z, .2), 1.6, 30.); vA *= min(1., uPx * t / max(-m.z, .2) / 1.6 + .3);
        float a = uT * (aS.y - .5) * 3. + f; vR = vec2(cos(a), sin(a)); if (vA < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; varying vec2 vR; void main(){ vec2 q = gl_PointCoord * 2. - 1.; q = vec2(q.x * vR.x - q.y * vR.y, q.x * vR.y + q.y * vR.x); float r = length(q), a = atan(q.y, q.x);
        float c = smoothstep(1., .25, r * (1.12 - .2 * cos(a * 6.))); if (c < .02) discard; gl_FragColor = vec4(uCol, c * vA * .92); }` });
  const API = {
    U, get modo() { return modo; }, get cae() { return cae; }, get malla() { return malla; }, MODOS,
    /** todo listo para que el clima acompañe: cielo cerrado y algo de bruma mientras nieva en todas partes */
    clima: { nub: .82, lluvia: 0, niebla: .22, rayos: 0 },
    usar(m) { modo = MODOS.includes(m) ? m : 'cumbres'; try { localStorage.setItem(CLAVE, modo); } catch {} },
    preparar(n) { if (malla) { escena.remove(malla); malla.geometry.dispose(); malla = null; } let s = 12345; const az = () => ((s = (s * 16807) % 2147483647) / 2147483647), p = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set([az(), az(), az()], i * 3); a.set([az(), az(), (i + .5) / n, az()], i * 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 4)); malla = new THREE.Points(g, mat); malla.frustumCulled = false; malla.renderOrder = 4; malla.visible = false; escena.add(malla); },
    /** frío: 0–1, qué parte de la lluvia cae como nieve a esta altura */
    frio(y) { return modo === 'todo' ? 1 : modo === 'no' ? 0 : THREE.MathUtils.smoothstep(y, NIEVE.uNv.value.x - 160, NIEVE.uNv.value.x + 40); },
    paso(dt, cam, lluvia, oculta, alto, fov, color) {
      const V = NIEVE.uNv.value, f = API.frio(cam.y); V.w = modo === 'no' ? Math.min(1, V.w + dt / 3) : Math.max(0, V.w - dt / 3);
      V.z = modo === 'todo' ? Math.min(1, V.z + dt / 28) : Math.max(0, V.z - dt / 22);
      const meta = modo === 'todo' ? 1 : f * Math.max(.45, lluvia); cae += (meta - cae) * (1 - Math.exp(-dt / 2.5)); U.uI.value = cam.y - altura(cam.x, cam.z) < 700 ? cae : 0;
      U.uT.value += dt; U.uCam.value.copy(cam); U.uPx.value = alto / (2 * Math.tan(fov * Math.PI / 360)); U.uCol.value.copy(color); if (malla) malla.visible = U.uI.value > .02 && !oculta;
    },
  };
  if (modo === 'todo') NIEVE.uNv.value.z = 1; if (modo === 'no') NIEVE.uNv.value.w = 1; return API;
}
