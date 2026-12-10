# 01 · Geografía y aptitud del terreno (Geógrafo/GIS)

Datos medidos sobre `terreno/heightmap.png` (257×257 celdas de 46,875 m = 0,22 ha cada una). Altura = (R·256+G)/10.
Río = canal B/255 ≥ 0,3 (el mismo umbral `UMB` que usa `juego.js` para trazar los cauces). Pendiente = gradiente del relieve en grados.

## 1. Lo que dicen los datos

| Franja (m) | % del área | Pendiente media | Distancia mediana a río |
|---|---|---|---|
| 300–600   | 11,3 % | 14° | 193 m |
| 600–900   | 19,2 % | 19° | 273 m |
| 900–1200  | 20,0 % | 21° | 314 m |
| 1200–1500 | 20,8 % | 23° | 331 m |
| 1500–1800 | 13,4 % | 30° | 483 m |
| 1800–2100 | 8,8 %  | 30° | 483 m |
| 2100–2400 | 4,7 %  | 32° | 609 m |
| 2400–2772 | 1,8 %  | 27° | 800 m |

- Mínimo 315 m, máximo 2 772 m, mediana **1 192 m** (el pueblo El Papayo está a 1 108 m, justo en el medio).
- Pendiente: mediana 22°; 25 % < 16°; 25 % > 29°; 12 % > 35° (barrancos). Solo **63 %** del mapa tiene ≤ 25°.
  Hay muy poco terreno plano: 0–10° = 7 %. Las haciendas deben buscar **lomas suaves**, no llanos.
- Agua: 3,2 % de las celdas son cauce. 67 % del mapa está a < 500 m de un río; solo 3 % a más de 1 km. El agua sobra abajo y falta arriba.
- Caminos (OSM): mediana 505 m al camino más cercano; 70 % del mapa a < 1 km de un camino.

## 2. Pisos ecológicos de este recorte

La jalca real de Huancabamba está sobre 3 000–3 500 m; aquí no existe. Se comprime la escala real a la que sí hay:

| Piso | Rango | % área | En la realidad (Huancabamba) | Uso en el juego |
|---|---|---|---|---|
| **Valle seco / quebrada baja** | 315–900 m | 30 % | Valle del Huancabamba, monte seco, 22–28 °C | Caña, frutales de riego (mango, plátano, cítricos), cabras |
| **Valle templado** | 900–1 800 m | 54 % | Ceja de selva / zona cafetalera (1 200–1 800 m en Lalaquiz, Sondorillo) | **Café**, caña de altura, frutales (chirimoya, naranja), cuyes |
| **Ladera media** | 1 800–2 300 m | 12 % | Quechua baja: maíz, papa, trigo, pastos con neblina | Panllevar, ganado vacuno (queso), café de altura |
| **Pajonal de las cumbres** | 2 300–2 772 m | 3 % | (Jalca, comprimida) ichu, pastoreo | Ovinos, vacuno en pastos naturales |

Justificación de los cortes: 900 m coincide con el corte «Valle del río / Cafetales» que ya usa `nombreZona()`; a 1 800 m la pendiente
media salta de 23° a 30° (empieza la ladera empinada); sobre 2 300 m la pendiente vuelve a bajar (27°) y quedan lomas de cumbre, lo único
parecido a una jalca. (El juego llama «Bosque de neblina» a >1 900 m y «Pajonal» a >2 450 m: son nombres de paisaje, se pueden mantener.)

## 3. Variables por celda (todas fáciles en JS)

```js
const trap = (v, a, b, c, d) => Math.max(0, Math.min((v - a) / (b - a), 1, (d - v) / (d - c))); // 0→1→1→0
const h = altura(x, z), p = pendiente(x, z) * 57.3;            // m, grados
const dr = DIST_RIO[celda];                                      // m al cauce (ya existe en juego.js)
const T = 28 - 6 * (h - 300) / 1000;                             // °C media: 28 °C a 300 m, 13 °C a 2 772 m
const hum = clamp(0.25 + 0.6 * trap(h, 900, 1900, 2600, 3200)    // neblina 1 900–2 600 m
          + 0.35 * clamp(1 - dr / 800, 0, 1)                     // cerca del río
          - 0.25 * clamp((900 - h) / 600, 0, 1), 0, 1);          // valle bajo seco
const suelo = (dr < 200 && p < 12 && h < 1800) ? 'aluvial'       // 6 %
            : p > 28 ? 'pedregoso'                               // 28 %
            : h >= 2300 ? 'andosol' : 'franco';                  // 1 % / 65 %
```

Factor de suelo `fs[suelo]` en el orden [aluvial, franco, pedregoso, andosol].

## 4. Fórmulas de aptitud (0–1)

| Actividad | Fórmula |
|---|---|
| cafe | `trap(h,900,1300,2000,2300) · trap(p,-1,0,30,40) · (0.6+0.4·hum) · fs[.8,1,.5,.6]` |
| cana | `trap(h,300,500,1300,1700) · trap(p,-1,0,12,22) · (0.5+0.5·clamp(1-dr/600)) · fs[1,.85,.3,.3]` |
| frutales | `trap(h,400,600,1500,1900) · trap(p,-1,0,18,28) · (0.4+0.6·clamp(1-dr/600)) · fs[1,.95,.5,.4]` |
| panllevar (maíz/papa/trigo) | `trap(h,1400,1800,2500,2800) · trap(p,-1,0,20,30) · fs[.9,1,.5,.9]` |
| pastos_vacuno | `trap(h,1300,1700,2700,2900) · trap(p,-1,0,18,28) · (0.5+0.5·hum) · fs[1,1,.4,.9]` |
| ovinos | `trap(h,1900,2300,2800,3000) · trap(p,-1,0,25,35) · fs[.7,1,.7,1]` |
| caprinos | `trap(h,300,350,800,1100) · trap(p,-1,0,35,45) · (0.5+0.5·(1-hum)) · fs[.7,.9,1,.6]` |
| cuyes | `trap(h,900,1500,2700,3000) · trap(p,-1,0,20,30) · clamp(1-dr/1500, .5, 1)` |

Notas: la cabra es la única que aguanta 35–45° (aprovecha los barrancos que nadie más usa). El cuy depende del forraje (agua) y no del clima;
es buen «módulo extra» dentro de cualquier hacienda de 900–2 700 m. La temperatura `T` queda implícita en los trapecios de altura
(café óptimo ≈ 17–21 °C = 1 300–2 000 m), pero se puede mostrar al jugador en la ficha del terreno.

## 5. Reglas para ubicar haciendas

- **Exclusión** (radio desde el centro): El Papayo **500 m**; pista **450 m** (incluye la Finca Limphoria); cada caserío **250 m**;
  cauce **40 m**; camino **30 m** a cada lado; borde del mapa **300 m**. Con todo esto queda fuera el 30 % del mapa.
- **Pendiente**: casco de la hacienda ≤ 15°; parcelas ≤ 25° (≤ 35° solo para cabras).
- **Acceso**: a < 1 500 m de un camino y a < 1 200 m de un río o laguna (si no, necesita «reservorio» como mejora comprable).
- **Separación** entre haciendas: ≥ 900 m.
- **Tamaño típico** (mancha contigua apta, área real de la parcela):

| Piso | Tamaño | Mínimo |
|---|---|---|
| Valle seco | 15–40 ha (caña/frutales de riego), cabras en 50–150 ha de monte | 8 ha |
| Valle templado | 5–20 ha (finca cafetalera familiar) | 6 ha |
| Ladera media | 10–30 ha (panllevar + potrero) | 10 ha |
| Pajonal | 20–60 ha de pastoreo extensivo | 20 ha |

## 6. Cuánto terreno apto hay (aptitud > 0,6, tras exclusiones)

| Actividad | Celdas | Hectáreas | Con acceso (camino+agua) | Manchas ≥ 5 ha |
|---|---|---|---|---|
| cafe | 13 941 | 3 063 | 2 271 ha | 35 |
| cana | 4 082 | 897 | 809 ha | 32 |
| frutales | 10 186 | 2 238 | 1 925 ha | 77 |
| panllevar | 1 998 | 439 | 290 ha | 14 |
| pastos_vacuno | 1 799 | 395 | 267 ha | 12 |
| ovinos | 915 | 201 | 112 ha | 3 |
| caprinos | 11 570 | 2 542 | 2 452 ha | 31 |
| cuyes | 3 789 | 833 | 523 ha | 22 |

Colocación automática (manchas con tamaño mínimo, separación 1 000 m): caben **52 sitios** (25 valle seco, 24 templado, 2 ladera, 1 pajonal);
con 1 200 m, 42. Hay espacio de sobra: el límite es de diseño, no de terreno.

**Propuesta: 26 haciendas** (elegir las mejores por actividad, separación 900 m, semilla propia, no `azar`):
café 8 · frutales 5 · caña 3 · caprinos 3 · panllevar 2 · vacuno/leche 2 · ovinos 2 · cuyes 1 (+ cuyes como mejora en cualquiera).
Ovinos y panllevar son escasos (2–3 manchas buenas): esas haciendas serán raras y por eso valiosas.
Sitios de ejemplo medidos: café (3 422, 562) 1 551 m, 257 ha; café de altura (5 109, -5 672) 1 945 m; ovinos (4 875, 141) 2 308 m;
caña (-4 359, -2 484) 987 m; cabras (-2 438, 4 078) 633 m; panllevar (-1 594, -5 672) 1 831 m; vacuno (2 859, 1 547) 1 779 m.
Regla de reparto: el oeste/norte bajo (x < -2 000) es seco y de cabras/frutales; el este y sur alto (x > 1 500) es cafetalero.

## 7. Calidad del café por altitud (factor de precio)

Café apto por franja: 900–1 200 m: 85 ha · 1 200–1 500 m: **1 967 ha** · 1 500–1 800 m: 676 ha · 1 800–2 100 m: 321 ha · 2 100–2 300 m: 14 ha.
Lo común es café de 1 200–1 500 m; el de altura es escaso, como en la realidad. Más altura = maduración lenta = más azúcar y acidez.

```js
const factorCafe = h => h < 1000 ? 0.75 : h < 1300 ? 0.75 + 0.25 * (h - 1000) / 300   // 0,75 → 1,00
                     : h < 1800 ? 1.0 + 0.3 * (h - 1300) / 500                            // 1,00 → 1,30
                     : h <= 2100 ? 1.3 + 0.15 * (h - 1800) / 300 : 1.45 - (h - 2100) / 1000; // tope 1,45; helada arriba
const precio = ECO_PRECIO_CAFE * factorCafe(h) * (0.8 + 0.2 * hum);                   // neblina suma hasta 20 %
```

| Altura | Factor | Nombre para el jugador |
|---|---|---|
| < 1 300 m | 0,75–1,00 | «Café de valle» |
| 1 300–1 800 m | 1,00–1,30 | «Café de Lalaquiz» (la base, 22 S/kg) |
| 1 800–2 100 m | 1,30–1,45 | «Café de altura» |
| > 2 100 m | baja | riesgo de helada; no se recomienda |

Historia de origen: la Finca Limphoria (1 107 m) es la semilla del viaje; el reto del jugador es subir la ladera hasta 1 800–2 000 m, donde nace
el café «de descanso profundo» de neblina. Sugerencia de marca: «Limphoria Black Caramelo» = lotes 1 300–1 700 m (tostado medio, dulce);
«Chocolate italiano» = lotes 1 700–2 000 m (cuerpo denso que aguanta tostado oscuro).

Script reproducible: `scratchpad/gis/analisis.py` (fuera del repo), corre con `python3 analisis.py juego/`.
