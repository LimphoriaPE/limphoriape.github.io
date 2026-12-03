---
name: publicar
description: Publica los cambios de Limphoria en la página (GitHub Pages, rama main) y verifica que estén en vivo. Úsala cuando el dueño diga «publícalo», «súbelo» o «ponlo en la página».
---

# Publicar Limphoria

Solo se publica cuando el dueño lo pide. Si no lo pidió, deja los cambios en una rama aparte y dile que escriba «publícalo».

## Pasos

1. **Revisa qué se va a publicar**: `git status` y `git log --oneline main..HEAD`. Cuéntale al dueño en una línea qué incluye.
2. **Si cambió algo del juego** (`juego/`):
   - Sube el número en `juego/sw.js`: `const VERSION = 'limphoria-vN'` → `vN+1` (si no se subió ya desde la última publicación).
   - Todo archivo nuevo que el juego carga debe estar en la lista `ARCHIVOS` de `juego/sw.js`.
   - Anota la versión en `juego/README.md`.
3. **Prueba antes de subir** (skill `probar-juego` para el juego; para la tienda, abre `tienda/` en celular 390×844 y revisa que no haya imágenes rotas ni errores).
4. **Une a main y sube**:
   ```bash
   git checkout main && git pull --ff-only origin main
   git merge --no-edit <rama>
   git push origin main
   ```
   Nunca uses `--force` en main.
5. **Verifica en vivo** (GitHub Pages tarda 1 a 2 minutos): pide con `curl` un archivo que cambió (con `?x=$RANDOM` para evitar caché) hasta ver el cambio. Para el juego, carga https://limphoriape.github.io/juego/ con Playwright y revisa que no haya errores.
6. **Avísale al dueño** en español simple: qué quedó publicado y, si cambió el juego, que recargue (o cierre y abra la app instalada).
