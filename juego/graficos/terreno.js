// Sombreador del terreno. De cerca: pasto, tierra suelta y piedra con relieve. En los barrancos: roca partida en capas, con
// chorreras de agua y musgo. De lejos: el bosque se ve copa por copa y los claros como chacras. Arriba, nieve.
// Lo usan la malla grande del terreno y la malla fina con desplazamiento (relieve.js), así las dos se ven igual.
import { NIEBLA, GLSL_NIEBLA_PARS, GLSL_NIEBLA } from '../mundo/vegetacion.js';
import { REL, GLSL_REL_PARS, GLSL_COPAS, GLSL_BORDE_BOSQUE, METROS_PENA } from './relieve.js';
import { NIEVE, GLSL_NIEVE_PARS, GLSL_NIEVE, COLOR_NIEVE } from './nieve.js';

/** detalle: 0 = Baja · 1 o 2 = Media en adelante; fina: función que cambia los vértices (malla con desplazamiento) */
export function sombrearTerreno(sh, { detalle, uniformes, sombra, glslSombra, fina = null }) {
  const NF = detalle > 0;
  Object.assign(sh.uniforms, uniformes, NIEBLA, sombra, REL, NIEVE);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${fina ? '' : 'attribute float aRio, aPend, aProf, aBos;'} varying float vRio, vPend, vProf, vBos; varying vec3 vW, vNw; ${GLSL_REL_PARS}`);
  if (fina) fina(sh); else sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRio = aRio; vPend = aPend; vW = position; vNw = normal; vProf = aProf; vBos = aBos;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uDet, uPasto, uPastoA, uRoca, uTierra, uPastoN, uRocaN, uDetN, uMapaN; uniform float uMojado, uAltN, uDomN, uT; uniform vec2 uOffN; uniform vec3 uSolT; varying float vRio, vPend, vProf, vBos; varying vec3 vW, vNw;
      ${GLSL_REL_PARS} ${GLSL_NIEBLA_PARS} ${GLSL_NIEVE_PARS} ${GLSL_NIEVE} ${GLSL_COPAS} ${GLSL_BORDE_BOSQUE} ${NF ? glslSombra : ''}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float dc = distance(vW, cameraPosition), ocl = 1., rgT = .96; vec3 Ng = normalize(vNw), nT = Ng;
      vec4 nA = texture2D(uDet, vW.xz / 210.), nB = texture2D(uDet, vW.xz / 47.); float ru = nA.b * .55 + nB.g * .45 - .5; // ruido que quiebra todos los bordes
      vec2 dX = dFdx(vW.xz), dY = dFdy(vW.xz); float fino = 1.;
      // pasto: detalle de la foto sobre el color del piso ecológico
      vec3 base = diffuseColor.rgb, cerca = vec3(1.), lejos = vec3(1.); // cada foto se lee solo a la distancia donde se nota
      if (dc < 420.) cerca = (textureGrad(uPasto, vW.xz / 3.2, dX / 3.2, dY / 3.2).rgb * .55 + textureGrad(uPasto, vW.xz / 13., dX / 13., dY / 13.).rgb * .45) / vec3(.316, .233, .104);
      if (dc > 35.) lejos = textureGrad(uPastoA, vW.xz / 85., dX / 85., dY / 85.).rgb / vec3(.17, .122, .026);
      vec3 det = mix(cerca, mix(lejos, vec3(1.), .35), smoothstep(35., 420., dc)); det = mix(vec3(dot(det, vec3(.33))), det, .3);
      diffuseColor.rgb *= clamp(det, .35, 2.) * (.82 + .3 * nA.b + .22 * nB.r) * 1.14;
      float kF1 = 1. - smoothstep(7., 24., dc); // al pie del jugador: hebras y granos de tierra, para que el suelo no se vea borroso
      if (kF1 > .01) { vec2 u1 = vec2(vW.x * .8 + vW.z * .6, vW.z * .8 - vW.x * .6) / .83, x1 = vec2(dX.x * .8 + dX.y * .6, dX.y * .8 - dX.x * .6) / .83, y1 = vec2(dY.x * .8 + dY.y * .6, dY.y * .8 - dY.x * .6) / .83;
        float a1 = dot(textureGrad(uPasto, u1, x1, y1).rgb, vec3(.33, .5, .17)), b1 = dot(textureGrad(uPasto, u1, vec2(.03, 0.) + x1 * 4., vec2(0., .03) + y1 * 4.).rgb, vec3(.33, .5, .17)); fino = mix(1., clamp(a1 / max(b1, .02), .45, 1.75), kF1 * .75); }
      vec4 q1 = vec4(.5, .5, 1., 1.), q2 = vec4(.5, .5, 1., 1.); if (dc < 170.) q1 = textureGrad(uPastoN, vW.xz / 3.2, dX / 3.2, dY / 3.2); if (dc < 3800.) q2 = textureGrad(uDetN, vW.xz / 95., dX / 95., dY / 95.); float kC = 1. - smoothstep(20., 170., dc), kM = 1. - smoothstep(500., 3800., dc);
      // tierra suelta donde el pasto ralea, y hojarasca bajo los árboles
      float kS = smoothstep(.53, .7, nB.r * .62 + nA.g * .2 + vPend * .34 + vBos * .1) * (1. - smoothstep(130., 420., dc)) * .7;
      if (kS > .01) { vec3 ti = textureGrad(uTierra, vW.xz / 2.7, dX / 2.7, dY / 2.7).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, mix(ti * vec3(.66, .66, .58), ti * vec3(.5, .45, .33), smoothstep(.3, .6, vBos)), kS); }
      diffuseColor.rgb *= fino;
      // roca: tres planos para que no se estire, bloques, capas inclinadas, chorreras y musgo
      float w = smoothstep(.4, .9, vRio), kR = smoothstep(.5, .8, vPend + ru * .5 - .22 * smoothstep(.35, .75, vBos)) * (1. - w); vec4 pe = vec4(.5, .5, .5, 1.); vec3 bw = pow(abs(Ng), vec3(4.)); bw /= bw.x + bw.y + bw.z;
      float kG = smoothstep(.12, .4, vPend) * (1. - w) * smoothstep(120., 900., dc); vec4 pg = vec4(.5, .5, .8, 1.); if (kG > .01) pg = textureGrad(uPena, vW.xz / 760. + .37, dX / 760., dY / 760.); // lomos y quebradas menores que el relieve no alcanza a tener
      if (kR > .01) {
        vec4 dxy = vec4(dFdx(vW.zy), dFdy(vW.zy)) / 9., dxz = vec4(dFdx(vW.xy), dFdy(vW.xy)) / 9.;
        float kr2 = smoothstep(45., 110., dc); vec3 roca = vec3(0.); // de lejos, la foto tres veces más grande: así no se nota que se repite
        if (kr2 < .99) roca += (1. - kr2) * (textureGrad(uRoca, vW.zy / 9., dxy.xy, dxy.zw).rgb * bw.x + textureGrad(uRoca, vW.xz / 9., dX / 9., dY / 9.).rgb * bw.y + textureGrad(uRoca, vW.xy / 9., dxz.xy, dxz.zw).rgb * bw.z);
        if (kr2 > .01) { dxy /= 3.4; dxz /= 3.4; roca += kr2 * (textureGrad(uRoca, vW.zy / 30.6, dxy.xy, dxy.zw).rgb * bw.x + textureGrad(uRoca, vW.xz / 30.6, dX / 30.6, dY / 30.6).rgb * bw.y + textureGrad(uRoca, vW.xy / 30.6, dxz.xy, dxz.zw).rgb * bw.z); }
        pe = textureGrad(uPena, vW.xz / ${METROS_PENA.toFixed(1)}, dX / ${METROS_PENA.toFixed(1)}, dY / ${METROS_PENA.toFixed(1)});
        float yC = vW.y + dot(vW.xz, vec2(.11, -.07)) + (nA.r - .5) * 30. + (nB.b - .5) * 6., gy = fwidth(yC); vec3 ca = textureGrad(uDet, vec2(yC / 71., .31), vec2(gy / 71., 0.), vec2(0.)).rgb; float fi = textureGrad(uDet, vec2(yC / 15., .77), vec2(gy / 15., 0.), vec2(0.)).g;
        float ch = textureGrad(uDet, vec2((abs(Ng.x) > abs(Ng.z) ? vW.z : vW.x) / 12., vW.y / 190.), vec2(length(dX) / 12., 0.), vec2(0., gy / 190.)).r;
        roca = mix(vec3(dot(roca, vec3(.33))), roca, .75) * mix(vec3(1.5, 1.34, 1.14), vec3(1.12, 1.17, 1.2), ca.g) * mix(.62, 1.22, smoothstep(.3, .7, ca.r)) * mix(.84, 1.12, fi) * mix(.74, 1.1, smoothstep(.25, .6, ch)) * (.72 + .55 * pe.b);
        float mus = smoothstep(.05, .5, bw.y - .55 + pe.b * .5 + ru * 1.1) * smoothstep(700., 1200., vW.y); roca = mix(roca, base * vec3(1.15, 1.05, .7) + roca * .18, mus * .62);
        diffuseColor.rgb = mix(diffuseColor.rgb, roca, kR * .93); }
      diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))), diffuseColor.rgb, .74) * vec3(1.04, 1., .92); // verde natural, menos neón
      float fB = smoothstep(.3, .44, enBosque(vBos, ru)) * (1. - kR * .8), kL = smoothstep(220., 700., dc);
      diffuseColor.rgb *= mix(1., .62, max(smoothstep(.3, .8, vBos) * (1. - kL), 0.)); // suelo de bosque, más oscuro
      // de lejos: chacras en los claros, con sus cercos y surcos
      float kF = kL * (1. - smoothstep(.34, .55, vPend + ru * .2)) * (1. - fB) * smoothstep(2150., 1900., vW.y) * (1. - w);
      if (kF > .01) { vec4 cp = textureGrad(uChacra, vW.xz / 940., dX / 940., dY / 940.); vec3 cc = cp.r < .3 ? vec3(1.35, 1.12, .62) : cp.r < .5 ? vec3(.78, .95, .7) : cp.r < .62 ? vec3(1.3, .92, .66) : cp.r < .8 ? vec3(1.08, 1.12, .8) : vec3(.9, 1.06, .74);
        diffuseColor.rgb *= mix(vec3(1.), cc * (.94 + .12 * cp.b) * mix(.5, 1., smoothstep(.05, .16, cp.g)), kF * .85); }
      if (vProf > 0.) { // fondo de río o laguna: piedras y arena con cáusticas
        vec3 lecho = mix(texture2D(uRoca, vW.xz / 4.).rgb * 1.3, vec3(.55, .48, .36), .35);
        float cau = pow(texture2D(uDet, vW.xz / 3.7 + uT * vec2(.04, .03)).r * texture2D(uDet, vW.xz / 4.9 - uT * vec2(.03, .05)).g, 2.) * 5.;
        diffuseColor.rgb = mix(lecho, vec3(.16, .34, .34), clamp(vProf / 7., 0., .75)) * (1. + cau * exp(-vProf * .35)); }
      if (w > .01) { vec3 grava = mix(textureGrad(uRoca, vW.xz / 3., dX / 3., dY / 3.).rgb * .95, vec3(.36, .34, .27), .45) * (.85 + .3 * nB.r); diffuseColor.rgb = mix(diffuseColor.rgb, grava, w * .8); } // lecho: canto rodado y arena`)
    .replace('#include <normal_fragment_maps>', `
      vec2 d1 = (q1.xy * 2. - 1.) * kC * (1. - kR), d2 = q2.xy * 2. - 1.; nT += vec3(d1.x, 0., d1.y) * .85 + vec3(d2.x, 0., d2.y) * kM * .55;
      ocl = mix(1., q1.a, kC) * mix(1., q2.a, kM * .5); rgT = mix(.96, q1.b, kC);
      nT += vec3(pg.x * 2. - 1., 0., pg.y * 2. - 1.) * kG * .55; ocl *= mix(1., .55 + .6 * pg.b, kG);
      if (kR > .01) { nT += vec3(pe.x * 2. - 1., 0., pe.y * 2. - 1.) * 1.35 * kR * (1. - smoothstep(1500., 5000., dc) * .6); ocl *= mix(1., pe.a, kR); }
      ${NF ? `if (kR > .01 || w > .01 || vProf > 0.) { // piedra y canto rodado: relieve fino en tres planos
        float e9 = w > .3 ? 3. : 9.; vec4 rx = texture2D(uRocaN, vW.zy / 9.), ry = texture2D(uRocaN, vW.xz / e9), rz = texture2D(uRocaN, vW.xy / 9.); float kr = max(kR, w * .8) * (1. - smoothstep(150., 900., dc));
        vec2 nx = rx.xy * 2. - 1., ny = ry.xy * 2. - 1., nz = rz.xy * 2. - 1.; nT += (vec3(0., nx.y, nx.x) * bw.x + vec3(ny.x, 0., ny.y) * bw.y + vec3(nz.x, nz.y, 0.) * bw.z) * 1.15 * kr; float rr = rx.b * bw.x + ry.b * bw.y + rz.b * bw.z; ocl *= mix(1., rx.a * bw.x + ry.a * bw.y + rz.a * bw.z, kr); rgT = mix(rgT, rr, kr); }
      float mo = uMojado * smoothstep(.75, .95, normalize(vNw).y); diffuseColor.rgb *= 1. - .38 * uMojado; rgT = mix(rgT, .28 + .5 * q1.b * (1. - ocl * .5), mo * .8); // lluvia: suelo oscuro y con brillo` : 'diffuseColor.rgb *= 1. - .3 * uMojado;'}
      if (fB * kL > .01) { vec3 cB = base * .5, nB2 = Ng; float oB = 1.; copasEn(vW, dc, nA.g, cB, nB2, oB); diffuseColor.rgb = mix(diffuseColor.rgb, cB, fB * kL); nT = mix(nT, nB2, fB * kL); ocl = mix(ocl, oB, fB * kL); }
      if (uNv.z > 0. || vW.y > uNv.x - uNv.y - 130.) { // nieve: se posa en lo que mira al cielo y deja asomar las aristas
        float nv = nieveEn(vW, normalize(Ng + (nT - Ng) * .45).y, clamp(.5 + ru * 1.5 + (pe.b - .5) * .5 * kR, 0., 1.)) * step(vProf, .02); diffuseColor.rgb = mix(diffuseColor.rgb, ${COLOR_NIEVE} * (.9 + .16 * nB.b), nv); nT = mix(nT, Ng + (nT - Ng) * .3 + vec3(d2.x, 0., d2.y) * .25, nv); ocl = mix(ocl, 1., nv * .75); rgT = mix(rgT, .62, nv); }
      normal = normalize((viewMatrix * vec4(normalize(nT), 0.)).xyz);
      #ifdef STANDARD
        roughnessFactor = clamp(rgT, .08, 1.);
      #endif`)
    .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= ocl; reflectedLight.directDiffuse *= mix(1., min(ocl * 1.25, 1.), .55);
      #ifdef STANDARD
        reflectedLight.indirectSpecular *= ocl * ocl;
      #endif
      ${NF ? 'reflectedLight.directDiffuse *= sombraNube(vW, uSolT, dc);' : ''}`)
    .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + GLSL_NIEBLA('vW'));
}
