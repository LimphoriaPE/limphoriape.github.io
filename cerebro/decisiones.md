# Decisiones tomadas (historial)

Lo que el dueño ya decidió. Claude lo lee antes de cambiar algo, para no deshacerlo.
Agrega una línea nueva cada vez que el dueño decida algo importante.

## Marca y tienda
- Estética de lujo: 80 % negro y 20 % blanco. Letras de la bolsa = estilo principal de títulos.
- Lema: «Del descanso profundo a la energía que transforma la rutina».
- Producto: **Limphoria Black** 250 g, arábica, cierre zip. Variedades **Caramelo** (tostado medio) y **Chocolate italiano** (tostado oscuro). Precio 18,90 con 10 % de descuento.
- Próximamente (con precio y nombre visibles): «Limphoria el Grinch» a 13,90 y una suscripción de 2 bolsas Black de 250 g al mes.
- Nada de leche en textos ni descripciones.
- Especificaciones como gráficos en blanco, negro y gris. «Proceso de preparación» corto: V60, filtrado.
- Escena final: título «Café que conecta historias» (todo con el mismo estilo y tamaño), QR que se deslizan a la derecha con flechas, sin contornos; el QR del juego dice «Explorar» (antes «Demo», 27 dic 2026).
- Menú de arriba: Ritual, Notas, Explorar (se quitó «Lotes»).
- Tarjetas de café: afuera solo foto, nombre, el grano centrado y «Añadir»; las especificaciones (tueste, minutos, grados, notas, arábica, cierre zip) van adentro, en la ficha de cada café (28 dic 2026).

## Juego «Vuelo de Origen»
- Relieve real de Lalaquiz con los nombres reales de los pueblos. Inicio: solo logo, «Simulador de topografía», Jugar y Ajustes.
- Sin cartel de «Finca Limphoria», sin nombre del clima, sin botón de mapa arriba, sin hoja de coca.
- La avioneta no se estrella. Vehículos: Kayo K2 Pro, YZ 125, Ford Raptor (interior en primera persona).
- Protagonista verde estilo Grinch (diseño propio). Mascota: tigre pequeño **Socio**; en la avioneta no se ve, en la Raptor va atrás, en la moto echado y a tamaño real.
- PC sin botones en pantalla; en celular, botones chicos. Velocímetro sin marco.
- Economía entre pueblos con arrieros, camiones y comerciantes en moto y burro (nunca en avión).

## Forma de trabajar
- Publicar solo cuando el dueño dice «publícalo».
- El dueño quiere pagar solo la suscripción de Claude: nada de servicios de pago extra sin preguntar.
- Tienda, escena 2 (cofre con granos): título «Energía que transforma la rutina» (3 dic 2026).
- Juego: Socio con aspecto de cachorro real de bengala (foto de referencia del dueño), tamaño real (3 dic 2026).
- Juego: familia de 2-3 cachorros de tigre salvajes en el monte (archivo tigreCachorro.js del dueño) (3 dic 2026).
- Juego: Socio va en el hombro (no en la espalda) y en la moto atravesado/horizontal (3 dic 2026).
- Juego: Ajustes con «Custom HUD» (mover, cambiar tamaño y quitar controles) y sensibilidad de cámara (3 dic 2026).
- Juego: los avisos del centro sin recuadro/contorno, y se quitó la barra de casillas de la alforja (3 dic 2026).
- Juego: el acomodo del Custom HUD del dueño es el de por defecto en celular, sin «Vista»; la barra del editor se puede mover (3 dic 2026).
- Juego: la pantalla de inicio con fondo todo negro (3 dic 2026).
- Juego: Socio usa el cuerpo del cachorro (tigreCachorro.js) y se quitaron los tigres salvajes; Socio es el único tigre (3 dic 2026).
- Juego: la barra de aliento (al correr) vuelve a su estilo fino y redondeado de antes; el velocímetro se queda en estilo bloques (3 dic 2026).
- Juego: botones transparentes de lujo (solo el símbolo); el velocímetro, altura, dinero y minimapa siguen en estilo bloques (3 dic 2026).
- Juego: el botón «Jugar» del inicio vuelve a su cápsula dorada de antes; el resto del inicio igual (3 dic 2026).
- Juego: en el inicio se quitó la tacita del logo, solo quedan las letras «Limphoria» (3 dic 2026).
- Juego: se probó una avioneta negra y luego una avioneta nueva «realista»; al dueño no le gustaron y se quedó la avioneta blanca de siempre (3 dic 2026).
- Juego: el botón de vehículos se cambió por uno de cámara; los vehículos se abren desde Ajustes (3 dic 2026).
- Juego: a la avioneta se sube desde cualquier lado; se daña solo si te estrellas a 150 km/h o más (reparación S/ 30 en la finca); más despacio no se rompe (4 dic 2026).
- Juego: se aplicó el paquete del dueño de ríos, cuencas y puentes (rampas sin escalón, tablero sobre el agua, cuencas con nombre en el mapa, piedras, totora y sonido del río) (4 dic 2026).
- Juego: se convierte en tycoon de haciendas por fases; fase 1 con 18 haciendas escondidas (sin marcar en mapa) que se descubren explorando, volando o por rumores; nombres inventados con toponimia regional, nunca nombres reales (10 dic 2026).
- Juego: el mapa llega solo a 2 772 m, así que la jalca es la franja más alta (2 300–2 772 m); no se inventan montañas (10 dic 2026).
- Juego: los documentos del tycoon van en `juego/docs/tycoon/` (la raíz solo lleva lo que piden GitHub y Google) (10 dic 2026).
- Juego: el dueño pidió geometría procedural, texturas PBR, dispersión atmosférica, nubes volumétricas detalladas, partículas en GPU y desenfoque de movimiento; se hizo todo en `juego/graficos/`, sin descargas ni pagos, con versión liviana para celular (26 dic 2026).
- Juego: el dueño pidió malla esculpida, esqueleto, ruido procedural, oclusión ambiental, sombras suaves, contorno de tinta, reflejo plano y luz de borde; van en la 4.29. El contorno de tinta viene en «Suave» por defecto y se cambia en Ajustes (26 dic 2026).
- Juego: el dueño pidió «Agrega física al juego»; se usa Jolt Physics (gratis, MIT) solo para objetos sueltos, sin cambiar el manejo ni el vuelo. Va en la 4.31 y se publica cuando él lo diga (27 dic 2026).
- Juego: el dueño pidió que las haciendas esparcidas fuera de los caseríos queden «igual a mi casa»; las 18 usan la casona de la finca, por fuera y por dentro. Va en la 4.33 y se publica cuando él lo diga (27 dic 2026).
- Juego: el dueño pidió «mapeo tonal»; se cambió la curva de color por una más natural (AgX) con brillo que se acomoda solo, en todas las calidades. Va en la 4.34 (27 dic 2026).
- Juego: el dueño pidió que el balcón esté «alrededor de toda la casa»; vale para la casona de la finca y las 18 haciendas. Va en la 4.35 (27 dic 2026).
- Juego: el dueño mandó una foto y pidió «Pon ese estilo de avioneta en mi juego»; la avioneta pasa a ser roja, de ala baja y larga con franjas claras, ruedas fijas y rueda de cola (reemplaza a la blanca). Va en la 4.36 y pidió publicarla apenas esté hecha (27 dic 2026).
- Marca: el dueño mandó su taza blanca con humo sobre negro y pidió que sea el ícono en todas las webs de Limphoria, «como una agencia». Reemplaza al grano de café (tienda) y a la taza dorada (juego). Un solo dibujo maestro en `cerebro/marca/`. Instalada, la tienda se llama «Limphoria» y el juego «Vuelo de Origen» (27 dic 2026).
- Juego: el dueño pidió mejorar los gráficos con geometría procedural, texturas PBR, dispersión atmosférica, desplazamiento, ruido, normales, modelado, luz, niebla, nieve y posproceso. La nieve queda siempre en las cumbres y, si se elige en Ajustes, en todas partes. Va en la 4.39 (27 dic 2026).
- Juego: el dueño vio en su celular puntos rotos en el cielo de noche y pidió «Elimina esos puntos del cielo»; se quitaron las estrellas y la Vía Láctea, queda la luna. No volver a ponerlas sin que lo pida. Va en la 4.39.1 (28 dic 2026).
- Juego: el dueño pidió «Quita todos los contornos que se vean como minecraft y dale otra interfaz en todo el juego»; se retira el estilo de bloques (también en velocímetro, altura, dinero y minimapa) y entra una interfaz café oscuro, crema y dorado, redondeada. Va en la 4.40 (28 dic 2026).
- Juego: el dueño pidió «Este dejalo como antes, esa línea blanca»: la línea de aliento (la que sale abajo al correr) queda blanca y fina, no dorada. Va en la 4.40.1 (28 dic 2026).
- Juego: el dueño pidió las ventanas como la de la tienda «a color blanco pero con un toque transparente»: todas las ventanas son blancas (85 % opacas abajo, 97 % en el título) con letra café. Va en la 4.41 (28 dic 2026).
- Juego: el dueño eligió las ventanas «Más transparente»: 66 % de blanco y letra más oscura. Va en la 4.41.1 (28 dic 2026).
- Juego: el dueño pidió un protagonista nuevo con acabado de agencia y eligió que fuera «un duende». Se diseñó el duende del café, original de Limphoria (piel tostada, barba de hojas de cafeto, poncho añil, sombrero de paja). No debe parecerse a personajes ajenos: sin pelaje verde. Va en la 4.42 y se publica cuando le guste (28 dic 2026).
- Juego: el dueño pidió «Quita el desenfoque»: se quitó el desenfoque de movimiento de todas las calidades y su ajuste. No volver a ponerlo sin que lo pida. Va en la 4.42.1 (28 dic 2026).
- Juego: el dueño precisó el desenfoque: «Ponle uno más mínimo y dejalo tal cual cuando vuelas». Volando, el de siempre; en tierra, casi sin notarse. Y pidió «detalla bien los gráficos»: más resolución en el celular cuando le sobra fuerza, y grano fino de cerca en suelo, muros y techos. Va en la 4.43 (28 dic 2026).
- Juego: el dueño pidió «Deja el desenfoque tal cual en todo tipo de vehículos»: desenfoque original en avioneta, moto, camioneta y burro; a pie, mínimo. Va en la 4.43.1 (28 dic 2026).
- Juego: el dueño pidió «tener muchos mundos así como minecraft (usa su mecánica)»: lista de mundos para crear, nombrar, entrar y borrar, cada uno con su semilla y su partida; solo la mecánica, sin su aspecto. Su mundo de Lalaquiz queda como el primero, intacto. Y pidió «aparecer en cualquier finca igual a la mía […] que cada una tenga también pista de aterrizaje y pueda aparecer con su avión». Va en la 4.44 (28 dic 2026).
- Juego: el dueño pidió «Me gusta pero que sea más práctico, corrige posibles errores»: un toque para jugar, menú con ocho accesos, el botón principal dice qué hará y «Atrás» cierra ventanas. Se corrigieron haciendas que se perdían al cambiar la calidad y viajes que no se retomaban. Va en la 4.45 (28 dic 2026).
