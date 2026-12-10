# GDD · Limphoria Tycoon de haciendas

Documento único que junta el trabajo del equipo. Los detalles de cada tema están en sus documentos:
01 geografía · 02 economía · 03 sistemas · 04 narrativa · 05 arte · 06 técnica · 07 interfaz · 08 pruebas.

## Idea
Además de volar, caminar y comerciar entre pueblos, el jugador puede **descubrir, comprar y hacer producir haciendas** en el relieve real de Lalaquiz.
Regla cero: no se rompe nada de lo que ya funciona (vuelo, pueblos, economía, nado y pesca, salas, PWA, guardado y modo sin internet).

## Principio rector: positivismo geográfico
Cada sitio tiene altura, pendiente, distancia al agua, temperatura (`28 − 6·(h−300)/1000`), humedad y suelo (aluvial, franco, pedregoso, andosol).
Cada actividad tiene su piso ecológico y su aptitud de 0 a 1:

| Piso | Altura | Actividades |
|---|---|---|
| Valle seco | 315–900 m | caña y panela, frutales, cabras en quebradas secas |
| Valle templado / cafetales | 900–1 800 m | café, mixta (café y plátano) |
| Ladera media | 1 800–2 300 m | panllevar (papa), vacas lecheras |
| Jalca (pajonal) | 2 300–2 772 m | ovejas, ganado |

El mapa real llega solo a 2 772 m, así que la jalca es la franja más alta y no se inventan montañas.
**El café de altura vale más**: su calidad va de ×0,75 (bajo 1 000 m) a ×1,45 (hacia 2 100 m), y la humedad ayuda.
**El transporte cuesta según la distancia y el medio**: el acopiador paga al toque pero 70 %, el arriero con mulas cobra poco y tarda (2,5 km/h), y la avioneta llega en 1 h pero cuesta mucho más.

## Haciendas (fase 1: hecha)
- **18 haciendas**, generadas con semilla propia (`0x7C0FFEE`). Nunca usan `azar()`, así que el mundo no se mueve y todos los jugadores de una sala ven las mismas.
- **Exclusiones**:
  - 700 m de El Papayo y 350 m de cada caserío.
  - 500 m de la finca y la pista.
  - 110 m del río y 45 m de los caminos.
  - 900 m entre haciendas.
  - Casa en pendiente manejable; las cabras toleran más.
- **Ubicación**: cada tipo tiene una cuota y toma los sitios de mejor aptitud.
- **Nombres**: inventados con piezas de toponimia regional (relieve, árboles, santos, raíces quechuas, sufijos norteños), filtrados contra caseríos y topónimos reales.
- **Datos de cada una**: hectáreas, piso, aptitud, valor, dueño y mayordomo.
- **Estados**: abandonada (30 % del valor, hay que rehabilitarla), en venta, o con dueño (×1,3).
- **No salen en el mapa ni en el minimapa** hasta descubrirlas: a pie (120 m), volando bajo encima (menos de 300 m sobre ella) o por rumor de un mercado. El rumor deja un círculo aproximado en el mapa.
- **Catastro personal**: pestaña del inventario (tecla K en PC).

## Producción y ganado
- Rinde = hectáreas × tasa × cuidado × aptitud.
- El cuidado depende de los peones contratados frente a los necesarios. Solo, el dueño rinde 15 %.
- Jornal S/ 20 por peón al día; con dos días sin pago, la gente se va.
- Lo producido llega a una **bodega** de 300 kg; cuando se llena, se detiene la producción.
- **Roya** en los cafetales: 3 % por día. Baja el rinde a 30 % hasta que se fumiga.
- **Ganado** (vacas, ovejas, cabras):
  - **Nacen** crías si hay pasto y agua.
  - **Envejecen**: con el hato viejo, producen menos y se mueren más.
  - **Se enferman** más sin pasto, sin agua o sin quien las cuide; el curador las sana.
  - Cada animal se puede comprar y vender.
- **Producción sin conexión**: hasta 4 h reales, a la mitad. Al volver aparece el aviso «Mientras no estabas…».

## Dinero y progreso
- **Crédito de caja rural**: 1,2 % por día, 12 días. El tope sube con el nivel (S/ 1 500 → 50 000).
- **5 niveles de hacendado** por patrimonio: Peón con sueños, Chacarero, Finquero, Hacendado, Gran Hacendado de Lalaquiz. El nivel limita cuántas haciendas puedes tener.
- **Logros nuevos**: primera hacienda, explorador (5 descubiertas), contra la roya, sin deudas.
- **Primera hacienda**: hay abandonadas desde unos S/ 1 300, que se compran con el crédito inicial.

## Interfaz
- **Panel «Hacienda»** en la puerta de la casona, con pestañas Resumen · Cosecha · Ganado · Peones · Vender.
  - Máximo 3–4 acciones por pestaña.
  - En celular horizontal es una hoja a la derecha.
- **Aviso de hallazgo**: dos líneas, sin recuadro.
- Sin botones nuevos en el HUD.

## Arte
- Casona de adobe con zócalo de piedra que absorbe la pendiente, corredor, techo de teja y tendal sobre pirca.
- Cultivo según el tipo: cafetos con guabas de sombra, caña con trapiche, naranjos, surcos de papa o corral con animales.
- Letrero de color: gris abandonada (sin techo), rojo en venta, marrón con dueño, verde tuya.
- 3 piezas por hacienda; se ocultan a más de 900 m (600 m en Baja).

## Fases siguientes
- **Fase 2**:
  - Ofertas y regateo con dueños NPC.
  - Productos nuevos de la economía (café pergamino, lana, papa, carne, cuy… ver 02) vendibles en pueblos.
  - Trapiche, beneficio y quesería como mejoras.
  - Mulas propias, camión, helada y sequía, cuyes, aviso de compras en salas multijugador.
- **Fase 3**:
  - Capataz y embargo.
  - Marca Limphoria de exportación.
  - Grandes gastos de final de juego (tostadora, obras para los pueblos).

## Pendiente del dueño
- Revisar la lista negra de nombres reales y los santos patronos de cada caserío (04).
