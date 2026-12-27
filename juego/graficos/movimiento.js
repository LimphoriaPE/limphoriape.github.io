// Pase final de la escena: junta las nubes volumétricas con el paisaje y agrega desenfoque de movimiento.
//  · El desenfoque sale de la profundidad: cada píxel sabe dónde estaba en el cuadro anterior y se estira en esa dirección.
//  · Tu personaje y tu vehículo van contigo, así que se ven nítidos y lo que se barre es el paisaje.
//  · En Baja no hay profundidad: se usa un barrido radial de 4 lecturas dentro del filtro de color (ver «uVel» en juego.js).
// Todo va en un solo pase para no cargar al celular con lecturas de pantalla extra.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export class PaseMovimiento extends Pass {
  constructor(camara, nubes) {
    super(); this.camara = camara; this.nubes = nubes; this.muestras = 0; this.fuerza = .5; this.profundidad = null; this.dt = 1 / 60; this.tiempo = 0; this.densidad = 1.1e-4; this.objeto = null;
    this.ant = new THREE.Matrix4(); this.antPos = new THREE.Vector3(1e9, 0, 0); this.antDir = new THREE.Vector3(); this.antObj = new THREE.Matrix4(); this.antO = null; this.pv = new THREE.Matrix4(); this.dir = new THREE.Vector3(); this.pos = new THREE.Vector3();
    this.U = { tDiffuse: { value: null }, tProf: { value: null }, tNubes: { value: null }, uTn: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(.3, 16000) }, uInv: { value: new THREE.Matrix4() }, uAnt: { value: this.ant }, uF: { value: 0 }, uOn: { value: 0 }, uOInv: { value: new THREE.Matrix4() }, uOAnt: { value: new THREE.Matrix4() }, uOCaja: { value: new THREE.Vector3() }, uOCen: { value: new THREE.Vector3() }, uAsp: { value: 1 }, uTin: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) } };
    this.quad = new FullScreenQuad(null); this.mats = {};
  }
  material(nub, n) {
    return this.mats[nub + '/' + n] ??= new THREE.ShaderMaterial({ uniforms: this.U, depthTest: false, depthWrite: false, defines: { NUBES: nub ? 1 : 0, N: n },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tProf, tNubes; uniform vec2 uTn, uNF; uniform mat4 uInv, uAnt, uOInv, uOAnt; uniform vec3 uOCaja, uOCen; uniform float uF, uOn, uAsp, uTin; uniform vec2 uPx;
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
          #if N > 0
          if (uF > .001) {
            vec4 w = uInv * vec4(vec3(vUv, z) * 2. - 1., 1.); w /= w.w; vec3 a = w.xyz;
            if (uOn > .5) { vec3 l = (uOInv * w).xyz; if (all(lessThan(abs(l - uOCen), uOCaja))) a = (uOAnt * vec4(l, 1.)).xyz; } // tu vehículo: se mueve con la cámara
            vec4 q = uAnt * vec4(a, 1.); vec2 v = q.w > 0. ? (vUv - (q.xy / q.w * .5 + .5)) * uF : vec2(0.); float L = length(v * vec2(uAsp, 1.));
            v *= min(1., .045 / max(L, 1e-5)); 
            if (L > .0012) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5, sw = 1.;
              for (int i = 0; i < N; i++) { vec2 u = vUv + v * ((float(i) + .5 + j) / float(N) - .5); vec3 s = texture2D(tDiffuse, u).rgb;
                #if NUBES
                  vec4 n2 = texture2D(tNubes, u); s = s * n2.a + n2.rgb;
                #endif
                float zs = lineal(texture2D(tProf, u).r), k = step(lineal(z) * .55, zs) * .92 + .08; c.rgb += s * k; sw += k; } // lo cercano y nítido no mancha lo lejano
              c.rgb /= sw; }
          }
          #endif
          gl_FragColor = vec4(c.rgb, 1.); }` });
  }
  render(renderer, escribir, leer) {
    const c = this.camara, U = this.U, prof = this.profundidad?.() || leer.depthTexture, nub = this.nubes?.activa;
    if (nub) { this.nubes.pintar(c, prof, leer.width, leer.height, this.tiempo, this.densidad); U.tNubes.value = this.nubes.textura; U.uTn.value.set(...this.nubes.tam); }
    this.pos.setFromMatrixPosition(c.matrixWorld); c.getWorldDirection(this.dir);
    const salto = this.pos.distanceTo(this.antPos) > 12 || this.dir.dot(this.antDir) < .8; if (salto && this.pos.distanceTo(this.antPos) > 60) this.nubes?.reiniciar();
    U.uF.value = salto ? 0 : this.fuerza * Math.min(1.2, Math.max(.35, .02 / this.dt)); U.uInv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); U.uNF.value.set(c.near, c.far); U.uAsp.value = c.aspect; U.uPx.value.set(1.3 / leer.width, 1.3 / leer.height); U.uTin.value = this.tinta ? 1 : 0;
    const o = this.objeto; U.uOn.value = o && this.antO === o.g ? 1 : 0; if (o) { U.uOInv.value.copy(o.g.matrixWorld).invert(); U.uOAnt.value.copy(this.antObj); U.uOCaja.value.set(...o.caja); U.uOCen.value.set(...o.centro); }
    U.tDiffuse.value = leer.texture; U.tProf.value = prof; this.quad.material = this.material(nub, this.muestras);
    renderer.setRenderTarget(this.renderToScreen ? null : escribir); this.quad.render(renderer);
    this.ant.copy(this.pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); this.antPos.copy(this.pos); this.antDir.copy(this.dir); this.antO = o?.g || null; if (o) this.antObj.copy(o.g.matrixWorld);
  }
}
