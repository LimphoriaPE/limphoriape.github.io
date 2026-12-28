// Pase final de la escena: junta las nubes volumétricas con el paisaje y dibuja la tinta marcada.
// El desenfoque de movimiento se quitó en la 4.42.1 (lo pidió el dueño): la imagen sale nítida también al moverte.
// Todo va en un solo pase para no cargar al celular con lecturas de pantalla extra.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export class PaseMovimiento extends Pass {
  constructor(camara, nubes) {
    super(); this.camara = camara; this.nubes = nubes; this.profundidad = null; this.tiempo = 0; this.densidad = 1.1e-4;
    this.antPos = new THREE.Vector3(1e9, 0, 0); this.pos = new THREE.Vector3();
    this.U = { tDiffuse: { value: null }, tProf: { value: null }, tNubes: { value: null }, uTn: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(.3, 16000) }, uTin: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) } };
    this.quad = new FullScreenQuad(null); this.mats = {};
  }
  material(nub) {
    return this.mats[nub] ??= new THREE.ShaderMaterial({ uniforms: this.U, depthTest: false, depthWrite: false, defines: { NUBES: nub ? 1 : 0 },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tProf, tNubes; uniform vec2 uTn, uNF; uniform float uTin; uniform vec2 uPx;
        float lineal(float z){ return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
        #if NUBES
        vec4 nubeEn(vec2 uv, float zl){ // ampliación que respeta los bordes: entre los 4 vecinos pesa más el que tiene la misma profundidad
          // campana de 3×3 puntos (spline cuadrática): sin cuadritos en el filo de las nubes
          vec2 p = uv * uTn, b = floor(p) + .5, f = p - b, e = 1. / uTn; vec3 wx = vec3(.5 * (.5 - f.x) * (.5 - f.x), .75 - f.x * f.x, .5 * (.5 + f.x) * (.5 + f.x)), wy = vec3(.5 * (.5 - f.y) * (.5 - f.y), .75 - f.y * f.y, .5 * (.5 + f.y) * (.5 + f.y)); float cl = 2. * step(zl, 60.); vec4 s = vec4(0., 0., 0., cl); float w = 1e-5 + cl; // piezas finas y cercanas: si ningún vecino coincide, van limpias
          for (int i = 0; i < 9; i++) { ivec2 o = ivec2(i % 3, i / 3); vec2 q = (b + vec2(o - 1)) * e; float d = abs(lineal(texture2D(tProf, q).r) - zl) / max(zl, 1.), k = wx[o.x] * wy[o.y] / (.012 + smoothstep(.04, .3, d)); s += texture2D(tNubes, q) * k; w += k; } return s / w; }
        #endif
        void main(){
          vec4 c = texture2D(tDiffuse, vUv); float z = texture2D(tProf, vUv).r;
          if (uTin > .5 && z < .99999) { // tinta marcada: raya donde la profundidad se quiebra; se apaga a lo lejos
            float zl = lineal(z), a = lineal(texture2D(tProf, vUv + vec2(uPx.x, 0.)).r), b = lineal(texture2D(tProf, vUv - vec2(uPx.x, 0.)).r), d = lineal(texture2D(tProf, vUv + vec2(0., uPx.y)).r), e = lineal(texture2D(tProf, vUv - vec2(0., uPx.y)).r);
            float q = max(max(a + b - 2. * zl, d + e - 2. * zl), 0.) / zl; c.rgb *= 1. - .86 * smoothstep(.035, .12, q) * smoothstep(420., 60., zl); }
          #if NUBES
            vec4 nb = nubeEn(vUv, lineal(z)); c.rgb = c.rgb * nb.a + nb.rgb;
          #endif
          gl_FragColor = vec4(c.rgb, 1.); }` });
  }
  render(renderer, escribir, leer) {
    const c = this.camara, U = this.U, prof = this.profundidad?.() || leer.depthTexture, nub = this.nubes?.activa;
    if (nub) { this.nubes.pintar(c, prof, leer.width, leer.height, this.tiempo, this.densidad); U.tNubes.value = this.nubes.textura; U.uTn.value.set(...this.nubes.tam); }
    this.pos.setFromMatrixPosition(c.matrixWorld);
    if (this.pos.distanceTo(this.antPos) > 60) this.nubes?.reiniciar(); // salto grande: las nubes no arrastran lo anterior
    U.uNF.value.set(c.near, c.far); U.uPx.value.set(1.3 / leer.width, 1.3 / leer.height); U.uTin.value = this.tinta ? 1 : 0;
    U.tDiffuse.value = leer.texture; U.tProf.value = prof; this.quad.material = this.material(nub);
    renderer.setRenderTarget(this.renderToScreen ? null : escribir); this.quad.render(renderer);
    this.antPos.copy(this.pos);
  }
}
