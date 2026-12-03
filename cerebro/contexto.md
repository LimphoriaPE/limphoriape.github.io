# Contexto de Limphoria

## La marca
- **Limphoria**: café de especialidad de Lalaquiz, Huancabamba (Piura, Perú). Lema: «Del descanso profundo a la energía que transforma la rutina».
- Línea **Limphoria Black**: Caramelo (tostado medio) y Chocolate italiano (tostado oscuro).
- El dueño no es programador: **todo se explica en español simple**, en pasos cortos.
- Todo el texto que ven los clientes y jugadores va **en español**.
- **El celular es lo primero**: cada cambio se revisa en pantalla de celular (vertical para la tienda, horizontal para el juego) y luego en PC.

## El sitio (https://limphoriape.github.io)
- `tienda/`: tienda estática (HTML/CSS/JS sin dependencias). Pedido por WhatsApp. Escenas con scroll que cuentan el viaje del grano.
- `juego/`: «Vuelo de Origen», juego 3D con Three.js sobre el relieve real de Lalaquiz. App instalable (PWA), funciona sin internet, guarda la partida, multijugador por link (PeerJS) y economía de pueblos.
- La raíz solo tiene lo que GitHub y Google exigen; `index.html` lleva a `/tienda/` y `404.html` redirige links viejos.
- Se publica con GitHub Pages desde la rama `main`.

## Reglas al trabajar
- Antes de cambiar algo, revisa `cerebro/decisiones.md` y anota ahí cada decisión nueva del dueño.
- Publicar en `main` **solo cuando el dueño lo pide** («publícalo»). Mientras tanto, los cambios van en una rama aparte.
- Juego: cada vez que se publica un cambio, subir `VERSION` en `juego/sw.js` y agregar archivos nuevos a `ARCHIVOS`.
- Juego: el mundo se genera con una semilla (`azar` en `juego.js`). Código nuevo que construye cosas al cargar **no debe usar `azar`** o el mundo cambia de lugar (usar otra semilla y restaurarla, como hacen los mercados).
- Juego: anotar cada versión en `juego/README.md`.
- No copiar juegos ni marcas existentes: se puede inspirar en un género, pero el diseño es propio.
