// Vegetación por niveles de detalle, sin círculos ni bordes visibles.
//  LOD0  malla de tarjetas de hojas (6–8 planos por copa) cerca de la cámara
//  LOD2  billboard horneado al arrancar (foto de la planta vista de lado) a media y larga distancia
//  LOD3  capa de copas del bosque: una "bóveda" sobre las laderas boscosas, hasta el horizonte
//  Pasto 3 anillos de densidad generados en la GPU (la CPU no recoloca nada)
// Los cambios de nivel se funden con un patrón de puntos (dithering), y un solo viento global mece todo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crearBioma, ESPECIES } from './bioma.js';
import { arbolRamificado } from '../graficos/geometria.js';
import { PARCHE } from '../graficos/pbr.js';
import { REL, GLSL_REL_PARS, GLSL_COPAS, GLSL_BORDE_BOSQUE } from '../graficos/relieve.js';
import { NIEVE, GLSL_NIEVE_PARS, GLSL_NIEVE, COLOR_NIEVE } from '../graficos/nieve.js';

// ruido de gradiente entrelazado: un patrón de puntos fino, sin la trama cuadriculada del Bayer
export const GLSL_BAYER = `float bayer4(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
// niebla por altura: separa los planos de montaña y deja neblina en los valles
export const NIEBLA = { uNbBase: { value: 900 }, uNbEsc: { value: 420 }, uNbK: { value: .00042 }, uNbF: { value: .55 }, uNbT: { value: 0 }, uNbR: { value: 0 } }; // uNbT: viento de la niebla · uNbR: qué tan partida en bancos (madrugada)
export const GLSL_NIEBLA_PARS = `uniform float uNbBase, uNbEsc, uNbK, uNbF, uNbT, uNbR;`;
export const GLSL_NIEBLA = (pos) => `{ float dC = distance(${pos}, cameraPosition); float hf = (1. - exp(-dC * uNbK)) * exp(-max(${pos}.y - uNbBase, 0.) / uNbEsc);
  if (uNbR > .01) { float nbR = .5 + .5 * sin(${pos}.x * .0023 + uNbT + 1.7 * sin(${pos}.z * .0016 - uNbT * .6)) * cos(${pos}.z * .0029 - uNbT * .8 + 1.3 * sin(${pos}.x * .0011)); hf *= mix(1., .3 + 1.5 * nbR, uNbR); }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, atCol, clamp(hf * uNbF, 0., .85)); }`;
export const VIENTO = { value: new THREE.Vector2(0, 1) }; // x: tiempo, y: fuerza
const GLSL_VIENTO = `uniform vec2 uViento;
  float rafaga(vec2 p){ return (sin(dot(p, vec2(.045, .03)) - uViento.x * 1.3) * .5 + .5) * (.6 + .4 * sin(uViento.x * 2.3 + p.x * .21)) * uViento.y; }`;
export const LUZ = { uSolDir: { value: new THREE.Vector3(0, 1, 0) }, uSolCol: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(.5, .55, .6) } };

/* ── modelos de cada planta (pocos planos) ── */
function copaCards(n, rx, ry, cy, tam) {
  const geos = [];
  for (let k = 0; k < n; k++) {
    const g = new THREE.PlaneGeometry(tam, tam), a = k / n * 6.283 + Math.random() * .6, el = (k % 3 - 1) * .55;
    g.rotateX(-Math.PI / 2 * .35 + el); g.rotateY(a); g.translate(Math.cos(a) * rx * .35, cy + (k % 3 - 1) * ry * .3, Math.sin(a) * rx * .35); geos.push(g);
  }
  const m = mergeGeometries(geos), p = m.attributes.position, nr = m.attributes.normal, t = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { t.set(p.getX(i) / rx, (p.getY(i) - cy) / ry + .4, p.getZ(i) / rx).normalize(); nr.setXYZ(i, t.x, t.y, t.z); }
  return m;
}
const tronco = (h, r1, r2) => { const g = new THREE.CylinderGeometry(r2, r1, h, 5, 1, true); g.translate(0, h / 2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h / 2); return g; };
function hojasRadiales(n, largo, ancho, inclin, alto) {
  return mergeGeometries(Array.from({ length: n }, (_, k) => { const h = new THREE.PlaneGeometry(ancho, largo, 1, 3), p = h.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.pow((p.getY(i) + largo / 2) / largo, 2) * largo * .35); return h.translate(0, largo / 2, 0).rotateX(-inclin).rotateY(k / n * 6.283).translate(0, alto, 0); }));
}
// copa de un árbol ramificado: las tarjetas de hojas nacen en la punta de cada rama (así la copa tiene bultos y se ve el cielo entre ellos)
function copaEnPuntas(puntas, n, rx, ry, cy, tam) {
  const geos = []; for (let k = 0; k < n; k++) { const p = puntas[k % puntas.length], g = new THREE.PlaneGeometry(tam, tam), a = k * 2.399; g.rotateX(-Math.PI / 2 * .35 + (k % 3 - 1) * .55); g.rotateY(a); g.translate(p.x * .82, p.y * .55 + cy * .45 + (k % 2 ? .5 : 0), p.z * .82); geos.push(g); }
  const m = mergeGeometries(geos), q = m.attributes.position, nr = m.attributes.normal, t = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { t.set(q.getX(i) / rx, (q.getY(i) - cy) / ry + .4, q.getZ(i) / rx).normalize(); nr.setXYZ(i, t.x, t.y, t.z); } return m;
}
export function modelos(H, F, detalle = 0, NR = {}) {
  const arb = arbolRamificado({ alto: 8.4, r0: .44, r1: .16, curva: .7, ramas: 5, desde: .56, largo: 3.4, abre: 1, detalle, semilla: 11 }), man = arbolRamificado({ alto: 5.2, r0: .4, r1: .15, curva: .5, ramas: 5, desde: .42, largo: 3, abre: 1.05, detalle, semilla: 29 }), nar = arbolRamificado({ alto: 3.2, r0: .2, r1: .08, curva: .35, ramas: 4, desde: .4, largo: 1.9, abre: 1, detalle, semilla: 17 }), euc = arbolRamificado({ alto: 21, r0: .42, r1: .12, curva: .8, ramas: 6, desde: .62, largo: 3, abre: .7, detalle, semilla: 5 });
  const corteza = new THREE.MeshLambertMaterial({ map: F.corteza, normalMap: detalle ? NR.corteza : null }), cortezaE = new THREE.MeshLambertMaterial({ map: F.cortezaE, normalMap: detalle ? NR.cortezaE : null }), tallo = new THREE.MeshLambertMaterial({ color: 0x7d8b4a, map: F.corteza }), paja = new THREE.MeshLambertMaterial({ color: 0xc9b26a });
  return {
    arbol: { copa: copaEnPuntas(arb.puntas, detalle ? 9 : 8, 4.6, 3.4, 8.2, 5), tex: H.follaje, tronco: arb.geo, mt: corteza },
    eucalipto: { copa: mergeGeometries([copaCards(5, 2.4, 4, 19, 4.6), copaCards(3, 2, 3, 14.5, 3.8)]), tex: H.eucalipto, tronco: euc.geo, mt: cortezaE },
    helecho: { copa: hojasRadiales(7, 3.4, 1.5, 1.15, 4.4), tex: H.helecho, tronco: tronco(4.6, .26, .2), mt: corteza },
    platano: { copa: hojasRadiales(6, 3.6, 1.3, .7, 4.3), tex: H.platano, tronco: tronco(4.6, .3, .22), mt: tallo },
    naranjo: { copa: copaEnPuntas(nar.puntas, 7, 2.8, 2.2, 3.8, 3.1), tex: H.naranjo, tronco: nar.geo, mt: corteza },
    mango: { copa: copaEnPuntas(man.puntas, 8, 4.2, 3.4, 6.2, 4.5), tex: H.mango, tronco: man.geo, mt: corteza },
    cafe: { copa: copaCards(6, .95, .95, 1.05, 1.5), tex: H.cafe },
    arbusto: { copa: copaCards(4, 1.4, 1, .9, 2), tex: H.follaje },
    pajonal: { copa: mergeGeometries(Array.from({ length: 5 }, (_, k) => new THREE.ConeGeometry(.09, 1.4, 3).translate(0, .6, 0).rotateZ((k % 3 - 1) * .25).rotateY(k * 1.3).translate(Math.cos(k * 2) * .25, 0, Math.sin(k * 2) * .25))), color: paja },
  };
}

/* material de hoja con: luz igual por ambas caras, viento, fundido por distancia (dithering) y niebla por altura */
function materialPlanta(tex, uFade, opts = {}) {
  const m = tex ? new THREE.MeshLambertMaterial({ map: tex, alphaTest: .45, side: THREE.DoubleSide, emissive: 0x0b1405 }) : opts.material.clone();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uFade, uViento: VIENTO, ...NIEBLA, ...NIEVE });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec2 uFade; varying float vDistI; varying vec3 vWp;\n${GLSL_VIENTO}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 cIns = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vDistI = distance(cameraPosition.xz, cIns.xz);
          float r = rafaga(cIns.xz), alto = max(position.y - 1.2, 0.);
          transformed.x += (r * .6 + sin(uViento.x * 3.1 + cIns.z) * .15) * alto * .045; transformed.z += r * alto * .03;
          if (vDistI > uFade.y) transformed *= 0.; // fuera de rango: ni se dibuja
        #endif`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_INSTANCING\nvWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;\n#else\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vDistI = 0.;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec2 uFade; varying float vDistI; varying vec3 vWp;\n${GLSL_BAYER}\n${GLSL_NIEBLA_PARS} ${GLSL_NIEVE_PARS} ${GLSL_NIEVE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uNv.z > 0. || vWp.y > uNv.x - uNv.y - 130.) diffuseColor.rgb = mix(diffuseColor.rgb, ${COLOR_NIEVE}, nieveEn(vWp, dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz) + ${tex ? '.12' : '-.1'}, clamp(.5 + .3 * sin(vWp.x * 2.3 + sin(vWp.z * 1.7 + vWp.y) * 1.6) + .3 * sin(vWp.z * 2.9 + sin(vWp.x * 1.1) * 2. + vWp.y * 1.9), 0., 1.)) * ${tex ? '(.35 + .65 * smoothstep(.015, .22, diffuseColor.g)) * .84' : '.7'});`)
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (bayer4(gl_FragCoord.xy) < smoothstep(uFade.x, uFade.y, vDistI)) discard;')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + GLSL_NIEBLA('vWp'));
    if (m.normalMap) PARCHE(sh); // relieve de la corteza
    if (tex) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  m.customProgramCacheKey = () => 'planta' + (tex ? 'h' : m.normalMap ? 'n' : 't');
  return m;
}

/* foto de la planta vista de lado (impostor) horneada al arrancar */
function hornear(renderer, mod) {
  const esc = new THREE.Scene(), mats = [];
  esc.add(new THREE.AmbientLight(0xffffff, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 1.2); d.position.set(.3, 1, 1); esc.add(d);
  const mc = mod.tex ? new THREE.MeshLambertMaterial({ map: mod.tex, alphaTest: .45, side: THREE.DoubleSide }) : mod.color.clone(); mats.push(mc);
  esc.add(new THREE.Mesh(mod.copa, mc)); if (mod.tronco) { const mt = mod.mt.clone(); mt.normalMap = null; mats.push(mt); esc.add(new THREE.Mesh(mod.tronco, mt)); }
  const box = new THREE.Box3().setFromObject(esc), w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * .92, h = box.max.y;
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, -50, 50); cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0);
  const rt = new THREE.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), prev = renderer.getRenderTarget();
  renderer.setClearColor(0x2f4a22, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(esc, cam);
  renderer.setRenderTarget(prev); renderer.setClearColor(cc, ca); mats.forEach(m => m.dispose());
  return { tex: rt.texture, w, h };
}

function materialBillboard(imp, uFade) {
  return new THREE.ShaderMaterial({
    fog: true, transparent: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), mapa: { value: imp.tex }, uTam: { value: new THREE.Vector2(imp.w, imp.h) }, uFade, uViento: VIENTO, ...LUZ, ...NIEBLA, ...NIEVE },
    vertexShader: `attribute vec3 iPos; attribute vec2 iDat; uniform vec2 uTam; uniform vec4 uFade; varying vec2 vUv; varying float vTono, vDist; varying vec3 vN, vWp;
      ${GLSL_VIENTO}
      #include <fog_pars_vertex>
      void main(){
        vec3 dir = cameraPosition - iPos; dir.y = 0.; dir = normalize(dir + vec3(1e-4)); vec3 der = vec3(dir.z, 0., -dir.x);
        vec2 t = uTam * iDat.x; vDist = distance(cameraPosition.xz, iPos.xz);
        vec3 p = iPos + der * position.x * t.x + vec3(0., position.y * t.y, 0.);
        p.x += rafaga(iPos.xz) * position.y * t.y * .03;
        if (vDist < uFade.x * .97 || vDist > uFade.w) p = vec3(0., -1e5, 0.);
        vUv = uv; vTono = iDat.y; vN = normalize(der * position.x * 1.4 + vec3(0., .55 + position.y * .5, 0.) + dir * .45); vWp = p;
        vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D mapa; uniform vec4 uFade; uniform vec3 uSolDir, uSolCol, uAmb; varying vec2 vUv; varying float vTono, vDist; varying vec3 vN, vWp;
      ${GLSL_BAYER}
      ${GLSL_NIEBLA_PARS} ${GLSL_NIEVE_PARS} ${GLSL_NIEVE}
      #include <fog_pars_fragment>
      void main(){
        vec4 t = texture2D(mapa, vUv); if (t.a < .5) discard;
        float b = bayer4(gl_FragCoord.xy); if (b > smoothstep(uFade.x, uFade.y, vDist) || b < smoothstep(uFade.z, uFade.w, vDist)) discard;
        vec3 luz = uAmb + uSolCol * max(dot(normalize(vN), uSolDir), 0.) * .85;
        vec3 cT = t.rgb * .62 * vTono; if (uNv.z > 0. || vWp.y > uNv.x - uNv.y - 130.) cT = mix(cT, ${COLOR_NIEVE} * (.7 + .5 * t.g), nieveEn(vWp, .25 + vUv.y * .62, fract(vTono * 9. + t.g * 1.7)) * .85);
        gl_FragColor = vec4(cT * luz, 1.);
        #include <fog_fragment>
        ${GLSL_NIEBLA('vWp')}
      }`,
  });
}

export function crearVegetacion(ctx) {
  const { escena, renderer, H, F, datos, nivel: nivel0, terrenoColor } = ctx;
  const bioma = crearBioma(datos);
  const MOD = modelos(H, F, nivel0 === 'ultra' ? 2 : nivel0 === 'baja' ? 0 : 1, ctx.NR);
  let nivel = nivel0;
  const fadeMalla = {}, fadeBB = {}, LOD0 = {}, BB = {};

  /* LOD0 y billboards por especie */
  for (const e of ESPECIES) {
    const m = MOD[e.id]; fadeMalla[e.id] = { value: new THREE.Vector2(1, 2) };
    const copa = new THREE.InstancedMesh(m.copa, materialPlanta(m.tex, fadeMalla[e.id], { material: m.color }), 1); copa.count = 0; copa.frustumCulled = false; escena.add(copa);
    let tr = null; if (m.tronco) { tr = new THREE.InstancedMesh(m.tronco, materialPlanta(null, fadeMalla[e.id], { material: m.mt }), 1); tr.count = 0; tr.frustumCulled = false; escena.add(tr); }
    LOD0[e.id] = { copa, tr, cap: 1 };
    if (e.bb > 0) {
      const imp = hornear(renderer, m); fadeBB[e.id] = { value: new THREE.Vector4(1, 2, 3, 4) };
      const base = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(3), 3)); g.setAttribute('iDat', new THREE.InstancedBufferAttribute(new Float32Array(2), 2)); g.instanceCount = 0;
      const malla = new THREE.Mesh(g, materialBillboard(imp, fadeBB[e.id])); malla.frustumCulled = false; escena.add(malla); BB[e.id] = malla;
    }
  }

  /* LOD3: capa de copas del bosque (bóveda sobre las laderas boscosas) */
  const dosel = (() => {
    const n = nivel === 'baja' ? 161 : 225, T = datos.MITAD * 2, g = new THREE.PlaneGeometry(T, T, n - 1, n - 1); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, aB = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), b = bioma.bosque(x, z), h = bioma.altura(x, z), k = Math.min(1, Math.max(0, (b - .1) / .22));
      const ond = Math.sin(x * .13) * Math.cos(z * .11) * 2.2 + Math.sin(x * .031 + z * .027) * 3; aB[i] = b; p.setY(i, h - 10 + (12.5 + b * 3.5 + ond * .5) * k); // a media altura de las copas: los árboles asoman por encima
    }
    g.setAttribute('aB', new THREE.BufferAttribute(aB, 1)); g.computeVertexNormals();
    const uFade = { value: new THREE.Vector2(400, 700) }, mt = new THREE.MeshLambertMaterial({ color: 0xffffff });
    mt.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uFade, uRuB: { value: ctx.ruido }, ...NIEBLA, ...REL, ...NIEVE });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB; varying float vB; varying vec3 vWp, vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vWp = position; vNm = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec2 uFade; uniform sampler2D uRuB; varying float vB; varying vec3 vWp, vNm; ${GLSL_REL_PARS}\n${GLSL_BAYER}\n${GLSL_NIEBLA_PARS} ${GLSL_NIEVE_PARS} ${GLSL_NIEVE} ${GLSL_COPAS} ${GLSL_BORDE_BOSQUE}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float dd = distance(vWp.xz, cameraPosition.xz); if (bayer4(gl_FragCoord.xy) > smoothstep(uFade.x, uFade.y, dd)) discard;
          vec4 rA = texture2D(uRuB, vWp.xz / 210.), rB = texture2D(uRuB, vWp.xz / 47.); if (enBosque(vB, rA.b * .55 + rB.g * .45 - .5) < .37) discard; // orilla quebrada, no un filo recto`)
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(.045, .082, .029) * mix(vec3(1.1, 1.04, .88), vec3(.8, .97, 1.02), smoothstep(1250., 2150., vWp.y));') // cálido abajo, azulado en el bosque de neblina
        .replace('#include <normal_fragment_maps>', `{ vec3 nC = normalize(vNm); float oC = 1.; copasEn(vWp, dd, rA.g, diffuseColor.rgb, nC, oC);
          if (uNv.z > 0. || vWp.y > uNv.x - uNv.y - 130.) diffuseColor.rgb = mix(diffuseColor.rgb, ${COLOR_NIEVE}, nieveEn(vWp, normalize(nC).y + .1, clamp(rB.b * .7 + oC * .3, 0., 1.)) * .82);
          diffuseColor.rgb *= oC; normal = normalize((viewMatrix * vec4(normalize(nC), 0.)).xyz); }`)
        .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + GLSL_NIEBLA('vWp'));
    };
    const malla = new THREE.Mesh(g, mt); malla.frustumCulled = false; escena.add(malla); return { malla, uFade };
  })();

  /* pasto en la GPU: 3 anillos de densidad que siguen a la cámara, sin círculo visible */
  const pasto = (() => {
    const { N, CELDA, MITAD, ALT, PROF } = datos;
    const tAlt = new THREE.DataTexture(ALT, N, N, THREE.RedFormat, THREE.FloatType); tAlt.needsUpdate = true;
    const den = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const x = (i % N) * CELDA - MITAD, z = Math.floor(i / N) * CELDA - MITAD; den[i] = PROF[i] > -.3 || bioma.pendiente(x, z) > 1 ? 0 : 255; }
    const tDen = new THREE.DataTexture(den, N, N, THREE.RedFormat); tDen.magFilter = tDen.minFilter = THREE.LinearFilter; tDen.needsUpdate = true;
    const tCol = new THREE.DataTexture(terrenoColor, N, N, THREE.RGBAFormat); tCol.magFilter = tCol.minFilter = THREE.LinearFilter; tCol.needsUpdate = true;
    const EX = Array.from({ length: 64 }, () => new THREE.Vector4(0, 0, 0, 0)), EXR = Array.from({ length: 64 }, () => new THREE.Vector2(1, 0));
    const tProf = new THREE.DataTexture(PROF, N, N, THREE.RedFormat, THREE.FloatType); tProf.needsUpdate = true;
    const M = datos.EXC?.masc, tMasc = M ? new THREE.DataTexture(M.d, M.n, M.n, THREE.RedFormat) : new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); tMasc.magFilter = tMasc.minFilter = THREE.LinearFilter; tMasc.needsUpdate = true;
    const U = { uMasc: { value: tMasc }, uProf: { value: tProf }, uAlt: { value: tAlt }, uDen: { value: tDen }, uColT: { value: tCol }, mapa: { value: H.mata }, uN: { value: N }, uCelda: { value: CELDA }, uMitad: { value: MITAD }, uEx: { value: EX }, uExR: { value: EXR }, uExN: { value: 0 }, uViento: VIENTO, ...LUZ, ...NIEBLA, ...NIEVE };
    const anillos = [];
    const crear = () => {
      anillos.forEach(a => { escena.remove(a.malla); a.malla.geometry.dispose(); }); anillos.length = 0;
      const R = TABLA_NIVEL().pastoRadio, def = [[0, R * .36, R < 60 ? .62 : .55, 1], [R * .32, R * .7, R < 60 ? 1.25 : 1.1, 1.35], [R * .66, R, 2.3, 1.9]];
      for (const [rin, rout, esp, tam] of def) {
        const side = Math.ceil(rout * 2 / esp) + 2, n = side * side, cel = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) { cel[i * 2] = i % side - side / 2; cel[i * 2 + 1] = Math.floor(i / side) - side / 2; }
        const b1 = new THREE.PlaneGeometry(1.3, .75).translate(0, .375, 0), b2 = b1.clone().rotateY(Math.PI / 2), bm = mergeGeometries([b1, b2]), g = new THREE.InstancedBufferGeometry();
        g.index = bm.index; g.setAttribute('position', bm.attributes.position); g.setAttribute('uv', bm.attributes.uv); g.setAttribute('aCel', new THREE.InstancedBufferAttribute(cel, 2)); g.instanceCount = n;
        const m = new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, uEsp: { value: esp }, uR: { value: new THREE.Vector4(rin, rout, R, tam) } },
          vertexShader: `attribute vec2 aCel; uniform sampler2D uAlt, uDen, uColT, uProf, uMasc; uniform float uN, uCelda, uMitad, uEsp; uniform vec4 uR; uniform vec4 uEx[64]; uniform vec2 uExR[64]; uniform int uExN;
            varying vec2 vUv; varying vec3 vCol, vWp; varying float vFade, vLej, vNv; ${GLSL_NIEVE_PARS} ${GLSL_NIEVE}
            ${GLSL_VIENTO}
            #include <fog_pars_vertex>
            float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float alturaT(vec2 p){ vec2 f = clamp((p + uMitad) / uCelda, vec2(0.), vec2(uN - 1.01)); ivec2 i = ivec2(floor(f)); vec2 t = fract(f);
              float a = texelFetch(uAlt, i, 0).r, b = texelFetch(uAlt, i + ivec2(1, 0), 0).r, c = texelFetch(uAlt, i + ivec2(0, 1), 0).r, d = texelFetch(uAlt, i + ivec2(1, 1), 0).r;
              return mix(mix(a, b, t.x), mix(c, d, t.x), t.y); }
            float profT(vec2 p){ vec2 f = clamp((p + uMitad) / uCelda, vec2(0.), vec2(uN - 1.01)); ivec2 i = ivec2(floor(f)); vec2 t = fract(f);
              return mix(mix(texelFetch(uProf, i, 0).r, texelFetch(uProf, i + ivec2(1, 0), 0).r, t.x), mix(texelFetch(uProf, i + ivec2(0, 1), 0).r, texelFetch(uProf, i + ivec2(1, 1), 0).r, t.x), t.y); }
            void main(){
              vec2 base = (floor(cameraPosition.xz / uEsp) + aCel) * uEsp, j = vec2(h1(base), h1(base + 17.13));
              vec2 p = base + (j - .5) * uEsp; float d = distance(p, cameraPosition.xz);
              vec2 tuv = (p + uMitad) / (uMitad * 2.); float den = texture2D(uDen, tuv).r * (1. - texture2D(uMasc, tuv).r), seco = profT(p) < -.15 ? 1. : 0.; // (reasignar den tras una función falla en algunos drivers)
              for (int k = 0; k < 64; k++) { if (k >= uExN) break; vec2 q = p - uEx[k].xy; vec2 r = vec2(q.x * uExR[k].x - q.y * uExR[k].y, q.x * uExR[k].y + q.y * uExR[k].x); den *= smoothstep(0., 9., max(abs(r.x) - uEx[k].z, abs(r.y) - uEx[k].w)); } // borde suave: el pasto ralea en 9 m
              float anillo = smoothstep(uR.x * .9, uR.x * 1.1, d) * (1. - smoothstep(uR.y * .92, uR.y * 1.06, d)); if (uR.x < .5) anillo = 1. - smoothstep(uR.y * .92, uR.y * 1.06, d);
              float borde = 1. - smoothstep(uR.z * .7, uR.z, d);           // en el último 30 % las matas encogen y se funden
              vFade = anillo * borde * (j.x < den ? 1. : 0.) * seco;
              float s = (.65 + j.y * .7) * uR.w * (.35 + .65 * borde);
              vec3 lp = position * s; float a = j.x * 6.283; lp.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * lp.xz;
              float yT = alturaT(p); vNv = 0.; if (uNv.z > 0. || yT > uNv.x - uNv.y - 130.) vNv = nieveEn(vec3(p.x, yT, p.y), 1., j.y); lp *= 1. - .55 * vNv; if (j.x > 1. - .6 * vNv) lp.y -= 5.; // con nieve el pasto queda aplastado y asoma apenas
              float r = rafaga(p); lp.x += (r * .5 + sin(uViento.x * 2.7 + p.y * .7) * .12) * position.y * s * .45;
              vec3 w = vec3(p.x, yT - .07, p.y) + lp; if (vFade < .02) w.y -= 1e4;
              vUv = uv; vCol = texture2D(uColT, tuv).rgb * mix(vec3(.84, .9, .8), vec3(1.16, 1.08, .98), h1(base + 5.7)); vWp = w; // cada mata con su propio verde vLej = smoothstep(uR.z * .3, uR.z * .85, d);
              vec4 mvPosition = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }`,
          fragmentShader: `uniform sampler2D mapa; uniform vec3 uSolDir, uSolCol, uAmb; varying vec2 vUv; varying vec3 vCol, vWp; varying float vFade, vLej, vNv;
            ${GLSL_BAYER}
            ${GLSL_NIEBLA_PARS}
            #include <fog_pars_fragment>
            void main(){
              vec4 t = texture2D(mapa, vUv); if (t.a < .45 || bayer4(gl_FragCoord.xy) > vFade) discard;
              float pie = vUv.y - .2 * fract(sin(floor(vUv.x * 46.) * 91.7) * 437.5); if (pie < 0. && vLej < .3) discard; // cada hebra nace a su altura: la mata no termina en una línea recta
              vec3 luz = uAmb + uSolCol * max(uSolDir.y, 0.) * .9;
              vec3 c = t.r > t.g * 1.05 ? t.rgb * .7 : vCol * (.5 + 1.25 * t.g / .33) * mix(.62, 1.04, smoothstep(0., .6, vUv.y));   // las flores conservan su color
              c = mix(c, ${COLOR_NIEVE} * .78, vNv * (.62 + .33 * vUv.y)); c = mix(c, vCol * 1.25, vLej * .8 * (1. - vNv));                              // a lo lejos se funde con el color del suelo
              gl_FragColor = vec4(c * luz, 1.);
              #include <fog_fragment>
              ${GLSL_NIEBLA('vWp')}
            }` });
        const malla = new THREE.Mesh(g, m); malla.frustumCulled = false; escena.add(malla); anillos.push({ malla });
      }
    };
    return { crear, U, EX, EXR, get mallas() { return anillos.map(a => a.malla); }, mostrar: v => anillos.forEach(a => a.malla.visible = v) };
  })();

  /* worker: listas de plantas cercanas y lejanas */
  const worker = new Worker(new URL('./vegetacion.worker.js', import.meta.url), { type: 'module' });
  worker.postMessage({ tipo: 'init', ...datos });
  let pedido = 0, ultimo = { x: 1e9, z: 1e9 }, esperando = false, listo = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);
  worker.onmessage = ({ data }) => {
    esperando = false; if (data.id !== pedido) return; listo = true;
    for (const e of ESPECIES) {
      const a = data.cerca[e.id], n = a.length / 6, L = LOD0[e.id];
      if (n > L.cap) { // crece la capacidad de las instancias
        const cap = Math.ceil(n * 1.4);
        for (const k of ['copa', 'tr']) { if (!L[k]) continue; const viejo = L[k], nuevo = new THREE.InstancedMesh(viejo.geometry, viejo.material, cap); nuevo.frustumCulled = false; escena.remove(viejo); viejo.dispose(); escena.add(nuevo); L[k] = nuevo; }
        L.cap = cap;
      }
      for (let i = 0; i < n; i++) {
        const o = i * 6; q.setFromAxisAngle(Y, a[o + 4]); s.setScalar(a[o + 3]); p.set(a[o], a[o + 1] - .15, a[o + 2]); m4.compose(p, q, s);
        L.copa.setMatrixAt(i, m4); L.tr?.setMatrixAt(i, m4); c.setScalar(a[o + 5]); L.copa.setColorAt(i, c);
      }
      L.copa.count = n; L.copa.instanceMatrix.needsUpdate = true; if (L.copa.instanceColor) L.copa.instanceColor.needsUpdate = true;
      if (L.tr) { L.tr.count = n; L.tr.instanceMatrix.needsUpdate = true; }
      const b = BB[e.id]; if (b) {
        const l = data.lejos[e.id], nb = l.length / 5, pos = new Float32Array(nb * 3), dat = new Float32Array(nb * 2);
        for (let i = 0; i < nb; i++) { pos[i * 3] = l[i * 5]; pos[i * 3 + 1] = l[i * 5 + 1] - .2; pos[i * 3 + 2] = l[i * 5 + 2]; dat[i * 2] = l[i * 5 + 3]; dat[i * 2 + 1] = l[i * 5 + 4]; }
        b.geometry.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3)); b.geometry.setAttribute('iDat', new THREE.InstancedBufferAttribute(dat, 2)); b.geometry.instanceCount = nb; b.geometry._maxInstanceCount = undefined; // Three guarda el primer máximo: hay que olvidarlo
      }
    }
  };
  let TABLA_NIVEL = () => ctx.tabla(nivel);
  function aplicarNivel() {
    const T = TABLA_NIVEL();
    for (const e of ESPECIES) {
      const rm = T.vegMalla * e.malla; fadeMalla[e.id].value.set(rm * .82, rm);
      if (fadeBB[e.id]) { const rb = T.vegBillboard * e.bb; fadeBB[e.id].value.set(rm * .8, rm * .98, rb * .82, rb); }
    }
    dosel.uFade.value.set(T.vegBillboard * .55, T.vegBillboard * .8); dosel.malla.visible = T.bosqueLejano;
    pasto.crear(); ultimo.x = 1e9;
  }
  aplicarNivel();
  return {
    tAlt: pasto.U.uAlt.value, tCol: pasto.U.uColT.value, bioma, modelos: MOD, materialPlanta, fadeMalla, BB, LOD0, dosel,
    get pastos() { return pasto.mallas; }, exclusiones(lista) { lista.slice(0, 64).forEach((e, i) => { pasto.EX[i].set(e.x, e.z, e.w, e.d); pasto.EXR[i].set(e.c, e.s); }); pasto.U.uExN.value = Math.min(64, lista.length); },
    setNivel(n) { nivel = n; aplicarNivel(); },
    update(cam, alturaSobreSuelo, t) {
      VIENTO.value.x = t;
      pasto.mostrar(alturaSobreSuelo < 160);
      const T = TABLA_NIVEL(), umbral = Math.max(12, T.vegMalla * .22);
      if (!esperando && Math.hypot(cam.x - ultimo.x, cam.z - ultimo.z) > umbral) { esperando = true; ultimo = { x: cam.x, z: cam.z }; worker.postMessage({ tipo: 'pedir', id: ++pedido, x: cam.x, z: cam.z, malla: T.vegMalla, bb: T.vegBillboard }); }
    },
    get listo() { return listo; },
  };
}
