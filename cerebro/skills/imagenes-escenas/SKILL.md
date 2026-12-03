---
name: imagenes-escenas
description: Prepara prompts para crear fotos nuevas de las escenas de la tienda Limphoria con otra IA de imágenes, manteniendo la continuidad visual. Úsala cuando el dueño quiera fotos o escenas nuevas.
---

# Fotos nuevas para las escenas

1. Lee `cerebro/prompts/imagenes-escenas.md`: ahí están las reglas de continuidad (imágenes de referencia, luz, encuadre) y los prompts que ya funcionaron.
2. Escribe el prompt nuevo **siguiendo el mismo formato** y dale al dueño:
   - qué imágenes de referencia subir,
   - el prompt listo para copiar,
   - el tamaño y la proporción que necesita la escena.
3. Cuando el dueño traiga la foto: guárdala en `tienda/img/` (versión grande y versión `-m` liviana para celular, en JPG optimizado) y conéctala en `tienda/index.html`.
4. Si el prompt funcionó bien, agrégalo a `cerebro/prompts/imagenes-escenas.md` para la próxima vez.
