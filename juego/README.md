# Limphoria: Vuelo de Origen

Juego 3D para navegador (PC y celular) sobre el relieve real de Lalaquiz, Huancabamba, Piura.
Se juega en https://limphoriape.github.io/juego/

## Carpetas

| Carpeta o archivo | Qué es |
|---|---|
| `index.html`, `juego.css`, `interfaz.css` | La página del juego y su apariencia (`juego.css`: distribución; `interfaz.css`: colores, formas y letra) |
| `juego.js` | El juego principal: mundo, jugador, avioneta, vehículos, pueblos, tiendas, mapa y HUD |
| `core/` | Arranque de la app (instalar, actualizar), calidad gráfica y guardado de la partida |
| `graficos/` | Cielo, nubes, nieve, terreno y su relieve, mapeo tonal, materiales PBR, partículas, desenfoque y formas procedurales |
| `mundo/` | El duende (protagonista), agua, biomas, caminos, vegetación, motos, camioneta, física de objetos y la economía de los pueblos |
| `fauna/` | Peces y Socio, el tigrecito |
| `multiplayer.js` | Jugar con amigos (salas por link) |
| `terreno/` | Relieve real y caminos de Lalaquiz |
| `texturas/`, `sonidos/`, `iconos/`, `img/` | Gráficos, sonidos, íconos de la app y logos |
| `lib/` | Three.js, PeerJS y Jolt Physics guardados aquí para que funcione sin internet |
| `sw.js`, `manifest.webmanifest` | Funcionamiento sin conexión e instalación en el celular |
| `herramientas/` | Scripts para regenerar el terreno, los íconos y las texturas |
| `docs/` | Mediciones de rendimiento y capturas |

## Qué hay
- **Terreno real** de 12 × 12 km centrado en -5.22744, -79.64509, a partir de los AWS Terrain Tiles (Terrarium, zoom 13, ~19 m por píxel).
  Altitudes de 315 m a 2 772 m. Los ríos se calculan con acumulación de flujo (Overpass/OSM no respondió desde el servidor de trabajo).
- **Pisos ecológicos por altitud**: valle cálido con plátanos, cafetales con árboles de sombra y eucaliptos, bosque de neblina, pajonal en las cumbres.
- **Pista de tierra** y **pueblo (Tunal)** colocados donde el relieve es más llano, cerca del agua y entre 1 100 y 1 700 m.
- **Avioneta** roja de ala baja (franjas claras, LIMPHORIA en los costados, cabina con piloto, ruedas fijas y rueda de cola) y física arcade: Shift o ↑ acelera, nivelado automático de alas y nariz, límites de alabeo y cabeceo, aterrizaje y choque.
- **A pie**: caminar, correr (con aliento), saltar, agacharse, 1ª/3ª persona, subir a la cumbre (cruz y logro).
- **Comercio**: 6 tiendas (quesería, panadería, cafetería Limphoria, bodega, frutas, panela), NPC que comercian en la calle, trueque, regateo, reputación y precios de mercado por la mañana.
- **Mundo vivo**: 14 NPC con sombrero y poncho o pollera, vacas, burros, perros, gallinas, gavilanes; día y noche (1 día = 24 min), mar de nubes al amanecer, nubes en las cumbres.
- **Celular**: joystick, botones táctiles, acelerador deslizable, aviso de girar el teléfono y calidad automática. Se puede instalar como app (PWA).
- Guardado automático en el navegador.

## Regenerar el terreno
`python3 herramientas/build_terrain.py <carpeta_con_tiles> terreno` (tiles z13 x 2282–2284, y 4213–4216).

## Calidad
- Terreno remuestreado (bicúbico) a 513 × 513 con microrelieve, textura de detalle procedural, rocas en las pendientes y ríos con brillo animado.
- Árboles por capas, helechos arborescentes, cafetos con cerezas rojas, amarillas y verdes, plátanos con hojas curvas, pasto y flores cerca del pueblo.
- Casas de adobe y cal con techos a dos aguas de calamina o teja, ventanas y puertas de madera; plaza empedrada.

## Texturas e imágenes (carpeta `texturas/`)
- Fotos de materiales **CC0 de Poly Haven** (polyhaven.com), reducidas a 512 px: pasto (leafy_grass), pasto aéreo (aerial_grass_rock), roca (mossy_rock), tierra (dirt_floor), camino (grass_path_2), cortezas (bark_brown_02, eucalyptus_bark), adobe (rough_plaster_brick), cal (white_plaster_rough_01), teja (clay_roof_tiles_02), empedrado (cobblestone_floor_08), deck (wood_floor_deck), tablas (brown_planks_05), piedra (stacked_stone_wall) y mármol (marble_01).
- Hojas y frutos dibujados para el juego (WebP con transparencia): follaje, eucalipto, mango, naranjo, rama de café con cerezas, hoja de plátano, helecho y matas de pasto con flores.

## Mundo
- **Finca Limphoria** junto a la cabecera de la pista (donde empieza la avioneta): casa moderna de dos pisos con muros de vidrio, piscina infinita, terraza de madera, pérgola, tumbonas, faroles que se encienden de noche y letrero de piedra.
- **Siembras**: tres cafetales en surcos con guabas de sombra, un platanal y huertos de naranjos y mangos.
- **Flora de montaña**: miles de árboles de copa frondosa, eucaliptos, helechos arborescentes, arbustos, cafetos, plátanos, naranjos y mangos según la altitud.
- **Filtro cinematográfico** (tipo shader): resplandor (bloom), gradación de color cálida, destello del sol y viñeta.

## Versión 3: rendimiento, bosque hasta el horizonte y agua nadable
- **Calidad por niveles** (`core/calidad.js`): Baja, Media, Alta y Ultra. Se elige sola (GPU, memoria, núcleos y una prueba de 3 s en la pantalla de inicio) y se cambia en **Ajustes** (botón en el inicio y en el HUD) o con `?calidad=baja|media|alta|ultra`.
  Cada nivel fija resolución máxima, resolución dinámica (60–100 % para sostener 33 ms o 16,6 ms por cuadro), tope de FPS (30 / 30–60 / 60 / libre), sombras (discos de contacto en Baja, mapa de 1024 o 2048 en el resto), agua, nubes y post: FXAA (Baja), SMAA y bloom (Media+), oclusión ambiental N8AO (Alta y Ultra, se descarga solo si se usa) y rayos de sol (Ultra). Todos los niveles llevan nitidez.
- **Vegetación por distancia** (`mundo/vegetacion.js`, `mundo/bioma.js`, `mundo/vegetacion.worker.js`): las posiciones salen de un hash por celda de 250 m (iguales en cada visita), un Web Worker arma las listas sin trabar el juego.
  Cerca, plantas de pocas tarjetas cruzadas; a media distancia, impostores horneados de cada especie; lejos, una capa de copas que cubre las laderas boscosas hasta la niebla. Todos los cambios de nivel se funden con tramado (dither), sin saltos.
- **Pasto en la GPU**: tres anillos de matas cuya altura sale del relieve en el shader; el borde ralea y se funde con el color del suelo, así no se ve un círculo. No crece bajo el agua ni en pendientes fuertes.
- **Agua nadable** (`mundo/agua.js`): ríos con cauce y tres lagunas (Laguna de la Finca, La Laguna a 2 077 m, Poza del río). Se vadea, se nada (la corriente arrastra) y se bucea: **C o Ctrl** baja, **Espacio** sube y bajo el agua se nada hacia donde mira la cámara. Hay **40 s de aire**; si se acaba, fundido y reapareces en la orilla. Bajo el agua: niebla verde azulada, partículas, burbujas, sonido apagado (paso bajo ~800 Hz) y luz del cielo desde abajo. En el celular, «Saltar» y «Agachar» pasan a «Subir» y «Bucear».
- **Peces** (`fauna/peces.js`): truchas en aguas frías de altura, bagres de torrente pegados al fondo, cardúmenes de pozas y renacuajos en las orillas. Nadan en grupo, contra la corriente, huyen si te acercas rápido y se acercan si te quedas quieto. Solo se simulan cerca.
- **Pueblo y finca fundidos**: las piezas estáticas se juntan por material y zona (de ~700 mallas a unas decenas de llamadas de dibujo); la gente y los animales dejan de animarse a más de 60 m y no se dibujan a más de 150 m; los letreros se ocultan a más de 350 m.
- **Humo** de los fogones del pueblo y niebla por altura en valles.
- Mediciones de rendimiento: `docs/PERF_BASE.md` (con capturas en `docs/capturas/`).

## Versión 3.1: caseríos reales, controles y clima
- **Caseríos reales**: 12 caseríos cercanos tomados de OpenStreetMap (los mismos datos que muestran los mapas): Tunal, La Laguna, Los Ranchos, San Martín de Pajonal, Papayal Bajo, Sapse, Chacchacal, Shuturume, La Santísima Cruz, Maray, Maray Chico y San Juan de los Guayaquiles, en su posición real respecto a la finca. El pueblo principal se llama **El Papayo**, como el caserío real en ese punto.
- **De noche** las ventanas de todas las casas se encienden y cada poste y casa se ve como una luz cálida, también desde la avioneta.
- **Botones redondos** con degradado y brillo, al estilo de los juegos de mundo abierto, en celular; en PC hay teclas guía redondeadas abajo a la izquierda.
- **Controles sencillos**: una sola tecla de acción (E / botón grande) para subir a la avioneta, montar el burro, hablar y bajar. En la avioneta: W/S sube y baja, A/D gira, Shift o el botón de turbo acelera; el motor se maneja solo.
- **Nadar y bucear**: Espacio sube y C bucea; la barra de aire avisa antes de ahogarse.
- **Clima**: despejado, nublado, llovizna, lluvia y neblina, con cambios cada pocos minutos.
- **Burro** junto a la finca para montar.
- Tocar el minimapa abre el mapa grande.

## Versión 3.2: inicio limpio y avioneta realista
- La pantalla de inicio solo muestra la marca Limphoria (taza y letras, como la portada de la web) con **Jugar** y **Ajustes**.
- **Avioneta realista** (por defecto): el motor lo manejas tú con una palanca a la derecha (en PC: Shift sube, Ctrl baja). Hay que coger unos 100 km/h y levantar la nariz para despegar; las alas no se nivelan solas tan rápido; en virajes cerrados se pierde altura; botón de **Frenos** (B o Espacio en PC); timón con Q/E. El modo **Sencillo** sigue disponible en Ajustes.
- **Inclinar el celular** (Ajustes → Controles en el celular): girar el teléfono como un volante gira la avioneta e inclinarlo hacia ti sube la nariz. El botón **Centrar** guarda tu posición cómoda. En iPhone el teléfono pide permiso la primera vez.
- Opción para **invertir subir/bajar**, como en un avión real.

## Versión 3.3: cumbre de las nubes y ríos limpios
- **La finca Limphoria está en una cumbre** (≈2 300 m), en el sitio alto más parejo del territorio, con una meseta para la casa y las siembras y un anillo de nubes que abraza la montaña. Se puede aterrizar en la meseta (encargo «Vuela a tu finca en la cumbre de las nubes»).
- **Ríos limpios**: donde corre el agua no crece nada; en las orillas y cauces secos solo helechos y matorral de río, y hay **garzas** en las orillas.
- **Nubes más grandes y densas**, en racimos a la altura de la cumbre, que **viajan despacio con el viento** (unos 4 m/s, con el rumbo girando poco a poco) y crecen y se deshacen lentamente. El mar de nubes de los valles ya no desaparece del todo de día.
- Se quitaron los letreros con los nombres de los caseríos.

## Versión 3.4: sin pista, partida en la montaña
- Se eliminó la pista de aterrizaje de El Papayo (franja, marcas y mangas de viento) y el camino hacia ella.
- Empiezas **a pie en un claro natural de una zona montañosa** (≈1 630 m), con la avioneta esperando a tu lado; el claro se elige solo como el sitio de montaña más parejo, lejos de la finca y del pueblo.
- Puedes aterrizar en cualquier terreno parejo; el encargo ahora es «Aterriza junto al pueblo de El Papayo».
- El mapa ya no muestra la finca ni la pista; los caseríos conservan sus nombres reales.

## Versión 3.5: ríos con cauce y motor real
- **Ríos trazados**: cada río se traza aguas abajo sobre la red de drenaje real (D8), se suaviza y se remuestrea cada 8 m. El agua **siempre baja**, el ancho (3 a 28 m) y la hondura (0,5 a 2,8 m) crecen con el caudal, los afluentes terminan exactamente en el río que los recibe, y donde hay pendiente aparecen **rápidos con agua blanca**. El lecho se talla en el relieve (canto rodado y arena) y las orillas suben suaves hasta el valle. La superficie es una cinta continua por río, con la corriente moviéndose en el sentido del agua.
- **Motor real**: grabación de un motor de pistones de avioneta Cessna, en bucle; las revoluciones suben y bajan con la palanca (con la inercia de la hélice). Crédito: «Musée défense aérienne - Cessna Crane piston engine», Cantons-de-l'Est, CC BY-SA 4.0, Wikimedia Commons (recortado y en bucle).

## Versión 3.6: caminos reales, casas habitables, vacas y cerdos
- **Caminos reales**: 137 km de caminos y trochas tomados de OpenStreetMap (los mismos que muestra el mapa), con su ancho según el tipo, bordes suaves y **42 puentes** de madera donde cruzan ríos y quebradas. No crecen árboles ni pasto sobre ellos y se dibujan en el mapa.
- **Casas habitables**: se puede entrar a las 138 casas del pueblo y los caseríos. Por dentro: cama, mesa con bancas, fogón, repisa con tinajas, sacos de café, cuadro y cruz; luz cálida al entrar y la cámara no atraviesa las paredes.
- **Animales**: potreros cercados con vacas, chiqueros junto a las casas con cerdos, gallinas sueltas; caminan, pastan y suenan con grabaciones reales.
- **Menos congelamientos**: los shaders se compilan antes de jugar y, si el teléfono pierde la memoria gráfica, la partida se guarda y se recarga sola.
- Créditos: caminos © colaboradores de OpenStreetMap (ODbL). Mugidos y gruñidos: grabaciones de la granja Mudchute por Secretlondon, CC BY-SA 3.0, Wikimedia Commons.

## Versión 3.7: la finca, la pista y las motos

- **Avioneta indestructible**: ya no se daña. Si chocas o aterrizas brusco (picada, cerro, a mucha velocidad) rebota, pierde velocidad y se endereza; puedes volver a despegar desde donde quedaste y seguir explorando.

- **Ford Raptor**: camioneta 4×4 negra con luces ámbar sobre la parrilla, letras FORD y calaveras en «C». Está en la finca; se maneja con E (W/S/A/D, Shift turbo, joystick en el celular). Con V (o el ojo) vas sentado al volante y ves el interior: tablero con velocímetro, timón que gira, asientos y pilares. Cruza ríos de hasta un metro.
- **Garaje**: ahora también trae la Ford Raptor y la avioneta (te pone en la pista listo para volar).
- **Motos** con el estilo de las fotos: la roja toda roja con chasis de aluminio y horquilla dorada; la YZ 125 toda azul con aros azules.
- **Finca Limphoria** donde empiezas: casona rústica grande con corredor de pilares, sala con chimenea, cocina y dormitorio; **establo** con caballos y una vaca al que se puede entrar; **piscina** en terraza de piedra donde se puede nadar; palmeras, senderos empedrados, portada de troncos y un anillo de árboles alrededor.
- **Pista de aterrizaje** de tierra y pasto cortado, del ancho justo para la avioneta, con muros de árboles a los lados y manga de viento.
- **Caminos libres**: nada estorba en los caminos (tiendas, postes, casas, potreros); **cercas** de alambre de púas o de palos a tramos al borde de los caminos.
- **Motos**: Kayo K2 Pro (4 tiempos) y Yamaha YZ 125 (2 tiempos) en la finca, en el pueblo y en algunos caseríos. Se suben con E (o «Montar»): W o joystick arriba acelera, S/Espacio o joystick abajo frena, A/D gira, Shift o «Turbo» corre (con caballito). Más rápido en los caminos que en el monte, saltan en las lomas, no entran al agua honda y el sonido del motor (sintetizado) cambia de marcha.
- **Garaje** (botón de la moto arriba, o tecla G): saca tu Kayo K2 Pro o tu YZ 125 al lado tuyo donde estés y te sube directo.
- **Socio, el tigrecito**: la mascota de la finca, un cachorro que nunca crece. Pasea por el patio de la casona, te sigue si estás cerca (hasta corre detrás de la moto), se sienta a tu lado y, si lo acaricias con E, ronronea y se revuelca.
- **Tormenta eléctrica**: nuevo clima con lluvia fuerte, cielo más oscuro, relámpagos que iluminan todo, rayos quebrados en el horizonte y truenos (sintetizados) que llegan con retraso según la distancia.
- Arriba ya no se muestra el nombre de la zona ni del clima; se quitó el botón de mapa (el mapa se abre tocando el minimapa o con la tecla M).

## Versión 4.0: app instalable, sin conexión y con guardado

- **Instalable**: `manifest.webmanifest` (nombre «Limphoria: Vuelo de Origen», pantalla completa, horizontal) e íconos en `iconos/` hechos con la taza de Limphoria (`../cerebro/marca/iconos.py` los regenera desde `../cerebro/marca/taza.svg`). Botón **Instalar juego** en Android/PC; en iPhone explica «Toca Compartir → Agregar a inicio».
- **Sin conexión**: `sw.js` guarda todo el juego en la caché `limphoria-v1`, incluidas las librerías (ahora copiadas en `lib/`, ver `lib/LEEME.md`) y las fuentes. Texturas, sonidos y relieve: primero la caché y se actualizan en segundo plano.
- **Actualizar**: al publicar cambios hay que subir `VERSION` en `sw.js` (`limphoria-v2`…). El jugador ve «Hay una actualización — Toca para recargar»; antes de recargar se guarda la partida. Si agregas archivos nuevos, súmalos a `ARCHIVOS` en `sw.js`.
- **Guardado** (`core/guardado.js`): posición, plata, alforja, encargos, lugar, nombre y ajustes, con número de formato y migraciones (las partidas de versiones anteriores se convierten solas). Autoguardado cada 30 s y al minimizar o cerrar. Al abrir: **Continuar partida** o **Nueva partida** (con confirmación). Tu nombre se cambia en Ajustes.

## Versión 4.1: jugar con amigos

- **Salas por link**: «Jugar con amigos» crea una sala de 2 a 4 jugadores con un código corto (la dirección pasa a `?sala=K7P2Q`), con botones **Copiar link** y **Compartir por WhatsApp**. Quien abre el link entra directo y aparece junto al anfitrión.
- Se ven los demás (a pie, en avioneta o nadando) con un modelo simple y su nombre encima, también en el minimapa; chat corto (100 caracteres, tecla T en PC) y avisos «X se unió» / «X salió». Si el anfitrión se va: «El anfitrión cerró la sala» y opción de crear otra.
- Todo el código de red está en `multiplayer.js` (PeerJS/WebRTC desde unpkg, sin servidor propio). PeerJS no se guarda en la caché: sin internet el botón dice «Necesitas conexión para jugar con amigos» y el juego funciona solo como siempre. Cada jugador guarda su progreso en su propio celular.

## Versión 4.2: economía de los pueblos y transporte

- **Cada pueblo tiene su economía** (`mundo/economia.js`): produce unas cosas (Los Ranchos café y naranjas, La Laguna quesos, Tunal panela y plátano…), consume y necesita otras. Los precios suben cuando algo escasea y bajan cuando sobra. Cada pueblo acumula riqueza y pasa de *Humilde* a *En crecimiento*, *Próspero* y *Rico*.
- **Comercio entre pueblos**: caravanas de arrieros con burros cargados salen a vender lo que sobra adonde se paga mejor; se ven caminando cerca y como puntos marrones en el mapa. Al llegar, el pueblo que vende gana y el que compra se abastece.
- **Mercado en cada caserío** (puesto con toldo junto a la plaza): compra barato donde se produce y vende caro donde escasea. Lo que puedes cargar depende de cómo viajas: 25 kg a pie, 45 con tu moto, 70 con un burro, 250 con la avioneta y 700 con la camioneta (estacionada cerca del mercado). Se anotan los precios que viste en cada pueblo y te sugiere dónde pagaban más.
- **Fletes**: los pueblos buscan quién les lleve carga a otro pueblo por un pago y con plazo (en horas del juego; tarde pagan la mitad). El pueblo de destino brilla en dorado en el mapa. Dos encargos nuevos: entregar un flete a tiempo y ganar S/ 50 comerciando.
- El mapa grande muestra la riqueza de cada pueblo y lo que se cuenta en los caminos. Todo se guarda en la partida (`E.eco`). Los puestos usan su propia semilla: el resto del mundo queda igual.

## Versión 4.3: carreteras con vida

- **Gente caminando** por el borde de los caminos (8 a 18 según la calidad), con nombre propio. Si te acercas se detienen y puedes **hablarles** («Usar»): cuentan chismes del comercio («en tal pueblo anda escaso el arroz», «ahorita pasó un tráiler…»).
- **Camiones de carga y tráileres** suben y bajan por las carreteras de la montaña, por su carril derecho, frenan en las cuestas y si te pones delante; no te atraviesan. Llevan la carga de verdad de la economía: los pueblos grandes despachan camiones (900 kg) y tráileres (2400 kg) que se ven con su letrero de carga y como puntos celestes en el mapa.
- Solo existen cerca de ti (aparecen y desaparecen a lo lejos) para no cansar el celular. Usan su propia semilla: el mundo queda igual.

## Versión 4.4: gente con su vestimenta y animales de la tierra

- **Personas con proporciones reales** (1,55 a 1,70 m) y formas redondeadas en vez de cajas. Visten como en la sierra de Huancabamba: los hombres con **poncho de lana con listas de colores** y **sombrero de paja de ala ancha**; las mujeres con **pollera con cintas y grecas**, **manta (lliclla) con rombos** prendida con tupu, blusa de color, sombrero de copa alta y **dos trenzas**. Algunos llevan costal de café, alforja tejida o q'epi a la espalda. Los tejidos se dibujan en el mismo juego (no son imágenes descargadas).
- El protagonista ahora lleva **chullo tejido** con orejeras y pompón, bufanda dorada y bolsa de café cruzada.
- **Animales rehechos** con cuerpo, cuello, cabeza y patas redondeadas y tamaños reales: vaca criolla con cachos, caballo, burro con alforja tejida, chancho, perro, gallina y garza. Al pastar bajan el cuello.
- **Animales nuevos de la zona**: rebaños de **ovejas con su pastora** en las lomas de los caseríos y **cuyes** en el patio de algunas casas. En el monte, lejos de los pueblos, aparecen **venado de cola blanca**, **zorro andino**, **oso de anteojos** (desde 1300 m) y **tapir de montaña** (desde 1700 m); se escapan si te acercas y la primera vez que ves cada uno ganas un logro con un dato del animal. En el cielo planean **cóndores** (negros con collar blanco) y gavilanes.
- Todo usa semillas propias: casas, árboles y caminos quedan en el mismo lugar. Los animales chicos solo se dibujan de cerca para no cansar el celular.

## Versión 4.5: el protagonista es un duende verde del monte

- El protagonista es ahora un **duende del monte de pelaje verde** (diseño propio de Limphoria): cara, manos, piernas y pelo verdes, ojos grandes con brillo, cejas traviesas, sonrisa ancha y orejas puntiagudas. Sigue con su chullo rojo, poncho verde con listas doradas, bufanda dorada y bolsa de café.
- **Su entorno**: chispitas verdes que flotan a su alrededor (una sola llamada de dibujo).
- **Se le ve la cara**: si te quedas quieto un momento, voltea hacia la cámara; al caminar vuelve a mirar hacia adelante.

## Versión 4.6: pantalla más limpia

- **En PC no hay botones en pantalla**: los íconos de vehículos y ajustes se esconden (G abre vehículos, **Esc** abre ajustes). La ayuda de teclas se ve los primeros 12 segundos y luego se esconde; **H** la muestra u oculta. El mapa queda igual.
- **En el celular los botones son más chicos** (joystick 120 px, botones 50 px, «Usar» 68 px, los pequeños 44 px, que es el mínimo cómodo para el dedo) y dejan ver más del juego. El mapa queda igual.

## Versión 4.7: casona nueva de dos pisos

- **La casona de la finca cambió**: ahora es una casa estilo hacienda de dos pisos, con paredes claras, base de piedra, techo rojo a cuatro aguas, un mirador arriba y balcones de madera con baranda oscura alrededor del frente y los costados. Abajo, un corredor de piedra con pilares.
- **Todo amoblado**:
  - Primer piso: cocina con refrigeradora, cocina, lavadero y cafetera, y comedor para seis. Sala con chimenea, sofás, alfombra y librero. Oficina del café con escritorio, mesa de catación, estante con bolsas Limphoria y sacos. Baño.
  - Segundo piso, al que se sube por una escalera de madera: dormitorio principal con cama grande, veladores, ropero y tocador. Sala alta con librero, rincón de lectura y mesa de juego. Dormitorio de visitas, vestidor y baño con tina.
  - Corredor y balcón con mecedoras, mesitas, macetas y hamacas.
- **Casita de la piscina** con techo rojo: barra con taburetes, repisas, refrigeradora chica, toallas y el letrero Limphoria. La sombrilla se movió al otro lado de la piscina.
- Las colisiones ahora tienen altura: los muebles y paredes de arriba no estorban abajo, y al revés.
- La casa no usa la semilla del mundo: casas, árboles y animales quedan en su lugar.

## Versión 4.8: sin reloj en pantalla

- Se quitó la hora de la barra de arriba. Ahí quedan solo la plata y la altura. El día y la noche siguen pasando igual.

## Versión 4.9: «¿Cómo quieres jugar?» y guardar en multijugador

- Después de la portada (botón Jugar / Continuar partida) aparece una pantalla nueva con dos opciones: **Jugar solo** o **Multijugador**.
- En Multijugador eliges **Crear sala** o **Unirme con código** (escribes tu nombre y el código que te pasó tu amigo). «Volver» regresa a la portada.
- El botón «Jugar con amigos» de la portada se quitó: ahora todo está en esta pantalla. Los links con `?sala=` siguen entrando directo a la sala.
- Dentro de una sala, el panel de amigos tiene **Guardar partida**: guarda en el celular la plata, la alforja, los encargos y dónde estás. Al salir de la sala también se guarda solo.

## Versión 4.10: Socio de paseo

- Junto a Socio, «Llevar» (E) lo sube a tu espalda. Te sigue a todos lados.
- Si te subes a un vehículo, va contigo:
  - **Moto**: echadito a lo largo del asiento detrás de ti, con las patitas colgando a los lados y a su tamaño real.
  - **Ford Raptor**: en el asiento de atrás, se ve por las ventanas.
  - **Avioneta**: va adentro (no se ve).
  - **Burro**: en tu espalda.
- A pie, «Bajar a Socio» (E sin nada cerca) lo baja y se pone a jugar. Si lo dejas lejos de la finca, te sigue cuando estás cerca y, si te alejas mucho, vuelve solito a la casona.

## Versión 4.11: velocímetro sin marco

- El velocímetro de la moto, la Raptor y la avioneta ya no tiene recuadro: se ven solo los números, con sombra para leerse sobre el paisaje.

## Versión 4.12: comerciantes que viajan

- **Arrieros montados**: en la mitad de las caravanas el arriero va montado en su burro, delante de los burros cargados. Arriba se ve qué llevan y adónde van.
- **Comerciantes viajeros**: gente en moto (con sacos en la parrilla) y montada en burro (con alforjas) recorre los caminos con mercadería, de pueblo en pueblo.
- **Choferes**: los camiones ahora tienen ventanas de vidrio y se ve al chofer al timón.
- Si te acercas a pie, el comerciante se detiene. Con E («Comerciar» en el celular) le compras lo que lleva, le vendes lo que necesita su pueblo de destino o le haces trueque. Los arrieros también comercian.
- En avión nadie comercia.

## Versión 4.13: Socio, cachorro de verdad

- **Socio con aspecto real** de cachorro de tigre de bengala (unos 4 meses): cuerpo largo, patas gruesas con patotas, cola larga con anillos y la punta negra, rayas que bajan del lomo por los costados, pecho y panza blancos, la «M» en la frente, manchas blancas sobre los ojos y orejas redondas negras por detrás con su mancha blanca.
- **Tamaño real**: unos 50 cm a la cruz, 85 cm de la nariz a la cadera y 50 cm de cola.
- En la **moto** va echado como esfinge detrás tuyo, con las patas de adelante estiradas; en la **espalda** va un poco más chico para no tapar.

## Versión 4.14: cachorros de tigre en el monte

- **Familia de cachorros salvajes** (`fauna/tigreCachorro.js`): 2 en celulares y equipos lentos, 3 en PC. En celular se dibujan en calidad «baja» y en PC en «alta».
- Viven en el **monte**, con las mismas reglas que venados y zorros: lejos de pueblos, caminos, agua y de la finca. Aparecen cerca de donde andes y se apoyan sobre el terreno.
- **Pasean solos**: eligen un punto cerca, caminan girando suave, esperan 2 a 5 segundos y repiten.
- **Si te acercas a menos de 3 m**, se quedan quietos y voltean la cabeza a mirarte.

## Versión 4.15: Socio en el hombro

- **En el hombro**: Socio ya no va en la espalda. Trepa de un salto (se impulsa, vuela en arco y se acomoda) y va echado sobre tu hombro derecho, con la cabeza junto a tu cara.
- **Gestos naturales**: respira, las patitas cuelgan y se mecen al caminar, mira el camino, la cola cuelga por tu espalda y cada tanto te frota la cara con la cabeza.
- **Al bajarlo** salta del hombro al suelo en arco y luego juega contigo.
- **En la moto va atravesado** (horizontal) sobre la parrilla, como en una montura: patas colgando a cada lado, cabeza mirando el camino y salta con los baches.
- Arreglos: ya no se aplasta cuando te agachas y no se puede volver a agarrar en pleno salto.

## Versión 4.45: más práctico, y errores corregidos

- El dueño pidió «Me gusta pero que sea más práctico, corrige posibles errores».
- **Un toque para jugar**: «Jugar» o «Continuar partida» entra directo. En el inicio también están a la vista «Salir de otra finca», «Mis mundos» y «Jugar con amigos». Ya no existe la pantalla «¿Cómo quieres jugar?».
- **Menú** (el engranaje): ocho accesos arriba (Mapa, Alforja, Vehículos, Otra finca, Mis mundos, Amigos, Botones y Salir) y debajo los ajustes de siempre. Desde el inicio, la misma ventana muestra solo los ajustes.
- **Botón principal**: cuando hay algo que hacer, dice qué hará (Subir, Hablar, Mercado, Bajar…) y los avisos usan esa misma palabra (`ROTULOS` en `juego.js`). Sin nada cerca queda solo el símbolo.
- Las ventanas se cierran tocando afuera o con «Atrás» del celular; «Atrás» sin ventanas abre el menú, no saca del juego.
- La lista de fincas va con las tuyas primero y luego por cercanía. Las pistas salen en el mapa como rayitas blancas. «Vehículos > Volar» usa la pista más cercana.
- **Errores corregidos**:
  - Al cambiar la calidad gráfica (también cuando la automática cambiaba sola) una hacienda comprada podía desaparecer de la partida. Ahora la partida guarda su ficha y la hacienda se conserva (`propias` y `conPropias` en `mundo/tycoon.js`).
  - Al cerrar el juego volando, en moto o en camioneta, volvías a pie a tu finca. Ahora sigues donde ibas (`E.viaje`).
  - Al cruzar en camioneta a otro territorio, en una ladera, la camioneta se quedaba atrás (`volverAlVehiculo`).
  - «Atrás» del celular sacaba del juego; los avisos nombraban botones que no se veían; la avioneta reparada no volvía al sitio correcto al recargar.

## Versión 4.44: muchos mundos, y pista en cada hacienda

- El dueño pidió «tener muchos mundos así como minecraft (usa su mecánica)». En **Mis mundos** (inicio y Ajustes) se crea, se entra, se cambia de nombre y se borra (pide confirmar). Se copia la mecánica, no el aspecto: nombres, dibujos e interfaz son propios.
- **Mundos nuevos** (`mundo/generador.js`): cada uno sale de una semilla y de un paisaje (sierra cafetalera, cordillera nevada, valle de lagunas, cañones secos o lomas del norte), con sus cerros, ríos, caminos, pueblos y 18 haciendas. La misma semilla da siempre el mismo mundo en cualquier celular. Los pueblos son inventados; los de Lalaquiz solo están en el mundo original.
- **Sin fin**: un mundo es una rejilla de territorios de 12 km que calzan entre sí. Al pasar el borde (a pie, en moto, camioneta o avioneta) se guarda, se recarga y sales del otro lado como venías. Lo que llevas viaja contigo; haciendas y precios son de cada territorio. El mundo original conserva sus límites.
- **Guardado** (`core/guardado.js`): la partida de siempre sigue en `limphoria-partida`, con el mismo formato, y se hace una sola vez una copia aparte (`limphoria-respaldo`) que se usa si la original se daña. Cada mundo tiene su propia clave. Tope: 50 mundos.
- **Pistas** (`mundo/pistas.js`): el dueño pidió «que puedas aparecer en cualquier finca igual a la mía» con pista y avioneta. Las 18 haciendas tienen pista de pasto, y en «Elegir en qué finca aparecer» (inicio, Ajustes y mapa) se sale junto a la avioneta lista. Solo cambia la tierra debajo de cada pista: casas, gente, animales y haciendas quedan donde estaban.
- **Amigos**: el link de la sala lleva el mundo del anfitrión (`&m=semilla.paisaje.x.z`). Si tu amigo está en otro mundo, el juego ofrece abrirlo. Dentro de una sala no se cruza de territorio.
- Si cambia la forma de generar, los mundos ya creados cambiarían: subir `GEN` en `generador.js` y conservar la versión anterior para ellos.

## Versión 4.43.1: desenfoque original en todos los vehículos

- El dueño pidió «Deja el desenfoque tal cual en todo tipo de vehículos»: en avioneta (también rodando por la pista), moto, camioneta y burro vuelve el desenfoque de movimiento completo. A pie sigue mínimo, al 22 % (`A_PIE` en `juego.js`).

## Versión 4.43: más detalle, y desenfoque mínimo en tierra

- El dueño pidió «Y detalla bien los gráficos»:
  - **Resolución en celular**: antes se dibujaba siempre a 1,25 o 1,3 puntos por píxel. Ahora arranca ahí y sube por escalones hasta 2 (`pixelMovil` en `core/calidad.js`) solo si dibujar cuesta menos del 62 % del tiempo de cada cuadro. Si un escalón no aguanta, baja y espera un minuto. En un celular lento queda como antes.
  - **Suelo de cerca**: hebras y granos a menos de 24 m (`graficos/terreno.js`), en todas las calidades.
  - **Muros, piedra, madera y techos**: grano fino a menos de 12 m (`afinar` en `graficos/borde.js`).
  - **Nitidez**: el filtro final se adapta al contraste y no deja halos.
  - Cada mata de pasto tiene su propio verde y sus hebras nacen a distinta altura (ya no termina en una línea recta). En Baja las ventanas llevan sus travesaños.
- «Ponle uno más mínimo y dejalo tal cual cuando vuelas»: volvió el **desenfoque de movimiento**. Volando es el mismo de antes de la 4.42.1; a pie, en moto, en camioneta y rodando por la pista quedó al 22 % (cambió en la 4.43.1). También volvió su interruptor en Ajustes.

## Versión 4.42.1: imagen nítida, sin desenfoque

- El dueño pidió «Quita el desenfoque»: se quitó el **desenfoque de movimiento** en todas las calidades (al correr, al girar la cámara, en moto, en camioneta y volando) y su interruptor en Ajustes. Volvió en la 4.43 como él lo pidió.
- El pasto de la pista de aterrizaje se veía borroso de cerca: ahora lleva el grano de la foto del pasto.

## Versión 4.42: el duende del café

- El protagonista es ahora el **duende del café**, personaje original de Limphoria: bajito y robusto, piel café tostado, nariz ancha, orejas largas, barba, bigote y cejas de hojas de cafeto con cerezas, poncho añil tejido, sombrero de paja piurano, ojotas y su taza blanca colgada a la cintura. Reemplaza al duende verde.
- **Esqueleto de 57 huesos** y animación por fórmulas (`mundo/duende.js`): camina y corre con los pies apoyados, salta, cae, se agacha, nada, bucea, parpadea, mira a la cámara y hace gestos cuando descansa (saluda, se acomoda el sombrero, se rasca la barba). Las orejas, la barba, el poncho, el sombrero y la taza rebotan con el movimiento y el viento.
- **Vehículos**: sus manos agarran de verdad el manubrio de la moto y el timón de la camioneta. En la avioneta cambia el sombrero por gorro de cuero y lentes de aviador, y se ve pilotando.
- **Amigos en línea**: cada uno es un duende con el poncho de su color (antes eran figuras sencillas).
- Como es más bajito, la cámara y la vista en primera persona bajan a su altura, y Socio va en su hombro con otra talla.
- Las mallas se esculpen con `herramientas/duende/` y se guardan en `mundo/duende.bin` en tres niveles de detalle. Con otra forma: `npm i meshoptimizer@1.3.0` en esa carpeta y `node esculpir.mjs`.

## Versión 4.41.1: ventanas más transparentes

- El dueño las pidió «Más transparente»: el blanco baja de 85 % a 66 % y la letra se oscurece para que se siga leyendo.
- En celular, con una ventana abierta se esconden el mapa, la altura y los iconos de arriba, que se cruzaban con la letra. El dinero se queda.

## Versión 4.41: ventanas blancas, algo transparentes

- Tiendas, mercados, haciendas, alforja, catastro, garaje, mapa, ajustes, avisos con botones, sala de amigos y «Acomodar controles» pasan de café oscuro a **blanco con un toque transparente**, con letra café oscura y botones dorados. El dueño lo pidió.
- Los colores están juntos al inicio de `interfaz.css`, en el bloque «ventanas claras»: para cambiar cuánto se transparenta, toca `--vidrio`.
- Lo que se ve mientras juegas (velocidad, dinero, minimapa, botones, encargos) no cambia.

## Versión 4.40.1: la línea de aliento, como antes

- La línea que sale abajo al correr vuelve a ser blanca, fina y lisa (en la 4.40 había pasado a dorada y más gruesa). El dueño lo pidió.

## Versión 4.40: interfaz nueva, sin bloques

- **Adiós al estilo de bloques** (`estilo-bloques.css` se borró): sin letra pixelada, bordes negros, biseles ni esquinas cuadradas. La interfaz nueva está en `interfaz.css`: café oscuro, crema y dorado, letra Jost, líneas finas y esquinas redondas. Cambia el inicio, la pantalla de juego, tiendas, mercados, haciendas, alforja, garaje, mapa, ajustes, avisos, sala de amigos y el editor de controles.
- **Mapa y minimapa nítidos**: el minimapa es redondo, los ríos y caminos se dibujan con línea fina y las divisorias de aguas salen curvas (antes iban en escalones).
- **Ajustes**: interruptores y deslizadores propios. «Custom HUD» ahora se llama «Acomodar controles en pantalla». El acomodo que cada jugador guardó se respeta.
- **Arreglos**: la palanca de caminar aparecía 15 px corrida del dedo; en la avioneta salían dos botones de cámara iguales; si el navegador no tiene 3D, el inicio lo dice en vez de quedarse en «Cargando…».
- Los botones de la pantalla siguen transparentes, solo con el símbolo.

## Versión 4.39.1: cielo de noche limpio

- Se quitaron las estrellas y la Vía Láctea: en un celular real salían como rayitas y cuadritos rotos, y el dueño pidió eliminarlas. La luna y su luz siguen igual.

## Versión 4.39: montañas con detalle, noche con luna y nieve

(La 4.38 es la rama de Play Store, sin publicar; por eso `sw.js` pasa de v40 a v42.)

- **Relieve procedural** (`graficos/relieve.js`): al cargar, la GPU dibuja con fórmulas tres mapas (roca, copas de árboles y chacras). En los barrancos una malla fina acompaña a la cámara y empuja la roca hacia afuera (desplazamiento). Es solo a la vista: `altura()` y los choques no cambian, y no se dibuja sobre caminos, casas ni agua.
- **Terreno nuevo** (`graficos/terreno.js`): roca en capas con chorreras y musgo, tierra suelta entre el pasto y hojarasca bajo los árboles. De lejos el bosque se ve copa por copa y los claros como chacras (antes eran manchas lisas de un solo verde).
- **Nieve** (`graficos/nieve.js`): las cumbres (desde unos 2 400 m) siempre están blancas y allá arriba caen copos. En **Ajustes → Nieve** se puede pedir «Que nieve en todas partes» (el suelo, los árboles, los techos y los caminos se cubren en medio minuto) o «Sin nieve». Dentro de las casas no nieva. No cambia manejo, precios ni multijugador, y se guarda en `limphoria-nieve`.
- **Noche**: una luna que alumbra y da sombra (las estrellas se quitaron en la 4.39.1). **Madrugada**: la niebla se junta en bancos en los valles.
- El resplandor del sol ya no se ve a través de los cerros ni de las nubes.
- **Modelado**: casas con vigas, cumbrera, alféizares y ventanas con travesaños; calamina con canales y brillo de metal; cafetería de tablas negras con filos dorados y su letrero a la vista; palmeras con tronco anillado y cocos.
- En Baja todo va en versión liviana (malla fina más chica, menos copos, mapas de 256).

## Versión 4.37: ícono nuevo con la taza blanca

- La taza blanca de Limphoria sobre negro reemplaza a la taza dorada en todos los íconos del juego. Está redibujada en vector (`cerebro/marca/taza.svg`), con versión para el recorte de Android, para iPhone y para la pestaña.
- El nombre corto de la app vuelve a ser **Vuelo de Origen**, para no confundirla con la tienda, que instalada se llama **Limphoria**.
- Los archivos cambiaron de nombre (`taza-…`) a propósito: Chrome en Android solo cambia el ícono de una app ya instalada si cambia la dirección del archivo.

## Versión 4.36: avioneta roja de alas largas

- La avioneta toma el estilo de la foto del dueño: roja, ala baja, larga y recta con una franja clara cerca de cada punta, cabina de burbuja con el piloto a la vista, ruedas fijas con carenado a los lados, cola ancha y una ruedita atrás en una pata fina. Diseño propio, con LIMPHORIA en los costados.
- En tierra se sienta sobre la rueda de cola y la levanta al tomar velocidad. Es solo a la vista: **el manejo, las velocidades, los choques y las partidas no cambian**.
- Desde adentro se mira por la cabina, con el marco y la nariz delante. Tus amigos del multijugador vuelan en la misma avioneta, con su color en la franja de las alas.
- Modelo en `mundo/avioneta3d.js`: 6 piezas de dibujo en vez de unas 25.
- Nubes (Media, Alta y Ultra): el filo de lo que está cerca ya no se mancha con la nube de atrás.

## Versión 4.35: balcón alrededor de toda la casa

- El balcón del segundo piso **da toda la vuelta**, en la casona de la finca y en las 18 haciendas. Antes no había por atrás. Abajo, el corredor de piedra también rodea la casa y el techo cubre los cuatro lados.
- **Columnas en los cuatro lados**: las de los costados estaban escritas pero no salían (habían quedado dentro de un comentario del código).
- En una casa sobre una ladera muy empinada ya no resbalas al caminar por su piso.

## Versión 4.34: mapeo tonal
- El juego ya tenía una curva de tono (ACES), pero luego se le subía el color y el contraste con la imagen ya recortada: el techo y el pasto salían chillones y las sombras, negras. Ahora hay un solo mapeo tonal, en `graficos/tono.js`, igual en Baja, Media, Alta y Ultra.
- **Curva AgX**: las luces fuertes (nubes, paredes al sol, lámparas) se van al blanco sin quemarse. Antes de la curva se abren las sombras y se calman los verdes y rojos de neón.
- **Brillo que se acomoda solo**: cada 3 cuadros (4 en Baja) se mide la luz del centro de la imagen en 32×16 puntos y la exposición cambia de a poco, en cerca de un segundo (entre ×0,88 y ×1,6). De noche busca menos luz, para que siga siendo noche.
- La gradación final (`grado` en `juego.js`) quedó más suave: menos tinte, menos viñeta, y un grano invisible que evita franjas en el cielo.
- Todo pasa por aquí: cielo, nubes, agua, partículas, tinta y rayos. Los botones y textos no cambian.
- Costo medido en computadora sin tarjeta gráfica: +1 % en Baja y nada en Media.

## Versión 4.33: las haciendas son como tu casa

- **Las 18 haciendas** de fuera de los caseríos usan la misma casona de la Finca Limphoria: dos pisos, techo rojo con mirador, balcón, muebles, y se entra por la puerta y se sube por la escalera.
- Están en el mismo lugar y conservan su cultivo o corral, su letrero de estado y su panel (que se abre desde la puerta). Solo cambia hacia dónde miran: el lado en que la entrada queda a nivel del suelo. Las abandonadas ya no salen sin techo; su letrero gris lo dice.
- La casa sale del plano que `juego.js` anota al construir la de la finca (`FINCA.plano`): si cambias la casona, cambian también las haciendas. La malla se funde una vez y la comparten todas (`mundo/haciendas3d.js`).
- De lejos no se dibujan, los muebles aparecen de cerca, y los choques y pisos entran al juego solo cuando estás a menos de 170 m. No usa `azar()`.
- La piscina, el establo, las palmeras y la pista siguen siendo solo de la finca.

## Versión 4.31: objetos con física

Motor **Jolt Physics** (`lib/jolt/`, licencia MIT, gratis) y todo lo demás en `mundo/fisica.js`. La 4.30 (Play Store) va aparte.

- **Objetos sueltos** que se empujan, caen, ruedan, se apilan y chocan entre sí: cajones, barriles, costales de café, pacas de pasto, zapallos y pelotas. Hay pilas en tu finca y mercadería junto al mercado de cada pueblo; una pelota en el camino de la entrada, en la plaza de El Papayo y en los caseríos grandes.
- **A pie**: los empujas al caminar (los pesados te frenan), pateas la pelota al correr y te puedes parar sobre cajones, barriles, costales y pacas. Un cajón trabado contra una pared no se atraviesa.
- **Camioneta, moto y avioneta** los hacen volar y pierden velocidad según el peso de cada uno. Los camiones del camino también los empujan. El manejo y el vuelo no cambian.
- **En el agua** flotan los cajones, barriles, pacas, zapallos y pelotas, y se los lleva la corriente. Los costales se hunden.
- Suenan distinto según el material (sonido sintetizado) y levantan polvo. Si te alejas más de 220 m vuelven a su sitio. No se guardan en la partida y en multijugador cada quien ve los suyos.
- **Rendimiento**: solo se calcula lo que está a menos de 100 m (75 en Baja). Sin objetos cerca no gasta nada. El motor pesa 3 MB (0,9 MB al descargar), se baja una sola vez y sin demorar «Jugar». Si un equipo no puede con él, el juego sigue como antes, sin estos objetos.
- Para agregar objetos: `FISICA.grupo(x, z, giro, piezas)` en `juego.js`; pesos y formas en `TIPOS`. No usar `azar()`.

## Versión 4.29.3: ventanas que respondían mal
- **Viajeros, tiendas y vecinos**: la frase del vendedor usaba la misma clase que la capa de avisos (`.dialogo`), así que se extendía sobre toda la ventana y tapaba «Comprar», «Vender», «Regatear», «Cambiar» y la ×. Ahora tiene su propia clase, `.t-dialogo`.
- La × es más grande y se queda a la vista aunque bajes por la ventana.
- Lo regateado con un vendedor ya no vale con otro.

## Versión 4.29.2: tiendas corregidas

- Las tiendas y comerciantes respetan lo que puedes cargar: si no entra, el botón lo dice.
- Lo comprado en el pueblo y revendido ahí mismo se paga al 90 % de lo que costó (`compradoAqui`, `pagoTienda`), aunque hayas regateado o pasado por un trueque. Tu propio café y lo que traes de otros lados se pagan como siempre; en los mercados de otros pueblos no cambia nada.

## Versión 4.29.1: trueque corregido

- Arrieros y comerciantes viajeros cambiaban 1 por 2 sin mirar el valor (2 paquetes de velas daban 4 kg de café). Ahora el trato se calcula por el precio de cada bien (`tratoParejo`): recibes entre el 80 % y el 100 % de lo que das.
- El puesto de frutas cambia 4 bolsas de pan por 3 docenas de naranjas (antes 1 por 1 daba ganancia sin fin).
- El trueque respeta lo que puedes cargar, dice «Te falta» o «No entra», y muestra la unidad de lo que recibes.
- Lo que recibes guarda el costo de lo que diste, para que la ganancia del mercado y el encargo del mercader salgan bien.

## Versión 4.29: gráficos nuevos

Todo está en la carpeta `graficos/`, sin descargas nuevas ni servicios de pago, y se ajusta solo a la calidad del equipo (tabla `graf` de `core/calidad.js`).

- **Geometría procedural** (`graficos/geometria.js`): árboles con raíces y ramas que se curvan, peñascos con piedras sueltas al pie, cabuyas (algunas con quiote) y troncos caídos en el monte. Son formas calculadas, sin modelos. Se siembran con un hash por celda de 48 m: no usan la semilla del mundo (casas, caminos y árboles siguen en su sitio). Con los peñascos se choca.
- **Texturas PBR** (`graficos/pbr.js`): relieve, brillo y sombra de grietas para suelo, muros, techos, madera, corteza, piedra, camioneta, motos y avioneta. Los mapas se calculan al cargar a partir de las fotos de `texturas/`. Con lluvia el suelo se moja y brilla. En Baja se usan los materiales livianos de antes.
- **Dispersión atmosférica** (`graficos/atmosfera.js`): el color del cielo sale de cómo el aire dispersa la luz (Rayleigh, Mie y ozono). El mismo aire tiñe los cerros lejanos y los atardeceres. Reemplaza a `Sky.js`.
- **Nubes volumétricas** (`graficos/nubes.js`): nubes con cuerpo, sombra propia y borde de luz; se puede volar por dentro y proyectan sombra en el suelo. En Baja son nubes volumétricas ya calculadas al cargar (imágenes que cambian con el sol).
- **Partículas en GPU** (`graficos/particulas.js`): polvo de llantas y pasos, salpicaduras, estelas de vapor, hojas, polen y luciérnagas. De 384 (Baja) a 9 216 (Ultra).
- **Desenfoque de movimiento** (`graficos/movimiento.js`): según la velocidad de la cámara; tu personaje o vehículo se queda nítido. Completo en todo vehículo y mínimo a pie. En Baja es un barrido leve hacia los bordes. Se apaga en **Ajustes → Desenfoque de movimiento**; empieza apagado si el equipo pide menos movimiento.

- **Malla esculpida y esqueleto** (`graficos/escultura.js`): tu personaje, la gente y los 13 tipos de animales son una sola piel continua. Cada cuerpo se describe con volúmenes (como arcilla), un campo de distancias los funde y la malla sale de su superficie. Cada vértice va atado a huesos: cadera, rodilla, hombro, codo, pecho, cabeza y cuello. Rodillas y codos se doblan solos. Se talla una vez por tipo al cargar y se comparte. Ponchos y polleras son telas con pliegues que siguen al cuerpo.
- **Ruido procedural** (`graficos/borde.js`): pelaje, tejido y manchas de los animales, desgaste de muros y tejas (Media o más) y el temblor del trazo de tinta. No usa imágenes.
- **Oclusión ambiental**: la de los personajes va pintada en la malla (gratis, en todas las calidades). En pantalla (N8AO): Alta y Ultra, y también Media en computadora.
- **Sombras suaves** (`graficos/acabado.js`): nítidas junto al objeto y difusas mientras más lejos caen. En Baja no hay sombras en tiempo real: discos suaves bajo la gente.
- **Contorno de tinta**: segunda piel alrededor de personajes y animales cercanos. En **Ajustes → Contorno de tinta**: Apagado, **Suave** (el de por defecto, para no pelear con el aspecto realista) o Marcado, estilo cómic, que en Media o más también entinta casas, árboles y cerros.
- **Reflejo plano**: lagunas, ríos y piscina reflejan el paisaje, los árboles y las nubes. Solo trabaja con agua cerca y a la vista. En Baja el agua refleja el color del cielo.
- **Luz de borde**: el cielo y el sol a contraluz dibujan la silueta de personajes, animales y vehículos.

| | Baja | Media | Alta | Ultra |
|---|---|---|---|---|
| Materiales PBR | no | sí | sí | sí |
| Nubes | precalculadas | volumétricas | volumétricas | volumétricas |
| Desenfoque en vehículos | leve, a los bordes | 5 muestras | 8 | 12 |
| Partículas sueltas | 384 | 1 024 | 4 096 | 9 216 |
| Peñascos y cabuyas hasta | 90 m | 130 m | 200 m | 260 m |
| Sombras del sol | discos | suaves, 9 lecturas | 16 | 24 |
| Oclusión en pantalla | no (pintada en personajes) | solo PC | sí | sí |
| Reflejo del agua | color del cielo | 30 %, un cuadro sí y uno no | 50 % | 70 % |
| Triángulos de tu personaje | 10 mil | 17 mil | 24 mil | 24 mil |

## Versión 4.28: Tycoon de haciendas (fase 1)
- **18 haciendas escondidas** en el campo (`mundo/tycoon.js`), con su propia semilla: no mueven el mundo y son iguales para todos.
  Se ubican por **aptitud del terreno** (altura, pendiente, agua, temperatura, humedad y suelo), lejos de pueblos, caseríos, finca, pista, ríos y caminos.
  Tipos según el piso: cafetalera (el café de más altura paga más), cañera con trapiche, frutales, mixta, panllevar (papa), ganadera, ovejera y cabrera.
- **No salen en el mapa** hasta descubrirlas: a pie (120 m), volando bajo encima (menos de 300 m) o por **rumores** en los mercados («Lo que se cuenta en los caminos»; en el mapa queda un círculo aproximado).
- **Catastro**: nueva pestaña en el inventario (tecla **K** en PC) con las haciendas que conoces.
- **Panel de la hacienda** en la puerta de la casona: comprar (abandonada barata, en venta, o con dueño 30 % más cara), crédito, peones con jornal, rehabilitar, ampliar, fumigar la roya, ganado (nace, envejece, se enferma sin pasto, agua o cuidado), y vender: acopiador (al toque, 70 %), arriero con mulas (barato y lento), avioneta (rápida y cara) o cargarlo tú.
- Niveles de hacendado por patrimonio, producción mientras no juegas (máx. 4 h reales a la mitad), logros nuevos. Diseño completo en `docs/tycoon/GDD.md`.

## Versión 4.27: cuencas, riberas y puentes

- **Puentes sin errores**: las rampas bajan suave hasta el suelo (ya no hay escalón ni se cae uno al río al entrar), el tablero siempre queda encima del agua, los arroyos angostos también tienen puente, son iguales en todas las calidades y en multijugador, y tienen estribos de piedra, pilares, vigas y barandas.
- **Ríos más naturales**: pozas hondas para nadar al pie de las caídas y cada cierto trecho; orillas y lechos que cambian de ancho y hondura a lo largo del valle.
- **Cuencas hidrográficas** (`mundo/riberas.js`, archivo nuevo): cada red de ríos es una cuenca con nombre (del caserío de su desembocadura), área, largo del cauce y desnivel. El mapa muestra las cuencas en colores suaves, las divisorias de aguas, los ríos con su ancho real y las lagunas. Para poner nombres reales, llenar `NOMBRES_REALES` en ese archivo.
- Piedras y cantos rodados en cauces y orillas, totora y carrizo en remansos y lagunas, neblina y espuma en las caídas, y sonido del río (sin archivos) que se apaga bajo el agua.

## Versión 4.26: subir desde cualquier lado y choques desde 150 km/h

- A la avioneta se sube desde cualquier lado: morro, cola, alas o costados (hasta 2,5 m alrededor de su silueta), y tiene prioridad sobre lo que esté cerca.
- Si te estrellas a **150 km/h o más**, la avioneta se rompe: queda ladeada con la nariz clavada y echando humo, te bajas, y en 12 s el mecánico la deja reparada en la pista de tu finca (cobra S/ 30, o lo que tengas si no te alcanza). Mientras tanto no se puede usar.
- Por debajo de 150 km/h no se rompe: un toque brusco solo rebota y la avioneta se endereza sola.

## Versión 4.25: botón de cámara y vehículos en Ajustes

- Donde estaba el botón de vehículos ahora va un botón de **cámara**: a pie cambia entre primera y tercera persona; en la avioneta, entre la vista de afuera y la de adentro (igual que la tecla V). Conserva el lugar y tamaño que le diste en el Custom HUD.
- Los **vehículos** (motos, Raptor y avioneta) ahora se abren desde **Ajustes → «Vehículos»**. En PC sigue la tecla G.

## Versión 4.24: inicio solo con las letras

- En el inicio se quitó la tacita del logo: solo queda el nombre «Limphoria» en letras.

## Versión 4.23: botón «Jugar» con su estilo de antes

- En el inicio, el botón «Jugar» vuelve a la cápsula dorada fina de antes del estilo de bloques (borde dorado, fondo translúcido y letra Jost). Lo demás del inicio no cambia.

## Versión 4.22: botones de lujo, transparentes

- Todos los botones de la pantalla (Usar/Bajar, Saltar/Frenar, Agachar/Turbo, Vista, Alforja, Vehículos, Ajustes, Cámara) ya no tienen bloque de piedra: solo se ve el símbolo, en crema con un brillo dorado suave. El principal (Usar/Bajar) va en dorado y más grande. Al tocarlos se achican un poco y se ponen dorados.
- El joystick va a juego: aro fino dorado y bolita de vidrio.
- El velocímetro, la altura, el dinero y el minimapa se quedan con el estilo de bloques.

## Versión 4.21: barra de aliento con su estilo de antes

- La barrita que aparece abajo cuando corres (el aliento) vuelve al estilo de antes del estilo de bloques: una línea fina y redondeada, sin cuadritos.

## Versión 4.20: Socio con el cuerpo del cachorro, único tigre del juego

- Socio ahora tiene el cuerpo del cachorro de `fauna/tigreCachorro.js` (el que eligió el dueño), un poco más chico para que quepa en tu hombro y en la moto. Sigue con todos sus gestos: pasea, te sigue, se sienta, juega, sube a tu hombro, va atravesado en la moto y parpadea.
- Se quitaron los cachorros salvajes del monte: en todo el territorio solo existe Socio.

## Versión 4.19: inicio con fondo negro

- La pantalla de inicio ahora tiene el fondo todo negro (antes se veía el mundo detrás). Al tocar «Jugar» el negro se desvanece y aparece el juego.

## Versión 4.18: tu acomodo del Custom HUD por defecto

- En celular, la pantalla empieza con el acomodo que armó el dueño: minimapa y alforja a la izquierda, altura y dinero a la derecha, vehículos y botones a la derecha, joystick más chico. «Vista» viene quitado (se puede volver a mostrar).
- «Restablecer todo» y «Como estaba» vuelven a este acomodo.
- La barra del Custom HUD se mueve arrastrando su título «⠿ Custom HUD», para usar el espacio que tapaba. Se recuerda dónde la dejaste.

## Versión 4.17: pantalla más limpia

- Los avisos del centro (por ejemplo «Kayo K2 Pro · joystick arriba acelera…») ya no tienen recuadro ni contorno: solo el texto con sombra.
- Se quitó la barra de casillas de la alforja de abajo. La alforja se sigue abriendo con su botón.

## Versión 4.16: Custom HUD y sensibilidad

- **Ajustes → Custom HUD**: un editor para acomodar la pantalla a tu gusto. Arrastra cualquier pieza para moverla, tócala para cambiar su tamaño (50 % a 170 %) o quitarla. «Como estaba» la devuelve a su lugar y «Restablecer todo» deja todo como al principio.
- En el celular edita el joystick y los botones (pestañas «A pie · moto · carro» y «Avioneta»); en PC y celular también el dinero, la altura, el minimapa, los encargos y la barra de la alforja.
- No se pueden quitar «Usar/Bajar», la palanca del motor ni el botón de ajustes (sin ellos no podrías jugar). Las piezas nunca se salen de la pantalla. Mientras editas, el juego se pausa.
- **Sensibilidad de la cámara** (0,3× a 3×) para el dedo y el mouse.
- Todo se guarda en ese equipo (`core/hud.js`, clave `limphoria-hud`).
