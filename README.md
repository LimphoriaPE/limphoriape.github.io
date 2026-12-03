# Limphoria

Café de especialidad de Lalaquiz, Huancabamba (Piura). Este repositorio es todo lo que se ve en https://limphoriape.github.io

## Cómo está ordenado

| Carpeta | Qué hay | Dirección web |
|---|---|---|
| `tienda/` | La tienda: página principal, fichas de cada café, fotos, logos y su documentación | https://limphoriape.github.io/tienda/ |
| `juego/` | El juego «Vuelo de Origen»: código, terreno, texturas, sonidos, íconos, herramientas y documentación | https://limphoriape.github.io/juego/ |
| `cerebro/` | Para trabajar (no lo ven los clientes): contexto del proyecto, skills de Claude y prompts guardados | — |

Cada carpeta tiene su propio `README.md` que explica qué hay adentro y cómo cambiarlo.

## Archivos que se quedan afuera (y por qué)

GitHub Pages y Google los buscan en la raíz, así que no se pueden mover:

- `index.html`: lleva a la tienda. Quien entra a limphoriape.github.io (o escanea un QR viejo) llega a `/tienda/`.
- `404.html`: los links viejos (`/caramelo/`, `/chocolate-italiano/`, `/img/...`) se redirigen solos a su nuevo lugar dentro de `/tienda/`.
- `robots.txt` y `sitemap.xml`: para buscadores.
- `googlea03b6c4005414f63.html`: verificación de Google Search Console.
- `.nojekyll`: le dice a GitHub Pages que publique los archivos tal cual.
- `CLAUDE.md` y `.claude/`: Claude los busca en la raíz. Solo apuntan a `cerebro/`.

## Publicar cambios

```bash
git add -A
git commit -m "Qué cambiaste"
git push
```

Si cambias algo del juego, sube también el número de `VERSION` en `juego/sw.js` para que los celulares descarguen la versión nueva.
