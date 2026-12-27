# 03 · Sistemas Tycoon (diseño de juego)

Unidades: 1 h de juego = 1 min real; 1 día = 24 min. Dinero en soles (S/). Todo número es ajustable en una sola tabla `TYCOON_CFG` (módulo nuevo `mundo/haciendas.js`).

## 1. Bucle principal
```
explorar → descubrir → registrar (catastro) → comprar → elegir producción → contratar peones
   → producir (tiempo) → cosechar/acopiar → transportar → vender → reinvertir ↺
```
| Paso | Cómo se hace | Regla concreta |
|---|---|---|
| Descubrir | a) avioneta a < 300 m sobre el suelo y < 250 m en horizontal del letrero; b) a pie a < 60 m; c) rumor en mercado | Rumor: hablar con comerciante de un pueblo, 1 rumor/día/pueblo, cuesta S/ 5, marca en el mapa un círculo de 400 m (hay que ir a verla). |
| Registrar | Automático al descubrir: aviso «Nueva hacienda en tu catastro: Hacienda Los Alisos (café, 1 450 m)» | El catastro es una lista + íconos en el mapa (gris = vista, verde = tuya). |
| Comprar | En el panel de la hacienda: contado o crédito | Ver §2 y §3 (tope de crédito por nivel). |
| Producción | Elegir 1 cultivo/crianza según aptitud (piso por altura) | Tabla abajo. Cambiar de producción reinicia el ciclo. |
| Peones | Contratar 1–N (S/ 15/día cada uno, se descuenta a medianoche) | Rinde = base × min(1, peones / peones_necesarios). Sin pago 2 días → se van. |
| Producir | Avanza con el reloj del juego (`ECO.paso` o un `TYCOON.paso(dt)` propio) | Ciclo por producto (tabla). |
| Cosechar/acopiar | Al terminar el ciclo la cosecha va al **almacén de la hacienda** (tope 300 kg o 60 unid. × nivel de almacén) | Si el almacén está lleno, la producción se detiene. Lo perecible (queso fresco) pierde 10 %/día. |
| Transportar | Cargar en: mula (40 kg, alquiler S/ 10/viaje), camioneta (300 kg), camión propio (1 200 kg, nivel 3), avioneta (80 kg, solo a la pista) | Inventario del vehículo = el que ya usa el juego para fletes. |
| Vender | En pueblos con `ECO.vender(pueblo, id, q)` | Vender mucho baja el precio (ya existe): obliga a repartir entre pueblos. |
| Reinvertir | Mejoras, hectáreas, más haciendas, ganado | Ver §3. |

**Aptitud por piso** (usa `altura(x,z)` del letrero; productos de `ITEMS` existentes):
| Piso | Altura | Opciones | Ciclo | Rinde por ha (con peones completos) | Peones/ha |
|---|---|---|---|---|---|
| Valle del río | 315–900 m | caña → panela · plátano · arroz | 4 d · 2 d · 5 d | 40 atados · 60 manos · 120 kg | 1 |
| Cafetales | 900–1 900 m | café · naranjas · chirimoya | 6 d · 3 d · 4 d | 35 kg · 40 doc · 50 unid | 1,5 / 1 / 1 |
| Bosque de neblina | 1 900–2 450 m | ganado lechero → queso fresco/quesillo | 1 d | 6 quesos/vaca | 1 cada 5 vacas |
| Pajonal de las cumbres | 2 450–2 772 m | ganado → queso mantecoso | 2 d | 5 quesos/vaca | 1 cada 6 vacas |
Producto fuera de su piso: rinde × 0,4 (se permite, pero se avisa «No es buena tierra para esto»).
Hacienda típica: 2–8 ha (o 4–15 vacas). Ganancia esperada de una hacienda chica bien llevada: S/ 300–600 por día de juego.

## 2. Estados de hacienda
| Estado | Se ve en el mundo | Precio | Qué puede hacer el jugador |
|---|---|---|---|
| **Abandonada** | Casona como la de la finca, letrero gris | S/ 600–2 500 (≈ 30 % del valor) | Comprar. Luego **rehabilitar**: S/ 80/ha + 2 días de juego con peones; hasta entonces rinde 0. |
| **En venta** | Letrero «SE VENDE» rojo, casa sana | Valor = ha × precio_ha(piso) × (1 + mejoras) | Comprar al precio. Regatear 1 vez: −5 % a −15 % según reputación. |
| **Con dueño NPC** | Casa con humo, peones NPC, letrero con nombre («Don Eusebio») | Oferta mínima = valor × 1,3 | Ofertar (acepta si oferta ≥ valor × (1,3 − 0,05 × reputación/20)); o esperar: cada día 3 % de probabilidad de que pase a «En venta», 10 % tras una mala cosecha por evento. |
| **Tuya** | Letrero verde con tu nombre, bandera Limphoria | — | Panel completo (§4). Vender a un NPC: 80 % del valor. |
precio_ha: valle S/ 500, cafetales S/ 900, neblina S/ 700, pajonal S/ 400 (vaca: S/ 350 aparte).
Al inicio: ~40 % abandonadas, 25 % en venta, 35 % con dueño NPC (decidido con semilla propia `SEMILLA_HACIENDAS`, no `azar`).

## 3. Progresión: 5 niveles de «Hacendado»
Nivel = el mayor alcanzado por **patrimonio** (dinero + valor de haciendas + ganado − deuda) **o** por su hito.
| Nivel | Nombre | Patrimonio | o hito | Desbloquea |
|---|---|---|---|---|
| 1 | Peón con sueños | inicio | — | Rumores, comprar abandonadas, crédito hasta S/ 1 500 (2 %/día, plazo 10 días), mula |
| 2 | Chacarero | S/ 5 000 | 1ª cosecha vendida | Crédito S/ 6 000, **trapiche** (caña → panela ×1,5 valor), almacén nivel 2, hasta 3 haciendas |
| 3 | Finquero | S/ 20 000 | 3 haciendas | Crédito S/ 20 000, **beneficio de café** (café lavado: precio ×1,4), **camión propio** (S/ 12 000), capataz (cobra 10 % y cosecha solo) |
| 4 | Hacendado | S/ 60 000 | 1 hacienda en cada piso | Crédito S/ 50 000, **quesería** (leche → mantecoso/rompope ×1,6), comprar a NPC con −0,1 en la oferta mínima, hasta 8 haciendas |
| 5 | Gran Hacendado de Lalaquiz | S/ 150 000 | 500 kg de café beneficiado vendidos | **Marca Limphoria de exportación**: el café se vende en la Finca Limphoria a S/ 45/kg fijo (tope 200 kg/día), placa en la plaza de El Papayo |
Crédito: si vence sin pagar, recargo 10 % y no se presta más hasta saldar; tras 5 días vencido, el banco embarga la hacienda de menor valor.

**Logros** (aviso + guardado en `E.logros`): «Primer surco» (comprar 1 hacienda) · «Desde el aire» (descubrir 5 sobrevolando) · «Arriero» (llevar 200 kg a otro pueblo en mula) · «Sin deudas» (pagar un crédito antes de plazo) · «Contra la roya» (salvar un cafetal con fumigación) · «Cuatro pisos» · «Fiesta grande» (vender 100 unid. en fiesta patronal) · «Catastro completo» (descubrir todas).

## 4. Interacción en el mundo
- Al estar a < 8 m del letrero o la puerta de la casa aparece el aviso «E · Hacienda Los Alisos» (en celular, el botón **Usar** se ilumina). Pulsar abre `aside.panel` (pausa el juego, como las tiendas).
- Regla de pantalla: **cabecera** (nombre, estado, piso, altura) + **1 línea de datos** (progreso del ciclo en barra, almacén x/y, peones) + **máx. 4 botones de 44 px**. Lo demás va en sub-pantallas con «← Volver».
| Pantalla | Botones |
|---|---|
| No tuya | Comprar al contado · Comprar a crédito · Ofertar / Regatear · Salir |
| Tuya (principal) | Cosechar / Cargar al vehículo · Producción · Peones · Mejoras |
| Producción | 3 opciones del piso (con ícono y «S/ por día» estimado) · Volver |
| Peones | − · + · Pagar ahora · Volver |
| Mejoras | Ampliar +1 ha · Almacén · Planta (trapiche/beneficio/quesería según nivel) · Volver |
- Desde el mapa/catastro se ve el estado de todas tus haciendas, pero **acciones solo en persona** (obliga a viajar; nivel 3 el capataz cosecha solo).

## 5. Eventos (sorteo una vez al amanecer, semilla propia por día: `hash(día, idHacienda)`)
| Evento | Dónde | Probabilidad/día | Aviso previo | Efecto | Defensa |
|---|---|---|---|---|---|
| Helada | Pajonal y neblina > 2 200 m | 4 % (meses fríos ×2) | Tarde anterior: «Cielo despejado, se viene helada» | −40 % leche ese día, −30 % cultivo en curso | Establo (mejora S/ 1 500): anula |
| Sequía | Valle < 900 m | 1 evento de 4 días, 15 % por semana | 1 día antes | Ciclo +50 % de tiempo | Acequia (S/ 1 200): reduce a +15 % |
| Roya del café | Cafetales | 3 % por hacienda de café | Hojas amarillas en el modelo 3D | Pierde 10 %/día del ciclo hasta tratar | Fumigar en el panel: S/ 40/ha, cura en el acto |
| Enfermedad del ganado | Neblina y pajonal | 2 % | Vaca echada | −1 vaca cada 2 días | Veterinario en El Papayo: S/ 60 por hacienda |
| Fiesta patronal | Un pueblo al azar (semilla fija) | 1 por semana de juego, dura 2 días | Cartel 2 días antes en el mapa | Demanda ×2 de rompope, queso, pan, panela; precio +30 % | Llevar mercancía a tiempo |
Nunca más de 1 evento malo a la vez por hacienda. Los eventos se guardan en `E.tycoon.eventos` para no repetirse al recargar.

## 6. Juego cerrado (producción offline)
- Al abrir, `horas = min((ahora − E.tycoon.ultimaVez) / 60 000, 8)` → máximo **8 h de juego** (8 min reales) acumuladas.
- Se simula en pasos de 1 h con rinde ×0,5, **sin eventos**, sin pagar ni perder peones, y la cosecha se detiene si el almacén se llena.
- Los créditos **no** corren offline (nadie pierde una hacienda por no jugar).
- Al entrar: cartel «Mientras no estabas: +24 kg de café en Los Alisos, +12 quesos en Pampa Grande».
- Reloj del celular adelantado: si `ahora < ultimaVez` o salto > 30 días, se ignora (0 h).

## 7. Multijugador (sin servidor)
- Haciendas generadas con `SEMILLA_HACIENDAS` fija: todos ven las mismas en el mismo lugar con el mismo precio base.
- Cada jugador tiene **su** catastro, compras, dinero y producción en **su** guardado. No hay propiedad compartida ni arbitraje.
- En sala, cada cliente envía por PeerJS (mensaje nuevo `tycoon`, cada 10 s o al comprar) la lista corta `[[idHacienda, nombre], …]`.
- Los demás pintan sobre esa hacienda un letrero azul «Hacienda de Rosa (en esta sala)». Solo es visual: tú puedes tenerla también en tu mundo.
- Si dos compran la misma, ambos la conservan (cada uno en su partida); el letrero dice «De Rosa y tuya». Sin conflictos ni trampas que resolver.
- Extra barato: botón «Llevar carga de un amigo» = flete normal pagado al que transporta (fase 3).

## 8. Fases
**Fase 1 · MVP (implementar ya, 1 módulo nuevo + ~20 líneas en `juego.js`)**
- **12 haciendas** fijas (3 por piso) con letrero y casa simple (reusar casas de adobe), semilla propia.
- Descubrir: a pie < 60 m y avioneta < 300 m de altura. Catastro en el mapa (gris/verde). Sin rumores.
- Estados: **abandonada y en venta** solamente (sin dueños NPC).
- Comprar al **contado** y **crédito único nivel 1** (S/ 1 500, 2 %/día, 10 días, sin embargo: solo bloquea nuevos créditos).
- Producción: **1 opción principal por piso** (panela, café, queso fresco, queso mantecoso) + peones (−/+), ciclo, almacén fijo 300 kg.
- Acopiar: botón «Cargar» al inventario del jugador/vehículo actual; vender con la economía que ya existe.
- Mejora única: «Ampliar +1 ha».
- **Niveles 1–3** por patrimonio (sin plantas), 4 logros, **producción offline 8 h**.
- Eventos: solo **roya** y **fiesta patronal**.
- Guardado: `E.tycoon = {catastro:[], propias:{}, credito:null, nivel:1, logros:[], ultimaVez:0}` en `estadoInicial()`.
- Multijugador: no se toca en el MVP.
- Criterio de éxito: desde S/ 50, un jugador compra su 1ª hacienda en < 20 min reales y llega a nivel 2 en ~1 h.

**Fase 2**: dueños NPC con ofertas, rumores en mercados, 3 opciones por piso, trapiche y beneficio de café, camión propio, niveles 4–5, helada/sequía/enfermedad, letreros de dueño en salas.
**Fase 3**: quesería y marca Limphoria de exportación, capataz, embargo, logros completos, fletes entre amigos, equilibrio fino con datos reales de partidas.
