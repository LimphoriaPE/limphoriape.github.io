// Acabado de la imagen: sombras suaves, contorno de tinta y reflejo plano del agua.
import * as THREE from 'three';
import { GLSL_RUIDO3 } from './borde.js';

/* ───────── sombras suaves ─────────
   Cerca del objeto la sombra es nítida y mientras más lejos cae, más se difumina, como con el sol de verdad.
   Se mira primero qué tan lejos está quien tapa la luz y según eso se abre un disco de lecturas (espiral de Vogel).
   light.shadow.radius lleva cuánto se abre: metros de profundidad del mapa × ángulo del sol ÷ ancho del mapa. */
export function sombrasSuaves(nivel) {
  const [N, B] = { baja: [4, 0], media: [9, 4], alta: [16, 6], ultra: [24, 8] }[nivel], C = THREE.ShaderChunk, t = C.shadowmap_pars_fragment, a = t.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = t.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )'); if (a < 0 || b < 0) return;
  C.shadowmap_pars_fragment = t.slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      float sTx = 1. / shadowMapSize.x, sGi = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sAn = sTx * 1.4;
      ${B ? `{ float sB = 0., sW = 0., sR = sTx * 9.; for (int i = 0; i < ${B}; i++) { float r = sqrt((float(i) + .5) / ${B}.) * sR, h = float(i) * 2.39996 + sGi; float z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + r * vec2(cos(h), sin(h)))); if (z < shadowCoord.z) { sB += z; sW += 1.; } }
        if (sW > 0.) sAn = clamp((shadowCoord.z - sB / sW) * shadowRadius, sTx * 1.1, sTx * 11.); }` : ''}
      shadow = 0.; for (int i = 0; i < ${N}; i++) { float r = sqrt((float(i) + .5) / ${N}.) * sAn, h = float(i) * 2.39996 + sGi; shadow += texture2DCompare(shadowMap, shadowCoord.xy + r * vec2(cos(h), sin(h)), shadowCoord.z); } shadow *= ${(1 / N).toFixed(5)};
    ` + t.slice(b);
}
export const abrirSombra = (luz, ext) => { luz.shadow.radius = (luz.shadow.camera.far - luz.shadow.camera.near) * .055 / (2 * ext); luz.shadow.normalBias = .035; };

/* ───────── contorno de tinta ─────────
   Una segunda piel apenas más grande, vista por dentro: solo asoma en la silueta. El grosor es parejo en pantalla y
   tiembla un poco con ruido procedural, como un trazo a mano. Sirve en todas las calidades. */
export function crearTinta() {
  const U = { uTiG: { value: 1.3 }, uTiE: { value: 1e-3 } }, fig = new Map(); let modo = 0;
  const m = new THREE.MeshBasicMaterial({ color: 0x0d0906, side: THREE.BackSide });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTiG, uTiE; ${GLSL_RUIDO3}`).replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_SKINNING
        vec3 tiN = transformedNormal;
      #else
        vec3 tiN = normalMatrix * normal;
      #endif
      { float g = min(-mvPosition.z * uTiE * uTiG, .016) * (.45 + 1.1 * ruido3(position * 17.)); mvPosition.xyz += normalize(tiN) * g; mvPosition.z -= g * 1.5; gl_Position = projectionMatrix * mvPosition; }`); };
  m.customProgramCacheKey = () => 'tinta';
  return {
    material: m,
    /** g: figura con g.userData.pieles, o cualquier grupo de mallas lisas */
    agregar(g, mallas = g.userData.pieles) { if (!fig.has(g)) fig.set(g, { g, mallas, h: null }); },
    usar(v) { modo = v; U.uTiG.value = v === 2 ? 2.6 : 1.3; }, get modo() { return modo; },
    /** cada medio segundo: solo llevan tinta las figuras cercanas */
    repasar(cam, tmp = new THREE.Vector3()) { for (const f of fig.values()) { const v = modo > 0 && f.g.visible && f.g.getWorldPosition(tmp).distanceTo(cam) < (modo === 2 ? 60 : 38); if (v && !f.h) f.h = f.mallas.filter(o => o.parent).map(o => { const q = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, m) : new THREE.Mesh(o.geometry, m); if (o.isSkinnedMesh) { q.bind(o.skeleton, o.bindMatrix); q.boundingSphere = o.boundingSphere; o.parent.add(q); } else { q.userData.tinta = true; o.add(q); } q.userData.tinta = true; return q; }); f.h?.forEach(q => { q.visible = v; }); } },
    paso(camara, alto) { U.uTiE.value = 2 * Math.tan(camara.fov * Math.PI / 360) / alto; },
  };
}

/* ───────── reflejo plano ─────────
   Se dibuja el paisaje visto desde debajo del espejo, en pequeño, y el agua lo muestra movido por sus olas.
   Solo trabaja cuando hay agua cerca y a la vista. */
export const ESPEJO = { uEspT: { value: null }, uEspM: { value: new THREE.Matrix4() }, uEspY: { value: -1e5 }, uEspF: { value: 0 } };
export const GLSL_ESPEJO_PARS = 'uniform sampler2D uEspT; uniform mat4 uEspM; uniform float uEspY, uEspF;';
/** color reflejado en un punto del agua; cielo: lo que se ve si no hay espejo */
export const GLSL_ESPEJO = `vec3 espejo(vec3 p, vec3 n, vec3 cielo){ float k = uEspF * smoothstep(1.6, .25, abs(p.y - uEspY)); if (k <= 0.) return cielo; vec4 q = uEspM * vec4(p.x, uEspY, p.z, 1.); vec2 u = q.xy / q.w + n.xz * vec2(.055, .09); u = clamp(u, .002, .998);
  vec3 c = texture2D(uEspT, u).rgb * .5 + texture2D(uEspT, clamp(u + n.xz * .012 + vec2(0., .004), .002, .998)).rgb * .5; return mix(cielo, min(c, vec3(4.)), k); }`;
export function crearReflejo({ renderer, escena, buscar }) {
  const cam = new THREE.PerspectiveCamera(), V = () => new THREE.Vector3(), plano = new THREE.Plane(), N = new THREE.Vector3(0, 1, 0), pos = V(), mira = V(), a = V(), q4 = new THREE.Vector4(), cp = new THREE.Vector4(); let rt = null, cfg = null, t = 0, y = null, cuadro = 0;
  return {
    cam, get activo() { return y !== null; }, get textura() { return rt?.texture; }, get rt() { return rt; },
    preparar(c) { cfg = c; if (!c) { ESPEJO.uEspF.value = 0; y = null; rt?.dispose(); rt = null; } },
    /** ocultar: lo que no vale la pena reflejar; mostrar: lo que solo existe en el espejo (nubes livianas) */
    paso(camara, dt, ancho, alto, ocultar, mostrar) {
      if (!cfg) return; if ((t -= dt) <= 0) { t = .25; y = buscar(camara); }
      const f = y !== null && camara.position.y > y + .05 ? 1 : 0; ESPEJO.uEspF.value += (f - ESPEJO.uEspF.value) * Math.min(1, dt * 5 + (f ? .2 : 0)); if (!f) { if (ESPEJO.uEspF.value < .02) ESPEJO.uEspF.value = 0; return; }
      if (cfg.cada > 1 && rt && cuadro++ % cfg.cada) return;
      const w = Math.max(64, Math.round(ancho * cfg.escala)), h = Math.max(64, Math.round(alto * cfg.escala)); if (!rt) rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      camara.updateMatrixWorld(); pos.setFromMatrixPosition(camara.matrixWorld); camara.getWorldDirection(mira); a.set(0, 1, 0).transformDirection(camara.matrixWorld);
      cam.position.set(pos.x, 2 * y - pos.y, pos.z); cam.up.set(a.x, -a.y, a.z).negate(); // arriba, reflejado
       cam.lookAt(pos.x + mira.x, 2 * y - pos.y - mira.y, pos.z + mira.z); cam.near = camara.near; cam.far = cfg.lejos; cam.fov = camara.fov; cam.aspect = camara.aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      ESPEJO.uEspM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); ESPEJO.uEspY.value = y;
      // corta lo que está bajo el agua: el plano cercano de la cámara se pega al espejo
      plano.setFromNormalAndCoplanarPoint(N, mira.set(0, y - .06, 0)).applyMatrix4(cam.matrixWorldInverse); cp.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant); const P = cam.projectionMatrix.elements; q4.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q4)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
      const oc = ocultar.filter(o => o && o.visible), mo = mostrar.filter(o => o && !o.visible), so = renderer.shadowMap.autoUpdate, ant = renderer.getRenderTarget(), tm = renderer.toneMapping; for (const o of oc) o.visible = false; for (const o of mo) o.visible = true;
      renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(escena, cam); renderer.setRenderTarget(ant); renderer.shadowMap.autoUpdate = so; renderer.toneMapping = tm; for (const o of oc) o.visible = true; for (const o of mo) o.visible = false;
      ESPEJO.uEspT.value = rt.texture;
    },
  };
}
