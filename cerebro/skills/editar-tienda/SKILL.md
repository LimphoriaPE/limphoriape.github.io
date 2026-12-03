---
name: editar-tienda
description: Cambia textos, precios, cafés, fotos o escenas de la tienda de Limphoria (carpeta tienda/). Úsala para cualquier pedido sobre la tienda o las fichas de producto.
---

# Editar la tienda

Todo está en `tienda/` (lee `tienda/README.md`).

## Dónde está cada cosa
- `tienda/index.html`: la tienda completa (portada, escenas con scroll, carta, pedido por WhatsApp, QR). Busca el texto exacto que el dueño quiere cambiar.
- `tienda/caramelo/`, `tienda/chocolate-italiano/`: fichas de producto, generadas con `tienda/herramientas/fichas.py`. Para un café nuevo, agrégalo a `FICHAS` en ese script, córrelo y súmalo a `sitemap.xml` (raíz) y a la carta en `index.html`.
- `tienda/img/`: fotos. Cada foto grande tiene su versión liviana para celular terminada en `-m`.

## Reglas
- Cambia **solo** lo que pidió el dueño; respeta el tono de la marca (cálido, del campo, poético en las escenas).
- Textos largos: revisa que quepan en celular vertical (390×844) **y** en celular horizontal (915×412). Si se desbordan, ajusta con una media query, sin cambiar el diseño en PC.
- Las direcciones absolutas (canonical, og:image) usan `https://limphoriape.github.io/tienda/`.
- Toma capturas en celular y PC antes de dar por terminado, y muéstraselas o descríbeselas al dueño.
- Publica solo si lo pide (skill `publicar`).
