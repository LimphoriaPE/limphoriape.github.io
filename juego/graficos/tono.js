// Mapeo tonal: convierte la luz real de la escena (que no tiene tope) en los colores que puede mostrar la pantalla.
//  · Ojo: cada pocos cuadros se mide cuánta luz hay en el centro de la imagen y la exposición se acomoda sola, poco a poco
//    (al entrar a una casa se aclara, al mirar el cielo se calma). De noche busca menos luz, para que siga siendo noche.
//  · Curva AgX (la que usa Blender): las luces fuertes se van al blanco sin quemarse ni volverse de un solo color.
//  · Antes de la curva se abren las sombras y se calman los verdes y rojos chillones; después no queda nada que recortar.
// Vale para todos los niveles. La medida se hace en una imagen de 32×16 y se guarda en un solo píxel: casi no cuesta.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERTICE = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LUZ = 'const vec3 LUZ = vec3(.2126, .7152, .0722);';
const lienzo = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

export class PaseTono extends Pass {
  /** cada: cuántos cuadros pasan entre una medida y otra */
  constructor() {
    super(); this.cada = 3; this.noche = 0; this.dt = 1 / 60; this.cuadro = 0; this.junta = 0; this.nuevo = true;
    this.chico = lienzo(32, 16); this.ojo = [lienzo(1, 1), lienzo(1, 1)];
    const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTICE, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
    // 1 · imagen de 32×16 con la luz (en logaritmo) de la escena
    this.mMide = mat({ tDiffuse: { value: null } }, `varying vec2 vUv; uniform sampler2D tDiffuse; ${LUZ}
      float l(vec2 d){ float v = dot(texture2D(tDiffuse, vUv + d * vec2(1. / 32., 1. / 16.)).rgb, LUZ); return log2(v > .004 ? min(v, 4.) : .004); } // también ataja valores rotos
      void main(){ gl_FragColor = vec4((l(vec2(-.25, -.25)) + l(vec2(.25, -.25)) + l(vec2(-.25, .25)) + l(vec2(.25, .25))) * .25, 0., 0., 1.); }`);
    // 2 · un píxel con la exposición: x = la de antes, y = la nueva (entre medidas se pasa de una a otra sin saltos)
    this.mOjo = mat({ tChico: { value: this.chico.texture }, tAntes: { value: null }, uK: { value: new THREE.Vector2() }, uNoche: { value: 0 } }, `uniform sampler2D tChico, tAntes; uniform vec2 uK; uniform float uNoche;
      void main(){ float s = 0., w = 0.;
        for (int y = 0; y < 16; y++) for (int x = 0; x < 32; x++) { vec2 p = ((vec2(x, y) + .5) / vec2(32., 16.) - .5) / .42; float k = exp(-dot(p, p)); s += texelFetch(tChico, ivec2(x, y), 0).r * k; w += k; }
        float meta = clamp((log2(mix(.16, .05, uNoche)) - s / w) * .5, -.18, .68), v = texelFetch(tAntes, ivec2(0), 0).y; // en pasos de luz: de ×0,88 a ×1,6
        v = clamp(v, -1., 1.); gl_FragColor = vec4(v, mix(v, meta, meta > v ? uK.x : uK.y), 0., 1.); }`);
    // 3 · la curva
    this.mTono = mat({ tDiffuse: { value: null }, tOjo: { value: null }, uExp: { value: 1 }, uPaso: { value: 1 }, uNoche: { value: 0 } }, `varying vec2 vUv; uniform sampler2D tDiffuse, tOjo; uniform float uExp, uPaso, uNoche; ${LUZ}
      const mat3 ENTRA = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956), SALE = mat3(1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187); // sRGB ↔ Rec. 2020
      const mat3 AGX = mat3(.856627153, .137318973, .111898213, .095121241, .761241991, .076799419, .048251606, .101439036, .811302368), AGXI = mat3(1.127100582, -.141329763, -.141329763, -.110606643, 1.157823702, -.110606643, -.016493939, -.016493939, 1.251936406);
      void main(){
        vec2 o = texelFetch(tOjo, ivec2(0), 0).xy; vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.) * uExp * exp2(mix(o.x, o.y, uPaso)) * mix(2., 1.55, uNoche);
        c += max(c.g - max(c.r, c.b), 0.) * vec3(.32, -.08, .04);                    // hojas: del verde esmeralda al verde del monte
        c += max(c.r - 2.4 * max(c.g, c.b), 0.) * vec3(-.26, .055, .035);            // tejas y pintura: rojo de verdad, no de neón
        c *= 1. + .5 * exp(dot(c, LUZ) * -22.);                                      // abre las sombras
        c = AGX * (ENTRA * c); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.);
        vec3 a = c * c, b = a * a; c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
        c = pow(max(c * 1.1, 0.), vec3(1.55)); float l = dot(c, LUZ); c = l + (c - l) * mix(1.28, 1.12, uNoche);  // contraste y color
        c = SALE * pow(max(AGXI * c, 0.), vec3(2.2)); c = clamp(c, 0., 1.);
        gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.); }`);
    this.quad = new FullScreenQuad(null);
  }
  pintar(renderer, m, rt) { this.quad.material = m; renderer.setRenderTarget(rt); this.quad.render(renderer); }
  render(renderer, escribir, leer) {
    const T = this.mTono.uniforms; this.junta += Math.min(this.dt, .1);
    if (this.nuevo || ++this.cuadro >= this.cada) {
      const O = this.mOjo.uniforms, [a, b] = this.ojo; this.mMide.uniforms.tDiffuse.value = leer.texture; this.pintar(renderer, this.mMide, this.chico);
      // a la oscuridad y a la luz el ojo se acostumbra en cerca de un segundo; la primera vez, al instante
      O.tAntes.value = b.texture; O.uNoche.value = this.noche; if (this.nuevo) O.uK.value.set(1, 1); else O.uK.value.set(1 - Math.exp(-this.junta / .9), 1 - Math.exp(-this.junta / .6));
      this.pintar(renderer, this.mOjo, a); this.ojo.reverse(); T.tOjo.value = a.texture; this.cuadro = this.nuevo ? this.cada : 0; this.nuevo = false; this.junta = 0;
    }
    T.tDiffuse.value = leer.texture; T.uExp.value = renderer.toneMappingExposure; T.uNoche.value = this.noche; T.uPaso.value = Math.min(1, (this.cuadro + 1) / this.cada);
    this.pintar(renderer, this.mTono, this.renderToScreen ? null : escribir);
  }
  dispose() { for (const m of [this.mMide, this.mOjo, this.mTono]) m.dispose(); for (const r of [this.chico, ...this.ojo]) r.dispose(); this.quad.dispose(); }
}
