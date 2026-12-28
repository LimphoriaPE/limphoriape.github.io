# Tienda de Café Limphoria

Se ve en https://limphoriape.github.io/tienda/ (y en https://limphoriape.github.io, que lleva aquí).
Página estática: HTML, CSS y JavaScript sin dependencias. El pedido se arma en la página y se envía por WhatsApp.

## Qué hay

| Archivo o carpeta | Qué es |
|---|---|
| `index.html` | La tienda completa: portada, el viaje del grano (escenas con scroll), la carta de cafés, el pedido y los QR de la tienda y del juego |
| `caramelo/`, `chocolate-italiano/` | Ficha de cada café (Limphoria Black) |
| `img/` | Fotos y logos. Las que terminan en `-m` son la versión liviana para celular |
| `iconos/`, `manifest.webmanifest` | Íconos con la taza de Limphoria y nombre de la tienda al ponerla en la pantalla de inicio. Se regeneran con `python3 cerebro/marca/iconos.py` |
| `favicon.svg`, `logo.png` | La misma taza: dirección antigua del ícono y logo para Google |
| (prompts de las fotos) | Están en `cerebro/prompts/imagenes-escenas.md` |
| `herramientas/fichas.py` | Genera las fichas de producto. Para agregar un café: añádelo a la lista `FICHAS` y corre `python3 herramientas/fichas.py` |

## Cambios frecuentes

- **Textos de las escenas**: están en `index.html`; busca el texto que quieres cambiar.
- **Precios o cafés**: en `index.html` (carta y pedido) y en la ficha del café.
- **Fotos**: reemplaza el archivo en `img/` con el mismo nombre (y su versión `-m` para celular).
