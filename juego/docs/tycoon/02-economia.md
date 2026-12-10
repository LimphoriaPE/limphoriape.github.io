# 02 · Economía de haciendas (Economista)

Escala: **1 día del juego = 24 min reales**. Precios en soles del juego (S/), escalados: la tierra cuesta ~1/40 de la real y el jornal ~1/2,
para que el ritmo se sienta. Todo se apoya en `mundo/economia.js`: se agregan productos a `ITEMS` y a `PERFILES` (prod/nec); la fórmula
de precios no cambia, salvo un **tope de precio** más bajo para los productos nuevos (ver §3).

## 1. Cadenas productivas
| Hacienda | Cadena (→ = proceso en la finca) | Se vende como (id) |
|---|---|---|
| Cafetal | cereza → *beneficio* (despulpar, fermentar, secar en tendal) → pergamino → (opcional *tostadora*: 1 kg perg. → 0,67 kg tostado) | `cafe_perg`, `cafe` |
| Cañaveral | caña → *trapiche* → panela; opcional *alambique*: 25 % de la caña → aguardiente | `panela`, `aguardiente` |
| Huerta (frutales) | granadilla, chirimoya, palta, plátano, naranja (sin proceso; perecibles) | `granadilla` `chirimoya` `palta` `platano` `naranja` |
| Chacra (panllevar) | maíz; papa y olluco; trigo y haba (sin proceso) | `maiz` `papa` `grano` |
| Estancia (vacunos) | leche diaria → *quesería*: mitad a mantecoso (6 L/u, madura 2 días), mitad a fresco (5 L/u); quesillo 4 L/u. Torete/vaca de saca → carne | `queso_m` `queso_f` `quesillo` `carne` |
| Majada (ovinos) | esquila cada 8 días → lana; saca → carne | `lana` `carne` |
| Corral (caprinos) | leche → *quesería* → queso de cabra (se vende como `queso_f`, +20 % de precio); saca → carne | `queso_f` `carne` |
| Galpón de cuyes | crianza (12 cuyes cada 6 días) | `cuy` |
| Mulas | **no son producto**: transporte propio (100 kg por mula, 2,5 m/s). Comprar: S/ 250 c/u | — |

Sin la mejora clave se vende la materia prima en la chacra a un acopiador, a precio fijo: cereza = **45 %** del valor en pergamino,
caña = **35 %** del de panela, leche en porongo = **S/ 1,20/L × 0,75**. Leche y caña **no** son ítems (no se cargan; se pierden).

**Café de altura**: el pergamino lleva la altura de su lote. `fAlt = clamp(1 + 0,0006·(alt − 1200), 0,8, 1,45)` → 900 m: 0,82 · 1 300 m: 1,06 · 1 600 m: 1,24 · 1 850 m: 1,39.

### Productos nuevos (10, máximo permitido)
| id | n (nombre) | u | p base S/ | kg | Quién lo produce (prod) | Quién lo necesita (nec) |
|---|---|---|---|---|---|---|
| `cafe_perg` | Café pergamino | kg | 12 | 1 | — (solo haciendas) | El Papayo, Chacchacal |
| `aguardiente` | Aguardiente de caña | botella | 10 | 1 | Chacchacal | La Laguna, Shuturume |
| `granadilla` | Granadilla | docena | 5 | 1,2 | Shuturume | El Papayo |
| `palta` | Palta | kg | 5 | 1 | San Juan de los Guayaquiles | El Papayo, La Santísima Cruz |
| `maiz` | Maíz | kg | 2 | 1 | Papayal Bajo | Tunal, La Laguna, Papayal Bajo*, La Sma. Cruz |
| `papa` | Papa y olluco | kg | 1,5 | 1 | La Santísima Cruz | El Papayo, Los Ranchos, S. Martín, Maray, S. Juan |
| `grano` | Trigo y haba | kg | 3 | 1 | La Santísima Cruz | Los Ranchos, Sapse, Maray Chico |
| `carne` | Carne | kg | 14 | 1 | — | El Papayo, Tunal, Shuturume |
| `lana` | Lana de oveja | kg | 7 | 1 | — | San Martín de Pajonal, San Juan |
| `cuy` | Cuy | u | 22 | 1 | Maray Chico | El Papayo, Chacchacal |
*En Papayal Bajo quitar `maiz` de nec si se pone en prod.

## 2. Tabla por tipo de hacienda
Precio de compra = `precio_ha × ha × aptitud × (fAlt solo café) × 1,15^(haciendas del mismo tipo ya compradas)`. Aptitud 0,3 (abandonada) a 1,0.
Rendimiento real de una cosecha = `rend/ha × ha × (0,6 + 0,4·aptitud) × (1 − 0,02·cosechas desde la última renovación)`.

| Tipo | S/ por ha (apt. 1) | Peones/ha | Ciclo (días) | Rendimiento por ha y cosecha | Mejora clave S/ | Otras mejoras S/ |
|---|---|---|---|---|---|---|
| Cafetal | 450 | 1,0 | 3 | 20 kg pergamino | beneficio 350 | tostadora 600 (no simulada) |
| Cañaveral | 300 | 0,8 | 4 | 50 atados de panela | trapiche 500 | alambique 400 |
| Huerta | 375 | 0,7 | 4 | 9 doc granadilla · 18 chirimoyas · 11 kg palta · 18 manos plátano · 7 doc naranja | — | — |
| Chacra | 225 | 0,8 | 2 | 27 kg maíz · 36 kg papa · 9 kg trigo/haba | — | — |
| Estancia | 200 | 0,1 | 1 (leche) / 15 (crías) | 0,7 vacas/ha · 5,4 L/vaca/día (60 % ordeña) · 60 kg carne por saca | quesería 450 | establo 300 (+30 % leche), corral 200 |
| Majada | 100 | 0,05 | 8 (lana) / 16 (crías) | 2 ovejas/ha · 1,35 kg lana/oveja · 14 kg carne por saca | — | corral 150 |
| Corral cabras | 100 | 0,06 | 1 | 1,2 cabras/ha · 0,7 L/cabra/día | quesería 300 | corral 150 |
| Galpón cuyes | 375 (fijo) | 1 peón | 6 | 11 cuyes | — | — |
Animales: vaca 380, oveja 90, cabra 110; la hacienda viene con el 40 % de su capacidad. Crías: +30 % del hato (ovejas +40 %) por ciclo; lo que pasa la capacidad va a carne.

**Costos fijos por día del juego** (se cobran a medianoche): jornal **S/ 20 por peón** × (1 + 0,10 × peones/10) (la mano de obra escasea) · capataz
S/ 40 por cada hacienda desde la 4.ª · predio **(0,15 % + 0,04 % × n.º de haciendas)** del valor de tierra+mejoras · mantenimiento 0,4 % de mejoras.
**Riesgos**: roya 12 % por cosecha de café (−35 %); brote en el ganado 4 %/día (−15 % del hato; con corral 1 %/día); cafetal/caña/huerta pierden
2 % por cosecha y se **renuevan** al llegar a −30 % pagando 40 % del valor de la tierra.

**Sitios** (12, finitos; mismo mundo para todos): Cafetal abandonado de Sapse (2 ha, 1 300 m, apt 0,32, **S/ 305**), Cafetal de Los Ranchos (4 ha, 900 m),
Cafetal de Shuturume (6 ha, 1 600 m), Finca alta de La Sma. Cruz (8 ha, 1 850 m), Trapiche del Tunal (5 ha), Cañaveral de Guayaquiles (8 ha),
Huerta de Papayal Bajo (4 ha), Chacra de Maray (4 ha), Estancia de La Laguna (12 ha), Majada de las cumbres (20 ha, 2 450 m), Corral de San Juan (10 ha),
Galpón de cuyes de La Laguna.

## 3. Precio de venta final y transporte
```
neto = Σ_u [ precioPueblo(id, stock_u) × 0,9 × fAlt ] − transporte − merma
precioPueblo = economia.js: p × tipo(.72 prod / 1.3 nec / 1) × clamp(√(eq/stock), .55, TOPE)   ; TOPE = 2,3 viejos, 1,5 nuevos
transporte(medio) = fijo + c × kg × km_recto × rodeo
  mula   : fijo 2  · c 0,020 · rodeo 1,25 · 2,5 m/s · ≤100 kg por mula · a cualquier pueblo
  camión : fijo 25 · c 0,006 · rodeo 1,35 · 9 m/s   · ≤900 kg · solo pueblos con carretera (El Papayo, Tunal, La Laguna, Los Ranchos, S. Martín, Sapse, Chacchacal)
  avioneta: fijo 45 por vuelo · ≤300 kg · solo de pista a pista; a Piura: café pergamino a p × 1,25 × 0,8 × fAlt
merma (perecibles: queso fresco, quesillo, frutas, papa) = 1 − 0,5^(horas_guardado/24)
```
Cada unidad vendida sube el stock del pueblo y baja la siguiente (igual que `cotizar`). Además el pueblo deja de comprar si su
**riqueza** no alcanza o su stock llega a 3·eq. Productos nuevos: consumo del pueblo ×0,3 (gastan menos de esto que de pan o arroz).
**Acopiador de la cooperativa** en El Papayo (dinero que entra de afuera, con cupo diario): pergamino 120 kg, carne 50, lana 60, aguardiente 30 a p × 0,95 (× fAlt).

Saturación medida (`saturacion.py`, venta de golpe en un pueblo; precio de la *siguiente* unidad):
| Pueblo · producto | tras 10 | tras 50 | tras 100 | tras 200 | promedio |
|---|---|---|---|---|---|
| El Papayo · pergamino (base 12) | 21,1 | 19,3 | 13,8 | 9,9 | 15,0 |
| Tunal · maíz (base 2) | 3,2 | 2,2 | 1,7 | 1,35 | 2,0 (solo compró 170) |
| La Laguna · aguardiente (base 10) | 12,8 | 9,7 | 7,9 | 6,8 | 9,2 (solo 150) |

## 4. Crédito: Caja Rural «Señor de la Exaltación» (nombre inventado)
- **Límite** = S/ 300 + 50 % × (70 % del valor de haciendas, mejoras y animales). Requiere reputación ≥ 40. Un préstamo a la vez.
- **Interés 1,2 % por día del juego** (compuesto, ~ S/ 3,6/día por cada 300). **Plazo 12 días**; cuota diaria = deuda / días que faltan.
- Si a medianoche no hay caja para la cuota (+ S/ 50 de colchón) se suma un día de **mora** (+0,5 % de recargo). Avisos a los 2 y 4 días.
- **5 días de mora → embargo**: la caja rural remata la hacienda de menor valor al 70 %; paga la deuda y devuelve el resto.
  En la simulación: 3 embargos en 20 partidas (el jugador avaro que se endeuda para la 5.ª hacienda).

## 5. Equilibrio y simulación
Script: `/tmp/claude-0/-home-user-limphoriape-github-io/e7cca76d-9f81-5e45-8f4d-d6b321803582/scratchpad/eco/sim.py` (+ `saturacion.py`, `params.json`, `resultados.txt`).
Modelo: 1 paso = 1 h del juego; 13 pueblos con la fórmula de `economia.js` (eq, √, ×0,9, tope 3·eq, riqueza que se regenera; arrieros NPC
aproximados como reposición del 50 % del consumo). El jugador comercia a mano (S/ 2,5 + 1,2 %·caja por minuto, máx. +3,5; rinde menos
con más haciendas que atender), compra la hacienda de mejor retorno, pone la mejora clave, corral y animales, vende 4 veces al día al
mejor pueblo neto de transporte. Mediana de 20 partidas, 20 h reales (50 días del juego):

| Hora real | Sin crédito: patrimonio | Haciendas | Ganancia/h | Con crédito: patrimonio | Deuda | Ganancia/h |
|---|---|---|---|---|---|---|
| 1 | 363 | 1 (min 56) | 313 | 191 | 217 | 141 (compró al min 20) |
| 3 | 793 | 1 | 215 | 803 | 102 | 306 |
| 5 | 1 700 | 2 | 454 | 1 733 | 168 | 465 |
| 8 | 5 717 | 4 | 1 422 | 5 677 | 73 | 1 546 |
| 10 | 9 385 | 5 | 1 834 | 9 239 | 1 628 | 1 781 |
| 12 | 14 636 | 6 | 2 626 | 14 749 | 977 | 2 755 |
| 16 | 38 530 | 12 (todas) | 7 024 | 38 299 | 1 847 | 7 126 |
| 20 | 64 143 | 12 | ~6 400 (prom. 16–20 h) | 66 314 | 0 | ~7 000 |

Crecimiento por hora: ~60 % (h 3–8) → ~30 % (h 10–16) → ~8–20 % (h 16–20): **crece pero se frena**; al acabarse la tierra la curva pasa de
exponencial a lineal (~6 000 S/ por hora real). Sumideros acumulados (promedio 20 h): jornales 32 300 · predio 3 100 · transporte 2 200 ·
mantenimiento 400 · interés 400 · enfermedad 130 · renovación 120 = **≈ 39 % de las ventas** (98 900). Precio logrado / base: productos nuevos
≈ 1,7× (topan en 1,5 × 1,3 nec × 0,9), pergamino de altura 2,4×.
**Pendiente para después de las 16 h** (sobra caja): gastos de prestigio (tostadora, marca propia Limphoria, avioneta mejor, obras para el
pueblo que suben su riqueza) para que la caja no se acumule sin uso.

## 6. Parámetros recomendados (copiar a `mundo/haciendas.js`)
```js
export const ECO_HACIENDAS = {
  itemsNuevos: {
    cafe_perg: { n: 'Café pergamino', u: 'kg', i: '🫘', p: 12, kg: 1 }, aguardiente: { n: 'Aguardiente de caña', u: 'botella', i: '🍶', p: 10, kg: 1 },
    granadilla: { n: 'Granadilla', u: 'docena', i: '🟠', p: 5, kg: 1.2 }, palta: { n: 'Palta', u: 'kg', i: '🥑', p: 5, kg: 1 },
    maiz: { n: 'Maíz', u: 'kg', i: '🌽', p: 2, kg: 1 }, papa: { n: 'Papa y olluco', u: 'kg', i: '🥔', p: 1.5, kg: 1 },
    grano: { n: 'Trigo y haba', u: 'kg', i: '🌾', p: 3, kg: 1 }, carne: { n: 'Carne', u: 'kg', i: '🥩', p: 14, kg: 1 },
    lana: { n: 'Lana de oveja', u: 'kg', i: '🧶', p: 7, kg: 1 }, cuy: { n: 'Cuy', u: 'u', i: '🐹', p: 22, kg: 1 },
  },
  topeNuevos: 1.5, consumoNuevos: 0.3,
  tipos: {
    cafe:     { ha: 450, peon: 1.0,  ciclo: 3, rinde: { cafe_perg: 20 }, mejora: ['beneficio', 350], sinMejora: 0.45, extras: { tostadora: 600 } },
    cana:     { ha: 300, peon: 0.8,  ciclo: 4, rinde: { panela: 50 }, mejora: ['trapiche', 500], sinMejora: 0.35, extras: { alambique: 400 }, alambique: 0.25 },
    frutales: { ha: 375, peon: 0.7,  ciclo: 4, rinde: { granadilla: 9, chirimoya: 18, palta: 11, platano: 18, naranja: 7 } },
    panllevar:{ ha: 225, peon: 0.8,  ciclo: 2, rinde: { maiz: 27, papa: 36, grano: 9 } },
    vacuno:   { ha: 200, peon: 0.1,  ciclo: 1, cabHa: 0.7, cab: 380, leche: 5.4, ordena: 0.6, mejora: ['queseria', 450], sinMejora: 0.75, extras: { establo: 300, corral: 200 }, crias: [15, 0.3], carneSaca: 60 },
    ovino:    { ha: 100, peon: 0.05, ciclo: 8, cabHa: 2, cab: 90, lana: 1.35, extras: { corral: 150 }, crias: [16, 0.4], carneSaca: 14 },
    caprino:  { ha: 100, peon: 0.06, ciclo: 1, cabHa: 1.2, cab: 110, leche: 0.7, mejora: ['queseria', 300], sinMejora: 0.6, extras: { corral: 150 }, crias: [15, 0.3], carneSaca: 12 },
    cuyes:    { fijo: 375, peon: 1, ciclo: 6, rinde: { cuy: 11 } },
  },
  cabInicial: 0.4, escalaPrecio: 1.15, mula: 250,
  fAlt: { base: 1200, k: 0.0006, min: 0.8, max: 1.45 },
  costos: { jornal: 20, jornalSube: 0.10, capataz: 40, capatazDesde: 4, predio: 0.0015, predioPorHacienda: 0.0004, mantenimiento: 0.004 },
  riesgos: { roya: [0.12, 0.35], brote: [0.04, 0.15], conCorral: 0.25, envejece: 0.02, renovarEn: 0.30, renovarCuesta: 0.40 },
  transporte: { mula: { fijo: 2, kgkm: 0.02, rodeo: 1.25, vel: 2.5, kg: 100 }, camion: { fijo: 25, kgkm: 0.006, rodeo: 1.35, vel: 9, kg: 900 },
                avioneta: { fijo: 45, kg: 300, piura: 1.25, piuraVolumen: 0.8 } },
  acopiador: { pueblo: 'El Papayo', factor: 0.95, cupoDia: { cafe_perg: 120, carne: 50, lana: 60, aguardiente: 30 } },
  merma: { vidaMedia: 24, ids: ['queso_f', 'quesillo', 'platano', 'granadilla', 'chirimoya', 'papa'] },
  credito: { base: 300, fraccion: 0.5, tasacion: 0.7, interesDia: 0.012, plazoDias: 12, colchon: 50, recargoMora: 0.005, embargoDias: 5, remate: 0.7, repMin: 40 },
};
```
Nota de integración: agregar ítems a `ITEMS` cambia `BIENES`; la economía usa `Math.random` (no `azar`), así que el mundo no se mueve.
Las partidas viejas reciben el stock de los nuevos productos solas (`usar()` completa lo que falta).
