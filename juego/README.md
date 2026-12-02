# Limphoria: Vuelo de Origen

Juego 3D para navegador (PC y celular) sobre el relieve real de Lalaquiz, Huancabamba, Piura.
Se juega en https://limphoriape.github.io/juego/

## Qué hay
- **Terreno real** de 12 × 12 km centrado en -5.22744, -79.64509, a partir de los AWS Terrain Tiles (Terrarium, zoom 13, ~19 m por píxel).
  Altitudes de 315 m a 2 772 m. Los ríos se calculan con acumulación de flujo (Overpass/OSM no respondió desde el servidor de trabajo).
- **Pisos ecológicos por altitud**: valle cálido con plátanos, cafetales con árboles de sombra y eucaliptos, bosque de neblina, pajonal en las cumbres.
- **Pista de tierra** y **pueblo (Tunal)** colocados donde el relieve es más llano, cerca del agua y entre 1 100 y 1 700 m.
- **Avioneta** detallada (fuselaje torneado, franja dorada con LIMPHORIA, ala alta con tirantes, hélice) y física arcade: Shift o ↑ acelera, nivelado automático de alas y nariz, límites de alabeo y cabeceo, aterrizaje y choque.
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
- `?calidad=baja` en la dirección reduce densidades para equipos modestos (los celulares ya usan una densidad menor).
