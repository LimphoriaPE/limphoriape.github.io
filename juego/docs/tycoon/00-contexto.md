# Contexto común del equipo Tycoon (léelo primero)

Juego: «Limphoria: Vuelo de Origen», https://limphoriape.github.io/juego/ — Three.js 0.160 en módulos, sin compilar.
Repositorio: /home/user/limphoriape.github.io (rama `socio`). Carpeta del juego: `juego/`.
Todo texto visible para el jugador va en **español**. El dueño no es programador.

## Regla cero
No romper lo que funciona: vuelo, pueblos, economía entre pueblos (`mundo/economia.js`), nado y pesca, multijugador por salas (`multiplayer.js`, PeerJS),
PWA/offline (`sw.js`), guardado (`core/guardado.js`, localStorage). Lo nuevo se integra encima, en **módulos nuevos** y tocando lo mínimo de `juego.js`.

## Terreno REAL (importante para el diseño)
- `juego/terreno/heightmap.json` + `heightmap.png`: 257 × 257 celdas, 46,875 m por celda, cuadrado de **12 × 12 km** centrado en -5.22744, -79.64509.
- Altura en metros = (R*256 + G) / 10; canal B = acumulación de río (0–255). Coordenadas del juego: x y z en metros, (0,0) = centro, de -6000 a +6000.
- Rango real del recorte: **315 m a 2 772 m**. No hay terreno sobre 3 000 m en este recorte: la «jalca» del juego debe ser
  la franja más alta que sí existe (≈ 2 400–2 772 m, ya se llama «Pajonal de las cumbres» en el juego). El valle bajo (315–900 m) es seco/cálido.
- Ya existen funciones en `juego.js`: `altura(x,z)`, `pendiente(x,z)` (radianes), ríos `RIOS`, lagunas `LAGUNAS`, `AGUA.aguaEn(x,z)`, `enCamino(x,z)`.
- Nombres de zonas ya usados en el juego: >2 450 m «Pajonal de las cumbres», >1 900 m «Bosque de neblina», >900 m «Cafetales de Lalaquiz», abajo «Valle del río».

## Pueblos y caseríos (x, z en metros) — radio de exclusión obligatorio
Pueblo principal El Papayo (-516, -2531), la pista (-141, -2813) y la Finca Limphoria del jugador junto a la pista.
Caseríos: Tunal (-3867,-1317), La Laguna (-189,-3368), Los Ranchos (1,0), San Martín de Pajonal (-3265,4960), Papayal Bajo (120,650),
Sapse (1247,-2083), Chacchacal (3948,-2051), Shuturume (1164,-4888), La Santísima Cruz (-1118,-5582), Maray (-4246,-4532),
Maray Chico (-4764,-4197), San Juan de los Guayaquiles (-5446,853). Caminos de OSM en `terreno/caminos.json`.

## Economía que ya existe (`mundo/economia.js`)
- Productos (ITEMS, precio base en soles): café 22/kg, queso fresco 8, queso mantecoso 12, quesillo 6, pan 3, bizcocho 4, gaseosa 3, velas 2,
  arroz 4/kg, plátano 2/mano, naranjas 4/docena, chirimoya 4, panela 5/atado, rompope 15.
- Cada pueblo produce y necesita cosas; el precio sube con la escasez y baja con la abundancia (stock vs. existencias normales).
  Arrieros (burros, 2,6 m/s, 4 S/ por km), camiones y tráileres mueven mercancía; el jugador compra, vende y hace fletes.
- API: `ECO.cotizar(pueblo, id, q, 'compra'|'venta')`, `ECO.vender(...)`, `ECO.comprar(...)`, `ECO.paso(dt)`, `ECO.estado`, `ECO.ficha(nombre)`.
- El jugador empieza con S/ 50. Hoy gana en el orden de decenas a pocos cientos de soles por hora de juego comerciando.

## Tiempo, guardado y semilla
- 1 hora del juego = 1 minuto real; 1 día = 24 min. Con un panel abierto el juego se pausa.
- Estado guardado `E` (localStorage). Campos nuevos se agregan a `estadoInicial()`; las partidas viejas los reciben solas.
- El mundo se genera con la semilla `azar()` en orden. **Código nuevo que construye cosas al cargar NO debe usar `azar()`**: usa su propia semilla fija
  (así todos los jugadores de una sala ven el mismo mundo).
- Celular primero (juego en horizontal). Botones ≥ 44 px. Paneles `.panel` (aside) que pausan el juego. Calidad Baja/Media/Alta/Ultra.

## Entrega
Cada especialista escribe UN documento corto (máx. ~150 líneas, Markdown, en español) en `juego/docs/tycoon/`, concreto y accionable:
números, fórmulas, tablas, nombres. Nada de relleno. No toques código del juego.
