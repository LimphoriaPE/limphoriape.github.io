# 05 · Arte 3D de las haciendas (kit low-poly, campos, ganado, LOD)

Estilo: el mismo de las casas de caserío de hoy (`casaHabitable`, `techo2`, `cajaT`, `cerco` en `juego.js`): cajas con UV en metros
(`cajaT(w,h,d,tex,color,escala)`), techo a dos aguas de teja con hastiales de adobe, zócalo de piedra que baja hasta el punto más bajo
del terreno, postes de madera `0x6a4a30` y travesaños `0x7a5a3a`. Texturas: `adobe.jpg`(+`_n`), `cal.jpg`, `teja.jpg`(+`_n`),
`tablas.jpg` (TX.madera), `piedra.jpg`(+`_n`), `tierra.jpg`, `empedrado.jpg`, `cafe.webp`. Materiales SIEMPRE desde `matTex(tex,color)`
(ya cachea por textura+color): así todas las haciendas comparten ~8 materiales y se fusionan bien.

## Paleta (hex, sacada del juego)
| Uso | Hex | Uso | Hex |
|---|---|---|---|
| Teja hacienda (más viva que calamina) | `0x8a3b2a` / tinte `0xffffff` sobre teja.jpg | Adobe muro | `0xe8d8c0` sobre adobe.jpg |
| Cal (casa hacienda encalada) | `0xf4ecdc` | Zócalo / pirca | `0xb8b0a0` sobre piedra.jpg |
| Madera postes / rieles | `0x6a4a30` / `0x7a5a3a` | Tendal de cemento | `0xd8d2c4` |
| Café cerezo secando | `0x7a2a1c` | Café pergamino | `0xd8c49a` |
| Cafetal (copa) | `0x1f4a1c` | Pasto potrero | `0x6a8a3a` |
| Cañaveral | `0x8fae3e` | Maíz verde / seco | `0x9a9a3a` / `0xc8a85a` |
| Papa (mata) | `0x4f6b2e` | Surco de tierra | `0x6a4a2e` |
| Barbecho / camino interno | `0x8a6a48` | Brown Swiss | `0x7a6e62` + hocico `0xe8e0d0` |

## 1. Kit de piezas (medidas en m, triángulos aproximados)
Regla: caja abierta abajo = 10 △; poste = cilindro de 4 lados sin tapas = 8 △; techo = 2 planos (4 △) + 2 hastiales (2 △).
| Pieza | Medidas (ancho × fondo × alto) | Cómo se arma | △ |
|---|---|---|---|
| Casa hacienda con corredor | 14 × 7 × 3,2; corredor 2,4 al frente | muro cal, zócalo piedra 0,6, techo teja que se alarga sobre el corredor (alero), 6 pilares + viga, 1 puerta, 4 ventanas (caja madera), chimenea | 280 |
| Troje / almacén | 4 × 4 × 3 sobre 4 pilotes de 0,8 | caja de tablas, techo teja, escalera (1 caja inclinada) | 90 |
| Trapiche con ramada | ramada 8 × 6 × 3,5; trapiche Ø1 | 4 horcones + techo de teja sin muros; 3 mazas (cil. 8 lados), varal 4 m, hornilla de adobe 2×1×0,8, paila (cil. 12), chimenea 0,6×0,6×4 | 250 |
| Tendal / secadero | 20 × 12 (planta) | 1 plano claro + bordillo de 4 cajas bajas (0,15); el grano es textura de lienzo (franjas rojas/pergamino), NO partículas | 50 |
| Secadero solar (opcional, nivel 3) | 10 × 4 × 2,2 | medio cilindro de 6 segmentos, material translúcido `0xe8eef0` (opacity .55, no se fusiona) | 24 |
| Corral de pirca | 20 × 14, muro 1,1 alto, 0,5 ancho | tramos de 3–4 m, cada uno caja con altura ±15 % (RNG propio) | 180 |
| Establo | 10 × 6 × 2,8 | 3 muros de adobe + frente abierto con 4 postes, techo de una sola agua (mediagua) de teja, comedero (1 caja) | 110 |
| Cuyero | 3 × 2,5 × 2 | caja de adobe, techo teja, puerta baja; los cuyes solo se ven al entrar | 30 |
| Quesería | 6 × 5 × 2,8 | adobe encalado, techo teja, puerta + ventana, tina de leche (cil. 8) en el patio | 70 |
| Cerco de palos (por cada 10 m) | postes cada 2,5 m, 1,3 alto | postes de 4 lados + 2 rieles como cinta plana doble cara (2 △ por tramo) | 40 |
| Letrero de madera | 1,8 × 0,6 en 2 postes de 2 m | tabla `cajaT` + plano con `CanvasTexture` del nombre (fuente del juego) | 30 |

**Hacienda completa** (casa + troje + trapiche + tendal + corral + establo + cuyero + quesería + 80 m de cerco + letrero):
≈ 1 450 △ de edificios + ≈ 800 △ de parcelas (sección 2) = **≈ 2 250 △ < 3 000**. Árboles de sombra y matas van en InstancedMesh aparte
(se cuentan en el presupuesto de vegetación, no aquí). Disposición tipo: casa al centro mirando a la pendiente abajo, tendal delante (lo
más plano), troje y trapiche a un costado, establo/corral/quesería al otro, parcelas alrededor a 30–200 m.

## 2. Campos de cultivo (baratos)
El terreno tiene celdas de 46,9 m: sus colores de vértice NO sirven para parcelas. Usar una **malla «manto»** por parcela:
- Rejilla de `PlaneGeometry(w, d, ceil(w/6), ceil(d/6))` (celda 6 m), cada vértice con `y = altura(x,z) + 0.15`. Parcela 60×40 → 140 △.
- Material `MeshLambertMaterial({ map: ATLAS_CAMPOS, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })`, uno solo
  compartido. `ATLAS_CAMPOS` = lienzo 256×256 con 4 franjas de 64 px: café, caña, maíz, papa (surcos = rayas de 2 tonos de la paleta).
  El tipo elige la franja moviendo los UV (sin otro material). `receiveShadow = true`, `castShadow = false`.
- **Surcos siguiendo la ladera:** en el centro de la parcela calcular el gradiente `g = (altura(x+1,z)-altura(x-1,z), altura(x,z+1)-altura(x,z-1))`;
  rotar la parcela para que las rayas vayan perpendiculares a `g` (curvas de nivel). Si `pendiente > 0.35` y es maíz/papa: **terrazas**,
  partir la parcela en bandas de 4 m a lo largo de `g` y poner un escalón de pirca (cinta vertical 0,5 m, `0xb8b0a0`, 2 △ por banda).
- **Cafetal en surcos con sombra:** manto con franja café (`0x1f4a1c` sobre suelo `0x4a3a26`) + a < 400 m un InstancedMesh de cafetos
  (2 planos cruzados con `cafe.webp`, alphaTest .42 como `mHoja`) cada 2 × 1,5 m, y guabos/pacaes de sombra cada 12 m reusando el sistema
  de árboles instanciados (`copa`/`tronco` InstancedMesh). Tope por hacienda: 600 cafetos, 30 árboles.
- **Cañaveral:** manto `0x8fae3e` + a < 400 m InstancedMesh de matas (3 planos verticales 2,5 m, 6 △) cada 1,5 m, tope 400.
- **Maíz / papa:** solo manto (la altura es poca); maíz a < 200 m con matas instanciadas tope 300. El color cambia con la cosecha
  (`instanceColor` o cambiar UV de franja: verde → seco `0xc8a85a` → barbecho `0x8a6a48`).
- Llamar `marcarMascara(x,z,w,d,rot)` sobre cada parcela para que el pasto procedural y los árboles no la invadan.

## 3. Ganado
`animal(tipo)` ya trae `vaca` (criolla: marrón, overa, bayo, negra, con cachos), `oveja`, `burro`, `cerdo`, `cuy`, `caballo`, `gallina`, `perro`.
**Problema:** `animal()` usa `azar()` para el pelaje. Cambio mínimo en `juego.js`: `animal(tipo, rnd = azar, op = {})` y usar `rnd()` dentro;
las haciendas pasan su RNG propio. (Alternativa sin tocar la firma: guardar y restaurar `semilla` como hace el bloque de ovejas, `semilla = 70707`.)
| Animal | Base | Ajuste |
|---|---|---|
| Vaca criolla | `vaca` | tal cual |
| Brown Swiss | `vaca` + `op.pelaje = [0x7a6e62, 0x5a5048]` | sin cachos, `scale 1.08`, anillo claro en hocico `0xe8e0d0` |
| Oveja | `oveja` | tal cual (blanca/negra) |
| Cabra | `oveja` con `op.sinLana` | cuerpo `0x8a6a48`/`0xe8e2d6`, cachos del `vaca` a escala .5, barba (cono 4 lados) |
| Mula | `burro` | `scale 1.15`, color `0x5a3a26`, orejas .8× |
| Cuy | `cuy` | **solo dentro del cuyero**, aparecen al estar a < 40 m; nunca fuera |

**Rebaños instanciados:** a < 150 m, hasta 6 animales completos por hacienda con IA de `FAUNA` (vel .7, `corral` = el potrero) — se ven
pastar. De 150 a 600 m: un `InstancedMesh` por especie con la geometría del animal **horneada** (fundir el grupo de `animal()` en una sola
geometría con color de vértice, como `userData.simple` de `persona`), sin patas animadas, giro lento en `instanceMatrix` cada 2 s.
Más de 600 m: nada (una vaca mide 1,5 m: a esa distancia es menos de un píxel). Tamaño del rebaño = lo que diga la economía, pero se
dibujan como máximo 12 vacas, 20 ovejas/cabras, 4 mulas por hacienda.

## 4. LOD (`THREE.LOD` por hacienda, niveles 0 / 400 / 1 200 m)
| Distancia | Qué se dibuja | △ | Draw calls |
|---|---|---|---|
| < 400 m | detalle: kit completo + mantos + cafetos/caña instanciados + animales | ≤ 3 000 + instancias | ~10 |
| 400 – 1 200 m | medio: solo cajas grandes y techos (sin postes, ventanas, mazas, cerco), mantos | ≈ 900 | ~6 |
| 1 200 m – límite | silueta: techos como 2 planos de color, tendal y mantos simplificados (1 quad por parcela) | ≈ 60 | 0 (fusionada) |
| > límite | nada | 0 | 0 |
Límite = el de `FUSIONADAS` hoy: Baja 2 600 m, Media 3 800, Alta/Ultra 6 000. Todas las siluetas van en **un único mesh global con color de
vértice** (1 draw call para todas). Haciendas en pantalla a la vez: **Baja** ≤ 2 en detalle, ≤ 4 en medio, ≤ 15 siluetas (≈ 10 k △ total);
**Ultra** ≤ 6 detalle, ≤ 12 medio, ≤ 40 siluetas (≈ 40 k △ + instancias). Construir las haciendas **después** de `fusionarEstaticos()`
(o excluirlas) para que no se fundan en sus cubos de 400 m y rompan el LOD; `matrixAutoUpdate = false` en todo.

## 5. Sin marcador: que se reconozcan desde el aire
- **No** se agregan al mapa, ni al minimapa, ni a `TERRENO_COL` (los mantos son mallas aparte: no se pintan en el mapa).
- Firma visual, siempre igual: techo de **teja** roja (los caseríos mezclan calamina gris), **tendal claro** `0xd8d2c4` de 20×12 que brilla
  al sol, **parcelas rectangulares con rayas** entre manchas de bosque, una **hilera de eucaliptos** cortavientos (6–10 árboles del sistema
  existente) a lo largo del lado alto, y humo del trapiche (1 sprite) entre 6:00 y 9:00 del juego. Desde la avioneta a 1–2 km se ve la
  silueta: techo rojo + rectángulo claro + franjas. Premio por explorar: al pasar a < 150 m la primera vez aparece «Descubriste la Hacienda …».

## 6. Pseudocódigo `construirHacienda`
```js
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const rngDe = s => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 | 0) >>> 0) / 4294967296; // mulberry, NO azar()
// h = { id, x, z, rot, semilla, nivel, edificios:['casa','troje',...], parcelas:[{tipo,u,v,w,d}] }
// mats = { adobe, cal, teja, madera, piedra, tendal, campos, silueta }  (todos de matTex: compartidos)
export function construirHacienda(h, { THREE, altura, mats }) {
  const rnd = rngDe(h.semilla), cs = Math.cos(h.rot), sn = Math.sin(h.rot);
  const aMundo = (u, v) => [h.x + u * cs + v * sn, h.z - u * sn + v * cs];
  const cubos = { detalle: {}, medio: {} }, colision = [];
  const poner = (nivel, mat, geo, u, v, y, ry = 0) => { // geo en coords locales -> mundo
    const [x, z] = aMundo(u, v); geo.rotateY(h.rot + ry).translate(x, y, z);
    (nivel === 'ambos' ? ['detalle', 'medio'] : [nivel]).forEach((n, i) => (cubos[n][mat] ??= []).push(i ? geo.clone() : geo));
  };
  const cajaUV = (w, a, d, esc = 3) => { const g = new THREE.BoxGeometry(w, a, d); /* UV en metros como cajaT */ return g; };
  const base = (u, v, w, d) => { // piso al nivel de la esquina más alta; zócalo de piedra hasta la más baja
    const ys = [[-1,-1],[1,-1],[-1,1],[1,1]].map(([a, b]) => altura(...aMundo(u + a * w / 2, v + b * d / 2)));
    const top = Math.max(...ys) + .2, bajo = Math.min(...ys) - .3;
    poner('ambos', 'piedra', cajaUV(w + .2, top - bajo, d + .2), u, v, (top + bajo) / 2); return top; };
  const techo = (u, v, w, d, y, alto, nivel = 'ambos') => { /* 2 planos teja + 2 hastiales adobe, como techo2() */ };
  const casa = (u, v) => { const y = base(u, v, 14, 9.4);
    poner('ambos', 'cal', cajaUV(14, 3.2, 7), u, v - 1.2, y + 1.6);
    techo(u, v, 14, 9.4, y + 3.2, 1.6);                                        // el alero cubre el corredor
    for (let k = 0; k < 6; k++) poner('detalle', 'madera', new THREE.CylinderGeometry(.1, .1, 3, 4, 1, true), u - 6.5 + k * 2.6, v + 3.4, y + 1.5);
    colision.push({ u, v: v - 1.2, w: 7, d: 3.5 }); };
  const tendal = (u, v) => { const y = altura(...aMundo(u, v)) + .1, g = new THREE.PlaneGeometry(20, 12).rotateX(-Math.PI / 2);
    poner('ambos', 'tendal', g, u, v, y); /* + bordillo 4 cajas 'detalle' */ };
  const HACER = { casa, tendal, troje: () => {}, trapiche: () => {}, corral: () => {}, establo: () => {}, cuyero: () => {}, queseria: () => {} };
  const SITIO = { casa: [0, 0], tendal: [0, 16], troje: [-14, 2], trapiche: [-16, -12], corral: [18, -6], establo: [17, 8], cuyero: [-9, -8], queseria: [10, -10] };
  for (const e of h.edificios) HACER[e](SITIO[e][0] + (rnd() - .5) * 2, SITIO[e][1] + (rnd() - .5) * 2);
  for (const p of h.parcelas) cubos.detalle.campos = [...(cubos.detalle.campos || []), manto(p, { THREE, altura, aMundo, rnd })]; // sec. 2
  cubos.medio.campos = cubos.detalle.campos.map(g => g.clone());
  const armar = nivel => { const g = new THREE.Group(); let tris = 0;
    for (const [k, geos] of Object.entries(cubos[nivel])) {
      const geo = mergeGeometries(geos.map(q => q.index ? q.toNonIndexed() : q)); geos.forEach(q => q.dispose());
      const m = new THREE.Mesh(geo, mats[k]); m.castShadow = k !== 'campos' && k !== 'tendal'; m.receiveShadow = true;
      m.matrixAutoUpdate = false; g.add(m); tris += geo.attributes.position.count / 3; }
    return { g, tris }; };
  const det = armar('detalle'), med = armar('medio');
  const lod = new THREE.LOD(); lod.addLevel(det.g, 0); lod.addLevel(med.g, 400); lod.addLevel(new THREE.Object3D(), 1200);
  return { lod, silueta: siluetaGeo(h, { THREE, altura, aMundo }), colision, tris: det.tris }; // silueta: se junta en el mesh global
}
```
Uso: `escena.add(r.lod)`; juntar todas las `r.silueta` en un mesh con `mats.silueta` (`vertexColors`); `COLISION.push(...)` con las cajas
pasadas a mundo; en desarrollo, `console.assert(r.tris < 3000)`. Rebaños y cafetos instanciados se crean aparte y se muestran solo a < 400 m.
