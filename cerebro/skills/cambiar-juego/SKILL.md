---
name: cambiar-juego
description: Agrega o cambia algo del juego Vuelo de Origen (carpeta juego/): mecánicas, vehículos, pueblos, economía, interfaz, textos. Úsala para cualquier pedido sobre el juego.
---

# Cambiar el juego

Lee `juego/README.md` (mapa de carpetas e historial de versiones) antes de tocar código.

## Cómo está hecho
- Three.js 0.160 en módulos, sin compilar. Librerías guardadas en `juego/lib/` (importmap en `juego/index.html`).
- `juego/juego.js` es el centro: estado de la partida `E` (se guarda), jugador `J`, avioneta, vehículos, pueblos, tiendas, paneles, mapa y bucle `cuadro()`.
- 1 hora del juego = 1 minuto real. Con un panel abierto (`.panel`) el juego se pausa.
- Guardado: `core/guardado.js` (clave `limphoria-partida`). Campos nuevos en `E`: agrégalos a `estadoInicial()`; las partidas viejas los reciben solas.
- Economía de pueblos: `mundo/economia.js`. Multijugador: `multiplayer.js`. Apariencia: `juego.css` (distribución) + `interfaz.css` (colores, formas y letra).

## Reglas
1. **Semilla del mundo**: `azar()` genera el mundo en orden. Código nuevo que se construye al cargar no debe llamar a `azar()` (ni a `persona()`/`animal()` que lo usan) sin guardar y restaurar `semilla`, o se mueven casas y árboles.
2. **Español** en todo texto visible. **Celular primero**: botones de al menos 44 px, nada tapado por los controles táctiles.
3. Lo que se construye en el mundo y no se mueve se funde con `fusionarEstaticos()` (crea antes); lo que se mueve, después.
4. Archivo nuevo → agrégalo a `ARCHIVOS` en `juego/sw.js`.
5. Expón lo necesario en `window.__juego` para poder probarlo.
6. Prueba con la skill `probar-juego`, anota la versión en `juego/README.md`, haz commit en una rama y publica solo si el dueño lo pide.
7. Diseño propio: se puede tomar un género como inspiración, pero no copiar personajes, logos ni gráficos de otros juegos.
