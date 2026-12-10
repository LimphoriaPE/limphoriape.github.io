# 06 · Arquitectura técnica del Tycoon (Ingeniero de gameplay)

Regla: todo lo nuevo vive en **2 módulos nuevos**; `juego.js` solo recibe ~15 líneas de enganche. Números de línea medidos en la rama `socio`
(juego.js de 3 251 líneas). Si se movieron, busca el **texto entre comillas**.

## 1. Módulos nuevos

### `mundo/tycoon.js` — lógica pura (sin Three, sin DOM, sin `azar`)
```js
export const GEN = 1;          // versión de la generación de haciendas (si cambia, ver §3)
export function crearTycoon({ altura, pendiente, aguaEn, rioCercano, enCamino, lugares, FINCA, PISTA, ITEMS, ECO }) → TY
```
- `lugares`: el mismo arreglo que recibe ECO (`ECO.lugares`: `{nombre,x,z,tipo}`, El Papayo + caseríos). `CASERIOS` trae además `r`.
- `aguaEn` = `AGUA.aguaEn` (`profundidad > 0` ⇒ agua). `rioCercano` = `(x,z,r) => RIBERAS.rioCercano(x,z,r)` (opcional).
- PRNG propio dentro del módulo: `mulberry32(0x7C0FFEE)`; **nunca** toca la `semilla` de juego.js. Mismo resultado en todos los celulares.

API que devuelve `TY`:
| Función | Recibe | Devuelve / hace |
|---|---|---|
| `aptitud(x, z)` | metros | `{ v: 0..1, alt, pend, agua, camino, zona }` — cuánto sirve el sitio (franjas y pesos los fija el doc de diseño) |
| `HACIENDAS` (getter) | — | arreglo fijo generado una vez: `{ id, nombre, x, z, y, rot, apt, ha, precio, zona, cerca }` |
| `usar(E, { fechaGuardado })` | partida | crea/valida `E.tycoon`, migra, y llama `ponerAlDia(Date.now())` |
| `paso(dt)` | s reales (pausado = no se llama) | acumula `dt/60` h de juego; cada hora: `hora()` (producción, sueldos, interés) |
| `ponerAlDia(ahoraMs)` | ms | producción offline con tope (§4); devuelve `{ horas, kg, soles }` para el aviso «Mientras no estabas…» |
| `ficha(id)` | id | datos fijos + estado del dueño (nivel, bodega, jornaleros, ingresos/h) para el panel |
| `comprar(id)` / `mejorar(id, que)` / `contratar(id, n)` | — | `{ ok, msg, costo }`; descuenta de `E.dinero` |
| `cosechar(id)` | — | pasa café de la bodega a `E.inv.cafe` (o vende vía `ECO.vender`) |
| `pedirCredito(monto)` / `pagar(monto)` | soles | `{ ok, msg }`; interés por hora de juego, tope según patrimonio |
| `rumores(pueblo)` | nombre | hasta 2 textos `«En Sapse dicen que la hacienda … se vende barata»` y marca la hacienda como conocida |
| `conocidas()` / `mias()` | — | ids para el mapa |
| `estado` (getter) | — | `E.tycoon` (para pruebas) |

Generación (`generar()`, una vez, al crear): rejilla de candidatos cada 250 m en ±5 700 m, + desplazamiento del PRNG; descarta
`aguaEn().profundidad > 0`, `pendiente > 0,45 rad`, `enCamino > .3` (encima de la vía), < 400 m de El Papayo, < `c.r+180` m de un caserío,
< 350 m de FINCA o PISTA; ordena por `aptitud` y toma 18 con separación ≥ 600 m. `id` = `'h' + col + '-' + fila` de la rejilla
(estable aunque cambie el orden). Nombre = lista fija de nombres propios + zona (`nombreZona` lógico: >2 450 m Pajonal, >1 900 Neblina, >900 Cafetales, resto Valle).
Coste: ~2 000 llamadas a `altura/pendiente` ≈ 5–10 ms, una sola vez.

### `mundo/haciendas3d.js` — gráficos (solo Three)
```js
export function crearHaciendas3d({ THREE, escena, TY, altura, marcarMascara, calidad }) → H3D
H3D.puertas            // [{ id, pos: Vector3 }] punto de interacción (portón) para cercano()
H3D.exclusiones        // rectángulos sin pasto para EXCL (enganche e)
H3D.actualizar(TY)     // tras comprar/mejorar: cambia letrero, cerco, tendal, nº de surcos
H3D.lod(camPos)        // cada 0,5 s junto al LOD existente; oculta a > 900 m (Baja: 600 m)
```
Una casona + tendal + cerco por hacienda, geometría fusionada (`mergeGeometries`) y **un `InstancedMesh` por pieza repetida**
(postes, surcos de cafeto). Presupuesto: ≤ 3 draw calls por hacienda visible, ≤ 25 en total. Al crear: `marcarMascara(x,z,w,d,rot)`
(sin pasto bajo la casona) y guarda `H3D.exclusiones = [{x,z,w,d,c,s}]` para el `EXCL` de juego.js.

## 2. Enganches exactos en `juego.js`
| # | Línea | Buscar | Qué agregar |
|---|---|---|---|
| a | 26 | `import { crearEconomia } from './mundo/economia.js';` | debajo: `import { crearTycoon } from './mundo/tycoon.js'; import { crearHaciendas3d } from './mundo/haciendas3d.js';` |
| b | 861 | `const estadoInicial = () => ({ dinero: 50,` | añadir `tycoon: null` al final del objeto (lo llena `TY.usar`) |
| c | 878 | `ECO.usar(E);` | debajo: `const TY = crearTycoon({ altura, pendiente, aguaEn: AGUA.aguaEn, rioCercano: (x,z,r) => RIBERAS.rioCercano(x,z,r), enCamino, lugares: ECO.lugares, FINCA, PISTA, ITEMS, ECO }); TY.usar(E, { fechaGuardado: GUARDADO?.fecha });` y `let H3D = null;` (todo lo que usa ya existe: altura 56, pendiente 61, enCamino 229, AGUA 424, RIBERAS 428) |
| d | 2814–2815 | `await texturasListas;` y `VEG = crearVegetacion(` | **entre** ambas: `H3D = crearHaciendas3d({ THREE, escena, TY, altura, marcarMascara, calidad: NIVEL });` (antes de VEG para que la máscara de pasto ya tenga las casonas) |
| e | 2856 | `const EXCL = [...COLISION.filter(` | línea siguiente: `EXCL.push(...H3D.exclusiones);` (H3D las junta en (d) y las entrega aquí) |
| f | 2766 | `ECO.paso(dt); caravanas(dt);` | `TY.paso(dt);` junto a `ECO.paso(dt)` — está dentro de `if (jugando && !panelAbierto() && !modoFoto)`: **se pausa solo** |
| g | 2795 | `for (const o of LEJANOS) o.visible =` (bloque de LOD cada 0,5 s) | `H3D?.lod(cp2);` |
| h | 2136 | `for (const m of MERCADOS) {` en `cercano()` | debajo: `for (const h of H3D?.puertas || []) { const d = Math.hypot(h.pos.x - J.pos.x, h.pos.z - J.pos.z); if (d < bd) { bd = d; best = { tipo: 'hacienda', h }; } }` (queda antes de `if (best) return best;`) |
| i | 2152 | `if (c.tipo === 'mercado') return abrirMercado(c.m);` en `conversar()` | `if (c.tipo === 'hacienda') return abrir('#hacienda', () => pintarHacienda(c.h.id));` |
| j | 2567–2568 | `c?.tipo === 'mercado' ? 'Me` | botón táctil «Hacienda» y aviso `E · ver la hacienda ${nombre}` |
| k | 2218 | `$('#m-noticias').innerHTML = S.noticias.slice(0, 4)` en `pintarMercado` | `const rum = TY.rumores(nom); … [...rum.map(t => ({ txt: t })), ...S.noticias].slice(0, 4)` y `hidden = !(S.noticias.length + rum.length)` → sale en «Lo que se cuenta en los caminos» (index.html:105) |
| l | 2291–2292 | `for (const c of CASERIOS) pto(` … `MP?.mapa(pto);` en `dibujarMapa` | antes de `MP?.mapa`: `if (!zoom) for (const id of TY.conocidas()) { const h = TY.ficha(id); pto(h.x, h.z, h.mia ? '#ffd166' : '#b98a5a', 4, h.nombre); }` (en el minimapa, solo las propias, r 2,5) |
| m | 2297 | `function pintarMapaGrande()` | nueva `<section><h3>Tus haciendas</h3>` en `#mapa-eco` con producción/h y deuda |
| n | 2811 | `document.addEventListener('visibilitychange', () => { if (document.hidden) guardarAhora(); });` | rama `else TY.ponerAlDia(Date.now())` + aviso si `horas > 0` |
| o | 3204 | `Object.assign(E, estadoInicial(), { mundo: 4 }); ECO.usar(E);` en `nuevaPartida` | `TY.usar(E, {}); H3D?.actualizar(TY);` |
| p | 3251 | `window.__juego = {` | añadir `TY, get H3D() { return H3D; }, pintarHacienda` |

Panel nuevo en `index.html` junto a `#mercado` (línea 97): `<aside id="hacienda" class="panel" hidden role="dialog">` con `data-cerrar`.
Al ser `.panel`, `panelAbierto()` (2262) ya pausa el juego y `cerrarPaneles()` (2264) lo cierra. `pintarHacienda` y su `click` delegado
van en juego.js justo después del bloque de `#mercado` (≈ línea 2250), con el mismo patrón `listo = m => { actualizarHUD(); guardar(); pintarHacienda(id, m); }`.

## 3. Guardado: `E.tycoon`
```js
E.tycoon = { v: 1, gen: 1, ultimo: 1765400000000,      // ms reales de la última vez que se simuló
  mias: { 'h12-31': { desde: 340, nivel: 1, jornaleros: 4, bodega: 120.5, mejoras: { tendal: 1, despulpadora: 0 }, ganado: 860 } },
  conocidas: ['h12-31', 'h3-40'], credito: { deuda: 0, tasaH: 0.0015, tomado: 0 }, rumores: [{ t: 355, txt: '…' }], stats: { cosechadoKg: 0 } }
```
- Se guarda dentro de la partida que ya escribe `core/guardado.js` (`guardar()` línea 866); **no** hace falta subir `FORMATO`.
  `limpiarPartida()` conserva campos desconocidos (`{...base, ...p}`), así que una partida vieja llega con `tycoon: null` y `TY.usar` crea `nuevo()`.
- `usar()` valida igual que `ECO.usar`: números con `isFinite`, `mias` solo con ids que existen en `HACIENDAS`, arreglos recortados.
- Migración interna: `while (s.v < V) s = MIG[s.v](s)`. Si cambia `GEN` y un id ya no existe: se **devuelve** su precio a `E.dinero` y se avisa.
- Tamaño: ~120 B por hacienda propia, 18 máx. ⇒ < 3 KB; `rumores` máx. 8, `conocidas` máx. 18. Tope duro 8 KB (si se pasa, se recortan rumores).

## 4. Producción offline
```
ahora = Date.now(); base = s.ultimo || fechaGuardado || ahora
minReales = clamp((ahora - base) / 60000, 0, 240)        // 1 min real = 1 h de juego; tope 4 h reales = 10 días de juego
si ahora < base (reloj cambiado) ⇒ 0 y s.ultimo = ahora
horasOff = floor(minReales * 0.5)                         // offline rinde la mitad
for (k < horasOff) hora({ offline: true })                // máx. 120 iteraciones, < 1 ms; la bodega topa lo acumulado
s.ultimo = ahora
```
- `paso(dt)` escribe `s.ultimo = Date.now()` en cada hora simulada, así la pausa por panel no se cuenta dos veces.
- `hora({offline:true})` no mueve `ECO` (los pueblos no avanzan offline: hoy tampoco lo hacen) ni `E.hora`; solo bodega, sueldos e interés.
- Se llama al cargar (`usar`) y al volver a la app (enganche n). El aviso se muestra en `empezar()` si `horas > 0`.

## 5. Multijugador
Cada jugador tiene **su propia partida**: las haciendas (mismo lugar para todos por la semilla propia) se compran por separado.
Por eso no hay conflicto de dueño y **conviene dejar la red para fase 2**. Si se quiere el aviso ya, es aditivo y seguro:
- Mensaje: `{ t: 'ty', h: 'h12-31', ev: 'compra' }` (≤ 40 B). Los clientes viejos lo ignoran: `mensajeDeInvitado` (multiplayer.js:116–130) y
  `mensajeDeAnfitrion` (161–166) son cadenas `if/else if` sin `else` final.
- Anfitrión: en `mensajeDeInvitado` añadir `else if (d.t === 'ty') { if (!j || !/^h\d+-\d+$/.test(d.h)) return; juego.alTycoon?.(j.nombre, d.h, d.ev); reenviar({ t: 'ty', id, h: d.h, ev: d.ev }, id); }`.
- Invitado: en `mensajeDeAnfitrion` `else if (d.t === 'ty') { const j = jugadores.get(d.id); if (j) juego.alTycoon?.(j.nombre, d.h, d.ev); }`.
- Envío: nueva función `anunciar(h, ev)` (como `enviarChat`, línea 352) y exponerla en el `return` de la línea 523. El nombre se toma
  del mapa `jugadores`, nunca del mensaje. Máx. 1 anuncio cada 5 s.
- juego.js (3248): pasar `alTycoon: (n, h) => toast('Hacienda comprada', `${n} compró ${TY.ficha(h)?.nombre}`)` a `iniciarMultijugador`.

## 6. `sw.js`
- `const VERSION = 'limphoria-v27'` → **`'limphoria-v28'`** (o la siguiente libre al publicar).
- En `ARCHIVOS`, después de `'mundo/economia.js',`: `'mundo/tycoon.js', 'mundo/haciendas3d.js',` (y texturas nuevas si las hay).
  Si falta uno, `c.addAll` falla y la app no se instala offline. Anotar la versión en `juego/README.md`.

## 7. Riesgos y cómo evitarlos
| Riesgo | Medida |
|---|---|
| Mover el mundo | Prohibido `azar()` en ambos módulos; PRNG propio. En (d) no tocar `semilla`. Prueba: posiciones de `CASAS[0..5]` iguales antes/después |
| Orden de carga (top-level await) | juego.js hace `await` en 41, 45, 65, 2814, 3185, 3191. Lógica en (c) **antes** de 2814 (sin Three); gráficos después de `await texturasListas`. Todo lo que use `H3D` antes de (d) con `H3D?.` (declararlo `let H3D = null` en (c)) |
| Rendimiento celular | Generación 1 vez (< 10 ms); `paso` O(haciendas propias) por hora, no por cuadro; 3D instanciado, LOD 600–900 m, sin sombras en Baja |
| Pausa | `TY.paso` solo dentro del `if` de 2763; el panel `#hacienda` es `.panel` ⇒ pausa; offline usa `Date.now()`, no `dt` |
| Inflación | Bodega con tope, offline al 50 % y 4 h reales máx.; vender cosecha vía `ECO.vender` baja el precio del pueblo (la economía se autorregula) |
| Partidas viejas / dañadas | `usar()` tolera `null`, ids inexistentes y números raros; nunca lanza excepción (try/catch y `nuevo()`) |
| Choque con vegetación y casas | Exclusión de pueblo/caseríos/finca/pista + `marcarMascara` + `EXCL`; sin colisión con `COLISION` existente (comprobar `enCaja`) |
| Multijugador | Aditivo, validado, opcional (fase 2) |
