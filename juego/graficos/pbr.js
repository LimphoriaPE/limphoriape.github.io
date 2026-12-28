// Materiales PBR (físicos). De cada foto de material la GPU saca, una sola vez al cargar, un mapa con:
//   R,G = relieve (normal) · B = rugosidad · A = sombra de las grietas (oclusión)
// Así no se descarga nada nuevo y todo sigue funcionando sin internet.
//  · Media, Alta y Ultra: MeshStandardMaterial con esos mapas y reflejos del cielo real (mapa de entorno que cambia con la hora).
//  · Baja: los mismos relieves sobre el material sencillo (Lambert), sin reflejos.
import * as THREE from 'three';
import { afinar, bordear, desgastar } from './borde.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export const MOJADO = { value: 0 }; // 0 seco – 1 lluvia fuerte: el suelo se oscurece y brilla

// nuestro formato en lugar del normal estándar de three.js
const parchar = t => t.replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP_TANGENTSPACE
        vec4 pbrQ = texture2D( normalMap, vNormalMapUv ); vec2 pbrN = ( pbrQ.xy * 2. - 1. ) * normalScale;
        normal = normalize( tbn * vec3( pbrN, sqrt( max( .05, 1. - dot( pbrN, pbrN ) ) ) ) );
        #ifdef STANDARD
          roughnessFactor = clamp( roughnessFactor * pbrQ.b, .05, 1. );
        #endif
      #endif`).replace('#include <aomap_fragment>', `#ifdef USE_NORMALMAP_TANGENTSPACE
        reflectedLight.indirectDiffuse *= pbrQ.a;
        #ifdef STANDARD
          reflectedLight.indirectSpecular *= pbrQ.a;
        #endif
      #endif`);
let ACTUAL = null;
/** Para los módulos de vehículos, caminos y plantas: pide un material sin conocer la calidad. */
export const material = (p, fis, opc) => ACTUAL ? ACTUAL.par(p, fis, opc) : new THREE[opc?.simple || 'MeshLambertMaterial'](p);
export const mapaDe = (tex, op) => ACTUAL ? ACTUAL.mapa(tex, op) : null;
/** lee nuestro mapa empaquetado en un sombreador que ya se está modificando */
export const PARCHE = sh => { sh.fragmentShader = parchar(sh.fragmentShader); };
export function crearPBR({ renderer, escena, activo, liviano }) {
  const L = liviano ? 256 : 512, PARES = [], PEND = []; let on = activo, env = null, pmrem = null, claveEnv = '';
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); tri.frustumCulled = false; const esc = new THREE.Scene(); esc.add(tri); const cam = new THREE.Camera();
  /** mapa físico de una foto. op: { fuerza: relieve, rug: [min, max], normal: normal ya hecho (si existe) } */
  function mapa(foto, op = {}) {
    const rt = new THREE.WebGLRenderTarget(L, L, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: liviano ? 2 : 6 });
    PEND.push({ rt, foto, op }); rt.texture.userData.pbr = true; return rt.texture;
  }
  // se llama cuando las fotos ya cargaron
  function hornear() {
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { foto: { value: null }, nor: { value: null }, uN: { value: 0 }, uF: { value: 1 }, uR: { value: new THREE.Vector2(.6, 1) }, uPx: { value: 1 / L } }, vertexShader: VERT,
      fragmentShader: `varying vec2 vUv; uniform sampler2D foto, nor; uniform float uN, uF, uPx; uniform vec2 uR;
        float al(vec2 p, float lod){ return dot(textureLod(foto, p, lod).rgb, vec3(.35, .5, .15)); }
        // altura: detalle fino + grano medio + bultos, quitando la luz general de la foto
        float alt(vec2 p){ float g = al(p, 6.); return (al(p, 0.) - al(p, 2.)) * .55 + (al(p, 1.5) - al(p, 4.)) * .9 + (al(p, 3.) - g) * .7; }
        void main(){ vec2 e = vec2(uPx, 0.); float h = alt(vUv), dx = alt(vUv + e.xy) - alt(vUv - e.xy), dy = alt(vUv + e.yx) - alt(vUv - e.yx);
          vec3 n = normalize(vec3(-dx * uF, -dy * uF, 1.)); if (uN > .5) { vec3 q = texture2D(nor, vUv).xyz * 2. - 1.; n = normalize(vec3(q.xy * 1.25 + n.xy * .25, q.z)); }
          float hondo = clamp(-h * 5., 0., 1.), rug = mix(uR.y, uR.x, clamp(.5 + h * 3.5, 0., 1.));
          gl_FragColor = vec4(n.xy * .5 + .5, rug, 1. - hondo * .75); }` });
    tri.material = m; const a = renderer.getRenderTarget();
    for (const { rt, foto, op } of PEND.splice(0)) { if (!foto.image) continue; m.uniforms.foto.value = foto; m.uniforms.nor.value = op.normal || null; m.uniforms.uN.value = op.normal ? 1 : 0; m.uniforms.uF.value = (op.fuerza ?? 1) * 5 * (L / 512); m.uniforms.uR.value.set(...(op.rug || [.6, 1])); renderer.setRenderTarget(rt); renderer.render(esc, cam); }
    renderer.setRenderTarget(a); m.dispose();
  }
  const parche = (f, desgaste) => function (sh, r) { f?.call(this, sh, r); PARCHE(sh); afinar(sh); if ((!f || desgaste) && !liviano) desgastar(sh); };
  /** Devuelve el material que toca al nivel actual y recuerda su pareja (sencillo ↔ físico) por si cambia la calidad. */
  function par(p, fis = {}, opc = {}) {
    const a = new THREE[opc.simple || 'MeshLambertMaterial'](p), q = { ...p }; delete q.shininess; delete q.specular; if (opc.sinNormalSimple) a.normalMap = null;
    const b = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, envMapIntensity: .5, ...q, ...fis });
    if (p.normalMap?.userData.pbr) { a.onBeforeCompile = parche(opc.obc, opc.desgaste); b.onBeforeCompile = parche(opc.obc, opc.desgaste); const k = 'pbr' + (opc.clave || ''); a.customProgramCacheKey = b.customProgramCacheKey = CLAVES[k] ??= () => k; }
    else if (opc.borde) { a.onBeforeCompile = b.onBeforeCompile = bordear; } // vehículos: filo de luz en la silueta
    else if (opc.obc) { a.onBeforeCompile = b.onBeforeCompile = opc.obc; }
    a.userData.par = b; b.userData.par = a; a.userData.fisico = false; b.userData.fisico = true; PARES.push([a, b]); return on ? b : a;
  }
  const CLAVES = {};
  function usar(v) { if (v === on) return; on = v; escena.traverse(o => { if (!o.material) return; const f = m => m.userData.par && m.userData.fisico !== v ? m.userData.par : m; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); }); if (!v) escena.environment = null; else if (env) escena.environment = env.texture; }
  /** reflejos: el cielo de esta hora, borroso según la rugosidad. Se rehace solo cuando cambia bastante la luz. */
  function entorno(domo, colorSuelo, clave) {
    if (!on || clave === claveEnv) return; claveEnv = clave; pmrem ??= new THREE.PMREMGenerator(renderer);
    const e = new THREE.Scene(), d = new THREE.Mesh(domo.geometry, domo.material), s = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colorSuelo, fog: false })); d.frustumCulled = false; s.position.y = -6; e.add(d, s);
    const n = pmrem.fromScene(e, .02, .1, 100); escena.environment = n.texture; env?.dispose(); env = n; s.geometry.dispose(); s.material.dispose();
  }
  return ACTUAL = { mapa, hornear, par, usar, entorno, get activo() { return on; }, PARES, MOJADO };
}
